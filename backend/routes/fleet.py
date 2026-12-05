"""Fleet upload: one CSV with many machines, ranked from highest to lowest risk."""
import io
import pandas as pd
from flask import Blueprint, jsonify, request, Response
from services.model_utils import failure_probability, risk_band

bp = Blueprint("fleet", __name__)

COLUMNS = ["machine", "type", "air_temp", "process_temp", "rpm", "torque", "tool_wear"]


@bp.get("/api/fleet/template")
def template():
    sample = (
        "machine,type,air_temp,process_temp,rpm,torque,tool_wear\n"
        "Furnace A,M,302.5,311.0,1320,47.9,95\n"
        "Pump 2,L,298.1,308.6,1500,40.2,20\n"
    )
    return Response(
        sample,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=fleet_template.csv"},
    )


@bp.post("/api/fleet")
def fleet():
    file = request.files.get("file")
    if file is None:
        return jsonify(error="Upload a CSV file in the 'file' field."), 400
    try:
        df = pd.read_csv(io.BytesIO(file.read()))
    except Exception:
        return jsonify(error="Could not read the file as CSV."), 400

    df.columns = [c.strip().lower() for c in df.columns]
    missing = [c for c in COLUMNS if c not in df.columns]
    if missing:
        return jsonify(error=f"Missing columns: {', '.join(missing)}"), 400
    if len(df) > 5000:
        return jsonify(error="Please upload 5000 machines or fewer."), 400

    probs = failure_probability(df.to_dict("records"))
    out = [
        {
            "machine": str(row["machine"]),
            "probability": p,
            "risk": risk_band(p),
        }
        for row, p in zip(df.to_dict("records"), probs)
    ]
    out.sort(key=lambda r: r["probability"], reverse=True)
    for i, r in enumerate(out, start=1):
        r["rank"] = i
    summary = {b: sum(1 for r in out if r["risk"] == b) for b in ("High", "Medium", "Low")}
    return jsonify(summary=summary, machines=out)
