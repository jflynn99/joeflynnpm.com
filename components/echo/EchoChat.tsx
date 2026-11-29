"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDailyQuota } from "@/lib/useLocalStorage";
import { ECHO_DAILY_LIMIT, ECHO_MAX_MESSAGE_CHARS } from "@/lib/echo/settings";

const RATE_LIMIT_KEY = "echo-messages";

/** Whole seconds since `active` last became true; 0 while it is false. */
function useElapsed(active: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => {
      clearInterval(timer);
      setElapsed(0);
    };
  }, [active]);
  return active ? elapsed : 0;
}

export function EchoChat() {
  const quota = useDailyQuota(RATE_LIMIT_KEY, ECHO_DAILY_LIMIT);
  const [serverLimitHit, setServerLimitHit] = useState(false);
  const rateLimitHit = quota.limitHit || serverLimitHit;
  const [serverError, setServerError] = useState<string | null>(null);
  const [input, setInput] = useState("");

  const transport = useMemo(() => new DefaultChatTransport({ api: "/echo/api/chat" }), []);

  const { messages, status, setMessages, sendMessage, stop } = useChat({
    transport,
    onFinish: quota.increment,
    onError: (error) => {
      if (error.message?.includes("429") || error.message?.includes("limit")) {
        setServerLimitHit(true);
        setServerError(`Daily limit reached (${ECHO_DAILY_LIMIT} messages per day). Come back tomorrow!`);
      } else {
        setServerError("Something went wrong. Please try again later.");
      }
    },
  });

  const isLoading = status === "submitted" || status === "streaming";
  const waitingForFirstWord = status === "submitted";
  const elapsed = useElapsed(waitingForFirstWord);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const text = input.trim();
      if (!text || isLoading || rateLimitHit) return;
      setInput("");
      setServerError(null);
      sendMessage({ text });
    },
    [input, isLoading, rateLimitHit, sendMessage],
  );

  const handleReset = useCallback(() => {
    stop();
    setMessages([]);
    setInput("");
    setServerError(null);
  }, [setMessages, stop]);

  return (
    <div className="space-y-4">
      {messages.length > 0 && (
        <ol className="space-y-4" aria-live="polite">
          {messages.map((m) => {
            const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            const mine = m.role === "user";
            return (
              <li key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-6 ${
                    mine ? "bg-accent/10 text-foreground" : "border border-border bg-card text-foreground"
                  }`}
                >
                  <span className="sr-only">{mine ? "You: " : "Echo: "}</span>
                  {text || (isLoading ? "…" : "")}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {waitingForFirstWord && (
        <p className="text-sm text-muted" role="status">
          {elapsed < 15
            ? "Echo is thinking…"
            : elapsed < 60
              ? `Still thinking (${elapsed}s). She runs on a small CPU, so answers can take a minute.`
              : `Still waiting (${elapsed}s). She answers one person at a time, so she may be busy with someone else.`}
        </p>
      )}

      {serverError && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4">
          <p className="text-sm text-red-500">{serverError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="echo-message" className="block text-sm font-medium text-muted">
          {messages.length === 0 ? "Say something to Echo" : "Reply"}
        </label>
        <textarea
          id="echo-message"
          rows={3}
          maxLength={ECHO_MAX_MESSAGE_CHARS}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          placeholder='e.g. "Who made you?"'
          className="w-full rounded-lg border border-border bg-background p-3 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={rateLimitHit}
        />
        <div className="flex flex-wrap items-center gap-3">
          {rateLimitHit ? (
            <p className="text-sm text-red-500">
              Daily limit reached ({ECHO_DAILY_LIMIT} messages). Come back tomorrow!
            </p>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-card hover:text-foreground"
            >
              Start again
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
