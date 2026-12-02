
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from bson import ObjectId
from functools import wraps
from datetime import datetime
import os

from config.db import db


admin_bp = Blueprint("admin", __name__)

users_collection = db["users"]
sessions_collection = db["sessions"]
messages_collection = db["messages"]


# Convert database dates into JSON-compatible values.
def serialize_date(value):
    if isinstance(value, datetime):
        return value.isoformat()
    return value


# Only the designated administrator can access these routes.
def admin_required(function):

    @wraps(function)
    @jwt_required()
    def wrapper(*args, **kwargs):

        admin_email = os.getenv("ADMIN_EMAIL", "").strip().lower()

        if not admin_email:
            return jsonify({
                "message": "Admin account has not been configured."
            }), 503

        user_id = get_jwt_identity()

        try:
            user = users_collection.find_one(
                {"_id": ObjectId(str(user_id))},
                {"email": 1}
            )
        except Exception:
            user = None

        if not user:
            return jsonify({
                "message": "User not found."
            }), 404

        if user.get("email", "").lower() != admin_email:
            return jsonify({
                "message": "Administrator access required."
            }), 403

        return function(*args, **kwargs)

    return wrapper


# =====================================
# 1. ADMIN DASHBOARD OVERVIEW
# =====================================
@admin_bp.route("/overview", methods=["GET"])
@admin_required
def admin_overview():

    total_users = users_collection.count_documents({})
    total_sessions = sessions_collection.count_documents({})
    total_messages = messages_collection.count_documents({})

    consultant_usage = list(
        sessions_collection.aggregate([
            {
                "$group": {
                    "_id": "$consultant_type",
                    "total_sessions": {"$sum": 1}
                }
            },
            {
                "$sort": {
                    "total_sessions": -1
                }
            }
        ])
    )

    formatted_usage = [
        {
            "consultant": item["_id"],
            "total_sessions": item["total_sessions"]
        }
        for item in consultant_usage
    ]

    return jsonify({
        "message": "Admin overview loaded successfully",
        "statistics": {
            "total_users": total_users,
            "total_sessions": total_sessions,
            "total_messages": total_messages
        },
        "consultant_usage": formatted_usage
    }), 200


# =====================================
# 2. VIEW REGISTERED USERS
# =====================================
@admin_bp.route("/users", methods=["GET"])
@admin_required
def admin_users():

    try:
        limit = min(max(int(request.args.get("limit", 50)), 1), 100)
        page = max(int(request.args.get("page", 1)), 1)
    except (ValueError, TypeError):
        return jsonify({
            "message": "Invalid pagination values."
        }), 400

    skip = (page - 1) * limit

    users = users_collection.find(
        {},
        {
            "name": 1,
            "email": 1,
            "age": 1,
            "phone": 1,
            "created_at": 1
        }
    ).sort("created_at", -1).skip(skip).limit(limit)

    user_list = []

    for user in users:

        user_list.append({
            "id": str(user["_id"]),
            "name": user.get("name", ""),
            "email": user.get("email", ""),
            "age": user.get("age"),
            "phone": user.get("phone"),
            "registered_at": serialize_date(
                user.get("created_at")
            )
        })

    return jsonify({
        "message": "Users fetched successfully",
        "users": user_list,
        "page": page,
        "limit": limit,
        "total_users": users_collection.count_documents({})
    }), 200


# =====================================
# 3. VIEW RECENT USER QUESTIONS
# =====================================
@admin_bp.route("/activity", methods=["GET"])
@admin_required
def admin_activity():

    try:
        limit = min(max(int(request.args.get("limit", 50)), 1), 100)
    except (ValueError, TypeError):
        return jsonify({
            "message": "Invalid limit."
        }), 400

    recent_messages = messages_collection.find({
        "role": "user"
    }).sort("created_at", -1).limit(limit)

    activity_list = []

    for message in recent_messages:

        session = None
        user = None

        # Find the associated session.
        try:
            session_id = message.get("session_id")

            if session_id:
                session = sessions_collection.find_one({
                    "_id": ObjectId(str(session_id))
                })
        except Exception:
            session = None

        # Find the user who submitted the message.
        try:
            user = users_collection.find_one({
                "_id": ObjectId(str(message.get("user_id")))
            })
        except Exception:
            user = None

        activity_list.append({
            "user_name": user.get("name", "Unknown user") if user else "Unknown user",
            "user_email": user.get("email", "") if user else "",
            "consultant_type": (
                session.get("consultant_type", "unknown")
                if session else "unknown"
            ),
            "session_title": (
                session.get("session_title", "")
                if session else ""
            ),
            "question": message.get("content", ""),
            "submitted_at": serialize_date(
                message.get("created_at")
            )
        })

    return jsonify({
        "message": "User activity fetched successfully",
        "activity": activity_list
    }), 200
