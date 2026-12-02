
from config.db import db
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId
import bcrypt

# Users collection
users_collection = db["users"]


# Create a new user
def create_user(name, email, password):

    existing_user = users_collection.find_one({
        "email": email
    })

    if existing_user:
        return None

    hashed_password = bcrypt.hashpw(
        password.encode("utf-8"),
        bcrypt.gensalt()
    )

    user = {
        "name": name,
        "email": email,
        "password": hashed_password.decode("utf-8"),
        "age": None,
        "phone": None,
        "created_at": datetime.now(timezone.utc)
    }

    result = users_collection.insert_one(user)

    return str(result.inserted_id)


# Find user by email
def find_user_by_email(email):

    return users_collection.find_one({
        "email": email
    })


# Find user by MongoDB ID
def find_user_by_id(user_id):

    try:
        return users_collection.find_one({
            "_id": ObjectId(str(user_id))
        })

    except (InvalidId, TypeError, ValueError):
        return None


# Update user profile
def update_user_profile(user_id, updates):

    try:
        object_id = ObjectId(str(user_id))

    except (InvalidId, TypeError, ValueError):
        return None

    allowed_fields = {
        "name",
        "age",
        "phone"
    }

    safe_updates = {
        key: value
        for key, value in updates.items()
        if key in allowed_fields
    }

    if not safe_updates:
        return find_user_by_id(user_id)

    safe_updates["updated_at"] = datetime.now(timezone.utc)

    result = users_collection.update_one(
        {"_id": object_id},
        {"$set": safe_updates}
    )

    if result.matched_count == 0:
        return None

    return find_user_by_id(user_id)
