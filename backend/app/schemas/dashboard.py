"""Pydantic schemas for Screen 2: Overview Dashboard & System Health."""

from typing import List, Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field


class DashboardMetrics(BaseModel):
    """The 4 high-level summary KPI metrics displayed at the top of Screen 2."""
    active_circulars_count: int = Field(
        default=0,
        description="Total number of active, approved circular documents in the knowledge base",
        examples=[24],
    )
    searchable_chunks_count: int = Field(
        default=0,
        description="Total number of indexed 768-dimensional vector passages searchable by the AI assistant",
        examples=[186],
    )
    weekly_queries_count: int = Field(
        default=0,
        description="Total questions asked by campus users across the last 7 rolling days",
        examples=[412],
    )
    unanswered_rate_percentage: float = Field(
        default=0.0,
        description="Percentage of queries where evidence was absent and fallback was triggered",
        examples=[4.5],
    )


class SystemHealthStatus(BaseModel):
    """Live health status indicators for infrastructure components."""
    database_connected: bool = Field(
        default=True,
        description="PostgreSQL relational database connection status",
    )
    vector_extension_ready: bool = Field(
        default=True,
        description="PostgreSQL pgvector extension installation and operational status",
    )
    ai_service_status: str = Field(
        default="Operational",
        description="Google Gemini embedding and grounded chat model readiness",
        examples=["Operational", "Degraded", "Offline"],
    )
    last_health_check_timestamp: datetime = Field(
        default_factory=datetime.utcnow,
        description="UTC timestamp of the latest health probe",
    )


class RecentDocumentSummary(BaseModel):
    """Summary item for the Recent Processing Circulars table on Screen 2."""
    id: UUID = Field(..., description="Document UUID")
    title: str = Field(..., description="Official circular title")
    category: str = Field(..., description="Circular category (e.g. Academic, Examination, Fee, Hostel)")
    file_format: str = Field(default="PDF", description="Format: PDF, DOCX, or TXT")
    page_count: int = Field(default=1, description="Total pages in the source PDF")
    chunk_count: int = Field(default=0, description="Extracted and embedded passages")
    status: str = Field(default="Ready", description="Processing lifecycle status (Ready, Processing, Failed)")
    uploaded_at: datetime = Field(..., description="Upload timestamp")

    model_config = {"from_attributes": True}


class NeedsAttentionItem(BaseModel):
    """Alert item for circulars requiring admin review or re-processing."""
    id: UUID = Field(..., description="Document UUID")
    title: str = Field(..., description="Circular title")
    issue: str = Field(..., description="Description of the issue (e.g. 0 chunks extracted, Failed indexing)")
    created_at: datetime = Field(..., description="Timestamp when the issue was flagged")


class OverviewDashboardResponse(BaseModel):
    """Unified payload contract for Screen 2: Overview Dashboard."""
    metrics: DashboardMetrics = Field(..., description="Top 4 operational KPI counts")
    system_health: SystemHealthStatus = Field(..., description="Live infrastructure health state")
    recent_documents: List[RecentDocumentSummary] = Field(
        default_factory=list,
        description="Most recently ingested circulars and versions",
    )
    needs_attention: List[NeedsAttentionItem] = Field(
        default_factory=list,
        description="List of circulars requiring administrative intervention",
    )

