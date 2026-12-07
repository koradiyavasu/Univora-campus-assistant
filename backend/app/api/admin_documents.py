"""Admin Documents API: Document upload, async ingestion pipeline, and lifecycle management (Screen 3)."""

import os
import uuid
import hashlib
import asyncio
from pathlib import Path
from typing import List, Optional, Dict, Any, Set
import logging
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, status, Query
from sqlalchemy import select, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db, AsyncSessionLocal
from app.api.admin_auth import get_current_admin_user
from app.models.user import User
from app.models.document import Document, DocumentVersion
from app.models.chunk import DocumentChunk
from app.services.document_parser import document_parser, DocumentParserError
from app.services.text_chunker import text_chunker
from app.services.gemini_service import gemini_service
from app.services.web_crawler import web_crawler_service
from app.schemas.document import (
    DocumentListItem,
    DocumentDetailResponse,
    DocumentStatusUpdate,
    DocumentChunkDetail,
    DocumentVersionSummary,
    DocumentCrawlRequest,
    CrawlPreviewRequest,
    CrawlPreviewResponse,
    DiscoveredLinkItem,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/documents", tags=["Admin Knowledge Base"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


async def process_document_ingestion(document_id: uuid.UUID, version_id: uuid.UUID, file_path: str):
    """
    Background worker task:
    1. Parses file text page-by-page.
    2. Chunks text into ~800 char passages preserving page citations.
    3. Generates 768-dim Gemini vector embeddings.
    4. Saves chunks to PostgreSQL and marks document as 'Ready'.
    """
    logger.info(f"Starting background ingestion for document_id={document_id}, version_id={version_id}")
    async with AsyncSessionLocal() as session:
        try:
            # 1. Parse document text
            pages_content = document_parser.parse_file(file_path)
            total_pages = len(pages_content)

            # 2. Chunk text with page tracking
            chunks_data = text_chunker.chunk_document_pages(pages_content)
            if not chunks_data:
                raise ValueError("No extractable passages generated from document text.")

            # Clean out any previous chunks for this version (in case of reindex)
            await session.execute(
                delete(DocumentChunk).where(DocumentChunk.version_id == version_id)
            )

            # 3. Generate Gemini vector embeddings (in batches)
            chunk_texts = [c["chunk_text"] for c in chunks_data]
            embeddings = await gemini_service.generate_embeddings_batch(chunk_texts)

            # 4. Insert chunks into PostgreSQL
            for idx, chunk_info in enumerate(chunks_data):
                embedding_vector = embeddings[idx] if idx < len(embeddings) else None
                chunk_record = DocumentChunk(
                    version_id=version_id,
                    chunk_index=chunk_info["chunk_index"],
                    page_number=chunk_info["page_number"],
                    chunk_text=chunk_info["chunk_text"],
                    embedding=embedding_vector,
                )
                session.add(chunk_record)

            # 5. Update Version and Document status to Ready
            version_res = await session.execute(select(DocumentVersion).where(DocumentVersion.id == version_id))
            version_record = version_res.scalars().first()
            if version_record:
                version_record.chunk_count = len(chunks_data)
                version_record.processing_status = "Completed"

            doc_res = await session.execute(select(Document).where(Document.id == document_id))
            doc_record = doc_res.scalars().first()
            if doc_record:
                doc_record.status = "Ready"

            await session.commit()
            logger.info(
                f"Document ingestion complete! doc_id={document_id}: {total_pages} pages, {len(chunks_data)} chunks indexed."
            )

        except Exception as exc:
            logger.error(f"Background ingestion failed for doc_id={document_id}: {exc}", exc_info=True)
            await session.rollback()
            try:
                # Mark document as Failed
                doc_res = await session.execute(select(Document).where(Document.id == document_id))
                doc_record = doc_res.scalars().first()
                if doc_record:
                    doc_record.status = "Failed"
                    await session.commit()
            except Exception as e:
                logger.error(f"Failed to update document status to 'Failed': {e}")


@router.post(
    "",
    response_model=DocumentListItem,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and ingest a university circular",
    description="Upload a PDF/DOCX/TXT notice and trigger asynchronous background text extraction and vector embedding.",
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(..., min_length=3, max_length=255),
    category: str = Form(default="General"),
    target_audience: str = Form(default="Students"),
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListItem:
    """Validate file, save to storage, register DB records, and dispatch background indexing."""
    filename = file.filename or "circular.pdf"
    ext = Path(filename).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed extensions: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    # Validate file size (max 20 MB)
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_BYTES // (1024*1024)} MB.",
        )
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty (0 bytes).",
        )

    # Securely write file to UPLOAD_DIR
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)

    unique_filename = f"{uuid.uuid4()}_{filename}"
    saved_file_path = upload_dir / unique_filename

    with open(saved_file_path, "wb") as f:
        f.write(content)

    # Calculate SHA-256 Checksum
    file_checksum = hashlib.sha256(content).hexdigest()

    valid_audiences = {"Students", "Faculty", "Visitors", "All"}
    clean_audience = target_audience.capitalize()
    if clean_audience not in valid_audiences:
        clean_audience = "Students"

    # 1. Create Document Record
    new_doc = Document(
        title=title.strip(),
        category=category.strip(),
        target_audience=clean_audience,
        source_filename=filename,
        file_format=ext.replace(".", "").upper(),
        file_size_bytes=len(content),
        status="Processing",
    )
    db.add(new_doc)
    await db.flush()

    # 2. Create Initial Version Record (v1)
    new_version = DocumentVersion(
        document_id=new_doc.id,
        version_number=1,
        file_path=str(saved_file_path),
        checksum=file_checksum,
        uploaded_by=current_user.id,
        processing_status="Processing",
        chunk_count=0,
    )
    db.add(new_version)
    await db.flush()

    # Link Document current_version_id
    new_doc.current_version_id = new_version.id
    await db.commit()
    await db.refresh(new_doc)

    # 3. Dispatch async background task for parsing + embedding
    background_tasks.add_task(
        process_document_ingestion,
        document_id=new_doc.id,
        version_id=new_version.id,
        file_path=str(saved_file_path),
    )

    logger.info(f"Admin '{current_user.email}' uploaded circular '{new_doc.title}' (ID: {new_doc.id}). Processing dispatched.")

    return DocumentListItem(
        id=new_doc.id,
        title=new_doc.title,
        category=new_doc.category,
        file_format=new_doc.file_format,
        target_audience=new_doc.target_audience,
        status=new_doc.status,
        version=1,
        page_count=1,
        chunk_count=0,
        created_at=new_doc.created_at,
        updated_at=new_doc.updated_at,
    )


