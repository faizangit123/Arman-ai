"""Compare real orbit pixels with normal and reduced motion on the Android home screen."""
import io
import subprocess
import time
from PIL import Image, ImageChops
from verify_meeting import adb, device, find, install_release, reduced_motion, reset_activity, shell

def frame():
    raw=subprocess.check_output([adb,'-s',device,'exec-out','screencap','-p'])
    image=Image.open(io.BytesIO(raw)).convert('RGB')
    w,h=image.size
    return image.crop((w//5,h//4,4*w//5,h//2))

def check():
    install_release()
    with reduced_motion():
        reset_activity()
        find('Brief me on my day',exact_text=True)
        time.sleep(1)
        first=frame()
        time.sleep(1.2)
        assert ImageChops.difference(first,frame()).getbbox() is None, 'Orb moved with reduced motion enabled'
        shell('settings','put','global','transition_animation_scale','1.0')
        time.sleep(.8)
        first=frame()
        time.sleep(1.3)
        assert ImageChops.difference(first,frame()).getbbox(), 'Orb did not move with animations enabled'
    print('Home orbit moved with animation enabled and remained still under Android reduced motion.')

if __name__=='__main__': check()
