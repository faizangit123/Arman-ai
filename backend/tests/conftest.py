import time
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from backend import main
from backend.core.llm import BaseLLMProvider, Call, Turn


class FakeProvider(BaseLLMProvider):
    def __init__(self):
        self.calls = []
        self.steps = 0

    async def step(self, history, tools, results):
        self.steps += 1
        if results or not self.calls:
            return Turn(text=results[0][1]["message"] if results else "Ready.")
        return Turn(calls=[self.calls.pop(0)])


@pytest.fixture
def client(tmp_path, monkeypatch):
    from backend.core import engine as engine_settings
    monkeypatch.setattr(engine_settings, "DATA_ROOT", tmp_path)
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(
        main, "sessions", async_sessionmaker(engine, expire_on_commit=False)
    )
    fake = FakeProvider()
    monkeypatch.setattr(main, "Gemini", lambda: fake)
    monkeypatch.setattr(main.settings, "llm_provider", "gemini")
    with TestClient(main.app) as c:
        c.fake = fake
        c.headers["X-Profile-Id"] = "1"
        yield c


def submit(client, name, args):
    client.fake.calls.append(Call(name, args))
    response = client.post("/api/commands", json={"text": "Test command"})
    assert response.status_code == 202
    return wait_run(client, response.json()["run_id"])


def wait_run(client, run_id):
    for _ in range(150):
        data = client.get("/api/workspace").json()
        run = next(r for r in data["conversations"] if r["id"] == run_id)
        if run["state"] in {"COMPLETED", "ERROR", "AWAITING_APPROVAL"}:
            return run, data
        time.sleep(0.01)
    raise AssertionError("Command did not finish")