@router.get(
    "",
    response_model=List[DocumentListItem],
    summary="List all circular documents",
    description="Retrieve all university circulars with their latest version metadata, page count, and chunk counts.",
)
async def list_documents(
    category: Optional[str] = Query(None, description="Filter by category"),
    status: Optional[str] = Query(None, description="Filter by status (Ready, Processing, Deactivated, Failed)"),
    search: Optional[str] = Query(None, description="Search by title keyword"),
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> List[DocumentListItem]:
    """Retrieve circulars with latest version metadata."""
    query = select(Document).order_by(Document.created_at.desc())

    if category:
        query = query.where(Document.category == category)
    if status:
        query = query.where(Document.status == status)
    if search:
        query = query.where(Document.title.ilike(f"%{search.strip()}%"))

    result = await db.execute(query)
    documents = result.scalars().all()

    items: List[DocumentListItem] = []
    for doc in documents:
        # Fetch latest version for chunk stats
        v_query = await db.execute(
            select(DocumentVersion)
            .where(DocumentVersion.document_id == doc.id)
            .order_by(DocumentVersion.version_number.desc())
        )
        latest_v = v_query.scalars().first()

        # Compute actual page count from extracted chunks
        p_query = await db.execute(
            select(func.max(DocumentChunk.page_number))
            .where(DocumentChunk.version_id == latest_v.id)
        ) if latest_v else None
        actual_page_count = (p_query.scalar() if p_query else None) or 1

        items.append(
            DocumentListItem(
                id=doc.id,
                title=doc.title,
                category=doc.category,
                file_format=getattr(doc, 'file_format', 'PDF') or 'PDF',
                target_audience=getattr(doc, 'target_audience', 'Students'),
                status=doc.status,
                version=latest_v.version_number if latest_v else 1,
                page_count=actual_page_count,
                chunk_count=latest_v.chunk_count if latest_v else 0,
                created_at=doc.created_at,
                updated_at=doc.updated_at,
            )
        )

    return items


@router.get(
    "/{document_id}",
    response_model=DocumentDetailResponse,
    summary="Get single document detail and chunks",
    description="Retrieve full circular details, historical versions, and extracted text chunks with page coordinates.",
)
async def get_document_detail(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailResponse:
    """Fetch single document record with versions and chunks."""
    doc_res = await db.execute(select(Document).where(Document.id == document_id))
    doc = doc_res.scalars().first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Circular document with ID {document_id} not found.",
        )

    # Fetch versions
    v_res = await db.execute(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == doc.id)
        .order_by(DocumentVersion.version_number.desc())
    )
    versions = v_res.scalars().all()
    latest_version = versions[0] if versions else None

    # Fetch chunks for latest version
    chunks: List[DocumentChunkDetail] = []
    if latest_version:
        c_res = await db.execute(
            select(DocumentChunk)
            .where(DocumentChunk.version_id == latest_version.id)
            .order_by(DocumentChunk.chunk_index)
        )
        chunk_records = c_res.scalars().all()
        for c in chunk_records:
            chunks.append(
                DocumentChunkDetail(
                    id=c.id,
                    chunk_index=c.chunk_index,
                    page_number=c.page_number,
                    chunk_text=c.chunk_text,
                    token_count=c.char_count // 4,
                )
            )

    return DocumentDetailResponse(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        status=doc.status,
        created_at=doc.created_at,
        versions=[
            DocumentVersionSummary(
                id=v.id,
                version_number=v.version_number,
                file_path=v.file_path,
                page_count=v.page_count,
                chunk_count=v.chunk_count,
                created_at=v.created_at,
            )
            for v in versions
        ],
        chunks=chunks,
    )


