"""Configure this installation from a local terminal without echoing the key."""
from getpass import getpass
from pathlib import Path
import os
import tempfile

from dotenv import set_key


def configure():
    root = Path(__file__).resolve().parent
    destination = root / ".env"
    key = getpass("Paste your Google AI Studio API key (hidden), then press Enter: ").strip()
    if not key or any(ch.isspace() for ch in key):
        raise SystemExit("Enter a non-empty key without spaces. Settings were unchanged.")
    existing = destination if destination.exists() else root / ".env.example"
    with tempfile.NamedTemporaryFile(dir=root, prefix=".arman-", delete=False) as temp:
        temp.write(existing.read_bytes())
        name = temp.name
    try:
        for field, value in {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": key,
                             "GEMINI_MODEL": "gemini-3.8-flash",
                             "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash-lite"}.items():
            set_key(name, field, value)
        os.replace(name, destination)
    finally:
        Path(name).unlink(missing_ok=True)
    print("Gemini Flash configured. Restart the backend to use the key.")


if __name__ == "__main__":
    configure()
