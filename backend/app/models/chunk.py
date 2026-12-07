"""SQLAlchemy model for document chunks with pgvector embeddings and full-text search."""

import uuid
from sqlalchemy import (
    Column,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR, UUID
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector

from app.core.database import Base


class DocumentChunk(Base):
    """Segmented text passage from a circular with vector embedding and page citation metadata."""

    __tablename__ = "document_chunks"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        index=True,
    )
    version_id = Column(
        UUID(as_uuid=True),
        ForeignKey("document_versions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    chunk_index = Column(
        Integer,
        nullable=False,
        default=0,
    )
    chunk_text = Column(
        Text,
        nullable=False,
    )
    page_number = Column(
        Integer,
        nullable=True,
        default=1,
    )
    section_title = Column(
        String(255),
        nullable=True,
    )
    # 768-dimensional normalized embedding from Google Gemini text-embedding-004
    embedding = Column(
        Vector(768),
        nullable=False,
    )
    # Full-text search vector for keyword and hybrid search modes
    tsv_content = Column(
        TSVECTOR,
        nullable=True,
    )
    # Flexible metadata (document title, category, effective date)
    metadata_json = Column(
        JSONB,
        nullable=False,
        default=dict,
    )

    # Relationships
    version = relationship(
        "DocumentVersion",
        back_populates="chunks",
    )
    sources = relationship(
        "AnswerSource",
        back_populates="chunk",
        cascade="all, delete-orphan",
    )

    # Indexes: HNSW for sub-millisecond cosine vector similarity, GIN for full-text search
    __table_args__ = (
        Index(
            "idx_document_chunks_embedding",
            embedding,
            postgresql_using="hnsw",
            postgresql_with={"m": 16, "ef_construction": 64},
            postgresql_ops={"embedding": "vector_cosine_ops"},
        ),
        Index(
            "idx_document_chunks_tsv",
            tsv_content,
            postgresql_using="gin",
        ),
    )

    def __repr__(self) -> str:
        return f"<DocumentChunk {self.id} (p.{self.page_number}, idx={self.chunk_index})>"

