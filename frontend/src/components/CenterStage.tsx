import { lazy, Suspense } from "react";
import Markdown from "react-markdown";
import {
  ArrowUpRight,
  CheckCheck,
  ListChecks,
  MapPin,
  Play,
  Radio,
} from "lucide-react";
import type { Result, Run, State } from "../lib/types";
const Core = lazy(() => import("./ArmanCore3D"));
const labels: Record<State, string> = {
  IDLE: "Standing by",
  LISTENING: "Listening",
  THINKING: "Thinking",
  EXECUTING: "Taking action",
  AWAITING_APPROVAL: "Awaiting approval",
  COMPLETED: "Completed",
  ERROR: "Needs attention",
};
export function CenterStage({
  state,
  paused,
  run,
  result,
  quick,
  disabled,
  off,
}: {
  state: State;
  paused: boolean;
  run?: Run;
  result?: Result;
  quick: (s: string, t: string) => void;
  disabled: boolean;
  off: string[];
}) {
  const actions = [
    ["youtube", "Open YouTube", Play],
    ["food_search", "Find food nearby", MapPin],
    ["reminders", "Check reminders", ListChecks],
  ] as const;
  return (
    <>
      <div className="stage-frame" data-reveal>
        <div className="stage-caption">
          <span>
            <i /> ARMAN CORE
          </span>
          <span className="stage-state">
            {paused ? "PAUSED" : state.replaceAll("_", " ")}
          </span>
        </div>
        <div className="stage-field">
          <div className="cross c1">+</div>
          <div className="cross c2">+</div>
          <Suspense fallback={<div className="core-art" />}>
            <Core state={state} />
          </Suspense>
        </div>
        <div className="stage-bottom">
          <span className="signal">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <h2>{paused ? "Workspace paused" : labels[state]}</h2>
          <p>
            {paused
              ? "Resume the workspace to run a command."
              : state === "IDLE"
                ? "What can I take care of for you?"
                : run?.command || "Your personal AI workspace"}
          </p>
        </div>
      </div>
      {run?.response && (
        <div
          className={"response " + (run.state === "ERROR" ? "error" : "")}
          aria-live="polite"
        >
          <Radio size={15} />
          <div>
            <Markdown>{run.response}</Markdown>
          </div>
        </div>
      )}
      {result &&
        (result.data.url || result.data.mailto || result.data.text) && (
          <div className="handoff">
            {result.data.url && (
              <a href={result.data.url} target="_blank" rel="noreferrer">
                Open link <ArrowUpRight size={13} />
              </a>
            )}
            {Object.entries(result.data.options || {}).map(([k, url]) => (
              <a key={k} href={url} target="_blank" rel="noreferrer">
                {k}
              </a>
            ))}
            {result.data.mailto && (
              <a href={result.data.mailto}>
                Open email draft <ArrowUpRight size={13} />
              </a>
            )}
            {result.data.text && <Copy text={result.data.text} />}
          </div>
        )}
      <div className="quick" data-reveal>
        <h3>Quick actions</h3>
        <div className="pills">
          {actions.map(([id, title, Icon]) => (
            <button
              className="pill"
              key={id}
              disabled={disabled || off.includes(id)}
              onClick={() => quick(id, title)}
            >
              <Icon size={15} />
              {title}
              <ArrowUpRight size={12} />
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
import { useState } from "react";
function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState(false),
    [manual, setManual] = useState(false);
  return (
    <>
      <button
        onClick={() =>
          void navigator.clipboard
            .writeText(text)
            .then(() => setCopied(true))
            .catch(() => setManual(true))
        }
      >
        <CheckCheck size={14} />
        {copied ? "Copied" : "Copy draft"}
      </button>
      {manual && (
        <textarea
          aria-label="Select and copy draft"
          readOnly
          value={text}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
