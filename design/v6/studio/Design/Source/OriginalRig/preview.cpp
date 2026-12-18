#include <cmath>
#include <algorithm>
#include <cstdint>
using namespace std;
struct V{
 float x,y,z;
 V operator*(float s)const{return {x*s,y*s,z*s};}
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V unit()const{return (*this)*(1.f/sqrtf(max(dot(*this),1e-12f)));}
};
float sat(float x){return max(0.f,min(1.f,x));}
V blend(V a,V b,float t){return a+(b-a)*sat(t);}
float sq(float x){return x*x;}
V shade(int mat,V n,V p,const float* eye){
 float f=n.z;
 float main=n.dot({-.457f,.627f,.63f});
 float k=sat(.465f+.535f*main);
 float sheen=expf(-15.f*(sq(n.x+.325f)+sq(n.y-.395f)+sq(n.z-.842f)));
 float side=powf(sat(1.f-f),2.4f);
 float edge=side*(.64f+.36f*sat(n.y+.45f));
 if(mat==1){
   V r=n*(2*f)-V{0,0,1};
   float broad=expf(-1.5f*(sq(r.x+.62f)+sq(r.y-.72f)+sq(r.z-.42f)));
   float a=(r.x+.55f)*.93f-(r.y-.51f)*.37f;
   float b=(r.y-.51f)*.93f+(r.x+.55f)*.37f;
   float soft=1.f/(1.f+expf(min(60.f,7.f*(sq(a/.258f)+sq(b/.61f)+sq((r.z-.60f)/.69f)-1))));
   float catchlight=soft*(.25f+.75f*sat(.63f+b))*sat(r.z*3+.23f);
   float glint=expf(-13*(sq(r.x-.87f)+sq(r.y-.13f)+sq(r.z-.4f)));
   float bottom=expf(-28*sq(n.y+.57f))*sat(f)*.055f;
   float v=.058f+.111f*broad+.56f*catchlight+.084f*glint+bottom+.036f*side;
   return V{v*1.015f,v,v*.97f}*255;
 }
 V deep[]={{181,63,37},{},{133,63,44},{181,59,38},{183,140,116}};
 V middle[]={{235,104,63},{},{180,96,70},{231,104,73},{226,190,166}};
 V light[]={{253,156,110},{},{216,147,121},{253,154,116},{250,223,205}};
 V color=blend(deep[mat],middle[mat],k*1.88f);
 color=blend(color,light[mat],(k-.53f)/.47f);
 color=blend(color,{255,234,215},sheen*(mat==0?.53f:.42f));
 color=blend(color,{255,194,151},edge*(mat==4?.19f:.46f));
 float bounce=powf(sat(-n.y),4)*.24f;
 color=blend(color,{253,159,117},bounce);
 if(mat==0){
  for(int i=0;i<2;i++){
   const float* e=eye+i*10;
   V d=p-V{e[0],e[1],e[2]};
   if(d.dot(d)>.02f)continue;
   float x=d.dot({e[3],e[4],e[5]})/.0555f;
   float y=d.dot({e[6],e[7],e[8]})/.084f;
   float u=x-y*(i?.104f:.33f);
   float rr=sqrtf(sq(u)+sq(y));
   float oc=expf(-sq((rr-.955f)/.167f));
   float lip=expf(-sq((rr-1.135f)/.127f));
   float l=sat(.51f+.32f*u-.43f*y);
   color=blend(color,{124,28,11},.57f*e[9]*oc*(1-.68f*l));
   color=blend(color,{255,221,202},lip*.49f*e[9]*l);
  }
 }
 return color;
}
inline void write(unsigned char* buf,V c){
 buf[0]=clamp(c.x+.5f,0.f,255.f);buf[1]=clamp(c.y+.5f,0.f,255.f);buf[2]=clamp(c.z+.5f,0.f,255.f);
}
extern "C" void scene(int W,int H,unsigned char *im,float *depth,unsigned char *shadow,float scale,float lift){
 const float zoom=W/1.94f;
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  float px=(x-W*.5f)/zoom,py=(H*.516f-y)/zoom;
  int u=roundf((px-.134f)*769/scale+868),v=roundf((-py-.67165f)*769/scale+1838);
  V c={250,245,236};
  if(u>=0&&u<1530&&v>1500&&v<2100){
   auto t=shadow+4*(v*1530+u);c=blend(c,V{float(t[0]),float(t[1]),float(t[2])},(t[3]/255.f)*sat(1-3*lift));
  }
  write(im+3*(x+y*W),c);depth[y*W+x]=-1000;
 }
}
extern "C" void draw(int W,int H,unsigned char* im,float* depth,int mat,V* P,V* N,uint16_t* tr,int nt,const float* eyes){
 const float zoom=W/1.94f;
 for(int it=0;it<nt;it++){
  int i=tr[it*3],j=tr[it*3+1],k=tr[it*3+2];
  V a=P[i],b=P[j],c=P[k],u=b-a,v=c-a;
  float den=(u.x*v.y-u.y*v.x);
  if(den<=1e-10f)continue;
  int x0=max(0,int(zoom*min({a.x,b.x,c.x})+.5f*W)),x1=min(W-1,int(zoom*max({a.x,b.x,c.x})+.5f*W+1));
  int y0=max(0,int(-zoom*max({a.y,b.y,c.y})+.516f*H)),y1=min(H-1,int(-zoom*min({a.y,b.y,c.y})+.516f*H+1));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   float dx=(x+.5f-.5f*W)/zoom-a.x,dy=(.516f*H-y-.5f)/zoom-a.y;
   float s=(dx*v.y-dy*v.x)/den,t=(dy*u.x-dx*u.y)/den;
   if(s<-.00001f||t<-.00001f||s+t>1.00001f)continue;
   V p=a+u*s+v*t;
   int idx=y*W+x;if(depth[idx]>=p.z)continue;
   depth[idx]=p.z;
   V n=(N[i]*(1-s-t)+N[j]*s+N[k]*t).unit();
   write(im+3*idx,shade(mat,n,p,eyes));
  }
 }
}
