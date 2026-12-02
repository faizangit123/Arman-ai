def validate_key(value: str) -> str:
    # Treat credentials as opaque header values. AI Studio also issues dotted keys.
    value = value.strip()
    if not value or not value.isascii() or not value.isprintable() or any(c.isspace() for c in value):
        raise ValueError("Paste the complete key from Google AI Studio into Connect Gemini.")
    return value
