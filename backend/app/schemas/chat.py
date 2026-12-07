"""Pydantic schemas for public student chat widget, grounded responses, and feedback submissions."""

from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field


class ChatCitation(BaseModel):
    """Verifiable source citation tag returned with each answer."""
    document_id: Optional[UUID] = Field(None, description="Source document UUID")
    document_title: str = Field(..., description="Official circular title")
    file_format: str = Field(default="PDF", description="Format: PDF, DOCX, TXT")
    page_number: int = Field(default=1, description="Exact cited page or section")
    relevance_score: float = Field(..., description="Relevance score (0.0 to 1.0)")
    snippet: str = Field(..., description="Evidence excerpt from the circular chunk")


class ChatInitResponse(BaseModel):
    """Initial boot configuration returned to the student chat widget."""
    bot_name: str = Field(default="Univora Campus Assistant")
    brand_color: str = Field(default="#0F766E")
    welcome_message: str = Field(..., description="Branded greeting message")
    suggested_questions: Any = Field(default_factory=dict, description="Starter questions grouped by role")
    default_role: str = Field(default="Students")


class StudentChatRequest(BaseModel):
    """Inbound query from a student, staff, or visitor."""
    message: str = Field(..., min_length=1, max_length=1000, description="Inquiry text")
    user_role: str = Field(default="Students", description="User persona: Students, Faculty, Visitors")
    conversation_id: Optional[UUID] = Field(None, description="Session UUID for multi-turn thread")


class StudentChatResponse(BaseModel):
    """Outbound answer delivered to the chat widget."""
    conversation_id: UUID = Field(..., description="Conversation UUID")
    message_id: UUID = Field(..., description="Message UUID for attaching feedback ratings")
    answer: str = Field(..., description="Grounded answer text or configured fallback message")
    result_status: str = Field(..., description="'Answered' or 'No source'")
    citations: List[ChatCitation] = []
    conflict_notice: Optional[str] = Field(None, description="Advisory if newer circular supersedes an older one")
    latency_ms: int = Field(default=0, description="Round-trip retrieval & LLM generation latency in ms")


class FeedbackSubmissionRequest(BaseModel):
    """Student feedback rating on an AI response."""
    message_id: UUID = Field(..., description="Message UUID being rated")
    rating: str = Field(..., description="'Helpful' or 'Not helpful'")
    comment: Optional[str] = Field(None, max_length=500, description="Optional student comment or clarification")


class FeedbackSubmissionResponse(BaseModel):
    """Confirmation returned after feedback submission."""
    status: str = "success"
    feedback_id: UUID
    message_id: UUID
    rating: str
    recorded_at: datetime
