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


def fingerprint():
    import hashlib
    source=Path(__file__).resolve().parent.parent
    return {path.name:hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(source.glob('*.ts*')) if path.suffix in ('.ts','.tsx')}


def run():
    root = Path(__file__).resolve().parents[3]
    scratch = Path(os.environ["TEMP"]).resolve() / "int-engine"
    if scratch.drive.upper() != "D:" or os.environ.get("OLLAMA_NO_CLOUD") != "1":
        raise RuntimeError("Use the isolated D profile with cloud disabled.")
    scratch=scratch/("talk-"+os.environ["ARMAN_TALK_REV"])
    if os.environ["ARMAN_TALK_REV"] in {"decision-v3-role-check","decision-v3-reviews","decision-v3-meaning","decision-v3-meaning-registers","decision-v3-meaning-context","decision-v3-meaning-scope","decision-v3-meaning-isolated","decision-v3-meaning-focus","decision-v3-meaning-cost","decision-v3-meaning-turns","decision-v3-meaning-boundary","decision-v3-meaning-sequence","decision-v3-meaning-accuracy","decision-v3-meaning-evidence","decision-v3-meaning-transfer","decision-v3-meaning-continuation","decision-v3-meaning-dialogue","decision-v3-meaning-bilingual","decision-v3-meaning-contrast","decision-v3-meaning-execution","decision-v3-meaning-scoped"} and (scratch/"direct-results.json").exists():
        scratch=scratch.with_name(scratch.name+"-"+str(time.time_ns()))
    if os.environ.get('ARMAN_WORDING_PROBE') == '1':
        scratch=scratch.with_name('wording-regression-'+str(time.time_ns()))
    print(scratch,flush=True)
    scratch.mkdir(exist_ok=True)
    cache = Path(os.environ["OLLAMA_MODELS"]).resolve()
    if cache.drive.upper() != "D:":
        raise RuntimeError("Use the D model cache")
    baseline = root/".arman-android/models/SmolLM2-360M-Instruct-Q4_K_M.gguf"
    runtime = Path(shutil.which("ollama")).parent/"lib/ollama"
    os.environ.update(LLAMA_CACHE=str(scratch/"llama-cache"),CUDA_CACHE_PATH=str(scratch/"cuda"),
                      GGML_BACKEND_PATH=str(runtime))
    live = os.environ["ARMAN_TALK_REV"] == "live"
    paired = os.environ["ARMAN_TALK_REV"].startswith("decision-")
    meaning=os.environ["ARMAN_TALK_REV"] in {"decision-v3-meaning","decision-v3-meaning-registers","decision-v3-meaning-context","decision-v3-meaning-scope","decision-v3-meaning-isolated","decision-v3-meaning-focus","decision-v3-meaning-cost","decision-v3-meaning-turns","decision-v3-meaning-boundary","decision-v3-meaning-sequence","decision-v3-meaning-accuracy","decision-v3-meaning-evidence","decision-v3-meaning-transfer","decision-v3-meaning-continuation","decision-v3-meaning-dialogue","decision-v3-meaning-bilingual","decision-v3-meaning-contrast","decision-v3-meaning-execution","decision-v3-meaning-scoped"}
    outcomes=os.environ['ARMAN_TALK_REV'] in {'decision-v3-outcome-probe','decision-v3-outcome-roles','decision-v3-outcome-delivery','decision-v3-outcome-units','decision-v3-outcome-paired','decision-v3-outcome-spans','decision-v3-outcome-transfer','decision-v3-outcome-agreement','decision-v3-outcome-inflection','decision-v3-outcome-concord','decision-v3-outcome-reasoning','decision-v3-outcome-continuity','decision-v3-outcome-perspective','decision-v3-outcome-retention','decision-v3-outcome-alignment','decision-v3-outcome-scope','decision-v3-outcome-source','decision-v3-outcome-junction','decision-v3-outcome-bridge','decision-v3-outcome-anchors','decision-v3-outcome-polarity','decision-v3-outcome-voices','decision-v3-outcome-rolespanel','decision-v3-outcome-journal','decision-v3-outcome-handover','decision-v3-outcome-kinship','decision-v3-outcome-exchange','decision-v3-outcome-attribution','decision-v3-outcome-referencepanel','decision-v3-outcome-boundpanel','decision-v3-outcome-resolvepanel','decision-v3-outcome-roles49','decision-v3-outcome-scoped50','decision-v3-outcome-discourse51','decision-v3-outcome-source52','decision-v3-outcome-method53','decision-v3-outcome-intent54','decision-v3-outcome-witness55','decision-v3-outcome-role56'}
    # One same-source retry for an interrupted diagnostic. Its longer
    # outer watchdog cannot extend a planner, voice or individual HTTP budget.
    retry = os.getenv('ARMAN_RUNNER_RETRY') == '1'
    if retry:
        if os.environ['ARMAN_TALK_REV'] != 'decision-v3-outcome-role56':
            raise ValueError('Unknown comparison retry')
        [failed]=json.loads((scratch/'direct-results.json').read_text())
        if (failed.get('outputs') != [] or failed.get('source_sha256')!=fingerprint()
                or failed.get('model')!='Qwen3-4B' or not failed.get('load_ms')):
            raise ValueError('Expected an interrupted matching handler trial')
        scratch=scratch.with_name(scratch.name+'-retry')
        scratch.mkdir(exist_ok=False)
        print(scratch,flush=True)
    if outcomes and (scratch/'Qwen3-4B.log').exists() and not (scratch/'direct-results.json').exists():
        # Keep a terminated worker's evidence. Never overwrite a scored run
        # or launch another recovery automatically.
        if os.environ.get('ARMAN_INTERRUPTED_PROBE') != '1' or (scratch/'interrupted.log').exists():
            raise ValueError('Check the unfinished outcome probe')
        shutil.copyfile(scratch/'Qwen3-4B.log', scratch/'interrupted.log')
    if outcomes and (scratch/'direct-results.json').exists():
        raise ValueError('Use a fresh outcome fixture')
    roles=os.environ['ARMAN_TALK_REV']=='decision-v3-role-check'
    if roles and (scratch/'direct-results.json').exists():
        raise ValueError('Use a fresh output location for the role diagnostic')
    reviews=outcomes or roles or meaning or os.environ["ARMAN_TALK_REV"]=="decision-v3-reviews"
    script = "replyScore.mjs" if reviews else "decisionScore.mjs" if paired else "talkEvaluation.mjs"
    audit=os.environ["ARMAN_TALK_REV"]=="decision-v3-audit"
    cases=[] if live or outcomes or meaning or roles else json.loads(subprocess.check_output(["node","--experimental-strip-types",str(Path(__file__).with_name(script))]))
    if audit:
        frozen=Path(os.environ['ARMAN_FROZEN']).resolve()
        if frozen.drive.upper()!='D:' or not frozen.name.startswith('arman-frozen-'):
            raise RuntimeError('Use the source snapshot on D')
        cases=json.loads(subprocess.check_output(['node','--experimental-strip-types',str(frozen/'verification/decisionScore.mjs')],
                          env=dict(os.environ,ARMAN_TALK_REV='decision-v2')))
        cases+=json.loads(subprocess.check_output(['node','--experimental-strip-types',str(Path(__file__).with_name('replyScore.mjs'))]))
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    results=[]
    models=[("SmolLM2-360M",baseline,0)]
    integrity_ms = {}
    if paired:
        import hashlib
        candidate = Path("D:/AV7-build/cache/arman-candidates/qwen2.5-0.5b-instruct-q4_k_m.gguf")
        if not reviews:
            with candidate.open("rb") as f:
                if hashlib.file_digest(f,"sha256").hexdigest() != "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db":
                    raise RuntimeError("Candidate digest mismatch")
            models.append(("Qwen2.5-0.5B",candidate,0))
        if os.environ["ARMAN_TALK_REV"].startswith("decision-v3"):
            four=candidate.with_name("Qwen3-4B-Q4_K_M.gguf")
            verifying=time.monotonic()
            with four.open("rb") as f:
                if hashlib.file_digest(f,"sha256").hexdigest()!="7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5":
                    raise RuntimeError("4B digest mismatch")
            integrity_ms['Qwen3-4B']=round((time.monotonic()-verifying)*1000)
            print('Pinned Qwen3 integrity ms',integrity_ms['Qwen3-4B'],flush=True)
            models.insert(0,("Qwen3-4B",four,99))
    if os.environ.get('ARMAN_WORDING_PROBE') == '1':
        if not meaning or models[0][0] != 'Qwen3-4B':
            raise RuntimeError('Wording probe requires local Qwen3')
        models = models[:1]
    if (audit or reviews) and not meaning:
        models=models[:1]
    # One explicit workstation-only recovery for a failed mapped load.
    # Keep the same inference and grading budgets and a separate artifact.
    buffered = meaning and os.getenv("ARMAN_QWEN_BUFFERED_RETRY") == "1"
    if buffered:
        models = [entry for entry in models if entry[0] == "Qwen3-4B"]
    for name,model,layers in models:
        result={"model":name,"outputs":[]}
        if name in integrity_ms:
            # Hashing precedes the server and is not part of model load or
            # the 8 s wording budget. Keep all three measurements separate.
            result["integrity_ms"]=integrity_ms[name]
        if outcomes:
            result["source_sha256"]=fingerprint()
        results.append(result)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1",0))
            port=sock.getsockname()[1]
        url=f"http://127.0.0.1:{port}"
        with (scratch/(name+".log")).open("w") as log:
            command=[runtime/"llama-server.exe","--offline","--no-webui","--host","127.0.0.1","--port",str(port),
                "-m",model,"-c","2048" if paired else "1536","-t","4","-np","1","-ngl",str(layers),
                "--chat-template-kwargs",'{"enable_thinking":false}']
            if outcomes or buffered or (name=="Qwen3-4B" and os.environ["ARMAN_TALK_REV"]=="decision-v3-meaning-scoped"):
                command.extend(["--load-mode","none"])
                result["loader"]="buffered"
            if not layers:
                command.extend(["--device","none"])
            env=os.environ.copy()
            if layers:
                cuda=runtime/"cuda_v13"
                env.update(GGML_BACKEND_PATH=str(cuda/"ggml-cuda.dll"),PATH=os.pathsep.join([str(cuda),str(runtime),env["PATH"]]))
            started=time.monotonic()
            process=subprocess.Popen(command,env=env,cwd=scratch,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
            try:
                while time.monotonic()-started<(420 if reviews else 180):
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
                print(name,'server ready ms',result['load_ms'],flush=True)
                if meaning or roles or outcomes:
                    replay=Path(__file__).with_name('roleAudit.mjs' if roles else 'meaningAudit.mjs')
                    observed=subprocess.check_output(['node','--experimental-strip-types',str(replay),str(port),str(result["load_ms"])],
                                                     cwd=root,timeout=720 if retry else 360)
                    decoded = json.loads(observed)
                    if isinstance(decoded, dict):
                        if (os.environ['ARMAN_TALK_REV'] not in {'decision-v3-meaning-bilingual','decision-v3-meaning-contrast','decision-v3-meaning-execution'} or
                                set(decoded) != {'results','regressions'} or len(decoded['regressions']) != 5):
                            raise ValueError('Unmatched diagnostic controls')
                        result['exposed_controls'] = decoded['regressions']
                        decoded = decoded['results']
                    if outcomes and result['source_sha256']!=fingerprint():
                        result['error']='Compared source changed during inference'
                        print(name,result['error'],flush=True)
                        continue
                    result['outputs'] = decoded
                    print(name,len(result['outputs']),flush=True)
                if live:
                    subprocess.run(["node","--experimental-strip-types",str(Path(__file__).with_name("livePlanner.mjs")),str(port)],
                                   cwd=root,check=True,timeout=90)
                for case in cases:
                    start=time.monotonic()
                    if "format" not in case:
                        data=dict(messages=case["messages"],temperature=case["temperature"],max_tokens=108,stream=False)
                    else:
                        data=dict(messages=case["messages"],temperature=0,max_tokens=64 if paired else 156,stream=False,
                              response_format={"type":"json_schema","json_schema":{"name":"plan","strict":True,"schema":case["format"]}})
                    req=urllib.request.Request(url+"/v1/chat/completions",data=json.dumps(data).encode(),
                                               headers={"Content-Type":"application/json"})
                    with client.open(req,timeout=100) as response:
                        payload=json.load(response)
                    elapsed=round((time.monotonic()-start)*1000)
                    result["outputs"].append({"raw":payload["choices"][0]["message"]["content"],"ms":elapsed})
                    print(name,len(result["outputs"]),elapsed,flush=True)
            except subprocess.TimeoutExpired:
                result['error']='Outer diagnostic timeout. No score.'
                raise
            except (OSError,RuntimeError,KeyError,ValueError) as error:
                result["error"]=str(error)[:120]
                print(name,result["error"],flush=True)
            finally:
                if 'load_ms' not in result:
                    result["failed_load_ms"]=round((time.monotonic()-started)*1000)
                if process.poll() is None:
                    process.terminate()
                    process.wait(timeout=12)
                (scratch/"direct-results.json").write_text(json.dumps(results))


if __name__=="__main__":
    run()
