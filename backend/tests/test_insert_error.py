import asyncio
import os
import sys
from pathlib import Path
import traceback

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.database import AsyncSessionLocal
from app.models.document import Document, DocumentVersion
from app.models.user import User
from sqlalchemy import select
import uuid
import hashlib

async def inspect_db_insert():
    async with AsyncSessionLocal() as db:
        try:
            u = (await db.execute(select(User))).scalars().first()
            content = b"Sample text"
            filename = "test.txt"
            saved_file_path = "backend/uploads/test.txt"
            file_checksum = hashlib.sha256(content).hexdigest()

            new_doc = Document(
                title="Test Insert",
                category="General",
                source_filename=filename,
                file_format="TXT",
                file_size_bytes=len(content),
                status="Processing",
                created_by_id=u.id,
            )
            db.add(new_doc)
            await db.flush()

            new_version = DocumentVersion(
                document_id=new_doc.id,
                version_number=1,
                file_path=str(saved_file_path),
                checksum=file_checksum,
                file_size_bytes=len(content),
                uploaded_by=u.id,
                processing_status="Processing",
                page_count=1,
                chunk_count=0,
            )
            db.add(new_version)
            await db.flush()

            new_doc.current_version_id = new_version.id
            await db.commit()
            print("INSERT SUCCESSFUL! ID:", new_doc.id)
        except Exception as e:
            print("EXACT DB ERROR:")
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(inspect_db_insert())

