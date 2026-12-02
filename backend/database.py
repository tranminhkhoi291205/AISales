import os
import random
from datetime import datetime, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.models import Base, Lead, ExchangeHistory, SystemSettings

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./sales_copilot.db")
_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=_connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def seed_data():
    db = SessionLocal()
    
    # Kiểm tra xem dữ liệu đã được seed chưa
    if db.query(Lead).count() > 0:
        db.close()
        return

    print("Đang khởi tạo dữ liệu mẫu CRM thực tế cho AI Sales...")

    # Cố định seed ngẫu nhiên để kết quả ổn định và tái lặp được
    random.seed(42)

    # 1. Sinh 100 khách hàng trong lịch sử (Won/Lost) phục vụ huấn luyện máy học (ML Training)
    stages_historical = ["Won", "Lost"]
    names_pool = [
        "Nguyễn Văn An", "Trần Thị Bích", "Lê Văn Cường", "Phạm Thị Dung", "Hoàng Văn Em",
        "Huỳnh Thị Phương", "Phan Văn Giang", "Vũ Thị Hạnh", "Đặng Văn Ích", "Bùi Thị Kiều",
        "Đỗ Văn Long", "Ngô Thị Mai", "Dương Văn Nam", "Lý Thị Phúc", "Võ Văn Quân"
    ]
    companies_pool = [
        "Tập đoàn Vingroup", "FPT Software", "Viettel Telecom", "Sacomreal", "Masan Group",
        "Tập đoàn Novaland", "Thaco Trường Hải", "Vinamilk", "Techcombank", "Vietcombank"
    ]

    for i in range(1, 101):
        is_won = random.choice([True, False])
        stage = "Won" if is_won else "Lost"
        
        # Tạo tương quan đặc trưng hành vi logic với kết quả chuyển đổi
        if is_won:
            budget_approved = random.choices([True, False], weights=[0.85, 0.15])[0]
            is_decision_maker = random.choices([True, False], weights=[0.75, 0.25])[0]
            meetings_booked = random.choice([1, 2, 3, 4])
            website_visits = random.randint(6, 22)
            emails_opened = random.randint(5, 16)
            phone_duration_mins = random.uniform(12.0, 55.0)
            response_time_hours = random.uniform(0.5, 6.0)
            value = random.uniform(5000, 25000)
        else:
            budget_approved = random.choices([True, False], weights=[0.15, 0.85])[0]
            is_decision_maker = random.choices([True, False], weights=[0.25, 0.75])[0]
            meetings_booked = random.choice([0, 1])
            website_visits = random.randint(0, 5)
            emails_opened = random.randint(0, 3)
            phone_duration_mins = random.uniform(0.0, 8.0)
            response_time_hours = random.uniform(8.0, 48.0)
            value = random.uniform(1000, 5000)

        name = f"{random.choice(names_pool)} - H{i}"
        company = random.choice(companies_pool)
        
        lead = Lead(
            name=name,
            email=f"lead_h{i}@example.com",
            phone=f"09876543{i:02d}",
            company=company,
            stage=stage,
            value=round(value, 2),
            lead_score=0.9 if is_won else 0.1,
            status="active",
            response_time_hours=round(response_time_hours, 1),
            website_visits=website_visits,
            emails_opened=emails_opened,
            phone_duration_mins=round(phone_duration_mins, 1),
            meetings_booked=meetings_booked,
            is_decision_maker=is_decision_maker,
            budget_approved=budget_approved,
            converted=is_won,
            last_contact_date=datetime.now() - timedelta(days=random.randint(10, 60)),
            created_at=datetime.now() - timedelta(days=random.randint(60, 90))
        )
        db.add(lead)

    # 2. Sinh các khách hàng đang hoạt động (Active Leads) ở các giai đoạn Pipeline khác nhau
    active_leads_data = [
        {
            "name": "Nguyễn Minh Tuấn",
            "email": "tuan.nguyen@techasia.vn",
            "phone": "0912345678",
            "company": "TechAsia Solutions",
            "stage": "Negotiation",
            "value": 12000,
            "response_time_hours": 2.5,
            "website_visits": 12,
            "emails_opened": 8,
            "phone_duration_mins": 25.5,
            "meetings_booked": 2,
            "is_decision_maker": True,
            "budget_approved": False,
            "status": "active",
            "history": [
                {"type": "Email", "sender": "Customer", "content": "Chào bạn, tôi đã nhận được bảng giá dịch vụ CRM của bên bạn. Tuy nhiên, mức giá cho 50 users hơi cao so với ngân sách dự kiến của chúng tôi. Bên bạn có chính sách chiết khấu thêm cho hợp đồng 2 năm không?", "offset_days": 4},
                {"type": "Email", "sender": "Agent", "content": "Chào anh Tuấn, cảm ơn anh đã quan tâm. Đối với hợp đồng 2 năm cho 50 người dùng, chúng tôi hoàn toàn có thể áp dụng chính sách chiết khấu ưu đãi từ 15% đến 20% cùng gói hỗ trợ đào tạo chuyển giao miễn phí. Tôi xin phép gửi bản đề xuất chi tiết đính kèm.", "offset_days": 3},
                {"type": "Chat", "sender": "Customer", "content": "Tôi thấy bản đề xuất rồi. Bên tôi cần họp lại với bộ phận tài chính vào thứ Hai tới. Anh có thể chuẩn bị một buổi demo trực tuyến để giải thích rõ hơn về tính năng bảo mật thông tin khách hàng và phân quyền nhân viên được không?", "offset_days": 1}
            ]
        },
        {
            "name": "Phạm Hải Yến",
            "email": "yenph@greenfashion.com",
            "phone": "0988776655",
            "company": "Green Fashion JSC",
            "stage": "Proposal",
            "value": 8500,
            "response_time_hours": 1.2,
            "website_visits": 8,
            "emails_opened": 5,
            "phone_duration_mins": 18.0,
            "meetings_booked": 1,
            "is_decision_maker": False,
            "budget_approved": True,
            "status": "active",
            "history": [
                {"type": "Call", "sender": "Agent", "content": "Gọi điện tư vấn ban đầu. Khách hàng đang gặp khó khăn trong việc quản lý lịch sử trao đổi của nhân viên kinh doanh, dữ liệu bị phân tán trên Zalo và Excel.", "offset_days": 7},
                {"type": "Email", "sender": "Agent", "content": "Gửi tài liệu giải pháp tích hợp Zalo OA và quản lý tập trung. Khách hàng đã mở email ngay sau đó.", "offset_days": 6},
                {"type": "Email", "sender": "Customer", "content": "Chào Yến, mình đã xem qua tài liệu. Các tính năng đồng bộ Zalo rất phù hợp. Nhờ bạn gửi giúp mình bảng báo giá chi tiết cho 20 users để mình trình ban giám đốc phê duyệt nhé.", "offset_days": 2}
            ]
        },
        {
            "name": "Trần Quốc Bảo",
            "email": "bao.tran@logisticsvn.com",
            "phone": "0909998887",
            "company": "Logistics Việt Nam",
            "stage": "Contacted",
            "value": 15000,
            "response_time_hours": 5.0,
            "website_visits": 6,
            "emails_opened": 3,
            "phone_duration_mins": 12.0,
            "meetings_booked": 0,
            "is_decision_maker": True,
            "budget_approved": False,
            "status": "active",
            "history": [
                {"type": "Email", "sender": "Agent", "content": "Gửi thư giới thiệu phần mềm tối ưu vận tải và quản lý khách hàng gửi từ form đăng ký trên website.", "offset_days": 10},
                {"type": "Call", "sender": "Agent", "content": "Liên hệ điện thoại kết nối thành công. Anh Bảo cho biết công ty đang sử dụng hệ thống ERP tự phát triển nhưng phần CRM rất yếu. Anh đồng ý nhận thêm thông tin so sánh qua Email.", "offset_days": 8},
                {"type": "Email", "sender": "Customer", "content": "Cảm ơn em, anh đã nhận được mail. Cuối tuần này anh bận đi công tác, có gì tuần sau anh xem rồi phản hồi lại nhé.", "offset_days": 5}
            ]
        },
        {
            "name": "Lê Hoài Nam",
            "email": "namlh@edu-future.edu.vn",
            "phone": "0934567890",
            "company": "EduFuture Academy",
            "stage": "New",
            "value": 4500,
            "response_time_hours": 0.5,
            "website_visits": 3,
            "emails_opened": 1,
            "phone_duration_mins": 0.0,
            "meetings_booked": 0,
            "is_decision_maker": False,
            "budget_approved": False,
            "status": "active",
            "history": [
                {"type": "System", "sender": "System", "content": "Khách hàng đăng ký dùng thử phần mềm quản lý học viên trên Website. Điền đầy đủ thông tin số điện thoại và email công ty.", "offset_days": 1}
            ]
        },
        {
            "name": "Vũ Anh Tuấn",
            "email": "tuanva@pharma-plus.com",
            "phone": "0977665544",
            "company": "PharmaPlus Việt Nam",
            "stage": "Negotiation",
            "value": 25000,
            "response_time_hours": 18.5,
            "website_visits": 15,
            "emails_opened": 12,
            "phone_duration_mins": 45.0,
            "meetings_booked": 3,
            "is_decision_maker": True,
            "budget_approved": True,
            "status": "cold",
            "history": [
                {"type": "Email", "sender": "Agent", "content": "Gửi dự thảo hợp đồng mua bán phần mềm CRM Pharma Edition phiên bản Enterprise.", "offset_days": 15},
                {"type": "Email", "sender": "Customer", "content": "Chào bên bạn, chúng tôi đã xem qua hợp đồng. Về cơ bản các điều khoản dịch vụ đều ổn. Tuy nhiên, điều khoản hỗ trợ kỹ thuật 24/7 cần bổ sung cam kết SLA phản hồi sự cố khẩn cấp trong vòng 2 giờ.", "offset_days": 12},
                {"type": "Email", "sender": "Agent", "content": "Gửi lại dự thảo hợp đồng bổ sung cam kết SLA phản hồi trong vòng 2 giờ cho sự cố nghiêm trọng cấp độ 1.", "offset_days": 10},
                {"type": "System", "sender": "System", "content": "Cảnh báo tự động: Khách hàng sắp nguội - Đã 10 ngày chưa có bất kỳ tương tác hoặc liên hệ nào mới từ cả hai phía.", "offset_days": 10}
            ]
        },
        {
            "name": "Hoàng Lan Anh",
            "email": "lananh@decorhome.vn",
            "phone": "0966554433",
            "company": "DecorHome Furniture",
            "stage": "Contacted",
            "value": 5000,
            "response_time_hours": 24.0,
            "website_visits": 3,
            "emails_opened": 1,
            "phone_duration_mins": 3.0,
            "meetings_booked": 0,
            "is_decision_maker": False,
            "budget_approved": False,
            "status": "cold",
            "history": [
                {"type": "System", "sender": "System", "content": "Khách hàng đăng ký thông tin tư vấn qua Facebook Lead Form.", "offset_days": 12},
                {"type": "Call", "sender": "Agent", "content": "Gọi điện giới thiệu dịch vụ lần đầu nhưng khách hàng bận không nghe máy, gửi lại tin nhắn SMS chào mừng.", "offset_days": 11},
                {"type": "System", "sender": "System", "content": "Cảnh báo tự động: Khách hàng sắp nguội - Đã 11 ngày chưa liên hệ lại thành công.", "offset_days": 11}
            ]
        }
    ]

    for data in active_leads_data:
        lead = Lead(
            name=data["name"],
            email=data["email"],
            phone=data["phone"],
            company=data["company"],
            stage=data["stage"],
            value=data["value"],
            lead_score=0.5, # Mặc định trước khi chạy mô hình ML
            status=data["status"],
            response_time_hours=data["response_time_hours"],
            website_visits=data["website_visits"],
            emails_opened=data["emails_opened"],
            phone_duration_mins=data["phone_duration_mins"],
            meetings_booked=data["meetings_booked"],
            is_decision_maker=data["is_decision_maker"],
            budget_approved=data["budget_approved"],
            converted=None,
            last_contact_date=datetime.now() - timedelta(days=min([h["offset_days"] for h in data["history"]])),
            created_at=datetime.now() - timedelta(days=20)
        )
        db.add(lead)
        db.commit() # Commit để có lead.id

        # Thêm lịch sử tương tác
        for idx, h in enumerate(data["history"]):
            history_date = datetime.now() - timedelta(days=h["offset_days"])
            
            history_item = ExchangeHistory(
                lead_id=lead.id,
                type=h["type"],
                sender=h["sender"],
                content=h["content"],
                timestamp=history_date
            )
            db.add(history_item)
            
            if idx == len(data["history"]) - 1:
                lead.last_contact_date = history_date

    # Cài đặt API keys mặc định
    api_key_setting = SystemSettings(key="google_api_key", value="")
    db.add(api_key_setting)
    openai_key_setting = SystemSettings(key="openai_api_key", value="")
    db.add(openai_key_setting)

    db.commit()
    db.close()
    print("Khởi tạo cơ sở dữ liệu mẫu thành công!")

def init_db():
    Base.metadata.create_all(bind=engine)
    seed_data()
