"""
backend/app.py
==============
AICTE-2026 Problem Statement #39 — Predictive Maintenance of Industrial Machinery
SmartMaintain AI — extended Flask REST API.

Original (unchanged contract): GET /, GET /feature-info, POST /predict
Added in SmartMaintain AI:
    * risk bands (low / medium / high) with a tuned alert threshold
    * SHAP explanation of every prediction          -> backend/explain.py
    * rule-based maintenance suggestions             -> backend/advice.py
    * SQLite prediction history                      -> backend/store.py
    GET    /model-info        thresholds + metrics recomputed from the saved model
    GET    /stats             dashboard aggregates
    GET    /history           list predictions (?limit=&risk=&q=)
    GET    /history/<id>      one stored prediction ("latest" also accepted)
    DELETE /history/<id>      delete one
    DELETE /history           clear all

Usage:  python backend/app.py        (port 5000, or $PORT)
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS

import store
from advice import build_suggestions, rule_checks
from explain import Explainer

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = PROJECT_ROOT / "model"
DATA_FILE = PROJECT_ROOT / "data" / "predictive_maintenance.csv"
PRIMARY_MODEL_PATH = MODEL_DIR / "best_model.pkl"
SECONDARY_MODEL_PATH = MODEL_DIR / "failure_type_model.pkl"

# ── Risk bands (SmartMaintain AI) ─────────────────────────────────────────────
# ALERT_THRESHOLD replaces the default 0.5 cut-off.  It was chosen with 5-fold
# cross-validation on the TRAINING split only (recall 0.73 / precision 0.77 there),
# then checked once on the held-out test split.
ALERT_THRESHOLD = 0.30   # probability >= this  -> high risk (failure predicted)
WATCH_THRESHOLD = 0.10   # probability >= this  -> medium risk (watch closely)
RANDOM_STATE, TEST_SIZE = 42, 0.20

FEATURE_COLUMNS: list[str] = [
    "Type", "Air temperature [K]", "Process temperature [K]",
    "Rotational speed [rpm]", "Torque [Nm]", "Tool wear [min]",
]

FEATURE_INFO: dict[str, Any] = {
    "Type": {"type": "categorical", "valid_values": ["L", "M", "H"],
             "description": "Machine quality variant (L=Low, M=Medium, H=High)"},
    "Air temperature [K]": {"type": "numeric", "min": 295.3, "max": 304.5, "unit": "Kelvin",
                            "description": "Ambient air temperature"},
    "Process temperature [K]": {"type": "numeric", "min": 305.7, "max": 313.8, "unit": "Kelvin",
                                "description": "Process temperature"},
    "Rotational speed [rpm]": {"type": "numeric", "min": 1168, "max": 2886, "unit": "RPM",
                               "description": "Rotational speed"},
    "Torque [Nm]": {"type": "numeric", "min": 3.8, "max": 76.6, "unit": "Newton-metres",
                    "description": "Machine torque"},
    "Tool wear [min]": {"type": "numeric", "min": 0, "max": 253, "unit": "Minutes",
                        "description": "Accumulated tool wear time"},
}

app = Flask(__name__)
CORS(app)
from register_new_routes import register_new_routes

register_new_routes(app)

for p in (PRIMARY_MODEL_PATH, SECONDARY_MODEL_PATH):
    if not p.exists():
        raise FileNotFoundError(f"Model not found: {p}\nRun `python train_model.py` first.")

primary_model = joblib.load(PRIMARY_MODEL_PATH)
secondary_model = joblib.load(SECONDARY_MODEL_PATH)
explainer = Explainer(primary_model)
store.init_db()
print("Models, SHAP explainer and history database ready.")


def risk_level_for(prob: float) -> str:
    return "high" if prob >= ALERT_THRESHOLD else "medium" if prob >= WATCH_THRESHOLD else "low"


# ── Validation ────────────────────────────────────────────────────────────────
def _validate_input(data: dict) -> tuple[dict | None, str | None]:
    if not isinstance(data, dict):
        return None, "Request body must be a JSON object."
    missing = [f for f in FEATURE_COLUMNS if f not in data]
    if missing:
        return None, f"Missing required fields: {missing}"

    coerced: dict[str, Any] = {}
    type_val = str(data["Type"]).strip().upper()
    if type_val not in ("L", "M", "H"):
        return None, f"'Type' must be one of L, M, H. Got: {data['Type']!r}"
    coerced["Type"] = type_val

    numeric_fields = {
        "Air temperature [K]": (270.0, 330.0), "Process temperature [K]": (270.0, 330.0),
        "Rotational speed [rpm]": (500.0, 4000.0), "Torque [Nm]": (0.0, 200.0),
        "Tool wear [min]": (0.0, 500.0),
    }
    for field, (lo, hi) in numeric_fields.items():
        try:
            val = float(data[field])
        except (TypeError, ValueError):
            return None, f"'{field}' must be a number. Got: {data[field]!r}"
        if not (lo <= val <= hi):
            return None, f"'{field}' value {val} is outside the accepted range [{lo}, {hi}]."
        coerced[field] = val

    name = str(data.get("Machine ID", "") or "").strip()[:40]
    coerced["Machine ID"] = name or "Unnamed machine"
    return coerced, None


def _range_warnings(values: dict) -> list[str]:
    """Readings outside the training range: the model is extrapolating there."""
    out = []
    for f, info in FEATURE_INFO.items():
        if info["type"] == "numeric" and not (info["min"] <= values[f] <= info["max"]):
            out.append(f"{f} = {values[f]:g} is outside the training range "
                       f"({info['min']:g} to {info['max']:g}). Treat this prediction with extra caution.")
    return out


# ── Model metrics, recomputed from the saved model (no hard-coded numbers) ────
_model_info_cache: dict | None = None


def _compute_model_info() -> dict:
    info: dict[str, Any] = {
        "model": type(primary_model.named_steps["classifier"]).__name__,
        "alert_threshold": ALERT_THRESHOLD, "watch_threshold": WATCH_THRESHOLD,
        "metrics": None,
    }
    if not DATA_FILE.exists():
        return info
    from sklearn.metrics import f1_score, precision_score, recall_score, roc_auc_score
    from sklearn.model_selection import train_test_split
    df = pd.read_csv(DATA_FILE, sep="\t")
    _, X_te, _, y_te = train_test_split(df[FEATURE_COLUMNS], df["Target"], test_size=TEST_SIZE,
                                        stratify=df["Target"], random_state=RANDOM_STATE)
    p = primary_model.predict_proba(X_te)[:, 1]

    def at(t: float) -> dict:
        pred = p >= t
        return {
            "threshold": t, "recall": float(recall_score(y_te, pred)),
            "precision": float(precision_score(y_te, pred)),
            "f1_macro": float(f1_score(y_te, pred, average="macro")),
            "missed_failures": int(((~pred) & (y_te == 1)).sum()),
            "false_alarms": int((pred & (y_te == 0)).sum()),
            "caught_failures": int((pred & (y_te == 1)).sum()),
        }
    info["metrics"] = {
        "test_rows": int(len(y_te)), "test_failures": int(y_te.sum()),
        "roc_auc": float(roc_auc_score(y_te, p)),
        "default_threshold": at(0.5), "alert_threshold": at(ALERT_THRESHOLD),
    }
    return info


# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/")
def health_check():
    return jsonify({
        "status": "ok", "message": "SmartMaintain AI API is running.",
        "models_loaded": {"primary": PRIMARY_MODEL_PATH.name, "secondary": SECONDARY_MODEL_PATH.name},
        "endpoints": {
            "health": "GET /", "feature_info": "GET /feature-info", "predict": "POST /predict",
            "model_info": "GET /model-info", "stats": "GET /stats",
            "history": "GET /history, GET /history/<id>, DELETE /history[/<id>]",
        },
    })


@app.get("/feature-info")
def feature_info():
    return jsonify({"feature_columns": FEATURE_COLUMNS, "features": FEATURE_INFO})


@app.get("/model-info")
def model_info():
    global _model_info_cache
    if _model_info_cache is None:
        _model_info_cache = _compute_model_info()
    return jsonify(_model_info_cache)


@app.post("/predict")
def predict():
    data = request.get_json(silent=True)
    if data is None:
        return jsonify({"error": "Request body must be valid JSON."}), 400
    coerced, error = _validate_input(data)
    if error:
        return jsonify({"error": error}), 400

    row_df = pd.DataFrame([{c: coerced[c] for c in FEATURE_COLUMNS}])
    prob = float(primary_model.predict_proba(row_df)[0][1])
    level = risk_level_for(prob)
    predicted = prob >= ALERT_THRESHOLD

    ft, ft_conf = None, None
    if predicted:
        ft = str(secondary_model.predict(row_df)[0])
        ft_conf = round(float(secondary_model.predict_proba(row_df)[0].max()), 4)

    explanation = explainer.explain(row_df)
    suggestions = build_suggestions(coerced, level, explanation["factors"])

    result = {
        # original contract (Streamlit keeps working)
        "failure_predicted": predicted,
        "failure_probability": round(prob, 4),
        "failure_type": ft,
        "failure_type_probability": ft_conf,
        "message": (f"Machine failure predicted. Likely type: {ft}." if predicted
                    else "No failure predicted."),
        # SmartMaintain AI additions
        "risk_level": level,
        "thresholds": {"alert": ALERT_THRESHOLD, "watch": WATCH_THRESHOLD},
        "inputs": coerced,
        "warnings": _range_warnings(coerced),
        "explanation": explanation,
        "suggestions": suggestions,
    }
    result["id"] = store.save(coerced, result)
    return jsonify(result)


@app.get("/stats")
def stats():
    return jsonify(store.stats())


@app.get("/history")
def history():
    limit = request.args.get("limit", default=200, type=int)
    return jsonify({"items": store.list_rows(limit, request.args.get("risk"), request.args.get("q"))})


@app.get("/history/<pred_id>")
def history_one(pred_id: str):
    row = store.get_row(None if pred_id == "latest" else int(pred_id) if pred_id.isdigit() else -1)
    if row is None:
        return jsonify({"error": "No such prediction."}), 404
    return jsonify(row)


@app.delete("/history/<int:pred_id>")
def history_delete(pred_id: int):
    return (jsonify({"deleted": pred_id}) if store.delete_row(pred_id)
            else (jsonify({"error": "No such prediction."}), 404))


@app.delete("/history")
def history_clear():
    return jsonify({"deleted": store.clear_all()})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
