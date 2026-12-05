"""Smoke-test a staged or installed runtime against an empty personal profile."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.parse import parse_qs, urlsplit
from urllib.error import HTTPError


def verify(runtime: Path, ui: Path):
    with tempfile.TemporaryDirectory() as data:
        env = {**os.environ, "ARMAN_DATA_DIR": data, "ARMAN_UI": str(ui)}
        env.update(GOOGLE_CLIENT_ID="local-test-client", OUTLOOK_CLIENT_ID="local-test-client")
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
                with urlopen(req, timeout=15) as response:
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
            for provider in ("google","outlook"):
                auth=json.loads(request("/api/connections/"+provider,{}))["url"]
                query=parse_qs(urlsplit(auth).query)
                redirect=urlsplit(query["redirect_uri"][0])
                assert redirect.hostname=="localhost" and redirect.port==port
                assert query["code_challenge_method"]==["S256"]
                try:
                    urlopen(redirect.geturl()+"?state="+query["state"][0]+"&error=access_denied",timeout=15)
                except HTTPError as exc:
                    assert exc.code==400 and b"cancelled" in exc.read()
                else:raise AssertionError("Cancelled OAuth request unexpectedly succeeded")
            print("Both sign-in URLs returned to the running packaged backend; cancellation reached its callback.")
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
