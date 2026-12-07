# Implementation Plan: AI-Powered Smart Campus Assistant (Univora)

**Branch**: `001-campus-rag-assistant` | **Date**: 2026-11-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-campus-rag-assistant/spec.md`

## Summary

Build the end-to-end Univora Smart Campus Assistant following the 1-to-6 screen sequence (Admin Sign-In → Overview Dashboard → Knowledge Base Ingestion → Bot Settings & Split-Screen Test Chat → Conversations Review → Public Student Chat Widget). The technical approach uses a Python + FastAPI asynchronous backend paired with PostgreSQL and `pgvector` for unified relational and vector chunk storage, Google Gemini API Free Tier (`text-embedding-004` and `gemini-2.5-flash`) for embedding and grounded answer generation, and a responsive React 18 (Vite + Tailwind CSS) client styled with institutional teal branding (`#0F766E`) and dark navigation (`#092C28`).

## Technical Context

**Language/Version**: Python 3.11+ (Backend), TypeScript / JavaScript (Frontend React 18)

**Primary Dependencies**: 
- *Backend*: FastAPI, Uvicorn, SQLAlchemy (AsyncIO), asyncpg, pgvector-python, Pydantic v2, google-genai, PyPDF, pdfplumber, python-docx, passlib / bcrypt, python-jose (JWT).
- *Frontend*: React 18, Vite, Tailwind CSS, Lucide React, Axios.

**Storage**: PostgreSQL 15+ with `pgvector` extension (storing relational models and 768-dimensional chunk vector embeddings in a single unified database).

**Testing**: `pytest` (backend unit, ingestion, and RAG retrieval contract tests), `vitest` / React Testing Library (frontend UI state tests).

**Target Platform**: Cross-platform web service (runs locally or on cloud lab instances via Docker/Uvicorn).

**Project Type**: Full-stack web application (FastAPI backend REST API + React SPA frontend).

**Performance Goals**: 
- Ingestion turnaround $< 30\text{ seconds}$ for documents up to 20 pages.
- Chat latency $< 3.5\text{ seconds}$ for 95% of queries.
- Live test chat setting update latency $< 100\text{ ms}$.

**Constraints**: 
- Zero API billing requirement (strictly Google Gemini free tier via Google AI Studio).
- Max upload file size $\le 20\text{ MB}$ per circular (PDF, DOCX, TXT).
- Single backend and single datastore architecture (Constitution Principle V).

**Scale/Scope**: 
- Single-campus knowledge base serving 1,000+ weekly questions, hundreds of active circular chunks, and multi-user administrative access.

## Constitution Check

*GATE: Evaluated against Univora Constitution v1.1.0*

| Principle / Gate | Status | Compliance Details |
|:---|:---:|:---|
| **I. Grounded Evidence & Strict Non-Hallucination** | **PASS** | Retrieval engine filters for active `Ready` chunks; model prompt strictly forbids external knowledge injection; prompts below 0.65 relevance trigger verbatim fallback. |
| **II. Traceable Source Attribution & Citation Integrity** | **PASS** | `answer_sources` records exact `document_title`, `page_number`, and citation tag directly from database chunk metadata. |
| **III. Document Lifecycle & Freshness Precedence** | **PASS** | Deterministic lifecycle (`Processing` → `Ready`/`Failed`); date precedence logic favors newest `effective_from` dates. |
| **IV. Security, Least-Privilege Access & Injection Defense** | **PASS** | Staff routes guarded by JWT authentication; document uploads scanned for MIME/size limits; uploaded text isolated as passive data. |
| **V. Architectural Simplicity & Unified Data Store** | **PASS** | Single Python + FastAPI backend; single PostgreSQL + `pgvector` database; unified React SPA with `#0F766E` brand design tokens. |
| **VI. Evaluation-Driven Quality & Observable Feedback** | **PASS** | 30–50 question benchmark curated for evaluation; conversations and feedback tracking (`Helpful`/`Not helpful` and `No source` gaps). |

