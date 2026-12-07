"""SQLAlchemy model for chatbot settings across Appearance, Behaviour, Retrieval, and Access tabs."""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB

from app.core.database import Base


class BotSettings(Base):
    """
    Singleton entity storing administrative configuration for the chatbot.
    Maps directly to Screen 4 (Bot Settings tabs: Appearance, Behaviour, Retrieval, Access).
    """

    __tablename__ = "bot_settings"

    # Enforce singleton pattern via database check constraint
    __table_args__ = (
        CheckConstraint("id = 1", name="ck_singleton_bot_settings"),
    )

    id = Column(
        Integer,
        primary_key=True,
        default=1,
    )

    # Tab 1: Appearance
    bot_name = Column(
        String(100),
        nullable=False,
        default="Campus Assistant",
    )
    brand_color = Column(
        String(20),
        nullable=False,
        default="#0F766E",  # Primary institutional dark teal
    )
    welcome_message = Column(
        Text,
        nullable=False,
        default="Hi! Ask me about circulars, exams or fees.",
    )
    suggested_questions = Column(
        JSONB,
        nullable=False,
        default=lambda: [
            "When does the exam form close?",
            "Documents required for BCA admission?",
        ],
    )
    launcher_position = Column(
        String(20),
        nullable=False,
        default="Bottom right",  # 'Bottom left' or 'Bottom right'
    )
    show_on_site = Column(
        Boolean,
        nullable=False,
        default=True,
    )

    # Tab 2: Behaviour
    instructions = Column(
        Text,
        nullable=False,
        default="Answer briefly and politely. Use only the uploaded circulars.",
    )
    fallback_message = Column(
        Text,
        nullable=False,
        default="I could not find that in the approved circulars. Please contact the administrative office.",
    )
    show_source_links = Column(
        Boolean,
        nullable=False,
        default=True,
    )
    ask_clarifying = Column(
        Boolean,
        nullable=False,
        default=True,
    )
    answer_model = Column(
        String(20),
        nullable=False,
        default="Fast",  # 'Fast' or 'Better'
    )

    # Tab 3: Retrieval
    search_mode = Column(
        String(20),
        nullable=False,
        default="Hybrid",  # 'Semantic', 'Keyword', 'Hybrid'
    )
    passages_to_model = Column(
        Integer,
        nullable=False,
        default=5,
    )
    min_relevance = Column(
        Float,
        nullable=False,
        default=0.65,  # 0.0 to 1.0 cutoff
    )
    prefer_newest_date = Column(
        Boolean,
        nullable=False,
        default=True,  # Date precedence resolution
    )
    search_ready_only = Column(
        Boolean,
        nullable=False,
        default=True,  # Filter active and ready docs only
    )

    # Tab 4: Access
    access_mode = Column(
        String(30),
        nullable=False,
        default="Public",  # 'Public', 'Students and faculty', 'Faculty only'
    )
    allowed_domains = Column(
        String(255),
        nullable=False,
        default="university.edu",
    )
    allowed_origins = Column(
        String(255),
        nullable=False,
        default="www.university.edu",
    )
    rate_limit_per_hour = Column(
        Integer,
        nullable=False,
        default=30,
    )
    log_retention_days = Column(
        Integer,
        nullable=False,
        default=90,
    )

    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:
        return f"<BotSettings '{self.bot_name}' ({self.brand_color}) - Model: {self.answer_model}>"