@router.patch(
    "/{document_id}/status",
    response_model=DocumentListItem,
    summary="Update circular lifecycle status",
    description="Toggle document status between Ready and Deactivated (to exclude outdated notices from RAG search).",
)
async def update_document_status(
    document_id: uuid.UUID,
    payload: DocumentStatusUpdate,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListItem:
    """Update document status."""
    valid_statuses = {"Ready", "Deactivated", "Processing", "Active"}
    if payload.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{payload.status}'. Allowed: {', '.join(valid_statuses)}",
        )

    doc_res = await db.execute(select(Document).where(Document.id == document_id))
    doc = doc_res.scalars().first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found.",
        )

    doc.status = payload.status
    await db.commit()
    await db.refresh(doc)

    logger.info(f"Admin '{current_user.email}' updated doc '{doc.title}' status to '{doc.status}'")

    # Fetch latest version stats and compute page count
    v_res = await db.execute(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == doc.id)
        .order_by(DocumentVersion.version_number.desc())
    )
    latest_v = v_res.scalars().first()

    p_query = await db.execute(
        select(func.max(DocumentChunk.page_number))
        .where(DocumentChunk.version_id == latest_v.id)
    ) if latest_v else None
    actual_pages = (p_query.scalar() if p_query else None) or 1

    return DocumentListItem(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        target_audience=getattr(doc, 'target_audience', 'Students'),
        status=doc.status,
        version=latest_v.version_number if latest_v else 1,
        page_count=actual_pages,
        chunk_count=latest_v.chunk_count if latest_v else 0,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


@router.post(
    "/{document_id}/reindex",
    response_model=DocumentListItem,
    summary="Trigger document re-indexing",
    description="Re-run text parsing, chunking, and Gemini vector embedding on the latest version of a circular.",
)
async def reindex_document(
    document_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListItem:
    """Re-trigger background ingestion for an existing circular."""
    doc_res = await db.execute(select(Document).where(Document.id == document_id))
    doc = doc_res.scalars().first()

    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document with ID {document_id} not found.",
        )

    v_res = await db.execute(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == doc.id)
        .order_by(DocumentVersion.version_number.desc())
    )
    latest_v = v_res.scalars().first()

    if not latest_v:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document has no versions to reindex.",
        )

    # Set status back to Processing
    doc.status = "Processing"
    await db.commit()
    await db.refresh(doc)

    # Dispatch background worker based on document format
    if getattr(doc, "file_format", "PDF") in {"URL", "WEB"}:
        background_tasks.add_task(
            process_webpage_crawl_ingestion,
            document_id=doc.id,
            version_id=latest_v.id,
            url=latest_v.file_path,
        )
    else:
        background_tasks.add_task(
            process_document_ingestion,
            document_id=doc.id,
            version_id=latest_v.id,
            file_path=latest_v.file_path,
        )

    logger.info(f"Admin '{current_user.email}' requested re-indexing for circular '{doc.title}' (ID: {doc.id})")

    p_query = await db.execute(
        select(func.max(DocumentChunk.page_number))
        .where(DocumentChunk.version_id == latest_v.id)
    )
    actual_pages = p_query.scalar() or 1

    return DocumentListItem(
        id=doc.id,
        title=doc.title,
        category=doc.category,
        target_audience=getattr(doc, 'target_audience', 'Students'),
        status=doc.status,
        version=latest_v.version_number,
        page_count=actual_pages,
        chunk_count=latest_v.chunk_count,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )



