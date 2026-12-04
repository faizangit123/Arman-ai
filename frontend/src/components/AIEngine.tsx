import {useEffect,useState} from "react";
import {api} from "../lib/api";

type Settings={mode:string;zero_paid:boolean;cloud_data_allowed:boolean;fallback:boolean;local_model:string;cloud_model:string;context:number;keep_alive_minutes:number;low_resource:boolean};
type Model={name:string;local:boolean;size:number;quantization:string;capabilities:string[]};
type Snapshot={settings:Settings;installed:boolean;running:boolean;active:{provider:string;model:string}|null;models:Model[];
  hardware:{cpu:string;os:string;threads:number;gpu:{name:string;total_mib:number;free_mib:number}[];ram_bytes:number;available_bytes:number;disk_free:number;backend_rss:number};
  catalog:{name:string;bytes:number;fits:boolean}[];loaded:{name:string;vram_bytes:number}[];recommended:string|null;
  cooldown_seconds:number;download:{name:string;status:string;completed:number;total:number}|null};
const gb=(bytes:number)=>(bytes/1024**3).toFixed(1)+" GiB";
export function AIEngine({profile}:{profile:number}){
  const [info,setInfo]=useState<Snapshot>(),[form,setForm]=useState<Settings>(),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let open=true, fetching=false;
    async function refresh(){
      if(fetching)return;fetching=true;
      try{const s=await api<Snapshot>("/engine",profile);if(open){setInfo(s);setForm(old=>old??s.settings);}}
      catch(e){if(open)setMessage((e as Error).message);}
      finally{fetching=false;}
    }
    setForm(undefined);setInfo(undefined);void refresh();const timer=setInterval(refresh,10000);
    return ()=>{open=false;clearInterval(timer);};
  },[profile]);
  async function action(path:string,body:unknown,method="POST"){
    setBusy(true);
    try{await api(path,profile,body,method);setInfo(await api<Snapshot>("/engine",profile));setMessage(method==="PUT"?"AI settings saved.":"Request accepted.");}
    catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
  }
  if(!form || !info)return <section><h3>AI Engine</h3><p role="status">{message||"Checking this PC…"}</p></section>;
  const change=<K extends keyof Settings>(k:K,value:Settings[K])=>setForm({...form,[k]:value});
  const hw=info.hardware;
  return <section><h3>AI Engine</h3><p>Ollama {info.running?"connected":info.installed?"installed · stopped":"unavailable"}{info.active?" · Last response from "+info.active.provider+" / "+info.active.model:""}</p>
    {!info.running && (info.installed?<button disabled={busy} onClick={()=>void action("/engine/start",{})}>Start Ollama</button>:<a href="https://ollama.com/download/windows" target="_blank" rel="noreferrer">Install Ollama for Windows</a>)}
    <label>Routing<select value={form.mode} onChange={e=>change("mode",e.target.value)}>{[["auto","Automatic"],["local","Local only"],["private","Privacy first · local only"],["hybrid","Hybrid · try local first"],["cloud","Cloud only"]].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    <label><input type="checkbox" checked={form.zero_paid} onChange={e=>{if(e.target.checked || confirm("Allow sending requests to Google? Confirm billing is disabled on the configured Google project to avoid charges."))change("zero_paid",e.target.checked);}}/> Zero paid AI usage · block cloud inference</label>
    <label><input type="checkbox" checked={form.cloud_data_allowed} onChange={e=>change("cloud_data_allowed",e.target.checked)}/> Allow private requests and tool results to go to Google</label>
    <label><input type="checkbox" checked={form.fallback} onChange={e=>change("fallback",e.target.checked)}/> Allow model fallback within these permissions</label>
    <label>Local model<select value={form.local_model} onChange={e=>change("local_model",e.target.value)}><option value="">Choose automatically</option>{info.models.filter(m=>m.local&&m.capabilities.includes("tools")).map(m=><option key={m.name}>{m.name}</option>)}</select></label>
    <label>Cloud model<select value={form.cloud_model} onChange={e=>change("cloud_model",e.target.value)}>{["auto","gemini-4-hydrogen","gemini-3.8-flash","gemini-3.5-flash-lite"].map(m=><option key={m}>{m}</option>)}</select></label>
    <label>Context tokens<input type="number" min={1024} max={16384} value={form.context} onChange={e=>change("context",+e.target.value)}/></label>
    <label>Unload after minutes<input type="number" min={0} max={30} value={form.keep_alive_minutes} onChange={e=>change("keep_alive_minutes",+e.target.value)}/></label>
    <label><input type="checkbox" checked={form.low_resource} onChange={e=>change("low_resource",e.target.checked)}/> Low memory · limit context to 2,048 tokens</label>
    <button disabled={busy} onClick={()=>void action("/engine",form,"PUT")}>Save AI settings</button>
    <details><summary>Hardware and local models</summary><p>{hw.cpu} · {hw.threads} threads · {hw.os}</p><p>{gb(hw.available_bytes)} available of {gb(hw.ram_bytes)} RAM · {gb(hw.disk_free)} disk free · {Math.round(hw.backend_rss/1048576)} MiB backend</p>
    {hw.gpu.map(g=><p key={g.name}>{g.name} · {g.free_mib} of {g.total_mib} MiB VRAM available</p>)}
    {info.loaded.map(m=><p key={m.name}>{m.name} loaded · {gb(m.vram_bytes||0)} VRAM</p>)}
    {info.models.map(m=><p key={m.name}>{m.name} · {gb(m.size)} · {m.quantization} · {m.capabilities.join(", ")} {m.local&&<button disabled={busy} onClick={()=>{if(confirm("Remove "+m.name+" from this PC?"))void action("/engine/remove",{name:m.name});}}>Remove</button>}</p>)}
    {info.recommended&&<p>Recommended for this PC: {info.recommended}</p>}
    {info.catalog.filter(m=>!info.models.some(i=>i.name===m.name)).map(m=><button key={m.name} disabled={busy||!info.running||!m.fits} onClick={()=>{if(confirm("Download "+m.name+" ("+gb(m.bytes)+") from Ollama?"))void action("/engine/pull",{name:m.name});}}>Download {m.name} · {gb(m.bytes)}</button>)}
    {info.download&&<p>{info.download.name} · {info.download.status} {info.download.total>0?Math.round(100*info.download.completed/info.download.total)+"%":""}</p>}</details>
    <p>{info.cooldown_seconds?"Rate limited · retry in "+info.cooldown_seconds+" seconds":"Live remaining Google quota is unavailable."}</p><span role="status">{message}</span></section>;
}
