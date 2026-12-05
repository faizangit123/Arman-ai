"""Create and verify an event and an explicitly remembered contact on a disposable device."""
import re
import time
from verify_actions import enter, wait_foreground
from verify_meeting import account, calendar_uri, content, find, install_release, package, provider, reduced_motion, reset_activity, shell


def check():
    install_release()
    for permission in ('READ_CONTACTS','READ_CALENDAR','WRITE_CALENDAR'):
        shell('pm','grant',package,'android.permission.'+permission)
    suffix=str(time.time_ns())[-8:]
    source='Arman fixture '+suffix
    title='Planning '+suffix
    name='Robin '+suffix
    raw='content://com.android.contacts/raw_contacts'
    data='content://com.android.contacts/data'
    calendar_id=contact_id=None
    try:
        content('insert',calendar_uri,'--bind','account_name:s:'+account,'--bind','account_type:s:LOCAL',
                '--bind','name:s:'+account,'--bind','calendar_displayName:s:'+source,'--bind','calendar_access_level:i:700',
                '--bind','ownerAccount:s:'+account,'--bind','visible:i:1','--bind','sync_events:i:1')
        row=content('query',calendar_uri,'--projection','_id','--where',"account_name='"+account+"'")
        calendar_id=re.search(r'_id=(\d+)',row)[1]
        reset_activity()
        request='Schedule a meeting called '+title+' tomorrow at 3 pm for 45 minutes in my '+source+' calendar'
        enter(request)
        find('45 minutes.')
        enter('Save it')
        find('Saved and verified on your calendar')
        where="calendar_id="+calendar_id+" AND title='"+title+"'"
        rows=content('query',provider+'/events','--projection','_id:dtstart:dtend','--where',where)
        start,end=map(int,re.search(r'dtstart=(\d+), dtend=(\d+)',rows).groups())
        assert end-start==45*60000
        enter(request)
        enter('Save it')
        find('Already on your calendar')
        assert content('query',provider+'/events','--projection','_id','--where',where).count('Row:')==1
        print('Verified one 45-minute event in the selected Android calendar after two approved submissions.',flush=True)
        content('insert',raw,'--bind','account_name:s:'+account,'--bind','account_type:s:local')
        row=content('query',raw,'--projection','_id','--where',"account_name='"+account+"'")
        contact_id=re.search(r'_id=(\d+)',row)[1]
        for mime,value in [('name',name),('phone_v2','+12025550146')]:
            content('insert',data,'--bind','raw_contact_id:i:'+contact_id,'--bind',
                    'mimetype:s:vnd.android.cursor.item/'+mime,'--bind','data1:s:'+value)
        enter('Remember my manager is '+name)
        find('when you say')
        reset_activity()
        enter('Dial my manager')
        wait_foreground('dialer')
        find('0146')
        reset_activity()
        enter('Forget who my manager is')
        find('Cleared the saved contact')
        enter('Dial my manager')
        find('Which phone number')
        print('The saved relationship survived restart, opened the verified dialer number and could be forgotten.',flush=True)
    finally:
        if calendar_id:content('delete',calendar_uri,'--where','_id='+calendar_id)
        if contact_id:content('delete',raw,'--where','_id='+contact_id)


if __name__=='__main__':
    with reduced_motion():check()
