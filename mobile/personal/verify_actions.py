"""Exercise the reported Android actions and check real IME bounds on a disposable emulator."""
import re
import time
import xml.etree.ElementTree as ET
from verify_meeting import read_test_screen, find, open_composer, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_local_chat import screenshot


def foreground():
    # Android can report a resumed launcher in a second task area. The
    # target for keyboard input is the window that actually has focus.
    windows = shell('dumpsys', 'window', 'windows').splitlines()
    current = [s for s in windows if 'mCurrentFocus=Window{' in s]
    if len(current) == 1:
        return current[0]
    resumed = [s for s in shell('dumpsys', 'activity', 'activities').splitlines()
               if 'topResumedActivity=' in s]
    if len(resumed) == 1:
        return resumed[0]
    focus = [s for s in shell('dumpsys', 'window').splitlines() if 'mCurrentFocus=Window{' in s]
    return focus[0] if len(focus) == 1 else ''

def wait_foreground(expected):
    deadline=time.monotonic()+90
    while time.monotonic()<deadline:
        if expected in foreground(): return
        time.sleep(.7)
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
    # An earlier message bubble may already contain the same command. Verify
    # the focused editor itself and never repeat a submission after a timeout.
    def editor(snapshot):
        if snapshot is None:
            return None
        return next((n for n in snapshot.iter("node") if n.get("class")=="android.widget.EditText"
                     and n.get("content-desc")=="Message or note" and n.get("focused")=="true"), None)

    def value(field):
        current=field.get("text", "")
        return "" if current in ("Ask Arman anything", "Message or note") else current

    # Android's keyboard may capitalize the first letter of a sentence.
    valid=(text,text[:1].upper()+text[1:])
    draft=value(editor(tree))
    assert not draft or draft in valid, "Unexpected existing draft on the disposable test profile"
    for attempt in range(4):
        if draft not in valid:
            if draft:
                # Only remove the unsent test characters entered above.
                shell("input","keyevent","KEYCODE_MOVE_END",*(["KEYCODE_DEL"]*len(draft)))
                empty=editor(read_test_screen())
                assert empty is not None and not value(empty), "Could not clear the unsent test input"
            size=chunk_size if not attempt else 1
            for start in range(0,len(text),size):
                shell("input","text",text[start:start+size].replace(" ","%s"))
                if attempt:time.sleep(.12)
        for _ in range(3):
            current=editor(read_test_screen())
            if current is not None:
                draft=value(current)
                if draft in valid:
                    break
            time.sleep(.35)
        if current is None:
            raise AssertionError("Editor lost focus before submission")
        if draft in valid:
            field=list(map(int,re.findall(r"\d+",current.get("bounds"))))
            break
        if len(draft)>len(text) or not all(c in text+text[:1].upper() for c in draft):
            raise AssertionError("Unexpected input on the disposable test profile")
    else:
        raise AssertionError(f"The disposable test typed {text!r}; the visible editor reported {draft!r}.")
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
