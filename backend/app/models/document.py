"""SQLAlchemy models for campus documents, versions, and ingestion lifecycle states."""

import uuid
from datetime import date, datetime, timezone
from sqlalchemy import (
    BigInteger,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Document(Base):
    """Authoritative campus circular, handbook, or policy document entity."""

    __tablename__ = "documents"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    title = Column(
        String(255),
        nullable=False,
        index=True,
    )
    category = Column(
        String(100),
        nullable=False,
        default="General",
        index=True,  # 'Examinations', 'Calendar', 'Fees', 'Timetable', 'Admissions'
    )
    target_audience = Column(
        String(50),
        nullable=False,
        default="Students",
        index=True,  # 'Students', 'Faculty', 'Visitors'
    )
    source_filename = Column(
        String(255),
        nullable=False,
    )
    file_format = Column(
        String(20),
        nullable=False,
        default="PDF",  # 'PDF', 'DOCX', 'TXT'
    )
    file_size_bytes = Column(
        BigInteger,
        nullable=False,
        default=0,
    )
    issue_date = Column(
        Date,
        nullable=True,
    )
    effective_from = Column(
        Date,
        nullable=False,
        default=date.today,
        index=True,
    )
    effective_to = Column(
        Date,
        nullable=True,
    )
    status = Column(
        String(30),
        nullable=False,
        default="Processing",  # 'Ready', 'Processing', 'Deactivated', 'Failed'
        index=True,
    )
    current_version_id = Column(
        UUID(as_uuid=True),
        ForeignKey("document_versions.id", use_alter=True, name="fk_document_current_version"),
        nullable=True,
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

    # Relationships
    versions = relationship(
        "DocumentVersion",
        back_populates="document",
        cascade="all, delete-orphan",
        foreign_keys="[DocumentVersion.document_id]",
        order_by="desc(DocumentVersion.version_number)",
    )
    current_version = relationship(
        "DocumentVersion",
        foreign_keys=[current_version_id],
        post_update=True,
    )

    def __repr__(self) -> str:
        return f"<Document {self.title} [{self.status}] (Effective: {self.effective_from})>"


class DocumentVersion(Base):
    """Specific physical file release of a campus document for audit and re-indexing."""

    __tablename__ = "document_versions"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    version_number = Column(
        Integer,
        nullable=False,
        default=1,
    )
    file_path = Column(
        String(512),
        nullable=False,
    )
    checksum = Column(
        String(64),
        nullable=False,  # SHA-256 hash
    )
    uploaded_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    processing_status = Column(
        String(30),
        nullable=False,
        default="Processing",  # 'Processing', 'Completed', 'Failed'
    )
    error_message = Column(
        Text,
        nullable=True,  # e.g. 'No text found' for scanned images
    )
    chunk_count = Column(
        Integer,
        nullable=False,
        default=0,
    )
    uploaded_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    # Relationships
    document = relationship(
        "Document",
        back_populates="versions",
        foreign_keys=[document_id],
    )
    uploader = relationship("User")
    chunks = relationship(
        "DocumentChunk",
        back_populates="version",
        cascade="all, delete-orphan",
    )

    def __repr__(self) -> str:
        return f"<DocumentVersion v{self.version_number} of {self.document_id} [{self.processing_status}]>"

