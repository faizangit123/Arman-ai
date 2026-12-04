"""Play an open-ended spoken question to a signed APK in airplane mode."""
import time
from verify_meeting import call, find, install_release, package, reduced_motion, reset_activity, shell, tap
from verify_voice import inject, prepare_audio
from verify_local_chat import screenshot

def speak_request(clip, expected):
    reset_activity()
    tap('Speak to Arman',exact_text=True)
    pid=shell('pidof',package).split()[0]
    for _ in range(90):
        log=call('logcat','-d','--pid='+pid,'-s','ExpoSpeechService')
        if log.count('Start recognition.')>=2: break
        time.sleep(.2)
    else: raise AssertionError('The offline microphone did not reopen.')
    time.sleep(.9)
    inject(clip)
    for _ in range(22):
        log=call('logcat','-d','--pid='+pid,'-s','ExpoSpeechService')
        turns=log.partition('onResults(), results:')
        if turns[1] and any('transcript=' in line and expected in line.lower() for line in log.splitlines()): return
        time.sleep(.25)
    raise AssertionError('The recognizer did not transcribe '+clip)

def check():
    prepare_audio()
    install_release()
    shell('pm','grant',package,'android.permission.RECORD_AUDIO')
    prior=shell('cmd','connectivity','airplane-mode')
    try:
        shell('cmd','connectivity','airplane-mode','enable')
        assert shell('cmd','connectivity','airplane-mode')=='enabled'
        speak_request('question','france')
        find('Paris',attempts=45)
        screenshot('voice')
        tap('End voice conversation',exact_text=True)
        print('Offline voice passed. Android recognized a microphone question about France and the app generated an answer containing Paris.')
        speak_request('calendar','calendar')
        for _ in range(15):
            if any('topResumedActivity=' in line and 'com.google.android.calendar' in line for line in shell('dumpsys','activity','activities').splitlines()): break
            time.sleep(.2)
        else: raise AssertionError('Spoken request did not open Calendar.')
        print('Spoken “Open my calendar” launched Android Calendar in airplane mode.',flush=True)
    finally:
        if prior!='enabled': shell('cmd','connectivity','airplane-mode','disable')

if __name__=='__main__':
    with reduced_motion(): check()
