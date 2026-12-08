"""Installed Android acceptance with a synthetic event and opted-in test notification."""
import re
import subprocess
import time
import uuid
import xml.etree.ElementTree as ET

from verify_actions import enter
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap

def check_memory():
    reset_activity()
    marker='Review folder '+str(time.time_ns())[-7:]
    enter('I need to '+marker+' tomorrow')
    find('Shall I remember')
    enter('Do that')
    find('Saved memory')
    reset_activity()
    enter('Show my commitments')
    find(marker)
    tree=ET.fromstring(shell('cat','/sdcard/arman-meeting-ui.xml'))
    entry=next(n.get('text','') for n in tree.iter('node') if marker in n.get('text',''))
    memory=re.search(r'Memory (\d+) · I need to '+re.escape(marker),entry)
    assert memory,entry
    print('A reviewed commitment survived process restart and displayed its original words.',flush=True)
    enter('Forget memory '+memory[1])
    tap('Continue',exact_text=True)
    find('Deleted that memory')
    reset_activity()
    enter('Show my commitments')
    try:find(marker,attempts=1)
    except AssertionError:pass
    else:raise AssertionError('Forgotten commitment remained in the list.')
    print('The confirmed deletion persisted.',flush=True)

def check_gmail():
    reset_activity()
    tap('Open menu');tap('Actions',exact_text=True);tap('Connections',exact_text=True)
    find('Email accounts')
    tap('Connect Gmail',exact_text=True)
    for _ in range(20):
        activities=shell('dumpsys','activity','activities')
        current=next((line for line in activities.splitlines() if 'topResumedActivity=' in line),'')
        if package not in current and any(x in current for x in ('ChooseTypeAndAccountActivity','AccountPicker','com.google.android.gms','ChooseAccount')):break
        time.sleep(.4)
    else:raise AssertionError('Google account selection did not open: '+current)
    shell('input','keyevent','KEYCODE_BACK')
    find('Mailbox connection cancelled.',attempts=8)
    print('Connect Gmail opened a real Android account flow. Cancellation returned to Connections.',flush=True)

def check_preview():
    tag='arman-preview-check'
    # Ordinary test notes contain no account numbers or sign-in codes.
    suffix=uuid.uuid4().bytes[:6]
    marker='Urgent interview - bring folder '+''.join(chr(97+b%26) for b in suffix)
    listener=package+'/.MailAlerts'
    previous=shell('settings','get','secure','enabled_notification_listeners').split(':')
    enabled=listener in previous or package+'/'+package+'.MailAlerts' in previous
    reset_activity()
    call('shell','cmd notification post -t "Interview follow-up" '+tag+' "'+marker+'"')
    shell('cmd','notification','allow_listener',listener)
    selected_label=None
    try:
        tap('Open menu');tap('Actions',exact_text=True);tap('Connections',exact_text=True)
        find('Connected.',scroll=True)
        candidates=('Shell previews','com.android.shell previews','Android System previews')
        for label in candidates:
            try:
                tap(label+' · Off',scroll=True,attempts=4)
                find(label+' · On')
                selected_label=label
                break
            except AssertionError:
                try:find(label+' · On',attempts=1);break
                except AssertionError:continue
        else:raise AssertionError('No selectable notification source for the posted Android test notification.')
        tap('Close connections')
        enter('Show my notification previews')
        find(marker)
        print('Opted-in Android notification text appeared in active previews.',flush=True)
        # A distinct body ensures the previous answer cannot satisfy the priority check.
        marker='Urgent deadline for folder '+''.join(chr(97+b%26) for b in reversed(suffix))
        call('shell','cmd notification post -t "Deadline change" '+tag+' "'+marker+'"')
        enter('Show my important messages')
        find(marker)
        print('Android posted a real test notification. After source opt-in, Arman returned the text in both the active and priority lists.',flush=True)
    except AssertionError:
        tree=ET.fromstring(shell('cat','/sdcard/arman-meeting-ui.xml'))
        print('Visible test screen:',[n.get('text') for n in tree.iter('node') if n.get('text')][-14:],flush=True)
        raise
    finally:
        if selected_label:
            reset_activity();tap('Open menu');tap('Actions',exact_text=True);tap('Connections',exact_text=True)
            tap(selected_label+' · On',scroll=True)
        if not enabled:shell('cmd','notification','disallow_listener',listener)

if __name__=='__main__':
    with reduced_motion():
        install_release()
        failures=[]
        for test in (check_memory,check_gmail,check_preview):
            try:test()
            except (AssertionError,subprocess.SubprocessError,RuntimeError,StopIteration) as e:
                failures.append(test.__name__+': '+str(e))
                print(failures[-1],flush=True)
        if failures:raise AssertionError('\n'.join(failures))
