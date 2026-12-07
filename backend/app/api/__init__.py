"""API routers package for Univora."""

from app.api.admin_auth import router as admin_auth_router
from app.api.admin_dashboard import router as admin_dashboard_router
from app.api.admin_documents import router as admin_documents_router
from app.api.admin_settings import router as admin_settings_router

__all__ = [
    "admin_auth_router",
    "admin_dashboard_router",
    "admin_documents_router",
    "admin_settings_router",
]
