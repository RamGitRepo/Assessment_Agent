# backend/app/tools.py
import uuid
from datetime import datetime, date
from typing import List, Dict, Any
from .storage import read_json, write_sandbox_file, append_audit
from .models import DraftAction, ApplyResult, FXRate, CreditMemo

# Data filenames (local)
PLANS_F = "/Users/mac-ramanathan/repos/technical-case/data/billing_plans.json"      # uploaded: :contentReference[oaicite:6]{index=6}
INVOICES_F = "/Users/mac-ramanathan/repos/technical-case/data/invoices.json"        # user must add
CREDITMEMOS_F = "/Users/mac-ramanathan/repos/technical-case/data/credit_memos.json" # uploaded: :contentReference[oaicite:7]{index=7}
FX_F = "/Users/mac-ramanathan/repos/technical-case/data/exchange_rates.json"        # uploaded: :contentReference[oaicite:8]{index=8}

def load_plan(plan_id: str) -> Dict[str, Any]:
    print(f"Loading plan {plan_id}")
    plans = read_json(PLANS_F)
    print(f"Total plans loaded: {len(plans)}")
    for p in plans:
        if p.get("plan_id") == plan_id:
            return p
    raise KeyError(f"Plan {plan_id} not found")

def query_invoices(plan_id: str = None, customer_name: str = None, start_date: date = None, end_date: date = None) -> List[Dict[str, Any]]:
    print(f"Querying invoices for plan {plan_id}")
    invoices = read_json(INVOICES_F)
    print(f"Total invoices loaded: {len(invoices)}")
    def keep(inv):
        if plan_id and inv.get("plan_id") != plan_id: return False
        if customer_name and inv.get("customer_name") != customer_name: return False
        if start_date and date.fromisoformat(inv["invoice_date"]) < start_date: return False
        if end_date and date.fromisoformat(inv["invoice_date"]) > end_date: return False
        return True
    return [inv for inv in invoices if keep(inv)]

def load_credit_memos() -> List[Dict[str, Any]]:
    return read_json(CREDITMEMOS_F)

def fx_convert(amount: float, from_ccy: str, to_ccy: str, on_date: date) -> float:
    if from_ccy == to_ccy:
        return round(amount, 2)
    rates = read_json(FX_F)
    # try exact date match then fallback to latest available for pair
    date_str = on_date.isoformat()
    candidates = [r for r in rates if r["date"] == date_str and r["from_currency"] == from_ccy and r["to_currency"] == to_ccy]
    if candidates:
        rate = candidates[0]["rate"]
    else:
        filtered = [r for r in rates if r["from_currency"] == from_ccy and r["to_currency"] == to_ccy]
        if not filtered:
            raise KeyError(f"FX rate {from_ccy}->{to_ccy} not found for {on_date}")
        rate = filtered[-1]["rate"]
    return round(amount * rate, 2)

def propose_make_good_invoice(plan_id: str, amount: float, period_start: str, period_end: str, reason: str, created_by: str="system") -> DraftAction:
    draft = DraftAction(
        draft_id=str(uuid.uuid4()),
        action_type="make_good_invoice",
        payload={"plan_id": plan_id, "amount": amount, "currency": "USD", "period_start": period_start, "period_end": period_end, "reason": reason},
        created_at=datetime.utcnow(),
        created_by=created_by
    )
    return draft

def propose_credit_memo(invoice_id: str, amount: float, reason: str, created_by: str="system") -> DraftAction:
    draft = DraftAction(
        draft_id=str(uuid.uuid4()),
        action_type="credit_memo",
        payload={"invoice_id": invoice_id, "amount": amount, "reason": reason},
        created_at=datetime.utcnow(),
        created_by=created_by
    )
    return draft

def propose_plan_amendment(plan_id: str, change_set: Dict[str, Any], reason: str, created_by: str="system") -> DraftAction:
    draft = DraftAction(
        draft_id=str(uuid.uuid4()),
        action_type="plan_amendment",
        payload={"plan_id": plan_id, "change_set": change_set, "reason": reason},
        created_at=datetime.utcnow(),
        created_by=created_by
    )
    return draft

def apply(draft: DraftAction, applied_by: str="user") -> ApplyResult:
    # write draft to sandbox and audit
    sandbox_path = f"sandbox/{draft.draft_id}.json"
    write_sandbox_file(sandbox_path, draft.dict())
    audit_entry = {
        "action_id": draft.draft_id,
        "action_type": draft.action_type,
        "payload": draft.payload,
        "created_at": draft.created_at.isoformat(),
        "applied_at": datetime.utcnow().isoformat(),
        "applied_by": applied_by
    }
    append_audit(audit_entry)
    return ApplyResult(action_id=draft.draft_id, sandbox_path=sandbox_path, applied_at=datetime.utcnow(), applied_by=applied_by)

def rollback(action_id: str, rolled_by: str="user") -> bool:
    from pathlib import Path
    sandbox_file = Path(__file__).resolve().parents[2] / "data" / "sandbox" / f"{action_id}.json"
    if sandbox_file.exists():
        sandbox_file.unlink()
        append_audit({"action":"rollback","action_id":action_id,"rolled_by":rolled_by,"rolled_at":datetime.utcnow().isoformat()})
        return True
    return False
