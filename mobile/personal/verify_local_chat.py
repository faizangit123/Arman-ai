"""Check offline text inference in a blank disposable Android profile."""
from pathlib import Path
import subprocess
import time
import xml.etree.ElementTree as ET
from verify_meeting import adb, device, find, goal, install_release, package, reduced_motion, shell, tap

def screenshot(name):
    destination = Path('releases/android') / ('Arman-' + name + '.png')
    destination.write_bytes(subprocess.check_output([adb, '-s', device, 'exec-out', 'screencap', '-p']))

def check():
    install_release()
    previous = shell('cmd', 'connectivity', 'airplane-mode')
    try:
        shell('cmd', 'connectivity', 'airplane-mode', 'enable')
        assert shell('cmd', 'connectivity', 'airplane-mode') == 'enabled'
        shell('am','force-stop','--user','current',package)
        shell('am','start','--user','current','-W','-n',package+'/.MainActivity')
        shell('wm','dismiss-keyguard')
        find('Type a message',exact_text=True)
        screenshot('home')
        tap('Open menu',exact_text=True)
        tap('Settings',exact_text=True)
        tap('Voice and language',exact_text=True)
        find('Spoken replies',scroll=True)
        assert 'API key' not in shell('cat','/sdcard/arman-meeting-ui.xml')
        tap('Close voice and language')
        tap('Close menu')
        goal('what can you do')
        find('draft messages')
        goal('What color do you get when you mix blue and yellow paint')
        find('green',attempts=45)
        # Wait for final storage and composer availability, beyond the streamed word.
        for _ in range(25):
            shell('uiautomator','dump','/sdcard/arman-meeting-ui.xml')
            tree=ET.fromstring(shell('cat','/sdcard/arman-meeting-ui.xml'))
            if any(row.get('class')=='android.widget.EditText' and row.get('enabled')=='true' for row in tree.iter('node')):
                break
            time.sleep(.3)
        else: raise AssertionError('The assistant did not finish the response.')
        screenshot('chat')
        tap('Open menu',exact_text=True)
        tap('Your day',exact_text=True)
        tap('Conversation history',exact_text=True)
        find('green',scroll=True,attempts=24)
        print('Airplane-mode chat passed. Capabilities and a generated answer about mixing paint appeared in the signed app and the answer was saved.')
    finally:
        if previous != 'enabled': shell('cmd','connectivity','airplane-mode','disable')

if __name__ == '__main__':
    with reduced_motion(): check()
