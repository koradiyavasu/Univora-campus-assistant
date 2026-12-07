import asyncio
import os
import sys
from pathlib import Path
import httpx

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.config import settings

async def test_upload():
    # Login first
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8000") as client:
        login_res = await client.post("/api/admin/auth/login", json={
            "email": "admin@university.edu",
            "password": "adminpassword123"
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Mock a small PDF
        files = {"file": ("test_notice.txt", b"Exam starts Nov 30 2026. All students must register.", "text/plain")}
        data = {"title": "Test Circular Notice", "category": "Examination"}

        upload_res = await client.post("/api/admin/documents", headers=headers, data=data, files=files)
        print("UPLOAD STATUS CODE:", upload_res.status_code)
        print("UPLOAD RESPONSE BODY:", upload_res.text)

if __name__ == "__main__":
    asyncio.run(test_upload())

