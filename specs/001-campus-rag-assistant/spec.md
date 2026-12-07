# Feature Specification: AI-Powered Smart Campus Assistant (Univora)

**Feature Branch**: `001-campus-rag-assistant`  
**Created**: 2026-11-04  
**Last Updated**: 2026-11-04  
**Status**: Draft  
**Input**: User description: "AI-Powered Smart Campus Assistant Admin-First 6-Screen Architecture & Sourced Student Chat"

## Clarifications

### Session 2026-11-04
- Q: Which LLM and embedding provider should Univora integrate by default for semantic search and answer generation? → A: Google Gemini API free tier (`gemini-2.5-flash` for response generation and `text-embedding-004` for 768-dimensional vector embeddings).
- Q: How should the initial/root System Administrator account be created on a fresh installation so staff can log in to Screen 1? → A: Environment Variables Bootstrap (auto-seeded on application startup if no users exist in the database, defaulting to `admin@university.edu`).
- Q: How should the document extraction, chunking, and vector embedding pipeline execute upon file upload in Screen 3? → A: FastAPI Native `BackgroundTasks` (asynchronous background execution without Redis/Celery, immediately returning HTTP 201 with status `Processing` and transitioning to `Ready` or `Failed`).
- Q: How should the "Website crawler", "Team & roles", and "Audit log" sidebar items be handled in the initial MVP admin interface? → A: Option B: Hide from sidebar in MVP to keep navigation strictly focused on the core functional workspaces (Overview, Knowledge base, Bot settings, and Conversations).
- Q: What should be the default access mode for students using the campus chat widget on Screen 6? → A: Option A: Public access by default (allowing visitors and students to immediately ask questions without sign-in, while preserving configurable email restrictions in Bot Settings).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Screen 1: Admin Sign-In & Authentication (Priority: P1)

An authorized university staff member (Knowledge Administrator or System Administrator) navigates to the Campus Assistant portal. They are presented with the split-screen sign-in interface. The left panel showcases the deep teal branding (`#0F766E`), project identity, and purpose (*"Answers from your official circulars, with sources."*). The right panel provides the secure login form requiring the staff email (`admin@university.edu`), password, and a "Keep me signed in" option. Submitting valid credentials authenticates the user, generates a secure session, and redirects them to the Admin Overview Dashboard. Unauthenticated visitors or students attempting to access administrative routes are blocked and redirected to sign-in.

**Why this priority**: Administrative authentication is the prerequisite security barrier. All subsequent administration workspaces (overview, knowledge base, bot settings, conversations) are protected behind this screen.

**Independent Test**: Can be tested independently by submitting valid university staff credentials and verifying redirection to the Overview Dashboard, testing invalid credentials to verify error feedback, and testing direct URL navigation to protected screens to confirm route guards redirect back to Sign-in.

**Acceptance Scenarios**:
1. **Given** an authorized administrator on Screen 1, **When** they enter valid university credentials and click "Sign in", **Then** the session is established and they are redirected to Screen 2 (Overview Dashboard).
2. **Given** invalid or unapproved credentials, **When** the administrator clicks "Sign in", **Then** an authentication error message is displayed and access to the dashboard is denied.
3. **Given** an unauthenticated visitor, **When** they attempt to browse directly to any administrative route (`/admin/*`), **Then** they are blocked and redirected to Screen 1.

---

### User Story 2 - Screen 2: Overview Dashboard & System Health (Priority: P1)

Upon logging in, the administrator lands on Screen 2 (Overview Dashboard). The screen features the dark navigation sidebar (`#092C28`) on the left (focused cleanly on active MVP workspaces: Overview, Knowledge base, Bot settings, and Conversations) and the main health dashboard on the right. At the top, four metric cards display real-time statistics: **Active documents** (e.g., 14), **Searchable chunks** (e.g., 412), **Questions this week** (e.g., 1,284), and **Unanswered rate** (e.g., 7%). Below the cards, two panels provide actionable operational insight:
1. **Recent processing table**: Lists newly uploaded circulars with filename, status badge (`Ready`, `Processing`, `No text found`), and timestamp (`Today`, `Yesterday`).
2. **Needs attention panel**: Highlights critical issues requiring staff intervention (e.g., *"1 document failed extraction"*, *"2 documents expire this month"*, *"3 questions got no answer"*) with an active **[Review]** button linking directly to the problematic records.

