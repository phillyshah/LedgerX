// sender-email-verification
//
// Proves that the person adding a forwarding address actually receives mail
// there (security review S3). The signed-in user asks for a code for one of
// THEIR OWN pending addresses; this function generates a 6-digit code, stores
// only its hash (set_sender_email_challenge, service role), and mails the code
// to that address. The user then types it into Settings, which calls the
// confirm_sender_email RPC directly — the code never travels back through here.
//
// Until an address is verified, mail from it is not routed to anyone.
//
// Auth: the caller's own access token (supabase.functions.invoke forwards it).
// Rate limit: one code per address per 60 s, 5 guesses per code, 30 min TTL —
// all enforced in SQL so they hold however this function is called.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sixDigitCode(): string {
  // Rejection sampling keeps the distribution uniform over 000000–999999.
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < 4_294_000_000) return String(buf[0] % 1_000_000).padStart(6, "0");
  }
}

const COPY = {
  en: {
    subject: "Your LedgerX verification code",
    body: (code: string) =>
      `<p style="margin:0 0 12px;">Enter this code in LedgerX → Settings → Email forwarding to confirm this address:</p>
       <p style="margin:0 0 16px;font-size:28px;font-weight:700;letter-spacing:6px;">${code}</p>
       <p style="margin:0;color:#6b7280;font-size:13px;">The code expires in 30 minutes. If you didn't ask for it, ignore this email — nothing changes until the code is entered.</p>`,
  },
  "pt-BR": {
    subject: "Seu código de verificação do LedgerX",
    body: (code: string) =>
      `<p style="margin:0 0 12px;">Digite este código em LedgerX → Configurações → Encaminhamento de e-mail para confirmar este endereço:</p>
       <p style="margin:0 0 16px;font-size:28px;font-weight:700;letter-spacing:6px;">${code}</p>
       <p style="margin:0;color:#6b7280;font-size:13px;">O código expira em 30 minutos. Se você não pediu, ignore este e-mail — nada muda até o código ser digitado.</p>`,
  },
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);

    const payload = await req.json().catch(() => ({}));
    const id = typeof payload?.id === "string" ? payload.id : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "id is required" }, 400);

    const { data: row } = await supabase
      .from("user_sender_emails").select("id, email, verified_at")
      .eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!row) return json({ status: "not_found" }, 404);
    if (row.verified_at) return json({ status: "already_verified" });

    const code = sixDigitCode();
    const { data: status, error } = await supabase.rpc("set_sender_email_challenge", {
      p_id: id, p_user_id: user.id, p_code_hash: await sha256Hex(`${id}:${code}`),
    });
    if (error) return json({ error: "could not start verification" }, 500);
    if (status !== "sent") return json({ status }, status === "too_soon" ? 429 : 200);

    const { data: profile } = await supabase
      .from("user_profiles").select("preferred_language").eq("id", user.id).maybeSingle();
    const copy = profile?.preferred_language === "pt-BR" ? COPY["pt-BR"] : COPY.en;

    const key = Deno.env.get("RESEND_API_KEY");
    if (!key) {
      console.error(JSON.stringify({ fn: "sender-email-verification", event: "mail-skipped", reason: "no-resend-key" }));
      return json({ error: "email is not configured" }, 503);
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("NOTIFICATION_FROM_EMAIL") ?? "LedgerX <notifications@ledger.90ten.life>",
        to: row.email,
        subject: copy.subject,
        html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;">${copy.body(code)}</div>`,
      }),
    });
    if (!res.ok) {
      console.error(JSON.stringify({ fn: "sender-email-verification", event: "mail-failed", status: res.status }));
      return json({ error: "could not send the code" }, 502);
    }
    console.log(JSON.stringify({ fn: "sender-email-verification", event: "code-sent" }));
    return json({ status: "sent" });
  } catch (err) {
    console.error(JSON.stringify({ fn: "sender-email-verification", event: "error", kind: err instanceof Error ? err.name : "unknown" }));
    return json({ error: "internal error" }, 500);
  }
});
