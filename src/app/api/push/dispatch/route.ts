import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Lo invoca Postgres (pg_net) con el secreto compartido; nunca el navegador.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Sub {
  endpoint: string;
  p256dh: string;
  auth: string;
}
interface Payload {
  subscriptions?: Sub[];
  notification?: {
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
    renotify?: boolean;
  };
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export async function POST(req: NextRequest) {
  const secret = process.env.PUSH_DISPATCH_SECRET;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !pub || !priv) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  const given = req.headers.get("x-push-secret") ?? "";
  if (!safeEqual(given, secret)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: Payload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  const subs = (body.subscriptions ?? []).filter((s) => s?.endpoint && s.p256dh && s.auth);
  const n = body.notification;
  if (!n?.title || subs.length === 0) {
    return NextResponse.json({ error: "bad_payload" }, { status: 400 });
  }

  setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:avisos@rocky-walks.app", pub, priv);
  const message = JSON.stringify({
    title: n.title,
    body: n.body ?? "",
    url: n.url ?? "/",
    tag: n.tag,
    renotify: !!n.renotify,
  });

  const dead: string[] = [];
  let sent = 0;
  let failed = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          message,
          { TTL: 6 * 3600, urgency: "high" },
        );
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.endpoint);
        else failed++;
      }
    }),
  );

  let pruned = 0;
  if (dead.length > 0) {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } },
    );
    const { data } = await supabase.rpc("prune_push_subscriptions", {
      p_secret: secret,
      p_endpoints: dead,
    });
    pruned = data ?? 0;
  }
  return NextResponse.json({ sent, failed, pruned });
}
