"""Admin Conversations & Feedback Analytics API endpoints (Screen 5)."""

from datetime import datetime, timedelta, timezone
import logging
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.admin_auth import get_current_admin_user
from app.models.user import User
from app.models.conversation import Conversation, Message, AnswerSource, Feedback
from app.schemas.conversation import (
    ConversationListItem,
    ConversationDetailResponse,
    ConversationAnalyticsSummary,
    DailyVolumePoint,
    MessageDetail,
    AnswerSourceItem,
    FeedbackItem,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/conversations", tags=["Admin Conversations & Feedback"])


@router.get(
    "/analytics",
    response_model=ConversationAnalyticsSummary,
    summary="Get 7-day conversation analytics summary",
    description="Compute 7-day total questions, answered with sources %, positive rating %, and daily volume sparkline.",
)
async def get_conversation_analytics(
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationAnalyticsSummary:
    """Compute 7-day aggregated metrics for Screen 5 top cards."""
    now = datetime.now(timezone.utc)
    seven_days_ago = now - timedelta(days=7)

    # 1. Total questions asked in the past 7 days (user messages)
    total_q_res = await db.execute(
        select(func.count(Message.id)).where(
            Message.role == "user",
            Message.created_at >= seven_days_ago,
        )
    )
    total_questions = total_q_res.scalar() or 0

    # 2. Assistant answers in the past 7 days
    answers_res = await db.execute(
        select(Message.result_status, func.count(Message.id))
        .where(
            Message.role == "assistant",
            Message.created_at >= seven_days_ago,
        )
        .group_by(Message.result_status)
    )
    status_counts = dict(answers_res.all())
    answered_count = status_counts.get("Answered", 0)
    no_source_count = status_counts.get("No source", 0)
    total_answers = answered_count + no_source_count

    answered_pct = round((answered_count / total_answers * 100), 1) if total_answers > 0 else 100.0

    # 3. Helpfulness ratings in the past 7 days
    feedback_res = await db.execute(
        select(Feedback.rating, func.count(Feedback.id))
        .where(Feedback.created_at >= seven_days_ago)
        .group_by(Feedback.rating)
    )
    feedback_counts = dict(feedback_res.all())
    helpful_count = feedback_counts.get("Helpful", 0)
    not_helpful_count = feedback_counts.get("Not helpful", 0)
    total_ratings = helpful_count + not_helpful_count

    helpful_pct = round((helpful_count / total_ratings * 100), 1) if total_ratings > 0 else 0.0

    # 4. Daily Volume breakdown for the last 7 days
    daily_volume: List[DailyVolumePoint] = []
    for day_offset in range(6, -1, -1):
        target_day = (now - timedelta(days=day_offset)).date()
        day_start = datetime.combine(target_day, datetime.min.time(), tzinfo=timezone.utc)
        day_end = datetime.combine(target_day, datetime.max.time(), tzinfo=timezone.utc)

        day_total_q = await db.execute(
            select(func.count(Message.id)).where(
                Message.role == "user",
                Message.created_at >= day_start,
                Message.created_at <= day_end,
            )
        )
        day_unanswered = await db.execute(
            select(func.count(Message.id)).where(
                Message.role == "assistant",
                Message.result_status == "No source",
                Message.created_at >= day_start,
                Message.created_at <= day_end,
            )
        )
        daily_volume.append(
            DailyVolumePoint(
                date=target_day.strftime("%b %d"),
                total_questions=day_total_q.scalar() or 0,
                unanswered_count=day_unanswered.scalar() or 0,
            )
        )

    return ConversationAnalyticsSummary(
        total_questions_7d=total_questions,
        answered_with_sources_pct=answered_pct,
        helpful_rating_pct=helpful_pct,
        no_source_count_7d=no_source_count,
        daily_volume=daily_volume,
    )


@router.get(
    "",
    response_model=List[ConversationListItem],
    summary="List student conversations",
    description="Retrieve student chat conversation logs with preview snippets, status, role tags, and feedback.",
)
async def list_conversations(
    result_status: Optional[str] = Query(None, description="'Answered' or 'No source'"),
    user_role: Optional[str] = Query(None, description="Role filter: Students, Faculty, Visitors"),
    search: Optional[str] = Query(None, description="Search term across questions"),
    has_feedback: Optional[bool] = Query(None, description="Filter only rated chats"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> List[ConversationListItem]:
    """List conversations ordered by newest with filtering capabilities."""
    query = (
        select(Conversation)
        .options(
            selectinload(Conversation.messages).selectinload(Message.feedback),
            selectinload(Conversation.messages).selectinload(Message.sources),
        )
        .order_by(desc(Conversation.created_at))
    )

    result = await db.execute(query)
    conversations = result.scalars().all()

    items: List[ConversationListItem] = []
    for conv in conversations:
        messages = conv.messages or []
        user_msgs = [m for m in messages if m.role == "user"]
        assistant_msgs = [m for m in messages if m.role == "assistant"]

        if not user_msgs:
            continue

        first_question = user_msgs[0].message_text
        question_count = len(user_msgs)

        # Detect overall status: if any assistant response was 'No source', flag it
        is_no_source = any(m.result_status == "No source" for m in assistant_msgs)
        overall_status = "No source" if is_no_source else "Answered"

        # Detect feedback
        feedback_obj = None
        for m in assistant_msgs:
            if m.feedback:
                feedback_obj = m.feedback
                break

        # Apply in-memory filters
        if result_status and overall_status.lower() != result_status.lower():
            continue
        if search and search.lower() not in first_question.lower():
            # also search other messages
            full_thread_text = " ".join(m.message_text.lower() for m in messages)
            if search.lower() not in full_thread_text:
                continue
        if has_feedback is True and not feedback_obj:
            continue
        if has_feedback is False and feedback_obj:
            continue

        # Extract user_role if present in session_token / prefix (or default Students)
        extracted_role = "Students"
        if "faculty" in conv.session_token.lower():
            extracted_role = "Faculty"
        elif "visitor" in conv.session_token.lower():
            extracted_role = "Visitors"

        if user_role and user_role.lower() != "all" and extracted_role.lower() != user_role.lower():
            continue

        items.append(
            ConversationListItem(
                id=conv.id,
                preview_question=first_question,
                user_role=extracted_role,
                result_status=overall_status,
                question_count=question_count,
                has_feedback=feedback_obj is not None,
                feedback_rating=feedback_obj.rating if feedback_obj else None,
                created_at=conv.created_at,
            )
        )

    return items[offset : offset + limit]


@router.get(
    "/{conversation_id}",
    response_model=ConversationDetailResponse,
    summary="Get conversation detail transcript",
    description="Retrieve the complete turn-by-turn question and answer log with citations and ratings.",
)
async def get_conversation_detail(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationDetailResponse:
    """Fetch complete transcript with citations and student feedback for an individual conversation."""
    query = (
        select(Conversation)
        .options(
            selectinload(Conversation.messages).selectinload(Message.sources),
            selectinload(Conversation.messages).selectinload(Message.feedback),
        )
        .where(Conversation.id == conversation_id)
    )
    result = await db.execute(query)
    conv = result.scalars().first()

    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Conversation with ID '{conversation_id}' not found.",
        )

    msg_details: List[MessageDetail] = []
    user_questions = 0
    has_no_source = False

    for m in conv.messages:
        if m.role == "user":
            user_questions += 1
        if m.result_status == "No source":
            has_no_source = True

        sources_list: List[AnswerSourceItem] = []
        for s in m.sources:
            sources_list.append(
                AnswerSourceItem(
                    id=s.id,
                    chunk_id=s.chunk_id,
                    relevance_score=s.relevance_score,
                    displayed_reference=s.displayed_reference,
                )
            )

        fb_item = None
        if m.feedback:
            fb_item = FeedbackItem(
                id=m.feedback.id,
                rating=m.feedback.rating,
                comment=m.feedback.comment,
                created_at=m.feedback.created_at,
            )

        msg_details.append(
            MessageDetail(
                id=m.id,
                role=m.role,
                message_text=m.message_text,
                result_status=m.result_status,
                created_at=m.created_at,
                sources=sources_list,
                feedback=fb_item,
            )
        )

    return ConversationDetailResponse(
        id=conv.id,
        session_token=conv.session_token,
        created_at=conv.created_at,
        messages=msg_details,
        total_questions=user_questions,
        overall_status="No source" if has_no_source else "Answered",
    )
