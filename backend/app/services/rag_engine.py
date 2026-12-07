"""Hybrid RAG Retrieval Engine (pgvector Cosine Search + PostgreSQL Full-Text Keyword Search)."""

from typing import List, Dict, Any, Optional
import logging
from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.settings import BotSettings
from app.services.gemini_service import gemini_service

logger = logging.getLogger(__name__)


class RagEngine:
    """
    Orchestrates high-precision retrieval across university circulars:
    1. Generates 768-dimensional normalized query embedding via Gemini.
    2. Executes pgvector Cosine Distance search (semantic understanding).
    3. Executes PostgreSQL Full-Text Search (keyword precision for codes/numbers).
    4. Merges and re-ranks passages using Reciprocal Rank Fusion (RRF).
    5. Filters by audience role, active document lifecycle, and minimum relevance threshold.
    """

    async def search_passages(
        self,
        query: str,
        user_role: str = "Students",
        db: Optional[AsyncSession] = None,
        top_k: Optional[int] = None,
        min_relevance: Optional[float] = None,
        search_mode: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """
        Retrieve and rank the most relevant circular passages for a given inquiry.

        Args:
            query: The user's natural language question or keyword.
            user_role: Role filter ('Students', 'Faculty', 'Visitors', 'All').
            db: Async SQLAlchemy database session.
            top_k: Max passages to return (defaults to Bot Settings).
            min_relevance: Cosine similarity cutoff (defaults to Bot Settings).
            search_mode: 'Vector', 'Keyword', or 'Hybrid' (defaults to Bot Settings).

        Returns:
            List of ranked passage dictionaries with text, citation metadata, and scores.
        """
        if not db:
            raise ValueError("Database session is required for RAG search.")

        clean_query = query.strip()
        if not clean_query:
            return []

        # Validate user role
        clean_role = user_role.capitalize() if user_role else "Students"
        if clean_role not in {"Students", "Faculty", "Visitors"}:
            clean_role = "Students"

        # 1. Fetch system-wide retrieval configuration from BotSettings
        settings_res = await db.execute(select(BotSettings).where(BotSettings.id == 1))
        bot_settings = settings_res.scalars().first()

        effective_top_k = top_k or (bot_settings.passages_to_model if bot_settings else 5)
        effective_min_relevance = min_relevance if min_relevance is not None else (
            bot_settings.min_relevance if bot_settings else 0.65
        )
        effective_mode = search_mode or (bot_settings.search_mode if bot_settings else "Hybrid")

        logger.info(
            f"RAG search query='{clean_query[:50]}' role='{clean_role}' "
            f"mode='{effective_mode}' top_k={effective_top_k} cutoff={effective_min_relevance}"
        )

        vector_results: List[Dict[str, Any]] = []
        keyword_results: List[Dict[str, Any]] = []

        # 2. Vector Semantic Search (if mode is Vector or Hybrid)
        if effective_mode in {"Vector", "Hybrid"}:
            vector_results = await self._execute_vector_search(
                clean_query, clean_role, effective_top_k * 2, db
            )

        # 3. Full-Text Keyword Search (if mode is Keyword or Hybrid)
        if effective_mode in {"Keyword", "Hybrid"}:
            keyword_results = await self._execute_keyword_search(
                clean_query, clean_role, effective_top_k * 2, db
            )

        # 4. Fusion and Re-ranking
        if effective_mode == "Vector":
            ranked_passages = vector_results
        elif effective_mode == "Keyword":
            ranked_passages = keyword_results
        else:
            # Hybrid Search: Reciprocal Rank Fusion (RRF)
            ranked_passages = self._fuse_results_rrf(vector_results, keyword_results)

        # 5. Filter by Minimum Relevance Cutoff
        qualifying: List[Dict[str, Any]] = []
        for p in ranked_passages:
            sim_score = p.get("relevance_score", 0.0)
            if sim_score >= effective_min_relevance:
                qualifying.append(p)

        return qualifying[:effective_top_k]

    async def _execute_vector_search(
        self,
        query: str,
        user_role: str,
        limit: int,
        db: AsyncSession,
    ) -> List[Dict[str, Any]]:
        """Perform semantic cosine distance retrieval using Gemini embeddings and pgvector."""
        try:
            query_embedding = await gemini_service.generate_embedding(query)
            vector_str = f"[{','.join(str(f) for f in query_embedding)}]"

            sql = text(
                f"""
                SELECT 
                    c.id AS chunk_id,
                    c.chunk_text,
                    c.page_number,
                    c.section_title,
                    d.id AS document_id,
                    d.title AS document_title,
                    d.file_format AS document_format,
                    d.category AS document_category,
                    1 - (c.embedding <=> '{vector_str}'::vector) AS relevance_score
                FROM document_chunks c
                JOIN document_versions v ON c.version_id = v.id
                JOIN documents d ON v.document_id = d.id
                WHERE d.status IN ('Ready', 'Active')
                  AND (d.target_audience = :user_role OR d.target_audience = 'All')
                  AND c.embedding IS NOT NULL
                ORDER BY c.embedding <=> '{vector_str}'::vector ASC
                LIMIT :limit;
                """
            )

            result = await db.execute(sql, {"limit": limit, "user_role": user_role})
            rows = result.fetchall()

            passages = []
            for r in rows:
                score = float(r.relevance_score) if r.relevance_score is not None else 0.0
                passages.append({
                    "chunk_id": r.chunk_id,
                    "document_id": r.document_id,
                    "document_title": r.document_title,
                    "file_format": getattr(r, "document_format", "PDF") or "PDF",
                    "category": r.document_category,
                    "page_number": r.page_number or 1,
                    "section_title": r.section_title or "",
                    "chunk_text": r.chunk_text,
                    "relevance_score": round(score, 3),
                    "search_source": "vector",
                })
            return passages
        except Exception as exc:
            logger.error(f"Vector search failed: {exc}")
            return []

    async def _execute_keyword_search(
        self,
        query: str,
        user_role: str,
        limit: int,
        db: AsyncSession,
    ) -> List[Dict[str, Any]]:
        """Perform full-text keyword search using PostgreSQL textsearch ts_rank."""
        try:
            sql = text(
                """
                SELECT 
                    c.id AS chunk_id,
                    c.chunk_text,
                    c.page_number,
                    c.section_title,
                    d.id AS document_id,
                    d.title AS document_title,
                    d.file_format AS document_format,
                    d.category AS document_category,
                    ts_rank_cd(
                        to_tsvector('english', c.chunk_text),
                        plainto_tsquery('english', :query)
                    ) AS text_rank
                FROM document_chunks c
                JOIN document_versions v ON c.version_id = v.id
                JOIN documents d ON v.document_id = d.id
                WHERE d.status IN ('Ready', 'Active')
                  AND (d.target_audience = :user_role OR d.target_audience = 'All')
                  AND to_tsvector('english', c.chunk_text) @@ plainto_tsquery('english', :query)
                ORDER BY text_rank DESC
                LIMIT :limit;
                """
            )

            result = await db.execute(sql, {"query": query, "limit": limit, "user_role": user_role})
            rows = result.fetchall()

            passages = []
            for r in rows:
                rank_score = float(r.text_rank) if r.text_rank is not None else 0.0
                # Scale ts_rank into a normalized relevance proxy
                normalized_score = min(0.70 + (rank_score * 0.3), 0.95)
                passages.append({
                    "chunk_id": r.chunk_id,
                    "document_id": r.document_id,
                    "document_title": r.document_title,
                    "file_format": getattr(r, "document_format", "PDF") or "PDF",
                    "category": r.document_category,
                    "page_number": r.page_number or 1,
                    "section_title": r.section_title or "",
                    "chunk_text": r.chunk_text,
                    "relevance_score": round(normalized_score, 3),
                    "search_source": "keyword",
                })
            return passages
        except Exception as exc:
            logger.warning(f"Keyword search failed or no matches: {exc}")
            return []

    def _fuse_results_rrf(
        self,
        vector_results: List[Dict[str, Any]],
        keyword_results: List[Dict[str, Any]],
        k: int = 60,
    ) -> List[Dict[str, Any]]:
        """
        Merge and rank search results using standard Reciprocal Rank Fusion (RRF).
        RRF Score = 1 / (k + rank_vector) + 1 / (k + rank_keyword)
        """
        merged: Dict[Any, Dict[str, Any]] = {}
        rrf_scores: Dict[Any, float] = {}

        for rank, p in enumerate(vector_results, start=1):
            cid = p["chunk_id"]
            merged[cid] = p
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (k + rank))

        for rank, p in enumerate(keyword_results, start=1):
            cid = p["chunk_id"]
            if cid not in merged:
                merged[cid] = p
            else:
                # If matched both, preserve the higher vector relevance score
                merged[cid]["search_source"] = "hybrid"
            rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (k + rank))

        # Sort by RRF combined score descending
        sorted_chunk_ids = sorted(rrf_scores.keys(), key=lambda cid: rrf_scores[cid], reverse=True)
        return [merged[cid] for cid in sorted_chunk_ids]


rag_engine = RagEngine()
