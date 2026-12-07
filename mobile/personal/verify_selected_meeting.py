"""Verify that a brief follows the chosen calendar occurrence after restart and refuses a moved event."""
import re
import xml.etree.ElementTree as ET
from verify_actions import enter
from verify_design import capture, tap
from verify_meeting import account,calendar_uri,content,find,install_release,package,provider,reduced_motion,reset_activity,shell,stamp


def check():
    install_release()
    for permission in ('READ_CALENDAR','POST_NOTIFICATIONS'):
        shell('pm','grant',package,'android.permission.'+permission)
    content('insert',calendar_uri,'--bind','account_name:s:'+account,'--bind','account_type:s:LOCAL',
            '--bind','name:s:'+account,'--bind','calendar_displayName:s:Occurrence review',
            '--bind','calendar_access_level:i:700','--bind','ownerAccount:s:'+account,'--bind','visible:i:1','--bind','sync_events:i:1')
    cid=re.search(r'_id=(\d+)',content('query',provider+'/calendars','--projection','_id','--where',"account_name='"+account+"'"))[1]
    title='Linen review '+stamp[-5:]
    room='Atrium '+stamp[-5:]
    try:
        when=(int(shell('date','+%s'))+87000)*1000
        for name,location,start in [('Earlier meeting','West room',when-300000),(title,room,when)]:
            content('insert',provider+'/events','--bind','calendar_id:i:'+cid,'--bind','title:s:'+name,
                    '--bind','dtstart:l:'+str(start),'--bind','dtend:l:'+str(start+1800000),'--bind','eventTimezone:s:UTC',
                    '--bind','eventLocation:s:'+location,'--bind','description:s:Review the actual fabric samples')
        reset_activity()
        enter('Show my calendar tomorrow')
        find(title)
        ui=ET.fromstring(shell('cat','/sdcard/arman-meeting-ui.xml'))
        listing=next(n.get('text','') for n in ui.iter('node') if 'On your calendar tomorrow:' in n.get('text','') and title in n.get('text',''))
        index=re.search(r'^(\d+)\. [^\n]*'+re.escape(title),listing,re.M)[1]
        reset_activity()
        enter('Prepare meeting number '+index)
        find('Where: '+room)
        tap('Open menu')
        tap('Meeting brief',scroll=True)
        tap('Open latest meeting brief',scroll=True)
        find(room)
        find('Remind me 15 minutes before',scroll=True)
        capture('meeting-brief-detail')
        tap('Ask a follow-up',scroll=True)
        enter('Where is it')
        find('It’s at '+room+'.',exact_text=True)
        capture('selected-meeting-follow-up')
        content('update',provider+'/events','--where',"calendar_id="+cid+" AND title='"+title+"'",
                '--bind','dtstart:l:'+str(when+3600000),'--bind','dtend:l:'+str(when+5400000))
        enter('Prepare meeting number '+index)
        find('That occurrence changed')
        print('Selected occurrence survived restart, returned its own location, then reported the calendar move.',flush=True)
    finally:
        content('delete',calendar_uri,'--where','_id='+cid)


if __name__=='__main__':
    with reduced_motion():check()
