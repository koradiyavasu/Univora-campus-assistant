import asyncio
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.core.security import verify_password
from sqlalchemy import select


async def check_admin():
    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.email == "admin@university.edu"))
        user = res.scalars().first()
        if not user:
            print("USER_EXISTS: False")
            return
        print("USER_EXISTS: True")
        print("FULL_NAME:", user.full_name)
        print("STATUS:", user.status)
        is_valid = verify_password("adminpassword123", user.password_hash)
        print("PASSWORD_MATCH:", is_valid)


if __name__ == "__main__":
    asyncio.run(check_admin())

