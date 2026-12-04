import base64
import os

WINDOWS_PREFIX = "dpapi:v1:"


def protect_key(key: str) -> str:
    key = validate_key(key)
    if os.name != "nt":
        return key
    try:
        import win32crypt
        blob = win32crypt.CryptProtectData(key.encode("ascii"), "Arman Gemini", None, None, None, 1)
    except (ImportError, OSError) as exc:
        raise ValueError("Windows credential protection is unavailable.") from exc
    return WINDOWS_PREFIX + base64.b64encode(blob).decode("ascii")


def read_key(value: str) -> str:
    if not value.startswith(WINDOWS_PREFIX):
        return value
    try:
        import win32crypt
        blob = base64.b64decode(value[len(WINDOWS_PREFIX):], validate=True)
        return win32crypt.CryptUnprotectData(blob, None, None, None, 1)[1].decode("ascii")
    except Exception:
        # An unreadable credential must not stop the local-only assistant.
        return ""


def validate_key(value: str) -> str:
    # Treat credentials as opaque header values. AI Studio also issues dotted keys.
    value = value.strip()
    if not value or not value.isascii() or not value.isprintable() or any(c.isspace() for c in value):
        raise ValueError("Paste the complete key from Google AI Studio into Connect Gemini.")
    return value
