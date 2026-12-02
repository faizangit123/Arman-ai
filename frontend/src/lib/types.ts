export type State =
  | "IDLE"
  | "LISTENING"
  | "THINKING"
  | "EXECUTING"
  | "AWAITING_APPROVAL"
  | "COMPLETED"
  | "ERROR";
export interface Profile {
  id: number;
  name: string;
  role: "admin" | "user";
  plan_tier: string;
}
export interface Run {
  pinned: boolean;
  result?: Result;
  id: number;
  command: string;
  response: string;
  state: State;
}
export interface Activity {
  id: number;
  run_id: number;
  label: string;
  timestamp: string;
  skill: string;
  latency_ms: number;
}
export interface Draft {
  id: number;
  revision: number;
  payload: {
    recipient_name: string;
    channel: string;
    destination: string;
    subject: string;
    draft_body: string;
  };
}
export interface Skill {
  name: string;
  description: string;
  risk_level: string;
  enabled: boolean;
  allowed: boolean;
}
export interface Workspace {
  history_hidden: boolean;
  gemini_configured: boolean;
  paused: boolean;
  conversations: Run[];
  activity: Activity[];
  reminders: { id: number; title: string; due: string; done: boolean }[];
  contacts: {
    id: number;
    name: string;
    relationship: string;
    phone: string;
    email: string;
  }[];
  approvals: Draft[];
  skills: Skill[];
}
export interface Result {
  message: string;
  data: {
    url?: string;
    opened?: boolean;
    options?: Record<string, string>;
    mailto?: string;
    text?: string;
  };
}
export type Tab = "Overview" | "Activity" | "Reminders" | "Contacts" | "Skills";
export type Action = (
  path: string,
  body: unknown,
  method?: string,
) => Promise<Result | undefined>;
