"""Replaces the earlier register_new_routes.py. Adds login on top of the three new features.

In your Flask app file:

    from flask_cors import CORS
    from register_new_routes import register_new_routes

    CORS(app)
    register_new_routes(app)
"""
from routes.whatif import bp as whatif_bp
from routes.fleet import bp as fleet_bp
from routes.workorders import bp as workorders_bp
from routes.auth import bp as auth_bp
from services.auth_utils import init_users, guard_all_api_routes


def register_new_routes(app):
    init_users()                 # creates users.db and the two demo accounts
    guard_all_api_routes(app)    # every /api route now needs a signed-in user
    app.register_blueprint(auth_bp)
    app.register_blueprint(whatif_bp)
    app.register_blueprint(fleet_bp)
    app.register_blueprint(workorders_bp)
