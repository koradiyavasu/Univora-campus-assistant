import asyncio
import sys
from pathlib import Path
import httpx

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

async def test_list():
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8000") as client:
        login_res = await client.post("/api/admin/auth/login", json={
            "email": "admin@university.edu",
            "password": "adminpassword123"
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        list_res = await client.get("/api/admin/documents", headers=headers)
        print("LIST STATUS CODE:", list_res.status_code)
        print("LIST RESPONSE BODY:", list_res.text)

if __name__ == "__main__":
    asyncio.run(test_list())

