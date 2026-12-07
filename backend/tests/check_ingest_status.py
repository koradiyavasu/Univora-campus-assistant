import asyncio
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.document import Document
from sqlalchemy import select

async def check():
    async with AsyncSessionLocal() as s:
        doc = (await s.execute(select(Document).where(Document.title == 'Test Circular Notice'))).scalars().first()
        if doc:
            print(f"DOCUMENT INGESTION SUCCESS: Title='{doc.title}', Status='{doc.status}'")

if __name__ == "__main__":
    asyncio.run(check())

