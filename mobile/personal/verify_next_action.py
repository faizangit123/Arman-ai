"""Exercise a real two-turn day brief on a disposable Android emulator."""
import re
import time
from verify_actions import enter
from verify_local_chat import screenshot
from verify_meeting import (account, calendar_uri, call, content, find, install_release,
                            package, provider, reduced_motion, reset_activity, shell, stamp, tap)
from verify_voice import inject, prepare_audio


def wait_for_mic(pid, after_results):
    for _ in range(130):
        log=call('logcat','-d','--pid='+pid,'-s','ExpoSpeechService')
        turns=log.split('onResults(), results:')
        if len(turns)>after_results and turns[-1].count('Start recognition.') >= (1 if after_results else 2):
            time.sleep(.95)
            return
        time.sleep(.2)
    raise AssertionError('The microphone did not reopen for the next spoken turn.')


def check():
    install_release()
    prepare_audio()
    for permission in ('READ_CALENDAR','POST_NOTIFICATIONS','RECORD_AUDIO'):
        shell('pm','grant',package,'android.permission.'+permission)
    content('insert',calendar_uri,'--bind','account_name:s:'+account,'--bind','account_type:s:LOCAL',
            '--bind','name:s:'+account,'--bind','calendar_displayName:s:Day brief check',
            '--bind','calendar_access_level:i:700','--bind','ownerAccount:s:'+account,
            '--bind','visible:i:1','--bind','sync_events:i:1')
    row=content('query',provider+'/calendars','--projection','_id','--where',"account_name='"+account+"'")
    calendar_id=re.search(r'_id=(\d+)',row)[1]
    prior=shell('cmd','connectivity','airplane-mode')
    task='Pack folder '+stamp
    reminder_created=False
    try:
        shell('cmd','connectivity','airplane-mode','enable')
        begin=(int(shell('date','+%s'))+900)*1000
        title='Orchid '+stamp
        content('insert',provider+'/events','--bind','calendar_id:i:'+calendar_id,
                '--bind','title:s:'+title,'--bind','dtstart:l:'+str(begin),
                '--bind','dtend:l:'+str(begin+1800000),'--bind','eventTimezone:s:UTC',
                '--bind','eventLocation:s:Garden room')
        reset_activity()
        find('Type a message',exact_text=True)
        screenshot('home-1.7')
        enter('Remind me in 30 minutes to '+task)
        tap('Continue',exact_text=True)
        find('Reminder scheduled')
        reminder_created=True
        enter('What should we do next?')
        find('Do that',exact_text=True)
        screenshot('offer-1.7')
        tap('Not now',exact_text=True)
        find('I’ll leave it there')
        enter('Do that')
        find('What would you like me to do?')
        reset_activity()
        tap('Speak to Arman',exact_text=True)
        pid=shell('pidof',package).split()[0]
        wait_for_mic(pid,0)
        inject('offer')
        wait_for_mic(pid,1)
        inject('accept')
        find(title,attempts=16)
        find(task,attempts=3)
        print('Two microphone turns retrieved the seeded calendar event and scheduled reminder summary in airplane mode. Declined offers could not be replayed.',flush=True)
    finally:
        content('delete',calendar_uri,'--where','_id='+calendar_id)
        if prior!='enabled':shell('cmd','connectivity','airplane-mode','disable')
        if reminder_created:
            reset_activity()
            tap('Open menu');tap('Notes, reminders and tools',scroll=True)
            tap('Reminders',scroll=True,exact_text=True)
            tap('Cancel reminder · '+task,scroll=True)
            tap('Continue',exact_text=True)


if __name__=='__main__':
    with reduced_motion():check()
