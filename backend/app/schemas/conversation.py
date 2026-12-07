"""Pydantic schemas for Conversation Logs, Transcript Inspection, and 7-day Analytics."""

import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


# ==========================================
# Citations and Feedback Schemas
# ==========================================

class AnswerSourceItem(BaseModel):
    """Source reference tag attached to an AI answer."""
    id: uuid.UUID
    chunk_id: uuid.UUID
    relevance_score: float
    displayed_reference: str

    class Config:
        from_attributes = True


class FeedbackItem(BaseModel):
    """User rating and review feedback."""
    id: uuid.UUID
    rating: str = Field(..., description="'Helpful' or 'Not helpful'")
    comment: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Transcript Messages
# ==========================================

class MessageDetail(BaseModel):
    """Individual message in a conversation thread."""
    id: uuid.UUID
    role: str = Field(..., description="'user' or 'assistant'")
    message_text: str
    result_status: Optional[str] = Field(None, description="'Answered' or 'No source'")
    created_at: datetime
    sources: List[AnswerSourceItem] = []
    feedback: Optional[FeedbackItem] = None

    class Config:
        from_attributes = True


# ==========================================
# Conversation List and Inspection
# ==========================================

class ConversationListItem(BaseModel):
    """Summary item displayed in the Screen 5 conversations table."""
    id: uuid.UUID
    preview_question: str = Field(..., description="Preview snippet of the conversation inquiry")
    user_role: str = Field(default="Students", description="User persona: Students, Faculty, Visitors")
    result_status: str = Field(..., description="'Answered' or 'No source'")
    question_count: int
    has_feedback: bool = False
    feedback_rating: Optional[str] = Field(None, description="'Helpful' or 'Not helpful' if present")
    created_at: datetime

    class Config:
        from_attributes = True


class ConversationDetailResponse(BaseModel):
    """Detailed transcript of a conversation thread."""
    id: uuid.UUID
    session_token: str
    created_at: datetime
    messages: List[MessageDetail] = []
    total_questions: int
    overall_status: str = Field(default="Answered", description="'Answered' or 'No source'")

    class Config:
        from_attributes = True


# ==========================================
# 7-Day Analytics Cards
# ==========================================

class DailyVolumePoint(BaseModel):
    """Data point for 7-day question volume sparkline/chart."""
    date: str
    total_questions: int
    unanswered_count: int


class ConversationAnalyticsSummary(BaseModel):
    """7-day metric cards displayed at the top of Screen 5."""
    total_questions_7d: int = Field(default=0, description="Total questions asked in the past 7 days")
    answered_with_sources_pct: float = Field(default=0.0, description="Percentage of questions answered with verified citations")
    helpful_rating_pct: float = Field(default=0.0, description="Percentage of rated questions marked 'Helpful'")
    no_source_count_7d: int = Field(default=0, description="Total questions flagged with 'No source' gap")
    daily_volume: List[DailyVolumePoint] = []


# ==========================================
# Filter Query Parameters
# ==========================================

class ConversationFilterParams(BaseModel):
    """Optional search & filter criteria for conversations."""
    result_status: Optional[str] = Field(None, description="Filter by 'Answered' or 'No source'")
    user_role: Optional[str] = Field(None, description="Filter by Students, Faculty, Visitors, or All")
    search: Optional[str] = Field(None, description="Search keyword in questions or answers")
    has_feedback: Optional[bool] = Field(None, description="Filter only rated conversations")
