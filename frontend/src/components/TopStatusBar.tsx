import {useState,useRef,useEffect} from "react";
import { ChevronDown, Pause, Play, UserRound } from "lucide-react";
import type { Profile } from "../lib/types";
export function TopStatusBar({
  profiles,
  profile,
  select,
  connected,
  paused,
  toggle,
  add,
}: {
  profiles: Profile[];
  profile: Profile;
  select: (id: number) => void;
  connected: boolean;
  paused: boolean;
  toggle: () => void;
  add: () => void;
}) {
  const [expanded,setExpanded]=useState(false);
  const menu=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!expanded)return;
    const outside=(event:PointerEvent)=>{if(!menu.current?.contains(event.target as Node))setExpanded(false)};
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){setExpanded(false);trigger.current?.focus()}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)};
  },[expanded]);
  return (
    <header className="topbar">
      <div className="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M2 26 13.7 5h5L7 26zm11-1 6.3-11.4L26.4 26h-5l-2.1-3.8-2 3.8z"
            fill="currentColor"
          />
        </svg>
        <b>Arman</b>
        <span>Personal assistant</span>
      </div>
      <div className="top-actions">
        <span className={"connection " + (connected ? "online" : "")}>
          <i />
          {connected ? "Connected" : "Connecting"}
        </span>
        {profile.role === "admin" && (
          <button className="pause" onClick={toggle} disabled={!connected}>
            {paused ? <Play size={13} /> : <Pause size={13} />}{" "}
            {paused ? "Resume" : "Pause"}
          </button>
        )}
        <div className="profile-picker" ref={menu} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setExpanded(false)}}>
          <button type="button" ref={trigger} aria-label={'Switch profile: '+profile.name} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
            <UserRound size={15}/>{profile.name}<ChevronDown size={13}/>
          </button>
          {expanded && <div className="profile-list" aria-label="Profiles">
            {profiles.map(p=><button key={p.id} aria-pressed={p.id===profile.id} onClick={()=>{setExpanded(false);select(p.id);trigger.current?.focus()}}>{p.name}<small>{p.id===profile.id?'Selected':p.role}</small></button>)}
            {profile.role==='admin'&&<button onClick={()=>{setExpanded(false);add()}}>Add profile…</button>}
          </div>}
        </div>
      </div>
    </header>
  );
}
