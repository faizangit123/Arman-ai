"""Build vector paths, Android resources and launcher previews from one ribbon construction."""
import os, subprocess, base64, json
from pathlib import Path
os.chdir(Path(__file__).resolve().parent.parent/'Brand')
res=Path('android/res')
def write(path,data):
 p=Path(path);p.parent.mkdir(exist_ok=True,parents=True);p.write_text(data)
def png(svg,dest,width):
 p=Path(dest);p.parent.mkdir(exist_ok=True,parents=True)
 subprocess.run(['inkscape',str(svg),'--export-filename='+str(p),'--export-width='+str(width)],check=True,stdout=subprocess.DEVNULL)
# Hand-drawn ribbon segments in the same coordinate space as the C08 mark study.
back='M 96,122 L 129,65 C 145,38 184,38 201,66 L 264,176 C 238,146 208,141 180,151 C 166,126 150,104 130,105 C 116,105 104,111 96,122 Z'
bottom='M 118,232 C 145,221 180,164 218,153 C 242,146 258,161 265,178 C 280,209 258,237 229,237 C 197,237 185,205 151,217 C 141,220 133,226 118,232 Z'
front='M 101,114 C 81,149 52,181 63,210 C 73,238 105,244 133,225 C 172,198 199,161 230,160 C 247,159 260,167 267,182 C 252,145 220,134 184,149 C 156,161 128,181 108,164 C 96,154 94,134 106,114 L 113,108 Q 106,110 101,114 Z'
# Fill a narrow overlap beneath the folds.
back=back.replace('96,122','94,128').replace('180,151','182,156').replace('264,176','264,177')
front=front.replace('M 101,114 C 81,149 52,181 63,210','M 104,108 L 67,172 C 60,185 58,198 63,210').replace('106,114 L 113,108 Q 106,110 101,114','107,114 L 116,108 Q 109,110 104,108')
back=back.replace("94,128","89,134")
front=front.replace("M 104,108","M 95,124").replace("L 116,108 Q 109,110 104,108","Q 103,116 95,124")
segments=[(back,(159,49,179,164),['#FFAA88','#F47B55','#D24427']),(bottom,(191,177,239,232),['#9B3324','#E15B3B','#FF8863']),(front,(81,145,197,218),['#B73F26','#F9774E','#FFB498'])]
mono='M 67,172 L 129,65 C 145,38 184,38 201,66 L 264,176 C 280,209 258,237 229,237 C 197,237 185,205 151,217 C 139,221 123,237 101,237 C 72,237 49,205 67,172 Z M 180,151 C 166,126 150,104 130,105 C 100,105 86,146 107,164 C 126,181 151,165 180,151 Z'
def svg(v,w,h,body):
 return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="{v}" width="{w}" height="{h}">{body}</svg>'
defs='';mark=''
for i,(path,(x,y,a,b),stops) in enumerate(segments):
 defs+=f'<linearGradient id="p{i}" gradientUnits="userSpaceOnUse" x1="{x}" y1="{y}" x2="{a}" y2="{b}">'+''.join(f'<stop offset="{j/2:g}" stop-color="{color}"/>' for j,color in enumerate(stops))+'</linearGradient>'
 mark+=f'<path fill="url(#p{i})" d="{path}"/>'
mark='<defs>'+defs+'</defs>'+mark
write('ribbon.svg',svg('54 39 222 205',444,410,mark))
for name,color in [('charcoal','#232222'),('reversed','#fff')]:write('ribbon_'+name+'.svg',svg('54 39 222 205',444,410,f'<path fill-rule="evenodd" fill="{color}" d="{mono}"/>'))
# Bespoke outlined capitals. No font installation is required.
A='M0 60 L24 0 H34 L58 60 H46 L41 47 H17 L12 60 Z M21 37 H37 L29 16 Z'
R='M0 60 V0 H24 C52 0 54 32 35 38 L51 60 H37 L23 40 H11 V60 Z M11 10 V30 H23 C39 30 39 10 23 10 Z'
M='M0 60 V0 H11 L29 27 L47 0 H58 V60 H47 V18 L29 44 L11 18 V60 Z'
N='M0 60 V0 H10 L41 40 V0 H52 V60 H42 L11 20 V60 Z'
I='M0 0 H11 V60 H0 Z'
letters=''.join(f'<path transform="translate({x} 0)" d="{path}"/>' for x,path in zip([0,64,123,187,251,326,391],[A,R,M,A,N,A,I]))
for form in ['horizontal','stacked']:
 for mode,color in [('light','#232222'),('dark','#FFFFFF')]:
  label=f'<g fill-rule="evenodd" fill="{color}">{letters}</g>'
  if form=='horizontal': art=svg('0 0 564 126',1128,252,f'<g transform="translate(-27 -18) scale(.57)">{mark}</g><g transform="translate(151 33)">{label}</g>')
  else:art=svg('0 0 422 278',844,556,f'<g transform="translate(65 -35) scale(.88)">{mark}</g><g transform="translate(10 206)">{label}</g>')
  write(f'arman_{form}_{mode}.svg',art)
def vector(content,size=108,view=400):
 return f'<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt" android:width="{size}dp" android:height="{size}dp" android:viewportWidth="{view}" android:viewportHeight="{view}"><group android:translateX="{view/2-165}" android:translateY="{view/2-153}">{content}</group></vector>'
vc=''
for path,(x,y,a,b),stops in segments:
 vc+=f'<path android:pathData="{path}"><aapt:attr name="android:fillColor"><gradient android:type="linear" android:startX="{x}" android:startY="{y}" android:endX="{a}" android:endY="{b}" android:startColor="{stops[0]}" android:centerColor="{stops[1]}" android:endColor="{stops[2]}"/></aapt:attr></path>'
write(res/'drawable-v24/arman_foreground.xml',vector(vc))
one=f'<path android:fillColor="#FFFFFFFF" android:pathData="{mono}"/>'
write(res/'drawable/arman_monochrome.xml',vector(one))
write(res/'drawable/arman_notification.xml',vector(one,24,256))
write(res/'values/arman_colors.xml','<resources><color name="arman_ivory">#FAF5EC</color><color name="arman_coral">#E65134</color><color name="arman_ink">#232222</color></resources>')
for ver in (26,33):
 write(res/f'mipmap-anydpi-v{ver}/ic_arman.xml','<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/arman_ivory"/><foreground android:drawable="@drawable/arman_foreground"/>'+('<monochrome android:drawable="@drawable/arman_monochrome"/>' if ver==33 else '')+'</adaptive-icon>')
write('store.svg',svg('0 0 300 300',512,512,'<rect width="300" height="300" fill="#FAF5EC"/><g transform="translate(-15,-3)">'+mark+'</g>'))
write('legacy.svg',svg('0 0 300 300',512,512,'<circle cx="150" cy="150" r="148" fill="#FAF5EC"/><g transform="translate(18 27.6) scale(.8)">'+mark+'</g>'))
pic=base64.b64encode(Path('../Review/LOD0.png').read_bytes()).decode()
write('assistant.svg',svg('0 0 256 256',256,256,f'<defs><clipPath id="clip"><circle cx="128" cy="128" r="127"/></clipPath></defs><image clip-path="url(#clip)" width="256" height="256" xlink:href="data:image/png;base64,{pic}"/>'))
png('store.svg','store.png',512);png('assistant.svg','assistant.png',256)
for density,w in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'],[48,72,96,144,192]):
 png('legacy.svg',res/f'mipmap-{density}/ic_arman.png',w)
 png('assistant.svg',res/f'drawable-{density}/arman_bubble.png',w)
