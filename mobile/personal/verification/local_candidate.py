"""Workstation-only, digest-pinned comparison on synthetic, closed-port turns.
No downloads, private history, phone profiles or application settings.
"""
import argparse
import ctypes
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import struct
import subprocess
import time
import urllib.request

if __package__:
    from .talk_inference import fingerprint
else:
    from talk_inference import fingerprint

WEIGHTS = {
    '2507': ('Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 'qwen3', 2497281120,
             '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'),
    'phi4mini': ('microsoft_Phi-4-mini-instruct-Q4_K_M.gguf', 'phi3', 2491874688,
                 '01999f17c39cc3074afae5e9c539bc82d45f2dd7faa3917c66cbef76fce8c0c2'),
}


# Pinned from the independently digest-checked GGUFs. Reports must carry
# the same tokenizer, quantization and exact served template as the file.
HEADERS = {
    '2507': (151936,398,'c979e0e71a3e21b8f208e6ab120d5cb29327885f29d2a8b18fda67a723798e18'),
    'phi4mini': (200064,196,'febf589225c9728ab791f52e8897d7607a823d45368f0a4c92fa68997b40cce9'),
}


def matches_header(tag, info):
    if tag not in WEIGHTS or not isinstance(info,dict):
        return False
    vocab, tensors, template = HEADERS[tag]
    return info == dict(architecture=WEIGHTS[tag][1], quant='Q4_K_M', tokenizer='gpt2',
                        vocab=vocab, tensors=tensors, template_sha256=template)


def metadata(stream):
    """Read only the model header after pin verification. Never run remote code."""
    def unpack(fmt):
        return struct.unpack('<'+fmt, stream.read(struct.calcsize('<'+fmt)))[0]

    def string():
        n = unpack('Q')
        if n > 2**23:
            raise ValueError('Oversized metadata')
        return stream.read(n).decode('utf8', errors='replace')

    def read(code):
        if code == 8:
            return string()
        if code == 9:
            subtype, n = unpack('I'), unpack('Q')
            if n > 2000000 or subtype == 9:
                raise ValueError('Unsupported header')
            for _ in range(n):
                read(subtype)
            return n
        return unpack('Bb'[code] if code < 2 else
                      {2:'H',3:'h',4:'I',5:'i',6:'f',7:'?',10:'Q',11:'q',12:'d'}[code])

    if stream.read(4) != b'GGUF' or unpack('I') != 3:
        raise ValueError('Expected GGUF v3')
    tensors, count = unpack('Q'), unpack('Q')
    if count > 4096 or not tensors:
        raise ValueError('Invalid header')
    fields = {}
    for _ in range(count):
        key = string()
        fields[key] = read(unpack('I'))
    template = fields['tokenizer.chat_template']
    if not template or not fields['tokenizer.ggml.tokens'] or fields['general.file_type'] != 15:
        raise ValueError('Missing tokenizer, template or Q4_K_M')
    return dict(architecture=fields['general.architecture'], quant='Q4_K_M',
                tokenizer=fields['tokenizer.ggml.model'], vocab=fields['tokenizer.ggml.tokens'],
                template_sha256=hashlib.sha256(template.encode()).hexdigest(), tensors=tensors)


def peak_mib(process):
    from ctypes import wintypes as w
    class Counters(ctypes.Structure):
        _fields_ = [('cb',w.DWORD),('faults',w.DWORD),('peak',ctypes.c_size_t),
                    ('rest',ctypes.c_size_t*7)]
    stats = Counters()
    stats.cb = ctypes.sizeof(stats)
    ok = ctypes.windll.psapi.GetProcessMemoryInfo(w.HANDLE(int(process._handle)),
                                                ctypes.byref(stats),stats.cb)
    return round(stats.peak/1048576,1) if ok else None


