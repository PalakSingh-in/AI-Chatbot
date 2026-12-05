from flask import jsonify
from flask import Flask, render_template
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_socketio import SocketIO
from dotenv import load_dotenv
import os

from config.db import test_connection

from routes.auth_routes import auth_bp
from routes.session_routes import session_bp
from routes.message_routes import message_bp
from routes.admin_routes import admin_bp
from routes.socket_events import register_socket_events


load_dotenv()

app = Flask(__name__)

CORS(
    app,
    resources={r"/api/*": {
        "origins": [
            "http://localhost:3000",
            "http://127.0.0.1:3000"
        ]
    }}
)

# JWT Configuration
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")

if not app.config["JWT_SECRET_KEY"]:
    raise ValueError("JWT_SECRET_KEY is missing from .env")

jwt = JWTManager(app)

# Socket.IO Configuration
socketio = SocketIO(
    app,
    cors_allowed_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    async_mode="threading",
    manage_session=True
)

# IMPORTANT: Register Socket.IO event handlers
register_socket_events(socketio)

# Authentication routes
app.register_blueprint(
    auth_bp,
    url_prefix="/api/auth"
)

# Chat session routes
app.register_blueprint(
    session_bp,
    url_prefix="/api/chat"
)

# Chat message routes
app.register_blueprint(
    message_bp,
    url_prefix="/api/chat"
)

# Admin dashboard routes
app.register_blueprint(
    admin_bp,
    url_prefix="/api/admin"
)


@app.route("/")
def home():
    return jsonify({
        "message": "AI Chatbot backend is running!"
    }), 200


if __name__ == "__main__":

    test_connection()

    socketio.run(
        app,
        host="127.0.0.1",
        port=5000,
        debug=True,
        use_reloader=False,
        allow_unsafe_werkzeug=True
    )
