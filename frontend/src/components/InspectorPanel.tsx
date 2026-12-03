import {NotificationCenter} from "./NotificationCenter";
import {
  Activity as Pulse,
  ArrowUpRight,
  BookUser,
  ChevronRight,
  CircleCheck,
  ListChecks,
  PanelRightClose,
  SlidersHorizontal,
} from "lucide-react";
import type { Action, Profile, Tab, Workspace } from "../lib/types";
import { AssistantSettings } from "./AssistantSettings";
import { Planner } from "./Planner";
import { ApprovalCard } from "./ApprovalCard";

export const names: Record<string, string> = {
  youtube: "YouTube",
  food_search: "Food search",
  draft_action: "Draft assistant",
  contacts: "Contacts",
  reminders: "Reminders",
};
export function InspectorPanel({
  data,
  tab,
  setTab,
  act,
  profile,
  close,
}: {
  data?: Workspace;
  tab: Tab;
  setTab: (t: Tab) => void;
  act: Action;
  profile: Profile;
  close: () => void;
}) {
  function resize(handle: HTMLElement, width: number) {
    const bounded = Math.round(Math.min(460, Math.max(255, width)));
    handle
      .closest<HTMLElement>(".workspace")
      ?.style.setProperty("--inspector-width", bounded + "px");
    handle.setAttribute("aria-valuenow", String(bounded));
  }
  const activity = data?.activity || [],
    approvals = data?.approvals || [];
  const tabs = [
    ["Reminders", ListChecks, data?.reminders.filter((r) => !r.done).length],
    ["Contacts", BookUser, data?.contacts.length],
    ["Skills", SlidersHorizontal, data?.skills.filter((s) => s.enabled).length],
  ] as const;
  function timeline(limit: number) {
    return activity.length ? (
      <ol className="timeline">
        {activity.slice(0, limit).map((a) => (
          <li key={a.id}>
            <i />
            <div>
              <strong>{a.label}</strong>
              <small>
                {names[a.skill] || "Agent"} ·{" "}
                {new Date(a.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {a.latency_ms ? " · " + a.latency_ms + " ms" : ""}
              </small>
            </div>
          </li>
        ))}
      </ol>
    ) : (
      <div className="quiet">
        <Pulse size={20} />
        <p>No activity yet.</p>
      </div>
    );
  }
  return (
    <aside className="inspector">
      <div
        className="resize-handle"
        role="separator"
        tabIndex={0}
        aria-label="Resize inspector"
        aria-orientation="vertical"
        aria-valuemin={255}
        aria-valuemax={460}
        aria-valuenow={Math.round(
          Math.min(390, Math.max(270, innerWidth * 0.24)),
        )}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(e.currentTarget, innerWidth - e.clientX);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            resize(
              e.currentTarget,
              (e.currentTarget.parentElement?.clientWidth || 320) +
                (e.key === "ArrowLeft" ? 16 : -16),
            );
          }
        }}
      />
      <div className="panel-title">
        <h2>{tab==="Overview"?"Workspace":tab}</h2>
        <button className="icon" title="Collapse inspector" onClick={close}>
          <PanelRightClose size={17} />
        </button>
      </div>
      <div className="tab-row">
        {(["Overview", "Activity"] as Tab[]).map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
        {!["Overview", "Activity"].includes(tab) && <span>{tab}</span>}
      </div>
      <div className="inspector-scroll">
        {(tab === "Overview" || approvals.length > 0) && (
          <section>
            <div className="section-head">
              <h3>Approval queue</h3>
              <span className="count">{approvals.length}</span>
            </div>
            {approvals.length ? (
              approvals.map((d) => (
                <ApprovalCard
                  key={d.id + "-" + d.revision}
                  draft={d}
                  act={act}
                  paused={!!data?.paused}
                />
              ))
            ) : (
              <p className="margin-note">No drafts awaiting review.</p>
            )}
          </section>
        )}
        {tab === "Overview" && (
          <section>
            <div className="section-head">
              <h3>Collections</h3>
            </div>
            <div className="collection">
              {tabs.map(([label, Icon, n]) => (
                <button key={label} onClick={() => setTab(label)}>
                  <Icon size={16} />
                  <span>{label}</span>
                  <small>{String(n ?? 0).padStart(2, "0")}</small>
                  <ChevronRight size={13} />
                </button>
              ))}
            </div>
          </section>
        )}
        {(tab === "Overview" || tab === "Activity") && (
          <section>
            <div className="section-head">
              <h3>
                {tab === "Overview" ? "Recent activity" : "Activity timeline"}
              </h3>
              {tab === "Overview" && (
                <button
                  className="icon"
                  title="View all activity"
                  onClick={() => setTab("Activity")}
                >
                  <ArrowUpRight size={15} />
                </button>
              )}
            </div>
            {timeline(tab === "Overview" ? 3 : 40)}
          </section>
        )}
        {tab==="Activity" && <NotificationCenter profile={profile.id}/>}
        {tab==="Activity" && data?.conversations[0]?.timings && <section><h3>Last request timing</h3>
        {Object.entries(data.conversations[0].timings).map(([key,ms])=><p key={key}>{({active_ms:"Active processing",model_ms:"Model",tool_ms:"Tools",first_text_ms:"First response text"} as Record<string,string>)[key]} · {ms} ms</p>)}</section>}
        {tab === "Settings" && <AssistantSettings profile={profile.id} admin={profile.role==="admin"}/>}
        {tab === "Planner" && data && <Planner profile={profile.id} planner={data.planner} paused={data.paused} />}
        {tab === "Reminders" && (
          <section>
            <h3>Saved reminders</h3>
            {data?.reminders.length ? (
              data.reminders.map((r) => (
                <div className="record" key={r.id}>
                  <CircleCheck size={15} />
                  <div>
                    <strong>{r.title}</strong>
                    <small>
                      {r.done ? "Completed" : r.due || "Open"} · #{r.id}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <p>Ask Arman to add your first reminder.</p>
            )}
          </section>
        )}
        {tab === "Contacts" && (
          <section>
            <h3>Saved contacts</h3>
            {data?.contacts.length ? (
              data.contacts.map((c) => (
                <div className="record" key={c.id}>
                  <BookUser size={15} />
                  <div>
                    <strong>{c.name}</strong>
                    <small>
                      {[c.relationship, c.email, c.phone]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <p>Ask Arman to save a personal contact.</p>
            )}
          </section>
        )}
        {tab === "Skills" && (
          <section>
            <h3>Installed skills</h3>
            {data?.skills.map((s) => (
              <div className="skill-row" key={s.name}>
                <div>
                  <strong>{names[s.name] || s.name}</strong>
                  <small>
                    {s.risk_level === "safe"
                      ? "Auto-execute"
                      : "Approval required"}
                  </small>
                </div>
                {profile.role === "admin" ? (
                  <button
                    className={"switch " + (s.enabled ? "on" : "")}
                    role="switch"
                    aria-label={names[s.name] || s.name}
                    aria-checked={s.enabled}
                    onClick={() =>
                      void act(
                        "/skills/" + s.name,
                        { enabled: !s.enabled },
                        "PATCH",
                      )
                    }
                  >
                    <i />
                  </button>
                ) : (
                  <small>{s.enabled && s.allowed ? "On" : "Unavailable"}</small>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </aside>
  );
}