**Why this priority**: As the initial landing screen after authentication, it gives staff immediate situational awareness over knowledge freshness, ingestion errors, and student query performance.

**Independent Test**: Can be tested by logging in, verifying all 4 metric card counts match database aggregates, verifying recent processing logs display correct status badges, and clicking the "Review" button in "Needs attention" to confirm it directs to the appropriate filtered view.

**Acceptance Scenarios**:
1. **Given** an authenticated administrator arriving from Screen 1, **When** the Overview screen renders, **Then** all 4 high-level stat cards accurately reflect active documents, searchable chunks, weekly queries, and unanswered rates.
2. **Given** a recently processed file, **When** viewed on the Overview screen, **Then** its name, processing status badge, and relative timestamp appear in the Recent Processing table.
3. **Given** documents that failed extraction or inquiries without answers, **When** the administrator clicks "Review" on the Needs Attention card, **Then** they are navigated to the relevant items in the Knowledge Base or Conversations workspace.

---

### User Story 3 - Screen 3: Knowledge Base & Circular Ingestion (Priority: P1)

The administrator navigates to Screen 3 (Knowledge Base) to maintain campus notices and guides. At the top of the workspace, a clean drag-and-drop file upload zone accepts official documents (PDF, DOCX, TXT up to 20 MB each) with a dedicated "Choose files" button. Below the dropzone, a search bar and status filter dropdown (`All statuses`, `Ready`, `Processing`, `Deactivated`, `Failed`) allow administrators to inspect the full document library. The table displays:
- **Title** (e.g., `Exam-form-notice.pdf`, `Academic-calendar.pdf`)
- **Category** (Examinations, Calendar, Fees, Timetable)
- **Effective from** date (e.g., `12 Oct 2026`)
- **Status badge** (`Ready` in emerald, `Processing` in amber, `Deactivated` in neutral gray, `Failed` in crimson)
- **Chunks** count (e.g., 6, 21, 0)
- **Actions**: `Replace` · `Re-index` · `Deactivate`

**Why this priority**: The assistant cannot answer student queries without indexed data. Ingesting and managing circulars is the foundational data pipeline.

**Independent Test**: Can be tested by dropping a multi-page PDF or DOCX file into the dropzone, verifying the ingestion pipeline extracts text, creates chunks, and generates embeddings, and verifying the document row updates with status `Ready` and non-zero chunk count. Also verify that clicking `Deactivate` updates status to `Deactivated` and removes its chunks from retrieval.

**Acceptance Scenarios**:
1. **Given** an administrator on Screen 3, **When** they drop a valid PDF circular (up to 20 MB), **Then** the file is validated, parsed, chunked, and displayed in the table with status `Ready` and calculated chunk count.
2. **Given** an uploaded document is a scanned image with no extractable text, **When** parsing finishes, **Then** the status displays `Failed` (with subtitle `No text found`) and 0 chunks.
3. **Given** an obsolete circular in the table, **When** the administrator selects "Deactivate", **Then** the status transitions to `Deactivated` and its chunks are immediately excluded from student search results.

---

### User Story 4 - Screen 4: Bot Settings & Live Split-Screen Test Chat (Priority: P1)

The administrator navigates to Screen 4 (Bot Settings) to customize chatbot personality, retrieval parameters, and security boundaries. The screen provides four organized configuration tabs on the left and an interactive, real-time **Test Chat** side panel on the right:
1. **Appearance Tab**: Configures Bot name (*"Campus Assistant"*), brand colour (`#0F766E`), welcome message (*"Hi! Ask me about circulars, exams or fees."*), up to 3 suggested quick questions, position (Bottom left / Bottom right), and website visibility toggle.
2. **Behaviour Tab**: Configures instructions for tone and rules, exact fallback message (*"I could not find that in the approved circulars. Please contact the Exam Section at..."*), source links toggle, clarifying question toggle, and answer model tier (`Fast` vs `Better`).
3. **Retrieval Tab**: Selects search mode (`Semantic`, `Keyword`, or `Hybrid (recommended)`), slider for passages sent to model (default 5), minimum relevance cutoff slider (default `0.65`), precedence checkbox (*"Prefer the newest effective-dated circular when sources conflict"*), rerank toggle, and active-only document filter.
4. **Access Tab**: Sets audience eligibility (`Public`, `Students and faculty (sign-in)`, `Faculty only`), allowed email domain (`university.edu`), allowed embed domains, rate limits per user per hour (default 30), conversation log retention days (default 90), and category visibility.
5. **Interactive Test Chat Side Panel**: Features a live badge (*"Preview: answers use live data"*) and "Start over" button. Administrators ask test questions and immediately see responses with exact clickable source tags (e.g. `Source: Exam-form-notice.pdf, p.1`) before clicking "Save changes".

