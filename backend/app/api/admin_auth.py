"""Admin Authentication API endpoints (Screen 1): Login, Current User Profile, and Logout."""

from datetime import timedelta
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import verify_password, create_access_token, decode_access_token
from app.models.user import User
from app.schemas.auth import LoginRequest, TokenResponse, UserProfile

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin/auth", tags=["Admin Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/admin/auth/login")


async def get_current_admin_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Dependency to extract and validate the current authenticated administrator from JWT."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate admin credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception
    
    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception

    query = await db.execute(select(User).where(User.email == email))
    user = query.scalars().first()

    if user is None:
        raise credentials_exception

    if user.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is inactive.",
        )

    return user


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Admin Sign-In",
    description="Authenticate university staff credentials and issue a signed JWT access token.",
)
async def login(
    payload: LoginRequest,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Validate credentials and return JWT bearer access token."""
    try:
        query = await db.execute(select(User).where(User.email == payload.email))
        user = query.scalars().first()

        if not user or not verify_password(payload.password, user.password_hash):
            logger.warning(f"Failed login attempt for email: {payload.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if user.status != "Active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account has been deactivated. Please contact the administrator.",
            )

        # Generate JWT Token
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        token_data = {
            "sub": user.email,
            "role": user.role,
            "user_id": str(user.id),
        }
        token = create_access_token(
            data=token_data,
            expires_delta=access_token_expires,
        )

        logger.info(f"Successful admin login: {user.email} (Role: {user.role})")

        return TokenResponse(
            access_token=token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserProfile(
                id=user.id,
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                status=user.status,
                created_at=user.created_at,
            ),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(f"UNHANDLED LOGIN ERROR: {exc}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Login server error: {str(exc)}",
        )


@router.get(
    "/me",
    response_model=UserProfile,
    summary="Get Current Admin Profile",
    description="Retrieve profile details for the currently authenticated staff member.",
)
async def get_me(
    current_user: User = Depends(get_current_admin_user),
) -> UserProfile:
    """Return authenticated administrator profile."""
    return UserProfile(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        status=current_user.status,
        created_at=current_user.created_at,
    )


@router.post(
    "/logout",
    summary="Admin Sign-Out",
    description="Stateless sign out endpoint to notify client to clear local session token.",
)
async def logout(
    current_user: User = Depends(get_current_admin_user),
) -> dict:
    """Acknowledge logout for the authenticated session."""
    logger.info(f"Admin logged out: {current_user.email}")
    return {"message": "Successfully logged out", "status": "success"}

