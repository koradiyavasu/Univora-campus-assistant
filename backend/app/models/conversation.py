"""SQLAlchemy models for conversations, messages, citations, and student feedback."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Conversation(Base):
    """Anonymous or authenticated chat session entity."""

    __tablename__ = "conversations"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    session_token = Column(
        String(128),
        nullable=False,
        index=True,
    )
    client_ip_hash = Column(
        String(64),
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    messages = relationship(
        "Message",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="Message.created_at",
    )

    def __repr__(self) -> str:
        return f"<Conversation {self.id} (Token: {self.session_token[:8]}...)>"


class Message(Base):
    """Individual question or answer message within a conversation."""

    __tablename__ = "messages"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    conversation_id = Column(
        UUID(as_uuid=True),
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = Column(
        String(20),
        nullable=False,  # 'user' or 'assistant'
    )
    message_text = Column(
        Text,
        nullable=False,
    )
    result_status = Column(
        String(20),
        nullable=True,  # 'Answered', 'No source' (for assistant messages)
        index=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )

    # Relationships
    conversation = relationship(
        "Conversation",
        back_populates="messages",
    )
    sources = relationship(
        "AnswerSource",
        back_populates="message",
        cascade="all, delete-orphan",
    )
    feedback = relationship(
        "Feedback",
        back_populates="message",
        uselist=False,
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<Message {self.id} ({self.role}) - {self.result_status}>"


class AnswerSource(Base):
    """Verifiable source citation mapping an assistant answer to supporting chunks."""

    __tablename__ = "answer_sources"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    message_id = Column(
        UUID(as_uuid=True),
        ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    chunk_id = Column(
        UUID(as_uuid=True),
        ForeignKey("document_chunks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    relevance_score = Column(
        Float,
        nullable=False,
        default=0.0,
    )
    displayed_reference = Column(
        String(255),
        nullable=False,  # e.g. "Source: Exam-form-notice.pdf, p.1"
    )

    # Relationships
    message = relationship(
        "Message",
        back_populates="sources",
    )
    chunk = relationship(
        "DocumentChunk",
        back_populates="sources",
    )

    def __repr__(self) -> str:
        return f"<AnswerSource {self.displayed_reference} (score={self.relevance_score:.2f})>"


class Feedback(Base):
    """User rating for a chatbot answer (Helpful vs Not helpful)."""

    __tablename__ = "feedback"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    message_id = Column(
        UUID(as_uuid=True),
        ForeignKey("messages.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    rating = Column(
        String(20),
        nullable=False,  # 'Helpful' or 'Not helpful'
        index=True,
    )
    comment = Column(
        Text,
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    message = relationship(
        "Message",
        back_populates="feedback",
    )

    def __repr__(self) -> str:
        return f"<Feedback {self.rating} for Message {self.message_id}>"

