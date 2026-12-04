import {useEffect,useState} from "react";
import {api} from "../lib/api";
type Device={id:number;label:string;battery:number;seen:number};
export function PairedDevices({profile}:{profile:number}){
  const [devices,list]=useState<Device[]>([]),[code,setCode]=useState(""),[error,fail]=useState("");
  async function load(){list(await api<Device[]>("/devices",profile))}
  useEffect(()=>{let alive=true;const refresh=()=>api<Device[]>("/devices",profile).then(d=>{if(alive)list(d)}).catch(e=>{if(alive)fail(e.message)});
    void refresh();const timer=setInterval(refresh,10000);return ()=>{alive=false;clearInterval(timer)}},[profile]);
  return <section><h3>Companion devices</h3><button onClick={async()=>{try{setCode((await api<{code:string}>("/devices/pair",profile,{})).code);fail("")}catch(e){fail((e as Error).message)}}}>Create pairing code</button>
    {code && <p>Enter <strong>{code}</strong> in the companion within five minutes. On Android, connect USB and run <code>adb reverse tcp:8765 tcp:8765</code> and <code>adb reverse tcp:8766 tcp:8766</code>.</p>}
    {devices.map(d=><p key={d.id}>{d.label} · {d.battery>=0?d.battery+"%":"Awaiting battery"} · {d.seen?new Date(d.seen*1000).toLocaleTimeString():"Paired"}
    <button onClick={async()=>{if(confirm("Revoke access for "+d.label+"?"))try{await api("/devices/"+d.id,profile,undefined,"DELETE");await load()}catch(e){fail((e as Error).message)}}}>Revoke</button></p>)}
    {error && <small role="alert">{error}</small>}</section>
}
