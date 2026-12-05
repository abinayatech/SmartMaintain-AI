"""Compare the expected cost of doing nothing with the cost of maintenance.
All figures are editable assumptions, not real data."""

DEFAULTS = {
    "downtime_cost_per_hour": 5000.0,   # lost production per hour
    "expected_downtime_hours": 8.0,     # if the machine fails unplanned
    "maintenance_cost": 1500.0,         # planned inspection and repair
}


def estimate(prob, **overrides):
    c = {**DEFAULTS, **{k: float(v) for k, v in overrides.items() if v is not None}}
    failure_cost = c["downtime_cost_per_hour"] * c["expected_downtime_hours"]
    expected_loss = prob * failure_cost
    return {
        "expected_loss_if_ignored": round(expected_loss, 2),
        "maintenance_cost": round(c["maintenance_cost"], 2),
        "unplanned_failure_cost": round(failure_cost, 2),
        "recommend_maintenance": expected_loss > c["maintenance_cost"],
        "net_saving": round(expected_loss - c["maintenance_cost"], 2),
    }
