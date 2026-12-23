"""Compare installed GGUFs on synthetic tasks. No pairing, public endpoint or download."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time
import urllib.request
import urllib.error


def run():
    root = Path(__file__).resolve().parents[3]
    scratch = Path(os.environ["TEMP"]).resolve() / "int-engine"
    if scratch.drive.upper() != "D:" or os.environ.get("OLLAMA_NO_CLOUD") != "1":
        raise RuntimeError("Use the isolated D profile with cloud disabled.")
    scratch.mkdir(exist_ok=True)
    cache = Path(os.environ["OLLAMA_MODELS"]).resolve()
    if cache.drive.upper() != "D:":
        raise RuntimeError("Use the D model cache")
    manifest = json.loads((cache/"manifests/registry.ollama.ai/library/qwen3/8b").read_text())
    layer = next(r for r in manifest["layers"] if r["mediaType"].endswith(".model"))
    candidate = cache/"blobs"/layer["digest"].replace(":","-")
    baseline = root/".arman-android/models/SmolLM2-360M-Instruct-Q4_K_M.gguf"
    runtime = Path(shutil.which("ollama")).parent/"lib/ollama"
    os.environ.update(LLAMA_CACHE=str(scratch/"llama-cache"),CUDA_CACHE_PATH=str(scratch/"cuda"),
                      GGML_BACKEND_PATH=str(runtime))
    cases=json.loads(subprocess.check_output(["node","--experimental-strip-types",str(Path(__file__).with_name("intelligenceEvaluation.mjs"))]))
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    results=[]
    for name,model,layers in [("SmolLM2-360M",baseline,0),("Qwen3-8B",candidate,18)]:
        result={"model":name,"outputs":[]}
        results.append(result)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1",0))
            port=sock.getsockname()[1]
        url=f"http://127.0.0.1:{port}"
        with (scratch/(name+".log")).open("w") as log:
            command=[runtime/"llama-server.exe","--offline","--no-webui","--host","127.0.0.1","--port",str(port),
                "-m",model,"-c","1536","-t","4","-np","1","-ngl",str(layers),
                "--chat-template-kwargs",'{"enable_thinking":false}']
            if not layers:
                command.extend(["--device","none"])
            started=time.monotonic()
            process=subprocess.Popen(command,cwd=scratch,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
            try:
                while time.monotonic()-started<180:
                    if process.poll() is not None:
                        raise RuntimeError("runner exited")
                    try:
                        with client.open(url+"/health",timeout=2) as response:
                            if json.load(response).get("status")=="ok":
                                break
                    except OSError:
                        time.sleep(2)
                else:
                    raise TimeoutError("model startup")
                result["load_ms"]=round((time.monotonic()-started)*1000)
                for case in cases:
                    start=time.monotonic()
                    data=dict(messages=case["messages"],temperature=0,max_tokens=120,stream=False,
                              response_format={"type":"json_schema","json_schema":{"name":"plan","strict":True,"schema":case["format"]}})
                    req=urllib.request.Request(url+"/v1/chat/completions",data=json.dumps(data).encode(),
                                               headers={"Content-Type":"application/json"})
                    with client.open(req,timeout=100) as response:
                        payload=json.load(response)
                    elapsed=round((time.monotonic()-start)*1000)
                    result["outputs"].append({"raw":payload["choices"][0]["message"]["content"],"ms":elapsed})
                    print(name,len(result["outputs"]),elapsed,flush=True)
            except (OSError,RuntimeError,KeyError,ValueError) as error:
                result["error"]=str(error)[:120]
                print(name,result["error"],flush=True)
            finally:
                if process.poll() is None:
                    process.terminate()
                    process.wait(timeout=12)
                (scratch/"direct-results.json").write_text(json.dumps(results))


if __name__=="__main__":
    run()
