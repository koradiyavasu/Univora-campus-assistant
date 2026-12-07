"""Comprehensive verification test suite for Phase 1 (Setup) and Phase 2 (Foundational)."""

import os
import sys
import asyncio

# Ensure UTF-8 output on Windows console
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.core.security import get_password_hash, verify_password, create_access_token, decode_access_token
from app.core.database import Base, engine, AsyncSessionLocal, init_db_extensions
from app.models.user import User
from app.models.document import Document, DocumentVersion
from app.models.chunk import DocumentChunk
from app.models.settings import BotSettings
from app.models.conversation import Conversation, Message, AnswerSource, Feedback
from app.services.gemini_service import gemini_service
from app.main import bootstrap_initial_data


def test_configuration():
    print("\n--- [TEST 1] Configuration & .env Validation ---")
    assert settings.PROJECT_NAME == "Univora: AI-Powered Smart Campus Assistant"
    assert settings.INITIAL_ADMIN_EMAIL == "admin@university.edu"
    assert len(settings.GEMINI_API_KEY) > 10, "GEMINI_API_KEY is not configured!"
    print(f"[PASS] Configuration loaded successfully.")
    print(f"   - Database URL: {settings.DATABASE_URL.split('@')[-1]}")
    print(f"   - Gemini API Key configured: {'*' * 10}{settings.GEMINI_API_KEY[-6:]}")
    print(f"   - Admin Email: {settings.INITIAL_ADMIN_EMAIL}")


def test_security():
    print("\n--- [TEST 2] Security: Bcrypt & JWT Validation ---")
    # 1. Password Hashing
    raw_password = "adminpassword123"
    hashed = get_password_hash(raw_password)
    assert hashed != raw_password
    assert verify_password(raw_password, hashed) is True
    assert verify_password("wrongpassword", hashed) is False
    print("[PASS] Bcrypt password hashing & verification verified.")

    # 2. JWT Generation & Decoding
    sample_claims = {
        "sub": "user-uuid-123",
        "email": "admin@university.edu",
        "role": "Knowledge Admin"
    }
    token = create_access_token(sample_claims)
    assert isinstance(token, str) and len(token) > 20
    decoded = decode_access_token(token)
    assert decoded is not None
    assert decoded["sub"] == "user-uuid-123"
    assert decoded["email"] == "admin@university.edu"
    assert decoded["role"] == "Knowledge Admin"
    assert "exp" in decoded
    print(f"[PASS] JWT Token generated & decoded successfully.")
    print(f"   - Sample Token: {token[:25]}...{token[-15:]}")


def test_orm_models():
    print("\n--- [TEST 3] SQLAlchemy Models & Vector Columns ---")
    registered_tables = list(Base.metadata.tables.keys())
    expected_tables = [
        "users",
        "documents",
        "document_versions",
        "document_chunks",
        "bot_settings",
        "conversations",
        "messages",
        "answer_sources",
        "feedback",
    ]
    for table in expected_tables:
        assert table in registered_tables, f"Missing table: {table}"
        print(f"   - Verified table mapping: {table}")

    # Verify vector column on document_chunks
    chunk_table = Base.metadata.tables["document_chunks"]
    embedding_col = chunk_table.c.embedding
    assert str(embedding_col.type) == "VECTOR(768)"
    print("[PASS] DocumentChunk vector(768) column registered.")


async def test_gemini_api():
    print("\n--- [TEST 4] Google Gemini API Integration ---")
    sample_text = "The last date for exam form submission is 28 October 2026."
    print("   - Calling Google Gemini text-embedding-004...")
    try:
        embedding = await gemini_service.generate_embedding(sample_text)
        assert len(embedding) == 768, f"Expected 768 dimensions, got {len(embedding)}"
        assert all(isinstance(v, float) for v in embedding[:10])
        print(f"[PASS] Gemini Embedding successful! Dimension: {len(embedding)} (First 3 values: {[round(v, 4) for v in embedding[:3]]})")
    except Exception as exc:
        print(f"[FAIL] Gemini Embedding test exception: {exc}")
        raise


async def ensure_database_exists():
    """Ensure the target database exists; if not, create it via postgres default DB."""
    import asyncpg
    from urllib.parse import urlparse
    parsed = urlparse(settings.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://"))
    db_name = parsed.path.lstrip("/")
    
    # Try connecting to postgres default DB to check/create univora
    try:
        conn = await asyncpg.connect(
            user=parsed.username,
            password=parsed.password,
            host=parsed.hostname or "localhost",
            port=parsed.port or 5432,
            database="postgres"
        )
        exists = await conn.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1", db_name
        )
        if not exists:
            print(f"   - Database '{db_name}' not found. Creating database '{db_name}'...")
            await conn.execute(f'CREATE DATABASE "{db_name}"')
            print(f"   - Database '{db_name}' created successfully.")
        else:
            print(f"   - Database '{db_name}' already exists.")
        await conn.close()
    except Exception as exc:
        print(f"   - Note on database existence check: {exc}")


async def test_database_and_seeder():
    print("\n--- [TEST 5] PostgreSQL Connection, Table Creation & Admin Seeding ---")
    await ensure_database_exists()
    
    try:
        # Step A: Initialize Extensions
        await init_db_extensions()
        print("   - Verified PostgreSQL extensions (vector, uuid-ossp).")

        # Step B: Create Tables
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        print("   - Verified all 9 database tables created in PostgreSQL.")

        # Step C: Bootstrap Initial Data
        await bootstrap_initial_data()
        print("   - Verified root admin and default BotSettings seeded.")

        # Step D: Query seeded records to verify persistence
        async with AsyncSessionLocal() as session:
            from sqlalchemy import select
            admin_res = await session.execute(select(User).where(User.email == "admin@university.edu"))
            admin = admin_res.scalars().first()
            assert admin is not None
            assert admin.email == "admin@university.edu"
            assert admin.role == "Knowledge Admin"
            assert verify_password("adminpassword123", admin.password_hash) is True
            print(f"[PASS] Verified seeded Admin: {admin.full_name} ({admin.email})")

            settings_res = await session.execute(select(BotSettings).where(BotSettings.id == 1))
            bot_cfg = settings_res.scalars().first()
            assert bot_cfg is not None
            assert bot_cfg.bot_name == "Campus Assistant"
            assert bot_cfg.brand_color == "#0F766E"
            print(f"[PASS] Verified seeded BotSettings: '{bot_cfg.bot_name}' (Color: {bot_cfg.brand_color})")

    except Exception as exc:
        print(f"[FAIL] PostgreSQL Connection/Creation Notice: {exc}")
        raise


async def main():
    print("=================================================================")
    print("      UNIVORA SMART CAMPUS ASSISTANT - PHASE 1 & 2 TEST SUITE    ")
    print("=================================================================")
    
    test_configuration()
    test_security()
    test_orm_models()
    await test_gemini_api()
    await test_database_and_seeder()

    print("\n=================================================================")
    print("   ALL TESTS PASSED! PHASE 1 & PHASE 2 ARE 100% OPERATIONAL!     ")
    print("=================================================================\n")


if __name__ == "__main__":
    asyncio.run(main())
