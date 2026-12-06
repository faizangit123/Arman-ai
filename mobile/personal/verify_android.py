"""Install a release on an explicitly selected emulator and verify offline persistence."""
import argparse
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("adb")
parser.add_argument("serial")
parser.add_argument("apk")
parser.add_argument("--delivery", action="store_true", help="Wait for a background reminder to appear in Android.")
args = parser.parse_args()
adb, serial, apk = args.adb, args.serial, args.apk
if not serial.startswith("emulator-"):
    raise SystemExit("Select a disposable Android emulator for this test.")
package = "ai.arman.personal"

def command(*args):
    return subprocess.check_output([adb, "-s", serial, *args], timeout=90).decode("utf-8", "replace")

def node(label, scroll=False):
    for _ in range(16):
        command("shell", "uiautomator", "dump", "/sdcard/arman-ui.xml")
        tree = ET.fromstring(command("shell", "cat", "/sdcard/arman-ui.xml"))
        for item in tree.iter("node"):
            if any(label.casefold() in item.get(key, "").casefold() for key in ("text", "content-desc")):
                return item
        if scroll:
            command("shell","input","swipe","420","1530","420","580","410")
        time.sleep(1)
    raise AssertionError("Missing Android UI element: " + label)

def tap(label, scroll=False):
    bounds = node(label,scroll).get("bounds")
    x1,y1,x2,y2 = map(int,re.findall(r"\d+",bounds))
    command("shell","input","tap",str((x1+x2)//2),str((y1+y2)//2))

def goal(text, button="Ask Arman"):
    command("shell","uiautomator","dump","/sdcard/arman-ui.xml")
    screen=command("shell","cat","/sdcard/arman-ui.xml")
    if 'content-desc="Type a message"' in screen:
        tap("Type a message")
    elif 'text="Meet Arman"' in screen:
        tap("Use keyboard")
    tap("Message or note")
    command("shell","input","text",text.replace(" ","%s"))
    if "mInputShown=true" in command("shell","dumpsys","input_method"):
        command("shell","input","keyevent","4")
    tap(button)

def launch():
    command("shell","am","start","-W","-n",package+"/.MainActivity")

def replace_time(value):
    tap("Local reminder time",scroll=True)
    command("shell","input","keyevent","KEYCODE_MOVE_END",*(["KEYCODE_DEL"] * 16))
    command("shell","input","text",value)
    if "mInputShown=true" in command("shell","dumpsys","input_method"):
        command("shell","input","keyevent","4")

if "Success" not in command("install","-r",apk):
    raise RuntimeError("Android package installation failed")
command("shell","am","force-stop",package)
launch()
command("shell","wm","dismiss-keyguard")
goal("That message looks odd")
node("Paste the message")
goal("Please send me the six digits we just texted you","Check pasted message")
node("It asks for a private code")
print("Offline family-phrase scam check passed.")
note = "phonecheck" + str(int(time.time()))
goal("Remember " + note)
node("Saved in your phone memory")
command("shell","am","force-stop",package)
launch()
goal("Read my notes")
node(note)
print("APK installed. Offline natural-language save, process restart and recall passed on",serial)

command("shell","pm","grant",package,"android.permission.POST_NOTIFICATIONS")
tap("Message or note")
command("shell","input","text","reminder"+note)
if "mInputShown=true" in command("shell","dumpsys","input_method"):
    command("shell","input","keyevent","4")
tap("Phone tools",scroll=True)
tap("Local reminder time",scroll=True)
command("shell","input","text","2028-02-31%s09:30")
if "mInputShown=true" in command("shell","dumpsys","input_method"):
    command("shell","input","keyevent","4")
tap("Schedule reminder for this text",scroll=True)
for _ in range(4):
    command("shell","input","swipe","420","500","420","1600","300")
node("That calendar date or time does not exist")
tap("List upcoming reminders",scroll=True)
for _ in range(4):
    command("shell","input","swipe","420","500","420","1600","300")
node("No upcoming reminders")
print("Invalid February date rejected and Android schedule remained empty.")
phone_now=datetime.fromisoformat(command("shell","date","+%Y-%m-%dT%H:%M").strip())
future=(phone_now+timedelta(hours=1)).strftime("%Y-%m-%d%%s%H:%M")
replace_time(future)
tap("Schedule reminder for this text",scroll=True)
tap("List upcoming reminders",scroll=True)
tap("Cancel reminder · reminder"+note,scroll=True)
tap("Continue")
for _ in range(4):
    command("shell","input","swipe","420","500","420","1600","300")
node("Reminder cancelled.")
print("Offline Android notification scheduling, OS readback and cancellation flow passed.")

if args.delivery:
    phone_now = datetime.fromisoformat(command("shell", "date", "+%Y-%m-%dT%H:%M:%S").strip())
    due = (phone_now + timedelta(minutes=2)).replace(second=0)
    replace_time(due.strftime("%Y-%m-%d%%s%H:%M"))
    tap("Schedule reminder for this text", scroll=True)
    for _ in range(4):
        command("shell", "input", "swipe", "420", "500", "420", "1600", "300")
    node("Reminder scheduled for")
    command("shell", "input", "keyevent", "KEYCODE_HOME")
    deadline = time.monotonic() + (due - phone_now).total_seconds() + 120
    while time.monotonic() < deadline:
        # The disposable emulator belongs to this test. Only inspect Arman's active records.
        listing = command("shell", "dumpsys", "notification", "--noredact")
        active = listing.partition("Notification List:")[2].split("Ranking Config:", 1)[0]
        records = re.split(r"(?m)^\s*NotificationRecord\(", active)[1:]
        if any("pkg=" + package in row.splitlines()[0] and "reminder" + note in row for row in records):
            print("Android posted the timed reminder while the app was in the background.")
            break
        time.sleep(3)
    else:
        raise TimeoutError("The scheduled text did not appear in Android's active notifications.")
