"""Render all named glTF clips as individually seekable segments for the offline review."""
from render import *
from concurrent.futures import ThreadPoolExecutor
load(0)
from render import clips
W=780
cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{W}','-r','25','-i','-','-filter_threads','1','-vf','scale=540:540:flags=lanczos:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-threads','3','-g','10','-preset','veryfast','-crf','16','-movflags','+faststart','Motion/Clips.mp4']
proc=sp.Popen(cmd,stdin=sp.PIPE)
index={};start=0
with ThreadPoolExecutor(max_workers=3) as pool:
 for name in clips:
  count=round(clips[name][0]*25)
  index[name]=[start/25,(start+count)/25];start+=count
  print(name,index[name],flush=True)
  for pic in pool.map(lambda j:frame(pose(name,j/count),W),range(count)):
   proc.stdin.write(pic.tobytes())
proc.stdin.close();assert proc.wait()==0
Path('Motion/chapters.json').write_text(json.dumps(index,indent=2))
