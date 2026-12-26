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
def paired_blocks(tag, matched):
    """Reverse order halfway on one resident server."""
    if not matched:
        return [(False, -1, -1)]
    return [((tag == "four") ^ bool(block) ^ bool(position), block, position)
            for block in (0, 1) for position in (0, 1)]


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
        if os.environ.get("ARMAN_RETENTION") == "1":
            runner=runner.with_name("publicConversation.mjs" if os.environ.get("ARMAN_PUBLIC_DIALOGUE")=="1" else "retention.mjs")
            shutil.copyfile(runner,snapshot/runner.name)
    runtime=Path(shutil.which('ollama')).parent/'lib/ollama'
    cuda=runtime/'cuda_v13'
    models=dict(WEIGHTS,base=('SmolLM2-360M-Instruct-Q4_K_M.gguf','llama',270590880,
        '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'))
    client=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    # A changed handler can be compared on the same reference alone.
    reference=runner.name in ('service_semantics.mjs','retention.mjs') or os.environ.get('ARMAN_REFERENCE_ONLY')=='1'
    comparison=runner.name=='service_semantics.mjs' and os.environ.get('ARMAN_COMPARE_MULTILINGUAL')=='1'
    short=runner.name=='service_semantics.mjs' and os.environ.get('ARMAN_SHORT_RECOVERY')=='1'
    if (comparison or short) and os.environ.get('ARMAN_INCLUDE_190')=='1':
        baseline=folder/'revision190'
        (baseline/'intelligence').mkdir(parents=True)
        # Only committed production modules, loaded by the same isolated
        # synthetic ports. The harness never materializes any account data.
        for file in ('intelligence/freeOnline.ts','intelligence/androidOnline.ts','onDevice.ts'):
            content=subprocess.check_output(['git','show','90f5b02:mobile/personal/'+file],cwd=root)
            (baseline/file).write_bytes(content)
    else:
        baseline=None
    if runner.name=='service_semantics.mjs':
        subprocess.run(['node','--experimental-strip-types','--input-type=module','-e',
                        "import {session} from './verification/isolatedOnline.mjs';session()"],
                       env=os.environ,cwd=root,timeout=30,check=True)
    for tag in (('four','2507') if comparison else ('four',) if reference else ('base','four','eight')):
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
        output=folder/tag if comparison or short else folder
        if comparison or short:
            output.mkdir()
        env=dict(os.environ,ARMAN_TALK_REV='decision-v3-outcome-raw58',ARMAN_AUDIT_DIR=str(output),ARMAN_CANDIDATE=tag,
            GGML_BACKEND_PATH=str(cuda/'ggml-cuda.dll'),LLAMA_CACHE=str(folder/'llama-cache'),
            CUDA_CACHE_PATH=str(folder/'cuda'),PATH=os.pathsep.join([str(cuda),str(runtime),os.environ['PATH']]))
        cmd=[runtime/'llama-server.exe','--offline','--no-webui','--host','127.0.0.1','--port',str(port),
            '-m',path,'--alias',tag,'-c','2048','-np','1','-t','4','-ngl',{'base':'0','four':'99','2507':'99','eight':'21'}[tag]]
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
                for original, block, position in paired_blocks(tag, baseline is not None):
                    arm=output
                    if original:
                        arm=baseline/tag
                        arm.mkdir(exist_ok=block == 1)
                    trial=dict(env,ARMAN_AUDIT_DIR=str(arm),ARMAN_FROZEN_190='1' if original else '0',
                               ARMAN_PANEL_BLOCK=str(block),ARMAN_PANEL_POSITION=str(position))
                    print(tag,'revision190' if original else 'working',flush=True)
                    subprocess.run(['node','--experimental-strip-types',runner,str(port)],
                                   env=trial,cwd=root,timeout=900,check=True)
                print(tag,'peakMiB',peak_mib(worker),flush=True)
            finally:
                if worker.poll() is None:
                    worker.terminate()
                    worker.wait(timeout=15)

if __name__=='__main__':
    run()
