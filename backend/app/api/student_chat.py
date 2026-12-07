"""Public Student-Facing Chat API Endpoints (Screen 6): Initialization, Hybrid RAG Q&A, and User Feedback."""

import time
import uuid
import logging
from typing import List
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.settings import BotSettings
from app.models.conversation import Conversation, Message, AnswerSource, Feedback
from app.services.rag_engine import rag_engine
from app.services.precedence import precedence_resolver
from app.services.gemini_service import gemini_service
from app.schemas.chat import (
    ChatInitResponse,
    StudentChatRequest,
    StudentChatResponse,
    ChatCitation,
    FeedbackSubmissionRequest,
    FeedbackSubmissionResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Student Chat Widget"])


@router.get(
    "/init",
    response_model=ChatInitResponse,
    summary="Get Chat Widget Initialization Config",
    description="Fetch public bot branding, greeting welcome message, and persona-specific starter question chips.",
)
async def get_chat_init(db: AsyncSession = Depends(get_db)) -> ChatInitResponse:
    """Public bootstrap endpoint called by the floating chat widget upon mounting."""
    settings_res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
    bot_settings = settings_res.scalars().first()

    if not bot_settings:
        return ChatInitResponse(
            bot_name="Univora Campus Assistant",
            brand_color="#0F766E",
            welcome_message="Hello! I am your University Campus Assistant. Ask me anything about exams, academic calendar, hostels, or circulars.",
            suggested_questions={
                "Students": [
                    "What is the minimum attendance required for semester exams?",
                    "What are the passing mark criteria?",
                    "When will semester examinations take place?",
                ],
                "Faculty": [
                    "What are the continuous assessment submission deadlines?",
                    "What are the duty leave entitlement guidelines?",
                ],
                "Visitors": [
                    "What are the general admission eligibility criteria?",
                    "What are the campus visiting hours?",
                ],
            },
            default_role="Students",
        )

    return ChatInitResponse(
        bot_name=bot_settings.bot_name,
        brand_color=bot_settings.brand_color,
        welcome_message=bot_settings.welcome_message,
        suggested_questions=bot_settings.suggested_questions or {},
        default_role="Students",
    )


@router.post(
    "",
    response_model=StudentChatResponse,
    summary="Submit Student Question",
    description="Execute hybrid RAG retrieval, circular date precedence resolution, and zero-hallucination grounded answering.",
)
async def ask_student_question(
    payload: StudentChatRequest,
    db: AsyncSession = Depends(get_db),
) -> StudentChatResponse:
    """Process student query and return grounded answer with verified circular citations."""
    start_time = time.time()
    query_text = payload.message.strip()

    # Validate and clean requested user role
    clean_role = payload.user_role.capitalize() if payload.user_role else "Students"
    if clean_role not in {"Students", "Faculty", "Visitors"}:
        clean_role = "Students"

    # 1. Fetch current bot settings for fallback text & threshold
    settings_res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
    bot_settings = settings_res.scalars().first()
    fallback_text = (
        bot_settings.fallback_message
        if bot_settings
        else "I could not find official information regarding this in the uploaded university circulars."
    )

    # 2. Hybrid RAG Search (Vector + Full-Text Keyword)
    raw_passages = await rag_engine.search_passages(
        query=query_text,
        user_role=clean_role,
        db=db,
    )

    # 3. Date Precedence Resolution (Prioritize newer circulars, identify conflict notices)
    precedence_result = precedence_resolver.resolve_precedence(raw_passages)
    sorted_passages = precedence_result.get("sorted_passages", [])
    conflict_notice = precedence_result.get("conflict_notice")

    # 4. Generate grounded answer via Gemini
    gemini_result = await gemini_service.generate_grounded_answer(
        query=query_text,
        passages=sorted_passages,
        fallback_message=fallback_text,
    )

    answer_text = gemini_result.get("answer_text") or gemini_result.get("answer") or fallback_text
    result_status = gemini_result.get("result_status", "Answered")

    # Format citations
    citations: List[ChatCitation] = []
    if result_status == "Answered":
        for p in sorted_passages:
            citations.append(
                ChatCitation(
                    document_id=p.get("document_id"),
                    document_title=p.get("document_title", "University Circular"),
                    file_format=p.get("file_format", "PDF"),
                    page_number=p.get("page_number", 1),
                    relevance_score=p.get("relevance_score", 0.0),
                    snippet=p.get("chunk_text", "")[:220] + "..." if len(p.get("chunk_text", "")) > 220 else p.get("chunk_text", ""),
                )
            )

    # 5. Persist student conversation and messages in PostgreSQL
    conversation_id = payload.conversation_id or uuid.uuid4()
    conv_res = await db.execute(select(Conversation).where(Conversation.id == conversation_id))
    conv = conv_res.scalars().first()

    if not conv:
        conv = Conversation(
            id=conversation_id,
            session_token=f"{clean_role.lower()}_session_{uuid.uuid4().hex[:12]}",
        )
        db.add(conv)
        await db.flush()

    # User message
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        message_text=query_text,
        result_status="Success",
    )
    db.add(user_msg)
    await db.flush()

    # Assistant message
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        message_text=answer_text,
        result_status=result_status,
    )
    db.add(assistant_msg)
    await db.flush()

    # Save answer source citations
    for c in citations:
        if c.document_id:
            db_source = AnswerSource(
                message_id=assistant_msg.id,
                chunk_id=sorted_passages[0].get("chunk_id") if sorted_passages else assistant_msg.id,
                relevance_score=c.relevance_score,
                displayed_reference=f"{c.document_title} ({c.file_format}), p.{c.page_number}",
            )
            # Find matching chunk_id
            for p in sorted_passages:
                if p.get("document_id") == c.document_id and p.get("page_number") == c.page_number:
                    db_source.chunk_id = p.get("chunk_id")
                    break
            db.add(db_source)

    await db.commit()

    latency_ms = int((time.time() - start_time) * 1000)

    return StudentChatResponse(
        conversation_id=conv.id,
        message_id=assistant_msg.id,
        answer=answer_text,
        result_status=result_status,
        citations=citations,
        conflict_notice=conflict_notice,
        latency_ms=latency_ms,
    )