def run(tag):
    name, _, length, pin = WEIGHTS[tag]
    scratch = Path(os.environ['TEMP']).resolve()
    if scratch.drive.upper() != 'D:' or os.getenv('OLLAMA_NO_CLOUD') != '1':
        raise RuntimeError('Isolated D profile required')
    root = Path('D:/AV7-build/cache/arman-candidates')
    artifact = root/name
    prior = scratch/'arman-frozen-8bf5367'
    if not (prior/'App.tsx').is_file() or artifact.stat().st_size != length:
        raise RuntimeError('Missing prior or incomplete candidate')
    panel = scratch/'int-engine/talk-decision-v3-outcome-intent54'
    [control] = json.loads((panel/'direct-results.json').read_text())
    sources = fingerprint()
    if control.get('error') or control['source_sha256'] != sources or control['model'] != 'Qwen3-4B':
        raise RuntimeError('Different implementation or unavailable reference')
    start = time.monotonic()
    with artifact.open('rb') as stream:
        if hashlib.file_digest(stream,'sha256').hexdigest() != pin:
            raise ValueError('Wrong weights')
        stream.seek(0)
        info = metadata(stream)
    if not matches_header(tag,info):
        raise ValueError('Unexpected model header')
    integrity = round(1000*(time.monotonic()-start))
    print(tag,info,integrity,flush=True)
    directory = panel.with_name(panel.name+'-'+tag)
    directory.mkdir(exist_ok=False)
    runtime = Path(shutil.which('ollama')).parent/'lib/ollama'
    cuda = runtime/'cuda_v13'
    env = dict(os.environ, ARMAN_FROZEN=str(prior), ARMAN_CANDIDATE=tag, ARMAN_STYLE_TRIAL='0',
               ARMAN_TALK_REV='decision-v3-outcome-intent54', GGML_BACKEND_PATH=str(cuda/'ggml-cuda.dll'),
               LLAMA_CACHE=str(directory/'llama-cache'), CUDA_CACHE_PATH=str(directory/'cuda'),
               PATH=os.pathsep.join([str(cuda),str(runtime),os.environ['PATH']]))
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    runner = runtime/'llama-server.exe'
    command = [runner,'--offline','--no-webui','--host','127.0.0.1','--port',str(port),
               '-m',artifact,'--alias',tag,'-c','2048','-t','4','-np','1','-ngl','99','--load-mode','none']
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def get(path):
        with client.open('http://127.0.0.1:'+str(port)+path,timeout=4) as f:
            return json.load(f)
    result = dict(model=tag, weights=pin, integrity_ms=integrity, source_sha256=sources,
                  format=info, runtime_sha256=hashlib.sha256(runner.read_bytes()).hexdigest(),
                  loader='buffered', android_audio='unverified')
    with (directory/'worker.log').open('x') as log:
        start = time.monotonic()
        process = subprocess.Popen(command,env=env,cwd=directory,stdout=log,stderr=log,
                                   creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            while time.monotonic()-start<420:
                if process.poll() is not None:
                    raise RuntimeError('Runtime did not accept the candidate')
                try:
                    if get('/health').get('status') == 'ok':
                        break
                except OSError:
                    pass
                time.sleep(2)
            else:
                raise TimeoutError('Startup')
            result['load_ms'] = round(1000*(time.monotonic()-start))
            if [m['id'] for m in get('/v1/models')['data']] != [tag]:
                raise ValueError('Unexpected serving identity')
            template = get('/props').get('chat_template')
            if not isinstance(template,str) or hashlib.sha256(template.encode()).hexdigest()!=info['template_sha256']:
                raise ValueError('Server template differs from the pinned file')
            print(tag,'ready',result['load_ms'],flush=True)
            audit = Path(__file__).resolve().with_name('meaningAudit.mjs')
            output = subprocess.check_output(['node','--experimental-strip-types',audit,str(port),
                                             str(result['load_ms'])],cwd=audit.parents[3],env=env,timeout=520)
            if sources != fingerprint():
                raise RuntimeError('Source changed')
            sessions = json.loads(output)
            if len(sessions)!=len(control['outputs']):
                raise RuntimeError('Missing controls')
            for sample, reference in zip(sessions,control['outputs'],strict=True):
                if sample['order']!=reference['order']:
                    raise RuntimeError('Different order')
                for arm in sample['order']:
                    for trial,base in zip(sample['dialogue'][arm],reference['dialogue'][arm],strict=True):
                        if any(trial.get(k)!=base.get(k) for k in ('expected','injected','reloaded')):
                            raise RuntimeError('Different turn')
                        if trial.get('engine') not in (None,tag,'off'):
                            raise RuntimeError('Incorrect engine attribution')
            result['outputs']=sessions
        except Exception as exc:
            result['error']=str(exc)[:140]
            raise
        finally:
            if process.poll() is None:
                result['peak_host_working_set_mib']=peak_mib(process)
                process.terminate()
                process.wait(timeout=12)
            (directory/'direct-results.json').write_text(json.dumps([result]),encoding='utf8')
    print(tag,'finished',result['peak_host_working_set_mib'],flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag',choices=WEIGHTS)
    run(parser.parse_args().tag)
