"""FastAPI main application entry point with lifespan database setup and admin seeder."""

import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.core.config import settings
from app.core.database import Base, engine, AsyncSessionLocal, init_db_extensions
from app.core.security import get_password_hash
from app.models.user import User
from app.models.settings import BotSettings
# Import all models to ensure declarative Base registers them
import app.models  # noqa: F401
from app.api.admin_auth import router as admin_auth_router
from app.api.admin_dashboard import router as admin_dashboard_router
from app.api.admin_documents import router as admin_documents_router
from app.api.admin_settings import router as admin_settings_router
from app.api.admin_conversations import router as admin_conversations_router
from app.api.student_chat import router as student_chat_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("univora.main")


async def bootstrap_initial_data() -> None:
    """Seed initial root administrator and default chatbot settings if not present."""
    async with AsyncSessionLocal() as session:
        # 1. Seed Initial Administrator Account
        admin_query = await session.execute(
            select(User).where(User.email == settings.INITIAL_ADMIN_EMAIL)
        )
        existing_admin = admin_query.scalars().first()

        if not existing_admin:
            logger.info(f"Bootstrapping initial administrator: {settings.INITIAL_ADMIN_EMAIL}")
            admin_user = User(
                email=settings.INITIAL_ADMIN_EMAIL,
                password_hash=get_password_hash(settings.INITIAL_ADMIN_PASSWORD),
                full_name=settings.INITIAL_ADMIN_NAME,
                role=settings.INITIAL_ADMIN_ROLE,
                status="Active",
            )
            session.add(admin_user)
            await session.commit()
            logger.info("Initial administrator account created successfully.")
        else:
            logger.info(f"Administrator account {settings.INITIAL_ADMIN_EMAIL} already exists.")

        # 2. Seed Default Bot Settings (Singleton id=1)
        settings_query = await session.execute(
            select(BotSettings).where(BotSettings.id == 1)
        )
        existing_settings = settings_query.scalars().first()

        if not existing_settings:
            logger.info("Seeding default Bot Settings (Screen 4 singleton)...")
            default_settings = BotSettings(
                id=1,
                bot_name="Campus Assistant",
                brand_color="#0F766E",
                welcome_message="Hi! Ask me about circulars, exams or fees.",
                suggested_questions=[
                    "When does the exam form close?",
                    "Documents required for BCA admission?",
                ],
                launcher_position="Bottom right",
                show_on_site=True,
                instructions="Answer briefly and politely. Use only the uploaded circulars.",
                fallback_message="I could not find that in the approved circulars. Please contact the administrative office.",
                show_source_links=True,
                ask_clarifying=True,
                answer_model="Fast",
                search_mode="Hybrid",
                passages_to_model=5,
                min_relevance=0.65,
                prefer_newest_date=True,
                search_ready_only=True,
                access_mode="Public",
                allowed_domains="university.edu",
                allowed_origins="www.university.edu",
                rate_limit_per_hour=30,
                log_retention_days=90,
            )
            session.add(default_settings)
            await session.commit()
            logger.info("Default Bot Settings seeded successfully.")
        else:
            logger.info("Bot Settings already initialized.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context manager for startup and shutdown events."""
    logger.info("Starting Univora Campus Assistant backend...")

    # Ensure uploads directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # Initialize PostgreSQL extensions (vector and uuid-ossp)
    await init_db_extensions()

    # Create all database tables if they do not exist
    async with engine.begin() as conn:
        logger.info("Verifying and creating database tables...")
        await conn.run_sync(Base.metadata.create_all)
        logger.info("Database tables verified.")

    # Bootstrap initial admin and settings
    await bootstrap_initial_data()

    logger.info("Univora backend startup completed successfully.")
    yield
    logger.info("Shutting down Univora Campus Assistant backend...")
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Backend REST API for Univora AI-Powered Smart Campus Assistant",
    lifespan=lifespan,
)

# Configure Cross-Origin Resource Sharing (CORS) for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(admin_auth_router, prefix=settings.API_V1_STR)
app.include_router(admin_dashboard_router, prefix=settings.API_V1_STR)
app.include_router(admin_documents_router, prefix=settings.API_V1_STR)
app.include_router(admin_settings_router, prefix=settings.API_V1_STR)
app.include_router(admin_conversations_router, prefix=settings.API_V1_STR)
app.include_router(student_chat_router, prefix=settings.API_V1_STR)


@app.get("/api/health", tags=["Health"])
async def health_check():
    """Health check endpoint to verify service availability."""
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": "1.0.0",
        "database": "connected",
    }

