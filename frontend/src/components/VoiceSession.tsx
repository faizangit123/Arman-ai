import {useEffect, useRef, useState} from "react";
import type {Run} from "../lib/types";

interface Recognition {
  continuous:boolean; interimResults:boolean; lang:string;
  start():void; abort():void;
  onresult:((e:{resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;
  onend:(()=>void)|null; onerror:((e:{error:string})=>void)|null;
}
type SpeechWindow=Window & {
  SpeechRecognition?:new()=>Recognition;
  webkitSpeechRecognition?:new()=>Recognition;
};

export function VoiceSession({paused,busy,run,partial,send}:{paused:boolean;busy:boolean;run?:Run;partial:string;send:(s:string)=>Promise<number|undefined>}) {
  const [enabled,setEnabled]=useState(false),[wake,setWake]=useState(false),[mute,setMute]=useState(false);
  const [lang,setLang]=useState("en-IN"),[status,setStatus]=useState(""),[preview,setPreview]=useState("");
  const [active,setActive]=useState<number>(),[submitting,setSubmitting]=useState(false),[speaking,setSpeaking]=useState(false);
  const [revision,restart]=useState(0);
  const [audioMs,setAudioMs]=useState<number>();
  const current=useRef({send,wake}), session=useRef(0),spoken=useRef(""),pending=useRef(0),speechEpoch=useRef(0);
  current.current={send,wake};
  function silence(){
    speechEpoch.current++; window.speechSynthesis?.cancel();pending.current=0;setSpeaking(false);
  }
  function stop(){
    session.current++;setEnabled(false);setActive(undefined);setSubmitting(false);setPreview("");silence();
  }
  useEffect(()=>{if(paused)stop()},[paused]);
  useEffect(()=>()=>{session.current++;speechEpoch.current++;window.speechSynthesis?.cancel()},[]);
  const finished=!!run && ["COMPLETED","ERROR","AWAITING_APPROVAL"].includes(run.state);
  const processing=submitting || busy || (active!==undefined && (!run || run.id!==active || !finished));
  useEffect(()=>{
    if(!enabled || paused || processing || speaking)return;
    const host=window as SpeechWindow;
    const Engine=host.SpeechRecognition || host.webkitSpeechRecognition;
    if(!Engine){setStatus("Hands-free recognition unavailable. Use the local microphone button.");setEnabled(false);return;}
    const rec=new Engine();
    rec.lang=lang; rec.continuous=true;rec.interimResults=true;
    let alive=true,submitted=false;
    let timer:ReturnType<typeof setTimeout>;
    rec.onresult=e=>{
      if(!alive || submitted)return;
      let final="",interim="";
      for(let i=e.resultIndex;i<e.results.length;i++){
        const r=e.results[i];if(r.isFinal)final+=r[0].transcript+" ";else interim+=r[0].transcript;
      }
      setPreview(interim || final);
      if(!final.trim())return;
      const trigger=/^\s*(?:hey\s+arman|हे\s+अरमान)[\s,।.!-]*/i;
      if(current.current.wake && !trigger.test(final))return;
      const text=final.replace(trigger,"").trim();if(!text)return;
      submitted=true;rec.abort();spoken.current="";setPreview("");setSubmitting(true);
      const epoch=session.current;
      void current.current.send(text).then(id=>{
        if(epoch===session.current){setActive(id);setSubmitting(false);if(!id)setStatus("Command could not be submitted.");}
      }).catch(()=>{if(epoch===session.current){setSubmitting(false);setStatus("Submission failed.")}});
    };
    rec.onend=()=>{if(alive && !submitted)timer=setTimeout(()=>restart(n=>n+1),250)};
    rec.onerror=e=>{if(!alive || submitted || ["aborted","no-speech"].includes(e.error))return;
      setStatus("Recognition stopped: "+e.error);stop();};
    try{rec.start();setStatus(wake?"Listening for Hey Arman":"Listening")}catch{setStatus("Could not start voice recognition.");stop()}
    return ()=>{alive=false;clearTimeout(timer);rec.onend=null;rec.onresult=null;rec.onerror=null;rec.abort()};
  },[enabled,paused,processing,speaking,lang,wake,revision]);
  useEffect(()=>{
    if(!enabled || paused || mute || !run || active!==run.id || !window.speechSynthesis)return;
    const text=(finished?run.response:partial)||"";
    if(!text.startsWith(spoken.current))return;
    const tail=text.slice(spoken.current.length);
    const match=finished?tail:tail.match(/^[\s\S]*[.!?।](?:\s|$)/)?.[0];
    if(!match?.trim())return;
    spoken.current+=match;
    const u=new SpeechSynthesisUtterance(match);u.lang=/[\u0900-\u097F]/.test(match)?"hi-IN":lang;
    const epoch=speechEpoch.current;
    pending.current++;setSpeaking(true);setStatus("Speaking");
    const done=()=>{if(epoch===speechEpoch.current && --pending.current===0)setSpeaking(false)};
    const queuedAt=performance.now();u.onstart=()=>{if(epoch===speechEpoch.current)setAudioMs(Math.round(performance.now()-queuedAt))};
    u.onend=done;u.onerror=done;window.speechSynthesis.speak(u);
  },[enabled,paused,mute,run,partial,active,finished,lang]);
  return <details className="voice-session"><summary>Voice conversation</summary>
    <div className="voice-options">
    <small>Hands-free uses browser speech recognition, which may send audio to the browser provider. The microphone button uses local transcription.</small>
    <select aria-label="Recognition language" value={lang} onChange={e=>setLang(e.target.value)}><option value="en-IN">Indian English</option><option value="hi-IN">हिन्दी / Hinglish</option></select>
    <label><input type="checkbox" checked={wake} onChange={e=>setWake(e.target.checked)}/> Require “Hey Arman” before each request</label>
    <label><input type="checkbox" checked={mute} onChange={e=>{setMute(e.target.checked);silence()}}/> Private replies (text only)</label>
    <button disabled={paused} onClick={()=>{if(enabled)stop();else{setStatus("");setEnabled(true)}}}>{enabled?"End conversation":"Start hands-free"}</button>
    {speaking && <button onClick={()=>{setActive(undefined);silence()}}>Interrupt reply</button>}
    <small role="status">{enabled && processing?"Working…":enabled?preview||status:status==="Listening"?"":status}</small>
    {audioMs!==undefined && <small>Speech start · {audioMs} ms from enqueue</small>}
    </div></details>
}
