import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  BookUser,
  CalendarDays,
  ChevronRight,
  Command,
  Layers3,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  PanelRightOpen,
  X,
} from "lucide-react";
import { api } from "./lib/api";
import type { Action, Profile, Result, Tab } from "./lib/types";
import { useAgentStream } from "./hooks/useAgentStream";
import { useGsapAnimations } from "./hooks/useGsapAnimations";
import { TopStatusBar } from "./components/TopStatusBar";
import { CenterStage } from "./components/CenterStage";
import { InspectorPanel } from "./components/InspectorPanel";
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
  const [tab, setTab] = useState<Tab>("Overview"),
    [open, setOpen] = useState(() => window.innerWidth > 900),
    [error, setError] = useState(""),
    [listening, setListening] = useState(false);
  const [adding, setAdding] = useState(false),
    [name, setName] = useState("");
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
  function send(text: string, quick?: string) {
    setResult(undefined);
    void act("/commands", { text, quick });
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
  const busy = ["THINKING", "EXECUTING"].includes(live),
    disabled = paused || !connected || busy;
  return (
    <div className="shell" ref={root}>
      <TopStatusBar
        {...{ profiles, profile, select, connected, paused }}
        add={() => setAdding(true)}
        toggle={() => void act("/system/pause", { paused: !paused }, "PATCH")}
      />
      <div className="body-grid">
        <nav className="rail" aria-label="Workspace navigation">
          <div>
            {(
              [
                ["Overview", "Workspace", LayoutDashboard],
                ["Activity", "Activity", Activity],
                ["Reminders", "Reminders", ListChecks],
                ["Contacts", "Contacts", BookUser],
                ["Skills", "Skills", Layers3],
              ] as const
            ).map(([t, title, Icon]) => (
              <button
                className={tab === t ? "selected" : ""}
                aria-label={title}
                title={title}
                key={t}
                onClick={() => inspect(t)}
              >
                <Icon size={19} />
              </button>
            ))}
          </div>
          <Command className="rail-end" size={17} />
        </nav>
        <main className={"workspace " + (open ? "with-panel" : "")}>
          <div className="desk">
            <div className="breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={12} />
              Command studio
            </div>
            <div className="desk-title" data-reveal>
              <div>
                <div className="eyebrow">
                  <i /> PERSONAL WORKSPACE
                </div>
                <h1>
                  Command studio<span>.</span>
                </h1>
              </div>
              <div className="date">
                <CalendarDays size={13} />
                {new Date().toLocaleDateString("en-US", {
                  month: "short",
                  day: "2-digit",
                })}
              </div>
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
            <CenterStage
              state={listening ? "LISTENING" : live}
              paused={paused}
              run={
                partial && data?.conversations[0]
                  ? { ...data.conversations[0], response: partial }
                  : data?.conversations[0]
              }
              result={result || data?.conversations[0]?.result}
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
            />
            <CommandDock
              profile={profile.id}
              disabled={disabled}
              onSend={send}
              onError={setError}
              onListen={setListening}
            />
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
      <footer className="statusline">
        <span>
          <i className="tiny-led" />{" "}
          {paused
            ? "SYSTEM PAUSED"
            : connected
              ? "SYSTEM ONLINE"
              : "CONNECTING"}
        </span>
        <span>
          <LockKeyhole size={11} /> Local workspace
        </span>
        <span>
          <AudioLines size={12} /> ARMAN OS · V1.0
        </span>
      </footer>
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
