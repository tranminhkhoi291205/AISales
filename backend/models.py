from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class Lead(Base):
    __tablename__ = "leads"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, index=True)
    phone = Column(String)
    company = Column(String)
    stage = Column(String, default="New") # New, Contacted, Proposal, Negotiation, Won, Lost
    value = Column(Float, default=0.0)
    lead_score = Column(Float, default=0.0) # AI predicted purchase probability
    status = Column(String, default="active") # active, cold
    
    # Lead scoring features
    response_time_hours = Column(Float, default=24.0)
    website_visits = Column(Integer, default=1)
    emails_opened = Column(Integer, default=0)
    phone_duration_mins = Column(Float, default=0.0)
    meetings_booked = Column(Integer, default=0)
    is_decision_maker = Column(Boolean, default=False)
    budget_approved = Column(Boolean, default=False)
    
    # Meta / Status columns
    converted = Column(Boolean, nullable=True, default=None) # True if Won, False if Lost, None if in progress
    last_contact_date = Column(DateTime, default=func.now())
    created_at = Column(DateTime, default=func.now())

    # Relationships
    history = relationship("ExchangeHistory", back_populates="lead", cascade="all, delete-orphan")

class ExchangeHistory(Base):
    __tablename__ = "exchange_history"

    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id"))
    type = Column(String) # Email, Call, Chat, System
    sender = Column(String) # Agent, Customer, System
    content = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=func.now())

    # Relationships
    lead = relationship("Lead", back_populates="history")

class ModelMetrics(Base):
    __tablename__ = "model_metrics"

    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String, unique=True) # e.g., LogisticRegression, DecisionTree, XGBoost
    accuracy = Column(Float)
    precision = Column(Float)
    recall = Column(Float)
    f1_score = Column(Float)
    auc_roc = Column(Float)
    precision_at_k = Column(Float) # Precision@K for potential lead group
    feature_importance = Column(Text) # JSON string of feature importances
    trained_at = Column(DateTime, default=func.now())

class SystemSettings(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True)
    value = Column(String)