@router.post(
    "/feedback",
    response_model=FeedbackSubmissionResponse,
    summary="Submit Student Feedback",
    description="Save thumbs-up (Helpful) or thumbs-down (Not helpful) student ratings to feed Screen 5 analytics.",
)
async def submit_student_feedback(
    payload: FeedbackSubmissionRequest,
    db: AsyncSession = Depends(get_db),
) -> FeedbackSubmissionResponse:
    """Record student feedback rating for a specific assistant message."""
    # Check if message exists
    msg_res = await db.execute(select(Message).where(Message.id == payload.message_id))
    msg = msg_res.scalars().first()

    if not msg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Message with ID '{payload.message_id}' not found.",
        )

    # Check if feedback already exists for this message
    fb_res = await db.execute(select(Feedback).where(Feedback.message_id == payload.message_id))
    existing_fb = fb_res.scalars().first()

    if existing_fb:
        existing_fb.rating = payload.rating
        existing_fb.comment = payload.comment
        existing_fb.created_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(existing_fb)
        return FeedbackSubmissionResponse(
            status="updated",
            feedback_id=existing_fb.id,
            message_id=existing_fb.message_id,
            rating=existing_fb.rating,
            recorded_at=existing_fb.created_at,
        )

    new_feedback = Feedback(
        message_id=payload.message_id,
        rating=payload.rating,
        comment=payload.comment,
    )
    db.add(new_feedback)
    await db.commit()
    await db.refresh(new_feedback)

    logger.info(f"Recorded feedback '{payload.rating}' for message {payload.message_id}")

    return FeedbackSubmissionResponse(
        status="created",
        feedback_id=new_feedback.id,
        message_id=new_feedback.message_id,
        rating=new_feedback.rating,
        recorded_at=new_feedback.created_at,
    )
