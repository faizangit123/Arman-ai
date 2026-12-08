"""Exercise the reported Android actions and check real IME bounds on a disposable emulator."""
import re
import time
import xml.etree.ElementTree as ET
from verify_meeting import find, open_composer, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_local_chat import screenshot


def foreground():
    return next((line for line in shell('dumpsys','activity','activities').splitlines() if 'topResumedActivity=' in line),'')

def wait_foreground(expected):
    for _ in range(25):
        if expected in foreground(): return
        time.sleep(.25)
    raise AssertionError('Expected '+expected+' but saw '+foreground())


def return_to_assistant():
    # The listener test needs to preserve Arman's running notification service.
    shell('input','keyevent','KEYCODE_HOME')
    shell('am','start','--activity-reorder-to-front','-n',package+'/.MainActivity')
    wait_foreground(package)


def enter(text, check_keyboard=False, chunk_size=16):
    open_composer()
    # Type opens a focused editor. Tapping its old bounds during an IME resize
    # can hit the keyboard instead. Confirm Android input focus before typing.
    for _ in range(4):
        bounds = find('Message or note', exact_text=True)
        tree = ET.fromstring(shell('cat', '/sdcard/arman-meeting-ui.xml'))
        if any(node.get('class') == 'android.widget.EditText' and
               node.get('content-desc') == 'Message or note' and node.get('focused') == 'true'
               for node in tree.iter('node')):
            break
        shell('input','tap',str((bounds[0]+bounds[2])//2),str((bounds[1]+bounds[3])//2))
    else:
        raise AssertionError('Android did not focus the message editor.')
    # Android stamps every key in one 'input text' call at the same instant. On
    # slow emulators InputDispatcher discards the tail of long, stale batches.
    for start in range(0,len(text),chunk_size):
        shell('input','text',text[start:start+chunk_size].replace(' ','%s'))
    try:
        field=find(text,exact_text=True)
    except AssertionError:
        screen=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
        draft=next((node.get("text") for node in screen.iter("node") if node.get("class")=="android.widget.EditText"),None)
        raise AssertionError(f"The disposable test typed {text!r}; the visible editor reported {draft!r}.") from None
    if check_keyboard:
        button=find('Ask Arman',exact_text=True)
        display=shell('dumpsys','window','displays')
        ime=re.search(r'type=ime frame=\[\d+,(\d+)\]\[\d+,\d+\][^\n]*?\bvisible=true',display)
        assert ime, 'Keyboard is not visible'
        assert field[3]<=int(ime[1]) and button[3]<=int(ime[1]), (field,button,ime[1])
        screenshot('keyboard')
        print('Draft and Send are both visible above the open keyboard.',flush=True)
    tap('Ask Arman',exact_text=True)


def check():
    install_release()
    reset_activity()
    find('Type a message',exact_text=True)
    for i,(request,expected) in enumerate([
        ('Open youtube and d search game','com.google.android.youtube'),
        ('Open my email app','com.google.android.gm'),
        ('Open calendar','com.google.android.calendar'),
        ('Open Clock','com.google.android.deskclock')]):
        enter(request,check_keyboard=i==0)
        wait_foreground(expected)
        print(request,'->',expected,flush=True)
        # Stop onboarding in the disposable target app before the next case.
        # YouTube can redirect to Chrome's first-run screen asynchronously.
        shell('am','force-stop',expected)
        reset_activity()
    tap('Open menu')
    tap('Actions',exact_text=True)
    tap('Connections',exact_text=True)
    find('Mail previews')
    print('Connections exposes the mail preview control.',flush=True)
    listener=package+'/.MailAlerts'
    previous=shell('settings','get','secure','enabled_notification_listeners')
    assert package not in previous, 'Choose a disposable profile without existing Arman notification access.'
    tap('Mail previews')
    tap('Mail previews · Set up')
    tap('Continue',exact_text=True)
    wait_foreground('com.android.settings')
    try:
        shell('cmd','notification','allow_listener',listener)
        return_to_assistant()
        tap('Open menu')
        tap('Actions',exact_text=True)
        tap('Connections',exact_text=True)
        find('Mail previews · Enabled')
        tap('Close connections',exact_text=True)
        enter('Show my notification previews')
        find('No active alerts')
        assert package in foreground()
        print('Opt-in mail preview read the empty Android notification list in-app.',flush=True)
    finally:
        shell('cmd','notification','disallow_listener',listener)

if __name__=='__main__':
    listener=package+'/.MailAlerts'
    previously_enabled=any(c in (listener,package+'/'+package+'.MailAlerts') for c in shell('settings','get','secure','enabled_notification_listeners').split(':'))
    try:
        if previously_enabled:shell('cmd','notification','disallow_listener',listener)
        with reduced_motion(): check()
    finally:
        if previously_enabled:shell('cmd','notification','allow_listener',listener)
