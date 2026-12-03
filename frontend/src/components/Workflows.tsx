import {useEffect,useState} from "react";
import {api} from "../lib/api";
type Rule={id:number;enabled:boolean;label:string;goal:string;trigger:string;local_time:string;weekdays:number[];last:string};
export function Workflows({profile}:{profile:number}){
  const [rules,set]=useState<Rule[]>([]),[error,fail]=useState("");
  const load=async()=>set(await api<Rule[]>("/workflows",profile));
  useEffect(()=>{void load().catch(e=>fail(e.message))},[profile]);
  async function update(path:string,body:unknown,method:string){try{await api(path,profile,body,method);await load()}catch(e){fail((e as Error).message)}}
  return <section><h3>Agent workflows</h3>{rules.length===0 && <p>Ask Arman to create a daily briefing or a workflow triggered by a watched inbox.</p>}
   {rules.map(r=><details key={r.id}><summary>{r.label} · {r.enabled?r.last:"Paused"}</summary><p>{r.goal}</p><small>{r.trigger} · {r.local_time}</small>
    <button onClick={()=>void update("/workflows/"+r.id+"/enabled",{enabled:!r.enabled},"PATCH")}>{r.enabled?"Pause":"Enable"}</button>
    <button onClick={()=>{const goal=prompt("Workflow instructions",r.goal);if(!goal?.trim())return;
      const time=r.trigger==="daily"?prompt("Local time (HH:MM)",r.local_time):r.local_time;if(!time)return;
      void update("/workflows/"+r.id,{label:r.label,goal,trigger:r.trigger,local_time:time,weekdays:r.weekdays},"PATCH")}}>Edit</button>
    <button onClick={()=>{if(confirm("Delete this workflow?"))void update("/workflows/"+r.id,undefined,"DELETE")}}>Delete</button>
   </details>)}{error && <p role="alert">{error}</p>}</section>
}
