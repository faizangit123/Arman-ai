#version 300 es
precision highp float;
precision highp int;
in vec3 p;
in vec3 n;
uniform int part;
uniform vec2 gaze;
uniform float a[23];
uniform mat3 basis;
out vec4 frag;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
vec3 lerp(vec3 x,vec3 y,float f){return mix(x,y,sat(f));}
vec2 lid(int i){
 vec3 S=vec3(inversesqrt(a[5]),a[5],inversesqrt(a[5]));
 vec3 center=i==0?vec3(-.111183,.088427,.368615):vec3(.115735,.053966,.380808);
 return ((transpose(basis)*(p-vec3(a[3],a[4],0.)))/S-center).xy-gaze;
}
vec3 shade(vec3 N) {
 if(part==-1) {
  float lift=clamp(a[4]-.5*(a[5]-1.),-.14,.32);
  float r=1.+lift*1.13,dx=p.x-a[3]*.81,dy=p.y+.669-.046*dx;
  float pen=exp(-sq((dx-.138)/(.392*r))-sq(dy/(.081*r)));
  float core=exp(-sq((dx-.063)/(.219*r))-sq((dy+.012)/(.043*r)));
  float amount=sat(.78-2.1*lift);
  return lerp(lerp(vec3(250,245,236),vec3(144,82,60),pen*amount*.323),vec3(148,68,36),core*amount*.163);
 }
 float M=dot(N,vec3(-.457,.627,.63)),k=sat(.465+.535*M);
 float sheen=exp(-15.*(sq(N.x+.325)+sq(N.y-.395)+sq(N.z-.842)));
 float side=pow(sat(1.-N.z),2.4);
 float edge=side*(.64+.36*sat(N.y+.45));
 if(part==1||part==2){
   vec3 r=N*(2.*N.z)-vec3(0,0,1);
   float broad=exp(-1.5*(sq(r.x+.62)+sq(r.y-.72)+sq(r.z-.42)));
   float u=(r.x+.55)*.93-(r.y-.51)*.37,v=(r.y-.51)*.93+(r.x+.55)*.37;
   float soft=1./(1.+exp(min(60.,7.*(sq(u/.258)+sq(v/.61)+sq((r.z-.6)/.69)-1.))));
   float light=soft*(.25+.75*sat(.63+v))*sat(r.z*3.+.23);
   float glint=exp(-13.*(sq(r.x-.87)+sq(r.y-.13)+sq(r.z-.4)));
   float value=.058+.111*broad+.56*light+.084*glint+exp(-28.*sq(N.y+.57))*sat(N.z)*.055+.036*side;
   vec3 gloss=vec3(1.015,1.,.97)*255.*value;
   vec2 E=lid(part-1);
   float rad=length(vec2((E.x-E.y*(part==2?.074:.21))/.058,E.y/.088));
   vec3 white=lerp(vec3(179,156,140),vec3(255,252,245),.52+.44*M+.18*sat(1.-rad));
   return lerp(gloss,white,a[13]*sat((rad-1.15+.6*a[13])*16.));
 }
 vec3 low=vec3(181,63,37),mid=vec3(235,104,63),high=vec3(253,156,110);
 if(part==3){low=vec3(133,63,44);mid=vec3(180,96,70);high=vec3(216,147,121);}
 if(part==4){low=vec3(181,59,38);mid=vec3(231,104,73);high=vec3(253,154,116);}
 if(part==5){low=vec3(183,140,116);mid=vec3(226,190,166);high=vec3(250,223,205);}
 vec3 col=lerp(lerp(low,mid,k*1.88),high,(k-.53)/.47);
 col=lerp(col,vec3(255,234,215),sheen*(part==0?.53:.42));
 col=lerp(col,vec3(255,194,151),edge*(part==5?.19:.46));
 col+=1.04*sin(822.*p.x+341.*p.y+sin(672.*p.z))*sin(722.*p.y+174.*p.x);
 col=lerp(col,vec3(253,159,117),pow(sat(-N.y),4.)*.24);
 if(part==0)for(int i=0;i<2;i++){
  vec2 E=lid(i)/vec2(.0555,.084);
  E.x-=E.y*(i==1?.104:.33);
  float rr=length(E),l=sat(.51+.32*E.x-.43*E.y);
  float weight=sat((a[7+i]-.29)*1.45)*(1.-.7*abs(a[i+9]))*(1.-.74*abs(a[i+11]))*smoothstep(.12,.25,(transpose(basis)*(p-vec3(a[3],a[4],0))).z);
  col=lerp(col,vec3(124,28,11),.57*weight*exp(-sq((rr-.955)/.167))*(1.-.68*l));
  col=lerp(col,vec3(255,221,202),.49*l*weight*exp(-sq((rr-1.135)/.127)));
 }
 return col;
}
void main(){frag=vec4(shade(normalize(n))/255.,1.);}
