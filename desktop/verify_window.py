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
                        script="""(async () => {
                          const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
                          const wait = async (fn, label) => {
                            for(let n=0;n<100;n++){ const value=await fn(); if(value)return value; await sleep(150); }
                            throw Error('Missing '+label);
                          };
                          const button = text => [...document.querySelectorAll('button')].find(b=>b.innerText.trim()===text);
                          const workspace = () => fetch('/api/workspace',{headers:{'X-Profile-Id':'1'}}).then(r=>r.json());
                          const state = async () => (await workspace()).conversations.find(r=>r.command==='What time is it?');
                          button('Dismiss introduction')?.click();
                          const input = await wait(()=>document.querySelector('.dock input:not(:disabled)'), 'command field');
                          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'What time is it?');
                          input.dispatchEvent(new Event('input',{bubbles:true}));
                          (await wait(()=>document.querySelector('[aria-label="Send command"]:not(:disabled)'), 'send')).click();
                          await wait(async()=>(await state())?.state==='COMPLETED','completed clock request');
                          const more=()=>document.querySelector('.history-more');
                          (await wait(more,'history menu')).click();
                          (await wait(()=>button('Pin request'),'pin')).click();
                          await wait(async()=>(await state())?.pinned,'persisted pin');
                          document.querySelector('.history-toggle').click();
                          await wait(async()=>(await workspace()).history_hidden,'hidden history');
                          document.querySelector('.history-toggle').click();
                          (await wait(more,'restored history')).click();
                          (await wait(()=>button('Delete request'),'delete')).click();
                          (await wait(()=>button('Confirm delete'),'delete confirmation')).click();
                          await wait(async()=>!(await state()),'removed test request');
                          document.querySelector('[aria-label="Settings"]').click();
                          const routing=await wait(()=>[...document.querySelectorAll('label')].find(l=>l.innerText.startsWith('Routing'))?.querySelector('select'),'AI routing');
                          routing.value='private';
                          routing.dispatchEvent(new Event('change',{bubbles:true}));
                          (await wait(()=>button('Save AI settings'),'save AI settings')).click();
                          await wait(()=>document.body.innerText.includes('AI settings saved.'),'saved AI settings');
                          const saved=await fetch('/api/engine',{headers:{'X-Profile-Id':'1'}}).then(r=>r.json());
                          if(saved.settings.mode!=='private' || !saved.settings.zero_paid || !saved.hardware.ram_bytes)throw Error('AI settings did not persist');
                          return true;
                        })()"""
                        ws.send(json.dumps({"id":3,"method":"Runtime.evaluate","params":{
                            "expression":script,"returnByValue":True,"awaitPromise":True}}))
                        reply=json.loads(ws.recv(timeout=100))["result"]
                        if reply.get("exceptionDetails") or reply["result"].get("value") is not True:
                            raise RuntimeError(str(reply["result"].get("description","Desktop interaction check failed")))
                        print("Submitted an offline goal in the renderer, pinned it, hid/restored its history and confirmed deletion.")
                        print("Saved private routing in the AI Engine settings and confirmed the zero-paid lock and reported hardware.")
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
