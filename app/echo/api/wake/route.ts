import { pingEcho } from "@/lib/echo/client";
import { echoAppConfig } from "@/lib/echo/settings";

// Daily keep-warm call from the Vercel cron in vercel.json. Free hosting puts
// an idle app to sleep after a while; one request a day keeps Echo awake, so
// visitors don't wait minutes for her to start. Remove the cron to let her sleep.

export const maxDuration = 300;

export async function GET(req: Request) {
  // Vercel sends the CRON_SECRET as a bearer token. Without it, anyone could
  // poke the app; with no secret set, the route does nothing.
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const config = echoAppConfig();
  if (!config) return Response.json({ ok: false, reason: "ECHO_APP_URL is not set" }, { status: 500 });

  const started = Date.now();
  try {
    const status = await pingEcho(config, AbortSignal.timeout(280_000));
    console.log("[echo] wake ping", { status, ms: Date.now() - started });
    return Response.json({ ok: status === 200, status, ms: Date.now() - started });
  } catch (error) {
    console.error("[echo] wake ping failed", error);
    return Response.json({ ok: false, ms: Date.now() - started }, { status: 502 });
  }
}
