
from config.db import db
from datetime import datetime, timezone
from bson import ObjectId

# MongoDB collections
sessions_collection = db["sessions"]

# Available consultants
CONSULTANT_TYPES = [
    "finance",
    "education",
    "medical",
    "technology",
    "career",
    "exam_preparation",
    "scholarship",
    "study_abroad",
    "research",
    "language_learning",
    "job_interview",
    "business",
    "entrepreneurship",
    "digital_marketing",
    "human_resources",
    "freelancing",
    "mental_wellness",
    "nutrition",
    "legal_info",
    "travel"
]


# Create a new consultant chat session
def create_session(
    user_id,
    consultant_type,
    session_title="New Chat"
):

    now = datetime.now(timezone.utc)

    session = {
        "user_id": user_id,
        "consultant_type": consultant_type,
        "session_title": session_title,
        "created_at": now,
        "updated_at": now
    }

    result = sessions_collection.insert_one(session)

    return str(result.inserted_id)


# Get all sessions belonging to a user
def get_user_sessions(user_id):

    sessions = sessions_collection.find(
        {"user_id": user_id}
    ).sort("updated_at", -1)

    return list(sessions)


# Update a session title
def update_session_title(
    user_id,
    session_id,
    new_title
):

    if not ObjectId.is_valid(session_id):
        return False

    result = sessions_collection.update_one(
        {
            "_id": ObjectId(session_id),
            "user_id": user_id
        },
        {
            "$set": {
                "session_title": new_title,
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )

    return result.matched_count > 0


# Check whether session belongs to user
def session_belongs_to_user(user_id, session_id):

    if not ObjectId.is_valid(session_id):
        return False

    session = sessions_collection.find_one({
        "_id": ObjectId(session_id),
        "user_id": user_id
    })

    return session is not None


# Delete one particular session
def delete_session(user_id, session_id):

    if not ObjectId.is_valid(session_id):
        return False

    result = sessions_collection.delete_one({
        "_id": ObjectId(session_id),
        "user_id": user_id
    })

    return result.deleted_count == 1
