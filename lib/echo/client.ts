// Talking to Echo's Gradio app over plain HTTP.
//
// Gradio's queue API is two calls: POST /gradio_api/call/echo with the inputs
// returns an event id, then GET /gradio_api/call/echo/<id> streams
// server-sent events. Each "generating" event carries her whole answer so
// far; "complete" carries the final one; "error" means it failed.

import type { Turn } from "./screen.ts";

export interface EchoEvent {
  event: string;
  data: string;
}

/** Split a server-sent-events buffer into complete events plus the unfinished tail. */
export function parseSse(buffer: string): { events: EchoEvent[]; rest: string } {
  const normalised = buffer.replace(/\r\n/g, "\n");
  const blocks = normalised.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events = blocks
    .map((block) => {
      let event = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
      }
      return { event, data: data.join("\n") };
    })
    .filter((e) => e.event !== "message" || e.data !== "");
  return { events, rest };
}

/** The answer text inside a generating/complete event, or null. */
export function answerOf(data: string): string | null {
  try {
    const parsed: unknown = JSON.parse(data);
    if (Array.isArray(parsed) && typeof parsed[0] === "string") return parsed[0];
  } catch {
    // fall through
  }
  return null;
}

/** The part of `next` that is new since `previous`. Gradio sends the whole answer each time. */
export function deltaOf(previous: string, next: string): string {
  return next.startsWith(previous) ? next.slice(previous.length) : "";
}

export class EchoUnavailableError extends Error {
  /** True when the app looks asleep or starting, rather than broken. */
  readonly waking: boolean;

  constructor(message: string, waking: boolean) {
    super(message);
    this.waking = waking;
  }
}

interface AppConfig {
  url: string;
  token: string | undefined;
}

function headers(config: AppConfig): HeadersInit {
  return config.token ? { Authorization: `Bearer ${config.token}` } : {};
}

/** Yields each new piece of Echo's answer as she writes it. */
export async function* streamEcho(
  config: AppConfig,
  message: string,
  history: Turn[],
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const start = await fetch(`${config.url}/gradio_api/call/echo`, {
    method: "POST",
    headers: { ...headers(config), "Content-Type": "application/json" },
    body: JSON.stringify({ data: [message, history] }),
    signal,
  });
  if (!start.ok) {
    // A sleeping or starting app answers 503 (or 404 while it builds).
    throw new EchoUnavailableError(`app answered ${start.status}`, [404, 502, 503, 504].includes(start.status));
  }
  const { event_id: eventId } = (await start.json()) as { event_id?: string };
  if (!eventId) throw new EchoUnavailableError("no event id", false);

  const stream = await fetch(`${config.url}/gradio_api/call/echo/${eventId}`, {
    headers: headers(config),
    signal,
  });
  if (!stream.ok || !stream.body) {
    throw new EchoUnavailableError(`stream answered ${stream.status}`, [502, 503, 504].includes(stream.status));
  }

  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let sent = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const { events, rest } = parseSse(buffer);
    buffer = rest;
    for (const { event, data } of events) {
      if (event === "error") throw new EchoUnavailableError(`app error: ${data}`, false);
      if (event !== "generating" && event !== "complete") continue;
      const answer = answerOf(data);
      if (answer === null) continue;
      const delta = deltaOf(sent, answer);
      if (delta) {
        sent = answer;
        yield delta;
      }
      if (event === "complete") return;
    }
  }
}

/** The app's cheap health check, for the daily keep-warm call. */
export async function pingEcho(config: AppConfig, signal?: AbortSignal): Promise<number> {
  const response = await fetch(`${config.url}/gradio_api/call/ping`, {
    method: "POST",
    headers: { ...headers(config), "Content-Type": "application/json" },
    body: JSON.stringify({ data: [] }),
    signal,
  });
  return response.status;
}
