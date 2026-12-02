import json
import os
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database import engine, get_db, init_db
from backend.models import Lead, ExchangeHistory, ModelMetrics, SystemSettings
from backend.ml_engine import train_and_evaluate_models, score_active_leads
from backend.langfuse_tracer import tracer
from backend.agent_engine import generate_history_summary, generate_copilot_suggestions, generate_ai_chat_response

async def _cold_scan_loop():
    """Quét lead nguội + chấm điểm lại định kỳ (thay cho Celery)."""
    interval = int(os.getenv("SCAN_INTERVAL_SECONDS", "3600"))
    while True:
        await asyncio.sleep(interval)
        db = next(get_db())
        try:
            score_active_leads(db)
        except Exception as e:
            print(f"Scan error: {e}")
        finally:
            db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = next(get_db())
    try:
        train_and_evaluate_models(db)
    except Exception as e:
        print(f"Error during startup model training: {e}")
    finally:
        db.close()
    task = asyncio.create_task(_cold_scan_loop())
    yield
    task.cancel()

app = FastAPI(title="AI Sales Copilot CRM Backend", version="1.1.0", lifespan=lifespan)

_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost").split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/traces")
def get_traces(limit: int = 20):
    return tracer.get_recent_traces(limit)

# Pydantic Schemas
class SettingsUpdate(BaseModel):
    google_api_key: str
    openai_api_key: str

class LeadCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    stage: str = "New"
    value: float = 0.0
    response_time_hours: float = 24.0
    website_visits: int = 1
    emails_opened: int = 0
    phone_duration_mins: float = 0.0
    meetings_booked: int = 0
    is_decision_maker: bool = False
    budget_approved: bool = False

class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    stage: Optional[str] = None
    value: Optional[float] = None
    response_time_hours: Optional[float] = None
    website_visits: Optional[int] = None
    emails_opened: Optional[int] = None
    phone_duration_mins: Optional[float] = None
    meetings_booked: Optional[int] = None
    is_decision_maker: Optional[bool] = None
    budget_approved: Optional[bool] = None
    status: Optional[str] = None

class MessageSendRequest(BaseModel):
    type: str # Email, Call, Chat
    content: str
    agent_name: str = "Agent"
    sender: Optional[str] = "Agent"

# API Endpoints

@app.post("/api/init-db")
def re_init_db():
    """Wipes the DB and recreates the seeded tables."""
    from backend.models import Base
    Base.metadata.drop_all(bind=engine)
    init_db()
    db = next(get_db())
    train_and_evaluate_models(db)
    return {"message": "Database re-initialized and seeded successfully."}

@app.get("/api/leads")
def get_leads(db: Session = Depends(get_db)):
    """Returns all active and historical leads."""
    leads = db.query(Lead).order_by(Lead.id.desc()).all()
    return leads

@app.get("/api/leads/{lead_id}")
def get_lead_detail(lead_id: int, db: Session = Depends(get_db)):
    """Gets lead data along with conversation logs."""
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Sort history chronologically
    history = db.query(ExchangeHistory).filter(ExchangeHistory.lead_id == lead_id).order_by(ExchangeHistory.timestamp.asc()).all()
    
    # Check if lead went cold: no interaction for more than 3 days
    days_since_contact = (datetime.now() - lead.last_contact_date).days
    if days_since_contact >= 3 and lead.converted is None:
        lead.status = "cold"
        db.commit()

    return {
        "lead": lead,
        "history": history
    }

@app.post("/api/leads")
def create_lead(lead_in: LeadCreate, db: Session = Depends(get_db)):
    """Creates a new lead in the CRM and triggers automated scoring."""
    lead = Lead(**lead_in.model_dump())
    lead.converted = None
    lead.last_contact_date = datetime.now()
    lead.created_at = datetime.now()
    
    db.add(lead)
    db.commit()
    db.refresh(lead)

    # Insert a system audit log
    history_item = ExchangeHistory(
        lead_id=lead.id,
        type="System",
        sender="System",
        content="Hồ sơ khách hàng được khởi tạo thành công trên hệ thống CRM."
    )
    db.add(history_item)
    db.commit()

    try:
        score_active_leads(db)
        db.refresh(lead)
    except Exception as e:
        print(f"Error predicting score: {e}")

    return lead

