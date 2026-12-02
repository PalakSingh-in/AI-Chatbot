
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId

from models.session_model import (
    create_session,
    get_user_sessions,
    update_session_title,
    session_belongs_to_user,
    delete_session,
    CONSULTANT_TYPES
)

from models.message_model import delete_session_messages


# Create session blueprint
session_bp = Blueprint("sessions", __name__)


# =====================================
# 1. CREATE A NEW CONSULTANT CHAT
# =====================================
@session_bp.route("/sessions", methods=["POST"])
@jwt_required()
def new_session():

    user_id = get_jwt_identity()

    data = request.get_json(silent=True) or {}

    consultant_type = data.get("consultant_type")
    session_title = data.get("session_title", "New Chat")

    if consultant_type not in CONSULTANT_TYPES:
        return jsonify({
            "message": "Invalid consultant type",
            "available_consultants": CONSULTANT_TYPES
        }), 400

    if not isinstance(session_title, str):
        return jsonify({
            "message": "Session title must be text"
        }), 400

    session_title = session_title.strip()

    if not session_title:
        session_title = "New Chat"

    if len(session_title) > 100:
        return jsonify({
            "message": "Session title cannot exceed 100 characters"
        }), 400

    session_id = create_session(
        user_id,
        consultant_type,
        session_title
    )

    return jsonify({
        "message": "Consultant chat created successfully",
        "session_id": session_id,
        "consultant_type": consultant_type,
        "session_title": session_title
    }), 201


# =====================================
# 2. GET ALL USER CHAT SESSIONS
# =====================================
@session_bp.route("/sessions", methods=["GET"])
@jwt_required()
def all_sessions():

    user_id = get_jwt_identity()

    sessions = get_user_sessions(user_id)

    session_list = []

    for session in sessions:

        session_list.append({
            "session_id": str(session["_id"]),
            "consultant_type": session["consultant_type"],
            "session_title": session["session_title"],
            "created_at": session["created_at"].isoformat(),
            "updated_at": session["updated_at"].isoformat()
        })

    return jsonify({
        "message": "Chat sessions fetched successfully",
        "sessions": session_list
    }), 200


# =====================================
# 3. UPDATE CHAT SESSION TITLE
# =====================================
@session_bp.route(
    "/sessions/<session_id>",
    methods=["PATCH"]
)
@jwt_required()
def rename_session(session_id):

    user_id = get_jwt_identity()

    data = request.get_json(silent=True) or {}

    new_title = data.get("session_title")

    if not isinstance(new_title, str) or not new_title.strip():
        return jsonify({
            "message": "A valid session title is required"
        }), 400

    new_title = new_title.strip()

    if len(new_title) > 100:
        return jsonify({
            "message": "Session title cannot exceed 100 characters"
        }), 400

    updated = update_session_title(
        user_id,
        session_id,
        new_title
    )

    if not updated:
        return jsonify({
            "message": "Session not found"
        }), 404

    return jsonify({
        "message": "Chat session title updated successfully",
        "session_title": new_title
    }), 200


# =====================================
# 4. DELETE CHAT HISTORY
# =====================================
@session_bp.route(
    "/sessions/<session_id>",
    methods=["DELETE"]
)
@jwt_required()
def remove_session(session_id):

    user_id = get_jwt_identity()

    if not ObjectId.is_valid(session_id):
        return jsonify({
            "message": "Invalid session ID"
        }), 400

    # Confirm that this conversation belongs to the user.
    if not session_belongs_to_user(user_id, session_id):
        return jsonify({
            "message": "Chat session not found"
        }), 404

    try:
        # Delete messages associated with this conversation.
        deleted_messages = delete_session_messages(
            user_id,
            session_id
        )

        if deleted_messages is None:
            return jsonify({
                "message": "Could not delete chat messages"
            }), 500

        # Delete the conversation itself.
        deleted = delete_session(
            user_id,
            session_id
        )

        if not deleted:
            return jsonify({
                "message": "Chat session could not be deleted"
            }), 404

        return jsonify({
            "message": "Chat history deleted successfully",
            "session_id": session_id,
            "deleted_messages": deleted_messages
        }), 200

    except Exception:
        return jsonify({
            "message": "An error occurred while deleting chat history"
        }), 500
