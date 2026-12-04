"""Smoke-test a staged or installed runtime against an empty personal profile."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen


def verify(runtime: Path, ui: Path):
    with tempfile.TemporaryDirectory() as data:
        env = {**os.environ, "ARMAN_DATA_DIR": data, "ARMAN_UI": str(ui)}
        process = subprocess.Popen(
            [runtime / "python/python.exe", "-m", "server"], cwd=runtime,
            env=env, stdout=subprocess.PIPE, text=True,
        )
        try:
            port = int(process.stdout.readline())
            origin = f"http://127.0.0.1:{port}"
            def request(path, body=None):
                payload = json.dumps(body).encode() if body is not None else None
                req = Request(origin + path, data=payload, headers={
                    "Content-Type": "application/json", "X-Profile-Id": "1",
                    "Origin": origin,
                })
                with urlopen(req, timeout=3) as response:
                    return response.read()
            for attempt in range(60):
                try:
                    if json.loads(request("/api/health"))["status"] == "ok":
                        break
                except OSError:
                    if process.poll() is not None or attempt == 59:
                        raise
                    time.sleep(0.25)
            assert b'id="root"' in request("/")
            result = json.loads(request("/api/commands", {"text": "What time is it?"}))
            for _ in range(80):
                runs = json.loads(request("/api/workspace"))["conversations"]
                row = next((r for r in runs if r["id"] == result["run_id"]), None)
                if row and row["state"] == "COMPLETED":
                    print("Packaged UI, migrations, backend and offline goal passed:", row["response"])
                    return
                time.sleep(0.2)
            raise RuntimeError("The offline time request did not complete.")
        finally:
            process.terminate()
            process.wait(timeout=15)


if __name__ == "__main__":
    verify(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve())
