"""Offline synthetic dialogue comparison with pinned local GGUFs. No Android grade."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import time
import tempfile
import urllib.request
from local_candidate import WEIGHTS, metadata, matches_header, peak_mib

root=Path(__file__).resolve().parents[1]
def run():
    temp=Path(os.environ['TEMP']).resolve()
    if temp.drive.upper()!='D:' or os.environ.get('OLLAMA_NO_CLOUD')!='1':
        raise RuntimeError('D drive offline environment required')
    folder=Path(tempfile.mkdtemp(prefix='route150-',dir=temp))
    print(folder,flush=True)
    snapshot=folder/'snapshot'
    snapshot.mkdir()
    runner = (Path(__file__).with_name('service_semantics.mjs')
              if os.environ.get('ARMAN_BINDING_PROBE') == '1' else Path(__file__).with_suffix('.mjs'))
    for file in [*root.glob('*.ts'),root/'App.tsx',runner]:
        shutil.copyfile(file,snapshot/file.name)
    # Pin the bridge and wire contract alongside the model and handler.
    if runner.name == "service_semantics.mjs":
        (snapshot / "intelligence").mkdir()
        for file in (root / "intelligence").glob("*.ts"):
            shutil.copyfile(file, snapshot / "intelligence" / file.name)
        shutil.copyfile(runner.with_name("isolatedOnline.mjs"), snapshot / "isolatedOnline.mjs")
    runtime=Path(shutil.which('ollama')).parent/'lib/ollama'
    cuda=runtime/'cuda_v13'
    models=dict(WEIGHTS,base=('SmolLM2-360M-Instruct-Q4_K_M.gguf','llama',270590880,
        '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'))
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    # A changed handler can be compared on the same reference alone.
    reference=runner.name=='service_semantics.mjs' or os.environ.get('ARMAN_REFERENCE_ONLY')=='1'
    for tag in (('four',) if reference else ('base','four','eight')):
        name,_,length,pin=models[tag]
        path=(root.parents[1]/'.arman-android/models' if tag=='base' else Path('D:/AV7-build/cache/arman-candidates'))/name
        with path.open('rb') as stream:
            if path.stat().st_size!=length or hashlib.file_digest(stream,'sha256').hexdigest()!=pin:
                raise ValueError('Weights mismatch')
            stream.seek(0)
            header=metadata(stream)
        if tag!='base' and not matches_header(tag,header):
            raise ValueError('Header mismatch')
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        env=dict(os.environ,ARMAN_TALK_REV='decision-v3-outcome-raw58',ARMAN_AUDIT_DIR=str(folder),ARMAN_CANDIDATE=tag,
            GGML_BACKEND_PATH=str(cuda/'ggml-cuda.dll'),LLAMA_CACHE=str(folder/'llama-cache'),
            CUDA_CACHE_PATH=str(folder/'cuda'),PATH=os.pathsep.join([str(cuda),str(runtime),os.environ['PATH']]))
        cmd=[runtime/'llama-server.exe','--offline','--no-webui','--host','127.0.0.1','--port',str(port),
            '-m',path,'--alias',tag,'-c','2048','-np','1','-t','4','-ngl',{'base':'0','four':'99','eight':'21'}[tag]]
        if tag!='eight':
            cmd+=['--load-mode','none']
        if tag!='base':
            cmd+=['--chat-template-kwargs','{"enable_thinking":false}']
        def get(route):
            with client.open('http://127.0.0.1:'+str(port)+route,timeout=5) as res:
                return json.load(res)
        with (folder/(tag+'.log')).open('x') as log:
            start=time.monotonic()
            worker=subprocess.Popen(cmd,cwd=folder,env=env,stdout=log,stderr=log,creationflags=subprocess.CREATE_NO_WINDOW)
            try:
                while time.monotonic()-start<420 and worker.poll() is None:
                    try:
                        if get('/health').get('status')=='ok':
                            break
                    except OSError:
                        pass
                    time.sleep(2)
                else:
                    raise RuntimeError('Model unavailable')
                ms=round((time.monotonic()-start)*1000)
                template=get('/props')['chat_template']
                if hashlib.sha256(template.encode()).hexdigest()!=header['template_sha256']:
                    raise RuntimeError('Serving template mismatch')
                print(tag,'load',ms,flush=True)
                subprocess.run(['node','--experimental-strip-types',runner,str(port)],
                               env=env,cwd=root,timeout=900,check=True)
                print(tag,'peakMiB',peak_mib(worker),flush=True)
            finally:
                if worker.poll() is None:
                    worker.terminate()
                    worker.wait(timeout=15)

if __name__=='__main__':
    run()
