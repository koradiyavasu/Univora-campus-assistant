# Data Model: Univora AI-Powered Smart Campus Assistant

**Feature**: `001-campus-rag-assistant`  
**Date**: 2026-11-04  
**Target Database**: PostgreSQL 15+ with `pgvector` extension

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    users ||--o{ document_versions : "uploads"
    users ||--o{ audit_events : "triggers"
    documents ||--|{ document_versions : "has versions"
    documents ||--o| document_versions : "current_version"
    document_versions ||--|{ document_chunks : "contains"
    conversations ||--|{ messages : "contains"
    messages ||--o{ answer_sources : "cites"
    document_chunks ||--o{ answer_sources : "referenced_by"
    messages ||--o| feedback : "receives"
    bot_settings ||--|| users : "updated_by"
```

---

## 2. Table Specifications

### 2.1 `users` (Administrative Staff)
Stores authenticated university staff for Screen 1 and access management.

| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique staff identifier |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | University email (`admin@university.edu`) |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Bcrypt hashed password |
| `role` | `VARCHAR(50)` | `NOT NULL, DEFAULT 'Knowledge Admin'` | `'System Admin'` or `'Knowledge Admin'` |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Display name (e.g., *"Dr. Mehta"*) |
| `status` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'Active'` | `'Active'`, `'Suspended'`, `'Invited'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Account creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Last update timestamp |

---

### 2.2 `documents` (Campus Circulars & Policies)
Stores metadata for institutional documents displayed on Screen 3.

| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique document identifier |
| `title` | `VARCHAR(255)` | `NOT NULL` | Clean title (e.g., `"Exam-form-notice.pdf"`) |
| `category` | `VARCHAR(100)` | `NOT NULL` | `'Examinations'`, `'Calendar'`, `'Fees'`, `'Timetable'`, `'Admissions'` |
| `source_filename` | `VARCHAR(255)` | `NOT NULL` | Original uploaded filename |
| `file_format` | `VARCHAR(20)` | `NOT NULL` | `'PDF'`, `'DOCX'`, `'TXT'` |
| `file_size_bytes` | `BIGINT` | `NOT NULL` | File size in bytes ($\le 20\text{ MB}$) |
| `issue_date` | `DATE` | `NULL` | Formal circular publication date |
| `effective_from` | `DATE` | `NOT NULL, DEFAULT CURRENT_DATE` | Date notice becomes legally active |
| `effective_to` | `DATE` | `NULL` | Date notice expires / becomes superseded |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'Processing'` | `'Ready'`, `'Processing'`, `'Deactivated'`, `'Failed'` |
| `current_version_id` | `UUID` | `NULL` | Foreign key to active `document_versions.id` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Upload timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Status change timestamp |

---

### 2.3 `document_versions` (Audit & History)
Stores specific physical releases of a document for auditability and re-indexing.

| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique version identifier |
| `document_id` | `UUID` | `NOT NULL, REFERENCES documents(id) ON DELETE CASCADE` | Parent document |
| `version_number` | `INT` | `NOT NULL, DEFAULT 1` | Incremental version index |
| `file_path` | `VARCHAR(512)` | `NOT NULL` | Local filesystem storage path |
| `checksum` | `VARCHAR(64)` | `NOT NULL` | SHA-256 hash for deduplication |
| `uploaded_by` | `UUID` | `NOT NULL, REFERENCES users(id)` | Admin actor who uploaded |
| `processing_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'Processing'` | `'Processing'`, `'Completed'`, `'Failed'` |
| `error_message` | `TEXT` | `NULL` | Diagnostic error (e.g., `"No text found"`) |
| `chunk_count` | `INT` | `NOT NULL, DEFAULT 0` | Total generated chunks |
| `uploaded_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Upload timestamp |

---

### 2.4 `document_chunks` (Passages & Vector Embeddings)
Stores extracted text fragments and semantic vectors for RAG.

| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique chunk identifier |
| `version_id` | `UUID` | `NOT NULL, REFERENCES document_versions(id) ON DELETE CASCADE` | Source document version |
| `chunk_index` | `INT` | `NOT NULL` | Sequential chunk index within document |
| `chunk_text` | `TEXT` | `NOT NULL` | Text content (800 chars nominal) |
| `page_number` | `INT` | `NULL` | Page number in source PDF (1-indexed) |
| `section_title` | `VARCHAR(255)` | `NULL` | Section or heading title |
| `embedding` | `vector(768)` | `NOT NULL` | Normalized 768-dim Gemini vector |
| `tsv_content` | `tsvector` | `GENERATED ALWAYS AS (to_tsvector('english', chunk_text)) STORED` | Full-text search vector for keyword mode |
| `metadata_json` | `JSONB` | `DEFAULT '{}'::jsonb` | Additional tags (category, effective dates) |

---

### 2.5 `bot_settings` (Chatbot Configuration)
Stores singleton configuration managed via Screen 4 (Bot Settings).

| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `INT` | `PRIMARY KEY, DEFAULT 1` | Singleton row (`CHECK (id = 1)`) |
| `bot_name` | `VARCHAR(100)` | `NOT NULL, DEFAULT 'Campus Assistant'` | Visible bot name |
| `brand_color` | `VARCHAR(20)` | `NOT NULL, DEFAULT '#0F766E'` | Brand hex color |
| `welcome_message` | `TEXT` | `NOT NULL` | Initial greeting text |
| `suggested_questions`| `JSONB` | `NOT NULL, DEFAULT '[]'::jsonb` | Up to 3 suggested quick prompts |
| `launcher_position` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'Bottom right'` | `'Bottom left'` or `'Bottom right'` |
| `show_on_site` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Visibility on campus website |
| `instructions` | `TEXT` | `NOT NULL` | System persona and tone rules |
| `fallback_message` | `TEXT` | `NOT NULL` | Verbatim text when evidence is absent |
| `show_source_links` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Show source cards below answers |
| `ask_clarifying` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Ask short clarifying questions |
| `answer_model` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'Fast'` | `'Fast'` or `'Better'` |
| `search_mode` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'Hybrid'` | `'Semantic'`, `'Keyword'`, `'Hybrid'` |
| `passages_to_model` | `INT` | `NOT NULL, DEFAULT 5` | Number of top passages sent to LLM |
| `min_relevance` | `FLOAT` | `NOT NULL, DEFAULT 0.65` | Minimum relevance threshold (0.0 to 1.0) |
| `prefer_newest_date`| `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Precedence for newer effective dates |
| `search_ready_only` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Filter exclusively `Ready` + `Active` |
| `access_mode` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'Public'` | `'Public'`, `'Students and faculty'`, `'Faculty only'` |
| `allowed_domains` | `VARCHAR(255)` | `NOT NULL, DEFAULT 'university.edu'` | Allowed email domain |
| `allowed_origins` | `VARCHAR(255)` | `NOT NULL, DEFAULT '*'` | Allowed embed website origins |
| `rate_limit_per_hour`| `INT` | `NOT NULL, DEFAULT 30` | Max questions per session per hour |
| `log_retention_days`| `INT` | `NOT NULL, DEFAULT 90` | Conversation retention window |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Last update timestamp |

---

### 2.6 `conversations` & `messages` (Student Inquiries)
Stores session chat history and generated answers.

#### `conversations`
| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Conversation session identifier |
| `session_token` | `VARCHAR(128)` | `NOT NULL, INDEX` | Anonymous cookie/localStorage token |
| `client_ip_hash` | `VARCHAR(64)` | `NULL` | Anonymized IP hash for rate-limiting |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Session start timestamp |

#### `messages`
| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique message identifier |
| `conversation_id`| `UUID` | `NOT NULL, REFERENCES conversations(id) ON DELETE CASCADE` | Parent conversation |
| `role` | `VARCHAR(20)` | `NOT NULL` | `'user'` or `'assistant'` |
| `message_text` | `TEXT` | `NOT NULL` | Text content of query or answer |
| `result_status` | `VARCHAR(20)` | `NULL` | `'Answered'`, `'No source'` (for assistant messages) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Message timestamp |

---

### 2.7 `answer_sources` & `feedback` (Citations & Review)
Tracks source transparency and student ratings for Screen 5.

#### `answer_sources`
| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Unique citation identifier |
| `message_id` | `UUID` | `NOT NULL, REFERENCES messages(id) ON DELETE CASCADE` | Associated assistant message |
| `chunk_id` | `UUID` | `NOT NULL, REFERENCES document_chunks(id) ON DELETE CASCADE` | Source chunk |
| `relevance_score`| `FLOAT` | `NOT NULL` | Cosine similarity / RRF score |
| `displayed_ref` | `VARCHAR(255)` | `NOT NULL` | Formatted ref (e.g. `"Exam-form-notice.pdf, p.1"`) |

#### `feedback`
| Column | Type | Constraints | Description |
|:---|:---|:---|:---|
| `id` | `UUID` | `PRIMARY KEY, DEFAULT gen_random_uuid()` | Feedback identifier |
| `message_id` | `UUID` | `NOT NULL, UNIQUE, REFERENCES messages(id) ON DELETE CASCADE` | Target answer |
| `rating` | `VARCHAR(20)` | `NOT NULL` | `'Helpful'`, `'Not helpful'` |
| `comment` | `TEXT` | `NULL` | Optional student remark |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Submission timestamp |

---

## 3. Database Indexes

```sql
-- Vector Cosine Similarity Index for rapid HNSW retrieval
CREATE INDEX idx_document_chunks_embedding ON document_chunks 
USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Full-Text Keyword Search Index
CREATE INDEX idx_document_chunks_tsv ON document_chunks USING gin(tsv_content);

-- Composite Index for Active Document Filter
CREATE INDEX idx_documents_status_dates ON documents (status, effective_from, effective_to);

-- Session Lookup
CREATE INDEX idx_conversations_token ON conversations (session_token);
```

