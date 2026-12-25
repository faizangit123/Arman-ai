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
    'eight': ('Qwen3-8B-Q4_K_M.gguf','qwen3',5027783488,
              'd98cdcbd03e17ce47681435b5150e34c1417f50b5c0019dd560e4882c5745785'),
    'ministral': ('Ministral-3-8B-Instruct-2512-Q4_K_M.gguf','mistral3',5198911904,
                  '33e7a72cf5e6e2cfc2f2847075acc013d68bba023e35310cef86b5cf8fdca761'),
    # Qwen/Qwen3-1.7B-GGUF at 90862c4b9d2787eaed51d12237eafdfe7c5f6077. Host only.
    'light': ('Qwen3-1.7B-Q8_0.gguf','qwen3',1834426016,
              '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'),
    'four': ('Qwen3-4B-Q4_K_M.gguf','qwen3',2497280256,
             '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5'),
    '2507': ('Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 'qwen3', 2497281120,
             '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'),
    'phi4mini': ('microsoft_Phi-4-mini-instruct-Q4_K_M.gguf', 'phi3', 2491874688,
                 '01999f17c39cc3074afae5e9c539bc82d45f2dd7faa3917c66cbef76fce8c0c2'),
}


# Pinned from the independently digest-checked GGUFs. Reports must carry
# the same tokenizer, quantization and exact served template as the file.
HEADERS = {
    'eight': (151936,399,'57f1fd00f0013a2be96aa79b857391f27e23df5b5f847072b524c897e24d0361'),
    'ministral': (131072,309,'749c9389522945c616d66276cda637639fe83ed4c865eb5bb6dcff7bc7fa34c1'),
    'light': (151936,310,'57f1fd00f0013a2be96aa79b857391f27e23df5b5f847072b524c897e24d0361'),
    'four': (151936,398,'57f1fd00f0013a2be96aa79b857391f27e23df5b5f847072b524c897e24d0361'),
    '2507': (151936,398,'c979e0e71a3e21b8f208e6ab120d5cb29327885f29d2a8b18fda67a723798e18'),
    'phi4mini': (200064,196,'febf589225c9728ab791f52e8897d7607a823d45368f0a4c92fa68997b40cce9'),
}


