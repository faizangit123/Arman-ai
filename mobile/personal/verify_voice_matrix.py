"""Measure Home controls on the disposable test AVD, keeping frames in private TEMP."""
import json
from pathlib import Path
import subprocess
import tempfile
import time

from verify_meeting import adb, call, device, package, read_test_screen, reduced_motion, shell
from verification.home_reference import voice_disk
from verify_voice_dock import bounds, check as standard_home


def check():
    assert call("emu", "avd", "name").splitlines()[0].strip() == "ArmanV6"
    assert "Override size: 824x1784" in shell("wm", "size")
    assert "Override density: 320" in shell("wm", "density")
    assert shell("settings", "get", "system", "font_scale") == "1.0"
    standard_home()
    root = Path(__file__).resolve().parents[2]
    profiles = json.loads((root / "design/v6/Arman V6 Atlas/viewport.json").read_text(encoding="utf8"))
    profiles["Intermediate"] = [390, 844, 1]
    output = Path(tempfile.mkdtemp(prefix="arman-home-matrix-"))
    print("Local test frames", output, flush=True)
    results = {}
    errors = []
    try:
        for name, (width, height, scale) in profiles.items():
            if name != "Standard":
                shell("wm", "size", f"{width*2}x{height*2}")
                shell("settings", "put", "system", "font_scale", str(float(scale)))
                time.sleep(3)
            for attempt in range(9):
                tree = read_test_screen()
                if tree is None:
                    continue
                nodes = list(tree.iter("node"))
                if nodes and nodes[0].get("package") == package and any(n.get("text")=="Ready" for n in nodes):
                    try:
                        dock = [bounds(tree,label,2) for label in ("Open camera","Speak to Arman","Type a message")]
                        if abs(dock[1][0]-width/2)<2 and height*.68<dock[1][1]<height:
                            break
                    except AssertionError:
                        pass
                time.sleep(.7)
            else:
                errors.append(name+" unavailable")
                print(name,"missing Ready or controls",flush=True)
                continue
            expected_x, expected_y, diameter = voice_disk(name, width, height)
            results[name]=dock
            if abs(dock[1][0]-expected_x)>2 or abs(dock[1][1]-expected_y)>3:
                errors.append(name+" voice center")
            print(name, dock, flush=True)
            gap=min(118,round((min(width,480)-(36 if width<=360 else 48))*.324))
            for index,(x,y,w,h) in enumerate(dock):
                target=[50,diameter,50][index]
                if not (abs(w-target)<=1 and abs(h-target)<=1 and abs(y-dock[1][1])<=1 and
                        abs(x-width/2-(index-1)*gap)<=2 and 0<=x-w/2<x+w/2<=width and y+h/2<=height):
                    errors.append(name+" control "+str(index))
            assert not any(n.get("content-desc")=="Message or note" for n in nodes)
            assert shell("settings","get","system","font_scale")==str(float(scale))
            image=subprocess.check_output([adb,"-s",device,"exec-out","screencap","-p"],timeout=50)
            if image[:8]!=b"\x89PNG\r\n\x1a\n" or (int.from_bytes(image[16:20],"big"),int.from_bytes(image[20:24],"big"))!=(2*width,2*height):
                errors.append(name+" frame dimensions")
            else:
                (output/(name+".png")).write_bytes(image)
    finally:
        shell("settings","put","system","font_scale","1.0")
        shell("wm","size","824x1784")
        (output/"dock.json").write_text(json.dumps(results),encoding="utf8")
    assert not errors,errors
    print("Home control sizes, order, spacing and viewport checks passed.",flush=True)


if __name__=="__main__":
    with reduced_motion():
        check()
