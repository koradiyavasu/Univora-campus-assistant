# 🎓 Univora — AI-Powered Smart Campus Assistant

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20pgvector-336791?style=flat-square&logo=postgresql)](https://github.com/pgvector/pgvector)
[![Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?style=flat-square&logo=google)](https://ai.google.dev/)

**Univora** is an intelligent, zero-hallucination **Smart Campus RAG (Retrieval-Augmented Generation) Assistant** designed for universities and colleges. It helps students, faculty, and campus visitors get instant, accurate answers grounded strictly in official university circulars, handbooks, and crawled university webpages — complete with clickable source citations.

---

## 🌟 What Is This Project?

Universities publish hundreds of notices, exam timetables, fee structures, hostel policies, and course pages across PDFs and institutional websites. Students often struggle to find exact answers quickly, while administrative desks face repetitive queries.

**Univora solves this with two tightly integrated experiences:**
1. **💬 Student & Visitor Floating Chat Widget** — A responsive campus assistant embedded on the university portal that answers natural-language questions (admissions, scholarships, transport, hostels, exams, circulars) with verified source badges and feedback buttons (`👍 Helpful` / `👎 Not helpful`).
2. **🛡️ Campus Admin Console** — A full-featured management dashboard where administrators upload official circulars (`PDF`, `DOCX`, `TXT`), crawl live university webpages (including linked subpages), configure retrieval guardrails, test the bot live, and review conversation analytics and unanswered questions.

---

## ⚙️ How It Works

Univora uses a **Hybrid RAG + Strict Zero-Hallucination Pipeline**:

```text
  📄 Official Documents (PDF / DOCX / TXT)  ──┐
                                              ├──▶ ✂️ Smart Chunking (~800 chars, 150 overlap)
  🌐 University Website Crawler (HTML URLs) ──┘              │
                                                             ▼
                                              🧠 Gemini Embeddings (768-dim)
                                                             │
                                                             ▼
                                              🗄️ PostgreSQL + pgvector + FTS
                                                             │
  ❓ Student Question ──▶ 🔍 Hybrid Search (Vector Cosine + Keyword RRF + Date Precedence)
                                                             │
                    ┌────────────────────────────────────────┴────────────────────────────────────────┐
         [Match >= Min Relevance (0.65)]                                               [No Reliable Match]
                    │                                                                                 │
                    ▼                                                                                 ▼
     ✅ Grounded Answer via Gemini AI                                                   🛡️ Strict Safe Fallback
     📚 Exact Document / URL Citations                                                  📝 Logged in "Unanswered"
```

### Key Workflow Highlights
- **📥 Multi-Format Document Ingestion**: Extracts text page-by-page from `PDF`, `DOCX`, and `TXT` files, splits content into ~800-character passages preserving page numbers, generates `768`-dimensional Gemini vector embeddings, and indexes them into `pgvector`.
- **🕷️ Smart University Webpage Crawler**:
  - Fetches live university web pages, strips navigation/footer/script clutter using `BeautifulSoup4`, and rejects non-HTML binary/image redirects.
  - Supports **Linked Subpage Discovery** with **Include / Exclude Path Filters**, topic-relevance ranking, duplicate-URL skipping, and polite API rate-limit pacing.
  - Groups multi-page site crawls cleanly into a single representative website row in the Admin Console while keeping every subpage individually searchable.
- **🔎 Hybrid Retrieval & Precedence Resolution**: Combines `pgvector` semantic cosine similarity with PostgreSQL full-text keyword search via **Reciprocal Rank Fusion (RRF)** and prioritizes newer effective-dated circulars.
- **🚫 Zero-Hallucination Guardrails**: If no retrieved passage meets the configured relevance cutoff (default `0.65`), the assistant refuses to guess and returns the admin-configured fallback message while logging the gap for review.

---

## 🖥️ The 6 Unified Screens

1. **🔐 Screen 1 — Admin Authentication (`/admin/login`)**: Secure JWT-based staff login for Knowledge Admins.
2. **📊 Screen 2 — Overview Dashboard (`/admin/overview`)**: Live KPIs (Active Circulars, Searchable Chunks, Weekly Questions, Unanswered Rate), PostgreSQL/pgvector/Gemini health checks, Needs Attention alerts, and Recent Ingestion logs.
3. **📚 Screen 3 — Knowledge Base (`/admin/knowledge`)**: Drag-and-drop circular upload (`PDF`, `DOCX`, `TXT`), University Webpage Crawler (`URL`), status lifecycle (`Ready`, `Processing`, `Deactivated`), and one-click re-indexing.
4. **⚙️ Screen 4 — Bot Settings & Live Test Chat (`/admin/settings`)**: Split-screen console to customize bot appearance, behavior, retrieval mode (`Hybrid` / `Vector` / `Keyword`), minimum relevance score, and test questions live before publishing.
5. **💬 Screen 5 — Conversations & Analytics (`/admin/conversations`)**: Review student/visitor chat logs, `Answered` vs `No source` breakdown, and `Helpful` / `Not helpful` feedback metrics.
6. **🎓 Screen 6 — Student Portal & Floating Chat Widget (`/`)**: Interactive student/visitor landing portal with role selection (`Students`, `Faculty`, `Visitors`), suggested quick questions, markdown answers, and official source citation cards.

---

## 🛠️ Technology Stack

### Backend
- **Framework**: Python 3.11+, FastAPI, Uvicorn
- **Database & Vector Store**: PostgreSQL 15+ with `pgvector` (`768-dim` vectors) & `uuid-ossp`, SQLAlchemy (Async), `asyncpg`
- **AI & Embeddings**: Google GenAI SDK (`google-genai`) using `gemini-embedding-001` and `gemini-3.5-flash-lite`
- **Parsing & Crawling**: `pypdf`, `pdfplumber`, `python-docx`, `beautifulsoup4`
- **Auth & Security**: `python-jose` (JWT), `passlib` + `bcrypt`, Pydantic v2 (`pydantic-settings`)

### Frontend
- **Framework**: React 18, TypeScript, Vite 5
- **Styling & Icons**: Tailwind CSS 3, Lucide React
- **Routing & HTTP**: React Router v6, Axios

---

## 🚀 How to Run This Project on Another Device

### 1️⃣ Prerequisites
Make sure the target machine has:
- **Python 3.11+**
- **Node.js 18+** & `npm`
- **PostgreSQL 15+ with `pgvector` installed** *(or **Docker Desktop** to spin up PostgreSQL + pgvector in one command)*
- A free **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

---

### 2️⃣ Clone the Repository
```bash
git clone https://github.com/koradiyavasu/Univora-campus-assistant.git
cd Univora-campus-assistant
```

---

### 3️⃣ Start PostgreSQL with `pgvector`

**Option A — Using Docker (Recommended & Fastest):**
```bash
docker run -d --name univora-postgres \
  -e POSTGRES_DB=univora \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  pgvector/pgvector:pg16
```

**Option B — Local PostgreSQL Installation:**
1. Create a database named `univora`.
2. Ensure the `pgvector` extension is available on your PostgreSQL version (the backend automatically runs `CREATE EXTENSION IF NOT EXISTS vector;` on startup).
> **🪟 Windows 11 Note:** If Windows Smart App Control blocks unsigned `vector.dll`, set Smart App Control to **Evaluation** or **Off** in Windows Security → App & browser control, then restart the PostgreSQL service.

---

### 4️⃣ Configure Environment Variables (`.env`)
Copy `.env.example` to `.env` in the project root and add your own PostgreSQL credentials and Gemini API key:

```bash
# On macOS / Linux
cp .env.example .env

# On Windows PowerShell
Copy-Item .env.example .env
```

Edit `.env`:
```env
DATABASE_URL=postgresql+asyncpg://postgres:your_postgres_password@localhost:5432/univora
GEMINI_API_KEY=your_gemini_api_key_here

INITIAL_ADMIN_EMAIL=admin@university.edu
INITIAL_ADMIN_PASSWORD=adminpassword123
INITIAL_ADMIN_NAME="Dr. Mehta"
INITIAL_ADMIN_ROLE="Knowledge Admin"

JWT_SECRET_KEY=change-this-to-a-strong-random-secret
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```
*(If your database password contains special characters like `@`, URL-encode them — e.g., `@` becomes `%40`.)*

---

### 5️⃣ Run the Backend (FastAPI)

```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Start the backend server (auto-creates tables, extensions, and default admin on first run)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

✅ Backend API & Swagger Docs will be live at: **`http://127.0.0.1:8000/docs`**

---

### 6️⃣ Run the Frontend (React + Vite)

Open a **new terminal window** at the project root:

```bash
cd frontend
npm install
npm run dev
```

✅ Frontend application will be live at: **`http://localhost:5173`**

---

## 🧪 Quick Access URLs & Default Admin Login

| Screen | URL |
| :--- | :--- |
| 🎓 **Student Portal & Chat Widget** | `http://localhost:5173/` |
| 🔐 **Admin Login** | `http://localhost:5173/admin/login` |
| 📊 **Admin Overview Dashboard** | `http://localhost:5173/admin/overview` |
| 📚 **Knowledge Base & Web Crawler** | `http://localhost:5173/admin/knowledge` |
| ⚙️ **Bot Settings & Live Test Chat** | `http://localhost:5173/admin/settings` |
| 💬 **Conversations & Feedback Logs** | `http://localhost:5173/admin/conversations` |

**Default Admin Credentials (configurable in `.env`):**
- **Email**: `admin@university.edu`
- **Password**: `adminpassword123`

---

## 🔒 Security Best Practices
- Never commit `.env` or real API keys to GitHub (`.gitignore` protects `.env` automatically).
- Change `JWT_SECRET_KEY` and `INITIAL_ADMIN_PASSWORD` before deploying to production.
