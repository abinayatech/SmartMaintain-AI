"""What-if simulator: change one or more readings and see the risk change."""
from flask import Blueprint, jsonify, request
from services.model_utils import failure_probability, risk_band

bp = Blueprint("whatif", __name__)

REQUIRED = ["type", "air_temp", "process_temp", "rpm", "torque", "tool_wear"]

# Range used for the sweep line chart: (min, max)
SWEEP_RANGES = {
    "air_temp": (295, 305),
    "process_temp": (305, 315),
    "rpm": (1100, 2900),
    "torque": (3, 76),
    "tool_wear": (0, 250),
}


@bp.post("/api/whatif")
def whatif():
    data = request.get_json(force=True) or {}
    missing = [k for k in REQUIRED if k not in data]
    if missing:
        return jsonify(error=f"Missing fields: {', '.join(missing)}"), 400

    prob = failure_probability([data])[0]
    result = {"probability": prob, "risk": risk_band(prob)}

    # Optional: vary one field across its range, keep the others fixed.
    sweep = data.get("sweep")
    if sweep in SWEEP_RANGES:
        lo, hi = SWEEP_RANGES[sweep]
        steps = 25
        values = [lo + (hi - lo) * i / (steps - 1) for i in range(steps)]
        rows = [{**data, sweep: v} for v in values]
        probs = failure_probability(rows)
        result["sweep"] = {
            "field": sweep,
            "points": [{"x": round(v, 2), "y": p} for v, p in zip(values, probs)],
        }
    return jsonify(result)
