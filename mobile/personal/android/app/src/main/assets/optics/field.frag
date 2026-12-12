precision highp float;
varying vec2 uv;
uniform vec2 aspect, gaze;
uniform float t, audio, fraction, intro, px;
uniform int scene;
uniform vec4 reveal;
uniform vec3 motion;
const vec3 cyan=vec3(.045,.85,1.);
const vec3 ice=vec3(.51,.977,1.);
const vec3 lime=vec3(.78,1.,.015);
const vec3 silver=vec3(.75,.88,.94);
float hot(float d,float r){float a=d/r;return 1./(1.+a*a);}
float line(float d){return 1.-smoothstep(.0,px*1.25,abs(d));}
float fill(float d){return 1.-smoothstep(-px,px,d);}
float segment(vec2 p,vec2 a,vec2 b){
 vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 flare(vec2 p){
 return cyan*(1.45*hot(length(p),.042)+.52*hot(length(p),.135)+
 .7*hot(length(p*vec2(1.,25.)),.17)+.58*hot(length(p*vec2(22.,1.)),.115))
 +vec3(1.)*hot(length(p),.019);
}
vec3 eyes(vec2 p,float energy){
 float blink=1.-.94*hot(mod(t+1.3,5.7)-2.85,.051);
 p-=gaze*.045+vec2(.012*sin(t*1.35),.013*cos(t*.96));
 p.x=abs(p.x);
 p.y-=(p.x-.37)*.43;
 float u=(p.x-.37)/.256;
 float arch=max(0.,1.-u*u)*blink;
 float d=max(abs(p.y+.032*arch)-(.049+.014*energy)*arch,abs(p.x-.37)-.256);
 return vec3(1.38)*fill(d)+cyan*(.9*hot(d,.024)+(.48+energy*.55)*hot(d,.071))*
  (1.-smoothstep(.22,.36,abs(p.x-.37)))+cyan*.13*hot(length(p*vec2(.46,1.)-vec2(.17,0.)),.15);
}
// Sloping extruded mirror beams. Reflections are parameterized by the local
// bevel normal, a moving strip light and the opposite leg's occlusion.
vec3 mark(vec2 p,bool startup){
 p/=startup?reveal.x:1.;
 p.x-=gaze.x*.03*p.y;
 float h=.81, top=.76;
 float y=(top-p.y)/1.49;
 float x=abs(p.x);
 float outer=x-(.164+h*y);
 float inner=h*y-.164-x;
 float d=max(max(outer,inner),max(p.y-top,-.73-p.y));
 float depth=.105*(1.-.42*y);
 float facet=max(max(outer+depth,inner-depth),max(p.y-top+.05,-.73-p.y));
 float strip=p.y-.44*p.x+.12*sin(t*.78)+.09*gaze.x;
 float cut=p.x-(.164-h*y);
 float side=step(0.,cut);
 vec3 metal=mix(vec3(.028,.088,.12),silver,.41+.37*cos(strip*5.-.94));
 metal+=.42*hot(strip-.73,.18)+.19*hot(strip-.66,.05);
 metal=mix(metal,vec3(.021,.114,.166)+.37*silver*hot(strip+.28,.23)+.28*cyan*hot(strip+.52,.075),side*.93);
 metal+=vec3(.12,.21,.22)*hot(outer+.049,.049);
 vec3 foot=(startup&&p.x>0.)?lime:cyan;
 metal=mix(metal,foot, smoothstep(.66,1.05,y)*.96);
 metal+=.019*vec3(sin(543.*strip)*sin(213.*strip));
 vec3 col=cyan*(.14*hot(d,.085)+.055*hot(d,.32));
 col=mix(col,vec3(.012,.11,.16)+cyan*(.24*hot(y-.87,.15)+.29*hot(strip+.59,.07)+.15*hot(y-.48,.09)),fill(facet));
 col+=ice*(.24+.46*hot(strip+.39,.11))*line(facet);
 if(cut>=0.)metal*=.5+.5*smoothstep(0.,.11,cut);
 if(cut<0.&&y<.42)metal+=silver*.5*hot(cut,.017);
 col=mix(col,metal,fill(d));
 col+=ice*(.67*line(d)+.12*hot(d,.014));
 col+=silver*.81*line(cut)*fill(d);
 col+=.83*flare(p-vec2(-.164-h*(.22+.035*sin(t)),top-1.49*(.22+.035*sin(t))));
 col+=.32*flare(p-vec2(.67,-.2));
 if(startup) col+=ice*hot(p.x+p.y*.32-reveal.z,.057)*fill(d);
 else col+=eyes((p-vec2(0.,-.36))*2.06,.13);
 return col;
}
vec3 floorLight(vec2 p){
 float y=p.y+.747;
 float l=1./(1.+p.x*p.x*2.);
 float rip=.62+.18*sin(y*214.)+.2*sin(323.*y+.7*sin(p.x*26.+t));
 return cyan*l*(.58*hot(y,.009)+.32*rip*hot(y,.062))+
  .86*flare(vec2(p.x,y))+.53*flare(vec2(abs(p.x)-.87,y));
}
vec3 ribbon(vec2 p){
 vec3 col=vec3(0.);
 for(int i=0;i<4;i++){
  float n=float(i);
  float a=n*.839+t*.17+.13*sin(t*.5+n);
  vec2 q=rot(a)*p;
  float v=.65+.12*sin(t*.76+n);
  float w=.93+.05*sin(2.*t+n);
  float z=sin(t*.94+n+q.x*2.8);
  float d=length(q/vec2(w,v))-.94-.055*z;
  float band=.11+.069*z;
  float f=abs(d+band*.4)/band;
  float shine=.4+.6*abs(sin(5.*q.y+n+t*.47));
  vec3 light=mix(vec3(.0,.64,1.),ice,.19*shine);
  light=mix(light,lime,smoothstep(.21,.81,p.x-.18*p.y));
  col+=light*(.14*hot(d,.09)+.72*hot(d,.008)+(.18+.09*sin(93.*f))*max(0.,1.-f)+.31*hot(d+band,.007))*shine;
  col+=light*hot(d,.024)*hot(q.x-.4*sin(t+n),.12);
 }
 return col;
}
vec3 fins(vec2 p){
 vec2 q=p+vec2(.84,.18);
 vec3 col=.9*flare(q);
 for(int i=0;i<9;i++){
  float n=float(i);
  float a=(n-3.3)*.172+.11+.023*sin(t*1.7+n)+audio*.115*sin(n*2.34+t*4.);
  vec2 f=rot(-a)*q;
  float l=1.18+.78*(.5+.5*sin(n*2.13+.61))+.25*audio;
  float d=max(max(-f.x,f.x-l+f.y*.44),max(f.y,-f.y-.16*f.x));
  float gate=smoothstep(.0,.42,f.x);
  float glass=hot(f.x-.78-.5*sin(t+n),.23);
  col+=cyan*(fill(d)*(.043+.19*glass+.08*audio)+.22*hot(d,.022)+line(d)*(.23+.67*glass))*gate;
  col+=ice*hot(length(vec2(f.x-l*.78,f.y)),.026)*(.15+audio);
 }
 return col;
}
vec3 speech(vec2 p){
 float a=abs(p.x);
 vec3 col=vec3(0.);
 for(int i=0;i<3;i++){
  float k=float(i);
  float r=a-.22*k;
  float d=max(.16-r,max(p.y-.44*(r-.29)-.09,1.1*(r-.94)-p.y-.22-.15*k));
  col+=mix(vec3(.005,.024,.035),cyan,.21*hot(d,.064)+.19*hot(r-.89,.12))*fill(d);
 }
 col+=cyan*.22*hot(p.y-.68*(a-.38)-.14,.095)*smoothstep(.24,.87,a);
 return col+eyes(p*.79,audio);
}
vec3 panels(vec2 p){
 vec3 col=vec3(0.);
 for(int i=0;i<7;i++){
  float k=float(i);
  float height=.42+k*.13+.024*sin(t*2.+k);
  float y=p.y+.59;
  float x=p.x+.89-k*.24-y*(.69-k*.09);
  float d=max(max(-y,y-height-.2*x),abs(x)-.133);
  float done=step((1.+k)/7.,fraction);
  vec3 tint=mix(cyan,lime,done);
  float beam=hot(y-.22-.21*sin(t*2.4+k),.23);
  col+=tint*(.45*line(d)+.23*hot(d,.018)+fill(d)*(.09+.18*beam+.25*done+.23*hot(x+.13,.042)));
  col+=tint*hot(length(vec2(x*.4,y)),.042)*(.26+.74*done);
 }
 return col;
}
vec3 badge(vec2 p){
 vec2 q=abs(p);
 float h=max(q.x,dot(q,vec2(.5,.866)))-.718;
 float edge=abs(h+.066)-.066;
 vec3 color=mix(cyan,lime,smoothstep(.34,.84,p.x+p.y*.58));
 vec3 col=color*(.22*fill(edge)+.12*hot(h,.16)+.81*line(edge)+.43*hot(edge,.034));
 vec2 a=vec2(-.41,.01),b=vec2(-.106,-.25),c=vec2(.426,.32);
 float d=min(segment(p,a,mix(a,b,min(1.,motion.z*3.4)+.001)),segment(p,b,mix(b,c,max(.001,(motion.z-.294)/.706))));
 col+=lime*motion.z*(1.12*fill(d-.048)+.61*hot(d,.084)+.19*hot(d,.24));
 return col+.56*flare(p-vec2(0.,.83));
}
void main(){
 vec2 p=uv*aspect;
 vec3 color=vec3(0.);
 if(scene==0)color=mark(p,false)+floorLight(p);
 if(scene==1)color=mark(p/.68,true)*reveal.w+floorLight(p)*(.37+motion.x)+motion.x*flare(p+vec2(0.,.747));
 if(scene==2||scene==8)color=ribbon(p)+(scene==2?eyes(p*1.44,.21):vec3(0.));
 if(scene==3)color=fins(p);
 if(scene==4)color=speech(p);
 if(scene==5)color=lime*.47*hot(length(p),.25)+cyan*.1*hot(length(p),.72);
 if(scene==6)color=panels(p);
 if(scene==7)color=badge(p);
 float mask=1.-smoothstep(.8,1.,max(abs(uv.x),abs(uv.y)));
 vec3 rgb=color*intro*mask;
 gl_FragColor=vec4(rgb,clamp(max(rgb.r,max(rgb.g,rgb.b)),0.,1.));
}
