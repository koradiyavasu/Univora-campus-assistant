"""Multi-format document parsing service: extracts text and page numbers from PDF, DOCX, and TXT."""

import os
from typing import List, Dict, Any, Optional
import logging
from pathlib import Path
from pypdf import PdfReader
import docx

logger = logging.getLogger(__name__)


class DocumentParserError(Exception):
    """Custom exception raised when document parsing fails."""
    pass


class DocumentParser:
    """Extracts text and page boundaries from uploaded university circular files."""

    @staticmethod
    def parse_file(file_path: str) -> List[Dict[str, Any]]:
        """
        Parse an uploaded file and return a list of extracted page segments.
        
        Args:
            file_path: Absolute or relative path to the source file.
            
        Returns:
            List of dicts: [{"page_number": int, "text": str}]
            
        Raises:
            DocumentParserError: If the format is unsupported or text extraction yields empty content.
        """
        path = Path(file_path)
        if not path.exists():
            raise DocumentParserError(f"File not found at path: {file_path}")

        suffix = path.suffix.lower()

        if suffix == ".pdf":
            return DocumentParser._parse_pdf(path)
        elif suffix == ".docx":
            return DocumentParser._parse_docx(path)
        elif suffix in [".txt", ".text"]:
            return DocumentParser._parse_txt(path)
        else:
            raise DocumentParserError(
                f"Unsupported file format '{suffix}'. Allowed formats: .pdf, .docx, .txt"
            )

    @staticmethod
    def _parse_pdf(path: Path) -> List[Dict[str, Any]]:
        """Extract text page-by-page from a PDF circular."""
        pages_content: List[Dict[str, Any]] = []
        try:
            reader = PdfReader(str(path))
            total_pages = len(reader.pages)

            if total_pages == 0:
                raise DocumentParserError("PDF file contains 0 pages.")

            total_extracted_chars = 0

            for idx, page in enumerate(reader.pages, start=1):
                raw_text = page.extract_text() or ""
                clean_text = raw_text.strip()
                total_extracted_chars += len(clean_text)

                pages_content.append({
                    "page_number": idx,
                    "text": clean_text,
                })

            # Empty text scan detection
            if total_extracted_chars == 0:
                raise DocumentParserError(
                    "No extractable text found in PDF. The document may be a scanned image or corrupted."
                )

            logger.info(
                f"Successfully parsed PDF: {path.name} ({total_pages} pages, {total_extracted_chars} characters)"
            )
            return pages_content

        except DocumentParserError:
            raise
        except Exception as exc:
            logger.error(f"Error parsing PDF {path.name}: {exc}")
            raise DocumentParserError(f"Failed to parse PDF document: {str(exc)}")

    @staticmethod
    def _parse_docx(path: Path) -> List[Dict[str, Any]]:
        """
        Extract text from a Word (.docx) circular and partition into synthetic
        standard pages (~3,000 characters per page, matching an A4 printed page)
        so citations and page counts reflect realistic document length.
        """
        try:
            doc = docx.Document(str(path))
            paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]

            if not paragraphs:
                raise DocumentParserError("Word document contains no extractable text.")

            pages_content: List[Dict[str, Any]] = []
            current_page_text = []
            current_page_chars = 0
            page_counter = 1
            TARGET_PAGE_CHARS = 2800  # Standard A4 typed page equivalent

            for para in paragraphs:
                current_page_text.append(para)
                current_page_chars += len(para)

                if current_page_chars >= TARGET_PAGE_CHARS:
                    pages_content.append({
                        "page_number": page_counter,
                        "text": "\n\n".join(current_page_text),
                    })
                    page_counter += 1
                    current_page_text = []
                    current_page_chars = 0

            # Append any remaining trailing paragraphs
            if current_page_text:
                pages_content.append({
                    "page_number": page_counter,
                    "text": "\n\n".join(current_page_text),
                })

            total_chars = sum(len(p["text"]) for p in pages_content)
            logger.info(
                f"Successfully parsed DOCX: {path.name} ({len(pages_content)} pages, {total_chars} characters)"
            )
            return pages_content

        except DocumentParserError:
            raise
        except Exception as exc:
            logger.error(f"Error parsing DOCX {path.name}: {exc}")
            raise DocumentParserError(f"Failed to parse Word document: {str(exc)}")

    @staticmethod
    def _parse_txt(path: Path) -> List[Dict[str, Any]]:
        """Extract text from plain text circular files."""
        try:
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                content = f.read().strip()

            if not content:
                raise DocumentParserError("Text file is empty.")

            logger.info(f"Successfully parsed TXT: {path.name} ({len(content)} characters)")
            return [{"page_number": 1, "text": content}]

        except DocumentParserError:
            raise
        except Exception as exc:
            logger.error(f"Error parsing TXT {path.name}: {exc}")
            raise DocumentParserError(f"Failed to parse text document: {str(exc)}")


document_parser = DocumentParser()

