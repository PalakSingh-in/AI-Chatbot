
import re
import requests

from services.consultant_prompts import (
    get_consultant_prompt,
    CONSULTANT_CONFIG
)

OLLAMA_URL = "http://127.0.0.1:11434/api/chat"
MODEL_NAME = "smollm2:360m"


# Keywords used for basic consultant topic validation
CONSULTANT_KEYWORDS = {
    "finance": [
        "money", "finance", "financial", "budget", "budgeting",
        "saving", "savings", "investment", "investing", "debt",
        "loan", "bank", "banking", "interest", "tax", "expenses",
        "income", "stock market", "mutual fund", "insurance"
    ],

    "education": [
        "education", "college", "university", "school", "admission",
        "course", "degree", "academic", "study", "learning",
        "subject", "class", "student", "syllabus"
    ],

    "medical": [
        "health", "medical", "doctor", "hospital", "medicine",
        "symptom", "disease", "illness", "infection", "healthcare",
        "blood pressure", "fever", "diagnosis", "treatment"
    ],

    "technology": [
        "technology", "computer", "programming", "python", "java",
        "javascript", "coding", "software", "hardware", "website",
        "application", "app", "database", "server", "debug",
        "internet", "network", "flask", "mongodb", "api"
    ],

    "career": [
        "career", "profession", "job", "occupation", "resume",
        "cv", "professional", "workplace", "career path",
        "career options", "career growth", "skills"
    ],

    "exam_preparation": [
        "exam", "examination", "test preparation", "revision",
        "mock test", "practice questions", "study schedule",
        "time management", "competitive exam", "question paper"
    ],

    "scholarship": [
        "scholarship", "stipend", "educational funding",
        "financial aid", "scholarship application", "scholarship eligibility",
        "grant", "tuition assistance"
    ],

    "study_abroad": [
        "study abroad", "foreign university", "international university",
        "overseas education", "student visa", "study visa",
        "international admission", "abroad studies"
    ],

    "research": [
        "research", "methodology", "literature review",
        "data collection", "research paper", "hypothesis",
        "research question", "survey", "academic writing",
        "research ethics"
    ],

    "language_learning": [
        "language", "grammar", "vocabulary", "pronunciation",
        "english speaking", "translation", "fluency",
        "learn english", "learn hindi", "speaking practice"
    ],

    "job_interview": [
        "interview", "interview questions", "mock interview",
        "interview preparation", "interview answers",
        "hr round", "technical interview"
    ],

    "business": [
        "business", "management", "business plan", "operations",
        "customer service", "customers", "organization",
        "business strategy", "company", "sales"
    ],

    "entrepreneurship": [
        "entrepreneur", "entrepreneurship", "startup",
        "start a business", "business idea", "new venture",
        "founder", "startup idea", "business validation"
    ],

    "digital_marketing": [
        "digital marketing", "seo", "social media marketing",
        "content marketing", "online advertising", "campaign",
        "marketing analytics", "instagram marketing",
        "search engine optimization"
    ],

    "human_resources": [
        "human resources", "hr", "recruitment", "hiring",
        "employee", "employees", "onboarding",
        "performance management", "workplace policy",
        "employee relations"
    ],

    "freelancing": [
        "freelancing", "freelancer", "freelance",
        "freelance platform", "client", "proposal",
        "portfolio", "freelance pricing", "remote freelance work"
    ],

    "mental_wellness": [
        "mental wellness", "mental wellbeing", "stress",
        "mindfulness", "emotional wellbeing", "relaxation",
        "motivation", "emotional health", "healthy routine"
    ],

    "nutrition": [
        "nutrition", "nutrients", "food", "diet",
        "balanced meal", "healthy eating", "protein",
        "vitamins", "minerals", "carbohydrates",
        "fibre", "fiber", "food groups"
    ],

    "legal_info": [
        "legal", "law", "lawyer", "rights", "constitution",
        "court", "legal procedure", "legal notice",
        "contract", "legal information", "legislation"
    ],

    "travel": [
        "travel", "trip", "tourism", "destination",
        "itinerary", "hotel", "flight", "train journey",
        "accommodation", "tourist place", "vacation"
    ]
}


def is_greeting(message):
    greetings = {
        "hi", "hello", "hey", "good morning",
        "good afternoon", "good evening", "thanks",
        "thank you", "bye", "goodbye"
    }

    return message.strip().lower() in greetings


def is_relevant_question(consultant_type, user_message):

    consultant_type = str(consultant_type or "").strip().lower()
    consultant_type = consultant_type.replace("-", "_").replace(" ", "_")

    if consultant_type not in CONSULTANT_CONFIG:
        return False

    if is_greeting(user_message):
        return True

    message = user_message.lower()
    message = re.sub(r"[^a-z0-9\s]", " ", message)
    message = re.sub(r"\s+", " ", message).strip()

    keywords = CONSULTANT_KEYWORDS.get(consultant_type, [])

    for keyword in keywords:
        if keyword in message:
            return True

    return False


def generate_ai_response(consultant_type, user_message):

    consultant_type = str(consultant_type or "").strip().lower()
    consultant_type = consultant_type.replace("-", "_").replace(" ", "_")

    if consultant_type not in CONSULTANT_CONFIG:
        return "Please select a valid consultant before asking a question."

    consultant = CONSULTANT_CONFIG[consultant_type]
    consultant_title = consultant["title"]
    consultant_scope = consultant["scope"]

    # Check the question before calling Ollama
    if not is_relevant_question(consultant_type, user_message):

        return (
            f"I am your {consultant_title}. "
            f"I can help you with {consultant_scope}. "
            "Your question appears to be outside my area of expertise. "
            "Please ask me something related to my field."
        )

    system_prompt = get_consultant_prompt(consultant_type)

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {
                "role": "system",
                "content": system_prompt
            },
            {
                "role": "user",
                "content": user_message
            }
        ],
        "stream": False,
        "keep_alive": "30m",
        "options": {
            "num_predict": 500,
            "num_ctx": 2048,
            "temperature": 0.7
        }
    }

    response = requests.post(
        OLLAMA_URL,
        json=payload,
        timeout=(10, 180)
    )

    response.raise_for_status()

    result = response.json()

    assistant_reply = result.get("message", {}).get("content", "")

    if not assistant_reply.strip():
        raise ValueError("Ollama returned an empty response.")

    return assistant_reply.strip()
