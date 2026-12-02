import { useState } from "react";
import type { Action, Draft } from "../lib/types";

export function ApprovalCard({
  draft,
  act,
  paused,
}: {
  draft: Draft;
  act: Action;
  paused: boolean;
}) {
  const [editing, setEditing] = useState(false),
    [subject, setSubject] = useState(draft.payload.subject),
    [body, setBody] = useState(draft.payload.draft_body),
    [busy, setBusy] = useState(false);
  async function decide(action: string) {
    setBusy(true);
    try {
      const r = await act("/approvals/" + draft.id, {
        action,
        revision: draft.revision,
        ...(action === "edit" ? { subject, draft_body: body } : {}),
      });
      if (r) setEditing(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="approval-card">
      <small>{draft.skill === "draft_action" ? draft.payload.channel + " draft" : "Review action"}</small>
      <h4>{draft.payload.recipient_name}</h4>
      <p>{draft.payload.destination}</p>
      {editing ? (
        <>
          <input
            aria-label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
          <textarea
            aria-label="Draft body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </>
      ) : (
        <>
          <strong>{draft.payload.subject}</strong>
          <p className="draft-body">{draft.payload.draft_body}</p>
        </>
      )}
      {draft.payload.next_step && <p>After approval · {draft.payload.next_step}</p>}
      <div className="card-actions">
        <button
          disabled={paused || busy}
          onClick={() => void decide(editing ? "edit" : "approve")}
        >
          {editing ? "Save edits" : "Approve"}
        </button>
        {draft.skill === "draft_action" && <button disabled={busy || paused} onClick={() => setEditing(!editing)}>
          {editing ? "Back" : "Edit"}
        </button>}
        <button disabled={busy} onClick={() => void decide("cancel")}>
          Cancel
        </button>
      </div>
    </article>
  );
}
