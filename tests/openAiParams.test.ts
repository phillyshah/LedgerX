import { test, eq } from './harness';

/** The harness exposes only `eq`; this keeps the failure messages readable. */
function ok(cond: boolean, msg: string): void {
  if (!cond) throw new Error(msg);
}
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { translateModelErrors } from '../src/lib/modelErrors';

const FN_DIR = 'supabase/functions';
const fns = readdirSync(FN_DIR).filter((d) => {
  try { return readFileSync(join(FN_DIR, d, 'index.ts'), 'utf8').includes('api.openai.com'); }
  catch { return false; }
});
const src = (f: string) => readFileSync(join(FN_DIR, f, 'index.ts'), 'utf8');
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// The bug this file exists for: a statement upload failed on BOTH models
// because every call site sent `max_tokens`, which current OpenAI model
// generations reject outright in favour of `max_completion_tokens`. The same
// call shape is used for receipts, invoices, forwarded email and WhatsApp, so
// all of them were broken in exactly the same way at exactly the same moment.
test('no OpenAI call site sends the rejected max_tokens parameter', () => {
  ok(fns.length >= 5, `expected >=5 OpenAI functions, found ${fns.length}`);
  for (const f of fns) {
    const code = strip(src(f));
    ok(!/\bmax_tokens\s*:/.test(code), `${f} still sends max_tokens`);
    ok(/\bmax_completion_tokens\s*:/.test(code), `${f} sends no token cap`);
  }
});

// Non-default temperature is rejected by the same generations. whatsapp-inbound
// sent temperature:0 and so would have failed even with the token cap fixed.
test('no OpenAI call site pins a non-default temperature', () => {
  for (const f of fns) {
    ok(!/\btemperature\s*:/.test(strip(src(f))), `${f} still pins temperature`);
  }
});

// The reason this took a debugging round: the functions logged the real error
// but sent the literal string "failed" to the browser for every cause, so a
// rejected parameter was indistinguishable from a bad key or an empty reply.
test('the OCR functions return a specific failure code, not a blanket "failed"', () => {
  for (const f of ['extract-receipt', 'extract-invoice', 'extract-statement']) {
    const code = src(f);
    ok(code.includes('function classifyModelError'), `${f} has no classifier`);
    ok(!/\[m, "failed"\]/.test(code), `${f} still blanket-reports "failed"`);
    ok(/\[\$\{response\.status\}\]/.test(code), `${f} drops the HTTP status`);
  }
});

// The verbatim API text must never reach the browser: a 401 body quotes the
// API key. The classifier is the only thing allowed to cross that boundary.
test('raw OpenAI error text is never sent to the client', () => {
  for (const f of ['extract-receipt', 'extract-invoice', 'extract-statement']) {
    const code = src(f);
    // Isolate the client-facing failure payload, not the server log line
    // above it -- the log is *supposed* to carry the verbatim text.
    const i = code.indexOf('"All models failed"');
    ok(i > 0, `${f} has no failure response`);
    const payload = code.slice(i, i + 400);
    ok(payload.includes('classifyModelError'),
      `${f} does not classify before responding`);
    ok(!/String\(e\)\.slice|errors\)\s*\)\s*,?\s*\}\)/.test(
      payload.replace(/classifyModelError\(String\(e\)\)/g, ''),
    ), `${f} may pass raw error text to the client`);
  }
});

// Codes are user-visible, so they are translated rather than shown raw.
test('failure codes translate, and unknown text passes through untouched', () => {
  const t = (k: string) => `T[${k}]`;
  eq(
    translateModelErrors('gpt-6-luna: unsupported_param | gpt-5.6-luna: auth', t),
    'gpt-6-luna: T[ocr.modelErr.unsupported_param] | gpt-5.6-luna: T[ocr.modelErr.auth]');
  // a plain network failure is not a code and must survive verbatim
  eq(translateModelErrors('Statement scan failed (502)', t), 'Statement scan failed (502)');
  // the word only swaps after "<model>: ", never mid-prose
  eq(translateModelErrors('request failed badly', t), 'request failed badly');
});

test('every failure code has a string in BOTH dictionaries', () => {
  const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8'));
  const pt = JSON.parse(readFileSync('src/i18n/pt-BR.json', 'utf8'));
  const codes = ['unsupported_param', 'unknown_model', 'auth', 'quota',
                 'rate_limited', 'timeout', 'empty', 'failed'];
  for (const c of codes) {
    const k = `ocr.modelErr.${c}`;
    ok(typeof en[k] === 'string' && en[k].length > 0, `en.json missing ${k}`);
    ok(typeof pt[k] === 'string' && pt[k].length > 0, `pt-BR.json missing ${k}`);
    ok(en[k] !== pt[k], `${k} is not actually translated`);
  }
});

// The starter kit is a template people copy into their own projects. It
// carried the identical bug (gpt-4o-mini + max_tokens), so shipping it unfixed
// would hand the same broken call shape to the next person -- on a model that
// shuts down 2027-01-14.
test('the starter-kit template carries the fixed call shape too', () => {
  const kit = readFileSync(
    'starter-kits/email-inbox/edge-function/index.ts', 'utf8');
  ok(!/\bmax_tokens\s*:/.test(strip(kit)), 'starter kit still sends max_tokens');
  ok(/\bmax_completion_tokens\s*:/.test(kit), 'starter kit sends no token cap');
  ok(!/model:\s*"gpt-4o/.test(kit), 'starter kit still hard-codes a gpt-4o model');
  ok(/Deno\.env\.get\("OPENAI_MODEL_PRIMARY"\)/.test(kit),
    'starter kit model is not overridable');
});

// max_completion_tokens INCLUDES reasoning tokens on reasoning-capable models.
// Measured 2027-01-01: gpt-5.6-luna spent 88 of 142 output tokens on reasoning
// for a plain receipt, and gpt-6-luna blew the old 200 cap entirely, returning
// finish_reason:"length" and an EMPTY string -- billed for the reasoning, with
// nothing to show. Caps sized for non-reasoning models are no longer safe.
test('token caps leave room for reasoning tokens', () => {
  const MIN = 800;
  for (const f of fns) {
    const caps = [...src(f).matchAll(/max_completion_tokens:\s*(\d+)/g)]
      .map((m) => Number(m[1]));
    ok(caps.length > 0, `${f} sets no token cap`);
    for (const c of caps) {
      ok(c >= MIN,
        `${f} caps output at ${c}; under ${MIN} a reasoning model can spend the `
        + `whole budget thinking and return an empty string`);
    }
  }
});
