from flask import request, session as flask_session
from flask import session as flask_session
from flask_jwt_extended import decode_token
from bson import ObjectId
import traceback

from models.message_model import (
    save_message,
    sessions_collection
)

from services.ai_service import generate_ai_response


def register_socket_events(socketio):

    @socketio.on("connect")
    def handle_connect(auth):

        try:
            if not isinstance(auth, dict):
                print("Socket connection rejected: Missing authentication.")
                return False

            token = auth.get("token")

            if not token:
                print("Socket connection rejected: Missing JWT.")
                return False

            decoded_token = decode_token(token)

            user_id = decoded_token.get("sub")

            if not user_id:
                print("Socket connection rejected: Invalid user.")
                return False

            flask_session["socket_user_id"] = str(user_id)

            print(
                "Socket.IO user connected:",
                user_id,
                "SID:",
                request.sid
            )

            return True

        except Exception as e:
            print("Socket authentication failed:", repr(e))
            traceback.print_exc()
            return False

    @socketio.on("send_message")
    def handle_send_message(data):

        try:
            user_id = flask_session.get("socket_user_id")

            if not user_id:
                return {
                    "success": False,
                    "message": "Authentication required."
                }

            if not isinstance(data, dict):
                return {
                    "success": False,
                    "message": "Invalid message data."
                }

            session_id = data.get("session_id")
            content = data.get("content")

            if not isinstance(session_id, str) or not ObjectId.is_valid(session_id):
                return {
                    "success": False,
                    "message": "Invalid session ID."
                }

            if not isinstance(content, str) or not content.strip():
                return {
                    "success": False,
                    "message": "Message cannot be empty."
                }

            content = content.strip()

            # Verify that the session belongs to this user.
            chat_session = sessions_collection.find_one({
                "_id": ObjectId(session_id),
                "user_id": user_id
            })

            if chat_session is None:
                return {
                    "success": False,
                    "message": "Chat session not found."
                }

            consultant_type = chat_session.get("consultant_type")

            if not consultant_type:
                return {
                    "success": False,
                    "message": "Consultant type not found."
                }

            # Save user message.
            user_message_id = save_message(
                user_id,
                session_id,
                "user",
                content
            )

            if user_message_id is None:
                return {
                    "success": False,
                    "message": "Unable to save your message."
                }

            # Generate AI response.
            ai_reply = generate_ai_response(
                consultant_type,
                content
            )

            if not isinstance(ai_reply, str) or not ai_reply.strip():
                return {
                    "success": False,
                    "message": "The AI service did not return a valid response."
                }

            ai_reply = ai_reply.strip()

            # Save assistant response.
            assistant_message_id = save_message(
                user_id,
                session_id,
                "assistant",
                ai_reply
            )

            if assistant_message_id is None:
                return {
                    "success": False,
                    "message": "Unable to save the assistant response."
                }

            print("Socket message processed successfully.")

            return {
                "success": True,
                "message": "Message sent successfully",

                "user_message": {
                    "id": str(user_message_id),
                    "content": content
                },

                "assistant_message": {
                    "id": str(assistant_message_id),
                    "content": ai_reply
                }
            }

        except Exception as e:

            print("SOCKET MESSAGE ERROR:", repr(e))
            traceback.print_exc()

            return {
                "success": False,
                "message": "Unable to generate AI response. Check the backend terminal."
            }

    @socketio.on("disconnect")
    def handle_disconnect(reason=None):

        print(
            "Socket.IO user disconnected:",
            request.sid,
            "Reason:",
            reason
        )
