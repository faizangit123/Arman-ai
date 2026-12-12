precision highp float;
uniform vec3 turn;
uniform float intensity,light;
varying vec3 surface,local;
varying vec2 st;
void main(){
 vec3 ice=vec3(.14,.852,1.);
 float s=max(0.,dot(surface,normalize(vec3(-.4,.5,.6))));
 vec2 edge=min(st,1.-st);
 float d=min(edge.x,edge.y);
 vec3 col;
 float a;
 if(turn.z<0.){
  float h=max(abs(local.x),abs(local.x)*.5+abs(local.y)*.866);
  float bevel=smoothstep(.78,.875,h);
  col=ice*(.05+.08*s+.58*bevel)*light;
  a=.8;
 }else{
  bool core=turn.z>0.;
  vec3 tint=core?vec3(.73,1.,.006):ice;
  float band=pow(max(0.,1.-abs(st.x+st.y-.6-.57*s)),8.);
  float rim=1.-smoothstep(.001,.019,d);
  col=tint*(.066+.12*s+.24*band+.09*pow(1.-d,12.)+rim*.8+(core?.46:0.));
  col+=vec3(.55)*rim*s;
  a=core?.86:.19+rim*.6;
 }
 gl_FragColor=vec4(col*intensity,a*intensity);
}
