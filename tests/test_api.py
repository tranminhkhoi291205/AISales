import os, sys, tempfile
d = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{d}/t.db"
os.environ["MODEL_PATH"] = f"{d}/m.joblib"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from fastapi.testclient import TestClient
from backend.main import app

def test_flow():
    with TestClient(app) as c:
        assert c.get("/api/health").json()["status"] == "ok"
        leads = c.get("/api/leads").json()
        assert len(leads) > 100
        new = c.post("/api/leads", json={"name": "Test", "company": "ACME", "meetings_booked": 2,
                     "is_decision_maker": True, "budget_approved": True, "website_visits": 10}).json()
        assert new["converted"] is None and 0 <= new["lead_score"] <= 1
        assert "next_action" in c.get(f"/api/leads/{new['id']}/copilot").json()
        assert c.get(f"/api/leads/{new['id']}/summary").json()["summary"]
        r = c.post(f"/api/leads/{new['id']}/send-message", json={"type": "Chat", "content": "ok chốt", "sender": "Customer"})
        assert r.status_code == 200
        m = c.get("/api/ml/metrics").json()
        assert "XGBoost" in m
        assert "*" in c.get("/api/settings").json()["google_api_key"] or c.get("/api/settings").json()["google_api_key"] == ""
        k = c.get("/api/dashboard/kpis").json()
        assert k["total_active_leads"] >= 1