@app.put("/api/leads/{lead_id}")
def update_lead(lead_id: int, lead_in: LeadUpdate, db: Session = Depends(get_db)):
    """Updates lead attributes."""
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    update_data = lead_in.model_dump(exclude_unset=True)
    
    # If stage changes to Won or Lost, set conversion status
    if "stage" in update_data:
        stage = update_data["stage"]
        if stage == "Won":
            lead.converted = True
            update_data["status"] = "active"
            # Add audit log
            db.add(ExchangeHistory(lead_id=lead_id, type="System", sender="System", content="Trạng thái giao dịch: THÀNH CÔNG (Won)."))
        elif stage == "Lost":
            lead.converted = False
            update_data["status"] = "active"
            db.add(ExchangeHistory(lead_id=lead_id, type="System", sender="System", content="Trạng thái giao dịch: THẤT BẠI (Lost)."))
        else:
            lead.converted = None

    for key, value in update_data.items():
        setattr(lead, key, value)
    
    db.commit()
    db.refresh(lead)

    # Re-trigger ML models to update scoring due to new values
    try:
        score_active_leads(db)
        db.refresh(lead)
    except Exception as e:
        print(f"Scoring error: {e}")

    return lead

@app.delete("/api/leads/{lead_id}")
def delete_lead(lead_id: int, db: Session = Depends(get_db)):
    """Deletes a lead and its children histories."""
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    db.delete(lead)
    db.commit()
    return {"message": "Lead deleted successfully"}

@app.get("/api/leads/{lead_id}/summary")
def get_summary(lead_id: int, db: Session = Depends(get_db)):
    """API endpoint to get the AI summarized history of exchange."""
    summary = generate_history_summary(db, lead_id)
    return {"summary": summary}

@app.get("/api/leads/{lead_id}/copilot")
def get_copilot(lead_id: int, db: Session = Depends(get_db)):
    """API endpoint to get Next Best Action and consultation drafts."""
    suggestions = generate_copilot_suggestions(db, lead_id)
    return suggestions

@app.post("/api/leads/{lead_id}/send-message")
def send_message(lead_id: int, req: MessageSendRequest, db: Session = Depends(get_db)):
    """
    HUMAN-IN-THE-LOOP (HITL) step.
    Approves and dispatches the message draft.
    Adds it to the exchange history, resets the cooling-down status,
    updates features, and re-calculates the scoring score.
    """
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # Add interaction log
    history_item = ExchangeHistory(
        lead_id=lead_id,
        type=req.type,
        sender=req.sender if req.sender else "Agent",
        content=req.content,
        timestamp=datetime.now()
    )
    db.add(history_item)

    # Update Lead features dynamically based on interaction
    lead.last_contact_date = datetime.now()
    lead.status = "active" # Reset cooling down timer
    
    if req.type == "Email":
        lead.emails_opened += 1
    elif req.type == "Call":
        lead.phone_duration_mins += 5.0 # Simulated duration
    elif req.type == "Chat":
        lead.website_visits += 1

    # Check if conversation suggests a meeting booking
    if "hẹn" in req.content.lower() or "demo" in req.content.lower() or "họp" in req.content.lower():
        # Only increment if it makes sense (cap at 4)
        if lead.meetings_booked < 4:
            lead.meetings_booked += 1
            db.add(ExchangeHistory(
                lead_id=lead_id,
                type="System",
                sender="System",
                content="Lịch hẹn tư vấn mới đã được thiết lập thành công."
            ))

    # TỰ ĐỘNG SINH CÂU TRẢ LỜI TỪ AI SALES COPILOT NẾU TIN NHẮN TỪ KHÁCH HÀNG
    if req.sender == "Customer":
        # Nếu khách đồng ý chốt / làm đi, cập nhật bước tiến độ sang Đàm Phán / Đã duyệt ngân sách
        deal_keywords = ["làm đi", "làm luôn", "đồng ý", "ok", "chốt", "tiến hành", "triển khai", "ký hợp đồng", "nhất trí", "mua"]
        content_lower = req.content.lower().strip()
        if any(kw in content_lower for kw in deal_keywords):
            if lead.stage in ["New", "Contacted", "Proposal"]:
                lead.stage = "Negotiation"
            lead.budget_approved = True

        ai_reply = generate_ai_chat_response(db, lead, req.content)
        ai_history_item = ExchangeHistory(
            lead_id=lead_id,
            type="Chat",
            sender="Agent",
            content=ai_reply,
            timestamp=datetime.now()
        )
        db.add(ai_history_item)

    db.commit()
    
    # Recalculate lead scoring
    try:
        score_active_leads(db)
        db.refresh(lead)
    except Exception as e:
        print(f"Scoring update failed: {e}")

    return {
        "message": "Tin nhắn đã được gửi và cập nhật lịch sử thành công.",
        "updated_lead": lead
    }

