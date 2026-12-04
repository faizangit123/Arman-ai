"""Inspect the actual packaged Electron renderer using a fresh test profile."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
from websockets.sync.client import connect

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
    flags = subprocess.STARTUPINFO()
    flags.dwFlags = subprocess.STARTF_USESHOWWINDOW
    process = subprocess.Popen([sys.argv[1], f"--user-data-dir={profile}", "--remote-debugging-port=0",
                                "--remote-debugging-address=127.0.0.1"], startupinfo=flags)
    browser = None
    try:
        for _ in range(160):
            try:
                port, path = (Path(profile)/"DevToolsActivePort").read_text().splitlines()[:2]
                browser = f"ws://127.0.0.1:{port}{path}"
                pages = json.load(urlopen(f"http://127.0.0.1:{port}/json/list", timeout=2))
                page = next(p for p in pages if p["type"]=="page" and p["url"].startswith("http://127.0.0.1:"))
                with connect(page["webSocketDebuggerUrl"]) as ws:
                    ws.send(json.dumps({"id":1,"method":"Runtime.evaluate","params":{
                        "expression":"document.querySelector('#root')?.innerText || ''","returnByValue":True}}))
                    visible = json.loads(ws.recv(timeout=4))["result"]["result"]["value"]
                    if "How can I help" in visible:
                        print("Packaged Electron opened", page["title"], "and rendered the assistant workspace.")
                        break
            except (OSError, ValueError, KeyError, StopIteration):
                pass
            if process.poll() is not None:
                raise RuntimeError("The test application closed before rendering.")
            time.sleep(1)
        else:
            raise TimeoutError("Packaged renderer did not show the assistant within the startup window.")
    finally:
        if browser:
            try:
                with connect(browser) as ws:
                    ws.send(json.dumps({"id":2,"method":"Browser.close"}))
            except OSError:
                pass
        try:
            process.wait(8)
        except subprocess.TimeoutExpired:
            process.terminate()
