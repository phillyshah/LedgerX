/**
 * inbound-email edge function
 *
 * Called by the VPS IMAP polling script whenever a new email arrives at
 * receipts@90ten.life. The script sends a JSON payload; this function:
 *
 *   1. Verifies the shared secret (INBOUND_EMAIL_SECRET env var)
 *   2. Resolves the sender email → user_id via resolve_sender_email()
 *   3. Skips silently if no user match or duplicate Message-ID
 *   4. Uploads each attachment to the 'receipts' storage bucket
 *   5. Runs OCR on the first vision-compatible IMAGE attachment. PDFs are
 *      not eligible — the vision endpoint rejects them — so the VPS poller
 *      rasterizes page 1 of any PDF to a PNG and sends it ahead of the PDF.
 *   6. If no attachment OCR succeeded, runs text extraction on the
 *      forwarded email body (text or stripped-HTML). Many vendor
 *      receipts (Uber, airline, SaaS invoices, etc.) ship the receipt
 *      inline rather than as an attachment.
 *   7. When the email has no attachments at all but has a body, the
 *      stripped body is saved to storage as a `.html` "synthetic
 *      attachment" so the user has something to look at on the card.
 *   8. Inserts a pending email_inbox row
 *
 * Payload shape (from the polling script):
 * {
 *   "from_email":   "alice@gmail.com",
 *   "subject":      "Fwd: Your Amazon receipt",
 *   "message_id":   "<unique-id@mail.gmail.com>",
 *   "attachments":  [
 *     { "filename": "receipt.jpg", "content_type": "image/jpeg", "data": "<base64>" }
 *   ],
 *   "body_text":    "Thanks for riding with Uber...",
 *   "body_html":    "<html>..."
 * }
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Model selection — see extract-receipt for the full rationale. gpt-4o-mini
// and gpt-4o shut down 2027-01-14; these are env-overridable so the next
// swap is a secret change rather than five hand-pasted edge functions.
const MODEL_PRIMARY = Deno.env.get("OPENAI_MODEL_PRIMARY") ?? "gpt-5.6-luna";
const MODEL_FALLBACK = Deno.env.get("OPENAI_MODEL_FALLBACK") ?? "gpt-6-astra";
const MODELS = [MODEL_PRIMARY, MODEL_FALLBACK];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// ── Year repair for OCR'd receipt dates ───────────────────────────────────────
// gpt-4o-mini reading low-detail images occasionally misreads year digits
// (most commonly 6→3, 8→3) as a date in the future — never legitimate for a
// receipt. Any past date, however old, is accepted as-is: this reconciliation
// feature exists specifically to process old statements/receipts, so "old"
// must never be treated as "wrong." Only a date more than ~1 day in the
// future (timezone slack) gets pulled back a year. Mirrors extract-receipt's
// repairImplausibleYear exactly — keep the two in sync. Receipt-only;
// invoices intentionally untouched (their dates can legitimately span wider
// ranges and are reviewed before being marked paid).
function repairImplausibleYear(date: unknown, todayIso: string): unknown {
  if (typeof date !== "string") return date;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!m || !t) return date;
  const exYear = parseInt(m[1], 10);
  const mon = m[2];
  const day = m[3];
  const tYear = parseInt(t[1], 10);
  const tMon = parseInt(t[2], 10);
  const tDay = parseInt(t[3], 10);
  const ex = new Date(exYear, parseInt(mon, 10) - 1, parseInt(day, 10));
  const today = new Date(tYear, tMon - 1, tDay);

  // Any past date is accepted as-is, no matter how old. Only a date more
  // than ~1 day in the future (timezone slack for "today" landing on the
  // other side of UTC) is implausible for a receipt and gets pulled back.
  if (ex.getTime() - today.getTime() <= 86_400_000) return date;

  const candidate = new Date(tYear, parseInt(mon, 10) - 1, parseInt(day, 10));
  const year = candidate.getTime() > today.getTime() ? tYear - 1 : tYear;
  return `${year}-${mon}-${day}`;
}

// ── The 2023 year override ───────────────────────────────────────────────────
// repairImplausibleYear above only moves FUTURE dates, so the common failure —
// a current receipt landing in 2023 — sails straight through it. Owner's
// explicit call: treat every OCR'd 2023 as a misread and accept that genuinely
// old receipts get moved.
//
// This is the SAFETY NET, not the primary defence. The real fix is dateRule()
// below, which tells the model what year it is — the prompts here never did,
// which is why emailed receipts kept coming back with wrong years even after
// the 2023 rule shipped.
//
// HARDCODED AND TIME-LIMITED. Both years are literals. In 2027 this rewrites
// genuine 2023 dates and does nothing for misread 2027s — revisit it then.
// Mirrors src/lib/ocrYearFix.ts and the copies in extract-receipt,
// extract-invoice, extract-statement and whatsapp-inbound. Keep them in sync.
const OCR_MISREAD_YEAR = 2023;
const OCR_CORRECTED_YEAR = 2026;

function forceMisreadYear(
  date: unknown,
  todayIso: string,
  allowFuture = false,
): unknown {
  if (typeof date !== "string") return date;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m || parseInt(m[1], 10) !== OCR_MISREAD_YEAR) return date;

  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);

  if (allowFuture) return `${OCR_CORRECTED_YEAR}-${m[2]}-${m[3]}`;

  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!t) return `${OCR_CORRECTED_YEAR}-${m[2]}-${m[3]}`;

  const today = new Date(
    parseInt(t[1], 10),
    parseInt(t[2], 10) - 1,
    parseInt(t[3], 10),
  );

  // Walk back to the first year that isn't in the future. v13.20 refused the
  // rewrite outright here and returned the ORIGINAL 2023 date, so every 2023
  // date later in the calendar year than today stayed in 2023 — the guard was
  // preserving the very bug it sat beside.
  for (let year = OCR_CORRECTED_YEAR; year > OCR_MISREAD_YEAR; year--) {
    const candidate = new Date(year, month - 1, day);
    if (candidate.getMonth() !== month - 1) continue; // Feb 29, non-leap year
    if (candidate.getTime() <= today.getTime()) {
      return `${year}-${m[2]}-${m[3]}`;
    }
  }

  return date;
}

// ── Date instruction shared by every prompt below ─────────────────────────────
// The prompts used to say only "date in YYYY-MM-DD format", with no hint of
// what year it currently is. That is the actual root cause of receipts landing
// in the past: a receipt printing `08/12/26` gives the model a TWO-DIGIT year,
// and with no anchor it expands "26" however it likes. extract-receipt has
// carried an anchor for a while; these four prompts never did, which is why the
// emailed-receipt path kept producing wrong years after the year-repair rule
// shipped. Fixing the prompt beats repairing the output after the fact.
function dateRule(todayIso: string): string {
  return `Today is ${todayIso}. Dates must be YYYY-MM-DD. If the document shows a two-digit year (e.g. "08/12/26" means 2026), expand it to the most recent year that does not fall in the future. If a year looks ambiguous or implausible relative to today, prefer the most recent plausible year.`;
}

// ── From-header normalization ─────────────────────────────────────────────────
// IMAP `From` headers come in several shapes — `alice@example.com`,
// `Alice <alice@example.com>`, `"Alice Q" <alice@example.com>`, etc. The
// resolve_sender_email RPC does an exact (lowercased) match, so we have to
// reduce whatever the polling script sends down to just the bare address
// before looking it up. Prefer the value inside `<...>` if present; fall
// back to the first email-looking token; lowercase + trim the result.
function extractEmailAddress(input: string): string {
  if (!input) return "";
  const angle = input.match(/<([^>]+)>/);
  if (angle) return angle[1].trim().toLowerCase();
  const bare = input.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (bare) return bare[0].trim().toLowerCase();
  return input.trim().toLowerCase();
}

// ── Message-ID normalization ──────────────────────────────────────────────────
// Mail clients wrap Message-IDs in angle brackets per RFC: `<abc@host.com>`.
// Strip them (and surrounding whitespace) so the dedup lookup matches what
// we previously stored, regardless of which side of the bracket the client
// added trailing whitespace.
function normalizeMessageId(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim().replace(/^<|>$/g, "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

// ── Attachment content-type filter ────────────────────────────────────────────
// OpenAI vision only accepts JPEG, PNG, WEBP, GIF data URLs — HEIC files
// (common from iPhone forwards) return 400. Skip OCR for those rather than
// burn a token round-trip that's guaranteed to fail; the row still gets
// inserted so the user can open the attachment and fill the form by hand.
function isOcrSupportedImage(contentType: string): boolean {
  return /^image\/(jpe?g|png|webp|gif)$/i.test(contentType);
}

// ── Kind detection ────────────────────────────────────────────────────────────
// Heuristic: if the subject or any attachment filename contains invoice-like
// keywords, treat as invoice; otherwise default to expense.
function detectKind(subject: string, filenames: string[]): "expense" | "invoice" {
  const haystack = [subject, ...filenames].join(" ").toLowerCase();
  const invoiceKeywords = ["invoice", "factura", "nota fiscal", "bill", "fatura"];
  return invoiceKeywords.some((k) => haystack.includes(k)) ? "invoice" : "expense";
}

// ── OCR calls ─────────────────────────────────────────────────────────────────
// Every OCR helper below used to `return {}` on a non-OK response with no trace
// whatsoever. That silence hid a real outage: PDFs were being sent to the vision
// endpoint, which rejects them outright, and every PDF-borne receipt landed with
// prefilled={} and a blank form for the user. Nobody could tell OCR had failed
// versus simply found nothing. Log the status and a snippet of the body so the
// next failure is visible in the function logs.
async function logOcrFailure(label: string, resp: Response): Promise<Record<string, unknown>> {
  // Status only: provider error bodies can echo request content.
  await resp.body?.cancel().catch(() => {});
  log("ocr-failed", { label, status: resp.status });
  return {};
}

/**
 * POSTs a chat completion, trying MODEL_PRIMARY and then MODEL_FALLBACK.
 *
 * Until v13.28 this file had no fallback at all: one non-OK response returned
 * {} and the user got a blank form, with a single log line as the only trace.
 * That is the quietest failure mode in the app and it sits on the busiest
 * path, which is exactly where a second attempt earns its keep while the
 * model is being migrated. The retry only fires on failure, so the happy path
 * is still one request and costs the same as before.
 */
