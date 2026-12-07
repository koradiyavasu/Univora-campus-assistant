---
description: "Task list for Univora AI-Powered Smart Campus Assistant implementation"
---

# Tasks: AI-Powered Smart Campus Assistant (Univora)

**Input**: Design documents from `specs/001-campus-rag-assistant/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)  
**Organization**: Tasks are grouped by phase and user story (1-to-6 screen progression) to enable independent implementation and testing.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no blocking dependencies)
- **[Story]**: Mapped user story from spec.md (`[US1]` through `[US6]`)
- Every task includes an explicit, concrete file path.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize project repositories, dependency manifests, and environment templates for backend and frontend.

- [x] T001 Initialize backend directory structure and Python dependencies in backend/requirements.txt (FastAPI, Uvicorn, SQLAlchemy, asyncpg, pgvector, google-genai, pypdf, pdfplumber, python-docx, pydantic, passlib, python-jose)
- [x] T002 [P] Initialize frontend React application with Vite, TypeScript, and Tailwind CSS in frontend/package.json
- [x] T003 [P] Configure Tailwind CSS design tokens with brand teal `#0F766E`, dark sidebar `#092C28`, workspace `#F8FAFC`, and status badge colors in frontend/tailwind.config.js
- [x] T004 [P] Create environment configuration template and loader in backend/app/core/config.py and .env.example

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database connections, ORM models, auth security helpers, and Gemini API client required before ANY user story can proceed.

- [x] T005 Setup asynchronous SQLAlchemy engine, session maker, and pgvector extension registration in backend/app/core/database.py
- [x] T006 [P] Implement password hashing and JWT token utility functions in backend/app/core/security.py
- [x] T007 [P] Create Google Gemini API client wrapper for `text-embedding-004` and `gemini-2.5-flash` in backend/app/services/gemini_service.py
- [x] T008 [P] Define User and Role database model in backend/app/models/user.py
- [x] T009 [P] Define Document and DocumentVersion database models with status constraints (`Ready`, `Processing`, `Deactivated`, `Failed`) in backend/app/models/document.py
- [x] T010 [P] Define DocumentChunk database model with 768-dim `embedding vector` and `tsvector` full-text search columns in backend/app/models/chunk.py
- [x] T011 [P] Define BotSettings singleton database model with default appearance, behaviour, retrieval, and access parameters in backend/app/models/settings.py
- [x] T012 [P] Define Conversation, Message, AnswerSource, and Feedback models in backend/app/models/conversation.py
- [x] T013 Create database tables initialization and initial admin bootstrap seeder (`admin@university.edu`) in backend/app/main.py
- [x] T014 [P] Create shared frontend Axios API client and token interceptor in frontend/src/services/api.ts

**Checkpoint**: Core infrastructure, database models with vector extension, and authentication utilities ready.

---

## Phase 3: User Story 1 - Screen 1: Admin Sign-In & Authentication (Priority: P1)

**Goal**: Deliver Screen 1 for authorized university staff login (`admin@university.edu`), session token generation, route protection, and logout.

**Independent Test**: Submit valid credentials to `/api/admin/auth/login`, receive JWT token, test `/api/admin/auth/me` with Bearer token, and confirm unauthenticated requests to protected endpoints return HTTP 401.

- [x] T015 [P] [US1] Create Pydantic request and response schemas for admin authentication in backend/app/schemas/auth.py per contracts/auth.json
- [x] T016 [US1] Implement admin authentication router endpoints (`/api/admin/auth/login`, `/api/admin/auth/me`, `/api/admin/auth/logout`) in backend/app/api/admin_auth.py
- [x] T017 [P] [US1] Create React Authentication Context and protected route guard component in frontend/src/context/AuthContext.tsx
- [x] T018 [US1] Build split-screen Admin Sign-In page with `#0F766E` deep teal brand banner and login form in frontend/src/pages/AdminLoginPage.tsx

**Checkpoint**: Screen 1 functional. Staff can log in with `admin@university.edu`, persist sessions, and access the application.

---

## Phase 4: User Story 2 - Screen 2: Overview Dashboard & System Health (Priority: P1)

**Goal**: Deliver Screen 2 displaying the dark sidebar navigation, 4 key health metric cards, Recent Processing table, and Needs Attention review widget.

**Independent Test**: Load `/api/admin/dashboard/overview`, verify counts for active docs, searchable chunks, weekly questions, and unanswered rate match database state, and verify Screen 2 UI renders cards and alert indicators.

