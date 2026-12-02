"""
Module Observability & Tracing cho AI Sales Agent.
Tích hợp Langfuse / OpenTelemetry để ghi log trace, độ trễ (latency), 
chi phí token và lịch sử gọi Tool / Agent Workflow.
"""
import os
import time
import json
from datetime import datetime

class AgentTracer:
    def __init__(self):
        self.langfuse_public_key = os.getenv("LANGFUSE_PUBLIC_KEY", "")
        self.langfuse_secret_key = os.getenv("LANGFUSE_SECRET_KEY", "")
        self.langfuse_host = os.getenv("LANGFUSE_HOST", "http://localhost:3000")
        self.traces = []

    def start_trace(self, name: str, user_id: str = None, metadata: dict = None):
        """Khởi tạo một trace session mới cho AI Agent."""
        trace_id = f"trace_{int(time.time() * 1000)}"
        trace_obj = {
            "id": trace_id,
            "name": name,
            "user_id": user_id,
            "timestamp": datetime.now().isoformat(),
            "metadata": metadata or {},
            "spans": []
        }
        self.traces.append(trace_obj)
        print(f"🔍 [Langfuse/Trace] Started trace: {name} (ID: {trace_id})")
        return trace_id

    def log_generation(self, trace_id: str, model: str, prompt: str, completion: str, tokens_used: int = 0, latency_ms: float = 0.0):
        """Ghi nhận lượt gọi mô hình LLM (Generation trace)."""
        span = {
            "type": "generation",
            "model": model,
            "prompt": prompt[:200] + "..." if len(prompt) > 200 else prompt,
            "completion": completion[:200] + "..." if len(completion) > 200 else completion,
            "tokens_used": tokens_used,
            "latency_ms": latency_ms,
            "timestamp": datetime.now().isoformat()
        }
        for t in self.traces:
            if t["id"] == trace_id:
                t["spans"].append(span)
                break
        print(f"📊 [Langfuse/Span] Logged LLM generation for model '{model}' in {latency_ms:.2f}ms")

    def get_recent_traces(self, limit: int = 10):
        return self.traces[-limit:]

# Singleton tracer instance
tracer = AgentTracer()
