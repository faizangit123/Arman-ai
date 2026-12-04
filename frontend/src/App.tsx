import { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings,
  CalendarDays,
  PanelRightOpen,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  X,
  SquarePen,
  ListChecks,
  BookUser,
  Activity,
  Layers3,

} from "lucide-react";
import { api } from "./lib/api";
import type { Action, Profile, Result, Tab } from "./lib/types";
import { useAgentStream } from "./hooks/useAgentStream";
import { useGsapAnimations } from "./hooks/useGsapAnimations";
import { RequestHistory } from "./components/RequestHistory";
import { GeminiSetup } from "./components/GeminiSetup";
import { TopStatusBar } from "./components/TopStatusBar";
import { CenterStage } from "./components/CenterStage";
import { InspectorPanel } from "./components/InspectorPanel";
import { VoiceSession } from "./components/VoiceSession";
import { CommandDock } from "./components/CommandDock";

export default function App() {
  const [profiles, setProfiles] = useState<Profile[]>([]),
    [selected, setSelected] = useState(
      Number(localStorage.getItem("arman.profile")),
    ),
    [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  const reload = useCallback(async () => {
    const p = await api<Profile[]>("/profiles");
    setProfiles(p);
    setError("");
  }, []);
  useEffect(() => {
    void reload().catch(() =>
      setError("Start the local backend to connect your workspace."),
    );
  }, [reload, retry]);
  const profile = profiles.find((p) => p.id === selected) || profiles[0];
  if (!profile)
    return (
      <main className="boot">
        <span className="mono">ARMAN // PERSONAL AI</span>
        <h1>{error ? "Workspace offline" : "Opening workspace"}</h1>
        <p>{error || "Connecting to your local assistant…"}</p>
        {error && (
          <button onClick={() => setRetry((r) => r + 1)}>Reconnect</button>
        )}
      </main>
    );
  return (
    <Studio
      key={profile.id}
      {...{ profile, profiles, reload }}
      select={(id) => {
        localStorage.setItem("arman.profile", String(id));
        setSelected(id);
      }}
    />
  );
}
function Studio({
  profile,
  profiles,
  reload,
  select,
}: {
  profile: Profile;
  profiles: Profile[];
  reload: () => Promise<void>;
  select: (id: number) => void;
}) {
  const {
    workspace: data,
    connected,
    live,
    result,
    setResult,
    partial,
  } = useAgentStream(profile.id);
  const [navOpen, setNavOpen] = useState(() => localStorage.getItem("arman.sidebar") !== "closed");
  const [tab, setTab] = useState<Tab>("Overview"),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [listening, setListening] = useState(false);
  const [adding, setAdding] = useState(false),
    [name, setName] = useState("");
  const [view, setView] = useState<number | "latest" | "new">("new");
  const latest = data?.conversations[0];
  const shown =
    view === "latest" ? latest : data?.conversations.find((r) => r.id === view);
  const root = useRef<HTMLDivElement>(null),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useGsapAnimations(
    root,
    profile.id + "-" + open + "-" + (data?.approvals.length || 0),
  );
  const paused = !!data?.paused;
  const act: Action = async (path, body, method) => {
    try {
      setError("");
      const r = await api<Result>(path, profile.id, body, method);
      if (alive.current && r?.data) setResult(r);
      return r;
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  };
  async function send(text: string, quick?: string) {
    setView("latest");
    setResult(undefined);
    const reply=await act("/commands", { text, quick, previous_request_id: shown?.id });
    return (reply as {run_id?:number}|undefined)?.run_id;
  }
  function inspect(t: Tab) {
    setTab(t);
    setOpen(true);
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api<{ id: number }>("/profiles", profile.id, { name });
      await reload();
      select(r.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const pendingCount = data?.approvals.length || 0;
  useEffect(() => {
    if (pendingCount) {
      setTab("Overview");
      setOpen(true);
    }
  }, [pendingCount]);
  const busy = ["THINKING", "FOLLOWUP_READY", "EXECUTING"].includes(live),
    disabled = paused || !connected || busy;
  return (
    <div className="shell" ref={root}>
      <TopStatusBar
        {...{ profiles, profile, select, connected, paused }}
        add={() => setAdding(true)}
        toggle={() => void act("/system/pause", { paused: !paused }, "PATCH")}
      />
      <div className="body-grid">
        <nav id="assistant-sidebar" hidden={!navOpen} className="assistant-nav" aria-label="Assistant navigation">
          <button
            className="new-request"
            title="New request"
            onClick={() => {
              setView("new");
              setOpen(false);
              root.current
                ?.querySelector<HTMLInputElement>(".dock input")
                ?.focus();
            }}
          >
            <SquarePen size={17} />
            <span>New request</span>
          </button>
          <h2>Workspace</h2>
          {(
            [
              ["Settings",Settings],
              ["Planner", CalendarDays],
              ["Reminders", ListChecks],
              ["Contacts", BookUser],
              ["Skills", Layers3],
              ["Activity", Activity],
            ] as const
          ).map(([t, Icon]) => (
            <button
              aria-label={t}
              key={t}
              title={t}
              className={open && tab === t ? "current" : ""}
              onClick={() => inspect(t)}
            >
              <Icon size={17} />
              <span>{t}</span>
            </button>
          ))}
          <h2 className="recent-title"><button className="history-toggle" disabled={!data} aria-expanded={!data?.history_hidden} aria-controls="request-history" onClick={()=>void act("/history/visibility",{hidden:!data?.history_hidden},"PATCH")}>Recent requests {data?.history_hidden?<ChevronRight size={14}/>:<ChevronDown size={14}/>}</button></h2>
          <div id="request-history" className="history-container" hidden={!!data?.history_hidden}>
          <RequestHistory runs={data?.conversations ?? []} selected={shown?.id}
            open={id=>{setView(id);setOpen(false)}}
            remove={async r=>{
              const reply=await act("/requests/"+r.id,undefined,"DELETE");
              if(reply && shown?.id===r.id){setView("new");setResult(undefined)}
            }}
            pin={async r=>{await act("/requests/"+r.id+"/pin",{pinned:!r.pinned},"PATCH")}}/>
          </div>
        </nav>
        <main className={"workspace " + (open ? "with-panel" : "")}>
          <div className="desk">
            <div className="desk-title">
              <button type="button" className="icon panel-switch"
                aria-controls="assistant-sidebar" aria-expanded={navOpen}
                aria-label={navOpen ? "Hide sidebar" : "Show sidebar"}
                title={navOpen ? "Hide sidebar" : "Show sidebar"}
                onClick={() => {localStorage.setItem("arman.sidebar", navOpen ? "closed" : "open"); setNavOpen(!navOpen)}}>
                {navOpen ? <PanelLeftClose size={18}/> : <PanelLeftOpen size={18}/>}
              </button>
              <span>Assistant</span>
              {profile.role === "admin" && data?.provider === "gemini" && !data.gemini_configured && <GeminiSetup profile={profile.id} configured={!!data?.gemini_configured}/>}
              <hr />
              {!!data?.planner.alerts.length && <button className="panel-switch" onClick={()=>inspect("Planner")} aria-live="polite">{data.planner.alerts.length} planner alerts</button>}
              {!open && (
                <button
                  className="icon panel-switch"
                  title="Open inspector"
                  onClick={() => setOpen(true)}
                >
                  <PanelRightOpen size={18} />
                </button>
              )}
            </div>
            <section className="desk-scroll" aria-label="Assistant workspace">
              <CenterStage
                state={listening ? "LISTENING" : live}
                paused={paused}
                run={
                  shown?.id === latest?.id && shown && partial
                    ? { ...shown, response: partial }
                    : shown
                }
                result={
                  shown &&
                  (shown.id === latest?.id
                    ? result || shown.result
                    : shown.result)
                }
                disabled={disabled}
                off={
                  data?.skills
                    .filter((s) => !s.enabled || !s.allowed)
                    .map((s) => s.name) || []
                }
                quick={(id, text) => {
                  send(text, id);
                  if (id === "reminders") inspect("Reminders");
                }}
              >
                <VoiceSession paused={paused || !connected} busy={busy} run={latest} partial={partial} send={send}/>
                <CommandDock
                  profile={profile.id}
                  disabled={disabled}
                  onSend={send}
                  onError={setError}
                  onListen={setListening}
                />
              </CenterStage>
            </section>
            {error && (
              <div className="notice" role="alert">
                {error}
                <button
                  className="icon"
                  aria-label="Dismiss error"
                  onClick={() => setError("")}
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
          {open && (
            <InspectorPanel
              {...{ data, tab, setTab, profile, act }}
              close={() => setOpen(false)}
            />
          )}
        </main>
      </div>
      {adding && (
        <div className="overlay">
          <form className="dialog" onSubmit={add}>
            <h2>Add a profile</h2>
            <label>
              Profile name
              <input
                autoFocus
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="card-actions">
              <button>Create</button>
              <button type="button" onClick={() => setAdding(false)}>
                Cancel
              </button>
            </div>
            {error && <p>{error}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
