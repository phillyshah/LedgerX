import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Model selection — see extract-receipt for the full rationale. gpt-4o-mini
// and gpt-4o shut down 2027-01-14; these are env-overridable so the next
// swap is a secret change rather than five hand-pasted edge functions.
const MODEL_PRIMARY = Deno.env.get("OPENAI_MODEL_PRIMARY") ?? "gpt-6-luna";
const MODEL_FALLBACK = Deno.env.get("OPENAI_MODEL_FALLBACK") ?? "gpt-5.6-luna";
const MODELS = [MODEL_PRIMARY, MODEL_FALLBACK];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Credit card statement OCR — extracts every purchase line item across all
// pages of a statement in one request (not one document → one record, like
// extract-receipt/extract-invoice). All pages are sent together so the model
// can correlate line items that straddle a page break instead of risking
// duplicates/gaps at page boundaries.
//
// Statements are dense tabular numbers where misreads are costly, so this
// uses detail:"high" — deliberately more expensive per page than the "low"
// detail used for receipts/invoices.
const MAX_PAGES = 10;

function buildPrompt(periodStart?: string, periodEnd?: string): string {
  const periodHint = periodStart && periodEnd
    ? `\n\nThis statement's billing period is ${periodStart} to ${periodEnd} (confirmed by the uploader, not OCR — trust it). Every line item's date should fall within or very close to this period. If a year digit is unclear or ambiguous, use this period to resolve it rather than guessing.`
    : '';

  return `Analyze these credit card statement page images (in order) and extract every individual purchase/charge line item as json:
{ "line_items": [ { "date": "YYYY-MM-DD", "description": "merchant/description text", "amount": 12.34 }, ... ] }

Rules:
- Only include actual purchase/charge line items. Skip section headers, column headers, subtotals, previous balance, payments received, interest charges, fees summary lines, and running totals.
- amount is always a positive number regardless of how the statement prints it (parentheses, minus sign, or a credit/debit column) — this is what the cardholder was charged for that specific line.
- date must be YYYY-MM-DD. If the statement only prints MM/DD, infer the year from the statement period.
- If a line item spans a page break, do not duplicate it.
- If you cannot confidently read a field, use null for that field rather than guessing.${periodHint}`;
}

/**
 * Map an OpenAI failure onto a stable code the browser can act on.
 *
 * The verbatim API text stays in the server log and NEVER goes to the client:
 * a 401 body quotes the API key (masked, but still), so echoing it would leak
 * key material into a browser. Previously the client was sent the literal
 * string "failed" for every cause, which leaked nothing but also told nobody
 * anything -- a statement upload that died on a rejected parameter looked
 * exactly like one that died on a bad key. These codes are the middle ground:
 * safe to show, and specific enough to act on. The UI translates them.
 */
function classifyModelError(message: string): string {
  const m = (message || "").toLowerCase();
  if (m.includes("unsupported parameter") || m.includes("unsupported value") ||
      m.includes("max_tokens") || m.includes("temperature")) return "unsupported_param";
  if (m.includes("does not exist") || m.includes("model_not_found") ||
      m.includes("invalid model")) return "unknown_model";
  if (m.includes("incorrect api key") || m.includes("invalid_api_key") ||
      m.includes("[401]")) return "auth";
  if (m.includes("insufficient_quota") || m.includes("quota") ||
      m.includes("billing")) return "quota";
  if (m.includes("rate limit") || m.includes("[429]")) return "rate_limited";
  if (m.includes("timed out") || m.includes("timeout") ||
      m.includes("aborted")) return "timeout";
  if (m.includes("no response content")) return "empty";
  return "failed";
}

