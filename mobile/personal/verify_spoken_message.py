"""Exercise review, revision and radio submission through the real emulator microphone."""
import re
import time
from verify_meeting import (content, find, install_release, package, reduced_motion,
                            reset_activity, shell, tap)
from verify_next_action import wait_for_mic
from verify_voice import inject, prepare_audio


def check():
    install_release()
    prepare_audio()
    for perm in ("READ_CONTACTS","RECORD_AUDIO","SEND_SMS"):
        shell("pm","grant",package,"android.permission."+perm)
    raw="content://com.android.contacts/raw_contacts"
    data="content://com.android.contacts/data"
    marker="voice-review-"+str(time.time_ns())
    content("insert",raw,"--bind","account_name:s:"+marker,"--bind","account_type:s:local")
    row=content("query",raw,"--projection","_id","--where","account_name='"+marker+"'")
    cid=re.search(r"_id=(\d+)",row)[1]
    try:
        for field,value in [("name","Robin"),("phone_v2","+12025550146")]:
            content("insert",data,"--bind","raw_contact_id:i:"+cid,"--bind","mimetype:s:vnd.android.cursor.item/"+field,"--bind","data1:s:"+value)
        reset_activity();tap("Speak to Arman",exact_text=True)
        pid=shell("pidof",package).split()[0]
        wait_for_mic(pid,0);inject("compose")
        find("SMS review",attempts=15)
        wait_for_mic(pid,1);inject("revise")
        find("bring the blue folder",attempts=14)
        wait_for_mic(pid,2);inject("send")
        find("Android confirmed the SMS was sent",attempts=18)
        print("The microphone composed, revised and approved a single SMS. The emulator radio confirmed submission.",flush=True)
    finally:
        content("delete",raw,"--where","_id="+cid)


if __name__=="__main__":
    with reduced_motion():check()
