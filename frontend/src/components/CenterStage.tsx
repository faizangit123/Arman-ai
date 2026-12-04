import { lazy, Suspense, useState } from "react";
import Markdown from "react-markdown";
import {Introduction} from "./Introduction";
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
  FOLLOWUP_READY: "Continuing your task",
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
  children,
}: {
  children: React.ReactNode;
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
      <section
        className={"orbit-stage " + (run ? "in-conversation" : "")}
        aria-label="Assistant conversation"
      >
        {!run && <div className="orbit-landscape" aria-hidden="true" />}
        {run ? (
          <div className="conversation-heading">
            <span>You</span>
            <p>{run.command}</p>
          </div>
        ) : (
          <div className="orbit-greeting">
            <h1>{paused ? "Workspace paused" : "How can I help?"}</h1>
            {!paused && <Introduction/>}
          </div>
        )}
        <div className="answer-sheet">
          {run?.response && (
            <div
              className={"response " + (run.state === "ERROR" ? "error" : "")}
              aria-live="polite"
            >
              <span className="speaker">
                <Radio size={15} /> Arman
              </span>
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
                {result.data.whatsapp && <a href={result.data.whatsapp} target="_blank" rel="noreferrer">Open draft in WhatsApp ↗</a>}
                {result.data.mailto && (
                  <a href={result.data.mailto}>
                    Open email draft <ArrowUpRight size={13} />
                  </a>
                )}
                {result.data.text && <Copy text={result.data.text} />}
              </div>
            )}
        </div>
        {(state === "LISTENING" || (run && !run.response)) && (
          <div className="working" role="status">
            <span className="working-core">
              <Suspense fallback={null}>
                <Core state={state} />
              </Suspense>
            </span>
            {labels[state]}…
          </div>
        )}
      </section>
      {children}
      <div className="quick" data-reveal>
        <h2 className="sr-only">Quick actions</h2>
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