- [x] T019 [P] [US2] Create Pydantic response schemas for overview dashboard health metrics and processing logs in backend/app/schemas/dashboard.py per contracts/dashboard.json
- [x] T020 [US2] Implement overview dashboard query endpoint (`/api/admin/dashboard/overview`) aggregating active documents, chunks, and attention counters in backend/app/api/admin_dashboard.py
- [x] T021 [P] [US2] Build dark navigation sidebar component (`#092C28`) with active route highlighting in frontend/src/components/common/AdminSidebar.tsx
- [x] T022 [P] [US2] Build metric summary cards and status badge components in frontend/src/components/common/MetricCard.tsx and frontend/src/components/common/StatusBadge.tsx
- [x] T023 [P] [US2] Build Recent Processing table component in frontend/src/components/admin/RecentProcessingTable.tsx
- [x] T024 [P] [US2] Build Needs Attention alert panel component with review action trigger in frontend/src/components/admin/NeedsAttentionCard.tsx
- [x] T025 [US2] Assemble Screen 2 Overview Dashboard page combining stat cards, processing logs, and attention widget in frontend/src/pages/AdminOverviewPage.tsx

**Checkpoint**: Screen 2 functional. Admins immediately view knowledge health metrics upon logging in.

---

## Phase 5: User Story 3 - Screen 3: Knowledge Base & Circular Ingestion (Priority: P1)

**Goal**: Deliver Screen 3 with circular drag-and-drop file dropzone (PDF/DOCX/TXT up to 20MB), async text extraction, chunking, Gemini vector embeddings, document table, and status actions (`Replace`, `Re-index`, `Deactivate`).

**Independent Test**: Upload a multi-page PDF circular, observe immediate HTTP 201 response with status `Processing`, verify background task generates 800-character chunks with page numbers and 768-dim embeddings, confirm table status updates to `Ready`, and verify `Deactivate` marks document inactive.

- [x] T026 [P] [US3] Implement multi-format document parser extracting text, page boundaries, and section headers (PDF via pypdf/pdfplumber, DOCX via python-docx, TXT) with empty-text scan detection in backend/app/services/document_parser.py
- [x] T027 [P] [US3] Implement recursive text chunker splitting text into 800-character passages with 150-character overlap preserving page metadata in backend/app/services/text_chunker.py
- [x] T028 [P] [US3] Create Pydantic schemas for document upload, table listings, and status patch requests in backend/app/schemas/document.py per contracts/documents.json
- [x] T029 [US3] Implement asynchronous document upload and background ingestion pipeline endpoint (`POST /api/admin/documents`) in backend/app/api/admin_documents.py
- [x] T030 [US3] Implement document list, status toggle (`PATCH /api/admin/documents/{id}/status`), and re-indexing (`POST /api/admin/documents/{id}/reindex`) in backend/app/api/admin_documents.py
- [x] T031 [P] [US3] Build drag-and-drop file upload zone component (PDF, DOCX, TXT up to 20MB) with format validation in frontend/src/components/admin/DocumentDropzone.tsx
- [x] T032 [P] [US3] Build Circulars management table component with status filters and action triggers (Replace, Re-index, Deactivate) in frontend/src/components/admin/CircularsTable.tsx
- [x] T033 [US3] Assemble Screen 3 Knowledge Base page combining dropzone and circulars table with auto-refreshing processing status in frontend/src/pages/KnowledgeBasePage.tsx

**Checkpoint**: Screen 3 functional. Knowledge Admins can upload circulars, monitor async indexing, and manage document lifecycles.

---

## Phase 6: User Story 4 - Screen 4: Bot Settings & Live Split-Screen Test Chat (Priority: P1)

**Goal**: Deliver Screen 4 allowing configuration across 4 tabs (Appearance, Behaviour, Retrieval, Access) paired with a real-time side-by-side Test Chat preview before saving.

**Independent Test**: Update fallback message and set minimum relevance slider to 0.70, ask questions in the split-view Test Chat pane to verify immediate live preview reflection, and save settings via `PUT /api/admin/settings`.

- [x] T034 [P] [US4] Create Pydantic schemas for Bot Settings (Appearance, Behaviour, Retrieval, Access) and Test Chat requests in backend/app/schemas/settings.py per contracts/settings.json
- [x] T035 [US4] Implement settings retrieval (`GET /api/admin/settings`), persistence (`PUT /api/admin/settings`), and test chat execution (`POST /api/admin/settings/test-chat`) in backend/app/api/admin_settings.py
- [x] T036 [P] [US4] Build Bot Settings tab panels (Appearance, Behaviour, Retrieval with sliders, and Access) in frontend/src/components/admin/SettingsTabs/
- [x] T037 [P] [US4] Build interactive split-screen Test Chat drawer component with live data preview badge and source debug tags in frontend/src/components/admin/TestChatDrawer.tsx
- [x] T038 [US4] Assemble Screen 4 Bot Settings page integrating the 4 configuration tabs with the live Test Chat preview and dirty-state save bar in frontend/src/pages/BotSettingsPage.tsx

**Checkpoint**: Screen 4 functional. Admins can customize branding, prompt behaviors, retrieval cutoffs, and validate results in real time.

---

## Phase 7: User Story 5 - Screen 5: Conversations & Feedback Analytics (Priority: P2)

