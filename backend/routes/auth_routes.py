
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity
)
from models.user_model import (
    create_user,
    find_user_by_email,
    find_user_by_id,
    update_user_profile
)
import bcrypt
import re

# Create authentication blueprint
auth_bp = Blueprint("auth", __name__)


# Format user information safely
def format_user(user):

    return {
        "id": str(user["_id"]),
        "name": user.get("name", ""),
        "email": user.get("email", ""),
        "age": user.get("age"),
        "phone": user.get("phone")
    }


# =====================================
# 1. USER REGISTRATION API
# =====================================
@auth_bp.route("/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")

    if not all([name, email, password]):
        return jsonify({
            "message": "All fields are required"
        }), 400

    if not isinstance(name, str) or not isinstance(email, str):
        return jsonify({
            "message": "Name and email must be text"
        }), 400

    if not isinstance(password, str):
        return jsonify({
            "message": "Invalid password"
        }), 400

    name = name.strip()
    email = email.strip().lower()

    if not name or not email:
        return jsonify({
            "message": "Name and email cannot be empty"
        }), 400

    if len(password) < 8:
        return jsonify({
            "message": "Password must be at least 8 characters"
        }), 400

    if len(password.encode("utf-8")) > 72:
        return jsonify({
            "message": "Password is too long"
        }), 400

    user_id = create_user(name, email, password)

    if user_id is None:
        return jsonify({
            "message": "Email already registered"
        }), 409

    return jsonify({
        "message": "Registration successful",
        "user_id": user_id
    }), 201


# =====================================
# 2. USER LOGIN API
# =====================================
@auth_bp.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "message": "Email and password are required"
        }), 400

    email = email.strip().lower()

    user = find_user_by_email(email)

    if user is None:
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    stored_password = user["password"].encode("utf-8")

    if not bcrypt.checkpw(
        password.encode("utf-8"),
        stored_password
    ):
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    access_token = create_access_token(
        identity=str(user["_id"])
    )

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": format_user(user)
    }), 200


# =====================================
# 3. GET USER PROFILE API
# =====================================
@auth_bp.route("/profile", methods=["GET"])
@jwt_required()
def profile():

    user_id = get_jwt_identity()

    user = find_user_by_id(user_id)

    if user is None:
        return jsonify({
            "message": "User not found"
        }), 404

    return jsonify({
        "message": "Profile fetched successfully",
        "user": format_user(user)
    }), 200


# =====================================
# 4. UPDATE USER PROFILE API
# =====================================
@auth_bp.route("/profile", methods=["PATCH"])
@jwt_required()
def edit_profile():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Invalid profile data"
        }), 400

    if "email" in data or "password" in data:
        return jsonify({
            "message": "Email and password cannot be changed here"
        }), 400

    updates = {}

    # Update name
    if "name" in data:

        name = data["name"]

        if not isinstance(name, str) or not name.strip():
            return jsonify({
                "message": "Name cannot be empty"
            }), 400

        if len(name.strip()) > 80:
            return jsonify({
                "message": "Name is too long"
            }), 400

        updates["name"] = name.strip()

    # Update optional age
    if "age" in data:

        age = data["age"]

        if age is None or age == "":
            updates["age"] = None

        else:
            if isinstance(age, bool):
                return jsonify({
                    "message": "Please enter a valid age"
                }), 400

            if isinstance(age, str) and age.strip().isdigit():
                age = int(age.strip())

            if not isinstance(age, int) or not 1 <= age <= 120:
                return jsonify({
                    "message": "Age must be between 1 and 120"
                }), 400

            updates["age"] = age

    # Update optional phone number
    if "phone" in data:

        phone = data["phone"]

        if phone is None or phone == "":
            updates["phone"] = None

        else:
            if not isinstance(phone, str):
                return jsonify({
                    "message": "Phone number must be text"
                }), 400

            phone = phone.strip()

            if phone == "":
                updates["phone"] = None

            else:
                allowed_format = re.fullmatch(
                    r"[0-9+\-() ]{7,24}",
                    phone
                )

                digit_count = len(re.sub(r"\D", "", phone))

                if not allowed_format or not 7 <= digit_count <= 15:
                    return jsonify({
                        "message": "Please enter a valid phone number"
                    }), 400

                updates["phone"] = phone

    if not updates:
        return jsonify({
            "message": "No profile changes provided"
        }), 400

    user_id = get_jwt_identity()

    updated_user = update_user_profile(
        user_id,
        updates
    )

    if updated_user is None:
        return jsonify({
            "message": "User not found"
        }), 404

    return jsonify({
        "message": "Profile updated successfully",
        "user": format_user(updated_user)
    }), 200