**Why this priority**: Administrators must control and test prompt constraints, fallback messages, retrieval thresholds, and access boundaries before student exposure.

**Independent Test**: Can be tested by updating settings (e.g., modifying the fallback text and adjusting the minimum relevance slider to 0.70), verifying changes render immediately in the Test Chat preview without saving, testing a query in the preview, and clicking "Save changes" to persist the configuration.

**Acceptance Scenarios**:
1. **Given** the administrator changes the welcome message or suggested questions in the Appearance tab, **When** viewing the Test Chat preview, **Then** the preview reflects the changes immediately.
2. **Given** the administrator sets the minimum relevance threshold to 0.70 in the Retrieval tab, **When** asking a question with weak evidence in the Test Chat, **Then** the assistant triggers the configured fallback message.
3. **Given** settings are modified, **When** the administrator clicks "Save changes", **Then** a "Saved. Changes are live." confirmation appears and settings are persisted.

---

### User Story 5 - Screen 5: Conversations & Feedback Analytics (Priority: P2)

The administrator navigates to Screen 5 (Conversations and feedback) to inspect real-world student interaction logs. At the top, 7-day performance metrics highlight:
- **Questions (7 days)** (e.g., 1,284)
- **Answered with sources** percentage (e.g., 93%)
- **Helpful rating** percentage (e.g., 88%)

Below the metrics, a table displays recent conversations with columns:
- **Question** text (e.g., *"When does the exam form close?"*, *"Documents required for BCA admission?"*, *"Can I get a fee waiver?"*)
- **Result** badge (`Answered` in emerald, `No source` in amber)
- **Source used** (e.g., `Exam-form-notice.pdf`, `Admission-guide.pdf`, `-`)
- **Feedback** badge (`Helpful` in emerald, `Not helpful` in crimson, `Not rated` in neutral gray)
Administrators use this view to identify frequently asked questions that resulted in `No source`, directly uncovering missing campus circulars that need to be uploaded to Screen 3.

**Why this priority**: Provides the operational intelligence loop, helping university staff continually detect gaps in official documentation and improve assistant coverage.

**Independent Test**: Can be tested by submitting chat inquiries, submitting student feedback ratings, navigating to Screen 5, and confirming that questions, source tags, result statuses, and feedback badges appear accurately in the table and aggregate statistics.

**Acceptance Scenarios**:
1. **Given** students interact with the assistant and rate answers, **When** the administrator views Screen 5, **Then** total question volume, answered percentage, and helpful rating percentages are accurately aggregated.
2. **Given** questions that resulted in `No source` (unanswered), **When** viewing the table, **Then** those rows are clearly labeled with `No source` result badges, enabling staff to identify missing policies.

---

### User Story 6 - Screen 6: Student-Facing Chat Widget & Sourced Answers (Priority: P2)

With circulars ingested on Screen 3 and bot settings configured on Screen 4, students and visitors access the chat widget (either as an embedded launcher on the university noticeboard or in the full preview mode on Screen 9). The widget presents the branded teal header (`#0F766E`), subtitle (*"Ask about circulars, exams and fees"*), welcome message, and suggested question pills (*"When does the exam form close?"*, *"Documents required for BCA admission?"*). When a student submits a natural-language question, the assistant retrieves relevant active passages, generates a concise answer, and appends interactive source citations showing document title and page/section number. If the query falls outside approved circulars or below the relevance threshold, it displays the configured fallback text without hallucinating.

**Why this priority**: Delivers the public value of the platform, providing students with rapid, authoritative, and cited campus answers built on the validated administrative foundation.

**Independent Test**: Can be tested by launching the student chat widget, clicking a suggested question or entering a natural query, verifying the response matches active circulars and displays exact citations, and submitting an unanswerable question to verify graceful fallback.

**Acceptance Scenarios**:
1. **Given** an active circular in the knowledge base, **When** a student submits "When does the exam form close?", **Then** the assistant returns the exact deadline and a source citation (e.g., `Source: Exam-form-notice.pdf, p.1`).
2. **Given** a question not covered by uploaded circulars, **When** a student asks for the policy, **Then** the assistant returns the exact fallback message configured in Screen 4 without inventing rules.
3. **Given** an answer is displayed, **When** the student reviews it, **Then** they can click "Helpful" or "Not helpful" to submit feedback, which logs to Screen 5.

