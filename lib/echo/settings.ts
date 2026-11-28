// Settings for /echo, the public chat with Echo, Joe's own small model.
//
// Echo runs on a Gradio app (my-llm/server/app.py) that only answers requests
// carrying ECHO_APP_TOKEN. The site screens
// every message with a quick Claude Haiku call first, because Echo herself
// refuses nothing. The token that reaches the app never leaves the server.

/** The model that screens messages before they reach Echo. */
export const SCREEN_MODEL_ID = "claude-haiku-5-5";

/** Messages a visitor can send Echo per day. Each answer takes the app's whole CPU for up to a minute. */
export const ECHO_DAILY_LIMIT = 10;

/** The app keeps the last three exchanges; there is no point sending more. */
export const ECHO_HISTORY_MESSAGES = 6;

/** Longest message a visitor can send, in characters (the app cuts at 2,000 too). */
export const ECHO_MAX_MESSAGE_CHARS = 1_000;

/** A whole /echo conversation is small: six short turns at most. */
export const ECHO_MAX_BODY_CHARS = 20_000;

/** Where the app is and how to reach it. Both are server-only environment variables. */
export function echoAppConfig(): { url: string; token: string | undefined } | null {
  const url = process.env.ECHO_APP_URL?.replace(/\/+$/, "");
  if (!url) return null;
  return { url, token: process.env.ECHO_APP_TOKEN || undefined };
}
