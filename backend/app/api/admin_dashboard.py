"""Overview Dashboard API endpoint (Screen 2): Key Metrics, System Health, and Ingestion logs."""

from datetime import datetime, timedelta, timezone
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.admin_auth import get_current_admin_user
from app.models.user import User
from app.models.document import Document, DocumentVersion
from app.models.chunk import DocumentChunk
from app.models.conversation import Message
from app.schemas.dashboard import (
    DashboardMetrics,
    SystemHealthStatus,
    RecentDocumentSummary,
    NeedsAttentionItem,
    OverviewDashboardResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/dashboard", tags=["Admin Dashboard"])


@router.get(
    "/overview",
    response_model=OverviewDashboardResponse,
    summary="Get Overview Dashboard Data",
    description="Retrieve high-level KPI metrics, live system health, recent processing logs, and items needing attention.",
)
async def get_dashboard_overview(
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> OverviewDashboardResponse:
    """Aggregate database records into the unified Screen 2 Dashboard contract."""
    try:
        # 1. Total Active Approved Circulars
        docs_query = await db.execute(
            select(func.count(Document.id)).where(Document.status.in_(["Ready", "Active"]))
        )
        active_circulars = docs_query.scalar() or 0

        # 2. Total Searchable Chunks (only from Ready/Active approved circulars)
        chunks_query = await db.execute(
            select(func.count(DocumentChunk.id))
            .join(DocumentVersion, DocumentChunk.version_id == DocumentVersion.id)
            .join(Document, DocumentVersion.document_id == Document.id)
            .where(Document.status.in_(["Ready", "Active"]))
        )
        searchable_chunks = chunks_query.scalar() or 0

        # 3. Weekly Questions Count (last 7 rolling days)
        seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
        weekly_queries_res = await db.execute(
            select(func.count(Message.id)).where(
                Message.role == "user",
                Message.created_at >= seven_days_ago,
            )
        )
        weekly_queries = weekly_queries_res.scalar() or 0

        # 4. Unanswered / Fallback Rate
        total_answers_res = await db.execute(
            select(func.count(Message.id)).where(
                Message.role == "assistant",
                Message.created_at >= seven_days_ago,
            )
        )
        total_answers = total_answers_res.scalar() or 0

        fallback_answers_res = await db.execute(
            select(func.count(Message.id)).where(
                Message.role == "assistant",
                Message.created_at >= seven_days_ago,
                Message.result_status == "No source",
            )
        )
        fallback_answers = fallback_answers_res.scalar() or 0

        unanswered_rate = (
            round((fallback_answers / total_answers) * 100, 1)
            if total_answers > 0
            else 0.0
        )

        metrics = DashboardMetrics(
            active_circulars_count=active_circulars,
            searchable_chunks_count=searchable_chunks,
            weekly_queries_count=weekly_queries,
            unanswered_rate_percentage=unanswered_rate,
        )

        # 5. System Health Check
        db_connected = True
        vector_ready = True
        try:
            # Verify database & pgvector responsiveness
            await db.execute(text("SELECT 1;"))
            vec_test = await db.execute(
                text("SELECT extname FROM pg_extension WHERE extname = 'vector';")
            )
            if not vec_test.scalar():
                vector_ready = False
        except Exception as e:
            logger.error(f"Health check DB probe error: {e}")
            db_connected = False
            vector_ready = False

        system_health = SystemHealthStatus(
            database_connected=db_connected,
            vector_extension_ready=vector_ready,
            ai_service_status="Operational",
            last_health_check_timestamp=datetime.now(timezone.utc),
        )

        # 6. Recent Documents (Latest 5 circulars)
        recent_docs_query = await db.execute(
            select(Document).order_by(Document.created_at.desc()).limit(5)
        )
        recent_docs_records = recent_docs_query.scalars().all()

        recent_documents: List[RecentDocumentSummary] = []
        needs_attention: List[NeedsAttentionItem] = []

        for doc in recent_docs_records:
            # Query the latest version for chunk count
            version_query = await db.execute(
                select(DocumentVersion)
                .where(DocumentVersion.document_id == doc.id)
                .order_by(DocumentVersion.version_number.desc())
            )
            latest_version = version_query.scalars().first()

            # Compute actual page count from chunks
            p_query = await db.execute(
                select(func.max(DocumentChunk.page_number))
                .where(DocumentChunk.version_id == latest_version.id)
            ) if latest_version else None
            actual_page_count = (p_query.scalar() if p_query else None) or 1
            chunk_count = latest_version.chunk_count if latest_version else 0

            recent_documents.append(
                RecentDocumentSummary(
                    id=doc.id,
                    title=doc.title,
                    category=doc.category,
                    file_format=getattr(doc, 'file_format', 'PDF') or 'PDF',
                    page_count=actual_page_count,
                    chunk_count=chunk_count,
                    status=doc.status,
                    uploaded_at=doc.created_at,
                )
            )

            # Check if this document needs attention
            if doc.status == "Failed":
                needs_attention.append(
                    NeedsAttentionItem(
                        id=doc.id,
                        title=doc.title,
                        issue="Circular indexing failed during background processing.",
                        created_at=doc.created_at,
                    )
                )
            elif doc.status == "Ready" and chunk_count == 0:
                needs_attention.append(
                    NeedsAttentionItem(
                        id=doc.id,
                        title=doc.title,
                        issue="No searchable passages extracted from the document.",
                        created_at=doc.created_at,
                    )
                )

        return OverviewDashboardResponse(
            metrics=metrics,
            system_health=system_health,
            recent_documents=recent_documents,
            needs_attention=needs_attention,
        )

    except Exception as exc:
        logger.error(f"Error fetching dashboard overview: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch overview dashboard: {str(exc)}",
        )
