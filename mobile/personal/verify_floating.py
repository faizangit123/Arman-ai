"""Exercise the full edition's floating service, real window, and background controls."""
import re
import subprocess
from pathlib import Path
import time
import xml.etree.ElementTree as ET
from verify_actions import enter, wait_foreground
from verify_meeting_reminder import enter_keyboard_path
from verification.panel_evidence import displayed_clock, focused_panel
from verify_meeting import read_test_screen
from verify_meeting import adb, apk, device, find, install_release, package, reduced_motion, reset_activity, shell, tap


def orb():
    windows=shell("dumpsys","window","windows")
    for block in re.split(r"(?=Window #\d+ Window\{)",windows):
        if block.startswith("Window #") and "ty=APPLICATION_OVERLAY" in block and package in block.splitlines()[0]:
            match=re.search(r"(?:\bmFrame=|\bframe=)\[(\d+),(\d+)\]\[(\d+),(\d+)\]",block)
            if match:return tuple(map(int,match.groups()))


def wait_orb(visible=True):
    for _ in range(30):
        bounds=orb()
        if bool(bounds)==visible:return bounds
        time.sleep(.25)
    raise AssertionError("Floating orb visibility did not become "+str(visible))


def notification_action(label):
    shell("cmd","statusbar","expand-notifications")
    try:
        tap(label,exact_text=True,attempts=2)
    except AssertionError:
        # Android normally hides the actions on a collapsed silent notification.
        bounds=find("Arman floating assistant",scroll=True,attempts=6)
        x=(bounds[0]+bounds[2])//2
        y=(bounds[1]+bounds[3])//2
        # Use the expand button on Arman's row. Dragging the title can scroll
        # the entire shade when other notifications are already present.
        tree=ET.fromstring(shell("cat","/sdcard/arman-meeting-ui.xml"))
        for node in tree.iter("node"):
            if node.get("resource-id") != "android:id/expand_button":
                continue
            left,top,right,bottom=map(int,re.findall(r"\d+",node.get("bounds","")))
            if top <= y <= bottom:
                shell("input","tap",str((left+right)//2),str((top+bottom)//2))
                break
        else:
            shell("input","swipe",str(x),str(y),str(x),str(y+250),"450")
        tap(label,exact_text=True)
    shell("cmd","statusbar","collapse")
    time.sleep(.8)  # Let the shade close before opening the next action.


def current_window():
    token = focused_panel(shell("dumpsys", "window", "windows"), package)
    if not token:
        raise AssertionError("Expected the foreground Arman activity.")
    return token


def clock_answer(question, compact, previous=None):
    for _ in range(10):
        tree = read_test_screen()
        if tree is not None:
            stamp = displayed_clock(tree, package, question, compact)
            if stamp and (not previous or stamp == previous):
                return stamp
        time.sleep(.45)
    raise AssertionError("The expected test turn and time were not visible in the same chat.")


def check():
    install_release()
    shell("pm","grant",package,"android.permission.POST_NOTIFICATIONS")
    prior=shell("cmd","appops","get",package,"SYSTEM_ALERT_WINDOW")
    previous=re.search(r"SYSTEM_ALERT_WINDOW: (allow|deny|ignore|default|foreground)",prior)
    shell("cmd","appops","set",package,"SYSTEM_ALERT_WINDOW","allow")
    try:
        reset_activity()
        enter_keyboard_path()
        tap("Open menu");tap('Actions',exact_text=True);tap("Connections",exact_text=True);tap("Start floating assistant",scroll=True,exact_text=True)
        left,top,right,bottom=wait_orb()
        shell("input","keyevent","KEYCODE_HOME")
        cx,cy=(left+right)//2,(top+bottom)//2
        # Move the orb to the opposite edge and open the compact assistant over Home.
        width=int(re.findall(r"(\d+)x\d+",shell("wm","size"))[-1])
        shell("input","swipe",str(cx),str(cy),str(70 if left>width/2 else width-70),str(cy+80),"500")
        for _ in range(20):
            x,y,r,b=wait_orb()
            if abs(x-left)>200:break
            time.sleep(.2)
        assert abs(x-left)>200,((left,top,right,bottom),(x,y,r,b))
        shell("input","tap",str((x+r)//2),str((y+b)//2))
        find("Minimize assistant")
        question = "what time is it"
        token = current_window()
        enter(question, chunk_size=1)
        stamp = clock_answer(question, True)
        if current_window() != token:
            raise AssertionError("Window changed before expansion.")
        # The app can expand into full screen and the edge control can reopen
        # the same conversation. Verify the new compact window before minimizing.
        folder = Path(apk).parent / "screenshots"
        folder.mkdir(exist_ok=True)
        (folder / "06-floating.png").write_bytes(subprocess.check_output([adb, "-s", device, "exec-out", "screencap", "-p"]))
        tap("Expand assistant window")
        wait_foreground(package)
        clock_answer(question, False, stamp)
        if current_window() != token:
            raise AssertionError("Expansion replaced the foreground window.")
        shell("input","keyevent","KEYCODE_HOME")
        x,y,r,b=wait_orb()
        shell("input","tap",str((x+r)//2),str((y+b)//2))
        find("Minimize assistant")
        clock_answer(question, True, stamp)
        tap("Minimize assistant")
        wait_orb()
        notification_action("Hide")
        wait_orb(False)
        notification_action("Show")
        assert abs(wait_orb()[0]-x)<4
        notification_action("Quit")
        wait_orb(False)
        print("Observed a typed turn across same-window expansion and compact return, plus drag, minimize, hide, edge restore and quit. Audio unverified.",flush=True)
    finally:
        shell("cmd","statusbar","collapse")
        shell("am","force-stop",package)
        shell("cmd","appops","set",package,"SYSTEM_ALERT_WINDOW",previous[1] if previous else "default")


if __name__=="__main__":
    with reduced_motion():check()
