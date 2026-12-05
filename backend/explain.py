"""
backend/explain.py
==================
SHAP explanations for the primary Gradient Boosting pipeline (SmartMaintain AI extension).

shap.TreeExplainer works in log-odds space: base value + sum(contributions) = the
model's raw score, and sigmoid(raw score) = failure probability.  The three one-hot
columns for `Type` are merged back into a single "Type" factor.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import shap

# Median of each sensor in the 10 000-row dataset, shown as the "typical" value.
TYPICAL = {
    "Air temperature [K]": 300.1, "Process temperature [K]": 310.1,
    "Rotational speed [rpm]": 1503.0, "Torque [Nm]": 40.1, "Tool wear [min]": 108.0,
}
UNITS = {"Air temperature [K]": "K", "Process temperature [K]": "K",
         "Rotational speed [rpm]": "rpm", "Torque [Nm]": "Nm", "Tool wear [min]": "min"}
SHORT = {"Air temperature [K]": "Air temperature", "Process temperature [K]": "Process temperature",
         "Rotational speed [rpm]": "Rotational speed", "Torque [Nm]": "Torque",
         "Tool wear [min]": "Tool wear", "Type": "Machine type"}


class Explainer:
    def __init__(self, pipeline):
        self.pre = pipeline.named_steps["preprocessor"]
        self.clf = pipeline.named_steps["classifier"]
        self.names = list(self.pre.get_feature_names_out())
        self.tree = shap.TreeExplainer(self.clf)
        self.base = float(np.ravel(self.tree.expected_value)[0])

    def explain(self, row_df: pd.DataFrame) -> dict:
        z = self.pre.transform(row_df)
        sv = np.asarray(self.tree.shap_values(z))[0]
        merged: dict[str, float] = {}
        for name, v in zip(self.names, sv):
            key = "Type" if name.startswith("cat__Type") else name.split("__", 1)[1]
            merged[key] = merged.get(key, 0.0) + float(v)
        factors = []
        for feat, c in merged.items():
            val = row_df.iloc[0][feat]
            if feat == "Type":
                text = f"Machine type {val}."
                shown = str(val)
            else:
                typ, unit = TYPICAL[feat], UNITS[feat]
                rel = "above" if val > typ else "below" if val < typ else "at"
                shown = f"{val:g} {unit}"
                text = f"{SHORT[feat]} of {val:g} {unit} is {rel} the typical {typ:g} {unit}."
            direction = "raises" if c > 0.05 else "lowers" if c < -0.05 else "neutral"
            if direction != "neutral":
                text += f" This {direction} the predicted risk."
            factors.append({"feature": feat, "label": SHORT[feat], "value": shown,
                            "contribution": round(c, 4), "direction": direction, "text": text})
        factors.sort(key=lambda f: -abs(f["contribution"]))
        raw = self.base + sum(merged.values())
        return {
            "method": "SHAP TreeExplainer (log-odds)",
            "base_value": round(self.base, 4),
            "base_probability": round(1 / (1 + np.exp(-self.base)), 4),
            "raw_score": round(float(raw), 4),
            "factors": factors,
        }
