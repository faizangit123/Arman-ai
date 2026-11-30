from backend.main import app


def test_voice_unavailable_is_recoverable(client, monkeypatch):
    def fail(path):
        raise ImportError("voice extra absent")

    monkeypatch.setattr(app.state.voice, "transcribe", fail)
    assert (
        client.post("/api/voice", files={"file": ("voice.webm", b"sample")}).status_code
        == 503
    )
    assert client.get("/api/workspace").is_success
    assert (
        client.post("/api/voice", files={"file": ("empty.wav", b"")}).status_code == 422
    )
