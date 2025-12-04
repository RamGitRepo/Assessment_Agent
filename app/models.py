# backend/app/models.py
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import date, datetime

class BillingPlan(BaseModel):
    plan_id: str
    customer_name: str
    total_value: float
    currency: str
    cadence: str  # 'Monthly' | 'Quarterly' | 'Annual'
    start_date: date
    end_date: Optional[date]
    entitlements: Optional[List[str]] = []
    amends: Optional[str] = None
    notes: Optional[str] = None

class Invoice(BaseModel):
    invoice_id: str
    plan_id: str
    customer_name: str
    amount: float
    currency: str
    invoice_date: date
    period_start: date
    period_end: date
    metadata: Optional[Dict[str, Any]] = {}

class CreditMemo(BaseModel):
    memo_id: str
    plan_id: str
    invoice_id: Optional[str]
    amount: float
    currency: str
    issue_date: date
    reason: Optional[str]

class FXRate(BaseModel):
    date: date
    from_currency: str
    to_currency: str
    rate: float

class DraftAction(BaseModel):
    draft_id: str
    action_type: str  # 'make_good_invoice' | 'credit_memo' | 'plan_amendment'
    payload: Dict[str, Any]
    created_at: datetime
    created_by: str

class ApplyResult(BaseModel):
    action_id: str
    sandbox_path: str
    applied_at: datetime
    applied_by: str