async def _ingest_single_crawled_page(
    session: AsyncSession,
    document_id: uuid.UUID,
    version_id: uuid.UUID,
    page_data: Dict[str, Any],
) -> int:
    """Chunk, embed, and persist a single crawled HTML page into PostgreSQL."""
    page_title = page_data["title"]
    page_url = page_data["url"]
    text_content = page_data["text"]

    pages_content = [{
        "page_number": 1,
        "text": text_content,
        "section_title": page_title,
        "source_url": page_url,
    }]

    chunks_data = text_chunker.chunk_document_pages(pages_content)
    if not chunks_data:
        raise ValueError(f"No extractable text chunks produced for '{page_url}'.")

    chunk_texts = [c["chunk_text"] for c in chunks_data]
    embeddings = await gemini_service.generate_embeddings_batch(chunk_texts)

    # Clear existing chunks if re-crawling an existing version
    await session.execute(
        delete(DocumentChunk).where(DocumentChunk.version_id == version_id)
    )

    for idx, c in enumerate(chunks_data):
        embedding_vector = embeddings[idx] if idx < len(embeddings) else None
        chunk_record = DocumentChunk(
            version_id=version_id,
            chunk_index=c["chunk_index"],
            chunk_text=c["chunk_text"],
            page_number=c["page_number"],
            section_title=c.get("section_title") or page_title,
            embedding=embedding_vector,
            metadata_json={
                "source_url": page_url,
                "source_type": "webpage",
                "page_title": page_title,
            },
        )
        session.add(chunk_record)

    v_res = await session.execute(select(DocumentVersion).where(DocumentVersion.id == version_id))
    version_obj = v_res.scalars().first()
    if version_obj:
        version_obj.chunk_count = len(chunks_data)
        version_obj.processing_status = "Completed"

    d_res = await session.execute(select(Document).where(Document.id == document_id))
    doc_obj = d_res.scalars().first()
    if doc_obj:
        if doc_obj.title.startswith("Web: ") and page_title:
            doc_obj.title = page_title[:250]
        doc_obj.status = "Ready"

    await session.commit()
    return len(chunks_data)


