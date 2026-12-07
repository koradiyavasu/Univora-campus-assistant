import asyncio
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.core.security import verify_password
from app.schemas.auth import UserProfile, TokenResponse
from sqlalchemy import select


async def test_conversion():
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.email == "admin@university.edu"))
        u = res.scalars().first()
        try:
            profile = UserProfile.model_validate(u)
            print("PROFILE VALIDATED:", profile)
        except Exception as e:
            print("PROFILE ERROR:", e)


if __name__ == "__main__":
    asyncio.run(test_conversion())

