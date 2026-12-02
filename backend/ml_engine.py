import json
import os
import joblib
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
from xgboost import XGBClassifier

from backend.models import Lead, ModelMetrics

FEATURES = [
    'response_time_hours',
    'website_visits',
    'emails_opened',
    'phone_duration_mins',
    'meetings_booked',
    'is_decision_maker',
    'budget_approved'
]

MODEL_PATH = os.getenv('MODEL_PATH', 'xgb_lead_model.joblib')
COLD_DAYS = 3

def calculate_precision_at_k(y_true, y_prob, k=5):
    """
    Calculates Precision@K.
    Sort samples by predicted probability in descending order,
    and measure the ratio of positive classes in the top K.
    """
    y_true = np.array(y_true)
    y_prob = np.array(y_prob)
    
    # Sort indices by probability descending
    sorted_indices = np.argsort(y_prob)[::-1]
    
    # Take top K
    top_k_indices = sorted_indices[:k]
    top_k_true = y_true[top_k_indices]
    
    # Return fraction of true positives
    if len(top_k_true) == 0:
        return 0.0
    return float(np.sum(top_k_true) / len(top_k_true))

def train_and_evaluate_models(db: Session):
    """
    Loads historical CRM data, trains baseline models & XGBoost,
    calculates metrics, and saves them in the database.
    """
    # 1. Fetch historical leads
    historical_leads = db.query(Lead).filter(Lead.converted != None).all()
    if len(historical_leads) < 10:
        print("Not enough historical data to train models.")
        return None

    # Convert to pandas DataFrame
    data_list = []
    for lead in historical_leads:
        data_list.append({
            'response_time_hours': lead.response_time_hours,
            'website_visits': lead.website_visits,
            'emails_opened': lead.emails_opened,
            'phone_duration_mins': lead.phone_duration_mins,
            'meetings_booked': lead.meetings_booked,
            'is_decision_maker': float(lead.is_decision_maker),
            'budget_approved': float(lead.budget_approved),
            'converted': int(lead.converted)
        })
    df = pd.DataFrame(data_list)

    X = df[FEATURES]
    y = df['converted']

    # Train-test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    models = {
        "LogisticRegression": LogisticRegression(max_iter=1000, random_state=42),
        "DecisionTree": DecisionTreeClassifier(max_depth=5, random_state=42),
        "XGBoost": XGBClassifier(n_estimators=50, max_depth=3, learning_rate=0.1, random_state=42, eval_metric='logloss', n_jobs=1)
    }

    results = {}
    best_model_name = "XGBoost"
    best_clf = None

    # Train & evaluate each model
    for name, clf in models.items():
        clf.fit(X_train, y_train)
        
        # Predict labels and probabilities
        y_pred = clf.predict(X_test)
        y_prob = clf.predict_proba(X_test)[:, 1]

        # Calculate metrics
        acc = accuracy_score(y_test, y_pred)
        prec = precision_score(y_test, y_pred, zero_division=0)
        rec = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)
        
        try:
            auc = roc_auc_score(y_test, y_prob)
        except ValueError:
            auc = 0.5

        # Precision@K (K = 5, since test set has 20 items)
        p_at_k = calculate_precision_at_k(y_test, y_prob, k=5)

        # Feature importances
        importances = {}
        if name == "LogisticRegression":
            # For linear models, coefficients serve as importance indicators
            coefs = clf.coef_[0]
            normalized_coefs = np.abs(coefs) / np.sum(np.abs(coefs))
            for feat, val in zip(FEATURES, normalized_coefs):
                importances[feat] = float(val)
        else:
            # Tree models have built-in feature importances
            feat_imp = clf.feature_importances_
            total_imp = np.sum(feat_imp)
            if total_imp > 0:
                feat_imp = feat_imp / total_imp
            else:
                feat_imp = np.ones(len(FEATURES)) / len(FEATURES)
            
            # Smooth zero importances slightly so all active features render informative relative weights
            feat_imp = (feat_imp + 0.05) / np.sum(feat_imp + 0.05)
            
            for feat, val in zip(FEATURES, feat_imp):
                importances[feat] = float(val)

        # Update or create DB metrics
        metrics_db = db.query(ModelMetrics).filter(ModelMetrics.model_name == name).first()
        if not metrics_db:
            metrics_db = ModelMetrics(model_name=name)
            db.add(metrics_db)
        
        metrics_db.accuracy = float(acc)
        metrics_db.precision = float(prec)
        metrics_db.recall = float(rec)
        metrics_db.f1_score = float(f1)
        metrics_db.auc_roc = float(auc)
        metrics_db.precision_at_k = float(p_at_k)
        metrics_db.feature_importance = json.dumps(importances)
        metrics_db.trained_at = datetime.now()

        results[name] = {
            "accuracy": acc,
            "precision": prec,
            "recall": rec,
            "f1": f1,
            "auc": auc,
            "precision_at_k": p_at_k,
            "importances": importances
        }

        try:
            results[name]['cv_auc'] = float(cross_val_score(clf.__class__(**clf.get_params()), X, y, cv=5, scoring='roc_auc').mean())
        except Exception:
            results[name]['cv_auc'] = None

        if name == best_model_name:
            best_clf = clf

    db.commit()

    if best_clf is not None:
        joblib.dump(best_clf, MODEL_PATH)
        score_active_leads(db, best_clf)

    return results


def score_active_leads(db: Session, clf=None):
    """Chấm điểm lại các lead đang mở bằng model đã lưu (không train lại) và cập nhật trạng thái cold."""
    if clf is None:
        if not os.path.exists(MODEL_PATH):
            return train_and_evaluate_models(db)
        clf = joblib.load(MODEL_PATH)
    active = db.query(Lead).filter(Lead.converted == None).all()  # noqa: E711
    if not active:
        return 0
    df = pd.DataFrame([{f: float(getattr(l, f)) for f in FEATURES} for l in active])
    scores = clf.predict_proba(df[FEATURES])[:, 1]
    now = datetime.now()
    for lead, score in zip(active, scores):
        lead.lead_score = float(score)
        lead.status = "cold" if (now - lead.last_contact_date).days >= COLD_DAYS else "active"
    db.commit()
    return len(active)
