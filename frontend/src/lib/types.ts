export type State =
  | "IDLE"
  | "LISTENING"
  | "THINKING"
  | "FOLLOWUP_READY"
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
  timings?:{active_ms:number;model_ms:number;tool_ms:number;first_text_ms?:number};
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
  skill: string;
  id: number;
  revision: number;
  payload: {
    next_step?: string;
    action?: string;
    provider?: string;
    title?: string;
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
  planner: {
    appointments: {id:number; title:string; start:number; end:number}[];
    alerts: string[];
    notes: {id:number; folder:string; title:string}[];
    connections: string[];
    watching: string[];
    sheet_feeds: {id:number;source:string;enabled:boolean;notice:string}[];
    spreadsheets: {id:number;name:string;revision:number}[];
    phone_channels: string[];
    phone_automatic: boolean;
    automatic: string[];
    reply_checks?: {id:number;subject:string;recipient:string;due:number;status:string}[];
    routines: {id:number;label:string;next_run:number;status:string;last_result:string}[];
  };
  provider: string;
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
    whatsapp?: string;
    mailto?: string;
    text?: string;
  };
}
export type Tab = "Settings" | "Planner" | "Overview" | "Activity" | "Reminders" | "Contacts" | "Skills";
export type Action = (
  path: string,
  body: unknown,
  method?: string,
) => Promise<Result | undefined>;
