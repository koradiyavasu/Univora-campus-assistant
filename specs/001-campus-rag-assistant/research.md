# Phase 0 Research: Univora AI-Powered Smart Campus Assistant

**Feature**: `001-campus-rag-assistant`  
**Date**: 2026-11-04  
**Status**: Completed  

## 1. AI Provider & RAG Orchestration

### Decision
Integrate the **Google Gemini API Free Tier** via the `google-genai` SDK using:
- **Embedding Model**: `text-embedding-004` (producing 768-dimensional normalized floating-point vectors).
- **Inference Model**: `gemini-2.5-flash` for grounded answer generation, citation attribution, and query clarification.

### Rationale
- Zero API cost under the generous Google AI Studio free tier (up to 15 RPM, 1M TPM), perfectly aligned with college internship budgetary constraints.
- `text-embedding-004` natively outputs high-quality semantic vectors optimized for retrieval benchmarks.
- `gemini-2.5-flash` exhibits low time-to-first-token (< 1.5 seconds) and strict system-instruction adherence, critical for preventing hallucinations and enforcing verbatim fallback messages.

### Alternatives Considered
- *OpenAI (`gpt-4o-mini` + `text-embedding-3-small`)*: Rejected due to mandatory billing/credit card requirements with zero persistent free tier.
- *Local Ollama (`llama3` + `nomic-embed-text`)*: Evaluated as a potential fallback, but rejected as the default because it requires heavy local GPU/RAM resources (4–8 GB VRAM) and multi-gigabyte local downloads that can slow development machines.

---

## 2. Document Extraction & Chunking Strategy

### Decision
Use Python-native extraction libraries:
- **PDF**: `pypdf` for fast text extraction and `pdfplumber` for structured tables and layout-aware text.
- **DOCX**: `python-docx` for document structure and paragraphs.
- **TXT**: Native Python UTF-8 decoding with fallback encoding detection (`charset-normalizer`).

**Chunking Algorithm**:
- Recursive character text splitter with chunk size of **800 characters** and **150 characters overlap**.
- Preserve metadata on every chunk: `document_id`, `version_id`, `page_number`, `section_title`, `chunk_index`, and date tags (`effective_from`).
- Empty/Scan Guard: If extracted text length across a PDF is $< 50$ characters, flag immediately as `Failed` with description `"No text found"` (scanned image).

### Rationale
- Fixed overlapping character chunks ensure semantic boundaries are not abruptly severed across sentences.
- Attaching `page_number` directly to chunk metadata satisfies Principle II (strict verifiable source citations with page numbers).

### Alternatives Considered
- *LangChain heavyweight document loaders*: Introduces large dependency trees with unneeded abstraction layers. Direct lightweight libraries (`pypdf` + `python-docx`) are simpler and faster to maintain.
- *Unstructured.io / OCR (Tesseract)*: Deferred to future enhancements per Constitution and Project Document specifications.

---

## 3. Unified Vector & Relational Storage (PostgreSQL + pgvector)

### Decision
Use standard **PostgreSQL 15+** with the **`pgvector`** extension (`vector(768)`).
- Relational schema manages `users`, `documents`, `document_versions`, `bot_settings`, `conversations`, `messages`, `answer_sources`, and `feedback`.
- Vector embeddings stored directly in the `document_chunks` table column `embedding vector(768)`.
- Index: **HNSW index** with cosine distance (`vector_cosine_ops`) for sub-millisecond approximate nearest neighbor (ANN) retrieval.
- Hybrid Retrieval: Combined with PostgreSQL Full-Text Search (`tsvector` + `tsquery`) weighted via Reciprocal Rank Fusion (RRF) when Hybrid mode is selected in Screen 4.

### Rationale
- Conforms to Constitution Principle V (single unified datastore). Eliminates the complexity and failure modes of managing a separate vector database (e.g., Pinecone, Chroma, Milvus).
- Relational filters (`status = 'Ready'`, `is_active = true`, `effective_from <= CURRENT_DATE`) can be executed in a single atomic SQL query alongside vector distance calculations.

### Alternatives Considered
- *ChromaDB / SQLite-vss*: Creates dual storage systems (relational state in SQLite/Postgres and vectors in Chroma), risking desynchronization when documents are replaced or deleted.

---

## 4. Asynchronous Ingestion & Document Lifecycle

### Decision
Execute the ingestion pipeline using **FastAPI native `BackgroundTasks`**:
1. Admin drops file on Screen 3 (`POST /api/admin/documents`).
2. Server validates file extension, magic MIME bytes, and size ($\le 20\text{ MB}$).
3. Document record created in DB with status `Processing`. HTTP 201 response returned immediately with document ID.
4. Background worker task extracts text, slices chunks, calls Gemini embedding API in batched requests (up to 20 chunks per batch), writes chunks with vectors into Postgres, and sets status to `Ready`.
5. If extraction yields 0 text or unhandled parse error, status updates to `Failed` with `error_message = "No text found"` or specific parse error.

### Rationale
- Completely avoids HTTP request timeouts on large 20 MB multi-page circulars.
- Avoids the operational overhead of Redis, Celery, or RabbitMQ, keeping local setup frictionless for college lab environments.

---

## 5. Conflict Resolution & Date Precedence

### Decision
When the administrator enables *"Prefer the newest effective-dated circular when sources conflict"* in Bot Settings:
1. Retrieved candidate chunks are grouped by subject category and matched query intent.
2. If two active chunks make conflicting claims on the same entity (e.g., examination deadline) and one has an `effective_from` date later than the other, the retrieval ranker multiplies the newer chunk's similarity score by a recency boost factor ($1.2\times$).
3. Prompt instruction explicitly dictates: *"When circulars conflict, the circular with the latest effective date supersedes previous notices. If dates are equal or hierarchy is ambiguous, state that conflicting notices exist."*

### Rationale
- Prevents obsolete circulars from misleading students when deadlines are extended or rescheduled.

---

## 6. Frontend Architecture & Design System Integration

### Decision
- **Tech Stack**: **React 18 + Vite + Tailwind CSS** + **Lucide React** icons.
- **Color Palette & Design Tokens**:
  - Primary Brand Accent: Deep Forest Teal (`#0F766E`)
  - Dark Navigation Sidebar: Deep Pine Slate (`#092C28`)
  - App Workspace Canvas: Soft Light Gray (`#F8FAFC`)
  - Card Surfaces: Crisp White (`#FFFFFF`) with borders `#E2E8F0`
  - Badges:
    - Ready / Answered: `#DCFCE7` background, `#15803D` text
    - Processing: `#FEF3C7` background, `#B45309` text
    - Failed / No text found: `#FEE2E2` background, `#B91C1C` text
    - Deactivated: `#F1F5F9` background, `#475569` text
- **Layouts**:
  - `AdminLayout`: Fixed dark sidebar (Screens 2–5), top header, and fluid content area.
  - `AuthLayout`: Split-screen layout (Screen 1).
  - `TestChatPane`: Resizable/fixed interactive right-hand preview panel (Screen 4).
  - `StudentChatWidget`: Floating expandable widget (Screen 6) and standalone demo view.

### Rationale
- Guarantees 100% visual fidelity to the 9 UI design mockup screens while ensuring rapid rendering and component isolation.

