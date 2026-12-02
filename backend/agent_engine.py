import os
import json
import time
from sqlalchemy.orm import Session
from backend.models import Lead, ExchangeHistory, SystemSettings
from backend.langfuse_tracer import tracer

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

def get_api_key(db: Session, key_name: str) -> str:
    """Lấy API key từ cài đặt cơ sở dữ liệu hoặc biến môi trường."""
    setting = db.query(SystemSettings).filter(SystemSettings.key == key_name).first()
    if setting and setting.value:
        return setting.value
    # Fallback to env variables
    if key_name == "google_api_key":
        return os.getenv("GEMINI_API_KEY", os.getenv("GOOGLE_API_KEY", ""))
    elif key_name == "openai_api_key":
        return os.getenv("OPENAI_API_KEY", "")
    return ""

def call_llm(db: Session, prompt: str, system_instruction: str = "") -> str:
    """
    Thử gọi Gemini trước nếu có google_api_key,
    sau đó thử OpenAI nếu có openai_api_key.
    Trả về None nếu không có API key hoặc cả hai đều lỗi.
    """
    t0 = time.time()
    gemini_key = get_api_key(db, "google_api_key")
    if gemini_key:
        try:
            from google import genai
            from google.genai import types
            client = genai.Client(api_key=gemini_key)
            resp = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(system_instruction=system_instruction or None),
            )
            text = (resp.text or "").strip()
            tracer.log_generation(tracer.start_trace("llm_call"), GEMINI_MODEL, prompt, text, latency_ms=(time.time()-t0)*1000)
            return text
        except Exception as e:
            print(f"Gemini API error: {e}. Đang thử OpenAI...")

    # Thử OpenAI
    openai_key = get_api_key(db, "openai_api_key")
    if openai_key:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=openai_key)
            messages = []
            if system_instruction:
                messages.append({"role": "system", "content": system_instruction})
            messages.append({"role": "user", "content": prompt})
            
            response = client.chat.completions.create(
                model=OPENAI_MODEL,
                messages=messages,
                temperature=0.7
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            print(f"OpenAI API error: {e}")

    return None

def generate_history_summary(db: Session, lead_id: int) -> str:
    """Tạo tóm tắt ngắn gọn các gạch đầu dòng từ lịch sử trao đổi."""
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        return "Không tìm thấy thông tin khách hàng."

    history = db.query(ExchangeHistory).filter(ExchangeHistory.lead_id == lead_id).order_by(ExchangeHistory.timestamp.asc()).all()
    if not history:
        return "Chưa có lịch sử tương tác nào."

    # Định dạng lịch sử gửi cho LLM
    history_text = ""
    for idx, item in enumerate(history):
        timestamp_str = item.timestamp.strftime('%d/%m/%Y %H:%M')
        history_text += f"[{timestamp_str}] {item.sender} ({item.type}): {item.content}\n"

    system_inst = "Bạn là trợ lý AI Sales Copilot chuyên nghiệp. Hãy viết tóm tắt lịch sử trao đổi bằng tiếng Việt, súc tích, có gạch đầu dòng, tập trung vào nhu cầu khách hàng, các thắc mắc/vướng mắc và cam kết giữa hai bên."
    prompt = f"Thông tin khách hàng:\nTên: {lead.name}\nCông ty: {lead.company}\nGiai đoạn: {lead.stage}\n\nLịch sử trao đổi:\n{history_text}\n\nHãy tóm tắt nội dung chính của các cuộc trao đổi trên."

    llm_response = call_llm(db, prompt, system_inst)
    if llm_response:
        return llm_response

    # --- FALLBACK RULE-BASED GENERATOR ---
    summary_lines = []
    summary_lines.append(f"• **Thông tin khách hàng**: {lead.name} đến từ doanh nghiệp {lead.company or 'N/A'}.")
    
    # Thống kê tương tác
    emails = [h for h in history if h.type == "Email"]
    calls = [h for h in history if h.type == "Call"]
    chats = [h for h in history if h.type == "Chat"]
    
    summary_lines.append(f"• **Tần suất tương tác**: Đã thực hiện {len(emails)} Email, {len(calls)} cuộc gọi và {len(chats)} tin nhắn Chat.")
    
    # Bối cảnh theo giai đoạn Pipeline
    if lead.stage == "New":
        summary_lines.append("• **Nội dung chính**: Khách hàng mới đăng ký thông tin trải nghiệm giải pháp phần mềm CRM trên hệ thống.")
        summary_lines.append("• **Trạng thái**: Chờ nhân viên kinh doanh kết nối lần đầu để nắm bắt nhu cầu và quy mô sử dụng.")
    elif lead.stage == "Contacted":
        summary_lines.append("• **Nội dung chính**: Đã liên hệ thành công. Khách hàng đang tìm hiểu tính năng và đối chiếu với giải pháp hiện tại.")
        summary_lines.append("• **Trạng thái**: Khách hàng đồng ý nhận email thông tin chi tiết và đang trong giai đoạn cân nhắc ban đầu.")
    elif lead.stage == "Proposal":
        summary_lines.append("• **Nội dung chính**: Đã hoàn thiện gửi bản báo giá & đề xuất giải pháp CRM tối ưu cho doanh nghiệp.")
        summary_lines.append("• **Vướng mắc**: Đang chờ ban giám đốc và bộ phận tài chính phê duyệt hạn mức ngân sách đầu tư.")
    elif lead.stage == "Negotiation":
        summary_lines.append("• **Nội dung chính**: Đang thương thảo điều khoản hợp đồng chính thức, mức chiết khấu kỳ hạn 2 năm và cam kết SLA hỗ trợ 24/7.")
        summary_lines.append("• **Cam kết**: Đã sắp xếp lịch hẹn demo trực tuyến chuyên sâu cho lãnh đạo và bộ phận tài chính.")
    elif lead.stage == "Won":
        summary_lines.append("• **Kết quả**: Khách hàng đã chính thức ký kết hợp đồng và thanh toán gói dịch vụ CRM.")
        summary_lines.append("• **Bàn giao**: Chuyển giao sang bộ phận Customer Success để khởi tạo hệ thống và đào tạo nhân sự.")
    else:
        summary_lines.append("• **Trạng thái**: Khách hàng tạm thời chưa có nhu cầu triển khai tại thời điểm này.")
        summary_lines.append("• **Kế hoạch**: Lưu trữ hồ sơ, đưa vào luồng email chăm sóc tự động hàng tháng.")

    # Kiểm tra từ khóa quan trọng trong lịch sử
    all_content = " ".join([h.content.lower() for h in history])
    if "chiết khấu" in all_content or "giá" in all_content:
        summary_lines.append("• **Điểm lưu ý về giá**: Khách hàng đặc biệt quan tâm tới chính sách ưu đãi chiết khấu khi ký dài hạn.")
    if "sla" in all_content or "bảo mật" in all_content:
        summary_lines.append("• **Điểm lưu ý kỹ thuật**: Yêu cầu cam kết chuẩn SLA hỗ trợ dưới 2 giờ và bảo mật dữ liệu cấp cao.")
    if "demo" in all_content or "hẹn" in all_content:
        summary_lines.append("• **Kế hoạch gặp mặt**: Đã thống nhất thời gian tổ chức buổi demo giải pháp trực tiếp.")

    return "\n".join(summary_lines)

def generate_copilot_suggestions(db: Session, lead_id: int) -> dict:
    """
    Tạo Next Best Action và bản nháp tin nhắn tư vấn được cá nhân hóa
    Trả về dict: {"next_action": str, "draft_content": str}
    """
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        return {"next_action": "Không tìm thấy khách hàng.", "draft_content": ""}

    history = db.query(ExchangeHistory).filter(ExchangeHistory.lead_id == lead_id).order_by(ExchangeHistory.timestamp.asc()).all()
    history_text = ""
    for item in history:
        history_text += f"{item.sender} ({item.type}): {item.content}\n"

    system_inst = """Bạn là Giám đốc kinh doanh cấp cao kiêm Trợ lý AI Sales Copilot.
Hãy phân tích hồ sơ và lịch sử tương tác của khách hàng, sau đó đưa ra:
1. "next_action": Một hoặc hai câu chỉ dẫn ngắn gọn hành động tiếp theo tốt nhất (Next Best Action) mà nhân viên kinh doanh nên làm ngay.
2. "draft_content": Một bản nháp email hoặc tin nhắn tư vấn chuyên nghiệp, cá nhân hóa, sẵn sàng gửi cho khách hàng.

BẮT BUỘC trả về định dạng JSON thuần với 2 key: "next_action" và "draft_content"."""

    prompt = f"""Hồ sơ khách hàng:
- Tên: {lead.name}
- Email: {lead.email}
- Số điện thoại: {lead.phone}
- Công ty: {lead.company}
- Giai đoạn: {lead.stage}
- Điểm tiềm năng AI (Lead Score): {lead.lead_score:.2f}
- Đã duyệt ngân sách: {'Có' if lead.budget_approved else 'Chưa'}
- Là người ra quyết định: {'Có' if lead.is_decision_maker else 'Không'}

Lịch sử tương tác:
{history_text}

Hãy sinh JSON: {{"next_action": "...", "draft_content": "..."}}"""

    llm_response = call_llm(db, prompt, system_inst)
    if llm_response:
        try:
            # Loại bỏ markdown fence nếu có
            clean_res = llm_response.replace("```json", "").replace("```", "").strip()
            data = json.loads(clean_res)
            if "next_action" in data and "draft_content" in data:
                return data
        except Exception as e:
            print(f"Lỗi parse JSON từ LLM Copilot: {e}")

    # --- FALLBACK RULE-BASED NEXT BEST ACTION & DRAFT ---
    suggestions = {}
    if lead.stage == "New":
        suggestions["next_action"] = "Gọi điện chào mừng trong vòng 15 phút, xác nhận nhu cầu và hẹn demo trực tuyến 10 phút."
        suggestions["draft_content"] = f"""Kính chào anh/chị {lead.name},

Em là tư vấn viên giải pháp AI Sales Copilot. Em nhận thấy anh/chị vừa đăng ký tìm hiểu giải pháp CRM thông minh cho doanh nghiệp {lead.company or 'của mình'}.

Em xin phép liên hệ vào số {lead.phone} trong hôm nay để hỗ trợ cài đặt tài khoản mẫu và kích hoạt các tính năng dùng thử phù hợp nhất với mô hình của bên mình được không ạ?

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""

    elif lead.stage == "Contacted":
        suggestions["next_action"] = "Gửi tài liệu so sánh giải pháp CRM vs Excel/Zalo, kèm bảng tính ROI tiết kiệm thời gian cho sales."
        suggestions["draft_content"] = f"""Chào anh/chị {lead.name},

Cảm ơn anh/chị đã dành thời gian trao đổi ngắn với em hôm nay về những trăn trở trong việc quản lý dữ liệu khách hàng tại {lead.company or 'công ty'}.

Như đã hứa, em xin gửi kèm bản tài liệu phân tích chi tiết về khả năng đồng bộ đa kênh (Zalo, Facebook, Web) và cơ chế tự động chấm điểm khách hàng tiềm năng.

Anh/chị xem qua tài liệu đính kèm nhé, em rất sẵn lòng giải đáp thêm các câu hỏi của bên mình ạ.

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""

    elif lead.stage == "Proposal":
        suggestions["next_action"] = "Gọi điện follow-up bảng báo giá đã gửi, đề xuất hỗ trợ thuyết trình trước ban giám đốc."
        suggestions["draft_content"] = f"""Chào anh {lead.name},

Em gửi mail này để hỏi xem anh đã nhận được bảng đề xuất chi tiết giải pháp CRM cho {lead.company} chưa ạ?

Nếu anh và ban giám đốc có câu hỏi nào cần làm rõ về điều khoản triển khai hoặc chính sách thanh toán, em rất sẵn lòng hỗ trợ. Em có thể gọi điện trao đổi ngắn 5 phút với anh vào sáng mai lúc 9h được không ạ?

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""

    elif lead.stage == "Negotiation":
        suggestions["next_action"] = "Chốt phụ lục cam kết SLA phản hồi dưới 2 giờ và áp dụng chính sách chiết khấu 15% cho hợp đồng kỳ hạn 2 năm."
        suggestions["draft_content"] = f"""Chào anh {lead.name},

Theo như trao đổi của hai bên về điều khoản bảo mật và cam kết kỹ thuật, em đã cập nhật lại dự thảo hợp đồng:
1. Bổ sung cam kết SLA hỗ trợ kỹ thuật 24/7 với thời gian phản hồi sự cố dưới 2 giờ.
2. Áp dụng mức chiết khấu 15% theo chính sách hợp đồng 2 năm dành riêng cho {lead.company}.

Em xin phép gửi bản dự thảo cập nhật đính kèm. Anh xem qua giúp em nhé, nếu mọi điều khoản đã phù hợp, bên em sẽ chuẩn bị hồ sơ ký kết điện tử ngay trong hôm nay ạ!

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""

    elif lead.stage == "Won":
        suggestions["next_action"] = "Bàn giao hồ sơ cho bộ phận Customer Success và kích hoạt quy trình đào tạo người dùng (Onboarding)."
        suggestions["draft_content"] = f"""Chào anh {lead.name},

Thay mặt công ty, em xin cảm ơn {lead.company} đã tin tưởng lựa chọn sản phẩm AI Sales Copilot.

Hợp đồng của bên mình đã được kích hoạt thành công. Bộ phận Customer Success sẽ liên hệ với anh trong ngày hôm nay để lên lịch cho buổi đào tạo hướng dẫn đội ngũ sales của anh sử dụng hệ thống.

Trong quá trình sử dụng, nếu cần bất kỳ hỗ trợ nào, anh có thể liên hệ trực tiếp với em hoặc tổng đài hỗ trợ 24/7 nhé.

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""
    else:
        suggestions["next_action"] = "Lưu trữ thông tin lead, định kỳ gửi email bản tin công nghệ hàng tháng để giữ kết nối."
        suggestions["draft_content"] = f"""Chào anh/chị {lead.name},

Cảm ơn anh/chị đã dành thời gian trao đổi với chúng tôi thời gian qua. Rất tiếc hiện tại giải pháp chưa phù hợp với định hướng của {lead.company}.

Em xin phép gửi bản tin công nghệ hàng tháng để bên mình cập nhật các giải pháp tối ưu số hóa doanh nghiệp mới nhất. Chúc anh/chị và công ty luôn kinh doanh thuận lợi.

Trân trọng,
Đội ngũ Tư vấn AI Sales Copilot"""

    return suggestions

def generate_ai_chat_response(db: Session, lead: Lead, customer_message: str) -> str:
    """Tạo câu trả lời tự động thông minh từ AI Sales Copilot phản hồi tin nhắn của khách hàng."""
    system_inst = """Bạn là Trợ lý AI Sales Copilot cao cấp thuộc hệ thống CRM doanh nghiệp. 
    Nhiệm vụ của bạn là phản hồi tin nhắn của khách hàng một cách lịch sự, chuyên nghiệp, tự tin và giàu tính thuyết phục bằng tiếng Việt.
    Quy tắc xưng hô: Gọi tên khách hàng (ví dụ: anh/chị [Tên Khách Hàng]), xưng "em" hoặc "AI Sales Copilot".
    Nếu khách hàng đồng ý chốt đơn / đồng ý triển khai (ví dụ: "làm đi", "đồng ý", "ok", "chốt hợp đồng"): Hãy hào hứng xác nhận, thông báo đã chuyển sang giai đoạn chuẩn bị hồ sơ hợp đồng và thủ tục triển khai cho họ ngay lập tức.
    Giữ câu trả lời ngắn gọn (2-3 câu), trang trọng và mang phong cách tư vấn giải pháp doanh nghiệp cao cấp."""

    prompt = f"Thông tin khách hàng:\n- Họ tên: {lead.name}\n- Doanh nghiệp: {lead.company or 'Tự do'}\n- Trạng thái hiện tại: {lead.stage}\n\nTin nhắn khách hàng vừa gửi:\n\"{customer_message}\"\n\nHãy viết câu trả lời chuẩn mực chuyên nghiệp nhất cho khách hàng."

    llm_response = call_llm(db, prompt, system_inst)
    if llm_response:
        return llm_response

    # Fallback Smart Rules chuẩn xác, chuyên nghiệp
    msg_lower = customer_message.lower().strip()
    
    # 1. Khách hàng đồng ý / Chốt đơn / Yêu cầu triển khai ("làm đi", "đồng ý", "ok", "chốt", "tiến hành", "ký", "mua")
    deal_keywords = ["làm đi", "làm luôn", "đồng ý", "ok", "chốt", "tiến hành", "triển khai", "ký hợp đồng", "nhất trí", "mua", "dùng thử"]
    if any(kw in msg_lower for kw in deal_keywords):
        return f"Dạ tuyệt vời quá anh/chị {lead.name}! Em xin xác nhận đã ghi nhận yêu cầu triển khai của {lead.company or 'anh/chị'}. Hệ thống đang hoàn thiện dự thảo hợp đồng cùng chính sách ưu đãi tốt nhất để gửi anh/chị phê duyệt trong ít phút tới ạ!"

    # 2. Khách hỏi báo giá / ưu đãi / chiết khấu
    price_keywords = ["báo giá", "ưu đãi", "chiết khấu", "giá", "chi phí", "bao nhiêu", "bảng giá"]
    if any(kw in msg_lower for kw in price_keywords):
        return f"Dạ chào anh/chị {lead.name}, hiện tại giải pháp CRM bên em đang có chính sách ưu đãi chiết khấu 15% cho gói Doanh nghiệp 2 năm dành riêng cho {lead.company or 'bên mình'}. Em vừa gửi bản báo giá chi tiết qua email của anh/chị rồi ạ!"

    # 3. Khách hỏi đặt lịch demo / hẹn gặp
    demo_keywords = ["demo", "hẹn", "gặp", "lịch", "họp", "tư vấn trực tiếp"]
    if any(kw in msg_lower for kw in demo_keywords):
        return f"Dạ rất hân hạnh được hỗ trợ anh/chị {lead.name}! Em đã ghi nhận lịch hẹn trải nghiệm hệ thống trực tiếp và sắp xếp chuyên viên giải pháp liên hệ qua số điện thoại của anh/chị trước 15 phút để chuẩn bị ạ."

    # 4. Khách hỏi về kỹ thuật / SLA / tính năng
    tech_keywords = ["hỗ trợ", "sự cố", "tính năng", "sla", "phản hồi", "bảo mật", "kỹ thuật"]
    if any(kw in msg_lower for kw in tech_keywords):
        return f"Dạ hệ thống AI Sales Copilot cam kết tiêu chuẩn hỗ trợ kỹ thuật 24/7 với thời gian phản hồi sự cố dưới 2 giờ (SLA). Mọi tính năng tự động hóa và đồng bộ dữ liệu đều được bảo mật tối đa cho {lead.company or 'doanh nghiệp của mình'} ạ!"

    # 5. Phản hồi chung lịch sự & chuyên nghiệp
    return f"Dạ em xin cảm ơn phản hồi của anh/chị {lead.name}! AI Sales Copilot đã ghi nhận thông tin từ {lead.company or 'anh/chị'} và chuyên viên tư vấn sẽ lập tức kết nối để hỗ trợ chu đáo nhất ạ."
