import {Workflows} from "./Workflows";
import { useState } from "react";
import { api, base } from "../lib/api";
import type { Workspace } from "../lib/types";

export function Planner({
  profile,
  planner,
  paused,
}: {
  profile: number;
  planner: Workspace["planner"];
  paused: boolean;
}) {
  const [message, setMessage] = useState("");
  const [authorization, setAuthorization] = useState<{service:string;url:string;profile:number} | null>(null);
  const [busy, setBusy] = useState(false);
  async function change(service: string, linked: boolean) {
    setAuthorization(null);
    setBusy(true);
    setMessage("");
    try {
      const r = await api<{ url?: string }>(
        "/connections/" + service,
        profile,
        {},
        linked ? "DELETE" : "POST",
      );
      if (r.url) {
        setAuthorization({service,url:r.url,profile});
      }
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="planner-panel">
      <Workflows profile={profile}/>
      <section>
        <h3>Upcoming appointments</h3>
        {planner.appointments.length ? (
          planner.appointments.map((a) => (
            <p key={a.id}>
              <strong>{a.title}</strong>
              <br />
              {new Date(a.start * 1000).toLocaleString()} –{" "}
              {new Date(a.end * 1000).toLocaleTimeString()}
            </p>
          ))
        ) : (
          <p>Your local calendar is clear.</p>
        )}
        {planner.alerts.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
      </section>
      <section>
        <h3>Spreadsheets</h3>
        <label>Import a workbook<input type="file" accept=".xlsx,.xls,.csv" disabled={paused || busy} onChange={async e=>{
          const file=e.target.files?.[0]; if(!file)return; e.target.value=""; setBusy(true);
          try {const form=new FormData(); form.append("file",file); await api("/spreadsheets",profile,form); setMessage("Workbook imported. Ask Arman about its data.")}
          catch(err){setMessage((err as Error).message)} finally{setBusy(false)}
        }}/></label>
        {planner.sheet_feeds.map(feed=><p key={feed.id}>{feed.source} · {feed.enabled?"Watching":"Stopped"} {feed.notice}
          {feed.enabled && <button onClick={async()=>{try{await api("/spreadsheets/feeds/"+feed.id+"/stop",profile,{})}catch(err){setMessage((err as Error).message)}}}>Stop feed</button>}</p>)}
        {planner.spreadsheets.map(b=><p key={b.id}><strong>{b.name}</strong> · v{b.revision}<br/>
          {(["xlsx","xls","csv","original"] as const).map(fmt=><a key={fmt} href={base+"/api/spreadsheets/"+b.id+"?profile_id="+profile+"&format="+fmt} download>{fmt.toUpperCase()}{" "}</a>)}</p>)}
      </section>
      <section>
        <h3>Documents and threads</h3>
        <label>
          Import a text file{" "}
          <input
            aria-label="Import a text file"
            type="file"
            accept=".txt,.md,.csv,text/plain"
            disabled={busy || paused}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              setBusy(true);
              const form = new FormData();
              form.append("file", file);
              try {
                await api("/documents", profile, form);
                setMessage(
                  "Imported. Ask Arman to summarize it or extract follow-ups.",
                );
              } catch (err) {
                setMessage((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {planner.notes.map((n) => (
          <p key={n.id}>
            <a
              href={base + "/api/documents/" + n.id + "?profile_id=" + profile}
              download
            >
              {n.title}
            </a>
            <br />
            <small>
              {n.folder} · #{n.id}
            </small>
          </p>
        ))}
      </section>
      <section>
        {!!planner.reply_checks?.length && <>
          <h3>Gmail reply checks</h3>
          {planner.reply_checks.map(check=><p key={check.id}>
            <strong>{check.subject}</strong><br/>
            {check.recipient} · {new Date(check.due*1000).toLocaleString()} · {check.status}
            {check.status==="draft ready" && " · See Follow-ups in your notes."}
            {["watching","retrying"].includes(check.status) && <button onClick={async()=>{
              try {await api("/reply-checks/"+check.id+"/stop",profile,{});}
              catch(e){setMessage((e as Error).message);}
            }}>Cancel reply check</button>}
          </p>)}
        </>}
        <h3>Scheduled routines</h3>
        {planner.routines.length === 0 && (
          <p>Ask Arman to schedule an email, appointment or task.</p>
        )}
        {planner.routines.map((rule) => (
          <p key={rule.id}>
            <strong>{rule.label}</strong>
            <br />
            {rule.status === "scheduled"
              ? new Date(rule.next_run * 1000).toLocaleString()
              : rule.status}{" "}
            · {rule.last_result}
            {["scheduled","stopped"].includes(rule.status) && <button onClick={async()=>{
              const next=prompt("Next run in local time (YYYY-MM-DDTHH:MM)",new Date(rule.next_run*1000-new Date(rule.next_run*1000).getTimezoneOffset()*60000).toISOString().slice(0,16));if(!next)return;
              const stamp=Date.parse(next);if(!Number.isFinite(stamp)){setMessage("Enter a valid local date and time.");return}
              try{await api("/routines/"+rule.id,profile,{label:rule.label,next_run:Math.floor(stamp/1000)},"PATCH")}catch(e){setMessage((e as Error).message)}
            }}>Reschedule</button>}
            <button onClick={async()=>{if(confirm("Delete "+rule.label+"?"))try{await api("/routines/"+rule.id,profile,undefined,"DELETE")}catch(e){setMessage((e as Error).message)}}}>Delete routine</button>
            {rule.status === "scheduled" && (
              <button
                onClick={async () => {
                  try {
                    await api("/routines/" + rule.id + "/stop", profile, {});
                  } catch (e) {
                    setMessage((e as Error).message);
                  }
                }}
              >
                Stop routine
              </button>
            )}
          </p>
        ))}
      </section>
      <section>
        <h3>Phone and WhatsApp</h3>
        {planner.phone_channels.length ? <p>{planner.phone_channels.map(c=>c.replace("_"," ")).join(" · ")}<br/>{planner.phone_automatic ? "Automatic delivery enabled" : "Review before sending"}</p> :
          <p>Personal WhatsApp opens a draft. For automatic texts and spoken calls, configure your Twilio sender in backend/.env.</p>}
      </section>
      <section>
        <h3>Connected accounts</h3>
        {authorization && authorization.profile===profile && !planner.connections.includes(authorization.service) &&
          <p><a href={authorization.url} target="_blank" rel="noopener noreferrer">
            Continue to {authorization.service==="google"?"Google":"Microsoft"} sign-in
          </a></p>}
        {(["google", "outlook"] as const).map((s) => (
          <p key={s}>
            <button
              disabled={busy}
              onClick={() => void change(s, planner.connections.includes(s))}
            >
              {planner.connections.includes(s) ? "Disconnect" : "Connect"}{" "}
              {s === "google" ? "Google" : "Outlook"}
            </button>
            {planner.connections.includes(s) && (
              <label>
                <input
                  type="checkbox"
                  checked={planner.automatic.includes(s)}
                  onChange={async (e) => {
                    try {
                      await api(
                        "/connections/" + s + "/automatic",
                        profile,
                        { enabled: e.target.checked },
                        "PATCH",
                      );
                    } catch (err) {
                      setMessage((err as Error).message);
                    }
                  }}
                />{" "}
                Automatically execute my email, calendar, task and document
                requests
              </label>
            )}
            {planner.connections.includes(s) && (
              <label>
                <input
                  type="checkbox"
                  checked={planner.watching.includes(s)}
                  onChange={async (e) => {
                    try {
                      await api(
                        "/connections/" + s + "/watch",
                        profile,
                        { enabled: e.target.checked },
                        "PATCH",
                      );
                    } catch (err) {
                      setMessage((err as Error).message);
                    }
                  }}
                />{" "}
                Watch inbox for new messages
              </label>
            )}
          </p>
        ))}
        <p role="status">{message}</p>
      </section>
    </div>
  );
}
