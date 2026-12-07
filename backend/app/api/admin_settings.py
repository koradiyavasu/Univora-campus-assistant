"""Admin Settings API: Configuration retrieval, persistence, and live split-screen test chat (Screen 4)."""

import time
import uuid
import logging
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.admin_auth import get_current_admin_user
from app.models.user import User
from app.models.settings import BotSettings
from app.models.document import Document
from app.models.chunk import DocumentChunk
from app.models.conversation import Conversation, Message, AnswerSource
from app.services.gemini_service import gemini_service
from app.schemas.settings import (
    BotSettingsResponse,
    BotSettingsUpdate,
    TestChatRequest,
    TestChatResponse,
    AnswerCitation,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/settings", tags=["Admin Bot Settings"])


@router.get(
    "",
    response_model=BotSettingsResponse,
    summary="Get current bot settings",
    description="Retrieve the singleton bot configuration across appearance, behaviour, retrieval, and access parameters.",
)
async def get_settings(
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> BotSettingsResponse:
    """Retrieve singleton bot settings row id=1."""
    res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
    settings_record = res.scalars().first()

    if not settings_record:
        # Create default row if absent
        settings_record = BotSettings(id=1)
        db.add(settings_record)
        await db.commit()
        await db.refresh(settings_record)

    return BotSettingsResponse(
        id=settings_record.id,
        bot_name=settings_record.bot_name,
        brand_color=settings_record.brand_color,
        welcome_message=settings_record.welcome_message,
        fallback_message=settings_record.fallback_message,
        min_relevance_score=settings_record.min_relevance,
        passages_per_query=settings_record.passages_to_model,
        search_mode=settings_record.search_mode,
        suggested_questions=settings_record.suggested_questions or [],
        model_tier=settings_record.answer_model,
        updated_at=settings_record.updated_at,
    )


@router.put(
    "",
    response_model=BotSettingsResponse,
    summary="Update bot settings",
    description="Save changes to bot appearance, fallback messaging, threshold sliders, and suggested questions.",
)
async def update_settings(
    payload: BotSettingsUpdate,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> BotSettingsResponse:
    """Update fields on the singleton bot settings row."""
    res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
    settings_record = res.scalars().first()

    if not settings_record:
        settings_record = BotSettings(id=1)
        db.add(settings_record)

    if payload.bot_name is not None:
        settings_record.bot_name = payload.bot_name.strip()
    if payload.brand_color is not None:
        settings_record.brand_color = payload.brand_color.strip()
    if payload.welcome_message is not None:
        settings_record.welcome_message = payload.welcome_message.strip()
    if payload.fallback_message is not None:
        settings_record.fallback_message = payload.fallback_message.strip()
    if payload.min_relevance_score is not None:
        settings_record.min_relevance = payload.min_relevance_score
    if payload.passages_per_query is not None:
        settings_record.passages_to_model = payload.passages_per_query
    if payload.search_mode is not None:
        settings_record.search_mode = payload.search_mode
    if payload.suggested_questions is not None:
        settings_record.suggested_questions = payload.suggested_questions
    if payload.model_tier is not None:
        settings_record.answer_model = payload.model_tier

    await db.commit()
    await db.refresh(settings_record)

    logger.info(f"Admin '{current_user.email}' updated bot settings successfully.")

    return BotSettingsResponse(
        id=settings_record.id,
        bot_name=settings_record.bot_name,
        brand_color=settings_record.brand_color,
        welcome_message=settings_record.welcome_message,
        fallback_message=settings_record.fallback_message,
        min_relevance_score=settings_record.min_relevance,
        passages_per_query=settings_record.passages_to_model,
        search_mode=settings_record.search_mode,
        suggested_questions=settings_record.suggested_questions or [],
        model_tier=settings_record.answer_model,
        updated_at=settings_record.updated_at,
    )


@router.post(
    "/test-chat",
    response_model=TestChatResponse,
    summary="Live Split-Screen Test Chat",
    description="Test query against active circular chunks using pgvector cosine search and Gemini grounded generation.",
)
async def test_chat(
    payload: TestChatRequest,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> TestChatResponse:
    """Execute live RAG retrieval and answer generation for admin test preview."""
    start_time = time.time()
    query_text = payload.message.strip()

    # Validate and clean requested user role
    clean_role = payload.user_role.capitalize() if payload.user_role else "Students"
    if clean_role not in {"Students", "Faculty", "Visitors"}:
        clean_role = "Students"

    # 1. Fetch current bot settings for threshold & fallback text
    settings_res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
    bot_settings = settings_res.scalars().first()
    min_score = bot_settings.min_relevance if bot_settings else 0.65
    fallback_text = (
        bot_settings.fallback_message
        if bot_settings
        else "I could not find that in the approved circulars. Please contact the administrative office."
    )
    top_k = bot_settings.passages_to_model if bot_settings else 5

    # 2. Generate 768-dim query embedding using Gemini
    query_embedding = await gemini_service.generate_embedding(query_text)

    # 3. Perform pgvector cosine similarity search
    # Formula: 1 - (embedding <=> query_embedding) = cosine similarity score
    vector_str = f"[{','.join(str(f) for f in query_embedding)}]"

    search_query = text(
        f"""
        SELECT 
            c.id AS chunk_id,
            c.chunk_text,
            c.page_number,
            d.id AS document_id,
            d.title AS document_title,
            d.file_format AS document_format,
            1 - (c.embedding <=> '{vector_str}'::vector) AS relevance_score
        FROM document_chunks c
        JOIN document_versions v ON c.version_id = v.id
        JOIN documents d ON v.document_id = d.id
        WHERE d.status IN ('Ready', 'Active')
          AND (d.target_audience = :user_role OR d.target_audience = 'All')
          AND c.embedding IS NOT NULL
        ORDER BY c.embedding <=> '{vector_str}'::vector ASC
        LIMIT :top_k;
        """
    )

    search_result = await db.execute(search_query, {"top_k": top_k, "user_role": clean_role})
    raw_passages = search_result.fetchall()

    # Filter passages by minimum relevance threshold
    qualifying_passages: List[Dict[str, Any]] = []
    top_score = 0.0

    for row in raw_passages:
        score = float(row.relevance_score) if row.relevance_score is not None else 0.0
        if score > top_score:
            top_score = score

        if score >= min_score:
            qualifying_passages.append({
                "chunk_id": row.chunk_id,
                "document_id": row.document_id,
                "document_title": row.document_title,
                "file_format": getattr(row, 'document_format', 'PDF') or 'PDF',
                "page_number": row.page_number,
                "chunk_text": row.chunk_text,
                "relevance_score": round(score, 3),
            })

    # 4. Generate grounded answer via Gemini
    gemini_result = await gemini_service.generate_grounded_answer(
        query=query_text,
        passages=qualifying_passages,
        fallback_message=fallback_text,
    )

    answer_text = gemini_result.get("answer_text") or gemini_result.get("answer") or fallback_text
    result_status = gemini_result.get("result_status", "Answered")

    # Format citations
    citations: List[AnswerCitation] = []
    for p in qualifying_passages:
        citations.append(
            AnswerCitation(
                document_id=p["document_id"],
                document_title=p["document_title"],
                file_format=p.get("file_format", "PDF"),
                page_number=p["page_number"],
                relevance_score=p["relevance_score"],
                snippet=p["chunk_text"][:200] + "..." if len(p["chunk_text"]) > 200 else p["chunk_text"],
            )
        )

    # 5. Persist test conversation session in DB
    conversation_id = payload.conversation_id or uuid.uuid4()
    conv_res = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = conv_res.scalars().first()

    if not conv:
        conv = Conversation(
            id=conversation_id,
            session_token=f"test_session_{uuid.uuid4().hex[:12]}",
        )
        db.add(conv)
        await db.flush()

    # User test message
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        message_text=query_text,
        result_status="Success",
    )
    db.add(user_msg)

    # Bot answer message
    bot_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        message_text=answer_text,
        result_status="Answered" if result_status == "Answered" and citations else "No source",
    )
    db.add(bot_msg)
    await db.flush()

    # Link answer sources
    for p in qualifying_passages:
        source_rec = AnswerSource(
            message_id=bot_msg.id,
            chunk_id=p["chunk_id"],
            relevance_score=p["relevance_score"],
            displayed_reference=f"Source: {p['document_title']}, p.{p['page_number']}",
        )
        db.add(source_rec)

    await db.commit()

    latency_ms = int((time.time() - start_time) * 1000)

    logger.info(
        f"Test Chat query='{query_text}': status={result_status}, top_score={top_score:.3f}, passages={len(qualifying_passages)}, latency={latency_ms}ms"
    )

    return TestChatResponse(
        conversation_id=conv.id,
        message_id=bot_msg.id,
        answer=answer_text,
        result_status="Answered" if citations and result_status != "No source" else "No source",
        confidence_score=round(top_score, 3),
        sources=citations if result_status != "No source" else [],
        latency_ms=latency_ms,
    )
