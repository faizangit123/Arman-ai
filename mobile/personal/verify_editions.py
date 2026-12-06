"""Verify the permissions, identity and bundled offline model in both release APKs."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import zipfile

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('build_tools',type=Path)
parser.add_argument('releases',type=Path)
parser.add_argument('--match-local-build',action='store_true',help='Compare the packaged JS bytecode to both release bundles from this checkout.')
parser.add_argument('--apk-only',action='store_true',help='Verify both signed APKs for a direct-download release.')
args=parser.parse_args()
model='SmolLM2-360M-Instruct-Q4_K_M.gguf'
expected='2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'
identities=[]
config=json.loads(Path(__file__).with_name('app.json').read_text(encoding='utf-8-sig'))['expo']
expected_identity=(config['android']['package'],str(config['android']['versionCode']),config['version'])
for artifact,listener in [('Arman-share.apk',False),('Arman-personal.apk',True)]:
    path=args.releases/artifact
    def inspect(command,*params):
        return subprocess.check_output([str(args.build_tools/command),*map(str,params)],encoding='utf-8',errors='replace')
    manifest=inspect('aapt.exe','dump','xmltree',path,'AndroidManifest.xml')
    assert ('android.permission.BIND_NOTIFICATION_LISTENER_SERVICE' in manifest)==listener
    assert ('android.permission.SEND_SMS' in manifest)==listener
    assert ('ai.arman.personal.FloatingAssistant' in manifest or '.FloatingAssistant' in manifest)==listener
    for permission in ('READ_SMS','RECEIVE_SMS','BIND_ACCESSIBILITY_SERVICE'):
        assert 'android.permission.'+permission not in manifest
    assert 'android.intent.action.SEND' in manifest and 'text/plain' in manifest
    info=inspect('aapt.exe','dump','badging',path).splitlines()[0]
    assert "name='ai.arman.personal'" in info
    identity=re.search(r"name='([^']+)' versionCode='(\d+)' versionName='([^']+)'",info).groups()
    assert identity==expected_identity, f'{artifact} declares {identity}, expected {expected_identity}'
    signature=inspect('apksigner.bat','verify','--verbose','--print-certs',path)
    assert 'Verified using v2 scheme (APK Signature Scheme v2): true' in signature
    identities.append((identity,re.search(r'certificate SHA-256 digest: ([a-f0-9]{64})',signature)[1]))
    with zipfile.ZipFile(path) as z,z.open('assets/'+model) as stream:
        assert hashlib.file_digest(stream,'sha256').hexdigest()==expected
        # aapt2 shortens drawable APK paths in release builds. Resolve the
        # resource-table entry before comparing its actual payload.
        resources=inspect('aapt.exe','dump','--values','resources',path)
        for state in ("welcome", "ready", "listening", "speaking"):
            name = "assets_companion" + state
            entries = re.findall(r":drawable/" + name + r': t=0x03[^\n]+\s+\(string8\) "([^"]+)"', resources)
            assert len(entries) == 1, f"{artifact} lacks a unique {state} companion"
            source = Path(__file__).parent / "assets" / ("companion-" + state + ".webp")
            assert z.read(entries[0]) == source.read_bytes(), f"{artifact} has stale {state} artwork"
        assert (":drawable/arman_floating:" in resources) == listener
        if args.match_local_build:
            variant='Full' if listener else 'Shared'
            generated=Path(__file__).parent/'android/app/build/generated/assets'/('createBundle'+variant+'ReleaseJsAndAssets')/'index.android.bundle'
            assert generated.read_bytes()==z.read('assets/index.android.bundle'), f'{artifact} contains stale JS bytecode'
        assert any(b'Lai/arman/personal/MailAlerts;' in z.read(name) for name in z.namelist()
                   if re.fullmatch(r'classes\d*\.dex',name))==listener
    print(artifact,'mail listener:',listener,'verified model and signature',flush=True)
assert identities[0]==identities[1]
assert identities[0][1]=='4e91246e54cf4a1f2b572ab490173156e1e8a601afaab205c548f6cdee33f5bb', 'Unexpected signing certificate for a personal upgrade'
print('Both APK identities and release certificates match:',identities[0][0])
if not args.apk_only:
    with zipfile.ZipFile(args.releases/'Arman-full.aab') as z,z.open('base/assets/'+model) as stream:
        assert hashlib.file_digest(stream,'sha256').hexdigest()==expected
    print('Full app bundle contains the verified model.')
