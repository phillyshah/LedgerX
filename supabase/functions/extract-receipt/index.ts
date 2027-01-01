import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// ── Model selection ───────────────────────────────────────────────────────────
// gpt-4o-mini and gpt-4o, which every OCR path here used until v13.28, are
// DEPRECATED and shut down 2027-01-14. OpenAI's named replacement is
// gpt-6-luna. Verified on the deprecations page 2026-12-31.
//
// Read from env so the next swap is a secret change, not five hand-pasted
// edge functions. Set OPENAI_MODEL_PRIMARY / OPENAI_MODEL_FALLBACK to
// override; the defaults below are what ships.
//
// Why this pair -- MEASURED against the live API on 2027-01-01, not inferred.
// The v13.28 choice of gpt-6-luna as primary was WRONG and is now disqualified
// on two independent counts, both found by testing a real receipt:
//
//   1. It cannot read a year. Over 6 trials at detail:"low" it returned the
//      correct 2026 exactly ZERO times -- 2028 x3, 2023 x2, 2020 x1. The
//      amount was right every time; only the year broke. That is the worst
//      possible shape of failure here: valid JSON, so the fallback never
//      fires, and ocrYearFix only rewrites 2023 -- so 2028 and 2020 would
//      have landed in expense records untouched, one of them in the future.
//   2. It burns the token budget on reasoning. max_completion_tokens INCLUDES
//      reasoning tokens, and gpt-6-luna spent all 200 of the old cap on them,
//      returning finish_reason:"length" with an EMPTY string. You pay for the
//      reasoning and get nothing back.
//
// gpt-5.6-luna is primary: 10/10 correct with the real prompt, and at
// $0.20/$1.20 per 1M it is still ~an order of magnitude cheaper than the
// gpt-4o-mini it replaced once image tokens are counted.
// gpt-6-astra is the fallback: also 10/10, with more headroom (42 reasoning
// tokens vs 88), but at $10/$50 per 1M it is ~50x the price -- acceptable
// precisely because a fallback only runs when the primary hard-fails.
//
// Cost note worth keeping: gpt-4o-mini was never cheap for images. It billed
// them at 2833 base + 5667/tile, 33x gpt-4o's 85 + 170, which made the
// "cheap primary, pricey fallback" framing wrong on the statement path.
const MODEL_PRIMARY = Deno.env.get("OPENAI_MODEL_PRIMARY") ?? "gpt-5.6-luna";
const MODEL_FALLBACK = Deno.env.get("OPENAI_MODEL_FALLBACK") ?? "gpt-6-astra";
const MODELS = [MODEL_PRIMARY, MODEL_FALLBACK];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Lean receipt OCR — extract only what's truly necessary.
// Per product direction: receipts don't need itemized contents, tax/tip
// breakdown, payment method, or category guesses. Those add OpenAI tokens
// and force users to verify fields they don't care about. Vendor + total +
// date pin the receipt to a transaction; handwritten notes capture context
// the user added by hand. The form's vendor catalog (separate feature) now
// owns category auto-fill, so the model doesn't need to guess.
//
// Note: invoice OCR (extract-invoice) intentionally remains full-detail —
// invoices are higher-stakes and benefit from extracting service period,
// invoice number, due date, and a description.
function buildPrompt(today: string): string {
  const safeToday = /^\d{4}-\d{2}-\d{2}$/.test(today)
    ? today
    : new Date().toISOString().slice(0, 10);
  return `Today's date is ${safeToday}. Analyze this receipt image and extract the following fields as json:
- vendor_name: the store or business name
- total_amount: the total amount as a number (float with decimal precision, e.g. 42.50)
- transaction_date: the date in YYYY-MM-DD format. If the year on the receipt looks ambiguous or implausible relative to today (${safeToday}), use the most recent plausible year.
- handwritten_notes: any handwritten text detected on the receipt (null if none)

If a field cannot be determined, use null. Do not extract individual line items, tax, tip, or payment method.`;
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

async function callOpenAI(apiKey: string, model: string, imageDataUrl: string, today: string): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      // Lean prompt returns only 4 fields (vendor, total, date, handwritten).
      // 200 tokens is comfortably above the largest realistic response.
      max_completion_tokens: 800,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: imageDataUrl, detail: "low" },
            },
            {
              type: "text",
              text: buildPrompt(today),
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

function parseExtracted(content: string, todayIso: string) {
  const extracted = JSON.parse(content);

  // Coerce total_amount to a number; the lean prompt only emits this one
  // numeric field. Old callers may still receive nulls for missing fields.
  if (extracted.total_amount != null) {
    extracted.total_amount = parseFloat(String(extracted.total_amount));
  }

  // Defensive clamp: a receipt can never legitimately be dated in the
  // future, so an extracted date past ~1 day from now (timezone slack) gets
  // pulled back to the most recent plausible year. Past dates, however old,
  // are left exactly as OCR read them — receipts get submitted well after
  // the fact (backlogged reimbursements, this app's own credit-card
  // statement reconciliation feature) and there's no way to tell "really is
  // old" from "misread digit" from the date value alone. Users can always
  // edit the field on the form.
  if (typeof extracted.transaction_date === "string") {
    extracted.transaction_date = repairImplausibleYear(
      extracted.transaction_date,
      todayIso,
    );
    // Applied after the clamp above, deliberately: the clamp only ever moves
    // future dates, and running this second means the year we force is the
    // year that survives rather than being re-adjusted.
    extracted.transaction_date = forceMisreadYear(
      extracted.transaction_date,
      todayIso,
    );
  }

  return extracted;
}

// ── The 2023 → 2026 override ─────────────────────────────────────────────────
// gpt-4o-mini misreads the year digit "6" as "3" often enough that 2026
// receipts keep landing in the ledger dated 2023, and repairImplausibleYear
// above cannot catch it — a past date is indistinguishable from a genuinely
// old receipt. Owner's explicit call (2026-08-10): treat every OCR'd 2023 as
// a misread 2026 and accept that real 2023 receipts get moved.
//
// HARDCODED AND TIME-LIMITED. Both years are literals. In 2027 this rewrites
// genuine 2023 dates and does nothing for misread 2027s — revisit it then.
// Mirrors src/lib/ocrYearFix.ts and the copies in extract-invoice,
// extract-statement, inbound-email and whatsapp-inbound. Keep them in sync.
//
// Exception: if the rewrite would land in the future, the original is kept.
// A receipt dated next month is never right, and inventing one is worse than
// leaving OCR's answer alone.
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

function repairImplausibleYear(date: string, todayIso: string): string {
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

const MAX_IMAGE_B64 = 8_000_000;   // ~6 MB decoded; frontend compresses well below this
const MAX_REQUEST_BYTES = 9_000_000;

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
  const caller = await authorizeOcrCaller(req, "receipt", 200);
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

    const { image, today } = await req.json();
    if (typeof image !== "string" || !image || image.length > MAX_IMAGE_B64) {
      return new Response(
        JSON.stringify({ error: "image (base64, at most ~6 MB) is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    // Fallback to server date if client didn't send today (backwards compat)
    const todayStr: string = today ?? new Date().toISOString().slice(0, 10);

    // Build data URL for OpenAI vision
    let mimeType: string;
    if (image.startsWith("iVBOR")) mimeType = "image/png";
    else if (image.startsWith("R0lGO")) mimeType = "image/gif";
    else if (image.startsWith("UklGR")) mimeType = "image/webp";
    else mimeType = "image/jpeg";
    const imageDataUrl = `data:${mimeType};base64,${image}`;

    // Primary first, fall back on hard failure only
    const models = MODELS;
    const errors: Record<string, string> = {};

    for (const model of models) {
      try {
        const content = await callOpenAI(openaiApiKey, model, imageDataUrl, todayStr);
        const extracted = parseExtracted(content, todayStr);
        return new Response(JSON.stringify(extracted), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        errors[model] = err.message;
      }
    }

    console.error(`[${"extract-receipt"}] all models failed: ${Object.entries(errors).map(([m, e]) => `${m}=${String(e).slice(0, 200)}`).join(" | ")}`);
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