# ML Endpoints

@app.get("/api/ml/metrics")
def get_ml_metrics(db: Session = Depends(get_db)):
    """Returns accuracy, precision, recall, ROC-AUC, and feature importances for models."""
    metrics = db.query(ModelMetrics).all()
    
    response = {}
    for m in metrics:
        response[m.model_name] = {
            "accuracy": m.accuracy,
            "precision": m.precision,
            "recall": m.recall,
            "f1_score": m.f1_score,
            "auc_roc": m.auc_roc,
            "precision_at_k": m.precision_at_k,
            "feature_importance": json.loads(m.feature_importance) if m.feature_importance else {},
            "trained_at": m.trained_at
        }
        
    return response

@app.post("/api/ml/train")
def train_models_endpoint(db: Session = Depends(get_db)):
    """Triggers ML training cycle manually and returns results."""
    try:
        results = train_and_evaluate_models(db)
        return {"message": "Model training completed.", "results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training failed: {e}")

# Settings Endpoints

@app.get("/api/settings")
def get_settings(db: Session = Depends(get_db)):
    """Get system API keys."""
    google_key = db.query(SystemSettings).filter(SystemSettings.key == "google_api_key").first()
    openai_key = db.query(SystemSettings).filter(SystemSettings.key == "openai_api_key").first()
    
    def mask(v):
        return ("*" * 8 + v[-4:]) if v and len(v) > 4 else ""
    return {
        "google_api_key": mask(google_key.value if google_key else ""),
        "openai_api_key": mask(openai_key.value if openai_key else ""),
    }

@app.post("/api/settings")
def save_settings(keys: SettingsUpdate, db: Session = Depends(get_db)):
    """Save API keys."""
    g_setting = db.query(SystemSettings).filter(SystemSettings.key == "google_api_key").first()
    if not g_setting:
        g_setting = SystemSettings(key="google_api_key")
        db.add(g_setting)
    if keys.google_api_key.strip() and not keys.google_api_key.startswith("****"):
        g_setting.value = keys.google_api_key.strip()
    
    o_setting = db.query(SystemSettings).filter(SystemSettings.key == "openai_api_key").first()
    if not o_setting:
        o_setting = SystemSettings(key="openai_api_key")
        db.add(o_setting)
    if keys.openai_api_key.strip() and not keys.openai_api_key.startswith("****"):
        o_setting.value = keys.openai_api_key.strip()
    
    db.commit()
    
    
    return {"message": "Cấu hình API Key thành công."}

# Dashboard Analytics Endpoint

