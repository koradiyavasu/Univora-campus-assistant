import asyncio
import sys
import time
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.document import Document
from app.models.chunk import DocumentChunk
from sqlalchemy import select

async def check():
    await asyncio.sleep(2)
    async with AsyncSessionLocal() as s:
        doc = (await s.execute(select(Document).where(Document.id == '9177453c-86e6-407c-9e21-1f2c5e98dc39'))).scalars().first()
        chunks = (await s.execute(select(DocumentChunk))).scalars().all()
        print(f"VERIFIED INGESTION: Status='{doc.status}', Indexed Chunks={len(chunks)}")

if __name__ == "__main__":
    asyncio.run(check())