async def process_webpage_crawl_ingestion(
    document_id: uuid.UUID,
    version_id: uuid.UUID,
    url: str,
    crawl_subpages: bool = False,
    max_pages: int = 1,
    include_paths: Optional[List[str]] = None,
    exclude_paths: Optional[List[str]] = None,
):
    """
    Background worker task for Webpage Crawling:
    1. Fetches and ingests the root URL and commits immediately.
    2. If crawl_subpages=True, discovers child links, skips already-indexed URLs,
       and saves each child page as its own Document with polite rate-limit pacing.
    """
    logger.info(
        f"Starting background web crawl ingestion for document_id={document_id}, url='{url}', "
        f"subpages={crawl_subpages}, max_pages={max_pages}"
    )
    root_category = "General"
    root_audience = "All"

    async with AsyncSessionLocal() as session:
        try:
            d_res = await session.execute(select(Document).where(Document.id == document_id))
            root_doc = d_res.scalars().first()
            if root_doc:
                root_category = root_doc.category
                root_audience = root_doc.target_audience

            root_data = await asyncio.to_thread(web_crawler_service.crawl_single_page, url)
            root_chunks = await _ingest_single_crawled_page(session, document_id, version_id, root_data)
            logger.info(f"Root webpage indexed: '{url}' -> {root_chunks} chunks Ready.")
        except Exception as exc:
            logger.error(f"Root webpage crawl ingestion FAILED for '{url}': {exc}", exc_info=True)
            await session.rollback()
            d_res = await session.execute(select(Document).where(Document.id == document_id))
            doc_obj = d_res.scalars().first()
            if doc_obj:
                doc_obj.status = "Failed"
                await session.commit()
            return

        if not (crawl_subpages and max_pages > 1):
            return

        # Gather already-indexed URLs so we never duplicate existing pages
        existing_res = await session.execute(
            select(Document.source_filename).where(
                Document.file_format.in_(["URL", "WEB"]),
                Document.status == "Ready",
            )
        )
        existing_urls: Set[str] = {
            row[0].rstrip("/").lower()
            for row in existing_res.all()
            if row[0]
        }

        candidates = web_crawler_service.rank_candidate_links(
            root_data=root_data,
            include_paths=include_paths,
            exclude_paths=exclude_paths,
            existing_urls=existing_urls,
        )
        subpage_cap = max(0, min(max_pages, 200) - 1)
        target_links = candidates[:subpage_cap]

        logger.info(
            f"Discovered {len(candidates)} uncrawled child links for '{url}'. "
            f"Processing {len(target_links)} subpages with polite pacing..."
        )

        success_count = 0
        for idx, child_url in enumerate(target_links, start=1):
            # Polite delay between pages to respect Gemini 30,000 TPM free-tier limit
            await asyncio.sleep(4.0)

            norm_child = child_url.rstrip("/").lower()
            if norm_child in existing_urls:
                continue

            try:
                child_data = await asyncio.to_thread(web_crawler_service.crawl_single_page, child_url)

                child_doc = Document(
                    title=child_data["title"][:250],
                    category=root_category,
                    target_audience=root_audience,
                    source_filename=child_url[:255],
                    file_format="URL",
                    file_size_bytes=0,
                    status="Processing",
                )
                session.add(child_doc)
                await session.flush()

                child_version = DocumentVersion(
                    document_id=child_doc.id,
                    version_number=1,
                    file_path=child_url[:255],
                    checksum=hashlib.sha256(child_url.encode("utf-8")).hexdigest(),
                    chunk_count=0,
                    processing_status="Processing",
                )
                session.add(child_version)
                await session.flush()

                child_doc.current_version_id = child_version.id
                chunk_cnt = await _ingest_single_crawled_page(session, child_doc.id, child_version.id, child_data)
                existing_urls.add(norm_child)
                success_count += 1
                logger.info(
                    f"[{idx}/{len(target_links)}] Child webpage indexed: '{child_url}' -> {chunk_cnt} chunks Ready."
                )
            except Exception as child_exc:
                logger.warning(f"[{idx}/{len(target_links)}] Skipping child URL '{child_url}': {child_exc}")
                await session.rollback()

        logger.info(
            f"Multi-page crawl finished for '{url}': {success_count}/{len(target_links)} subpages saved Ready."
        )


