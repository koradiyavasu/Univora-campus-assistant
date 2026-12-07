import asyncio
import sys
from pathlib import Path
import httpx
import traceback

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

async def debug_test_chat():
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8000") as client:
        login_res = await client.post("/api/admin/auth/login", json={
            "email": "admin@university.edu",
            "password": "adminpassword123"
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = await client.post("/api/admin/settings/test-chat", headers=headers, json={
            "message": "What are the examination guidelines?"
        })
        print("TEST CHAT STATUS:", res.status_code)
        print("TEST CHAT RESPONSE:", res.text)

if __name__ == "__main__":
    asyncio.run(debug_test_chat())

