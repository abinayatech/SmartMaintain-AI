"""Shared helpers: load the trained model and turn sensor readings into a risk."""
from pathlib import Path
import joblib
import pandas as pd

MODEL_PATH = Path(__file__).resolve().parents[2] / "model" / "best_model.pkl"

# Column names of the AI4I 2020 dataset.
# If your model was trained with different or extra columns, change FEATURES
# and build_frame() so they match your train_model.py exactly.
FEATURES = [
    "Type",
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]",
]

_model = None


def get_model():
    global _model
    if _model is None:
        _model = joblib.load(MODEL_PATH)
    return _model


def build_frame(rows):
    """rows: list of dicts with keys type, air_temp, process_temp, rpm, torque, tool_wear."""
    return pd.DataFrame(
        [
            {
                "Type": r["type"],
                "Air temperature [K]": float(r["air_temp"]),
                "Process temperature [K]": float(r["process_temp"]),
                "Rotational speed [rpm]": float(r["rpm"]),
                "Torque [Nm]": float(r["torque"]),
                "Tool wear [min]": float(r["tool_wear"]),
            }
            for r in rows
        ],
        columns=FEATURES,
    )


def failure_probability(rows):
    """Return a list of failure probabilities (0 to 1), one per row."""
    return [float(p) for p in get_model().predict_proba(build_frame(rows))[:, 1]]


def risk_band(p):
    if p >= 0.60:
        return "High"
    if p >= 0.30:
        return "Medium"
    return "Low"
