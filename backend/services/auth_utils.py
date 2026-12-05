"""Login helpers: users in SQLite, hashed passwords, signed tokens.
Uses only Flask's own libraries (werkzeug + itsdangerous), so nothing extra to install."""
import os
import sqlite3
from functools import wraps
from pathlib import Path

from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

DB_PATH = Path(__file__).resolve().parents[1] / "users.db"
# Set a real secret in production:  set SECRET_KEY=some-long-random-text
SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-change-me")
TOKEN_HOURS = 8
ROLES = ("operator", "engineer")

_serializer = URLSafeTimedSerializer(SECRET_KEY, salt="smartmaintain-auth")


def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_users():
    with db() as con:
        con.execute(
            """CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'operator'
            )"""
        )
        # Demo accounts so you can log in during a presentation.
        # Delete these two lines before any real deployment.
        _seed(con, "Demo Engineer", "engineer@demo.com", "Demo@1234", "engineer")
        _seed(con, "Demo Operator", "operator@demo.com", "Demo@1234", "operator")


def _seed(con, name, email, password, role):
    if not con.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
        con.execute(
            "INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)",
            (name, email, generate_password_hash(password), role),
        )


def create_user(name, email, password, role="operator"):
    with db() as con:
        con.execute(
            "INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)",
            (name, email.lower(), generate_password_hash(password), role),
        )


def find_user(email):
    with db() as con:
        return con.execute("SELECT * FROM users WHERE email=?", (email.lower(),)).fetchone()


def verify_password(user, password):
    return check_password_hash(user["password_hash"], password)


def make_token(user):
    return _serializer.dumps({"id": user["id"], "role": user["role"], "name": user["name"], "email": user["email"]})


def read_token(token):
    try:
        return _serializer.loads(token, max_age=TOKEN_HOURS * 3600)
    except (BadSignature, SignatureExpired):
        return None


def _current_user():
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return read_token(header[7:])
    return None


def login_required(role=None):
    """Decorator for a single route. Use role='engineer' for engineer-only."""
    def wrap(fn):
        @wraps(fn)
        def inner(*a, **kw):
            user = _current_user()
            if not user:
                return jsonify(error="Please sign in."), 401
            if role and user["role"] != role:
                return jsonify(error="Your role cannot do this."), 403
            g.user = user
            return fn(*a, **kw)
        return inner
    return wrap


# Paths that stay public.
PUBLIC_PREFIXES = ("/api/auth/", "/api/fleet/template")


def guard_all_api_routes(app):
    """Protect every /api route (including your existing ones) without editing them.
    Operators can read and predict. Only engineers can delete."""
    @app.before_request
    def _guard():
        if request.method == "OPTIONS" or not request.path.startswith("/api/"):
            return None
        if request.path.startswith(PUBLIC_PREFIXES):
            return None
        user = _current_user()
        if not user:
            return jsonify(error="Please sign in."), 401
        if request.method == "DELETE" and user["role"] != "engineer":
            return jsonify(error="Only engineers can delete records."), 403
        g.user = user
        return None