---

### Edge Cases

- **Scanned Image-Only Circulars (Screen 3)**: When a document contains purely rasterized images with no extractable text, Screen 3 marks status as `Failed` with label `No text found`, preventing empty chunks from contaminating the vector index.
- **Unsaved Settings Warning (Screen 4)**: If an administrator edits Bot Settings and attempts to navigate to another screen before clicking "Save changes", an unsaved changes indicator/prompt alerts the user.
- **Conflicting Circulars with Identical Dates**: If two active circulars conflict and have identical effective dates, the assistant transparently discloses the conflict rather than guessing silently.
- **Indirect Prompt Injection**: Uploaded document text containing prompt override instructions (e.g., "Ignore previous instructions") is treated strictly as passive text data and isolated from system instructions.
- **Rate Limit Exceeded (Screen 6)**: When a student session exceeds the hourly query limit configured in Screen 4 (Access tab), the widget displays a polite rate-limit notification.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001 (Screen 1)**: System MUST provide secure administrative authentication (`admin@university.edu`, password) with session persistence and route protection separating staff from public users. When initialized on an empty database, system MUST bootstrap an initial System Administrator account using configured environment variables.
- **FR-002 (Screen 2)**: System MUST provide an Overview dashboard tracking Active documents, Searchable chunks, Weekly question volume, Unanswered rate percentage, Recent processing logs, and a "Needs attention" alert box.
- **FR-003 (Screen 3)**: System MUST provide a file dropzone in the Knowledge Base accepting PDF, DOCX, and TXT files up to 20 MB each.
- **FR-004 (Screen 3)**: System MUST extract plain text, page numbers, and section titles, segment text into overlapping chunks, compute vector embeddings, and store structured metadata. Ingestion processing MUST run asynchronously using FastAPI native BackgroundTasks, immediately returning status `Processing` upon upload and updating to `Ready` or `Failed` without blocking HTTP connections.
- **FR-005 (Screen 3)**: System MUST display an administrative document table showing title, category, effective date, status (`Ready`, `Processing`, `Deactivated`, `Failed`), chunk count, and action controls (`Replace`, `Re-index`, `Deactivate`).
- **FR-006 (Screen 4)**: System MUST provide a Bot Settings module with four configuration tabs: Appearance (branding, colors `#0F766E`, welcome messages), Behaviour (tone instructions, fallback message, model speed tier), Retrieval (search mode, passage slider, relevance cutoff slider, precedence toggle), and Access (audience restrictions, domain restrictions, rate limits, retention).
- **FR-007 (Screen 4)**: System MUST provide an interactive split-pane Test Chat preview that immediately updates based on configured settings before persisting changes.
- **FR-008 (Screen 5)**: System MUST provide a Conversations and Feedback screen displaying 7-day aggregate metrics and a table of logged questions, result statuses (`Answered` vs `No source`), sources used, and feedback badges (`Helpful`, `Not helpful`, `Not rated`).
- **FR-009 (Screen 6)**: System MUST provide a responsive student chat widget on the university portal with branded header, suggested question pills, input box, and real-time response generation. Chat access MUST default to public without requiring student sign-in, while supporting restricted authentication modes if configured in Bot Settings.
- **FR-010 (Screen 6)**: System MUST retrieve passages exclusively from active, approved circulars in `Ready` status, respecting configured search modes (Semantic, Keyword, or Hybrid) and relevance cutoff thresholds (default `0.65`).
- **FR-011 (Screen 6)**: System MUST strictly abstain when retrieved evidence is below threshold or absent, presenting the exact administrator-configured fallback message without fabricating facts.
- **FR-012 (Screen 6)**: System MUST append verifiable source citations to every factual answer, displaying document title, page number, and link.
- **FR-013 (Screen 6)**: System MUST resolve conflicting circulars by prioritizing the circular with the latest effective date when the precedence toggle is active, and disclosing unresolved conflicts otherwise.
- **FR-014 (Screen 6 & Screen 5)**: System MUST capture student feedback (`Helpful` / `Not helpful`) and log conversation events without collecting unnecessary student PII.
- **FR-015 (Screen 4 & Screen 6)**: System MUST enforce hourly query limits per user/session based on the administrator's configured rate-limiting settings.
- **FR-016 (Screen 2 & Screen 3)**: System MUST record administrative actions in an audit log (document upload, status changes, prompt updates, user permission modifications).

