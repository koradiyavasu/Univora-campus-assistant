"""Pydantic schemas for Screen 3: Knowledge Base & Circular Ingestion."""

from typing import List, Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field


class DocumentUploadRequest(BaseModel):
    """Schema for circular document upload metadata."""
    title: str = Field(
        ...,
        min_length=3,
        max_length=255,
        description="Official title of the university circular",
        examples=["End-Semester Examination Schedule - Nov 2026"],
    )
    category: str = Field(
        default="General",
        description="Category classification: Academic, Examination, Fee, Hostel, or General",
        examples=["Examination"],
    )
    target_audience: str = Field(
        default="Students",
        description="Target Audience: Students, Faculty, Visitors, or All",
        examples=["Students"],
    )


class DocumentVersionSummary(BaseModel):
    """Summary of a specific circular document version."""
    id: UUID = Field(..., description="Version UUID")
    version_number: int = Field(..., description="Sequential version counter (e.g. 1, 2)")
    file_path: str = Field(..., description="Relative storage path on server")
    page_count: int = Field(default=1, description="Total pages extracted from PDF")
    chunk_count: int = Field(default=0, description="Total searchable passages indexed")
    created_at: datetime = Field(..., description="Timestamp of version creation")

    model_config = {"from_attributes": True}


class DocumentListItem(BaseModel):
    """Circular document item returned in the Screen 3 Knowledge Base table."""
    id: UUID = Field(..., description="Document UUID")
    title: str = Field(..., description="Official circular title")
    category: str = Field(..., description="Category classification")
    file_format: str = Field(default="PDF", description="Format: PDF, DOCX, or TXT")
    target_audience: str = Field(default="Students", description="Target Audience: Students, Faculty, Visitors, or All")
    status: str = Field(
        default="Processing",
        description="Lifecycle status: Ready, Processing, Deactivated, or Failed",
        examples=["Ready"],
    )
    version: int = Field(default=1, description="Latest active version number")
    page_count: int = Field(default=1, description="Total pages in latest version")
    chunk_count: int = Field(default=0, description="Indexed chunks in latest version")
    created_at: datetime = Field(..., description="Initial upload timestamp")
    updated_at: datetime = Field(..., description="Last modification timestamp")

    model_config = {"from_attributes": True}


class DocumentChunkDetail(BaseModel):
    """Extracted text chunk details with citation coordinates."""
    id: UUID = Field(..., description="Chunk UUID")
    chunk_index: int = Field(..., description="Sequential index within document")
    page_number: int = Field(..., description="Source PDF page number for exact citation")
    chunk_text: str = Field(..., description="Text segment used as evidence for LLM")
    token_count: Optional[int] = Field(None, description="Estimated token count")

    model_config = {"from_attributes": True}


class DocumentDetailResponse(BaseModel):
    """Full detail view of a single circular including active version and indexed passages."""
    id: UUID = Field(..., description="Document UUID")
    title: str = Field(..., description="Official circular title")
    category: str = Field(..., description="Category classification")
    file_format: str = Field(default="PDF", description="Format: PDF, DOCX, or TXT")
    target_audience: str = Field(default="Students", description="Target Audience: Students, Faculty, Visitors, or All")
    status: str = Field(..., description="Lifecycle status")
    created_at: datetime = Field(..., description="Upload timestamp")
    versions: List[DocumentVersionSummary] = Field(default_factory=list, description="Historical versions")
    chunks: List[DocumentChunkDetail] = Field(default_factory=list, description="Extracted searchable chunks")

    model_config = {"from_attributes": True}


class DocumentStatusUpdate(BaseModel):
    """Payload to update circular status (e.g. Deactivate, Activate, Re-index)."""
    status: str = Field(
        ...,
        description="Target status: Ready, Deactivated, or Processing",
        examples=["Deactivated"],
    )



class DocumentCrawlRequest(BaseModel):
    """Payload to crawl a university webpage into the Knowledge Base with optional subpage filtering."""
    url: str = Field(..., description="Target webpage URL (e.g. https://www.marwadiuniversity.ac.in/admission/)")
    title: Optional[str] = Field(None, description="Optional custom title for the page")
    category: str = Field(default="Admissions", description="Category: Admissions, Academic, Examination, Hostel, General")
    target_audience: str = Field(default="All", description="Target Audience: Students, Faculty, Visitors, or All")
    crawl_subpages: bool = Field(default=False, description="Whether to discover and crawl linked subpages")
    max_pages: int = Field(default=1, ge=1, le=200, description="Maximum total pages to crawl (1 to 200)")
    include_paths: Optional[List[str]] = Field(default=None, description="Keywords or path prefixes to include (e.g. ['admission', 'fee'])")
    exclude_paths: Optional[List[str]] = Field(default=None, description="Keywords or path prefixes to exclude (e.g. ['gallery', 'contact', 'login'])")


class CrawlPreviewRequest(BaseModel):
    """Payload to preview child links without indexing or embedding."""
    url: str = Field(..., description="Target website URL to inspect")
    include_paths: Optional[List[str]] = Field(default=None, description="Optional include keywords")
    exclude_paths: Optional[List[str]] = Field(default=None, description="Optional exclude keywords")


class DiscoveredLinkItem(BaseModel):
    """Discovered child link with filter match status."""
    url: str
    is_included: bool
    status_reason: str


class CrawlPreviewResponse(BaseModel):
    """Response showing discovered links and their filter status."""
    root_url: str
    root_title: str
    total_discovered: int
    links: List[DiscoveredLinkItem]
