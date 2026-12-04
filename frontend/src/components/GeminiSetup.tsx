import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

export function GeminiSetup({profile,configured}:{profile:number;configured:boolean}) {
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
  return <><button className="gemini-trigger" onClick={()=>{setMessage("");dialog.current?.showModal()}}>{configured || model?"Gemini settings":"Connect Gemini"}</button>
    <dialog ref={dialog} className="gemini-dialog" onClose={()=>{if(field.current)field.current.value=""}}>
      <form onSubmit={connect}><h2>Connect Gemini</h2>
      {configured && <p>An API key is already configured. Enter another key only to replace it.</p>}
      <p>Gemini runs on Google’s servers. Your key connects this laptop to your Google project. Arman tests the connection before saving it.</p>
      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Open Google AI Studio ↗</a>
      <p>Prefer local AI? Use Ollama with a downloaded tool-calling model. Local inference needs no Gemini key.</p>
      <label>Gemini API key<input type="password" ref={field} required autoComplete="off" spellCheck={false} disabled={busy}/></label>
      <label><input type="checkbox" required/> I verified that billing is disabled on this Google project.</label>
      <div role="status">{message}</div><div className="card-actions"><button disabled={busy}>{busy?"Testing…":"Test and save"}</button><button type="button" onClick={()=>dialog.current?.close()}>Close</button></div>
      </form>
    </dialog></>
}
