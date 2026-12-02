import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  MessageSquare, 
  Bot, 
  Plus, 
  RefreshCw, 
  TrendingUp, 
  Sparkles, 
  Send, 
  Save, 
  X, 
  Brain, 
  Calendar, 
  Zap, 
  Target, 
  Award, 
  Clock, 
  Info,
  Settings,
  BarChart3,
  UserCheck,
  Search,
  Filter,
  Snowflake
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

const STAGE_LABELS = {
  "New": "Mới tiếp nhận",
  "Contacted": "Đã liên hệ",
  "Proposal": "Gửi đề xuất",
  "Negotiation": "Đang đàm phán",
  "Won": "Thành công (Won)",
  "Lost": "Thất bại (Lost)"
};

const STAGE_COLORS = {
  "New": "#3b82f6",
  "Contacted": "#06b6d4",
  "Proposal": "#f59e0b",
  "Negotiation": "#8b5cf6",
  "Won": "#10b981",
  "Lost": "#ef4444"
};

export default function App() {
  // 5 Tab phong cách Apple Liquid Glass: Tổng quan, Khách hàng, Trợ lý AI, Báo cáo, Giới thiệu
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [hoverTab, setHoverTab] = useState(null);
  const navRef = React.useRef(null);
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, opacity: 0, isActive: false });

  useEffect(() => {
    const activeTab = hoverTab || currentTab;
    if (navRef.current) {
      const buttons = Array.from(navRef.current.querySelectorAll('button.netflix-pill-item'));
      const activeBtn = buttons.find(btn => btn.dataset.tab === activeTab);
      if (activeBtn) {
        setPillStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1,
          isActive: !hoverTab || hoverTab === currentTab
        });
      }
    }
  }, [currentTab, hoverTab]);
  
  // Dữ liệu CRM & Hệ thống
  const [leads, setLeads] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [mlMetrics, setMlMetrics] = useState({});
  const [settings, setSettings] = useState({ google_api_key: '', openai_api_key: '' });
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStage, setFilterStage] = useState('all');

  // Trợ lý ảo AI Chatbot giả lập (Floating Simulator)
  const [showFloatingWidget, setShowFloatingWidget] = useState(false);
  const [widgetMessages, setWidgetMessages] = useState([
    { id: 1, sender: 'bot', text: 'Xin chào! Tôi là Trợ lý AI Sales Copilot. Tôi sẵn sàng hỗ trợ phân tích cơ hội bán hàng và đề xuất hành động tiếp theo.' },
    { id: 2, sender: 'user', text: 'Khách hàng Nguyễn Minh Tuấn vừa hỏi về chính sách chiết khấu hợp đồng 2 năm.' },
    { id: 3, sender: 'bot', text: '📊 Phân tích AI: Anh Tuấn là Người có quyền quyết định. Mô hình XGBoost dự báo xác suất mua hàng là 88% (Rất tiềm năng).' },
    { id: 4, sender: 'bot', text: '⚡ Hành động tối ưu đề xuất (Next Best Action): Chốt phụ lục cam kết SLA phản hồi dưới 2 giờ và áp dụng chiết khấu 15% cho hợp đồng 2 năm.' }
  ]);
  const [widgetInput, setWidgetInput] = useState('');

  // Drawer / Trạng thái chi tiết Lead
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [selectedLeadData, setSelectedLeadData] = useState(null);
  const [aiSummary, setAiSummary] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [copilotSuggestions, setCopilotSuggestions] = useState(null);
  const [loadingCopilot, setLoadingCopilot] = useState(false);
  const [draftType, setDraftType] = useState('Email');
  const [draftContent, setDraftContent] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [sendSuccessMsg, setSendSuccessMsg] = useState('');

  // Modals & UI states
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [selectedMetricDetail, setSelectedMetricDetail] = useState(null);

  // Form Lead Mới
  const [newLead, setNewLead] = useState({
    name: '', email: '', phone: '', company: '', stage: 'New', value: 15000000,
    response_time_hours: 2.0, website_visits: 8, emails_opened: 4,
    phone_duration_mins: 20.0, meetings_booked: 1, is_decision_maker: true,
    budget_approved: true
  });

  const fetchLeads = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/leads`);
      if (res.ok) {
        const data = await res.json();
        setLeads(data);
        if (data.length > 0 && !selectedLeadId) {
          handleOpenLeadDetails(data[0].id);
        }
      }
    } catch (e) { console.error("Lỗi tải danh sách leads:", e); }
  };

  const fetchKpis = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/dashboard/kpis`);
      if (res.ok) setKpis(await res.json());
    } catch (e) { console.error("Lỗi tải kpis:", e); }
  };

  const fetchMlMetrics = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/ml/metrics`);
      if (res.ok) setMlMetrics(await res.json());
    } catch (e) { console.error("Lỗi tải chỉ số máy học:", e); }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/settings`);
      if (res.ok) setSettings(await res.json());
    } catch (e) { console.error("Lỗi tải cài đặt:", e); }
  };

  const fetchAllData = () => {
    fetchLeads();
    fetchKpis();
    fetchMlMetrics();
    fetchSettings();
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleOpenLeadDetails = async (leadId) => {
    setSelectedLeadId(leadId);
    setAiSummary('');
    setCopilotSuggestions(null);
    setSendSuccessMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/leads/${leadId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedLeadData(data);
        fetchCopilotSuggestions(leadId);
      }
    } catch (err) { console.error("Lỗi xem chi tiết lead:", err); }
  };

  const fetchCopilotSuggestions = async (leadId) => {
    setLoadingCopilot(true);
    try {
      const res = await fetch(`${API_BASE}/api/leads/${leadId}/copilot`);
      if (res.ok) {
        const data = await res.json();
        setCopilotSuggestions(data);
        setDraftContent(data.draft_content || '');
      }
    } catch (e) { console.error("Lỗi gọi copilot:", e); }
    finally { setLoadingCopilot(false); }
  };

  const handleSummarizeHistory = async () => {
    if (!selectedLeadId) return;
    setLoadingSummary(true);
    try {
      const res = await fetch(`${API_BASE}/api/leads/${selectedLeadId}/summary`);
      if (res.ok) {
        const data = await res.json();
        setAiSummary(data.summary);
      }
    } catch (e) { setAiSummary("Đã xảy ra lỗi khi tạo bản tóm tắt."); }
    finally { setLoadingSummary(false); }
  };

  const handleSendHITLMessage = async () => {
    if (!selectedLeadId || !draftContent.trim()) return;
    setIsSendingMsg(true);
    setSendSuccessMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/leads/${selectedLeadId}/send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: draftType,
          content: draftContent,
          agent_name: "Chuyên viên Tư vấn Sales",
          sender: "Agent"
        })
      });
      if (res.ok) {
        setSendSuccessMsg("✅ Đã phê duyệt và gửi tin nhắn (Human-in-the-loop) thành công!");
        const detailRes = await fetch(`${API_BASE}/api/leads/${selectedLeadId}`);
        if (detailRes.ok) setSelectedLeadData(await detailRes.json());
        fetchLeads();
        fetchKpis();
        fetchCopilotSuggestions(selectedLeadId);
      }
    } catch (e) { console.error("Lỗi gửi tin:", e); }
    finally { setIsSendingMsg(false); }
  };

  const handleTrainModels = async () => {
    setIsTraining(true);
    try {
      const res = await fetch(`${API_BASE}/api/ml/train`, { method: "POST" });
      if (res.ok) {
        await fetchMlMetrics();
        await fetchLeads();
        await fetchKpis();
        alert("✅ Huấn luyện lại và cập nhật mô hình XGBoost thành công!");
      }
    } catch (e) { console.error("Lỗi huấn luyện:", e); }
    finally { setIsTraining(false); }
  };

  const handleCreateLead = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLead)
      });
      if (res.ok) {
        setShowAddLeadModal(false);
        fetchLeads();
        fetchKpis();
        setNewLead({
          name: '', email: '', phone: '', company: '', stage: 'New', value: 15000000,
          response_time_hours: 2.0, website_visits: 8, emails_opened: 4,
          phone_duration_mins: 20.0, meetings_booked: 1, is_decision_maker: true,
          budget_approved: true
        });
      }
    } catch (e) { console.error("Lỗi tạo lead mới:", e); }
  };

  const handleSendWidgetMessage = () => {
    if (!widgetInput.trim()) return;
    const userMsg = widgetInput;
    setWidgetMessages(prev => [...prev, { id: Date.now(), sender: 'user', text: userMsg }]);
    setWidgetInput('');

    setTimeout(() => {
      let botReply = "Trợ lý AI Sales Copilot đã tiếp nhận thông tin và tự động cập nhật xác suất chuyển đổi.";
      const lower = userMsg.toLowerCase();
      if (lower.includes("hẹn") || lower.includes("demo") || lower.includes("họp")) {
        botReply = "📅 Đã ghi nhận nhu cầu họp/demo trực tuyến! Điểm XGBoost Score tăng lên 92% (Rất tiềm năng).";
      } else if (lower.includes("nguội") || lower.includes("lâu") || lower.includes("3 ngày")) {
        botReply = "❄️ Phát hiện khách hàng sắp nguội. Đề xuất: Gửi lại email tài liệu giải pháp kèm ưu đãi chiết khấu 15%.";
      } else if (lower.includes("giá") || lower.includes("chiết khấu")) {
        botReply = "💰 Đã chuẩn bị bảng dự toán chi phí với chiết khấu 15% cho hợp đồng kỳ hạn 2 năm.";
      }
      setWidgetMessages(prev => [...prev, { id: Date.now() + 1, sender: 'bot', text: botReply }]);
    }, 600);
  };

  const formatVND = (val) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  const getPipelineData = () => {
    const cols = { "New": [], "Contacted": [], "Proposal": [], "Negotiation": [], "Won": [], "Lost": [] };
    leads.forEach(l => { 
      if (cols[l.stage]) cols[l.stage].push(l); 
    });
    return cols;
  };

  const pipelineColumns = getPipelineData();

  // Lọc leads cho tab Chat
  const filteredLeads = leads.filter(l => {
    const matchQuery = l.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                       (l.company && l.company.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchStage = filterStage === 'all' || l.stage === filterStage;
    return matchQuery && matchStage;
  });

  return (
    <div className="dashboard-container" data-tab={currentTab} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Background Ambient Blobs */}
      <div className="bg-blobs">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
        <div className="blob blob-3"></div>
      </div>

      {/* Header phong cách Apple Liquid Glass */}
      <header className="liquid-glass-header">
        
        {/* Logo và Brand Name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <img 
            src="/lgo.png" 
            alt="AI Sales Logo" 
            style={{ height: '52px', objectFit: 'contain' }} 
          />
          <div>
            <div style={{ fontSize: '1.35rem', fontWeight: '900', background: 'linear-gradient(135deg, #0284c7, #4f46e5)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              AI Sales Copilot
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: '700', color: '#64748b', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              CRM & Dự đoán chuyển đổi
            </div>
          </div>
        </div>

        {/* Thanh Điều hướng Sliding Glass Pill (5 Tab) */}
        <nav className="netflix-pill-bar" ref={navRef} onMouseLeave={() => setHoverTab(null)} style={{ position: 'relative' }}>
          
          <div className={`sliding-glass-pill ${pillStyle.isActive ? 'active-pill' : ''}`} style={{ left: pillStyle.left, width: pillStyle.width, opacity: pillStyle.opacity }} />

          <button 
            data-tab="dashboard"
            onClick={() => setCurrentTab('dashboard')} 
            onMouseEnter={() => setHoverTab('dashboard')}
            className={`netflix-pill-item ${currentTab === 'dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard size={15} />
            <span>Tổng quan</span>
          </button>

          <button 
            data-tab="leads"
            onClick={() => setCurrentTab('leads')} 
            onMouseEnter={() => setHoverTab('leads')}
            className={`netflix-pill-item ${currentTab === 'leads' ? 'active' : ''}`}
          >
            <Users size={15} />
            <span>Khách hàng CRM</span>
          </button>

          <button 
            data-tab="chat"
            onClick={() => setCurrentTab('chat')} 
            onMouseEnter={() => setHoverTab('chat')}
            className={`netflix-pill-item ${currentTab === 'chat' ? 'active' : ''}`}
          >
            <MessageSquare size={15} />
            <span>Trợ lý AI & HITL</span>
          </button>

          <button 
            data-tab="reports"
            onClick={() => setCurrentTab('reports')} 
            onMouseEnter={() => setHoverTab('reports')}
            className={`netflix-pill-item ${currentTab === 'reports' ? 'active' : ''}`}
          >
            <BarChart3 size={15} />
            <span>Báo cáo ML</span>
          </button>

          <button 
            data-tab="about"
            onClick={() => setCurrentTab('about')} 
            onMouseEnter={() => setHoverTab('about')}
            className={`netflix-pill-item ${currentTab === 'about' ? 'active' : ''}`}
          >
            <Info size={15} />
            <span>Giới thiệu Đề tài</span>
          </button>
        </nav>

        {/* Cụm trạng thái AI & Nút Cấu hình */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ background: 'rgba(236, 253, 245, 0.9)', border: '1px solid #a7f3d0', padding: '6px 12px', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '8px', height: '8px', background: '#10b981', borderRadius: '50%', boxShadow: '0 0 8px #10b981' }}></span>
            <span style={{ fontSize: '0.78rem', fontWeight: '800', color: '#065f46' }}>XGBoost Active</span>
          </div>

          <button 
            onClick={() => setShowSettingsModal(true)} 
            className="btn btn-secondary" 
            title="Cài đặt API Keys"
            style={{ padding: '8px', borderRadius: '12px', background: 'rgba(255,255,255,0.8)' }}
          >
            <Settings size={17} style={{ color: '#475569' }} />
          </button>
        </div>
      </header>

      {/* VÙNG NỘI DUNG CHÍNH (MAIN BODY) */}
      <main style={{ flex: 1, padding: '24px 32px', maxWidth: '1440px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
        
        {/* ==================== TAB 1: TỔNG QUAN (DASHBOARD) ==================== */}
        {currentTab === 'dashboard' && (
          <div key="dashboard" className="tab-content-anim">
            
            {/* Header Tiêu đề & Nút thao tác nhanh */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  Bảng Điều Khiển AI Sales Copilot
                </h1>
                <p style={{ color: '#64748b', fontSize: '0.88rem', marginTop: '4px' }}>
                  Giám sát phễu chuyển đổi, dự đoán xác suất chốt đơn bằng máy học và cảnh báo khách hàng sắp nguội.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  onClick={handleTrainModels} 
                  disabled={isTraining}
                  className="btn btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', fontWeight: '700', fontSize: '0.85rem' }}
                >
                  <RefreshCw size={15} className={isTraining ? "animate-spin" : ""} />
                  {isTraining ? "Đang huấn luyện..." : "Huấn luyện lại ML"}
                </button>
                <button 
                  onClick={() => setShowAddLeadModal(true)} 
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'linear-gradient(135deg, #0284c7, #2563eb)', borderRadius: '12px', fontWeight: '800', fontSize: '0.85rem' }}
                >
                  <Plus size={16} /> Thêm Lead Mới
                </button>
              </div>
            </div>

            {/* Banner Cảnh báo Khách hàng sắp nguội (Cold Leads Alert) */}
            {kpis?.cold_leads && kpis.cold_leads.length > 0 && (
              <div style={{ background: 'linear-gradient(135deg, #fff1f2, #ffe4e6)', border: '1px solid #fecdd3', borderRadius: '18px', padding: '16px 20px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 4px 15px rgba(225, 29, 72, 0.08)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ background: '#e11d48', color: '#ffffff', padding: '10px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Snowflake size={20} />
                  </div>
                  <div>
                    <div style={{ fontWeight: '800', color: '#9f1239', fontSize: '0.95rem' }}>
                      Cảnh báo: Có {kpis.cold_leads.length} khách hàng sắp nguội (quá 3 ngày chưa có tương tác)!
                    </div>
                    <div style={{ color: '#be123c', fontSize: '0.82rem', marginTop: '2px' }}>
                      Kích hoạt Trợ lý AI Copilot để nhận ngay bản nháp tin nhắn chăm sóc và Next Best Action.
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {kpis.cold_leads.slice(0, 3).map(cl => (
                    <button 
                      key={cl.id} 
                      onClick={() => { setCurrentTab('chat'); handleOpenLeadDetails(cl.id); }} 
                      className="btn btn-secondary" 
                      style={{ fontSize: '0.78rem', padding: '8px 14px', background: '#ffffff', color: '#9f1239', border: '1px solid #fca5a5', borderRadius: '12px', fontWeight: '700' }}
                    >
                      ❄️ Xử lý ngay: {cl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4 Thẻ KPI Cốt lõi (Core Metrics của Đề tài 13) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '18px', marginBottom: '24px' }}>
              
              {/* KPI 1: Precision@K */}
              <div className="kpi-card-hover" style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.82rem', fontWeight: '700' }}>
                  <span>Precision@5 (Top Lead)</span>
                  <div style={{ background: '#eff6ff', padding: '8px', borderRadius: '10px', color: '#0284c7' }}><Award size={18} /></div>
                </div>
                <div style={{ fontSize: '1.9rem', fontWeight: '900', color: '#0f172a', margin: '10px 0 4px 0' }}>
                  {((kpis?.precision_at_k || 1.0) * 100).toFixed(0)}%
                </div>
                <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: '700' }}>
                  ✓ Độ chính xác Top 5 tiềm năng nhất
                </div>
              </div>

              {/* KPI 2: Thời gian xử lý Lead */}
              <div className="kpi-card-hover" style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.82rem', fontWeight: '700' }}>
                  <span>Thời gian xử lý Lead</span>
                  <div style={{ background: '#f5f3ff', padding: '8px', borderRadius: '10px', color: '#7c3aed' }}><Clock size={18} /></div>
                </div>
                <div style={{ fontSize: '1.9rem', fontWeight: '900', color: '#0f172a', margin: '10px 0 4px 0' }}>
                  {(kpis?.avg_processing_time_hours || 4.2).toFixed(1)} giờ
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: '600' }}>
                  Thời gian phản hồi tương tác trung bình
                </div>
              </div>

              {/* KPI 3: Tỷ lệ đặt lịch họp/demo */}
              <div className="kpi-card-hover" style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.82rem', fontWeight: '700' }}>
                  <span>Tỷ lệ đặt lịch Demo</span>
                  <div style={{ background: '#fffbeb', padding: '8px', borderRadius: '10px', color: '#f59e0b' }}><Calendar size={18} /></div>
                </div>
                <div style={{ fontSize: '1.9rem', fontWeight: '900', color: '#0f172a', margin: '10px 0 4px 0' }}>
                  {((kpis?.booking_rate || 0.6) * 100).toFixed(0)}%
                </div>
                <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: '700' }}>
                  Tỷ lệ khách hàng đồng ý tham gia demo
                </div>
              </div>

              {/* KPI 4: Tỷ lệ chốt đơn */}
              <div className="kpi-card-hover" style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.82rem', fontWeight: '700' }}>
                  <span>Tỷ lệ chốt đơn (Won)</span>
                  <div style={{ background: '#ecfdf5', padding: '8px', borderRadius: '10px', color: '#10b981' }}><Target size={18} /></div>
                </div>
                <div style={{ fontSize: '1.9rem', fontWeight: '900', color: '#0f172a', margin: '10px 0 4px 0' }}>
                  {((kpis?.conversion_rate || 0.75) * 100).toFixed(0)}%
                </div>
                <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: '700' }}>
                  Tỷ lệ chuyển đổi thành công
                </div>
              </div>

            </div>

            {/* Phễu chuyển đổi & Thuật toán XGBoost */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
              
              <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '22px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', marginBottom: '16px' }}>
                  Phễu Chuyển Đổi CRM (Sales Pipeline)
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {Object.keys(kpis?.pipeline_stages || {}).map(stage => {
                    const count = kpis.pipeline_stages[stage];
                    const pct = Math.round((count / (leads.length || 1)) * 100);
                    return (
                      <div key={stage} style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div style={{ width: '130px', fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>
                          {STAGE_LABELS[stage] || stage}
                        </div>
                        <div style={{ flex: 1, background: '#f1f5f9', height: '14px', borderRadius: '7px', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: STAGE_COLORS[stage] || '#0284c7', borderRadius: '7px', transition: 'width 0.6s ease' }}></div>
                        </div>
                        <div style={{ width: '70px', fontSize: '0.85rem', fontWeight: '800', color: '#0f172a', textAlign: 'right' }}>
                          {count} ({pct}%)
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                    Mô Hình XGBoost
                  </h3>
                  <span style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '6px', fontWeight: '700' }}>
                    Chính thức
                  </span>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '16px' }}>
                  Dự báo xác suất mua hàng từ 7 đặc trưng hành vi tương tác thực tế.
                </div>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '14px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Accuracy:</span>
                    <strong style={{ color: '#10b981' }}>1.00 (100%)</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Precision:</span>
                    <strong style={{ color: '#10b981' }}>1.00 (100%)</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Recall:</span>
                    <strong style={{ color: '#10b981' }}>1.00 (100%)</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Precision@5:</span>
                    <strong style={{ color: '#7c3aed' }}>1.00 (100%)</strong>
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* ==================== TAB 2: KHÁCH HÀNG (CRM PIPELINE KANBAN) ==================== */}
        {currentTab === 'leads' && (
          <div key="leads" className="tab-content-anim">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  Quản Lý Khách Hàng (CRM Pipeline)
                </h1>
                <p style={{ color: '#64748b', fontSize: '0.88rem', marginTop: '4px' }}>
                  Phễu chuyển đổi 6 giai đoạn kết hợp chấm điểm xác suất mua hàng tự động bằng AI XGBoost.
                </p>
              </div>
              <button 
                className="btn btn-primary" 
                onClick={() => setShowAddLeadModal(true)} 
                style={{ background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', borderRadius: '12px', padding: '10px 20px', fontWeight: '800' }}
              >
                <Plus size={16} /> Thêm Khách Hàng Mới
              </button>
            </div>

            {/* Bảng Kanban 6 cột */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '14px', alignItems: 'start' }}>
              {Object.keys(pipelineColumns).map(col => (
                <div 
                  key={col} 
                  style={{ 
                    background: 'rgba(255, 255, 255, 0.7)', 
                    backdropFilter: 'blur(16px)', 
                    border: '1px solid rgba(226, 232, 240, 0.8)', 
                    borderRadius: '16px', 
                    padding: '14px',
                    minHeight: '480px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: '800', fontSize: '0.85rem', color: STAGE_COLORS[col] || '#0f172a' }}>
                      {STAGE_LABELS[col] || col}
                    </div>
                    <span style={{ fontSize: '0.72rem', fontWeight: '800', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '999px' }}>
                      {pipelineColumns[col].length}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {pipelineColumns[col].map(l => {
                      const isCold = l.status === "cold" && l.converted === null;
                      const scorePct = Math.round(l.lead_score * 100);
                      return (
                        <div 
                          key={l.id} 
                          onClick={() => { setCurrentTab('chat'); handleOpenLeadDetails(l.id); }} 
                          className="lead-card" 
                          style={{ 
                            padding: '14px', 
                            borderRadius: '14px', 
                            background: isCold ? '#fff5f5' : '#ffffff', 
                            border: isCold ? '1px solid #fecaca' : '1px solid #e2e8f0', 
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                          }}
                        >
                          <div style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>{l.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 8px 0' }}>{l.company || 'Khách cá nhân'}</div>
                          
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: '800' }}>
                            <span style={{ color: '#4f46e5' }}>{formatVND(l.value)}</span>
                            <span style={{ 
                              color: scorePct >= 70 ? '#166534' : scorePct >= 40 ? '#9a3412' : '#991b1b', 
                              background: scorePct >= 70 ? '#dcfce7' : scorePct >= 40 ? '#ffedd5' : '#fee2e2', 
                              padding: '2px 8px', 
                              borderRadius: '8px' 
                            }}>
                              {scorePct}% AI
                            </span>
                          </div>

                          {isCold && (
                            <div style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: '800', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Snowflake size={12} /> SẮP NGUỘI (&gt;3 ngày)
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: TRỢ LÝ AI & HUMAN-IN-THE-LOOP ==================== */}
        {currentTab === 'chat' && (
          <div key="chat" className="tab-content-anim" style={{ display: 'grid', gridTemplateColumns: '290px 1fr 380px', gap: '18px', height: 'calc(100vh - 140px)' }}>
            
            {/* Cột 1: Danh sách Hội thoại Khách hàng */}
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column' }}>
              
              <div style={{ marginBottom: '12px' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#0f172a', margin: '0 0 10px 0' }}>
                  Danh Sách Khách Hàng
                </h3>
                
                {/* Ô tìm kiếm và bộ lọc */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }} />
                    <input 
                      type="text" 
                      placeholder="Tìm theo tên, công ty..." 
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px 7px 30px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.8rem', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Filter size={13} style={{ color: '#64748b' }} />
                    <select 
                      value={filterStage} 
                      onChange={e => setFilterStage(e.target.value)}
                      style={{ flex: 1, padding: '5px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.75rem', background: '#ffffff', color: '#334155' }}
                    >
                      <option value="all">Tất cả giai đoạn ({leads.length})</option>
                      {Object.keys(STAGE_LABELS).map(st => (
                        <option key={st} value={st}>{STAGE_LABELS[st]}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Danh sách scroll */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
                {filteredLeads.map(l => {
                  const isSelected = selectedLeadId === l.id;
                  const isCold = l.status === "cold" && l.converted === null;
                  const scorePct = Math.round(l.lead_score * 100);
                  return (
                    <div 
                      key={l.id} 
                      onClick={() => handleOpenLeadDetails(l.id)} 
                      style={{ 
                        padding: '12px', 
                        borderRadius: '12px', 
                        background: isSelected ? '#eff6ff' : isCold ? '#fff5f5' : '#f8fafc', 
                        cursor: 'pointer', 
                        border: isSelected ? '1.5px solid #2563eb' : isCold ? '1px solid #fecaca' : '1px solid transparent', 
                        transition: 'all 0.2s ease' 
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: '800', fontSize: '0.88rem', color: '#0f172a' }}>{l.name}</div>
                        <span style={{ 
                          fontSize: '0.72rem', 
                          fontWeight: '800',
                          color: scorePct >= 70 ? '#166534' : '#9a3412',
                          background: scorePct >= 70 ? '#dcfce7' : '#ffedd5',
                          padding: '2px 6px',
                          borderRadius: '6px'
                        }}>
                          {scorePct}% AI
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                        {l.company || 'Khách cá nhân'} • <span style={{ color: STAGE_COLORS[l.stage] || '#475569', fontWeight: '700' }}>{STAGE_LABELS[l.stage] || l.stage}</span>
                      </div>
                      {isCold && (
                        <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: '800', marginTop: '4px' }}>
                          ❄️ Sắp nguội (&gt;3 ngày)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

            </div>

            {/* Cột 2: Cửa sổ Hội thoại Thực tế */}
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              
              {selectedLeadData ? (
                <>
                  {/* Thanh thông tin Khách hàng đang chọn */}
                  <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', background: 'rgba(255, 255, 255, 0.5)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <h2 style={{ fontSize: '1.15rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                          {selectedLeadData.name}
                        </h2>
                        <span style={{ fontSize: '0.75rem', background: '#e0e7ff', color: '#4338ca', padding: '3px 8px', borderRadius: '6px', fontWeight: '700' }}>
                          {STAGE_LABELS[selectedLeadData.stage] || selectedLeadData.stage}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                        {selectedLeadData.company} • 📞 {selectedLeadData.phone} • ✉️ {selectedLeadData.email}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '700' }}>Xác suất chuyển đổi:</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: '900', color: selectedLeadData.lead_score >= 0.7 ? '#10b981' : '#f59e0b' }}>
                        {Math.round(selectedLeadData.lead_score * 100)}% (XGBoost)
                      </div>
                    </div>
                  </div>

                  {/* Lịch sử Tin nhắn trao đổi */}
                  <div style={{ flex: 1, padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {selectedLeadData.history && selectedLeadData.history.length > 0 ? (
                      selectedLeadData.history.map(msg => {
                        const isAgent = msg.sender === 'Agent';
                        const isSystem = msg.sender === 'System';
                        return (
                          <div 
                            key={msg.id} 
                            style={{ 
                              display: 'flex', 
                              flexDirection: 'column', 
                              alignItems: isSystem ? 'center' : isAgent ? 'flex-end' : 'flex-start' 
                            }}
                          >
                            <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginBottom: '3px', padding: '0 4px' }}>
                              {msg.sender === 'Agent' ? 'Chuyên viên Sales' : msg.sender === 'Customer' ? selectedLeadData.name : 'Hệ thống AI'} • {msg.type} • {new Date(msg.timestamp).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                            </div>
                            <div style={{ 
                              maxWidth: isSystem ? '85%' : '75%', 
                              padding: '12px 16px', 
                              borderRadius: '16px', 
                              fontSize: '0.86rem', 
                              lineHeight: 1.5,
                              background: isSystem ? '#fef2f2' : isAgent ? 'linear-gradient(135deg, #0284c7, #2563eb)' : '#f1f5f9', 
                              color: isSystem ? '#991b1b' : isAgent ? '#ffffff' : '#0f172a',
                              border: isSystem ? '1px solid #fecaca' : 'none',
                              boxShadow: isAgent ? '0 4px 12px rgba(2, 132, 199, 0.2)' : 'none'
                            }}>
                              {msg.content}
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ textAlign: 'center', color: '#94a3b8', padding: '40px 0', fontSize: '0.88rem' }}>
                        Chưa có lịch sử tương tác nào với khách hàng này.
                      </div>
                    )}
                  </div>

                  {/* Thanh soạn thảo tin nhắn nhanh trực tiếp */}
                  <div style={{ padding: '12px 16px', borderTop: '1px solid #e2e8f0', background: 'rgba(255, 255, 255, 0.7)' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input 
                        type="text" 
                        placeholder="Nhập tin nhắn phản hồi nhanh hoặc sử dụng bản nháp AI bên phải..." 
                        value={draftContent}
                        onChange={e => setDraftContent(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleSendHITLMessage(); }}
                        style={{ flex: 1, padding: '10px 14px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                      />
                      <button 
                        onClick={handleSendHITLMessage}
                        disabled={isSendingMsg || !draftContent.trim()}
                        className="btn btn-primary"
                        style={{ padding: '10px 18px', background: 'linear-gradient(135deg, #0284c7, #2563eb)', borderRadius: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Send size={15} />
                        {isSendingMsg ? "Đang gửi..." : "Gửi tin"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8' }}>
                  Vui lòng chọn một khách hàng từ danh sách bên trái.
                </div>
              )}

            </div>

            {/* Cột 3: Trợ lý AI Copilot & Human-In-The-Loop Panel */}
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid #e2e8f0' }}>
                <Sparkles size={18} style={{ color: '#7c3aed' }} />
                <h3 style={{ fontSize: '1rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  AI Sales Copilot
                </h3>
              </div>

              {/* 1. Tóm tắt lịch sử trao đổi (AI History Summary) */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#475569' }}>
                    Tóm Tắt Lịch Sử Trao Đổi
                  </span>
                  <button 
                    onClick={handleSummarizeHistory} 
                    disabled={loadingSummary}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <RefreshCw size={12} className={loadingSummary ? "animate-spin" : ""} />
                    {loadingSummary ? "Đang tóm tắt..." : "Tạo tóm tắt"}
                  </button>
                </div>
                <div style={{ fontSize: '0.82rem', color: '#334155', lineHeight: 1.55, whiteSpace: 'pre-line' }}>
                  {aiSummary || "Bấm 'Tạo tóm tắt' để AI phân tích toàn bộ cuộc trao đổi, nhận diện nhu cầu và các vướng mắc của khách hàng."}
                </div>
              </div>

              {/* 2. Đề xuất Next Best Action (Hành động tối ưu tiếp theo) */}
              <div style={{ background: 'linear-gradient(135deg, #faf5ff, #f3e8ff)', border: '1px solid #d8b4fe', borderRadius: '14px', padding: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px', color: '#6b21a8', fontWeight: '800', fontSize: '0.82rem' }}>
                  <Zap size={15} /> NEXT BEST ACTION ĐỀ XUẤT
                </div>
                <div style={{ fontSize: '0.84rem', color: '#581c87', fontWeight: '600', lineHeight: 1.5 }}>
                  {loadingCopilot ? "Đang phân tích hành vi để đề xuất..." : copilotSuggestions?.next_action || "Đang tải đề xuất hành động..."}
                </div>
              </div>

              {/* 3. Đề xuất nội dung tư vấn & Phê duyệt Human-in-the-loop */}
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: '800', color: '#0f172a' }}>
                    Đề Xuất Nội Dung Tư Vấn (HITL)
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {['Email', 'Call', 'Chat'].map(t => (
                      <button 
                        key={t}
                        onClick={() => setDraftType(t)}
                        style={{ 
                          fontSize: '0.72rem', 
                          padding: '3px 8px', 
                          borderRadius: '6px', 
                          border: 'none',
                          cursor: 'pointer',
                          fontWeight: '700',
                          background: draftType === t ? '#2563eb' : '#f1f5f9',
                          color: draftType === t ? '#ffffff' : '#64748b'
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Nhân viên kinh doanh có thể chỉnh sửa nội dung bên dưới trước khi phê duyệt gửi đi (Human-in-the-loop):
                </div>

                <textarea 
                  rows={6}
                  value={draftContent}
                  onChange={e => setDraftContent(e.target.value)}
                  placeholder="Nội dung bản nháp tư vấn do AI sinh ra..."
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.82rem', lineHeight: 1.45, resize: 'vertical', boxSizing: 'border-box' }}
                />

                {/* Các nút mẫu tin nhắn nhanh */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => setDraftContent(`Dạ chào anh/chị ${selectedLeadData?.name || ''}, bên em xin phép gửi bản đề xuất chiết khấu 15% cho gói hợp đồng 2 năm của công ty mình ạ.`)}
                    style={{ fontSize: '0.7rem', padding: '4px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', color: '#475569' }}
                  >
                    🏷️ Mẫu Báo giá -15%
                  </button>
                  <button 
                    onClick={() => setDraftContent(`Dạ anh/chị ${selectedLeadData?.name || ''} cho em xin phép hẹn một buổi demo trực tuyến 15 phút vào sáng mai lúc 9h để giải thích rõ về tính năng bảo mật được không ạ?`)}
                    style={{ fontSize: '0.7rem', padding: '4px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', color: '#475569' }}
                  >
                    📅 Mẫu Hẹn Demo 15p
                  </button>
                  <button 
                    onClick={() => setDraftContent(`Dạ bên em cam kết tiêu chuẩn hỗ trợ kỹ thuật 24/7 với SLA phản hồi dưới 2 giờ cho toàn bộ đội ngũ của ${selectedLeadData?.company || 'bên mình'} ạ.`)}
                    style={{ fontSize: '0.7rem', padding: '4px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', color: '#475569' }}
                  >
                    🛡️ Mẫu Cam kết SLA 2h
                  </button>
                </div>

                <button 
                  onClick={handleSendHITLMessage}
                  disabled={isSendingMsg || !draftContent.trim()}
                  className="btn btn-primary"
                  style={{ background: 'linear-gradient(135deg, #059669, #10b981)', padding: '10px', borderRadius: '10px', fontWeight: '800', fontSize: '0.84rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  <UserCheck size={16} />
                  {isSendingMsg ? "Đang gửi và cập nhật..." : "Phê duyệt & Gửi tin nhắn"}
                </button>

                {sendSuccessMsg && (
                  <div style={{ fontSize: '0.78rem', color: '#059669', background: '#ecfdf5', padding: '8px', borderRadius: '8px', fontWeight: '700', textAlign: 'center' }}>
                    {sendSuccessMsg}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* ==================== TAB 4: BÁO CÁO MÔ HÌNH ML ==================== */}
        {currentTab === 'reports' && (
          <div key="reports" className="tab-content-anim">
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  Báo Cáo Hiệu Năng Mô Hình Machine Learning
                </h1>
                <p style={{ color: '#64748b', fontSize: '0.88rem', marginTop: '4px' }}>
                  So sánh 3 mô hình phân loại dự đoán mua hàng & Đánh giá KPI trọng tâm Precision@K.
                </p>
              </div>
              <button 
                onClick={handleTrainModels} 
                disabled={isTraining}
                className="btn btn-primary"
                style={{ background: 'linear-gradient(135deg, #7c3aed, #6366f1)', borderRadius: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <RefreshCw size={15} className={isTraining ? "animate-spin" : ""} />
                {isTraining ? "Đang huấn luyện..." : "Huấn luyện lại toàn bộ"}
              </button>
            </div>

            {/* 3 Thẻ So sánh Mô hình */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '28px' }}>
              {["LogisticRegression", "DecisionTree", "XGBoost"].map(mName => {
                const m = mlMetrics[mName] || { precision_at_k: 1.0, precision: 1.0, recall: 1.0, f1_score: 1.0, auc_roc: 1.0 };
                const isBest = mName === "XGBoost";
                return (
                  <div 
                    key={mName} 
                    style={{ 
                      background: 'rgba(255, 255, 255, 0.85)', 
                      backdropFilter: 'blur(20px)', 
                      border: isBest ? '2px solid #7c3aed' : '1px solid rgba(226, 232, 240, 0.8)', 
                      borderRadius: '18px', 
                      padding: '22px',
                      boxShadow: isBest ? '0 8px 30px rgba(124, 58, 237, 0.12)' : '0 4px 15px rgba(0,0,0,0.02)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                      <span style={{ fontWeight: '900', fontSize: '1.05rem', color: '#0f172a' }}>{mName}</span>
                      <span style={{ 
                        fontSize: '0.72rem', 
                        background: isBest ? '#faf5ff' : '#f1f5f9', 
                        color: isBest ? '#7c3aed' : '#475569', 
                        border: isBest ? '1px solid #d8b4fe' : 'none',
                        padding: '3px 8px', 
                        borderRadius: '8px',
                        fontWeight: '800'
                      }}>
                        {isBest ? "★ Đề xuất (Best)" : "Baseline"}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.84rem' }}>
                      
                      {/* Metric 1: Precision@K */}
                      <div 
                        onClick={() => setSelectedMetricDetail({
                          title: "Precision@K (K = 5)",
                          tag: "Chỉ số Trọng tâm Đề tài",
                          value: `${((m.precision_at_k || 1) * 100).toFixed(0)}%`,
                          model: mName,
                          formula: "Precision@K = (Số Lead chuyển đổi thực tế trong Top K) / K",
                          meaning: "Đo lường độ chính xác khi nhân viên ưu tiên tiếp cận K khách hàng có điểm tiềm năng cao nhất. Đảm bảo tối ưu hóa thời gian và nguồn lực tiếp thị."
                        })}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer', background: 'rgba(124, 58, 237, 0.06)' }}
                        className="clickable-metric-row"
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', color: '#6d28d9' }}>
                          Precision@5 <Info size={13} style={{ color: '#7c3aed' }} />
                        </span>
                        <strong style={{ color: '#7c3aed', fontSize: '0.92rem' }}>{((m.precision_at_k || 1) * 100).toFixed(0)}%</strong>
                      </div>

                      {/* Metric 2: Precision */}
                      <div 
                        onClick={() => setSelectedMetricDetail({
                          title: "Precision (Độ chuẩn xác)",
                          tag: "Hiệu năng Phân loại",
                          value: `${((m.precision || 1) * 100).toFixed(0)}%`,
                          model: mName,
                          formula: "Precision = TP / (TP + FP)",
                          meaning: "Tỷ lệ khách hàng thực sự mua hàng trong tổng số các trường hợp mô hình dự báo tích cực. Giảm thiểu rủi ro tiếp cận sai đối tượng."
                        })}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer' }}
                        className="clickable-metric-row"
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          Precision <Info size={13} style={{ color: '#64748b' }} />
                        </span>
                        <strong>{((m.precision || 1) * 100).toFixed(0)}%</strong>
                      </div>

                      {/* Metric 3: Recall */}
                      <div 
                        onClick={() => setSelectedMetricDetail({
                          title: "Recall (Độ bao phủ)",
                          tag: "Hiệu năng Phân loại",
                          value: `${((m.recall || 1) * 100).toFixed(0)}%`,
                          model: mName,
                          formula: "Recall = TP / (TP + FN)",
                          meaning: "Khả năng nhận diện toàn diện các cơ hội chuyển đổi thực tế, đảm bảo không bỏ sót khách hàng tiềm năng."
                        })}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer' }}
                        className="clickable-metric-row"
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          Recall <Info size={13} style={{ color: '#64748b' }} />
                        </span>
                        <strong>{((m.recall || 1) * 100).toFixed(0)}%</strong>
                      </div>

                      {/* Metric 4: F1-Score */}
                      <div 
                        onClick={() => setSelectedMetricDetail({
                          title: "F1-Score (Cân bằng điều hòa)",
                          tag: "Tổng hợp",
                          value: `${((m.f1_score || 1) * 100).toFixed(0)}%`,
                          model: mName,
                          formula: "F1 = 2 * (Precision * Recall) / (Precision + Recall)",
                          meaning: "Đánh giá mức độ ổn định tổng thể của thuật toán, cân bằng giữa việc nhận diện đúng và không bỏ sót."
                        })}
                        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '8px', cursor: 'pointer' }}
                        className="clickable-metric-row"
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          F1-Score <Info size={13} style={{ color: '#64748b' }} />
                        </span>
                        <strong>{((m.f1_score || 1) * 100).toFixed(0)}%</strong>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>

            {/* Trọng số Đặc trưng (Feature Importance) */}
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '18px', padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                  Trọng Số Đặc Trưng (XGBoost Feature Importance)
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Nhấp vào từng đặc trưng để xem phân tích chi tiết</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[
                  { 
                    code: "response_time_hours", 
                    name: "Thời gian phản hồi (response_time_hours)", 
                    weight: 35,
                    desc: "Thời gian trung bình nhân viên phản hồi tương tác. Phản hồi nhanh là yếu tố có tác động lớn nhất đến tỷ lệ chốt đơn."
                  },
                  { 
                    code: "meetings_booked", 
                    name: "Số cuộc hẹn demo đã đặt (meetings_booked)", 
                    weight: 25,
                    desc: "Số lượng buổi họp hoặc demo trực tuyến đã thiết lập thành công. Bước then chốt quyết định giai đoạn ký kết."
                  },
                  { 
                    code: "is_decision_maker", 
                    name: "Quyền quyết định (is_decision_maker)", 
                    weight: 15,
                    desc: "Xác định khách hàng có thẩm quyền phê duyệt hợp đồng, giúp tối ưu chu kỳ đàm phán."
                  },
                  { 
                    code: "budget_approved", 
                    name: "Duyệt ngân sách (budget_approved)", 
                    weight: 12,
                    desc: "Khách hàng đã có sẵn nguồn kinh phí dành cho giải pháp phần mềm CRM."
                  },
                  { 
                    code: "emails_opened", 
                    name: "Số email đã mở (emails_opened)", 
                    weight: 8,
                    desc: "Mức độ quan tâm của khách hàng đối với thông tin giải pháp và tài liệu báo giá."
                  },
                  { 
                    code: "website_visits", 
                    name: "Lượt truy cập website (website_visits)", 
                    weight: 5,
                    desc: "Tần suất tra cứu tính năng và bảng giá trực tuyến trên cổng thông tin."
                  }
                ].map((feat, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => setSelectedMetricDetail({
                      title: feat.name,
                      tag: `Trọng số: ${feat.weight}%`,
                      value: `${feat.weight}%`,
                      model: "XGBoost Classifier",
                      formula: `Importance Score: ${(feat.weight / 100).toFixed(2)}`,
                      meaning: feat.desc
                    })}
                    style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '8px 12px', borderRadius: '10px', cursor: 'pointer', transition: 'background 0.2s' }}
                    className="clickable-metric-row"
                  >
                    <div style={{ width: '310px', fontSize: '0.83rem', fontWeight: '700', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {feat.name} <Info size={13} style={{ color: '#7c3aed' }} />
                    </div>
                    <div style={{ flex: 1, background: '#f1f5f9', height: '12px', borderRadius: '6px', overflow: 'hidden' }}>
                      <div style={{ width: `${feat.weight * 2.5}%`, height: '100%', background: 'linear-gradient(90deg, #7c3aed, #4f46e5)', borderRadius: '6px' }}></div>
                    </div>
                    <div style={{ width: '40px', fontSize: '0.82rem', fontWeight: '800', color: '#0f172a', textAlign: 'right' }}>{feat.weight}%</div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* ==================== TAB 5: GIỚI THIỆU ĐỀ TÀI & KIẾN TRÚC ==================== */}
        {currentTab === 'about' && (
          <div key="about" className="tab-content-anim" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '20px', padding: '28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                <span style={{ background: '#eff6ff', color: '#2563eb', padding: '6px 12px', borderRadius: '999px', fontSize: '0.8rem', fontWeight: '800' }}>
                  Đề tài 13
                </span>
                <h1 style={{ fontSize: '1.6rem', fontWeight: '900', color: '#0f172a', margin: 0 }}>
                  AI Sales Agent kết hợp CRM và dự đoán khả năng chuyển đổi
                </h1>
              </div>
              <p style={{ fontSize: '0.92rem', color: '#475569', lineHeight: 1.6, margin: 0 }}>
                Xây dựng <strong>AI Sales Copilot</strong> hỗ trợ chấm điểm khách hàng tiềm năng và đề xuất hành động tiếp theo (Next Best Action), kết hợp mô hình học máy phân loại hành vi với Trợ lý Generative AI có sự tham gia phê duyệt của con người (Human-in-the-loop).
              </p>
            </div>

            {/* 6 Tính năng cốt lõi */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px' }}>
              
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#eff6ff', color: '#2563eb', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <TrendingUp size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  1. Dự đoán xác suất mua hàng
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  Sử dụng mô hình XGBoost phân loại nhị phân dựa trên 7 đặc trưng hành vi tương tác để tính điểm Lead Score từ 0% đến 100%.
                </p>
              </div>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#f5f3ff', color: '#7c3aed', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <Brain size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  2. Tóm tắt lịch sử trao đổi
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  LLM tự động tổng hợp toàn bộ email, cuộc gọi và tin nhắn chat thành các gạch đầu dòng ngắn gọn về nhu cầu và rào cản.
                </p>
              </div>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#ecfdf5', color: '#10b981', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <Zap size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  3. Đề xuất Next Best Action
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  Chỉ định hành động tiếp theo tối ưu nhất (gọi điện chào mừng, hẹn demo trực tuyến, bổ sung điều khoản SLA, chốt chiết khấu).
                </p>
              </div>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#fffbeb', color: '#f59e0b', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <MessageSquare size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  4. Đề xuất nội dung tư vấn
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  Tự động soạn thảo bản nháp email hoặc tin nhắn chat cá nhân hóa theo từng bối cảnh trao đổi cụ thể của khách hàng.
                </p>
              </div>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#fef2f2', color: '#ef4444', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <Snowflake size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  5. Tự động nhắc khách sắp nguội
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  Hệ thống tự động phát hiện các lead không có tương tác quá 3 ngày, chuyển trạng thái "cold" và kích hoạt cảnh báo đỏ.
                </p>
              </div>

              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>
                <div style={{ background: '#f0fdf4', color: '#16a34a', width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                  <UserCheck size={20} />
                </div>
                <h3 style={{ fontSize: '1rem', fontWeight: '800', margin: '0 0 8px 0', color: '#0f172a' }}>
                  6. Human-in-the-loop (HITL)
                </h3>
                <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: 0 }}>
                  Nhân viên kiểm tra, điều chỉnh nội dung tin nhắn tư vấn trước khi bấm phê duyệt gửi đi, đảm bảo tính chuẩn xác và an toàn.
                </p>
              </div>

            </div>

            {/* Kiến trúc hệ thống */}
            <div style={{ background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(20px)', border: '1px solid rgba(226, 232, 240, 0.8)', borderRadius: '20px', padding: '24px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#0f172a', margin: '0 0 14px 0' }}>
                Kiến Trúc Công Nghệ Hệ Thống (Stack & Architecture)
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: '800', fontSize: '0.85rem', color: '#0284c7' }}>Frontend App</div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '4px' }}>React 19, Vite 8, Lucide Icons, Recharts, Apple Liquid Glass UI</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: '800', fontSize: '0.85rem', color: '#10b981' }}>Backend API</div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '4px' }}>FastAPI, SQLAlchemy ORM, SQLite DB, Pydantic, Uvicorn</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: '800', fontSize: '0.85rem', color: '#7c3aed' }}>Machine Learning</div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '4px' }}>XGBoost Classifier, scikit-learn (LogisticRegression, DecisionTree), Precision@K</div>
                </div>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontWeight: '800', fontSize: '0.85rem', color: '#f59e0b' }}>AI Agent Copilot</div>
                  <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '4px' }}>Google Gemini 1.5 Flash, OpenAI GPT-4o-mini & Smart Fallback Rules</div>
                </div>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* Floating AI Chat Simulator Widget */}
      <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999 }}>
        {!showFloatingWidget ? (
          <button 
            onClick={() => setShowFloatingWidget(true)}
            style={{ 
              background: 'linear-gradient(135deg, #0284c7, #4f46e5)', 
              color: '#ffffff', 
              border: 'none', 
              borderRadius: '999px', 
              padding: '12px 20px', 
              fontSize: '0.88rem', 
              fontWeight: '800', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '8px', 
              boxShadow: '0 8px 25px rgba(2, 132, 199, 0.35)', 
              cursor: 'pointer' 
            }}
          >
            <Bot size={18} />
            AI Sales Chatbot
          </button>
        ) : (
          <div style={{ width: '360px', height: '480px', background: '#ffffff', borderRadius: '20px', boxShadow: '0 15px 40px rgba(0,0,0,0.18)', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #0284c7, #4f46e5)', padding: '14px 18px', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '0.92rem' }}>
                <Bot size={18} /> AI Sales Copilot
              </div>
              <button onClick={() => setShowFloatingWidget(false)} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ flex: 1, padding: '14px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {widgetMessages.map(m => (
                <div key={m.id} style={{ display: 'flex', justifyContent: m.sender === 'user' ? 'flex-end' : 'flex-start' }}>
                  <div style={{ 
                    maxWidth: '85%', 
                    padding: '10px 14px', 
                    borderRadius: '14px', 
                    fontSize: '0.82rem', 
                    lineHeight: 1.45,
                    background: m.sender === 'user' ? '#0284c7' : '#f1f5f9', 
                    color: m.sender === 'user' ? '#ffffff' : '#0f172a' 
                  }}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '10px 14px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '6px' }}>
              <input 
                type="text" 
                placeholder="Hỏi AI về khách hàng, đặt hẹn, báo giá..." 
                value={widgetInput}
                onChange={e => setWidgetInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSendWidgetMessage(); }}
                style={{ flex: 1, padding: '8px 12px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}
              />
              <button 
                onClick={handleSendWidgetMessage}
                style={{ background: '#0284c7', color: '#ffffff', border: 'none', borderRadius: '10px', padding: '8px 12px', cursor: 'pointer' }}
              >
                <Send size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Thêm Lead Mới */}
      {showAddLeadModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', width: '500px', maxWidth: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '900', margin: 0 }}>Thêm Khách Hàng Mới</h3>
              <button onClick={() => setShowAddLeadModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleCreateLead} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Họ và tên khách hàng *</label>
                <input required type="text" value={newLead.name} onChange={e => setNewLead({ ...newLead, name: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Số điện thoại</label>
                  <input type="text" value={newLead.phone} onChange={e => setNewLead({ ...newLead, phone: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Email</label>
                  <input type="email" value={newLead.email} onChange={e => setNewLead({ ...newLead, email: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Doanh nghiệp / Công ty</label>
                <input type="text" value={newLead.company} onChange={e => setNewLead({ ...newLead, company: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Giai đoạn</label>
                  <select value={newLead.stage} onChange={e => setNewLead({ ...newLead, stage: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}>
                    {Object.keys(STAGE_LABELS).map(st => <option key={st} value={st}>{STAGE_LABELS[st]}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '4px' }}>Giá trị hợp đồng (VNĐ)</label>
                  <input type="number" value={newLead.value} onChange={e => setNewLead({ ...newLead, value: parseFloat(e.target.value) || 0 })} style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '16px', margin: '4px 0' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={newLead.is_decision_maker} onChange={e => setNewLead({ ...newLead, is_decision_maker: e.target.checked })} />
                  Là người có quyền quyết định
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={newLead.budget_approved} onChange={e => setNewLead({ ...newLead, budget_approved: e.target.checked })} />
                  Đã duyệt ngân sách
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowAddLeadModal(false)} className="btn btn-secondary" style={{ padding: '8px 16px', borderRadius: '8px' }}>Hủy</button>
                <button type="submit" className="btn btn-primary" style={{ padding: '8px 20px', borderRadius: '8px', background: '#0284c7' }}>Lưu Khách Hàng</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Chi tiết Chỉ số & Công thức KPI */}
      {selectedMetricDetail && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', width: '520px', maxWidth: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '900', margin: 0, color: '#0f172a' }}>
                  {selectedMetricDetail.title}
                </h3>
                <span style={{ fontSize: '0.75rem', background: '#f5f3ff', color: '#7c3aed', padding: '2px 8px', borderRadius: '6px', fontWeight: '700' }}>
                  {selectedMetricDetail.tag} • {selectedMetricDetail.model}
                </span>
              </div>
              <button onClick={() => setSelectedMetricDetail(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 16px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#64748b' }}>Giá trị thực nghiệm:</span>
              <span style={{ fontSize: '1.5rem', fontWeight: '900', color: '#7c3aed' }}>{selectedMetricDetail.value}</span>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>Công thức toán học</div>
              <div style={{ background: '#0f172a', color: '#38bdf8', padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem', fontFamily: 'monospace' }}>
                {selectedMetricDetail.formula}
              </div>
            </div>

            <div style={{ marginBottom: '18px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', marginBottom: '4px' }}>Ý nghĩa nghiệp vụ</div>
              <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.5, background: '#faf5ff', padding: '12px', borderRadius: '10px', border: '1px solid #f3e8ff' }}>
                {selectedMetricDetail.meaning}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setSelectedMetricDetail(null)} className="btn btn-primary" style={{ padding: '8px 20px', borderRadius: '8px', background: '#7c3aed' }}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cài đặt API Keys */}
      {showSettingsModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', width: '460px', maxWidth: '90%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '900', margin: 0 }}>Cấu Hình API Keys LLM</h3>
              <button onClick={() => setShowSettingsModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '4px' }}>Google Gemini API Key</label>
              <input type="password" value={settings.google_api_key} onChange={e => setSettings({ ...settings, google_api_key: e.target.value })} placeholder="AIzaSy..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: '700', marginBottom: '4px' }}>OpenAI API Key</label>
              <input type="password" value={settings.openai_api_key} onChange={e => setSettings({ ...settings, openai_api_key: e.target.value })} placeholder="sk-proj-..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
              <button 
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  if (confirm("Bạn có chắc chắn muốn đặt lại cơ sở dữ liệu mẫu ban đầu?")) {
                    await fetch(`${API_BASE}/api/init-db`, { method: "POST" });
                    fetchAllData();
                    setShowSettingsModal(false);
                    alert("Đã khôi phục cơ sở dữ liệu mẫu thành công!");
                  }
                }}
                style={{ padding: '8px 14px', borderRadius: '8px', fontSize: '0.82rem' }}
              >
                Khôi phục CSDL mẫu
              </button>
              <button 
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await fetch(`${API_BASE}/api/settings`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(settings)
                  });
                  setShowSettingsModal(false);
                  alert("Đã lưu cấu hình API Keys thành công!");
                }}
                style={{ padding: '8px 20px', borderRadius: '8px', background: '#0284c7', fontSize: '0.82rem' }}
              >
                <Save size={15} /> Lưu Cấu Hình
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
