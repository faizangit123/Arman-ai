"""Configure this installation from a local terminal without echoing the key."""
import argparse
import sys
from getpass import getpass
from pathlib import Path
import os
import tempfile

from dotenv import set_key

if __package__:
    from .core.key import validate_key
else:
    from core.key import validate_key


def configure(from_stdin=False):
    root = Path(__file__).resolve().parent
    destination = root / ".env"
    raw = sys.stdin.read() if from_stdin else getpass("Paste the Google AI Studio key (hidden), then press Enter: ")
    try:
        key = validate_key(raw.strip())
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stdin", action="store_true", help="Read the key from a local pipe")
    configure(parser.parse_args().stdin)
