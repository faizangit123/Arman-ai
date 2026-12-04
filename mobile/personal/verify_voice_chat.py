"""Play an open-ended spoken question to a signed APK in airplane mode."""
import time
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_voice import inject
from verify_local_chat import screenshot

def check():
    install_release()
    shell('pm','grant',package,'android.permission.RECORD_AUDIO')
    prior=shell('cmd','connectivity','airplane-mode')
    try:
        shell('cmd','connectivity','airplane-mode','enable')
        assert shell('cmd','connectivity','airplane-mode')=='enabled'
        reset_activity()
        tap('Speak to Arman',exact_text=True)
        pid=shell('pidof',package).split()[0]
        # Let the installed recognizer warm up on its first silent window.
        for _ in range(90):
            log=call('logcat','-d','--pid='+pid,'-s','ExpoSpeechService')
            if log.count('Start recognition.')>=2:
                break
            time.sleep(.2)
        else: raise AssertionError('The offline microphone did not reopen.')
        time.sleep(.9)
        inject('question')
        for _ in range(22):
            log=call('logcat','-d','--pid='+pid,'-s','ExpoSpeechService')
            if any('onResults()' in line and 'france' in line.lower() for line in log.splitlines()):
                break
            time.sleep(.25)
        else: raise AssertionError('The recognizer did not transcribe the microphone question.')
        find('Paris',attempts=45)
        screenshot('voice')
        tap('End voice conversation',exact_text=True)
        print('Offline voice passed. Android recognized a microphone question about France and the app generated an answer containing Paris.')
    finally:
        if prior!='enabled': shell('cmd','connectivity','airplane-mode','disable')

if __name__=='__main__':
    with reduced_motion(): check()
