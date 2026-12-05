"""Exercise Android's real contacts provider, dialer and SMS composer on a disposable emulator."""
import re
import time
from verify_actions import enter, wait_foreground
from verify_meeting import apk, content, find, install_release, package, reduced_motion, reset_activity, shell, tap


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
        enter('Dial '+name)
        wait_foreground('dialer')
        find('0146')
        print('Resolved the seeded contact by name and verified its number in the Android dialer.',flush=True)
        reset_activity()
        enter('Draft an SMS to '+name+' saying Bring the blue folder')
        find('SMS review')
        enter('Change the message to Bring the red folder')
        find('Bring the red folder',exact_text=True)
        enter('Open draft')
        wait_foreground('messaging')
        find('Bring the red folder')
        print('Verified the revised text in the Android SMS composer.',flush=True)
        reset_activity()
        shell('pm','grant',package,'android.permission.CALL_PHONE')
        enter('Call Zeev '+name.split()[-1])
        find('Phone call review')
        find(number)
        enter('Call now')
        try:
            for _ in range(30):
                if re.search(r'mCallState=([12])\b',shell('dumpsys','telephony.registry')):break
                time.sleep(.2)
            else:raise AssertionError('No outgoing emulator call was observed')
        finally:shell('input','keyevent','KEYCODE_ENDCALL')
        print('A confirmed spelling correction placed a call through the emulator radio.',flush=True)
        reset_activity()
        enter('Send an email to reviewer@example.org saying The draft is ready')
        find('Email review')
        enter('Change the subject to Test review')
        find('Test review',exact_text=True)
        enter('Cancel')
        find('Cancelled.')
        if 'personal.apk' in apk:
            reset_activity()
            shell('pm','grant',package,'android.permission.SEND_SMS')
            enter('Text '+name+' saying Emulator test only')
            find('SMS review')
            enter('Perfect, send it')
            find('Android confirmed the SMS was sent',attempts=22)
            print('The emulator radio returned RESULT_OK for the approved SMS.',flush=True)
        reset_activity()
        enter('Call Nonexistent Fixture')
        find('Which phone number')
        enter('cancel')
        find('Cancelled.')
    finally:
        content('delete',raw,'--where','_id='+contact_id)

if __name__=='__main__':
    with reduced_motion(): check()
