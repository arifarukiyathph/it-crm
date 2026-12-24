from flask import Flask
from flask_cors import CORS

from .api.health import bp as health_bp
from .config import Config
from .extensions import db


def create_app(config=Config):
    app = Flask(__name__)
    app.config.from_object(config)
    CORS(app, origins=app.config["CORS_ORIGINS"])

    # The database stays off until DATABASE_URL is set.
    if app.config.get("DATABASE_URL"):
        app.config["SQLALCHEMY_DATABASE_URI"] = app.config["DATABASE_URL"]
        db.init_app(app)

    app.register_blueprint(health_bp, url_prefix="/api")
    return app