async function callOpenAI(
  apiKey: string,
  model: string,
  imageDataUrls: string[],
  periodStart?: string,
  periodEnd?: string
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      // Statements can carry dozens of line items across several pages.
      max_completion_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            ...imageDataUrls.map((url) => ({
              type: "image_url",
              image_url: { url, detail: "high" },
            })),
            {
              type: "text",
              text: buildPrompt(periodStart, periodEnd),
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error (${model}) [${response.status}]: ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error(`No response content from model ${model}`);
  return content;
}

interface RawLineItem {
  date?: string | null;
  description?: string | null;
  amount?: number | string | null;
}

function parseExtracted(
  content: string,
  todayIso: string,
  periodStart?: string,
  periodEnd?: string,
): { line_items: { date: string | null; description: string | null; amount: number | null }[] } {
  const parsed = JSON.parse(content);
  const rawItems: RawLineItem[] = Array.isArray(parsed.line_items) ? parsed.line_items : [];

  // The uploader's billing period is trusted, human-entered ground truth (it
  // is why the prompt above hands it to the model at all). If they told us
  // this statement really is from 2023, that beats a blanket digit rule —
  // otherwise every line of a genuinely old statement would be shunted to
  // 2026 and then dragged back by repairLineItemYears on the client, which is
  // a lot of motion to end up where we started.
  const periodTouches2023 =
    (periodStart ?? "").startsWith(`${OCR_MISREAD_YEAR}-`) ||
    (periodEnd ?? "").startsWith(`${OCR_MISREAD_YEAR}-`);

  return {
    line_items: rawItems.map((item) => ({
      date: typeof item.date === "string"
        ? (periodTouches2023 ? item.date : forceMisreadYear(item.date, todayIso) as string)
        : null,
      description: typeof item.description === "string" ? item.description : null,
      amount: item.amount != null ? Math.abs(parseFloat(String(item.amount))) : null,
    })),
  };
}

// ── The 2023 → 2026 override ─────────────────────────────────────────────────
// gpt-4o-mini misreads the year digit "6" as "3" often enough that 2026 dates
// keep landing in the ledger as 2023. Owner's explicit call (2026-08-10):
// treat every OCR'd 2023 as a misread 2026 and accept that genuinely old
// documents get moved.
//
// HARDCODED AND TIME-LIMITED. Both years are literals. In 2027 this rewrites
// genuine 2023 dates and does nothing for misread 2027s — revisit it then.
// Mirrors src/lib/ocrYearFix.ts and the copies in extract-receipt,
// extract-invoice, inbound-email and whatsapp-inbound. Keep them in sync.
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

function mimeFromBase64(sample: string): string {
  if (sample.startsWith("iVBOR")) return "image/png";
  if (sample.startsWith("R0lGO")) return "image/gif";
  if (sample.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

// ── Caller authorization (security review S1) ────────────────────────────────
// This function spends paid OpenAI credit, so it must not be reachable with
// just the public anon key that ships in the frontend bundle. Two callers are
// allowed:
//   • a signed-in LedgerX user, proven by their own access token, and
//   • internal server-to-server calls carrying the service-role key
//     (statement-email → extract-statement).
// Signed-in callers are also metered by consume_ocr_quota() so a single
// account cannot run up an unbounded bill. Keep this block identical across
// extract-receipt, extract-invoice and extract-statement — tests/ocrAuth.test.ts
// diffs them.
// OCR_AUTH_BLOCK_START
function ocrTimingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Flat shape (not a discriminated union) so it narrows without strictNullChecks.
type OcrCaller = { ok: boolean; userId: string | null; status: number; error: string };

async function authorizeOcrCaller(req: Request, kind: string, dailyLimit: number): Promise<OcrCaller> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return { ok: false, userId: null, status: 401, error: "unauthorized" };
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (serviceKey && ocrTimingSafeEqual(token, serviceKey)) return { ok: true, userId: null, status: 200, error: "" };

  const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return { ok: false, userId: null, status: 401, error: "unauthorized" };

  const { data: allowed, error: quotaErr } = await admin.rpc("consume_ocr_quota", {
    p_user_id: data.user.id, p_kind: kind, p_daily_limit: dailyLimit,
  });
  if (quotaErr) {
    // Fail closed: an unmetered call is exactly what this guard exists to stop.
    console.error(`[ocr-auth] quota check failed kind=${kind}`);
    return { ok: false, userId: null, status: 503, error: "quota check unavailable" };
  }
  if (allowed !== true) return { ok: false, userId: null, status: 429, error: "daily scan limit reached" };
  return { ok: true, userId: data.user.id, status: 200, error: "" };
}
// OCR_AUTH_BLOCK_END

const MAX_IMAGE_B64 = 8_000_000;   // per page
const MAX_REQUEST_BYTES = 50_000_000;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method not allowed" }), { status: 405, headers: jsonHeaders });
  }
  const declared = Number(req.headers.get("Content-Length") ?? "0");
  if (declared > MAX_REQUEST_BYTES) {
    return new Response(JSON.stringify({ error: "request too large" }), { status: 413, headers: jsonHeaders });
  }
  const caller = await authorizeOcrCaller(req, "statement", 30);
  if (!caller.ok) {
    return new Response(JSON.stringify({ error: caller.error }), { status: caller.status, headers: jsonHeaders });
  }

  try {
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiApiKey) {
      return new Response(
        JSON.stringify({ error: "OPENAI_API_KEY is not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // `today` is the caller's LOCAL date (see extract-receipt); older clients
    // don't send it, so fall back to the server's UTC date.
    const { images, periodStart, periodEnd, today } = await req.json();
    const todayIso = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today)
      ? today
      : new Date().toISOString().slice(0, 10);
    if (!Array.isArray(images) || images.length === 0) {
      return new Response(
        JSON.stringify({ error: "images (array of base64 strings) is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (images.length > MAX_PAGES) {
      return new Response(
        JSON.stringify({ error: `Too many pages (${images.length}); max is ${MAX_PAGES}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (images.some((img: unknown) => typeof img !== "string" || !img || (img as string).length > MAX_IMAGE_B64)) {
      return new Response(
        JSON.stringify({ error: "each page must be a base64 string of at most ~6 MB" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const imageDataUrls = images.map((img: string) => `data:${mimeFromBase64(img)};base64,${img}`);

    // Try gpt-4o-mini first, fall back to gpt-4o on failure
    const models = MODELS;
    const errors: Record<string, string> = {};

    for (const model of models) {
      try {
        const content = await callOpenAI(openaiApiKey, model, imageDataUrls, periodStart, periodEnd);
        const extracted = parseExtracted(content, todayIso, periodStart, periodEnd);
        return new Response(JSON.stringify(extracted), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        errors[model] = err.message;
      }
    }

    console.error(`[${"extract-statement"}] all models failed: ${Object.entries(errors).map(([m, e]) => `${m}=${String(e).slice(0, 200)}`).join(" | ")}`);
    return new Response(
      JSON.stringify({ error: "All models failed", errors: Object.fromEntries(Object.entries(errors).map(([m, e]) => [m, classifyModelError(String(e))])) }),
      { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
