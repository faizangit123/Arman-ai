import { useEffect, useRef, useState } from "react";
import { Ellipsis, Pin, PinOff, Trash2 } from "lucide-react";
import type { Run } from "../lib/types";

export function RequestHistory({runs, selected, open, pin, remove}:{
  runs:Run[]; selected?:number; open:(id:number)=>void; pin:(r:Run)=>Promise<void>; remove:(r:Run)=>Promise<void>
}) {
  const [menu,setMenu]=useState<number>();
  const [confirm,setConfirm]=useState<number>();
  const [saving,setSaving]=useState(false);
  const active=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(menu===undefined)return;
    function outside(e:PointerEvent){if(!active.current?.contains(e.target as Node))setMenu(undefined)}
    function escape(e:KeyboardEvent){if(e.key==="Escape"){active.current?.querySelector<HTMLButtonElement>(".history-more")?.focus();setMenu(undefined)}}
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape)};
  },[menu]);
  const sorted=[...runs].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.id-a.id);
  return <div className="recent-requests">{sorted.map(r=><div key={r.id} ref={menu===r.id?active:null} className="history-item">
    <div className={"history-row"+(selected===r.id?" current":"")}>
      <button className="history-title" title={r.command} aria-label={"Open request: "+r.command} onClick={()=>{setMenu(undefined);open(r.id)}}><span>{r.command}</span></button>
      {r.pinned&&<Pin size={13} aria-label="Pinned" className="pin-mark"/>}
      <button className="history-more" aria-label={"More options for "+r.command} aria-expanded={menu===r.id} onClick={()=>{setConfirm(undefined);setMenu(menu===r.id?undefined:r.id)}}><Ellipsis size={17}/></button>
    </div>
    {menu===r.id&&<div className="history-actions"><button disabled={saving} onClick={async()=>{setSaving(true);try{await pin(r)}finally{setSaving(false);active.current?.querySelector<HTMLButtonElement>(".history-more")?.focus();setMenu(undefined)}}}>{r.pinned?<PinOff size={15}/>:<Pin size={15}/>} {r.pinned?"Unpin request":"Pin request"}</button>
      {confirm===r.id ? <><p>Delete this request, its activity and any draft?</p>
        <button disabled={saving} onClick={async()=>{setSaving(true);try{await remove(r)}finally{setSaving(false);setConfirm(undefined);setMenu(undefined)}}}>Confirm delete</button>
        <button disabled={saving} onClick={()=>setConfirm(undefined)}>Cancel</button></> :
        <button disabled={saving} onClick={()=>setConfirm(r.id)}><Trash2 size={15}/> Delete request</button>}
    </div>}
  </div>)}{!sorted.length&&<p>Your requests will appear here.</p>}</div>
}
