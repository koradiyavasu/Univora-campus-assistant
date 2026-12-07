"""Security utilities: password hashing with bcrypt and signed JWT token management."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import logging
import bcrypt
from jose import JWTError, jwt
from passlib.context import CryptContext

# Fix passlib compatibility with modern bcrypt >= 4.1.0
if not hasattr(bcrypt, "__about__"):
    bcrypt.__about__ = type("about", (), {"__version__": getattr(bcrypt, "__version__", "4.1.0")})

from app.core.config import settings

logger = logging.getLogger(__name__)

# Password hashing context using standard bcrypt
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against a stored bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Generate a secure salted bcrypt hash for a plain-text password."""
    return pwd_context.hash(password)


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """
    Generate an HMAC-SHA256 signed JSON Web Token (JWT).
    
    Args:
        data: Dictionary of claims to encode (e.g. sub=user_id, email, role).
        expires_delta: Optional custom duration; defaults to config setting.
    
    Returns:
        Encoded and signed JWT string.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc)})
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Decode and cryptographically verify a JWT.
    
    Args:
        token: The raw bearer token string.
        
    Returns:
        Payload dictionary if valid and unexpired; None if signature or expiration invalid.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        return payload
    except JWTError as exc:
        logger.warning(f"JWT verification failed: {exc}")
        return None