## Project Structure

### Documentation (this feature)

```text
specs/001-campus-rag-assistant/
├── spec.md              # Feature specification & user journeys
├── checklists/
│   └── requirements.md  # Spec quality validation checklist
├── plan.md              # This implementation plan
├── research.md          # Phase 0 research decisions & technology choices
├── data-model.md        # Phase 1 database schema & entity relations
├── contracts/           # Phase 1 OpenAPI interface specifications
│   ├── auth.json
│   ├── documents.json
│   ├── settings.json
│   ├── dashboard.json
│   └── chat.json
└── quickstart.md        # Phase 1 end-to-end setup & 1-to-6 screen verification
```

### Source Code (repository layout)

```text
backend/
├── app/
│   ├── api/
│   │   ├── admin_auth.py       # Screen 1 endpoints
│   │   ├── admin_dashboard.py  # Screens 2 & 5 endpoints
│   │   ├── admin_documents.py  # Screen 3 endpoints
│   │   ├── admin_settings.py   # Screen 4 endpoints
│   │   └── student_chat.py     # Screen 6 endpoints
│   ├── core/
│   │   ├── config.py           # Environment variables & Gemini key
│   │   ├── security.py         # Password hashing & JWT tokens
│   │   └── database.py         # SQLAlchemy async engine & pgvector setup
│   ├── models/
│   │   ├── user.py
│   │   ├── document.py
│   │   ├── chunk.py
│   │   ├── settings.py
│   │   └── conversation.py
│   ├── schemas/                # Pydantic request/response models
│   ├── services/
│   │   ├── document_parser.py  # PDF, DOCX, TXT extraction
│   │   ├── text_chunker.py     # Overlapping window chunking
│   │   ├── gemini_service.py   # Gemini text-embedding-004 & gemini-2.5-flash
│   │   ├── rag_engine.py       # Hybrid retrieval & grounded prompt orchestration
│   │   └── precedence.py       # Date-based circular conflict resolution
│   └── main.py                 # FastAPI application factory & lifespan seeder
├── tests/
│   ├── test_parser.py
│   ├── test_rag_engine.py
│   └── test_api_routes.py
└── requirements.txt

frontend/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/             # Sidebar, Header, MetricCard, Badges
│   │   ├── admin/
│   │   │   ├── RecentProcessingTable.tsx
│   │   │   ├── NeedsAttentionCard.tsx
│   │   │   ├── DocumentDropzone.tsx
│   │   │   ├── CircularsTable.tsx
│   │   │   ├── TestChatDrawer.tsx
│   │   │   └── SettingsTabs/   # Appearance, Behaviour, Retrieval, Access
│   │   └── chat/
│   │       ├── ChatWidget.tsx
│   │       ├── SourceCitationCard.tsx
│   │       └── FeedbackButtons.tsx
│   ├── pages/
│   │   ├── AdminLoginPage.tsx      # Screen 1
│   │   ├── AdminOverviewPage.tsx   # Screen 2
│   │   ├── KnowledgeBasePage.tsx   # Screen 3
│   │   ├── BotSettingsPage.tsx     # Screen 4
│   │   ├── ConversationsPage.tsx   # Screen 5
│   │   └── StudentChatDemoPage.tsx # Screen 6 / Preview
│   ├── services/                   # API clients (Axios)
│   ├── types/
│   ├── App.tsx
│   └── main.tsx
├── tailwind.config.js              # Customized with #0F766E, #092C28, status colors
├── package.json
└── vite.config.ts
```

**Structure Decision**: Clean web application architecture separating the FastAPI async service (`backend/`) from the Vite + React single-page application (`frontend/`). All design tokens match the constitution palette.

## Complexity Tracking

*No constitutional violations identified. The architecture adheres strictly to single-framework, single-datastore, and modular separation guidelines.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|:---|:---|:---|
| *None* | *N/A* | *Architecture adheres strictly to Constitution v1.1.0* |