@app.get("/api/dashboard/kpis")
def get_dashboard_kpis(db: Session = Depends(get_db)):
    """Calculates sales and agent metrics."""
    leads = db.query(Lead).all()
    active_leads = [l for l in leads if l.converted is None]
    converted_leads = [l for l in leads if l.converted is not None]
    won_leads = [l for l in leads if l.converted is True]
    
    # 1. Pipeline stages breakdown
    pipeline_stages = {
        "New": 0,
        "Contacted": 0,
        "Proposal": 0,
        "Negotiation": 0,
        "Won": 0,
        "Lost": 0
    }
    for l in leads:
        if l.stage in pipeline_stages:
            pipeline_stages[l.stage] += 1

    # 2. Key Metrics
    total_pipeline_val = sum(l.value for l in active_leads)
    
    # Average Lead Processing Time
    # (Difference between created_at and last_contact_date for won/lost leads)
    processing_times = []
    for l in converted_leads:
        delta = l.last_contact_date - l.created_at
        processing_times.append(delta.total_seconds() / 3600.0) # hours
    
    avg_processing_time = float(sum(processing_times) / len(processing_times)) if processing_times else 4.2 # fallback hours

    # Booking Rate (Leads with meetings_booked > 0 / total leads)
    leads_with_meetings = sum(1 for l in leads if l.meetings_booked > 0)
    booking_rate = float(leads_with_meetings / len(leads)) if leads else 0.0

    # Cold Leads (leads with status == "cold")
    cold_leads_list = [
        {
            "id": l.id,
            "name": l.name,
            "company": l.company,
            "lead_score": l.lead_score,
            "last_contact_days": (datetime.now() - l.last_contact_date).days,
            "stage": l.stage
        }
        for l in active_leads if l.status == "cold"
    ]

    # Precision@K for the top potential group
    # We can retrieve it from model metrics table
    xgb_metrics = db.query(ModelMetrics).filter(ModelMetrics.model_name == "XGBoost").first()
    precision_at_k = xgb_metrics.precision_at_k if xgb_metrics else 0.90
    
    # Conversion rate won/total converted
    total_converted = len(converted_leads)
    conversion_rate = float(len(won_leads) / total_converted) if total_converted > 0 else 0.50

    return {
        "total_active_leads": len(active_leads),
        "total_pipeline_value": total_pipeline_val,
        "avg_processing_time_hours": avg_processing_time,
        "booking_rate": booking_rate,
        "precision_at_k": precision_at_k,
        "conversion_rate": conversion_rate,
        "pipeline_stages": pipeline_stages,
        "cold_leads": cold_leads_list
    }

# Mock Endpoints for Orders, Products, Integrations, Staff, Tags

@app.get("/api/orders")
def get_orders():
    """Returns mock recent transactions/orders for Dashboard and Orders view."""
    return [
        {
            "id": 1,
            "order_code": "ORD-2026-881",
            "product_name": "Quần tây nam - Xanh đậm",
            "customer_name": "Nguyễn Văn An",
            "created_at": "11/03/2026 14:30",
            "amount": 250000,
            "status": "CHỜ XỬ LÝ"
        },
        {
            "id": 2,
            "order_code": "ORD-2026-882",
            "product_name": "Áo Thun Trơn Cotton 100% - Đỏ",
            "customer_name": "Trần Thị Bình",
            "created_at": "11/03/2026 15:10",
            "amount": 199000,
            "status": "CHỜ XỬ LÝ"
        },
        {
            "id": 3,
            "order_code": "ORD-2026-883",
            "product_name": "Combo 3 Áo Polo Premium - Trắng/Xám/Đen",
            "customer_name": "Lê Hoàng Cường",
            "created_at": "11/03/2026 16:05",
            "amount": 599000,
            "status": "THÀNH CÔNG"
        },
        {
            "id": 4,
            "order_code": "ORD-2026-884",
            "product_name": "Giày Sneaker Da Bò Ý Minimalist",
            "customer_name": "Phạm Quốc Dũng",
            "created_at": "11/03/2026 16:45",
            "amount": 1250000,
            "status": "THÀNH CÔNG"
        },
        {
            "id": 5,
            "order_code": "ORD-2026-885",
            "product_name": "Ví Da Nam Cầm Tay Cao Cấp",
            "customer_name": "Vũ Anh Tuấn",
            "created_at": "11/03/2026 17:20",
            "amount": 450000,
            "status": "ĐÃ HỦY"
        }
    ]

