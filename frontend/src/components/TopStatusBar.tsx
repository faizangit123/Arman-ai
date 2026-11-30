import { ChevronDown, Pause, Play, UserRound } from "lucide-react";
import type { Profile } from "../lib/types";
export function TopStatusBar({
  profiles,
  profile,
  select,
  connected,
  paused,
  toggle,
  add,
}: {
  profiles: Profile[];
  profile: Profile;
  select: (id: number) => void;
  connected: boolean;
  paused: boolean;
  toggle: () => void;
  add: () => void;
}) {
  return (
    <header className="topbar">
      <div className="brand">
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M2 26 13.7 5h5L7 26zm11-1 6.3-11.4L26.4 26h-5l-2.1-3.8-2 3.8z"
            fill="currentColor"
          />
        </svg>
        <b>ARMAN</b>
        <span>// PERSONAL AI</span>
      </div>
      <div className="top-actions">
        <span className={"connection " + (connected ? "online" : "")}>
          <i />
          {connected ? "Connected" : "Connecting"}
        </span>
        {profile.role === "admin" && (
          <button className="pause" onClick={toggle} disabled={!connected}>
            {paused ? <Play size={13} /> : <Pause size={13} />}{" "}
            {paused ? "Resume" : "Pause"}
          </button>
        )}
        <label className="profile">
          <UserRound size={15} />
          <select
            aria-label="Active profile"
            value={profile.id}
            onChange={(e) =>
              e.target.value === "new" ? add() : select(Number(e.target.value))
            }
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {profile.role === "admin" && (
              <option value="new">Add profile…</option>
            )}
          </select>
          <ChevronDown size={12} />
        </label>
      </div>
    </header>
  );
}
