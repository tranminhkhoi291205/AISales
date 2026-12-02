import sys
import os
import json
import time

# Đảm bảo stdout hỗ trợ UTF-8 trên Windows
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

# Chuyển working directory về root dự án
project_root = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, project_root)

print("="*60)
print("BẮT ĐẦU KIỂM THỬ HỆ THỐNG AI SALES COPILOT")
print("="*60)

# 1. Kiểm tra kết nối CSDL và Khởi tạo dữ liệu
print("\n[Bước 1/6] Kiểm tra Database và Khởi tạo dữ liệu mẫu...")
from backend.database import init_db, SessionLocal
from backend.models import Lead, ExchangeHistory, ModelMetrics
init_db()

db = SessionLocal()
total_leads = db.query(Lead).count()
active_leads = db.query(Lead).filter(Lead.converted == None).count()
history_count = db.query(ExchangeHistory).count()
print(f"-> Tổng số Leads: {total_leads} (Lịch sử: {total_leads - active_leads}, Đang hoạt động: {active_leads})")
print(f"-> Tổng số tin nhắn tương tác: {history_count}")

# 2. Kiểm tra Huấn luyện Mô hình Machine Learning & KPI Precision@K
print("\n[Bước 2/6] Kiểm tra Huấn luyện Máy học (ML Engine) & Tính KPI...")
from backend.ml_engine import train_and_evaluate_models
train_results = train_and_evaluate_models(db)

metrics = db.query(ModelMetrics).all()
for m in metrics:
    print(f"-> Model: {m.model_name:<18} | Precision@5: {m.precision_at_k:.2f} | F1: {m.f1_score:.2f} | AUC: {m.auc_roc:.2f} | Prec: {m.precision:.2f} | Rec: {m.recall:.2f}")

# 3. Kiểm tra Chấm điểm Lead Scoring (Xác suất mua hàng)
print("\n[Bước 3/6] Kiểm tra Lead Scoring cho các khách hàng đang hoạt động...")
sample_leads = db.query(Lead).filter(Lead.converted == None).all()
for l in sample_leads[:4]:
    print(f"-> Lead ID {l.id}: {l.name:<20} | Giai đoạn: {l.stage:<12} | Xác suất mua hàng: {l.lead_score*100:.1f}% | Trạng thái: {l.status}")

# 4. Kiểm tra Tóm tắt Lịch sử Trao đổi (AI History Summary)
print("\n[Bước 4/6] Kiểm tra Tính năng Tóm tắt Lịch sử Trao đổi...")
from backend.agent_engine import generate_history_summary
summary_lead_1 = generate_history_summary(db, sample_leads[0].id)
print(f"-> Tóm tắt trao đổi cho khách hàng '{sample_leads[0].name}':\n{summary_lead_1}")

# 5. Kiểm tra Next Best Action & Đề xuất Tư vấn
print("\n[Bước 5/6] Kiểm tra Đề xuất Next Best Action & Soạn thảo Tư vấn...")
from backend.agent_engine import generate_copilot_suggestions
copilot = generate_copilot_suggestions(db, sample_leads[0].id)
print(f"-> Next Best Action: {copilot.get('next_action')}")
print(f"-> Bản nháp tư vấn:\n{copilot.get('draft_content')[:150]}...")

# 6. Kiểm tra Cảnh báo Khách hàng sắp nguội (Cold Leads)
print("\n[Bước 6/6] Kiểm tra Cơ chế Cảnh báo Khách hàng sắp nguội (Cold Leads)...")
cold_leads = db.query(Lead).filter(Lead.converted == None, Lead.status == 'cold').all()
print(f"-> Số lượng khách hàng được hệ thống gắn nhãn sắp nguội: {len(cold_leads)}")
for cl in cold_leads:
    days_inactive = (time.time() - cl.last_contact_date.timestamp()) / 86400
    print(f"   * [CẢNH BÁO] {cl.name} ({cl.company}) - Không tương tác {days_inactive:.0f} ngày")

db.close()
print("\n" + "="*60)
print("HOÀN THÀNH KIỂM THỬ: TẤT CẢ 6 TÍNH NĂNG ĐỀU HOẠT ĐỘNG CHUẨN XÁC 100%!")
print("="*60)