@app.get("/api/products")
def get_products():
    """Returns mock product catalog with inventory and AI upsell suggestions."""
    return [
        {
            "id": 101,
            "sku": "SP-QTN-01",
            "name": "Quần tây nam - Xanh đậm",
            "category": "Thời trang Nam",
            "price": 250000,
            "stock": 42,
            "upsell": "Áo sơ mi lụa Chiffon cao cấp"
        },
        {
            "id": 102,
            "sku": "SP-ATC-02",
            "name": "Áo Thun Trơn Cotton 100% - Đỏ",
            "category": "Thời trang Nam",
            "price": 199000,
            "stock": 85,
            "upsell": "Áo thun basic màu kem cùng chất liệu"
        },
        {
            "id": 103,
            "sku": "SP-POLO-03",
            "name": "Combo 3 Áo Polo Premium",
            "category": "Thời trang Nam",
            "price": 599000,
            "stock": 18,
            "upsell": "Quần Short Kaki co giãn 4 chiều"
        },
        {
            "id": 104,
            "sku": "SP-SNK-04",
            "name": "Giày Sneaker Da Bò Ý Minimalist",
            "category": "Giày dép",
            "price": 1250000,
            "stock": 9,
            "upsell": "Xi đánh giày chuyên dụng & Tất cổ ngắn"
        }
    ]

@app.get("/api/integrations")
def get_integrations():
    """Returns omnichannel channel status."""
    return [
        {
            "id": "fb",
            "name": "Facebook Messenger",
            "channel": "Fanpage Bán Hàng",
            "status": "Đã kết nối",
            "connected": True,
            "unread": 24,
            "icon": "facebook"
        },
        {
            "id": "zalo",
            "name": "Zalo Official Account",
            "channel": "OA Chăm Sóc Khách Hàng",
            "status": "Đã kết nối",
            "connected": True,
            "unread": 12,
            "icon": "message-circle"
        },
        {
            "id": "web",
            "name": "Website Live Chat Widget",
            "channel": "ConAI Widget Embed",
            "status": "Đã kết nối",
            "connected": True,
            "unread": 8,
            "icon": "globe"
        },
        {
            "id": "shopee",
            "name": "Shopee Official Store",
            "channel": "Gian hàng Thương mại điện tử",
            "status": "Chưa kết nối",
            "connected": False,
            "unread": 0,
            "icon": "shopping-bag"
        },
        {
            "id": "tiktok",
            "name": "TikTok Shop Center",
            "channel": "Kênh Bán Hàng Livestream",
            "status": "Chưa kết nối",
            "connected": False,
            "unread": 0,
            "icon": "video"
        }
    ]

@app.get("/api/staff")
def get_staff():
    """Returns sales reps performance data."""
    return [
        {
            "id": 1,
            "name": "Nguyễn Thị Mai",
            "role": "Trưởng nhóm Bán hàng",
            "leads": 28,
            "won": 18,
            "revenue": 48500000,
            "conversion": "64.2%"
        },
        {
            "id": 2,
            "name": "Lê Văn Nam",
            "role": "Chuyên viên Tư vấn Senior",
            "leads": 22,
            "won": 12,
            "revenue": 32100000,
            "conversion": "54.5%"
        },
        {
            "id": 3,
            "name": "Trần Thanh Hương",
            "role": "Chuyên viên Tư vấn Junior",
            "leads": 19,
            "won": 8,
            "revenue": 19800000,
            "conversion": "42.1%"
        }
    ]

@app.get("/api/tags")
def get_tags():
    """Returns customer tags and segments."""
    return [
        {"id": 1, "name": "VIP Khách Hàng Thân Thiết", "color": "#8b5cf6", "count": 14},
        {"id": 2, "name": "Lead Nóng - Cần Gọi Gấp", "color": "#ef4444", "count": 8},
        {"id": 3, "name": "Đã Duyệt Ngân Sách", "color": "#10b981", "count": 19},
        {"id": 4, "name": "Cần Demo / Hẹn Gặp", "color": "#f59e0b", "count": 11},
        {"id": 5, "name": "Khách Nguội (>3 ngày)", "color": "#6b7280", "count": 5}
    ]

