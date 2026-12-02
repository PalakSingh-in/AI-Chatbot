
from config.db import db
from datetime import datetime, timezone
from bson import ObjectId

# MongoDB collections
messages_collection = db["messages"]
sessions_collection = db["sessions"]


# Save a new chat message
def save_message(user_id, session_id, role, content):

    if not ObjectId.is_valid(session_id):
        return None

    session = sessions_collection.find_one({
        "_id": ObjectId(session_id),
        "user_id": user_id
    })

    if session is None:
        return None

    message = {
        "user_id": user_id,
        "session_id": session_id,
        "role": role,
        "content": content,
        "created_at": datetime.now(timezone.utc)
    }

    result = messages_collection.insert_one(message)

    sessions_collection.update_one(
        {
            "_id": ObjectId(session_id),
            "user_id": user_id
        },
        {
            "$set": {
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )

    return str(result.inserted_id)


# Get all messages of a particular user's conversation
def get_messages(user_id, session_id):

    if not ObjectId.is_valid(session_id):
        return []

    messages = messages_collection.find({
        "user_id": user_id,
        "session_id": session_id
    }).sort("created_at", 1)

    return list(messages)


# Get recent messages
def get_recent_messages(user_id, session_id, limit=10):

    if not ObjectId.is_valid(session_id):
        return []

    messages = messages_collection.find({
        "user_id": user_id,
        "session_id": session_id
    }).sort("created_at", -1).limit(limit)

    return list(reversed(list(messages)))


# Delete all messages belonging to one conversation
def delete_session_messages(user_id, session_id):

    if not ObjectId.is_valid(session_id):
        return None

    result = messages_collection.delete_many({
        "user_id": user_id,
        "session_id": session_id
    })

    return result.deleted_count
