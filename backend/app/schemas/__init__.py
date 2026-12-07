"""Pydantic schemas package for Univora."""

from app.schemas.auth import LoginRequest, TokenResponse, UserProfile, TokenData
from app.schemas.dashboard import (
    DashboardMetrics,
    SystemHealthStatus,
    RecentDocumentSummary,
    NeedsAttentionItem,
    OverviewDashboardResponse,
)
from app.schemas.document import (
    DocumentUploadRequest,
    DocumentVersionSummary,
    DocumentListItem,
    DocumentChunkDetail,
    DocumentDetailResponse,
    DocumentStatusUpdate,
)
from app.schemas.settings import (
    AnswerCitation,
    BotSettingsResponse,
    BotSettingsUpdate,
    TestChatRequest,
    TestChatResponse,
)

__all__ = [
    "LoginRequest",
    "TokenResponse",
    "UserProfile",
    "TokenData",
    "DashboardMetrics",
    "SystemHealthStatus",
    "RecentDocumentSummary",
    "NeedsAttentionItem",
    "OverviewDashboardResponse",
    "DocumentUploadRequest",
    "DocumentVersionSummary",
    "DocumentListItem",
    "DocumentChunkDetail",
    "DocumentDetailResponse",
    "DocumentStatusUpdate",
    "AnswerCitation",
    "BotSettingsResponse",
    "BotSettingsUpdate",
    "TestChatRequest",
    "TestChatResponse",
]
