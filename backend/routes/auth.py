import re
import sqlite3
from flask import Blueprint, jsonify, request, g
from services.auth_utils import (
    create_user, find_user, verify_password, make_token, login_required,
)

bp = Blueprint("auth", __name__)
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@bp.post("/api/auth/register")
def register():
    d = request.get_json(force=True) or {}
    name = (d.get("name") or "").strip()
    email = (d.get("email") or "").strip().lower()
    password = d.get("password") or ""
    if not name:
        return jsonify(error="Enter your name."), 400
    if not EMAIL.match(email):
        return jsonify(error="Enter a valid email address."), 400
    if len(password) < 8:
        return jsonify(error="Password must be at least 8 characters."), 400
    try:
        # New accounts are always operators. An engineer account is made by an admin.
        create_user(name, email, password, "operator")
    except sqlite3.IntegrityError:
        return jsonify(error="An account with this email already exists."), 409
    user = find_user(email)
    return jsonify(token=make_token(user), user={"name": user["name"], "email": user["email"], "role": user["role"]}), 201


@bp.post("/api/auth/login")
def login():
    d = request.get_json(force=True) or {}
    user = find_user((d.get("email") or "").strip())
    if not user or not verify_password(user, d.get("password") or ""):
        return jsonify(error="Email or password is incorrect."), 401
    return jsonify(token=make_token(user), user={"name": user["name"], "email": user["email"], "role": user["role"]})


@bp.get("/api/auth/me")
@login_required()
def me():
    return jsonify(user=g.user)