async function callChat(
  apiKey: string,
  label: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  for (const model of MODELS) {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, ...payload }),
    });
    if (!resp.ok) {
      await logOcrFailure(`${label} (${model})`, resp);
      continue;
    }
    const json = await resp.json();
    try {
      return JSON.parse(json.choices[0].message.content);
    } catch {
      // Unparseable JSON is a model problem too, so the fallback gets a turn
      // rather than the caller silently receiving {}.
      log("ocr-unparseable", { label, model });
    }
  }
  return {};
}

async function runReceiptOCR(
  apiKey: string,
  base64Data: string,
  contentType: string,
  todayIso: string,
): Promise<Record<string, unknown>> {
  const dataUrl = `data:${contentType};base64,${base64Data}`;
  return await callChat(apiKey, "receipt image OCR", {
    max_completion_tokens: 800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Extract from this receipt image as JSON:
- vendor_name: store or business name
- total_amount: total as a number (e.g. 42.50)
- transaction_date: the purchase date
- handwritten_notes: any handwritten text (null if none)
${dateRule(todayIso)}
Use null for any field you cannot determine.`,
          },
          { type: "image_url", image_url: { url: dataUrl, detail: "low" } },
        ],
      },
    ],
  });
}

// ── Inline body extractors ────────────────────────────────────────────────────
// When the receipt is in the email body itself (no PDF/image attached),
// run a plain-text extraction prompt against the forwarded HTML/text.
async function runReceiptTextExtraction(
  apiKey: string,
  text: string,
  todayIso: string,
): Promise<Record<string, unknown>> {
  return await callChat(apiKey, "receipt body-text extraction", {
    max_completion_tokens: 800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: `Extract from this forwarded receipt email body as JSON:
- vendor_name: store or business name
- total_amount: total as a number (e.g. 42.50)
- transaction_date: the purchase date
- handwritten_notes: short description of what was purchased (null if unclear)
${dateRule(todayIso)}
Use null for any field you cannot determine.

EMAIL BODY:
${text.slice(0, 8000)}`,
      },
    ],
  });
}

async function runInvoiceTextExtraction(
  apiKey: string,
  text: string,
  todayIso: string,
): Promise<Record<string, unknown>> {
  return await callChat(apiKey, "invoice body-text extraction", {
    max_completion_tokens: 1000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: `Extract from this forwarded invoice email body as JSON:
- vendor_name: business issuing the invoice
- invoice_number: invoice or reference number
- total_amount: total amount due as a number
- invoice_date: the invoice date
- due_date: payment due date (null if not shown)
- description: brief description of services/goods
${dateRule(todayIso)}
Use null for any field you cannot determine.

EMAIL BODY:
${text.slice(0, 8000)}`,
      },
    ],
  });
}

// Strip HTML tags (and script/style blocks) to a readable plain-text version.
// Good enough for GPT extraction — we don't need fidelity, just the prose.
function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Did the OCR call return anything substantive? Empty objects and
// all-null payloads count as misses so we can fall through to the
// inline-body extractor.
function hasUsefulFields(data: Record<string, unknown>): boolean {
  return Object.values(data).some((v) => v !== null && v !== undefined && v !== "");
}

async function runInvoiceOCR(
  apiKey: string,
  base64Data: string,
  contentType: string,
  todayIso: string,
): Promise<Record<string, unknown>> {
  const dataUrl = `data:${contentType};base64,${base64Data}`;
  return await callChat(apiKey, "invoice image OCR", {
    max_completion_tokens: 1000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Extract from this invoice image or PDF as JSON:
- vendor_name: business issuing the invoice
- invoice_number: invoice or reference number
- total_amount: total amount due as a number
- invoice_date: the invoice date
- due_date: payment due date (null if not shown)
- description: brief description of services/goods
${dateRule(todayIso)}
Use null for any field you cannot determine.`,
          },
          { type: "image_url", image_url: { url: dataUrl, detail: "low" } },
        ],
      },
    ],
  });
}

