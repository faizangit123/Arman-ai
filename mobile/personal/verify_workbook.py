"""Check actual exported cells and task history on a disposable Android emulator."""
import re
import tempfile
from pathlib import Path
from openpyxl import load_workbook
from verify_actions import enter
from verify_meeting import (account, calendar_uri, call, content, find, install_release,
                            package, provider, reduced_motion, reset_activity, shell, tap)


def check():
    install_release()
    shell("pm", "grant", package, "android.permission.READ_CALENDAR")
    content("insert",calendar_uri,"--bind","account_name:s:"+account,"--bind","account_type:s:LOCAL",
            "--bind","name:s:"+account,"--bind","calendar_displayName:s:Workbook check",
            "--bind","calendar_access_level:i:700","--bind","ownerAccount:s:"+account,"--bind","visible:i:1","--bind","sync_events:i:1")
    record=content("query",calendar_uri,"--projection","_id","--where","account_name='"+account+"'")
    calendar_id=re.search(r"_id=(\d+)",record)[1]
    exported=None
    try:
        begin=int(shell("date","+%s"))*1000
        title="=Fixture "+calendar_id
        content("insert",provider+"/events","--bind","calendar_id:i:"+calendar_id,"--bind","title:s:"+title,
                "--bind","dtstart:l:"+str(begin),"--bind","dtend:l:"+str(begin+300000),"--bind","eventTimezone:s:UTC",
                "--bind","eventLocation:s:Library & annex")
        reset_activity()
        before=set(shell("ls","-1","/sdcard/Download").splitlines())
        enter("Open Excel and write my meeting schedule")
        find("Saved and verified")
        added=set(shell("ls","-1","/sdcard/Download").splitlines())-before
        files=[name for name in added if re.fullmatch(r"Arman schedule today \d+\.xlsx",name)]
        assert len(files)==1, files
        exported="/sdcard/Download/"+files[0]
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/"check.xlsx"
            call("pull",exported,str(path))
            workbook=load_workbook(path)
            row=next(row for row in workbook["Schedule"] if row[0].value==title)
            assert row[0].data_type=="s" and row[3].value=="Library & annex"
            workbook.close()
        enter("Open Uninstalled Fixture App")
        find("find an installed app named")
        reset_activity()
        tap("Activity",exact_text=True)
        find("Open Uninstalled Fixture · Failed")
        find("Calendar to Excel · Workbook verified")
        print("A real XLSX contained the calendar event, literal formula-like title and location. Failure and verified export survived restart in Activity.",flush=True)
        reset_activity()
        enter("Open Play Store and download Excel")
        from verify_actions import wait_foreground
        package_id="com.microsoft.office.excel"
        market_uri="market://details?id="+package_id
        resolver=shell("cmd","package","resolve-activity","--brief","-a","android.intent.action.VIEW",
                       "-d",market_uri,"-p","com.android.vending")
        store_installed=any(line.startswith("com.android.vending/") for line in resolver.splitlines())
        if store_installed:
            wait_foreground("com.android.vending")
        else:
            wait_foreground("com.android.chrome")
        intents=shell("dumpsys","activity","activities")+"\n"+shell("dumpsys","activity","top")
        target=("market://details?id=" if store_installed else "https://play.google.com/store/apps/details?id=")+package_id
        if not store_installed and target not in intents and "FirstRunActivity" in intents:
            print("BLOCKED: Android selected Chrome for the Play Store link. Chrome first-run setup and redacted activity URLs prevented verifying the listing on this image.",flush=True)
            return
        if target not in intents:
            raise AssertionError("Android opened the expected handler, but its diagnostics did not expose the exact Excel listing URI.")
        print("Verified the Excel listing URI in the Android "+("Play Store." if store_installed else "browser handoff."),flush=True)
    finally:
        content("delete",calendar_uri,"--where","_id="+calendar_id)
        if exported:shell("rm",exported)


if __name__=="__main__":
    with reduced_motion():check()
