import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { headers } from "next/headers";
import { clientIp, createDailyLimiter, jsonError, readMessages } from "@/lib/chatGuard";
import { EchoUnavailableError, streamEcho } from "@/lib/echo/client";
import { pickRefusal, screenMessage, type Turn } from "@/lib/echo/screen";
import {
  ECHO_DAILY_LIMIT,
  ECHO_HISTORY_MESSAGES,
  ECHO_MAX_BODY_CHARS,
  ECHO_MAX_MESSAGE_CHARS,
  echoAppConfig,
} from "@/lib/echo/settings";

// An answer takes up to a minute, longer if someone else is ahead in her queue.
export const maxDuration = 300;

const isRateLimited = createDailyLimiter(ECHO_DAILY_LIMIT);

const WAKING_TEXT =
  "I'm still starting up, which takes a minute or two after a restart. Try again shortly.";
const BROKEN_TEXT = "Something went wrong on my side and I couldn't answer. Try again in a bit.";
const PAUSED_TEXT = "Chat with me is paused for a little while. Please try again later.";

function textOf(message: UIMessage): string {
  return (message.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}

/** Earlier turns, alternating user/assistant and ending on an assistant turn. */
function historyOf(messages: UIMessage[]): Turn[] {
  const turns: Turn[] = [];
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    const content = textOf(m).slice(0, ECHO_MAX_MESSAGE_CHARS);
    if (!content) continue;
    if (turns.length && turns[turns.length - 1].role === m.role) turns[turns.length - 1] = { role: m.role, content };
    else turns.push({ role: m.role, content });
  }
  while (turns.length && turns[turns.length - 1].role !== "assistant") turns.pop();
  return turns.slice(-ECHO_HISTORY_MESSAGES);
}

/** A whole reply as one text part, for refusals and errors. */
function fixedReply(text: string): Response {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: "text-start", id: "echo" });
      writer.write({ type: "text-delta", id: "echo", delta: text });
      writer.write({ type: "text-end", id: "echo" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export async function POST(req: Request) {
  const ip = clientIp(await headers());
  if (isRateLimited(ip)) {
    return jsonError(`Daily limit reached (${ECHO_DAILY_LIMIT} messages per day). Come back tomorrow!`, 429);
  }

  const parsed = await readMessages(req, { maxBodyChars: ECHO_MAX_BODY_CHARS });
  if ("error" in parsed) return jsonError(parsed.error, parsed.status);
  const { messages } = parsed;

  const last = messages[messages.length - 1];
  const latest = last?.role === "user" ? textOf(last) : "";
  if (!latest) return jsonError("Invalid request.", 400);
  if (latest.length > ECHO_MAX_MESSAGE_CHARS) return jsonError("That message is too long. Try a shorter one.", 413);

  const config = echoAppConfig();
  if (!config) {
    console.error("[echo] ECHO_APP_URL is not set");
    return fixedReply(BROKEN_TEXT);
  }

  const history = historyOf(messages.slice(0, -1));
  const verdict = await screenMessage(history, latest);
  if (verdict === "unavailable") return fixedReply(PAUSED_TEXT);
  if (verdict === "block") {
    console.log("[echo] screened out a message");
    return fixedReply(pickRefusal());
  }

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: "text-start", id: "echo" });
      let wrote = false;
      try {
        for await (const delta of streamEcho(config, latest, history, req.signal)) {
          wrote = true;
          writer.write({ type: "text-delta", id: "echo", delta });
        }
      } catch (error) {
        if (req.signal.aborted) return;
        console.error("[echo] app call failed", error);
        const waking = error instanceof EchoUnavailableError && error.waking;
        writer.write({
          type: "text-delta",
          id: "echo",
          delta: wrote ? "\n\n(I lost my train of thought there.)" : waking ? WAKING_TEXT : BROKEN_TEXT,
        });
      }
      writer.write({ type: "text-end", id: "echo" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}
