# Quickstart & Validation Guide: Univora Smart Campus Assistant

**Feature**: `001-campus-rag-assistant`  
**Date**: 2026-11-04  
**Target Environment**: Windows 11 / Linux with Python 3.11+ and Node.js 18+

---

## 1. Prerequisites & Services

1. **PostgreSQL with `pgvector`**:
   - Install PostgreSQL 15+ and ensure `pgvector` extension is installed.
   - Or run via Docker:
     ```bash
     docker run -d --name univora-postgres -e POSTGRES_DB=univora -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 pgvector/pgvector:pg16
     ```
2. **Google Gemini API Key**:
   - Obtain a free API key from [Google AI Studio](https://aistudio.google.com/).
3. **Python 3.11+** & **Node.js 18+**.

---

## 2. Environment Setup

Create `.env` in the repository root:

```env
# Database
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/univora

# Google Gemini API (Free Tier)
GEMINI_API_KEY=your_gemini_api_key_here

# Initial Admin Bootstrap (Screen 1 credentials)
INITIAL_ADMIN_EMAIL=admin@university.edu
INITIAL_ADMIN_PASSWORD=adminpassword123
INITIAL_ADMIN_NAME="Dr. Mehta"

# Security & CORS
JWT_SECRET_KEY=univora-secret-key-change-in-production
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

---

## 3. End-to-End Validation Scenarios (1-to-6 Screen Sequence)

### Scenario 1: Screen 1 – Admin Authentication
1. Navigate to `http://localhost:5173/admin/login`.
2. Observe the split-screen view with deep teal `#0F766E` branding on the left.
3. Enter `admin@university.edu` and `adminpassword123`.
4. **Expected Outcome**: Login succeeds; browser redirects to `http://localhost:5173/admin/overview`.

### Scenario 2: Screen 2 – Overview Dashboard
1. Land on `http://localhost:5173/admin/overview`.
2. Inspect the dark sidebar navigation on the left (`#092C28`).
3. **Expected Outcome**: 4 stat cards render (Active documents, Searchable chunks, Questions this week, Unanswered rate %), accompanied by Recent Processing table and Needs Attention alert box.

### Scenario 3: Screen 3 – Knowledge Base Ingestion
1. Navigate to `http://localhost:5173/admin/knowledge-base`.
2. Drag and drop sample document `Exam-form-notice.pdf` into the upload dropzone.
3. Observe immediate row creation with status badge `Processing`.
4. Wait 5–15 seconds for background extraction and vector chunking.
5. **Expected Outcome**: Status transitions to `Ready` with non-zero chunk count (e.g. 6 chunks). Test deactivating and replacing actions.

### Scenario 4: Screen 4 – Bot Settings & Split-Screen Test Chat
1. Navigate to `http://localhost:5173/admin/settings`.
2. Adjust Minimum Relevance score to `0.65` and verify "Prefer newest effective-dated circular" is checked.
3. In the live **Test Chat** pane on the right:
   - Type *"When does the exam form close?"*
   - Verify answer includes date and citation tag: `Source: Exam-form-notice.pdf, p.1`.
   - Type an out-of-scope question: *"Can I get a personal fee waiver?"*
   - Verify the assistant displays the configured fallback message without hallucinating.
4. Click **"Save changes"**.
5. **Expected Outcome**: Notification confirms *"Saved. Changes are live."*

### Scenario 5: Screen 5 – Conversations Review
1. Navigate to `http://localhost:5173/admin/conversations`.
2. **Expected Outcome**: Questions submitted during the test chat appear in the log with corresponding results (`Answered` vs `No source`) and source titles.

### Scenario 6: Screen 6 – Student-Facing Chat Widget
1. Navigate to `http://localhost:5173/` (or open the floating launcher on the demo site).
2. Ask *"When does the exam form close?"*
3. **Expected Outcome**: Responsive chat bubble renders the grounded answer with interactive source citation card. Click "Helpful" to record feedback.