@router.post(
    "/crawl",
    response_model=DocumentListItem,
    status_code=status.HTTP_201_CREATED,
    summary="Crawl University Web Page",
    description="Fetch and ingest a university webpage and optional subpages with include/exclude filters into the Knowledge Base.",
)
async def crawl_university_webpage(
    payload: DocumentCrawlRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentListItem:
    """Trigger background crawler for a university webpage."""
    target_url = payload.url.strip()
    if not (target_url.startswith("http://") or target_url.startswith("https://")):
        target_url = f"https://{target_url}"

    # Default title to custom or URL domain
    doc_title = payload.title.strip() if payload.title else f"Web: {target_url.split('//')[-1][:50]}"

    new_doc = Document(
        title=doc_title,
        category=payload.category,
        target_audience=payload.target_audience,
        source_filename=target_url,
        file_format="URL",
        file_size_bytes=0,
        status="Processing",
    )
    db.add(new_doc)
    await db.flush()

    new_version = DocumentVersion(
        document_id=new_doc.id,
        version_number=1,
        file_path=target_url,
        checksum=hashlib.sha256(target_url.encode("utf-8")).hexdigest(),
        chunk_count=0,
        processing_status="Processing",
    )
    db.add(new_version)
    await db.flush()

    new_doc.current_version_id = new_version.id
    await db.commit()
    await db.refresh(new_doc)

    # Dispatch background crawler & vector ingestion
    background_tasks.add_task(
        process_webpage_crawl_ingestion,
        document_id=new_doc.id,
        version_id=new_version.id,
        url=target_url,
        crawl_subpages=payload.crawl_subpages,
        max_pages=payload.max_pages,
        include_paths=payload.include_paths,
        exclude_paths=payload.exclude_paths,
    )

    return DocumentListItem(
        id=new_doc.id,
        title=new_doc.title,
        category=new_doc.category,
        file_format="URL",
        target_audience=new_doc.target_audience,
        status=new_doc.status,
        version=1,
        page_count=payload.max_pages if payload.crawl_subpages else 1,
        chunk_count=0,
        created_at=new_doc.created_at,
        updated_at=new_doc.updated_at,
    )


@router.post(
    "/crawl/preview",
    response_model=CrawlPreviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Preview Discovered Subpage Links",
    description="Inspects the webpage HTML, discovers child links, and applies include/exclude filters without embedding or modifying the database.",
)
async def preview_webpage_child_links(
    payload: CrawlPreviewRequest,
    current_user: User = Depends(get_current_admin_user),
) -> CrawlPreviewResponse:
    """Fast inspection of child links on a university webpage."""
    target_url = payload.url.strip()
    if not (target_url.startswith("http://") or target_url.startswith("https://")):
        target_url = f"https://{target_url}"

    try:
        page_data = web_crawler_service.crawl_single_page(target_url)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not fetch target webpage: {exc}",
        )

    clean_include = [p.strip().lower() for p in (payload.include_paths or []) if p.strip()]
    clean_exclude = [p.strip().lower() for p in (payload.exclude_paths or []) if p.strip()]

    all_links = page_data.get("child_links", [])
    inspected_items: List[DiscoveredLinkItem] = []

    for link in all_links[:30]:  # Inspect first 30 discovered links
        link_lower = link.lower()
        if any(exc in link_lower for exc in clean_exclude):
            inspected_items.append(DiscoveredLinkItem(
                url=link,
                is_included=False,
                status_reason="Excluded by path filter",
            ))
        elif clean_include:
            if any(inc in link_lower for inc in clean_include):
                inspected_items.append(DiscoveredLinkItem(
                    url=link,
                    is_included=True,
                    status_reason="Matches include filter",
                ))
            else:
                inspected_items.append(DiscoveredLinkItem(
                    url=link,
                    is_included=False,
                    status_reason="Does not match include filter",
                ))
        else:
            inspected_items.append(DiscoveredLinkItem(
                url=link,
                is_included=True,
                status_reason="Eligible (No include restriction)",
            ))

    return CrawlPreviewResponse(
        root_url=target_url,
        root_title=page_data.get("title") or "University Webpage",
        total_discovered=len(all_links),
        links=inspected_items,
    )
