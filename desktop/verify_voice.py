"""Run with the packaged interpreter, passing its runtime directory and a known WAV."""
import os
import sys
import tempfile
from pathlib import Path

runtime, recording = map(Path, sys.argv[1:])
sys.path.insert(0, str(runtime.resolve()))
os.environ["HF_HUB_OFFLINE"] = "1"

def offline(event, args):
    if event == "socket.connect" and isinstance(args[1], tuple) and args[1][0] not in {"127.0.0.1","::1"}:
        raise RuntimeError("Offline verification blocks outbound connections")

sys.addaudithook(offline)
with tempfile.TemporaryDirectory() as profile:
    os.environ["ARMAN_DATA_DIR"] = profile
    from fastapi.testclient import TestClient
    from backend.main import app
    with TestClient(app) as client, recording.open("rb") as audio:
        result = client.post("/api/voice", headers={"X-Profile-Id":"1"},
                             files={"file":("recording.wav",audio,"audio/wav")})
        result.raise_for_status()
        text = result.json()["text"].lower()
        assert all(word in text for word in ("milk","tomorrow","morning")), text
        print("Offline recording transcribed:", text)