**Goal**: Deliver Screen 5 displaying 7-day query volume, answered with sources %, helpfulness rating %, and a filterable log of questions identifying `No source` documentation gaps.

**Independent Test**: Query `/api/admin/conversations`, verify 7-day metrics match conversation logs, and test filtering by `No source` to isolate unanswered student questions.

- [x] T039 [P] [US5] Create Pydantic schemas for conversation logs, 7-day analytics, and feedback records in backend/app/schemas/conversation.py per contracts/dashboard.json
- [x] T040 [US5] Implement conversations query endpoint (`GET /api/admin/conversations`) with result status filtering and 7-day metric aggregation in backend/app/api/admin_dashboard.py
- [x] T041 [P] [US5] Build 7-day analytics metric summary cards (Total questions, Answered with sources %, Helpful rating %) in frontend/src/components/admin/ConversationMetrics.tsx
- [x] T042 [P] [US5] Build Conversations log table component with result badges (`Answered` vs `No source`) and feedback tags in frontend/src/components/admin/ConversationsTable.tsx
- [x] T043 [US5] Assemble Screen 5 Conversations and Feedback page in frontend/src/pages/ConversationsPage.tsx

**Checkpoint**: Screen 5 functional. Admins can review student inquiries and detect missing circular topics.

---

## Phase 8: User Story 6 - Screen 6: Student-Facing Chat Widget & Sourced Answers (Priority: P2)

**Goal**: Deliver Screen 6 student chat widget (floating or embedded) supporting natural language queries, hybrid vector retrieval, date precedence resolution, grounded answers with citations, and feedback ratings.

**Independent Test**: Submit a question covered by an active circular, confirm response returns accurate facts with exact document and page citation tags, submit an unanswerable question, confirm verbatim fallback message without hallucination, and click "Helpful" to submit feedback.

- [x] T044 [P] [US6] Implement hybrid RAG retrieval engine combining pgvector cosine distance and PostgreSQL full-text search with relevance cutoff filtering in backend/app/services/rag_engine.py
- [x] T045 [P] [US6] Implement circular date precedence resolver prioritizing newer `effective_from` dates and formatting transparent conflict notices in backend/app/services/precedence.py
- [x] T046 [P] [US6] Create Pydantic schemas for student chat boot config, query requests, and feedback submissions in backend/app/schemas/chat.py per contracts/chat.json
- [x] T047 [US6] Implement public student chat endpoints (`GET /api/chat/init`, `POST /api/chat`, `POST /api/feedback`) in backend/app/api/student_chat.py
- [x] T048 [P] [US6] Build Source Citation Card component displaying document name, link, and page reference in frontend/src/components/chat/SourceCitationCard.tsx
- [x] T049 [P] [US6] Build Feedback Buttons component (Helpful / Not helpful) with rating submission in frontend/src/components/chat/FeedbackButtons.tsx
- [x] T050 [US6] Build student-facing Chat Widget component with branded teal header (`#0F766E`), suggested questions pills, and chat history in frontend/src/components/chat/ChatWidget.tsx
- [x] T051 [US6] Build Screen 6 Student Chat demo page simulating the university noticeboard portal in frontend/src/pages/StudentChatDemoPage.tsx

**Checkpoint**: Screen 6 functional. Students receive grounded answers with citations, safe abstention, and feedback controls.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: System integration, end-to-end verification across all 6 screens, and evaluation test suite.

- [x] T052 [P] Configure React Router combining all 6 screen routes with authentication guards in frontend/src/App.tsx
- [x] T053 Create automated evaluation test suite with 30 benchmark campus questions validating retrieval relevance and zero hallucination in backend/tests/test_evaluation_benchmark.py
- [x] T054 Execute quickstart validation scenarios 1 through 6 per quickstart.md and document results in docs/validation_report.md

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T004)"] --> Foundation["Phase 2: Foundational (T005-T014)"]
    Foundation --> US1["Phase 3: Screen 1 - Admin Auth (T015-T018)"]
    US1 --> US2["Phase 4: Screen 2 - Overview Dashboard (T019-T025)"]
    US2 --> US3["Phase 5: Screen 3 - Knowledge Base (T026-T033)"]
    US3 --> US4["Phase 6: Screen 4 - Bot Settings & Test Chat (T034-T038)"]
    US4 --> US5["Phase 7: Screen 5 - Conversations Review (T039-T043)"]
    US4 --> US6["Phase 8: Screen 6 - Student Chat Widget (T044-T051)"]
    US5 --> Polish["Phase 9: Polish & Benchmark (T052-T054)"]
    US6 --> Polish
```

### Parallel Execution Opportunities

- **Setup & Design Tokens**: T002, T003, and T004 can execute in parallel once T001 starts.
- **Foundational Models**: T006, T007, T008, T009, T010, T011, T012, and T014 can all execute in parallel.
- **UI Components & Backend Endpoints**: Within each User Story phase, the Pydantic schemas, UI subcomponents, and backend routers can be constructed in parallel before page integration.

