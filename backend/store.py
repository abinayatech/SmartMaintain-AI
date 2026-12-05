"""
backend/store.py
================
SQLite prediction history (SmartMaintain AI extension).  Standard library only.
The database file lives in backend/history.db and is created on first use.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "history.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS predictions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at    TEXT    NOT NULL,
    machine_id    TEXT    NOT NULL,
    machine_type  TEXT    NOT NULL,
    air_temp      REAL    NOT NULL,
    process_temp  REAL    NOT NULL,
    rpm           REAL    NOT NULL,
    torque        REAL    NOT NULL,
    tool_wear     REAL    NOT NULL,
    probability   REAL    NOT NULL,
    risk_level    TEXT    NOT NULL,
    failure_predicted INTEGER NOT NULL,
    failure_type  TEXT,
    result_json   TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pred_created ON predictions(created_at);
"""


def _conn() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_db() -> None:
    with _conn() as con:
        con.executescript(SCHEMA)


def save(inputs: dict, result: dict) -> int:
    with _conn() as con:
        cur = con.execute(
            """INSERT INTO predictions (created_at, machine_id, machine_type, air_temp, process_temp,
               rpm, torque, tool_wear, probability, risk_level, failure_predicted, failure_type, result_json)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (datetime.now(timezone.utc).isoformat(timespec="seconds"), inputs["Machine ID"], inputs["Type"],
             inputs["Air temperature [K]"], inputs["Process temperature [K]"],
             inputs["Rotational speed [rpm]"], inputs["Torque [Nm]"], inputs["Tool wear [min]"],
             result["failure_probability"], result["risk_level"], int(result["failure_predicted"]),
             result["failure_type"], json.dumps(result)),
        )
        return int(cur.lastrowid)


def _row(r: sqlite3.Row, full: bool = False) -> dict:
    d = {
        "id": r["id"], "created_at": r["created_at"], "machine_id": r["machine_id"],
        "machine_type": r["machine_type"],
        "readings": {
            "Air temperature [K]": r["air_temp"], "Process temperature [K]": r["process_temp"],
            "Rotational speed [rpm]": r["rpm"], "Torque [Nm]": r["torque"], "Tool wear [min]": r["tool_wear"],
        },
        "failure_probability": r["probability"], "risk_level": r["risk_level"],
        "failure_predicted": bool(r["failure_predicted"]), "failure_type": r["failure_type"],
    }
    if full:
        d["result"] = json.loads(r["result_json"])
    return d


def list_rows(limit: int = 200, risk: str | None = None, search: str | None = None) -> list[dict]:
    sql, args = "SELECT * FROM predictions WHERE 1=1", []
    if risk in ("low", "medium", "high"):
        sql += " AND risk_level = ?"; args.append(risk)
    if search:
        sql += " AND machine_id LIKE ?"; args.append(f"%{search}%")
    sql += " ORDER BY id DESC LIMIT ?"; args.append(max(1, min(limit, 1000)))
    with _conn() as con:
        return [_row(r) for r in con.execute(sql, args)]


def get_row(pred_id: int | None = None) -> dict | None:
    """Return one stored prediction (full result included); latest if pred_id is None."""
    with _conn() as con:
        if pred_id is None:
            r = con.execute("SELECT * FROM predictions ORDER BY id DESC LIMIT 1").fetchone()
        else:
            r = con.execute("SELECT * FROM predictions WHERE id = ?", (pred_id,)).fetchone()
    return _row(r, full=True) if r else None


def delete_row(pred_id: int) -> bool:
    with _conn() as con:
        return con.execute("DELETE FROM predictions WHERE id = ?", (pred_id,)).rowcount > 0


def clear_all() -> int:
    with _conn() as con:
        return con.execute("DELETE FROM predictions").rowcount


def stats(days: int = 14) -> dict:
    with _conn() as con:
        total = con.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]
        by_risk = {k: 0 for k in ("low", "medium", "high")}
        for r in con.execute("SELECT risk_level, COUNT(*) c FROM predictions GROUP BY risk_level"):
            by_risk[r["risk_level"]] = r["c"]
        avg = con.execute("SELECT AVG(probability) FROM predictions").fetchone()[0]
        ftypes = {r["failure_type"]: r["c"] for r in con.execute(
            "SELECT failure_type, COUNT(*) c FROM predictions WHERE failure_type IS NOT NULL "
            "GROUP BY failure_type ORDER BY c DESC")}
        since = (datetime.now(timezone.utc) - timedelta(days=days - 1)).date().isoformat()
        daily_raw = {}
        for r in con.execute(
            "SELECT substr(created_at,1,10) d, risk_level, COUNT(*) c FROM predictions "
            "WHERE substr(created_at,1,10) >= ? GROUP BY d, risk_level", (since,)):
            daily_raw.setdefault(r["d"], {})[r["risk_level"]] = r["c"]
        drivers: dict[str, int] = {}
        for r in con.execute("SELECT result_json FROM predictions WHERE risk_level IN ('medium','high')"):
            facs = json.loads(r["result_json"]).get("explanation", {}).get("factors", [])
            if facs and facs[0]["contribution"] > 0:
                drivers[facs[0]["feature"]] = drivers.get(facs[0]["feature"], 0) + 1
    today = datetime.now(timezone.utc).date()
    daily = []
    for i in range(days - 1, -1, -1):
        d = (today - timedelta(days=i)).isoformat()
        c = daily_raw.get(d, {})
        daily.append({"date": d, "low": c.get("low", 0), "medium": c.get("medium", 0), "high": c.get("high", 0)})
    return {
        "total": total, "by_risk": by_risk, "average_probability": avg,
        "failure_types": ftypes, "daily": daily,
        "top_drivers": [{"feature": k, "count": v} for k, v in sorted(drivers.items(), key=lambda kv: -kv[1])],
    }
