"""
backend/advice.py
=================
Rule-based maintenance suggestions (SmartMaintain AI extension).

The conditions below are the failure conditions documented for the AI4I 2020
dataset (Matzka, 2020) plus two patterns measured in this project's data
(tool wear >= 200 min, very high / very low torque).  Their measured failure
rates on the 10 000-row dataset are:

    temp gap < 8.6 K and speed < 1380 rpm ....... 100 % (115 rows)
    power < 3500 W or > 9000 W .................. 100 % (95 rows)
    tool wear x torque above type limit ......... 100 % (98 rows)
    tool wear >= 200 min ........................ 15.4 % (801 rows)
    torque >= 60 Nm ............................. 41.8 % (239 rows)
    torque <= 15 Nm ............................. 50.8 % (59 rows)

The dataset is synthetic, so these are *general suggestions*, never guaranteed
diagnoses.  They are shown next to the ML prediction, not instead of it.
"""
from __future__ import annotations

import math

STRAIN_LIMIT = {"L": 11000, "M": 12000, "H": 13000}  # tool wear [min] x torque [Nm]


def derived(values: dict) -> dict:
    air, proc = values["Air temperature [K]"], values["Process temperature [K]"]
    rpm, tq, wear = values["Rotational speed [rpm]"], values["Torque [Nm]"], values["Tool wear [min]"]
    return {
        "temp_gap_k": round(proc - air, 2),
        "power_w": round(tq * rpm * 2 * math.pi / 60, 1),
        "strain_minnm": round(wear * tq, 1),
        "strain_limit_minnm": STRAIN_LIMIT[values["Type"]],
    }


def rule_checks(values: dict) -> list[dict]:
    """Return every triggered condition as {id, title, severity, reason, actions}."""
    d = derived(values)
    rpm, tq, wear = values["Rotational speed [rpm]"], values["Torque [Nm]"], values["Tool wear [min]"]
    out: list[dict] = []

    if d["strain_minnm"] > d["strain_limit_minnm"]:
        out.append({
            "id": "overstrain", "severity": "critical", "title": "Overstrain condition",
            "reason": (f"Tool wear x torque is {d['strain_minnm']:.0f} min·Nm, above the "
                       f"{d['strain_limit_minnm']} min·Nm limit for type {values['Type']} machines."),
            "actions": ["Reduce the load or feed rate until the cause is inspected.",
                        "Inspect the drive train and tool holder for strain damage.",
                        "Replace or re-seat the tool if wear is high."],
        })
    if d["temp_gap_k"] < 8.6 and rpm < 1380:
        out.append({
            "id": "heat", "severity": "critical", "title": "Low cooling margin",
            "reason": (f"Process temperature is only {d['temp_gap_k']:.1f} K above air temperature "
                       f"while speed is {rpm:.0f} rpm (low)."),
            "actions": ["Check coolant flow, filters and fans.",
                        "Clear heat-exchanger or vent blockages.",
                        "Compare process temperature against a handheld probe."],
        })
    if d["power_w"] < 3500 or d["power_w"] > 9000:
        side = "below 3 500 W" if d["power_w"] < 3500 else "above 9 000 W"
        out.append({
            "id": "power", "severity": "critical", "title": "Power draw outside normal band",
            "reason": f"Torque x speed gives about {d['power_w']:.0f} W, {side}.",
            "actions": ["Inspect the power supply and motor drive.",
                        "Check for slipping couplings or belts." if d["power_w"] < 3500
                        else "Check for mechanical binding or an overloaded spindle.",
                        "Log current draw over a full cycle."],
        })
    if wear >= 200:
        out.append({
            "id": "wear", "severity": "warning", "title": "Tool wear is high",
            "reason": f"Tool wear is {wear:.0f} min. In the dataset, 15.4% of records at 200 min or more failed (3.4% overall).",
            "actions": ["Inspect the cutting tool for wear and chipping.",
                        "Plan a tool change at the next stop."],
        })
    if tq >= 60:
        out.append({
            "id": "torque_high", "severity": "warning", "title": "Torque is high",
            "reason": f"Torque is {tq:.1f} Nm. In the dataset, 41.8% of records at 60 Nm or more failed.",
            "actions": ["Check the load and material being cut.",
                        "Check lubrication and bearings."],
        })
    elif tq <= 15:
        out.append({
            "id": "torque_low", "severity": "warning", "title": "Torque is unusually low",
            "reason": f"Torque is {tq:.1f} Nm. In the dataset, 50.8% of records at 15 Nm or less failed.",
            "actions": ["Check for a slipping coupling or lost load.",
                        "Verify the torque sensor reading."],
        })
    return out


def build_suggestions(values: dict, risk_level: str, factors: list[dict]) -> dict:
    checks = rule_checks(values)
    top = [f["feature"] for f in factors if f["contribution"] > 0][:2]
    headline = {
        "high": "Schedule an inspection soon. The model puts this machine in the high-risk band.",
        "medium": "Watch this machine closely. Risk is above normal but below the alert level.",
        "low": "No action needed beyond routine maintenance.",
    }[risk_level]
    general = {
        "high": ["Book a maintenance inspection for the next available stop.",
                 "Re-check these readings after any adjustment."],
        "medium": ["Re-run the prediction at the next reading.",
                   "Keep the next scheduled inspection on the calendar."],
        "low": ["Continue routine inspections.", "Keep logging sensor readings."],
    }[risk_level]
    note = None
    if checks and risk_level == "low":
        note = ("A documented failure condition is triggered but the model scored this low. "
                "Treat the condition as the more cautious signal.")
    return {
        "headline": headline, "general_actions": general, "checks": checks,
        "model_top_drivers": top, "disagreement_note": note,
        "disclaimer": "These are general suggestions based on sensor readings, not a diagnosis.",
        "derived": derived(values),
    }
