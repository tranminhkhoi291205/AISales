# AI Sales Copilot — Kế hoạch công nghệ & hướng dẫn sử dụng

## 1. Mục tiêu
CRM mini giúp sales: (1) chấm điểm khả năng mua của lead, (2) tóm tắt lịch sử trao đổi, (3) gợi ý hành động tiếp theo + soạn nháp tin nhắn, (4) cảnh báo lead nguội, (5) người duyệt trước khi gửi (Human-in-the-loop).

## 2. Công nghệ & model
| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Frontend | React 19, Vite, Recharts, Lucide | Dashboard, pipeline, chi tiết lead, chat |
| Backend | FastAPI, SQLAlchemy, Pydantic, Uvicorn | REST API, logic nghiệp vụ |
| Database | SQLite (dev) / PostgreSQL (qua `DATABASE_URL`) | Lead, lịch sử, metrics, settings |
| ML | **XGBoost** (model chính), Logistic Regression & Decision Tree (baseline) | Dự đoán xác suất mua từ 7 đặc trưng |
| LLM | **Gemini 2.5 Flash** -> **GPT-4o-mini** -> rule-based | Tóm tắt, Next Best Action, soạn nháp, trả lời chat |
| Nền | asyncio task (mỗi `SCAN_INTERVAL_SECONDS`) | Quét lead nguội, chấm điểm lại |
| Quan sát | Tracer nội bộ (`/api/traces`) | Log latency/prompt LLM |
| DevOps | Docker Compose, GitHub Actions (pytest + build) | Triển khai & CI |

Tên model LLM đổi được qua `GEMINI_MODEL` / `OPENAI_MODEL`.

## 3. Cách hoạt động
1. **Khởi động**: tạo bảng, seed 100 lead lịch sử (Won/Lost) + lead đang mở, huấn luyện 3 mô hình, lưu XGBoost ra `xgb_lead_model.joblib`.
2. **Chấm điểm**: mỗi khi tạo/sửa lead hoặc gửi tin nhắn, hệ thống nạp model đã lưu và chấm lại lead đang mở (không train lại -> nhanh). Train lại chỉ khi bấm "Huấn luyện".
3. **Lead nguội**: >= 3 ngày không tương tác -> `status = cold`, hiện banner đỏ trên dashboard.
4. **AI Agent**: gom hồ sơ + lịch sử -> prompt -> LLM. Không có API key hoặc LLM lỗi -> tự dùng rule-based theo giai đoạn pipeline, nên app luôn chạy được.
5. **HITL**: AI chỉ tạo bản nháp; sales sửa rồi bấm gửi mới ghi vào lịch sử và cập nhật đặc trưng.
6. **Khách nhắn chốt** ("đồng ý", "chốt"...) -> chuyển stage Negotiation, đánh dấu đã duyệt ngân sách, AI tự trả lời.

## 4. Cách dùng app
1. Chạy `start_project.bat` (Windows) hoặc `docker compose up --build`.
2. (Tuỳ chọn) Cài đặt -> nhập Gemini/OpenAI key; key được che khi hiển thị lại.
3. **Dashboard**: xem pipeline, KPI, Precision@K, danh sách lead nguội.
4. **Leads**: chọn lead -> xem điểm %, lịch sử, bấm *Tóm tắt* và *Copilot* để lấy hành động + bản nháp.
5. Chỉnh nháp -> **Gửi** (phê duyệt). Điểm và trạng thái tự cập nhật.
6. **Thêm lead** bằng nút "+"; đổi stage sang Won/Lost để lead đó thành dữ liệu huấn luyện, rồi bấm huấn luyện lại.
7. **Mô hình ML**: xem metrics và độ quan trọng đặc trưng.

## 5. Đã sửa trong bản hoàn thiện
- Lead mới bị lưu `converted=False` (tính nhầm là Lost) -> sửa thành `None`.
- Mỗi thao tác đều train lại cả 3 model -> chỉ chấm điểm bằng model đã lưu.
- Dockerfile backend sai context/import; compose chứa dịch vụ không dùng -> viết lại gọn (backend + frontend + volume).
- Celery/Langfuse chỉ là mock -> thay bằng asyncio task thật và tracer nội bộ.
- API key trả về nguyên văn qua GET /settings -> che key; CORS không còn `*`.
- Gemini 1.5 Flash đã cũ + SDK deprecated -> `google-genai`, model cấu hình qua env.
- Đường dẫn cứng `C:\Users\ASUS\...` trong .bat và test -> đường dẫn tương đối.
- Thêm `pytest`, `.env.example`, `.gitignore`, CI chạy test; frontend `VITE_API_BASE`.

## 6. Hạn chế & bước tiếp theo
- Dữ liệu tổng hợp nên metrics ~1.0, cần dữ liệu thật + cross-validation.
- Chưa có đăng nhập/phân quyền, orders/products/staff vẫn là dữ liệu mẫu.
- Chưa gửi email/Zalo thật: thêm connector SMTP/Zalo OA trong bước gửi.
- Đề xuất: JWT auth, Alembic migration, SHAP giải thích điểm, Celery/Redis khi tải lớn, RAG (pgvector) cho kho tri thức sản phẩm.
