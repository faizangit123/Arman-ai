attribute vec3 point,normal;
attribute vec2 tex;
uniform vec2 aspect;
uniform vec4 offset;
uniform vec3 turn;
varying vec3 surface,local;
varying vec2 st;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 vec3 p=point*offset.w;
 vec3 n=normal;
 p.xz=spin(turn.x)*p.xz;
 n.xz=spin(turn.x)*n.xz;
 p.yz=spin(turn.y)*p.yz;
 n.yz=spin(turn.y)*n.yz;
 p+=offset.xyz;
 surface=n;local=point;st=tex;
 float w=1.-p.z*.26;
 gl_Position=vec4(p.xy/aspect,-p.z*.25,w);
}
