"""Application configuration loader using Pydantic Settings."""

from pathlib import Path
from typing import Any, List
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Determine project root and possible .env locations
BASE_DIR = Path(__file__).resolve().parent.parent.parent  # backend/
ROOT_DIR = BASE_DIR.parent  # Univora/
ENV_FILES = [ROOT_DIR / ".env", BASE_DIR / ".env", ".env"]


class Settings(BaseSettings):
    # Project Identity
    PROJECT_NAME: str = "Univora: AI-Powered Smart Campus Assistant"
    API_V1_STR: str = "/api"

    # Database connection (PostgreSQL + asyncpg + pgvector)
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/univora",
        description="Async PostgreSQL connection URI",
    )

    # Google Gemini AI Integration
    GEMINI_API_KEY: str = Field(
        default="",
        description="Google Gemini API key from Google AI Studio",
    )
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    GEMINI_CHAT_MODEL_FAST: str = "gemini-3.5-flash-lite"
    GEMINI_CHAT_MODEL_BETTER: str = "gemini-3.5-flash-lite"

    # Authentication & Security
    JWT_SECRET_KEY: str = "univora-dev-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Initial Administrator Bootstrapping
    INITIAL_ADMIN_EMAIL: str = "admin@university.edu"
    INITIAL_ADMIN_PASSWORD: str = "adminpassword123"
    INITIAL_ADMIN_NAME: str = "Dr. Mehta"
    INITIAL_ADMIN_ROLE: str = "Knowledge Admin"

    # CORS & Networking
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    @property
    def cors_origins(self) -> List[str]:
        return [i.strip() for i in self.ALLOWED_ORIGINS.split(",") if i.strip()]

    # Storage & Upload Limits
    UPLOAD_DIR: str = "backend/uploads"
    MAX_UPLOAD_SIZE_BYTES: int = 20 * 1024 * 1024  # 20 MB

    # RAG Defaults
    DEFAULT_MIN_RELEVANCE: float = 0.65
    DEFAULT_PASSAGES_COUNT: int = 5
    DEFAULT_SEARCH_MODE: str = "Hybrid"

    model_config = SettingsConfigDict(
        env_file=ENV_FILES,
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()

