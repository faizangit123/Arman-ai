"""Exercise Android's real contacts provider, dialer and SMS composer on a disposable emulator."""
import re
import time
from verify_actions import enter, wait_foreground
from verify_meeting import content, find, install_release, package, reduced_motion, reset_activity, shell


def check():
    install_release()
    shell('pm','grant',package,'android.permission.READ_CONTACTS')
    name='Zev '+str(time.time_ns())[-4:]
    number='+12025550146'
    raw='content://com.android.contacts/raw_contacts'
    data='content://com.android.contacts/data'
    marker='arman-check-'+str(time.time_ns())
    content('insert',raw,'--bind','account_name:s:'+marker,'--bind','account_type:s:local')
    row=content('query',raw,'--projection','_id','--where',f"account_name='{marker}'")
    contact_id=re.search(r'_id=(\d+)',row)[1]
    try:
        for mime,value in [('name',name),('phone_v2',number)]:
            content('insert',data,'--bind','raw_contact_id:i:'+contact_id,'--bind','mimetype:s:vnd.android.cursor.item/'+mime,'--bind','data1:s:'+value)
        reset_activity()
        enter('Call '+name)
        wait_foreground('dialer')
        find('0146')
        print('Resolved the seeded contact by name and verified its number in the Android dialer.',flush=True)
        reset_activity()
        enter('Text '+name+' saying Bring the blue folder')
        wait_foreground('messaging')
        find('Bring the blue folder')
        print('Verified the requested text in the Android SMS composer. No call placed or message sent.',flush=True)
        reset_activity()
        enter('Call Nonexistent Fixture')
        find('Which phone number')
        enter('cancel')
        find('Cancelled.')
    finally:
        content('delete',raw,'--where','_id='+contact_id)

if __name__=='__main__':
    with reduced_motion(): check()
