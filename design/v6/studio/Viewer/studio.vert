#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform int part;
uniform vec2 gaze;
uniform float a[23];
uniform mat3 basis;
uniform vec3 center;
out vec3 p;
out vec3 n;
void main(){
 vec3 v=position; n=normal;
 if(part==-1){p=vec3(v.x*.97,(v.y+.032)*.97,0);gl_Position=vec4(v.xy,.98,1);return;}
 if(part<3){
  if(part!=0){
   float h=a[6+part],bend=a[8+part],tilt=a[10+part];
   v.x*=a[6];
   float d=position.x/.056;
   v.y=h*position.y+.044*bend*(.53-d*d)+position.x*tilt;
   v.z=v.z*(.37+.63*min(1.,h))+.009*(1.-min(1.,h))+(position.y-v.y)*.305;
   n.y/=max(.45,h);
   v.xy+=gaze;
   v.z-=dot(center.xy,gaze)*2.25;
  }
  vec3 S=vec3(inversesqrt(a[5]),a[5],inversesqrt(a[5]));
  v=basis*((v+center)*S)+vec3(a[3],a[4],0);
  n=basis*(n/S);
 }else{
  int i=14+(part-3)*3;
  v+=vec3(a[i],a[i+1],a[i+2]);
 }
 v.xy*=8.55/(8.6-v.z);
 p=v;
 gl_Position=vec4(v.x/.97,v.y/.97-.032,-v.z*.75,1.);
}
