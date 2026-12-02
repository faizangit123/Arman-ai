import { useEffect, useState } from "react";
import { api, socketURL } from "../lib/api";
import type { Result, State, Workspace } from "../lib/types";

export function useAgentStream(profile: number) {
  const [workspace, setWorkspace] = useState<Workspace>();
  const [connected, setConnected] = useState(false);
  const [result, setResult] = useState<Result>();
  const [partial, setPartial] = useState("");
  const [live, setLive] = useState<State>("IDLE");
  useEffect(() => {
    let alive = true,
      timer: ReturnType<typeof setTimeout>,
      socket: WebSocket,
      serial = 0;
    const sync = async () => {
      const version = ++serial;
      try {
        const data = await api<Workspace>("/workspace", profile);
        if (alive && serial === version) {
          setWorkspace(data);
          setLive(data.conversations[0]?.state || "IDLE");
        }
      } catch {
        if (alive) setConnected(false);
      }
    };
    function connect() {
      socket = new WebSocket(socketURL + "?profile_id=" + profile);
      socket.onopen = () => {
        if (alive) setConnected(true);
      };
      socket.onmessage = (e) => {
        if (!alive) return;
        const event = JSON.parse(e.data);
        if (event.type === "heartbeat") { void sync(); return; }
        if (event.type === "response") {
          setPartial(event.text);
          return;
        }
        if (event.state) {
          setLive(event.state);
          setPartial("");
        }
        if (event.result) setResult(event.result);
        void sync();
      };
      socket.onclose = () => {
        if (alive) {
          setConnected(false);
          timer = setTimeout(connect, 1800);
        }
      };
    }
    void sync();
    connect();
    return () => {
      alive = false;
      clearTimeout(timer);
      socket.close();
    };
  }, [profile]);
  return { workspace, connected, live, result, setResult, partial };
}
