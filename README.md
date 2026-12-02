# AI Sales Copilot: CRM tích hợp Machine Learning và AI Agent

> **Đề tài 13**: Xây dựng AI Sales Copilot hỗ trợ chấm điểm khách hàng và đề xuất hành động tiếp theo.

---

## 1. Giới thiệu đề tài
Hệ thống **AI Sales Copilot** là một nền tảng CRM mini thông minh nhằm giải quyết bài toán nâng cao hiệu suất bán hàng của doanh nghiệp thông qua hai trụ cột công nghệ cốt lõi:
1. **Học máy (Machine Learning - Predictive AI)**: Dự đoán xác suất khách hàng mua hàng (**Lead Scoring**) dựa trên 7 đặc trưng hành vi tương tác thực tế và tự động phân loại khách hàng có nguy cơ hạ nhiệt (**Cold Leads** sau 3 ngày không tương tác).
2. **AI Agent (Generative AI & Agentic Workflow)**: Tự động tóm tắt lịch sử trao đổi, đề xuất hành động tiếp theo tối ưu nhất (**Next Best Action**), và soạn thảo bản nháp nội dung tư vấn cá nhân hóa dưới sự phê duyệt của con người (**Human-in-the-loop**).

---

## 2. Các tính năng cốt lõi (Core Features)

| STT | Tính năng | Mô tả chi tiết |
| :---: | :--- | :--- |
| **1** | **Dự đoán xác suất mua hàng** | Chấm điểm khách hàng từ 0% đến 100% bằng mô hình máy học XGBoost dựa trên 7 đặc trưng hành vi tương tác. |
| **2** | **Tóm tắt lịch sử trao đổi** | Trợ lý AI tự động đọc toàn bộ lịch sử (Email, Cuộc gọi, Chat) và sinh bản tóm tắt ngắn gọn có gạch đầu dòng về nhu cầu và rào cản. |
| **3** | **Đề xuất Next Best Action** | Đề xuất hành động tiếp theo tốt nhất (hẹn demo trực tuyến, bổ sung điều khoản SLA, chốt chiết khấu hợp đồng dài hạn). |
| **4** | **Đề xuất nội dung tư vấn** | Soạn thảo sẵn bản nháp email hoặc tin nhắn phản hồi phù hợp với ngữ cảnh của từng khách hàng. |
| **5** | **Cảnh báo khách sắp nguội** | Tự động quét và phát hiện các lead không có tương tác quá 3 ngày, chuyển trạng thái "cold" và kích hoạt banner cảnh báo đỏ. |
| **6** | **Human-in-the-loop (HITL)** | Nhân viên kinh doanh được quyền kiểm tra, chỉnh sửa nội dung bản nháp trước khi bấm phê duyệt gửi tin nhắn. |

---

## 3. Kiến trúc hệ thống

```mermaid
graph TD
    Client[React 19 + Vite] <-->|REST /api| Server[FastAPI]
    Server <-->|SQLAlchemy| DB[(SQLite / PostgreSQL)]
    Server -->|joblib| ML[XGBoost model đã lưu]
    Server -->|fallback chain| LLM[Gemini 2.5 Flash -> GPT-4o-mini -> Rule-based]
    Server -.->|asyncio task mỗi giờ| Scan[Quét lead nguội + chấm điểm lại]
```

Chi tiết công nghệ, luồng hoạt động và cách dùng: xem [docs/PLAN.md](docs/PLAN.md).

## 4. Tập đặc trưng hành vi & Thuật toán chấm điểm (Lead Scoring)

| Tên đặc trưng | Kiểu dữ liệu | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- |
| `response_time_hours` | Float | Thời gian trung bình nhân viên phản hồi khách hàng (giờ) |
| `website_visits` | Integer | Số lần khách hàng truy cập website tra cứu giải pháp |
| `emails_opened` | Integer | Số lượng email khách hàng đã mở đọc |
| `phone_duration_mins` | Float | Tổng thời lượng trao đổi qua điện thoại (phút) |
| `meetings_booked` | Integer | Số lượng cuộc họp / buổi demo trực tuyến đã thiết lập |
| `is_decision_maker` | Boolean | Khách hàng có thẩm quyền ký kết hợp đồng hay không |
| `budget_approved` | Boolean | Doanh nghiệp đã được duyệt ngân sách đầu tư hay chưa |

---

## 5. Đánh giá Mô hình & KPI Trọng tâm: Precision@K

### Công thức toán học
$$\text{Precision@K} = \frac{\sum_{i=1}^{K} I(y_{\text{sorted}[i]} == \text{True})}{K}$$

### Lưu ý về kết quả
Dữ liệu huấn luyện là **100 lead tổng hợp (synthetic)** có quy luật tách biệt rõ, nên mọi mô hình đạt ~1.00. Đây chỉ là PoC; với dữ liệu CRM thật cần thay bằng lịch sử Won/Lost thực tế và đọc kết quả cross-validation (`cv_auc`) thay vì một lần chia train/test.

## 6. Hướng dẫn chạy thử chương trình

### Cách 1: Chạy tự động bằng 1-Click (Khuyên dùng trên Windows)
Nhấp đúp chuột vào file:
```
start_project.bat
```
Lần đầu script tự tạo venv, cài thư viện, rồi mở 2 cửa sổ cmd chạy đồng thời:
- **Backend FastAPI**: `http://localhost:8000` (Swagger Docs: `http://localhost:8000/docs`)
- **Frontend React**: `http://localhost:5173`

---

### Cách 2: Khởi động thủ công bằng dòng lệnh

#### 1. Khởi chạy Backend
```bash
cd "AI Sales"
.\backend\venv\Scripts\Activate.ps1
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

#### 2. Khởi chạy Frontend
```bash
cd "AI Sales/frontend"
npm run dev
```
Mở trình duyệt truy cập: `http://localhost:5173`.

### Cách 3: Docker
```bash
cp .env.example .env   # điền GEMINI_API_KEY hoặc OPENAI_API_KEY (không bắt buộc)
docker compose up --build
```
Mở `http://localhost` (frontend) — API ở `http://localhost:8000/docs`.

### Kiểm thử
```bash
pip install -r backend/requirements.txt pytest httpx
pytest -q tests
```
