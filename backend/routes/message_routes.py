import traceback

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId

from models.message_model import (
    save_message,
    get_messages,
    sessions_collection
)

from services.ai_service import generate_ai_response

message_bp = Blueprint("messages", __name__)

@message_bp.route("/sessions/<session_id>/messages", methods=["POST"])
@jwt_required()
def send_message(session_id):

    try:
        user_id = get_jwt_identity()
        data = request.get_json()

        if not data or "content" not in data:
            return jsonify({"message": "Message content is required"}), 400

        content = data["content"].strip()

        if not content:
            return jsonify({"message": "Message cannot be empty"}), 400

        if not ObjectId.is_valid(session_id):
            return jsonify({"message": "Invalid session ID"}), 400

        session = sessions_collection.find_one({
            "_id": ObjectId(session_id),
            "user_id": user_id
        })

        if session is None:
            return jsonify({"message": "Chat session not found"}), 404

        user_message_id = save_message(
            user_id, session_id, "user", content
        )

        if user_message_id is None:
            return jsonify({"message": "Unable to save user message"}), 500

        ai_reply = generate_ai_response(
            session["consultant_type"],
            content
        )

        assistant_message_id = save_message(
            user_id, session_id, "assistant", ai_reply
        )

        if assistant_message_id is None:
            return jsonify({"message": "Unable to save assistant message"}), 500

        return jsonify({
            "message": "Message sent successfully",
            "user_message": {
                "id": user_message_id,
                "content": content
            },
            "assistant_message": {
                "id": assistant_message_id,
                "content": ai_reply
            }
        }), 200

    except Exception as e:
        print("AI ERROR:", repr(e))
        traceback.print_exc()

        return jsonify({
            "message": "Unable to generate AI response. Please check your API configuration."
        }), 500

@message_bp.route("/sessions/<session_id>/messages", methods=["GET"])
@jwt_required()
def chat_history(session_id):

    try:
        user_id = get_jwt_identity()

        if not ObjectId.is_valid(session_id):
            return jsonify({"message": "Invalid session ID"}), 400

        session = sessions_collection.find_one({
            "_id": ObjectId(session_id),
            "user_id": user_id
        })

        if session is None:
            return jsonify({"message": "Chat session not found"}), 404

        messages = get_messages(user_id, session_id)

        result = []

        for msg in messages:
            result.append({
                "id": str(msg["_id"]),
                "role": msg["role"],
                "content": msg["content"],
                "created_at": msg["created_at"].isoformat()
            })

        return jsonify({"messages": result}), 200

    except Exception as e:
        print("HISTORY ERROR:", repr(e))
        traceback.print_exc()

        return jsonify({
            "message": "Unable to fetch chat history"
        }), 500