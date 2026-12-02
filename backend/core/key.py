import re


def validate_key(value: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise ValueError(
            "The Gemini key contains an unexpected character. Copy the key again "
            "from Google AI Studio, rerun backend/setup_gemini.py, and restart the backend."
        )
    return value