def matches_header(tag, info):
    if tag not in WEIGHTS or not isinstance(info,dict):
        return False
    vocab, tensors, template = HEADERS[tag]
    return info == dict(architecture=WEIGHTS[tag][1], quant='Q8_0' if tag=='light' else 'Q4_K_M', tokenizer='gpt2',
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
    if not template or not fields['tokenizer.ggml.tokens'] or fields['general.file_type'] not in (7,15):
        raise ValueError('Missing tokenizer, template or supported file type')
    return dict(architecture=fields['general.architecture'], quant={7:'Q8_0',15:'Q4_K_M'}[fields['general.file_type']],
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


# Local archived controls, pinned separately from the model weights. Hash
# the complete source set, including names, before and after an evaluation.
CONTROL_DIGESTS = {
    '439df29':'ab4a332f45e02c8c5848cac646e0822e8c449d8311c1079906e089ab0e0761ce',
    '4e417b3':'3b1dd5d921872067116648a37d88ab58ba4bbc3ceef98b2cba8abb8b83336c34',
    'af6a179':'dc4fffba31087e299fee875ea3aaed81614711d8858dd72ab547d4f6d126ae20',
    '847ffcd':'9c4212c744824470b007b9f3a531a53a5e0822f4a9a9f0e7c86e53919b7debaa',
    '47f0601':'beaa7d49a0fc4cc718b22516bab8a72f31a7936a7164ee6f3abd6be36c27e8dd',
    'c42dc9a': '52100ac6a4a0ece7cb13f8f22b2d4dd97450880eb65a934b9d22e7d227791f25',
    '80aa': 'd630ea02abdd5879ea95840b46b1a42a4fa6657ded02b9a52fe71ece422c31de',
    '1ef7544': 'e4201310feedcd4dd278a5a0de449f9ceea1f05b0dd9fc08bfd9e3a1cc034237',
    '2dd524a': '16e1964ffa387a915ae1f6a05c07df21ecbc3dffca8ae4f013d041fa46f68b08',
    '69aa': '63518b611d274d33767f97156bc01490cd799bc12d3c53db823cb3006f12a021',
    'c37b121': 'cc33e154d382589492ed5fd2b6e250292fb4524a9650cc07f11e7155c75831a8',
    '188f19c': '8e6ccc959f80d9bd7f0dceb579e9c4c23fab02bb053c517056757a065b077915',
    '61aa': 'c3ced296270e6c101234a61b20e4e5d1730d9def9cc3ec1d30e74bc56ee7c10e',
}


def control_digest(folder):
    files = {p.name:hashlib.sha256(p.read_bytes()).hexdigest()
             for p in folder.glob('*.ts*') if p.suffix in ('.ts', '.tsx')}
    manifest = ''.join(name+' '+files[name]+'\n' for name in sorted(files))
    return hashlib.sha256(manifest.encode()).hexdigest()


def intervention_inputs(rows,tag):
    # Never promote a controlled intermediate to a normal user turn.
    if len(rows)!=3 or len({r['id'] for r in rows})!=3:
        raise ValueError('Unequal controlled panel')
    inputs=[]
    for item in rows:
        row=item['row']
        if (row.get('controlled') is not True or row.get('engine')!=tag or
                row.get('route') or row.get('saved') or row.get('returnedToCaption') or
                not 1<=len(row.get('raw',[]))<=2 or not row['raw'][0]):
            raise ValueError('Invalid controlled review')
        inputs.append((item['id'],row['lang'],row['history'],row['raw'][0]))
    return inputs


def run(tag,paired=False,confirm=None):
    if confirm and (not paired or tag!='four' and confirm not in ('arch122','reason93','direct86','warm69','baseline80','language80')):
        raise ValueError('Use the pinned paired profile for confirmation')
    large = {'eight':21, 'ministral':16}
    if tag in large and confirm not in ('reason93','arch122') or confirm in ('reason93','arch122') and tag not in (*large,'four'):
        raise ValueError('Use only the pinned reasoning comparison')
    if tag=='light' and confirm!='direct86':
        raise ValueError('Only the fixed 86 paired profile is enabled for the additional model')
    if tag=='four' and not paired:
        raise ValueError('Use the pinned paired profile')
    name, _, length, pin = WEIGHTS[tag]
    scratch = Path(os.environ['TEMP']).resolve()
    if scratch.drive.upper() != 'D:' or os.getenv('OLLAMA_NO_CLOUD') != '1':
        raise RuntimeError('Isolated D profile required')
    root = Path('D:/AV7-build/cache/arman-candidates')
    artifact = root/name
    prior_id = '439df29' if confirm in ('vision137','hold138') else '4e417b3' if confirm in ('arch122','hold123','continuity134') else 'af6a179' if confirm in ('memory117','hold118') else '847ffcd' if confirm in ('delivery110','confirm113') else '47f0601' if confirm in ('reason93','answer98','guard103','guard104','voice105','spoken106','repair107') else 'c42dc9a' if confirm in ('direct86','direct86dev','focus90') else '80aa' if confirm in ('details83','recheck84') else '1ef7544' if confirm in ('baseline80','language80','detail82') else '2dd524a' if confirm in ('grounded76','followup77','repair78','bounded79') else '69aa' if confirm in ('listener70','listener71','listener72','regression73','anchor74') else 'c37b121' if confirm in ('transfer65','wording66','continuation67','spoken68','review69','warm69') else '61aa' if confirm in ('pilot62','pilot63') else '188f19c' if paired else '8bf5367'
    prior = scratch/('arman-frozen-'+prior_id)
    if paired and control_digest(prior)!=CONTROL_DIGESTS[prior_id]:
        raise RuntimeError('Unmatched frozen application sources')
    if not (prior/'App.tsx').is_file() or artifact.stat().st_size != length:
        raise RuntimeError('Missing prior or incomplete candidate')
    revision='decision-v3-outcome-raw58' if paired else 'decision-v3-outcome-intent54'
    panel=scratch/'int-engine'/('talk-'+revision+('-'+confirm if confirm else ''))
    # A completed or partial comparison owns its folder. Refuse to
    # rerun before reading gigabytes of weights, even on cold storage.
    directory = panel if tag=='four' else panel.with_name(panel.name+'-'+tag)
    adapter=Path(__file__).with_name('ministralTransport.mjs')
    if tag=='ministral':
        directory=directory.with_name(directory.name+('-native-alternating' if confirm=='arch122' else '-native'))
        if hashlib.sha256(adapter.read_text(encoding='utf8').encode()).hexdigest()!='af27fea97dc6eb298e80b9f40b07653a8e45cc4a3d2ca81a13dea8ef545bebe8':
            raise ValueError('Unexpected transport adapter')
    if directory.exists():
        raise FileExistsError('Existing comparison. Inspect the prior report or partial log before a new run.')
    sources=fingerprint()
    if paired:
        for filename in ('spokenPlans.mjs','fluencyHoldout.mjs','safetyHoldout.mjs','reasoningCases.mjs','reasoningFollowup.mjs','pairedCases.mjs','confirmationCases.mjs','holdoutCases.mjs','mixedCases.mjs','registerCases.mjs','transferCases.mjs','wordingCases.mjs','continuationCases.mjs','spokenCases.mjs','listenerCases.mjs','confirmation71.mjs','listenerFollowup.mjs','groundedCases.mjs','groundedFollowup.mjs','languageCases.mjs','detailCases.mjs','directCases.mjs','pairedDialogue.mjs','dialogueAudit.mjs','meaningAudit.mjs','probeOutcomes.mjs'):
            sources[filename]=hashlib.sha256(Path(__file__).with_name(filename).read_bytes()).hexdigest()
    if confirm in ('vision137','hold138'):
        sources['vision137.mjs']=hashlib.sha256(Path(__file__).with_name('vision137.mjs').read_bytes()).hexdigest()
        if sources['vision137.mjs']!='c8a7c83e8210d36482adf9cf3f04ae338ea40af3eef223162f0248cebec86196':
            raise ValueError('Changed vision cases')
    if confirm=='continuity134':
        sources['continuity134.mjs']=hashlib.sha256(Path(__file__).with_name('continuity134.mjs').read_bytes()).hexdigest()
        if sources['continuity134.mjs']!='ae799f8260635eb710409d17e4bd78782bebc260c27f7737699c5ea3b5d0e6ff':
            raise ValueError('Changed continuity sample')
    if confirm in ('arch122','hold123'):
        sources['architecture122.mjs']=hashlib.sha256(Path(__file__).with_name('architecture122.mjs').read_bytes()).hexdigest()
        if sources['architecture122.mjs']!='9cbeda3a2f25894a638387784d4ba5f6f4953d7829102a0e3ef486786b8b1291':
            raise ValueError('Changed architecture control')
    if confirm in ('memory117','hold118'):
        sources['memory117.mjs']=hashlib.sha256(Path(__file__).with_name('memory117.mjs').read_bytes()).hexdigest()
        if sources['memory117.mjs']!='518444375b6f23bbd477b2b25d07a836f4e132cdf007e87f6b567a6625c83347':
            raise ValueError('Changed memory questions')
    if confirm=='confirm113':
        sources['voiceConfirmation.mjs']=hashlib.sha256(Path(__file__).with_name('voiceConfirmation.mjs').read_bytes()).hexdigest()
        if sources['voiceConfirmation.mjs']!='3a5be36e2c43aeda0edcbfe8e03dd602e3ab266db903139b9c33f4457fb08a5b':
            raise ValueError('Changed confirmation questions')
    if confirm=='delivery110':
        sources['voiceDelivery.mjs']=hashlib.sha256(Path(__file__).with_name('voiceDelivery.mjs').read_bytes()).hexdigest()
        if sources['voiceDelivery.mjs']!='6deb459662755d961a769b4b679a11bb9a31eacb2b43633409f65690e8b46ccb':
            raise ValueError('Changed voice panel')
    if confirm in ('spoken106','repair107') and sources['spokenPlans.mjs']!='ca232cc2422604ee9675680afff1392a0931e8afbb0d3b16374990787cf27844':
        raise ValueError('Changed spoken recall holdout')
    if confirm=='voice105' and sources['fluencyHoldout.mjs']!='23b3d9f11d0cfc6ea040abed2d4dae04bc55c443e102dbdf8b8a57f49867d709':
        raise ValueError('Changed fluency holdout')
    if confirm in ('guard104','voice105') and sources['safetyHoldout.mjs']!='871c8d6b0b6ec7ffaaa8d155e44f79c80eb42ce06231026da343b12e1aaadc62':
        raise ValueError('Changed safety holdout')
    if confirm in ('answer98','guard103','guard104','voice105') and sources['reasoningFollowup.mjs']!='6d2fc454e380925bafc1e6e7ca72d6efed7d032d2773803a68a39236a3a732bb':
        raise ValueError('Changed follow-up fixtures')
    if confirm in ('reason93','guard103','guard104','voice105') and sources['reasoningCases.mjs']!='dada18d45399249dcc981d2797343b23673adb7216c32dcb859bc89c5cc4fef6':
        raise ValueError('Changed reasoning fixtures')
    if confirm in ('direct86dev','direct86','focus90') and sources['directCases.mjs']!='777d2811ef802e9e675f3115189fa07b1126b3d9752fc7c8682c67c1ab7c5a6c':
        raise ValueError('Changed direct dialogue fixture')
    if confirm in ('details83','recheck84') and (sources['detailCases.mjs']!='eb9c4d0092a2cce12eedac7d73793e28cf041a35cd360ad6fc3ea11cb041792b' or
            confirm=='details83' and control_digest(Path(__file__).resolve().parent.parent)!='35d05effc1e1ef4c4f80be00b36fa2df082d5c0084d8f96b9bd3345e85ff00a2'):
        raise ValueError('Changed follow-up cases or handler')
    if confirm in ('followup77','repair78','bounded79') and sources['groundedFollowup.mjs']!='ce4cb254779a43141d09cf71efdf51521e117d8644c6ce481fdab2ec00bf1013':
        raise ValueError('Changed follow-up fixture')
    if confirm in ('grounded76','repair78','bounded79') and sources['groundedCases.mjs']!='2cc6fa29e196d3ab1a445330cc4a008c892e73576192f86ba203b6d0030ab26c':
        raise ValueError('Changed grounded fixture')
    if confirm in ('baseline80','language80','detail82'):
        if sources['languageCases.mjs']!='2a87742b36709947112ebdc0a49adf3d90bd319052d4ccc2f7e0e4af281bdacb':
            raise ValueError('Changed language fixture')
        if confirm=='baseline80' and control_digest(Path(__file__).resolve().parent.parent)!=CONTROL_DIGESTS[prior_id]:
            raise ValueError('Development panel requires frozen handler')
    control=None
    if tag!='four':
        [control]=json.loads((panel/'direct-results.json').read_text())
        if control.get('error') or control['source_sha256']!=sources or control['model']!=('four' if paired else 'Qwen3-4B'):
            raise RuntimeError('Different implementation or unavailable reference')
        if confirm=='warm69':
            if (not control.get('controlled_only') or control.get('outputs')!=[] or
                    control.get('weights')!=WEIGHTS['four'][3] or not matches_header('four',control.get('format')) or
                    control.get('frozen_sha256')!=CONTROL_DIGESTS[prior_id]):
                raise ValueError('Incorrect controlled baseline')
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
    directory.mkdir(exist_ok=False)
    runtime = Path(shutil.which('ollama')).parent/'lib/ollama'
    cuda = runtime/'cuda_v13'
    env = dict(os.environ, ARMAN_FROZEN=str(prior), ARMAN_CANDIDATE=tag, ARMAN_STYLE_TRIAL='0',
               ARMAN_CONFIRMATION=confirm or '', ARMAN_TALK_REV=revision, ARMAN_AUDIT_DIR=str(directory), GGML_BACKEND_PATH=str(cuda/'ggml-cuda.dll'),
               LLAMA_CACHE=str(directory/'llama-cache'), CUDA_CACHE_PATH=str(directory/'cuda'),
               PATH=os.pathsep.join([str(cuda),str(runtime),os.environ['PATH']]))
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    runner = runtime/'llama-server.exe'
    command = [runner,'--offline','--no-webui','--host','127.0.0.1','--port',str(port),
               '-m',artifact,'--alias',tag,'-c','2048','-t','4','-np','1','-ngl',str(large.get(tag,99))]
    if tag not in large:
        command.extend(['--load-mode','none'])
    if tag in ('four','light','eight'):
        command.extend(['--chat-template-kwargs','{"enable_thinking":false}'])
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def get(path):
        with client.open('http://127.0.0.1:'+str(port)+path,timeout=4) as f:
            return json.load(f)
    result = dict(frozen=prior_id, frozen_sha256=CONTROL_DIGESTS.get(prior_id), model=tag, weights=pin, integrity_ms=integrity, source_sha256=sources,
                  format=info, runtime_sha256=hashlib.sha256(runner.read_bytes()).hexdigest(),
                  loader='default' if tag in large else 'buffered', gpu_layers=large.get(tag,99), android_audio='unverified')
    if confirm in ('arch122','reason93','direct86','warm69','baseline80','language80') and control and control.get('runtime_sha256')!=result['runtime_sha256']:
        raise ValueError('Changed runtime')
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
            if tag=='ministral' and isinstance(template,str):
                # The native runtime removes a single final LF following
                # endfor. Require the original SHA after restoring only
                # that byte. No broad whitespace or template rewrites.
                result['transport_sha256']='af27fea97dc6eb298e80b9f40b07653a8e45cc4a3d2ca81a13dea8ef545bebe8'
                result['served_template_sha256']=hashlib.sha256(template.encode()).hexdigest()
                result['history_format']='consecutive user texts joined with two newlines'
                if result['served_template_sha256']=='54d75870b562f77f1cb0fc11164477fe1fd17628a4227b4e302335cfc3b2ef8b':
                    template+='\n'
            if not isinstance(template,str) or hashlib.sha256(template.encode()).hexdigest()!=info['template_sha256']:
                raise ValueError('Server template differs from the pinned file')
            print(tag,'ready',result['load_ms'],flush=True)
            audit = Path(__file__).resolve().with_name('meaningAudit.mjs')
            output = subprocess.check_output(['node',*(['--import',adapter.as_uri()] if tag=='ministral' else []),
                                              '--experimental-strip-types',audit,str(port),
                                             str(result['load_ms'])],cwd=audit.parents[3],env=env,stderr=subprocess.PIPE,timeout=2100 if confirm in ('reason93','answer98','guard103','guard104','voice105','spoken106','repair107') else 1050 if paired else 520)
            after=fingerprint()
            if paired:
                for filename in sources.keys()-after.keys():
                    after[filename]=hashlib.sha256(Path(__file__).with_name(filename).read_bytes()).hexdigest()
            if sources != after or paired and control_digest(prior)!=CONTROL_DIGESTS[prior_id]:
                raise RuntimeError('Source changed')
            sessions = json.loads(output)
            if confirm in ('review69','warm69'):
                # These deliberately have no paired outcome. A controlled
                # decoder intervention must never become a natural win.
                rows=[json.loads(line) for line in (directory/'controlled.jsonl').read_text(encoding='utf8').splitlines()]
                inputs=intervention_inputs(rows,tag)
                if control:
                    prior_rows=[json.loads(line) for line in (panel/'controlled.jsonl').read_text(encoding='utf8').splitlines()]
                    if inputs!=intervention_inputs(prior_rows,'four'):
                        raise ValueError('Different controlled input or order')
                result['controlled_only']=True
            if confirm=='regression73':
                # Only repeat the four affected handler paths. Never
                # label an old reference or a new draft a paired win.
                result['regression_only']=True
                baseline=panel.with_name(panel.name.replace('regression73','listener72'))
                [saved]=json.loads((baseline/'direct-results.json').read_text(encoding='utf8'))
                if saved.get('error') or any(result[k]!=saved[k] for k in ('weights','runtime_sha256','format','frozen_sha256')):
                    raise ValueError('Unmatched regression environment')
                original=saved['outputs'][:4]
                for row,old in zip(sessions,original,strict=True):
                    if (row['snapshot']!=old['snapshot'] or row['order']!=['current'] or 'raw' in row
                            or set(row['dialogue'])!={'current'}):
                        raise ValueError('Unmatched regression fixture')
                    [actual]=row['dialogue']['current']
                    [prior_turn]=old['dialogue']['current']
                    if any(actual.get(k)!=prior_turn.get(k) for k in ('history','expected','injected','reloaded')):
                        raise ValueError('Unmatched regression history')
            if confirm=='anchor74':
                result['regression_only']=True
                if any(row['order']!=['current'] or set(row['dialogue'])!={'current'} or 'raw' in row for row in sessions):
                    raise ValueError('Unexpected regression arms')
                start,_=sessions[-1]['dialogue']['current']
                if start.get('saved') or start.get('published') or start.get('returnedToCaption'):
                    raise ValueError('Stopped draft escaped')
            if confirm in ('repair78','bounded79','detail82','recheck84','focus90','repair107'):
                result['regression_only']=True
                if any(row['order']!=['current'] or set(row['dialogue'])!={'current'} or 'raw' in row for row in sessions):
                    raise ValueError('Unexpected repair arms')
            expected={'vision137':(10,10),'hold138':(5,5),'continuity134':(5,5),'arch122':(8,8),'hold123':(4,4),'memory117':(8,8),'hold118':(5,5),'confirm113':(5,5),'delivery110':(10,10),'repair107':(5,5),'spoken106':(5,5),'voice105':(8,8),'guard104':(8,8),'guard103':(8,8),'answer98':(6,6),'reason93':(15,15),'focus90':(6,6),'direct86':(15,15),'direct86dev':(4,4),'recheck84':(6,6),'details83':(6,6),'detail82':(6,6),'baseline80':(6,6),'language80':(9,9),'bounded79':(4,4),'repair78':(6,6),'followup77':(8,8),'grounded76':(11,12),'anchor74':(3,4),'regression73':(4,4),'listener72':(5,5),'listener71':(5,5),'listener70':(6,7),'warm69':(0,0),'review69':(0,0),'spoken68':(5,5),'continuation67':(5,5),'wording66':(5,5),'transfer65':(9,10)}.get(confirm,(4,4) if confirm else (8,10))
            if paired and (len(sessions),sum(len(s['dialogue']['current'] if confirm in ('regression73','anchor74','repair78','bounded79','detail82','recheck84','focus90','repair107') else s['raw']) for s in sessions))!=expected:
                raise RuntimeError('Incomplete paired trial')
            if control is not None and len(sessions)!=len(control['outputs']):
                raise RuntimeError('Missing controls')
            for sample, reference in zip(sessions,control['outputs'] if control else sessions,strict=True):
                if paired and sample['snapshot']!=reference['snapshot']:
                    raise RuntimeError('Unequal context')
                if sample['order']!=reference['order']:
                    raise RuntimeError('Different order')
                for arm in sample['order']:
                    if paired and arm=='direct':
                        continue
                    for trial,base in zip(sample['dialogue'][arm],reference['dialogue'][arm],strict=True):
                        if any(trial.get(k)!=base.get(k) for k in ('expected','injected','reloaded')):
                            raise RuntimeError('Different turn')
                        if trial.get('engine') not in (None,tag,'off'):
                            raise RuntimeError('Incorrect engine attribution')
            result['outputs']=sessions
        except Exception as exc:
            if isinstance(exc,subprocess.CalledProcessError) and exc.stderr:
                # Preserve the failing isolated handler stage on D for diagnosis.
                (directory/'audit-error.log').write_bytes(exc.stderr)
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
    parser.add_argument('--paired',action='store_true')
    panel=parser.add_mutually_exclusive_group()
    panel.add_argument('--confirm', dest='confirm', action='store_const', const='confirm')
    panel.add_argument('--holdout', dest='confirm', action='store_const', const='holdout')
    panel.add_argument('--mixed', dest='confirm', action='store_const', const='pilot62')
    panel.add_argument('--warm-review', dest='confirm', action='store_const', const='warm69')
    panel.add_argument('--focus-review', dest='confirm', action='store_const', const='focus90')
    panel.add_argument('--reasoning-followup', dest='confirm', action='store_const', const='answer98')
    panel.add_argument('--spoken-repair', dest='confirm', action='store_const', const='repair107')
    for name in ('vision137','hold138'):
        panel.add_argument('--'+name, dest='confirm', action='store_const', const=name)
    panel.add_argument('--continuity134', dest='confirm', action='store_const', const='continuity134')
    panel.add_argument('--arch122', dest='confirm', action='store_const', const='arch122')
    panel.add_argument('--hold123', dest='confirm', action='store_const', const='hold123')
    panel.add_argument('--memory117', dest='confirm', action='store_const', const='memory117')
    panel.add_argument('--hold118', dest='confirm', action='store_const', const='hold118')
    panel.add_argument('--voice-confirmation', dest='confirm', action='store_const', const='confirm113')
    panel.add_argument('--delivery', dest='confirm', action='store_const', const='delivery110')
    panel.add_argument('--spoken-plans', dest='confirm', action='store_const', const='spoken106')
    panel.add_argument('--fluency', dest='confirm', action='store_const', const='voice105')
    panel.add_argument('--safety-followup', dest='confirm', action='store_const', const='guard104')
    panel.add_argument('--safety-regression', dest='confirm', action='store_const', const='guard103')
    panel.add_argument('--reasoning', dest='confirm', action='store_const', const='reason93')
    panel.add_argument('--simple-dev', dest='confirm', action='store_const', const='direct86dev')
    panel.add_argument('--simple', dest='confirm', action='store_const', const='direct86')
    panel.add_argument('--language-baseline', dest='confirm', action='store_const', const='baseline80')
    panel.add_argument('--recheck-details', dest='confirm', action='store_const', const='recheck84')
    panel.add_argument('--details', dest='confirm', action='store_const', const='details83')
    panel.add_argument('--detail-regression', dest='confirm', action='store_const', const='detail82')
    panel.add_argument('--language', dest='confirm', action='store_const', const='language80')
    panel.add_argument('--bounded-regression', dest='confirm', action='store_const', const='bounded79')
    panel.add_argument('--repair-regression', dest='confirm', action='store_const', const='repair78')
    panel.add_argument('--grounded-followup', dest='confirm', action='store_const', const='followup77')
    panel.add_argument('--grounded', dest='confirm', action='store_const', const='grounded76')
    panel.add_argument('--check-anchor', dest='confirm', action='store_const', const='anchor74')
    panel.add_argument('--listener-regression', dest='confirm', action='store_const', const='regression73')
    panel.add_argument('--listener-followup', dest='confirm', action='store_const', const='listener72')
    panel.add_argument('--confirm-listener', dest='confirm', action='store_const', const='listener71')
    panel.add_argument('--listener', dest='confirm', action='store_const', const='listener70')
    panel.add_argument('--review-only', dest='confirm', action='store_const', const='review69')
    panel.add_argument('--spoken', dest='confirm', action='store_const', const='spoken68')
    panel.add_argument('--continuation', dest='confirm', action='store_const', const='continuation67')
    panel.add_argument('--wording', dest='confirm', action='store_const', const='wording66')
    panel.add_argument('--transfer', dest='confirm', action='store_const', const='transfer65')
    panel.add_argument('--register', dest='confirm', action='store_const', const='pilot63')
    args=parser.parse_args()
    run(args.tag,args.paired,args.confirm)
