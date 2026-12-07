"""Check durable note editing and a daily reminder through the signed Android UI."""
import time
from verify_actions import enter
from verify_meeting import find, install_release, package, reduced_motion, reset_activity, shell, tap


def type_into(label,text):
    tap(label)
    shell('input','text',text.replace(' ','%s'))
    if 'mInputShown=true' in shell('dumpsys','input_method'):shell('input','keyevent','4')


def check():
    stamp=str(time.time_ns())[-7:]
    note='Blue'+stamp
    task='Stretch'+stamp
    install_release()
    shell('pm','grant',package,'android.permission.POST_NOTIFICATIONS')
    reset_activity()
    enter('Remember '+note)
    find('Saved in your phone memory.')
    reset_activity()
    tap('Open menu',exact_text=True)
    tap('My notes',scroll=True)
    type_into('Search saved notes',note)
    tap(note,exact_text=True,attributes=('content-desc',))
    tap('Edit note',exact_text=True)
    tap('Edit saved note')
    shell('input','keycombination','KEYCODE_CTRL_LEFT','KEYCODE_A')
    shell('input','text',note+'Updated')
    find(note+'Updated',exact_text=True,attributes=('text',))
    shell('input','keyevent','4')
    tap('Save changes')
    find('Note updated.')
    reset_activity()
    tap('Open menu',exact_text=True)
    tap('My notes',scroll=True)
    type_into('Search saved notes',note+'Updated')
    tap(note+'Updated',exact_text=True,attributes=('content-desc',))
    tap('Delete note')
    tap('Delete',exact_text=True)
    find('No matching notes.')
    print('Verified saved note search, editing across restart, and approved deletion.',flush=True)
    reset_activity()
    request='Remind me every day at 9 AM to '+task
    enter(request)
    tap('Continue',exact_text=True)
    find('Recurring reminder scheduled')
    reset_activity()
    enter(request)
    find('already scheduled')
    reset_activity()
    tap('Open menu',exact_text=True)
    tap('Notes, reminders and tools',exact_text=True)
    tap('Reminders',scroll=True)
    tap('Cancel reminder · '+task,scroll=True)
    tap('Continue')
    find('Reminder cancelled.',scroll=True)
    print('Android retained the daily reminder across restart, rejected a duplicate and verified cancellation.')

if __name__=='__main__':
    with reduced_motion(): check()
