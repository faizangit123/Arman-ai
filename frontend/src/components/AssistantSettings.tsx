import {PairedDevices} from "./PairedDevices";
import {AIEngine} from "./AIEngine";
import {useEffect,useState} from "react";
import {api} from "../lib/api";

type Entry={id:number;title:string;detail:string};
type Prefs={autonomy:number;memory_enabled:boolean;do_not_disturb:boolean;quiet_start:number|null;quiet_end:number|null;
  trust_rules:{actions?:string[];recipients?:string[];hours?:number[]};memories:Entry[]};
export function AssistantSettings({profile,admin}:{profile:number;admin:boolean}){
  const [p,setP]=useState<Prefs>(),[note,setNote]=useState(""),[entry,edit]=useState<Entry>({id:0,title:"",detail:""}),[search,find]=useState("");
  const [actions,setActions]=useState(""),[recipients,setRecipients]=useState(""),[hours,setHours]=useState("");
  async function load(){
    const data=await api<Prefs>("/preferences",profile);setP(data);
    setActions(data.trust_rules.actions?.join(", ")||"");setRecipients(data.trust_rules.recipients?.join(", ")||"");setHours(data.trust_rules.hours?.join(", ")||"");
  }
  useEffect(()=>{void load().catch(e=>setNote(e.message))},[profile]);
  async function change(path:string,body:unknown,method:string){try{await api(path,profile,body,method);await load();setNote("Saved.");return true}catch(e){setNote((e as Error).message);return false}}
  const split=(s:string)=>s.split(",").map(v=>v.trim()).filter(Boolean);
  if(!p)return <p role="status">{note||"Loading settings…"}</p>;
  return <div className="assistant-settings"><section><h3>Permissions</h3>
    <label>Autonomy<select value={p.autonomy} onChange={e=>setP({...p,autonomy:+e.target.value})}>{["Suggest only","Review each action","Trusted automation","Extended multi-step automation"].map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select></label>
    <label>Automatic action types<input placeholder="All permitted types" value={actions} onChange={e=>setActions(e.target.value)}/></label>
    <label>Automatic recipients<input placeholder="Names or addresses, comma separated" value={recipients} onChange={e=>setRecipients(e.target.value)}/></label>
    <label>Automation hours<input placeholder="0–23, comma separated" value={hours} onChange={e=>setHours(e.target.value)}/></label>
    <label><input type="checkbox" checked={p.do_not_disturb} onChange={e=>setP({...p,do_not_disturb:e.target.checked})}/> Do not disturb</label>
    {(["quiet_start","quiet_end"] as const).map(k=><label key={k}>{k==="quiet_start"?"Quiet from hour":"Until hour"}<input type="number" min={0} max={23} value={p[k]??""} onChange={e=>setP({...p,[k]:e.target.value===""?null:+e.target.value})}/></label>)}
    <label><input type="checkbox" checked={p.memory_enabled} onChange={e=>setP({...p,memory_enabled:e.target.checked})}/> Use saved preferences</label>
    <button onClick={()=>{const {memories:_,...body}=p;void change("/preferences",{...body,trust_rules:{actions:split(actions),recipients:split(recipients),hours:split(hours).map(Number)}},"PATCH")}}>Save preferences</button>
    </section><section><h3>Memory</h3><input aria-label="Search memory" placeholder="Search memory" value={search} onChange={e=>find(e.target.value)}/>
    {p.memories.filter(m=>(m.title+" "+m.detail).toLowerCase().includes(search.toLowerCase())).map(m=><details key={m.id}><summary>{m.title}</summary><p>{m.detail}</p>
      <button onClick={()=>edit(m)}>Edit</button><button onClick={()=>{if(confirm("Delete this memory?"))void change("/memories/"+m.id,undefined,"DELETE")}}>Delete</button></details>)}
    <input aria-label="Memory topic" placeholder="Topic" value={entry.title} onChange={e=>edit({...entry,title:e.target.value})}/>
    <textarea aria-label="Preference" placeholder="What should Arman remember?" value={entry.detail} onChange={e=>edit({...entry,detail:e.target.value})}/>
    <button disabled={!entry.title.trim()||!entry.detail.trim()||!p.memory_enabled} onClick={async()=>{if(await change("/memories"+(entry.id?"/"+entry.id:""),{title:entry.title,detail:entry.detail},entry.id?"PATCH":"POST"))edit({id:0,title:"",detail:""})}}>Save memory</button></section>
    {admin && <section><h3>Model connection</h3><button onClick={async()=>{try{setNote("Checking provider…");const r=await api<{model:string;tool_call_verified:boolean;elapsed_ms:number}>("/system/provider-check",profile,{});
      setNote(r.model+" · "+(r.tool_call_verified?"Tool call verified":"Tool call unavailable")+" · "+r.elapsed_ms+" ms")}catch(e){setNote((e as Error).message)}}}>Test model and tool calling</button></section>}
    {admin && <AIEngine profile={profile}/>}<PairedDevices profile={profile}/><small role="status">{note}</small></div>
}
