"""SQLAlchemy model for administrative users and staff roles."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, String
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class User(Base):
    """Administrative user entity representing university staff."""

    __tablename__ = "users"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    email = Column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    password_hash = Column(
        String(255),
        nullable=False,
    )
    full_name = Column(
        String(100),
        nullable=False,
        default="Campus Admin",
    )
    role = Column(
        String(50),
        nullable=False,
        default="Knowledge Admin",  # 'System Admin' or 'Knowledge Admin'
    )
    status = Column(
        String(20),
        nullable=False,
        default="Active",  # 'Active', 'Suspended', 'Invited'
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:
        return f"<User {self.email} ({self.role})>"

