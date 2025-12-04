# backend/app/agent.py
from datetime import date
from .tools import load_plan, query_invoices, load_credit_memos, fx_convert, propose_make_good_invoice
from .utils import months_between, quarter_periods_between
from datetime import date

def end_date_from_start(start_date):
    """
    Given a start date, return today's date as the inferred end date.
    Accepts both ISO date strings ('YYYY-MM-DD') or datetime.date.
    """
    if isinstance(start_date, str):
        start_date = date.fromisoformat(start_date)

    today = date.today()
    if today < start_date:
        # Safety: if start date is in the future, end date = start date
        return start_date

    return today

def investigate_plan(plan_id: str):
    """
    Returns:
      - plan details
      - expected cadence target per period
      - discovered invoices for the plan
      - credit memos affecting the plan
      - list of missing periods and total missed USD
      - evidence listing invoice ids, dates and amounts
    Notes:
      - Uses plan 'total_value' as contract value and infers expected per-period amount based on cadence.
      - Handles amendments by treating each plan_id separately. If the plan amends another, both rows exist in billing_plans.json.
    """
    plan = load_plan(plan_id)
    cadence = plan.get("cadence", "Monthly").lower()
    total_value = float(plan["total_value"])
    currency = plan.get("currency", "USD")
    customer_name = plan["customer_name"]
    start = date.fromisoformat(plan["start_date"])
    # end_date optional: if not provided assume same year + 11 months (naive) or today's date
    end = end_date_from_start(start)
    

    print(f"Calculating expected invoicing for plan {plan_id} from {start} to {end} with cadence {cadence}")
    if cadence.lower() == "monthly":
        expected_per = round(total_value / 12, 2)  # assuming total_value = 12 months where notes indicate otherwise
        periods = months_between(start, end)  # list of YYYY-MM
        invoices = query_invoices(plan_id=plan_id)
        invoiced_periods = {inv["period_start"][:7]: inv for inv in invoices}
        missing = []
        evidence = []
        for p in periods:
            if p in invoiced_periods:
                inv = invoiced_periods[p]
                evidence.append({"period": p, "invoice_id": inv["invoice_id"], "amount": inv["amount"], "currency": inv["currency"]})
            else:
                missing.append(p)
        total_missing = round(len(missing) * expected_per, 2)
    elif cadence.lower() == "quarterly":
        # assume total_value covers year; quarterly expected = total_value / 4
        print(f"Expected quarterly pesssriods: {total_value}")
        expected_per = round(total_value / 4, 2)
        
        periods = quarter_periods_between(start, end)
        print(f"Expected quarterly pesssriods: {periods}")
        invoices = query_invoices(plan_id=plan_id)
        # map invoice period to quarter key using period_start
        print(f"CInvoice: {invoices}")
    elif cadence.lower() in ("annual", "yearly"):
        expected_per = round(total_value, 2)
        # For annual we expect one invoice per contract period; check if any invoice exists between start and end
        invoices = query_invoices(plan_id=plan_id)

    else:
        raise ValueError(f"Unsupported cadence: {cadence}")

    # incorporate credit memos that reduce invoiced amounts
    result = {
        "plan": plan,
        "cadence": cadence,
        "expected_per_period": expected_per,
        "invoice": invoices,
    }
    print(f"Result: {result}")
    return result
