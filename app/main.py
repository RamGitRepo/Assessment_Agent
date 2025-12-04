# backend/app/main.py
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from .agent import investigate_plan
from .tools import propose_make_good_invoice, apply, load_plan
from .models import DraftAction
from pydantic import BaseModel
from typing import Optional


app = FastAPI(title="Revenue Leakage Agent - Core API")

# ---- CORS middleware (add this block) ----
# In development you can allow all; in prod restrict to your frontend origin(s)
origins = [
    "http://localhost:3000",   # Next.js dev server
    "http://127.0.0.1:3000",
    "http://localhost:8000",   # if needed
    # add your deployed frontend URL(s) here e.g. "https://app.example.com"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# ---- end CORS middleware ----

class MakeGoodRequest(BaseModel):
    plan_id: str
    period_start: str
    period_end: str
    amount: float
    reason: Optional[str] = "Make-good invoice for missed billing"
    user: Optional[str] = "analyst@example.com"

@app.get("/plan/{plan_id}/investigate")
def api_investigate(plan_id: str):
    try:
        print(f"Investigating plan {plan_id}")
        res = investigate_plan(plan_id)
        print(f"Result Json: {res}")
        return res
    except KeyError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/propose/make_good")
def api_propose_makegood(req: MakeGoodRequest):
    # validate plan exists
    try:
        _ = load_plan(req.plan_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Plan not found")
    draft = propose_make_good_invoice(req.plan_id, req.amount, req.period_start, req.period_end, req.reason, created_by=req.user)
    # return draft but DO NOT auto-apply
    return {"draft": draft.dict()}

@app.post("/apply")
def api_apply(draft: DraftAction = Body(...), user: Optional[str] = "analyst@example.com"):
    # Accept a DraftAction JSON and apply it to the sandbox
    try:
        res = apply(draft, applied_by=user)
        return {"result": res.dict()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
