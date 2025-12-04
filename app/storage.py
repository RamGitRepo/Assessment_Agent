# backend/app/storage.py
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]  # points to repo root
DATA_DIR = ROOT / "data"

def read_json(filename: str):
    path = DATA_DIR / filename
    if not path.exists():
        raise FileNotFoundError(f"Data file not found: {path}")
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def write_sandbox_file(relative_path: str, obj: Any):
    path = DATA_DIR / relative_path
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, default=str, indent=2)

def append_audit(entry: dict):
    audit_path = DATA_DIR / "sandbox" / "audit_log.json"
    audit_path.parent.mkdir(parents=True, exist_ok=True)
    if audit_path.exists():
        with open(audit_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    else:
        data = []
    data.append(entry)
    with open(audit_path, "w", encoding="utf-8") as f:
        json.dump(data, f, default=str, indent=2)
