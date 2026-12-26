"use client";
import { useEffect, useRef, useState } from "react";
import { accessToken, dropAccess } from "./account";
import { WS_URL } from "./api";
import type { Stroke } from "./ink";
import type { Sketch, Task } from "./useDrawTask";

export type LiveMessage =
  | { type: "scene"; index: number }
  | { type: "lesson" }
  | { type: "lesson_ready" }
  | { type: "ink"; lesson_id: number; page: string; add: Stroke[]; remove: string[]; by: string }
  | { type: "page"; page: string }
  | { type: "task"; task: Task }
  | { type: "sketch"; task: number; sketch: Sketch }
  | { type: "presence"; students: string[] }
  | { type: "stats"; scene: number; question: number; counts: number[] }
  | { type: "answer_result"; scene: number; question: number; choice: number; correct: boolean }
  | { type: "lost"; scene: number; count: number }
  | { type: "doubt"; student: string; question: string; answer: string };

/** Keeps a WebSocket to the class room open (reconnecting with backoff if it drops) and hands every message to onMessage. */
export function useLive(code: string, query: string, onMessage: (m: LiveMessage) => void, enabled = true) {
  const ws = useRef<WebSocket | null>(null);
  const handler = useRef(onMessage);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    handler.current = onMessage;
  });

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout>;
    const again = () => { if (!stopped) retry = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 10_000)); };
    const connect = async () => {
      let access: string | null;
      try { access = await accessToken(); } catch { again(); return; }
      if (stopped) return;
      const sock = new WebSocket(`${WS_URL}/ws/${code}?${query}${access ? `&access_token=${access}` : ""}`);
      ws.current = sock;
      sock.onopen = () => { attempt = 0; setConnected(true); };
      sock.onmessage = (e) => {
        try { handler.current(JSON.parse(e.data)); } catch { /* ignore a malformed frame */ }
      };
      sock.onclose = (e) => {
        setConnected(false);
        // Refused before opening: the token may have expired, so ask for a new one, but only once.
        if (attempt === 0) dropAccess();
        again();
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      ws.current?.close();
    };
  }, [code, query, enabled]);

  const send = (msg: object) => ws.current?.readyState === WebSocket.OPEN && ws.current.send(JSON.stringify(msg));
  return { connected, send };
}
