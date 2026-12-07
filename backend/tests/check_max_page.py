import asyncio
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.chunk import DocumentChunk
from sqlalchemy import select, func

async def check():
    async with AsyncSessionLocal() as s:
        max_page = (await s.execute(select(func.max(DocumentChunk.page_number)))).scalar()
        print(f"ACTUAL MAX PAGE IN CHUNKS: {max_page}")

if __name__ == "__main__":
    asyncio.run(check())

