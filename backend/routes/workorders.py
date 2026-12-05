"""Work-order generator: turn a prediction into a maintenance task with cost comparison."""
from datetime import date, timedelta
from flask import Blueprint, jsonify, request
from services.model_utils import failure_probability, risk_band
from services.cost_estimator import estimate

bp = Blueprint("workorders", __name__)

REQUIRED = ["machine", "type", "air_temp", "process_temp", "rpm", "torque", "tool_wear"]


def _tasks(d):
    tasks = ["Inspect the machine and record current readings."]
    margin = d["process_temp"] - d["air_temp"]
    power = d["torque"] * d["rpm"] * 2 * 3.14159 / 60  # watts
    if margin < 8.6:
        tasks.append("Temperature margin is low: check coolant flow, filters and heat exchangers.")
    if power < 3500 or power > 9000:
        tasks.append("Power is outside the normal range: check load and drive components.")
    if d["tool_wear"] > 200:
        tasks.append("Tool wear is high: replace the tool.")
    if d["torque"] > 60:
        tasks.append("Torque is high: check for overload or jams.")
    tasks.append("Re-check readings after the work and log the result.")
    return tasks


@bp.post("/api/workorders")
def workorder():
    d = request.get_json(force=True) or {}
    missing = [k for k in REQUIRED if k not in d]
    if missing:
        return jsonify(error=f"Missing fields: {', '.join(missing)}"), 400

    p = failure_probability([d])[0]
    band = risk_band(p)
    days = {"High": 1, "Medium": 7, "Low": 30}[band]
    priority = {"High": "Urgent", "Medium": "Normal", "Low": "Routine"}[band]
    cost = estimate(
        p,
        downtime_cost_per_hour=d.get("downtime_cost_per_hour"),
        expected_downtime_hours=d.get("expected_downtime_hours"),
        maintenance_cost=d.get("maintenance_cost"),
    )
    return jsonify(
        machine=d["machine"],
        created=date.today().isoformat(),
        due=(date.today() + timedelta(days=days)).isoformat(),
        priority=priority,
        risk=band,
        probability=p,
        tasks=_tasks(d),
        cost=cost,
    )
