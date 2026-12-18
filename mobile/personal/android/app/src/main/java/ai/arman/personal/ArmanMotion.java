package ai.arman.personal;
import java.io.*;
import java.util.*;

public final class ArmanMotion {
    private static final int N=23;
    private final Map<String,float[][]> tracks = new HashMap<>();
    private final float[] offset=new float[N], velocity=new float[N], outgoing=new float[N];
    private String name="Ready", previous="Ready";
    private float yaw, spin, turn;
    private double start, origin, length;
    public ArmanMotion(DataInputStream input, double now) throws IOException {
        if(input.readInt()!=0x41524d36 || input.readInt()!=26) throw new IOException("Wrong motion pack");
        for(int k=0;k<26;k++){
            String key=input.readUTF();
            int count=input.readInt();
            if (count<2 || count>600) throw new IOException(key);
            float[][] clip=new float[count][N];
            for(float[] row:clip) for(int i=0;i<N;i++) row[i]=input.readFloat();
            tracks.put(key,clip);
        }
        start=origin=now;
    }
    private static float diff(float x,float y,int i){
        float d=x-y;
        return i==1?((d%360f+540f)%360f-180f):d;
    }
    private void lookup(String key,double elapsed,float[] result){
        float[][] t=tracks.get(key);
        double frames=Math.max(0,elapsed)*.06;
        double loc=key.equals("Drowsy")? Math.min(t.length-1,frames):frames%t.length;
        int index=(int)loc;
        float[] a=t[index],b=t[(index+1)%t.length];
        for(int i=0;i<N;i++)result[i]=a[i]+(float)(loc-index)*diff(b[i],a[i],i);
    }
    public void value(double now,float[] result){
        double dt=Math.max(now-start,0);
        lookup(name,dt,result);
        if(dt>=length)return;
        lookup(previous,now-origin,outgoing);
        double u=dt/length;
        float w=(float)(u*u*u*(10+u*(-15+6*u)));
        float decay=(float)(dt*Math.exp(-dt/105));
        float targetAngle=result[1]+turn;
        for(int i=0;i<N;i++){
            float x=outgoing[i]+offset[i]+velocity[i]*decay;
            result[i]=x+w*diff(result[i],x,i);
        }
        float angle=yaw+spin*(float)(dt*Math.exp(-dt/205));
        result[1]=angle+w*(targetAngle-angle);
    }
    public void select(String cue,double now){
        if(name.equals(cue)||!tracks.containsKey(cue))return;
        float[] a=new float[N], b=new float[N], at=new float[N], before=new float[N];
        value(now,a);value(now-1,b);
        lookup(name,now-start,at);lookup(name,now-start-1,before);
        for(int i=0;i<N;i++){
            velocity[i]=diff(a[i],b[i],i)-diff(at[i],before[i],i);
            offset[i]=diff(a[i],at[i],i);
        }
        yaw=a[1]; spin=diff(yaw,b[1],1);
        float nextYaw=tracks.get(cue)[0][1];
        turn=360f*Math.round((yaw+spin*85-nextYaw)/360f);
        previous=name;origin=start;name=cue;start=now;
        switch(cue){
            case "Touch":length=205;break;
            case "Blink":length=95;break;
            case "Interrupted":length=380;break;
            case "Understanding":length=480;break;
            case "Turntable":length=360;break;
            case "Waking":length=630;break;
            default:length=620;
        }
        length=Math.max(length,Math.min(950,Math.abs(nextYaw+turn-yaw)*4.4));
    }
}
