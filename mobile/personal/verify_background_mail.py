"""Verify Android can cold-start the release mail runtime without an activity or mailbox."""
import subprocess
import time
from verify_meeting import find,install_release,package,reduced_motion,reset_activity,shell,tap

def check():
    install_release()
    reset_activity()
    tap('Open menu');tap('Actions',exact_text=True);tap('Connections',exact_text=True);tap('Gmail and Outlook',exact_text=True)
    tap('Check background mail scheduling',scroll=True,exact_text=True)
    find('Check scheduled.')
    jobs=shell('dumpsys','jobscheduler',package)
    assert 'MailWorkService' in jobs and '110000000' in jobs,'Android did not register the check'
    old_pid=shell('pidof',package)
    shell('input','keyevent','KEYCODE_HOME')
    shell('am','kill',package)
    for _ in range(6):
        if running()!=old_pid:break
        time.sleep(.3)
    if running()==old_pid:
        # ActivityManager can keep a recently-visible process protected from "am kill".
        # Simulate abrupt process loss on this disposable emulator only, without
        # force-stopping the package (which explicitly cancels Android jobs).
        shell('am','crash','--user','current',old_pid)
        for _ in range(30):
            if running()!=old_pid:break
            time.sleep(.3)
    assert running()!=old_pid,'Android retained the original process'
    for _ in range(90):
        pid=running()
        if pid and pid!=old_pid:break
        time.sleep(1)
    if not pid:
        # OEM and OS batching can defer an eligible job. Make this visible in the result.
        response=shell('cmd','jobscheduler','run','-f',package,'110000000')
        assert 'Running job' in response,response
        print('The emulator batched the job. Forcing its eligible Android job for the dispatch check.',flush=True)
        for _ in range(60):
            pid=running()
            if pid and pid!=old_pid:break
            time.sleep(.3)
    else:print('Android dispatched the job without a forced scheduler command.',flush=True)
    assert pid and pid!=old_pid,'Android did not start a fresh process'
    for _ in range(90):
        try:state=shell('cmd','jobscheduler','get-job-state',package,'110000000')
        except subprocess.CalledProcessError as error:
            state=error.output or ''
            if not any(term in state.lower() for term in ('unknown','not found','could not find','no such job')):raise
        if any(term in state.lower() for term in ('unknown','not found','could not find','no such job')):break
        time.sleep(.4)
    else:raise AssertionError('The Android job did not finish.')
    current=next((s for s in shell('dumpsys','activity','activities').splitlines() if 'topResumedActivity=' in s),'')
    assert package not in current,'Mail worker opened an activity'
    shell('am','start','-W','-n',package+'/.MainActivity')
    # Android may restore the previous sheet.
    try:find('Email accounts',attempts=1)
    except AssertionError:
        tap('Open menu');tap('Actions',exact_text=True);tap('Connections',exact_text=True);tap('Gmail and Outlook',exact_text=True)
    find('Background mail check passed at',scroll=True)
    find('Scheduled mail and reply checks',scroll=True)
    find('Refresh mail tasks',scroll=True,exact_text=True)
    print('Android registered a persisted mail job, cold-started a new process, read the encrypted queue without opening an activity, and recorded completion.',flush=True)

def running():
    return shell('sh','-c','pidof '+package+' || true').strip()

if __name__=='__main__':
    with reduced_motion():check()
