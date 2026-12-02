import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

export function GeminiSetup({profile}:{profile:number}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [model,setModel] = useState("");
  useEffect(()=>()=>{if(field.current)field.current.value=""},[]);
  async function connect(event:React.FormEvent) {
    event.preventDefault();
    if(!field.current || busy)return;
    setBusy(true);setMessage("");
    try {
      const result = await api<{model:string}>("/system/gemini",profile,{key:field.current.value});
      setModel(result.model);field.current.value="";
      setMessage("Google replied. You can send a new request now.");
    } catch(error) {setMessage((error as Error).message)}
    finally {setBusy(false)}
  }
  return <><button className="gemini-trigger" onClick={()=>{setMessage("");dialog.current?.showModal()}}>{model?"Gemini settings":"Connect Gemini"}</button>
    <dialog ref={dialog} className="gemini-dialog" onClose={()=>{if(field.current)field.current.value=""}}>
      <form onSubmit={connect}><h2>Connect Gemini</h2>
      <p>Arman will send a short test request to Google and save the key on this laptop once Google replies.</p>
      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Open Google AI Studio ↗</a>
      <label>Gemini API key<input type="password" ref={field} required autoComplete="off" spellCheck={false} disabled={busy}/></label>
      <div role="status">{message}</div><div className="card-actions"><button disabled={busy}>{busy?"Testing…":"Test and save"}</button><button type="button" onClick={()=>dialog.current?.close()}>Close</button></div>
      </form>
    </dialog></>
}