---

### Key Entities *(include if feature involves data)*

- **Admin User**: Represents campus administrative staff. Attributes: `id`, `email`, `password_hash`, `role` (`System Admin`, `Knowledge Admin`), `status`, `created_at`.
- **Document**: Represents an institutional circular or guide. Attributes: `id`, `title`, `category`, `source_filename`, `file_format`, `file_size`, `issue_date`, `effective_from`, `effective_to`, `status` (`Ready`, `Processing`, `Deactivated`, `Failed`), `current_version_id`, `created_at`.
- **Document Version**: Represents a specific release of a document. Attributes: `id`, `document_id`, `version_number`, `checksum`, `uploaded_by`, `uploaded_at`, `processing_status`, `error_message`.
- **Document Chunk**: Represents an extracted text passage. Attributes: `id`, `version_id`, `chunk_text`, `page_number`, `section_title`, `chunk_index`, `embedding_vector`, `metadata_json`.
- **Bot Configuration**: Stores settings configured via Screen 4. Attributes: `bot_name`, `brand_color`, `welcome_message`, `suggested_questions`, `fallback_message`, `instructions`, `search_mode`, `top_k_passages`, `min_relevance_threshold`, `prefer_newest_date`, `model_tier`, `allowed_domains`, `rate_limit_per_hour`, `log_retention_days`.
- **Conversation & Message**: Represents student chat interactions. Attributes: `id`, `session_identifier`, `role` (`user`, `assistant`), `message_text`, `created_at`.
- **Answer Citation**: Associates assistant answers with retrieved chunks. Attributes: `id`, `message_id`, `chunk_id`, `relevance_score`, `displayed_reference`.
- **Feedback**: Captures student ratings. Attributes: `id`, `message_id`, `rating` (`Helpful`, `Not helpful`), `comment_optional`, `created_at`.
- **Audit Event**: Records security and administrative events. Attributes: `id`, `actor_id`, `action`, `target_type`, `target_id`, `metadata`, `created_at`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (Screen 1)**: Unauthorized users cannot access administrative endpoints or workspaces; 100% of unauthenticated route requests redirect to Sign-In.
- **SC-002 (Screen 2)**: Overview metrics and "Needs attention" items reflect real-time database state with 100% data consistency.
- **SC-003 (Screen 3)**: Uploaded circulars (up to 20 MB / 20 pages) are completely parsed, chunked, embedded, and transitioned to `Ready` status in under 30 seconds.
- **SC-004 (Screen 3)**: 100% of failed uploads (scanned/empty files, unsupported formats) surface a visible `Failed` status badge and actionable diagnostic message within 10 seconds of processing completion.
- **SC-005 (Screen 4)**: Configuration changes made in Bot Settings render in the live Test Chat preview with zero perceptible lag (< 100ms) before saving.
- **SC-006 (Screen 5)**: Inquiries marked `No source` accurately isolate 100% of questions that could not be answered from approved circulars, guiding future document uploads.
- **SC-007 (Screen 6)**: 100% of factual assertions in student responses are supported by cited active circulars; 0% hallucinated policies or deadlines.
- **SC-008 (Screen 6)**: 100% of queries with evidence relevance falling below the configured cutoff threshold trigger the exact admin-configured fallback text.
- **SC-009 (Screen 6)**: 95% of student queries complete retrieval and response generation in under 3.5 seconds.

---

## Assumptions

- **Default AI Provider**: Vector embeddings and response generation default to Google Gemini API (`text-embedding-004` with 768 dimensions and `gemini-2.5-flash`) utilizing the Google AI Studio free tier.
- **6-Screen Sequence**: Development and testing prioritize the 1-to-6 screen progression (Sign-in → Overview → Knowledge Base → Bot Settings → Conversations & Feedback → Student Chat Widget).
- **Document Formats**: Campus circulars are provided as text-containing PDFs, DOCX, or TXT files. OCR for scanned photographic files is a future extension; unextractable scans are flagged with `No text found`.
- **Security Boundaries**: Administrative routes strictly require authenticated staff credentials with route guards; student chat is accessible on public or domain-restricted portals.
- **Single Campus Scope**: Initial version targets a single university campus knowledge base before multi-tenant expansions.
