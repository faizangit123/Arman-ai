import {useEffect,useState} from "react";
import {api} from "../lib/api";
type Notice={id:number;title:string;priority:string;created:number};
export function NotificationCenter({profile}:{profile:number}){
  const [items,set]=useState<Notice[]>([]),[quiet,mute]=useState(false),[error,fail]=useState("");
  useEffect(()=>{let alive=true; const load=async()=>{try{const r=await api<{quiet:boolean;items:Notice[]}>("/notifications",profile);if(alive){set(r.items);mute(r.quiet)}}catch(e){if(alive)fail((e as Error).message)}};
    void load();const t=setInterval(load,10000);return ()=>{alive=false;clearInterval(t)}},[profile]);
  return <section><h3>Notifications {quiet?"· Quiet hours":""}</h3>{!items.length && <p>No pending notifications.</p>}
    {items.map(n=><p key={n.id}><strong>{n.title}</strong><br/><small>{n.priority} · {new Date(n.created*1000).toLocaleString()}</small>
    <button onClick={async()=>{try{await api("/notifications/"+n.id+"/dismiss",profile,{});set(list=>list.filter(x=>x.id!==n.id))}catch(e){fail((e as Error).message)}}}>Dismiss</button></p>)}
    <small role="status">{error}</small></section>
}
