"""Pair the installed APK with a fresh packaged Windows backend, then revoke the device."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET
from urllib.request import Request, urlopen
from verify_meeting import call, find, goal, install_release, reduced_motion, reset_activity, shell, tap


def check():
    runtime=Path(os.environ.get('ARMAN_TEST_RUNTIME','desktop/build/runtime')).resolve()
    with tempfile.TemporaryDirectory() as profile:
        model=os.environ.get('ARMAN_TEST_OLLAMA_MODEL')
        if model:
            config=Path(profile)/'local'/'ai-engine.json'
            config.parent.mkdir(parents=True)
            config.write_text(json.dumps({'mode':'local','local_model':model,'context':1024,'low_resource':True}),encoding='utf-8')
        process=subprocess.Popen([runtime/'python/python.exe','-m','server'],cwd=runtime,
            env={**os.environ,'ARMAN_DATA_DIR':profile,'ARMAN_UI':str(Path('frontend/dist').resolve())},
            stdout=subprocess.PIPE,text=True)
        mapped=[]
        try:
            port=int(process.stdout.readline())
            origin=f'http://127.0.0.1:{port}'
            def api(path,method='GET'):
                req=Request(origin+'/api/'+path,method=method,
                    headers={'Origin':origin,'X-Profile-Id':'1'})
                with urlopen(req,timeout=6) as res:
                    return json.loads(res.read() or b'null')
            for _ in range(50):
                try:
                    if api('health')['status']=='ok': break
                except OSError: time.sleep(.3)
            for address in ('tcp:8765','tcp:8766'):
                assert address not in call('reverse','--list'), 'Use an emulator without an existing USB mapping.'
                call('reverse','--no-rebind',address,address)
                mapped.append(address)
            install_release()
            reset_activity()
            tap('Open menu')
            tap('Settings',exact_text=True)
            tap('Link a desktop',scroll=True)
            try:find('Forget pairing',exact_text=True,attempts=1)
            except AssertionError:pass
            else:tap('Forget pairing',exact_text=True)
            code=api('devices/pair','POST')['code']
            tap('Desktop pairing code')
            shell('input','text',code)
            if 'mInputShown=true' in shell('dumpsys','input_method'): shell('input','keyevent','4')
            tap('Pair with desktop')
            find('Paired.',exact_text=True)
            device,=api('devices')
            assert device['label']=='Arman Android'
            tap('Check laptop battery')
            find('Battery')
            for _ in range(20):
                runs=api('workspace')['conversations']
                if any(r['state']=='COMPLETED' and 'battery' in r['response'].lower() for r in runs): break
                time.sleep(.25)
            else:raise AssertionError('Windows did not complete the paired battery request.')
            print('Windows verified the pairing and completed the phone battery request.',flush=True)
            tap('Close desktop link')
            tap('Open menu')
            tap('Settings',exact_text=True)
            tap('AI Engine',scroll=True)
            tap('Use paired desktop Ollama')
            find('Ollama on your paired PC')
            tap('Close AI Engine')
            goal('Answer in one word only. What is the capital of Japan')
            find('Tokyo',attempts=65)
            screen=ET.fromstring(shell('cat','/sdcard/arman-meeting-ui.xml'))
            assert all('because the selected provider was unavailable' not in row.get('text','') for row in screen.iter('node')), 'The phone used fallback inference'
            loaded=api('engine')['loaded']
            assert loaded and (not model or any(m['name']==model for m in loaded)), 'The expected model was not resident on the PC'
            tap('Open menu')
            tap('Settings',exact_text=True)
            tap('Link a desktop',scroll=True)
            api('devices/'+str(device['id']),'DELETE')
            tap('Check laptop battery')
            find('returned 401')
            tap('Forget pairing')
            print('The signed Android app paired, requested battery status, received Tokyo over pinned TLS from desktop Ollama and received HTTP 401 after revocation.')
        finally:
            for address in mapped:call('reverse','--remove',address)
            process.terminate()
            process.wait(timeout=15)

if __name__=='__main__':
    with reduced_motion(): check()