// ── Structured, content-free logging (security review S3) ───────────────────
// Operational logs carry an event name, a short correlation id derived from
// the message, and counts/status — never addresses, subjects, bodies, draft
// tokens or provider response bodies. The cid is module-level for brevity;
// treat it as a best-effort tag (an isolate may interleave requests).
let correlationId = "-";
function log(event: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ fn: "inbound-email", event, cid: correlationId, ...fields }));
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ── Sender authentication (security review S3) ──────────────────────────────
// The From header is trivially forged. Privileged routes (statements) also
// require that OUR receiving mail server vouched for the sender: the poller
// forwards the top-most Authentication-Results header, and we only believe
// one stamped with an authserv-id listed in TRUSTED_AUTHSERV_ID (comma-
// separated). An entry starting with "." matches any host under that domain:
// Hostinger stamps each message with whichever inbound node took it
// (fr-int-smtpin31.hostinger.io, de-fra-smtpin3.hostinger.io, ...), so
// production uses ".hostinger.io". That's safe because we only ever read the
// TOP header, which Hostinger itself prepends. Any header a sender wrote themselves
// sits BELOW ours and carries a different authserv-id, so it can't pass.
// Pass = DMARC pass, or DKIM pass with a signing domain aligned to the From
// domain. Unset TRUSTED_AUTHSERV_ID means nothing is trusted (fail closed).
export function senderAuthenticated(authResults: unknown, sender: string): boolean {
  if (typeof authResults !== "string" || !authResults.trim()) return false;
  const trusted = (Deno.env.get("TRUSTED_AUTHSERV_ID") ?? "")
    .split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!trusted.length) return false;
  const header = authResults.replace(/\r?\n[ \t]+/g, " ").trim();
  const servId = header.split(";")[0].trim().split(/\s+/)[0].toLowerCase();
  const isTrusted = trusted.some((t) =>
    t.startsWith(".") ? servId.endsWith(t) && servId.length > t.length : servId === t);
  if (!isTrusted) return false;

  const fromDomain = (sender.split("@")[1] ?? "").toLowerCase();
  if (!fromDomain) return false;
  const aligned = (d: string) => {
    const x = d.toLowerCase().replace(/[>"';\s]+$/g, "");
    return x === fromDomain || fromDomain.endsWith("." + x) || x.endsWith("." + fromDomain);
  };
  const clauses = header.split(";").slice(1).map((c) => c.trim().toLowerCase());
  for (const c of clauses) {
    if (/^dmarc=pass\b/.test(c)) {
      const m = c.match(/header\.from=([^\s;]+)/);
      if (!m || aligned(m[1])) return true;
    }
    if (/^dkim=pass\b/.test(c)) {
      const m = c.match(/header\.(?:d|i)=@?([^\s;]+)/);
      if (m && aligned(m[1].includes("@") ? m[1].split("@")[1] : m[1])) return true;
    }
  }
  return false;
}

// ── Main handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    // 1. Verify shared secret
    const secret = Deno.env.get("INBOUND_EMAIL_SECRET");
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!secret || !timingSafeEqual(token, secret)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const {
      from_email,
      subject = "",
      message_id,
      attachments = [],
      body_text,
      body_html,
      auth_results,
    } = body as {
      from_email: string;
      subject?: string;
      message_id?: string;
      attachments?: Array<{ filename: string; content_type: string; data: string }>;
      body_text?: string | null;
      body_html?: string | null;
      auth_results?: string | null;
    };

    if (!from_email) {
      return new Response(JSON.stringify({ error: "from_email required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Normalize: pull the bare address out of "Name <addr>" forms so the
    // RPC lookup matches what the user stored in their settings.
    const senderAddress = extractEmailAddress(from_email);
    const normalizedMessageId = normalizeMessageId(message_id);
    correlationId = (await sha256Hex(normalizedMessageId ?? `${senderAddress}|${subject}`)).slice(0, 12);
    const authenticated = senderAuthenticated(auth_results, senderAddress ?? "");
    log("received", { attachments: attachments.length, authenticated, has_auth_results: !!auth_results });
    if (!senderAddress) {
      log("dropped", { reason: "no-sender-address" });
      return new Response(JSON.stringify({ ok: true, matched: false }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1b. Command dispatch — if the WHOLE subject (normalized to letters) is a
    //     known command word (help / estimates / invoices / pending / todo /
    //     activity), this is a request to the email-command bot, not a receipt.
    //     Forward it and return before any receipt processing. We match the
    //     entire subject (not just the first word) so a real forward like
    //     "Invoices from Acme Corp" is NOT hijacked, and we intentionally ignore
    //     attachments — a mail signature or a forwarded copy shouldn't stop
    //     "help" from being a command.
    const normalizedSubject =
      String(subject ?? "").trim().toLowerCase().replace(/[^a-z]+/g, " ").trim();
    const KNOWN_COMMANDS = ["help", "estimates", "invoices", "pending", "todo", "activity"];
    if (KNOWN_COMMANDS.includes(normalizedSubject)) {
      try {
        await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/email-command`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            // Authenticate with the service-role key so the platform JWT gate
            // accepts the call regardless of the function's verify_jwt setting.
            // email-command then verifies the shared secret from the body.
            Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          },
          body: JSON.stringify({ from_email, subject, body_text, secret }),
        });
      } catch (e) {
        log("command-forward-failed", { kind: e instanceof Error ? e.name : "unknown" });
      }
      log("command", { command: normalizedSubject });
      return new Response(JSON.stringify({ ok: true, command: normalizedSubject }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Service-role client
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // 3. Resolve sender → user
    const { data: userId, error: resolveErr } = await supabase.rpc(
      "resolve_sender_email",
      { p_email: senderAddress },
    );
    if (resolveErr || !userId) {
      // Silent ignore — don't leak whether the address is registered. Only
      // VERIFIED forwarding addresses resolve (20261206000100).
      log("dropped", { reason: resolveErr ? "resolve-error" : "unverified-or-unknown-sender" });
      return new Response(JSON.stringify({ ok: true, matched: false }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    log("matched");

    // 3b. Statement-by-email — a full admin emailing a credit-card statement.
    //
    //     Routed here rather than through the KNOWN_COMMANDS block above for
    //     two reasons. It needs the ATTACHMENTS, which that block deliberately
    //     drops, and it needs the sender resolved first so the command is
    //     gated to full admins — meaning a contractor forwarding a vendor's
    //     "Statement of account" still gets handled as an ordinary receipt
    //     instead of being hijacked by a first-word match.
    //
    //     Two ways in: the first word of the subject, or the [LX-XXXXXX] draft
    //     token that replies carry. The token check reads the RAW subject,
    //     because normalizedSubject has already stripped the brackets and
    //     digits that make it a token.
    const STATEMENT_WORDS = ["statement", "stmt", "extrato"];
    const rawSubject = String(subject ?? "");
    const isStatementReply = /\[LX-[A-Z0-9]{6}\]/i.test(rawSubject);
    const isStatementStart = STATEMENT_WORDS.includes(normalizedSubject.split(" ")[0] ?? "");

    if (isStatementReply || isStatementStart) {
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("is_admin")
        .eq("user_id", userId)
        .maybeSingle();

      // Creating or confirming a statement is a privileged change, so the
      // sender must be a full admin AND have passed mail authentication at
      // our receiving server. Without both it is handled as an ordinary
      // forward and lands as a reviewable draft in the inbox.
      if (roleRow?.is_admin && authenticated) {
        let downstream: Response | null = null;
        try {
          downstream = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/statement-email`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
            },
            body: JSON.stringify({
              from_email, subject, body_text, body_html, attachments, secret,
              message_id: normalizedMessageId, sender_authenticated: true,
            }),
          });
          await downstream.body?.cancel();
        } catch (e) {
          log("statement-forward-failed", { kind: e instanceof Error ? e.name : "unknown" });
        }
        // Acknowledge only durable acceptance. A transient downstream failure
        // (network, 5xx) answers 502 so the poller leaves the message unseen
        // and retries it; statement-email de-duplicates by Message-ID, so a
        // retry after a lost acknowledgement is harmless. A 4xx is a terminal
        // input problem: acknowledge it so it is not retried forever.
        const status = downstream?.status ?? 0;
        log("statement", { reply: isStatementReply, downstream: status });
        if (status === 0 || status >= 500) {
          return new Response(JSON.stringify({ ok: false, retry: true }), {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ ok: true, statement: true, quarantined: status >= 400 }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      log("statement-refused", { admin: !!roleRow?.is_admin, authenticated });
    }

    // 4. Deduplicate by Message-ID — only against rows the user hasn't yet
    //    handled. If they discarded or accepted an earlier copy, a fresh
    //    forward should produce a new pending row rather than vanish.
    if (normalizedMessageId) {
      const { data: existing } = await supabase
        .from("email_inbox")
        .select("id")
        .eq("user_id", userId)
        .eq("message_id", normalizedMessageId)
        .eq("status", "pending")
        .maybeSingle();
      if (existing) {
        log("duplicate-delivery");
        return new Response(JSON.stringify({ ok: true, duplicate: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // 5. Detect kind
    const filenames = attachments.map((a) => a.filename);
    const kind = detectKind(subject, filenames);

    // 6. Upload attachments → storage
    const storedPaths: string[] = [];
    for (const att of attachments) {
      const ext = att.filename.split(".").pop() ?? "bin";
      const path = `email-inbox/${userId}/${crypto.randomUUID()}.${ext}`;
      const bytes = Uint8Array.from(atob(att.data), (c) => c.charCodeAt(0));
      const { error: uploadErr } = await supabase.storage
        .from("receipts")
        .upload(path, bytes, { contentType: att.content_type, upsert: false });
      if (uploadErr) {
        log("upload-failed");
      } else {
        storedPaths.push(path);
      }
    }

    // 7. OCR the first OpenAI-vision-compatible IMAGE attachment.
    //
    //    PDFs are deliberately NOT eligible. This used to read
    //      isOcrSupportedImage(...) || a.content_type === "application/pdf"
    //    which contradicted isOcrSupportedImage's own doc comment two
    //    definitions above: the vision endpoint takes JPEG/PNG/WEBP/GIF and
    //    rejects a `data:application/pdf;base64,...` URL outright. So every
    //    PDF-borne receipt burned a round-trip, 400'd, and landed with
    //    prefilled={} — a blank form for the user. Since retailer receipts are
    //    overwhelmingly PDFs, that was most forwarded mail.
    //
    //    The VPS poller now rasterizes page 1 of any PDF to a PNG and inserts
    //    it AHEAD of the PDF, so this scan finds the image and OCR works. If
    //    rasterizing was unavailable, skipping the PDF lets the inline
    //    body-text extractor below have a go instead — strictly better than a
    //    guaranteed failure.
    //
    //    HEIC from iPhone forwards is excluded for the same reason.
    // The poller doesn't send a `today`, and this function has no browser to
    // ask, so UTC is the best available anchor. A few hours' skew is harmless
    // here — it only ever decides between adjacent years for a two-digit date.
    const todayIso = new Date().toISOString().slice(0, 10);

    const apiKey = Deno.env.get("OPENAI_API_KEY") ?? "";
    let prefilled: Record<string, unknown> = {};
    const ocrTarget = attachments.find((a) => isOcrSupportedImage(a.content_type));
    if (ocrTarget && apiKey) {
      prefilled =
        kind === "invoice"
          ? await runInvoiceOCR(apiKey, ocrTarget.data, ocrTarget.content_type, todayIso)
          : await runReceiptOCR(apiKey, ocrTarget.data, ocrTarget.content_type, todayIso);
      log("ocr", { source: "attachment", useful: hasUsefulFields(prefilled) });
    } else if (ocrTarget && !apiKey) {
      log("ocr-skipped", { reason: "no-openai-key" });
    }

    // 7b. Inline body fallback — only when attachment OCR didn't yield
    //     anything we can prefill with.
    const inlineText = body_text ?? (body_html ? stripHtml(body_html) : "");
    if (!hasUsefulFields(prefilled) && inlineText.length > 20 && apiKey) {
      prefilled =
        kind === "invoice"
          ? await runInvoiceTextExtraction(apiKey, inlineText, todayIso)
          : await runReceiptTextExtraction(apiKey, inlineText, todayIso);
    }

    // 7d. Repair the OCR'd year.
    //
    // This used to be gated on `kind === "expense"`, which is how a real
    // receipt reached a user's form dated 2023. detectKind() calls anything
    // whose subject or filename contains "invoice"/"bill" an invoice — and
    // retailer receipts print "Invoice #12345" all the time — so a large share
    // of forwarded RECEIPTS took the invoice branch and got no repair at all.
    // Both kinds are repaired now.
    if (kind === "expense") {
      if (prefilled.transaction_date) {
        prefilled.transaction_date = repairImplausibleYear(
          prefilled.transaction_date,
          todayIso,
        );
        // Then the blanket 2023 rule, which catches the past-dated misreads
        // the clamp above cannot see. Second so the year it forces survives.
        prefilled.transaction_date = forceMisreadYear(
          prefilled.transaction_date,
          todayIso,
        );
      }
    } else {
      // Invoices skip repairImplausibleYear on purpose — invoice dates can
      // legitimately sit further out, and they're reviewed before being marked
      // paid. due_date passes allowFuture for the same reason.
      if (prefilled.invoice_date) {
        prefilled.invoice_date = forceMisreadYear(prefilled.invoice_date, todayIso);
      }
      if (prefilled.due_date) {
        prefilled.due_date = forceMisreadYear(prefilled.due_date, todayIso, true);
      }
    }

    // 7c. Synthetic attachment — when there are no real attachments but
    //     we *do* have an HTML body, save it so the inbox card has
    //     something for the user to click through to. Plain text emails
    //     without HTML are skipped (no useful preview to render).
    if (storedPaths.length === 0 && body_html && body_html.length > 0) {
      const path = `email-inbox/${userId}/${crypto.randomUUID()}.html`;
      const bytes = new TextEncoder().encode(body_html);
      const { error: uploadErr } = await supabase.storage
        .from("receipts")
        .upload(path, bytes, { contentType: "text/html", upsert: false });
      if (!uploadErr) storedPaths.push(path);
    }

    // 8. Insert pending inbox row
    const { data: inserted, error: insertErr } = await supabase
      .from("email_inbox")
      .insert({
        user_id: userId,
        from_email: senderAddress,
        subject: String(subject ?? ""),
        message_id: normalizedMessageId,
        attachment_paths: storedPaths,
        kind,
        prefilled,
        status: "pending",
      })
      .select("id")
      .single();
    if (insertErr) {
      log("insert-failed");
      throw insertErr;
    }
    log("inserted", { kind, attachments: storedPaths.length, has_row: !!inserted?.id });

    return new Response(JSON.stringify({ ok: true, matched: true, kind }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    log("error", { kind: err instanceof Error ? err.name : "unknown" });
    return new Response(JSON.stringify({ error: "internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
