"use client";
import { useEffect, useRef, useState } from "react";
import { WS_URL } from "./api";

export type LiveMessage =
  | { type: "scene"; index: number }
  | { type: "lesson" }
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
    const connect = () => {
      const sock = new WebSocket(`${WS_URL}/ws/${code}?${query}`);
      ws.current = sock;
      sock.onopen = () => { attempt = 0; setConnected(true); };
      sock.onmessage = (e) => {
        try { handler.current(JSON.parse(e.data)); } catch { /* ignore a malformed frame */ }
      };
      sock.onclose = () => {
        setConnected(false);
        if (!stopped) retry = setTimeout(connect, Math.min(1000 * 2 ** attempt++, 10_000));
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
