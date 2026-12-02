
import bcrypt
from getpass import getpass
from models.user_model import users_collection


def reset_password():

    email = input("Enter your registered email: ").strip().lower()

    if not email:
        print("Email cannot be empty.")
        return

    user = users_collection.find_one({"email": email})

    if not user:
        print("No account found with this email.")
        return

    new_password = getpass("Enter your new password: ")
    confirm_password = getpass("Confirm your new password: ")

    if len(new_password) < 8:
        print("Password must contain at least 8 characters.")
        return

    if len(new_password.encode("utf-8")) > 72:
        print("Password is too long.")
        return

    if new_password != confirm_password:
        print("Passwords do not match.")
        return

    hashed_password = bcrypt.hashpw(
        new_password.encode("utf-8"),
        bcrypt.gensalt()
    )

    users_collection.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password": hashed_password.decode("utf-8")
            }
        }
    )

    print("\nPassword reset successfully!")
    print("You can now log in using your new password.")


if __name__ == "__main__":
    reset_password()

