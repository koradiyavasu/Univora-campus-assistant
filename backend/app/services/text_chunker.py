"""Text chunking service: splits parsed page texts into ~800-character passages with 150-char overlap."""

import re
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)


class TextChunker:
    """Recursively splits parsed document pages into retrieval-optimized vector passages."""

    def __init__(self, target_chunk_size: int = 800, chunk_overlap: int = 150):
        self.target_chunk_size = target_chunk_size
        self.chunk_overlap = chunk_overlap

    def chunk_document_pages(
        self,
        pages_content: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """
        Split a list of parsed pages into numbered passages preserving exact page citations.
        
        Args:
            pages_content: List of dicts [{"page_number": int, "text": str}]
            
        Returns:
            List of dicts: [
                {
                    "chunk_index": int,
                    "page_number": int,
                    "chunk_text": str,
                    "char_count": int,
                }
            ]
        """
        chunks: List[Dict[str, Any]] = []
        global_index = 0

        for page_data in pages_content:
            page_num = page_data.get("page_number", 1)
            raw_text = page_data.get("text", "").strip()

            if not raw_text:
                continue

            page_chunks = self._split_text_with_overlap(raw_text)

            for segment in page_chunks:
                clean_segment = segment.strip()
                if len(clean_segment) < 20:
                    # Ignore tiny fragments with zero informational value
                    continue

                chunks.append({
                    "chunk_index": global_index,
                    "page_number": page_num,
                    "chunk_text": clean_segment,
                    "char_count": len(clean_segment),
                })
                global_index += 1

        logger.info(
            f"Chunked {len(pages_content)} pages into {len(chunks)} searchable passages."
        )
        return chunks

    def _split_text_with_overlap(self, text: str) -> List[str]:
        """
        Recursively split text attempting natural breaks:
        1. Paragraph breaks (\n\n)
        2. Line breaks (\n)
        3. Sentence ends (. / ! / ?)
        4. Whitespace spaces
        """
        if len(text) <= self.target_chunk_size:
            return [text]

        # First try splitting by paragraphs
        paragraphs = re.split(r"\n\s*\n", text)
        if len(paragraphs) > 1:
            return self._accumulate_with_overlap(paragraphs, separator="\n\n")

        # Fallback to sentence boundaries
        sentences = re.split(r"(?<=[.!?])\s+", text)
        if len(sentences) > 1:
            return self._accumulate_with_overlap(sentences, separator=" ")

        # Fallback to fixed character slicing with overlap
        return self._slice_fixed(text)

    def _accumulate_with_overlap(self, units: List[str], separator: str) -> List[str]:
        """Accumulate small text units into chunks respecting target size and overlap."""
        chunks: List[str] = []
        current_chunk = ""

        for unit in units:
            unit = unit.strip()
            if not unit:
                continue

            candidate = f"{current_chunk}{separator}{unit}" if current_chunk else unit

            if len(candidate) <= self.target_chunk_size:
                current_chunk = candidate
            else:
                if current_chunk:
                    chunks.append(current_chunk)
                    # Create overlap tail from the previous chunk
                    tail = current_chunk[-self.chunk_overlap :] if len(current_chunk) > self.chunk_overlap else current_chunk
                    current_chunk = f"{tail} {unit}"
                else:
                    # Single unit exceeds target size, slice it directly
                    slices = self._slice_fixed(unit)
                    chunks.extend(slices[:-1])
                    current_chunk = slices[-1] if slices else ""

        if current_chunk:
            chunks.append(current_chunk)

        return chunks

    def _slice_fixed(self, text: str) -> List[str]:
        """Fixed-width sliding window slice for long unbroken text blocks."""
        step = max(1, self.target_chunk_size - self.chunk_overlap)
        result = []
        for i in range(0, len(text), step):
            segment = text[i : i + self.target_chunk_size]
            result.append(segment)
            if i + self.target_chunk_size >= len(text):
                break
        return result


text_chunker = TextChunker()

