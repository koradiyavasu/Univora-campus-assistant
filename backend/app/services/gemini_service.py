"""Gemini API Integration: 768-dim Embeddings, grounded RAG synthesis, and zero-hallucination guardrails."""

import asyncio
from typing import List, Optional, Dict, Any
import logging
from google import genai
from google.genai import types

from app.core.config import settings

logger = logging.getLogger(__name__)


class GeminiService:
    """Manages Gemini Client lifecycle, vector embeddings generation, and grounded Q&A answering."""

    def __init__(self):
        self._client: Optional[genai.Client] = None

    def _get_client(self) -> genai.Client:
        """Lazy-initialize and return the Google GenAI client."""
        if self._client is None:
            if not settings.GEMINI_API_KEY:
                raise ValueError("GEMINI_API_KEY is not set in application configuration.")
            self._client = genai.Client(api_key=settings.GEMINI_API_KEY)
        return self._client

    async def generate_embedding(self, text: str, max_retries: int = 5) -> List[float]:
        """
        Generate a 768-dimensional normalized vector embedding for a single text chunk
        with automatic exponential backoff on 429 Rate Limits.
        
        Args:
            text: Text passage or query string.
            max_retries: Maximum attempts on 429 quota spikes.
            
        Returns:
            List of 768 floating-point numbers.
        """
        client = self._get_client()
        clean_text = text.strip()
        if not clean_text:
            return [0.0] * 768

        delay = 2.0
        for attempt in range(1, max_retries + 1):
            try:
                response = client.models.embed_content(
                    model=settings.GEMINI_EMBEDDING_MODEL,
                    contents=clean_text,
                    config=types.EmbedContentConfig(output_dimensionality=768),
                )
                if hasattr(response, "embeddings") and len(response.embeddings) > 0:
                    return list(response.embeddings[0].values)
                elif hasattr(response, "embedding") and hasattr(response.embedding, "values"):
                    return list(response.embedding.values)
                else:
                    raise ValueError("Unexpected embedding response structure from Gemini API.")
            except Exception as exc:
                err_str = str(exc)
                if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                    logger.warning(
                        f"Gemini API rate limit hit (attempt {attempt}/{max_retries}). "
                        f"Backing off for {delay:.1f}s before retrying..."
                    )
                    await asyncio.sleep(delay)
                    delay = min(delay * 2, 30.0)
                else:
                    logger.error(f"Error generating embedding with Gemini API: {exc}")
                    if attempt == max_retries:
                        raise
                    await asyncio.sleep(1.0)

        raise RuntimeError(f"Failed to generate embedding after {max_retries} retries due to persistent rate limiting.")

    async def generate_embeddings_batch(self, texts: List[str], max_retries: int = 5) -> List[List[float]]:
        """
        Generate embeddings for a list of document passages in safe batches with
        exponential backoff on 429 rate-limits.
        
        Args:
            texts: List of chunk text passages.
            max_retries: Number of retry attempts per batch.
            
        Returns:
            List of 768-dimensional float vectors corresponding to each input text.
        """
        client = self._get_client()
        clean_texts = [t.strip() for t in texts if t.strip()]
        if not clean_texts:
            return []

        embeddings: List[List[float]] = []
        batch_size = 10  # Smaller batch size for smooth quota pacing

        for i in range(0, len(clean_texts), batch_size):
            batch = clean_texts[i : i + batch_size]
            delay = 2.5
            batch_success = False

            for attempt in range(1, max_retries + 1):
                try:
                    response = client.models.embed_content(
                        model=settings.GEMINI_EMBEDDING_MODEL,
                        contents=batch,
                        config=types.EmbedContentConfig(output_dimensionality=768),
                    )
                    if hasattr(response, "embeddings") and len(response.embeddings) == len(batch):
                        for emb in response.embeddings:
                            embeddings.append(list(emb.values))
                        batch_success = True
                        break
                    elif hasattr(response, "embedding"):
                        embeddings.append(list(response.embedding.values))
                        batch_success = True
                        break
                    else:
                        raise ValueError("Unexpected batch response format.")
                except Exception as exc:
                    err_str = str(exc)
                    if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                        logger.warning(
                            f"Batch embedding rate-limited at offset {i} (attempt {attempt}/{max_retries}). "
                            f"Sleeping for {delay:.1f}s..."
                        )
                        await asyncio.sleep(delay)
                        delay = min(delay * 2, 45.0)
                    else:
                        logger.error(f"Error in batch embeddings at offset {i}: {exc}")
                        # Fallback to single calls with individual retry handling
                        for item in batch:
                            emb = await self.generate_embedding(item)
                            embeddings.append(emb)
                            await asyncio.sleep(0.3)
                        batch_success = True
                        break

            if not batch_success:
                logger.warning(f"Batch at offset {i} failed after {max_retries} attempts, attempting item-by-item fallback...")
                for item in batch:
                    embeddings.append(await self.generate_embedding(item))
                    await asyncio.sleep(0.4)

            # Polite throttle between batches to stay comfortably within Google free-tier TPM/RPM
            await asyncio.sleep(0.5)

        return embeddings

    async def generate_grounded_answer(
        self,
        query: str,
        passages: List[Dict[str, Any]],
        fallback_message: str,
    ) -> Dict[str, Any]:
        """
        Synthesize a strictly grounded natural language response citing only the retrieved passages.
        If passages are empty or relevance is insufficient, return verbatim fallback_message without hallucination.
        
        Args:
            query: The user's natural language question.
            passages: Qualifying text chunks retrieved from pgvector with metadata.
            fallback_message: Configured verbatim refusal string.
            
        Returns:
            Dict containing answer_text, result_status ('Answered' or 'No source'), and citations.
        """
        if not passages:
            return {
                "answer_text": fallback_message,
                "result_status": "No source",
                "citations": [],
            }

        client = self._get_client()

        # Build context prompt with strict instructions
        passages_text = "\n\n".join([
            f"[Source {idx+1}: {p.get('document_title', 'Circular')} | Format: {p.get('file_format', 'PDF')} | Location: {'Page ' + str(p.get('page_number', 1)) if p.get('file_format') != 'URL' else 'Website'}]\n{p.get('chunk_text', '')}"
            for idx, p in enumerate(passages)
        ])

        system_instruction = (
            "You are Univora, the official AI Campus Assistant for university administration. "
            "Your solemn duty is to answer the student or staff inquiry using ONLY the provided verified source passages. "
            "STRICT RULES:\n"
            "1. Grounding: Every fact stated MUST be directly traceable to the source excerpts provided.\n"
            "2. Citations: At the end of key facts or at the conclusion of your answer, explicitly cite the exact source title, format, and location in brackets using the Format specified in each source excerpt. "
            "For example: \n"
            "   - If Format is URL: [Document Title (URL)] or [Marwadi University Admissions (URL)]\n"
            "   - If Format is DOCX: [Document Title (DOCX), p.14]\n"
            "   - If Format is PDF: [Document Title (PDF), p.4]\n"
            "   CRITICAL: Never label a website or URL source as (PDF).\n"
            "3. Zero-Hallucination: If the answer cannot be determined purely from the provided source passages, "
            f"you MUST reply ONLY with this exact sentence: '{fallback_message}' and nothing else.\n"
            "4. Never invent dates, fees, or policy exceptions."
        )

        prompt = (
            f"Official University Source Excerpts:\n{passages_text}\n\n"
            f"User Question: {query}\n\n"
            "Grounded Answer (citing document title and page number):"
        )

        try:
            response = client.models.generate_content(
                model=settings.GEMINI_CHAT_MODEL_FAST,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.1,  # Low temperature for factual fidelity
                    max_output_tokens=1000,
                ),
            )
            raw_text = response.text.strip() if response.text else fallback_message

            # Check if model abstained
            if fallback_message.lower() in raw_text.lower():
                return {
                    "answer_text": fallback_message,
                    "result_status": "No source",
                    "citations": [],
                }

            # Map qualifying passages to citations
            citations = [
                {
                    "document_id": p.get("document_id"),
                    "document_title": p.get("document_title"),
                    "page_number": p.get("page_number", 1),
                    "relevance_score": p.get("relevance_score", 0.0),
                    "snippet": p.get("chunk_text", "")[:200] + "...",
                }
                for p in passages
            ]

            return {
                "answer_text": raw_text,
                "result_status": "Answered",
                "citations": citations,
            }
        except Exception as exc:
            logger.error(f"Error generating grounded answer with Gemini: {exc}")
            return {
                "answer_text": fallback_message,
                "result_status": "No source",
                "citations": [],
            }


# Singleton instance
gemini_service = GeminiService()
