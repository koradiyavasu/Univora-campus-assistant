"""Test suite for Screen 1 Admin Authentication endpoints (Task T016)."""

import sys
from pathlib import Path

# Add backend directory to sys.path so 'app' imports work seamlessly
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

import asyncio
import httpx
from app.core.config import settings
from app.core.database import engine


async def test_auth_endpoints():
    print("============================================================")
    print(" Univora - Task T016 Auth Endpoints Verification")
    print("============================================================")

    # Use ASGITransport to test FastAPI directly in-process without network ports
    async with engine.begin() as conn:
        pass  # Ensure database engine connects

    transport = httpx.ASGITransport(app=__import__("app.main", fromlist=["app"]).app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        # 1. Test invalid password
        res_fail = await client.post(
            "/api/admin/auth/login",
            json={"email": "admin@university.edu", "password": "wrongpassword999"},
        )
        assert res_fail.status_code == 401, f"Expected 401, got {res_fail.status_code}"
        print("[PASS] Negative test: Invalid credentials correctly rejected with 401.")

        # 2. Test valid credentials (Dr. Mehta seeded root admin)
        res_ok = await client.post(
            "/api/admin/auth/login",
            json={
                "email": settings.INITIAL_ADMIN_EMAIL,
                "password": settings.INITIAL_ADMIN_PASSWORD,
            },
        )
        assert res_ok.status_code == 200, f"Expected 200, got {res_ok.status_code}"
        data = res_ok.json()
        assert "access_token" in data
        assert data["user"]["full_name"] == "Dr. Mehta"
        assert data["user"]["role"] == "Knowledge Admin"
        token = data["access_token"]
        print(f"[PASS] Positive test: Login succeeded! Issued JWT token for {data['user']['full_name']}.")

        # 3. Test protected /me endpoint with Bearer token
        headers = {"Authorization": f"Bearer {token}"}
        res_me = await client.get("/api/admin/auth/me", headers=headers)
        assert res_me.status_code == 200, f"Expected 200, got {res_me.status_code}"
        me_data = res_me.json()
        assert me_data["email"] == settings.INITIAL_ADMIN_EMAIL
        print(f"[PASS] Protected route: /api/admin/auth/me authenticated correctly.")

        # 4. Test /me endpoint without token (should be 401)
        res_unauth = await client.get("/api/admin/auth/me")
        assert res_unauth.status_code == 401, f"Expected 401, got {res_unauth.status_code}"
        print("[PASS] Route guard: Unauthenticated request to /me correctly blocked with 401.")

        # 5. Test logout endpoint
        res_logout = await client.post("/api/admin/auth/logout", headers=headers)
        assert res_logout.status_code == 200
        print("[PASS] Logout endpoint: Successfully acknowledged sign-out.")

    print("============================================================")
    print("ALL TASK T016 AUTHENTICATION TESTS PASSED!")
    print("============================================================")


if __name__ == "__main__":
    asyncio.run(test_auth_endpoints())
