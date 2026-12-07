/**
 * Guards for the December 2026 security review fixes that live in edge
 * functions (Deno, hand-deployed, not importable from here). Like
 * edgeFunctionSync.test.ts, these read the function source directly.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { test, eq } from './harness';

const FN_DIR = 'supabase/functions';
const src = (name: string) => readFileSync(`${FN_DIR}/${name}/index.ts`, 'utf8');

/** Pulls a top-level `function name(...) {...}` out of source by brace matching. */
function extractFunction(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  if (start === -1) throw new Error(`${name} not found`);
  const open = source.indexOf('{', source.indexOf(')', start));
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`${name} unterminated`);
}

// ── S1: every function checks its caller ────────────────────────────────────
// A new function that forgets to authenticate fails here instead of shipping.
// Each entry names the check that function relies on.
const CALLER_CHECKS: Record<string, RegExp> = {
  'admin-change-password': /is_admin/,
  'admin-create-user': /is_admin/,
  'admin-delete-user': /is_admin/,
  'email-command': /INBOUND_EMAIL_SECRET/,
  'extract-invoice': /authorizeOcrCaller\(req/,
  'extract-receipt': /authorizeOcrCaller\(req/,
  'extract-statement': /authorizeOcrCaller\(req/,
  'inbound-email': /INBOUND_EMAIL_SECRET/,
  'lookup-npi': /auth\.getUser\(/,
  'send-household-activity': /auth\.getUser\(/,
  'send-inactivity-reminder': /CRON_SECRET/,
  'send-invoice-notification': /auth\.getUser\(/,
  'send-mention-notification': /auth\.getUser\(/,
  'send-reconcile-mention': /auth\.getUser\(/,
  'send-review-reminder': /CRON_SECRET/,
  'send-submission-notification': /auth\.getUser\(/,
  'statement-email': /INBOUND_EMAIL_SECRET/,
  'sender-email-verification': /auth\.getUser\(/,
  'update-user-email': /auth\.getUser\(/,
  'whatsapp-inbound': /X-Twilio-Signature/i,
  'whatsapp-send': /CRON_SECRET/,
};

test('every edge function is listed with the caller check it relies on', () => {
  const dirs = readdirSync(FN_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${FN_DIR}/${d.name}/index.ts`))
    .map((d) => d.name).sort();
  const unlisted = dirs.filter((d) => !(d in CALLER_CHECKS));
  if (unlisted.length) throw new Error(`no caller check registered for: ${unlisted.join(', ')}`);
  for (const d of dirs) {
    if (!CALLER_CHECKS[d].test(src(d))) throw new Error(`${d} lost its caller check (${CALLER_CHECKS[d]})`);
  }
});

test('the one-off account-deletion helper is gone', () => {
  eq(existsSync(`${FN_DIR}/delete-lori-users`), false);
});

test('send-household-activity takes the actor from the token, not the body', () => {
  const s = src('send-household-activity');
  eq(/payload\.actor_id/.test(s), false);
  eq(/const actorId: string = caller\.id/.test(s), true);
});

test('OCR auth block is identical in all three OCR functions', () => {
  const block = (n: string) => {
    const s = src(n);
    return s.slice(s.indexOf('// OCR_AUTH_BLOCK_START'), s.indexOf('// OCR_AUTH_BLOCK_END'));
  };
  const a = block('extract-receipt');
  if (a.length < 200) throw new Error('auth block missing');
  eq(block('extract-invoice'), a);
  eq(block('extract-statement'), a);
});

test('OCR functions refuse non-POST and oversized input before calling OpenAI', () => {
  for (const n of ['extract-receipt', 'extract-invoice', 'extract-statement']) {
    const s = src(n);
    const auth = s.indexOf('authorizeOcrCaller(req');
    const openai = s.indexOf('callOpenAI(openaiApiKey');
    if (!(auth > 0 && openai > auth)) throw new Error(`${n}: auth must precede the provider call`);
    if (!/req\.method !== "POST"/.test(s)) throw new Error(`${n}: no method check`);
    if (!/MAX_IMAGE_B64/.test(s)) throw new Error(`${n}: no input size cap`);
  }
});

// ── S3: logs carry no message content ───────────────────────────────────────
test('email functions log only through the structured helper', () => {
  for (const n of ['inbound-email', 'statement-email']) {
    const calls = src(n).match(/console\.(log|error|warn)\(/g) ?? [];
    eq(`${n}:${calls.length}`, `${n}:1`);
  }
});

// ── S3: sender authentication parsing ───────────────────────────────────────
function loadSenderAuth(env: Record<string, string>) {
  const body = extractFunction(src('inbound-email'), 'senderAuthenticated');
  const js = transformSync(`${body}\nmodule.exports = senderAuthenticated;`, { loader: 'ts', format: 'cjs' }).code;
  const module = { exports: {} as unknown };
  const Deno = { env: { get: (k: string) => env[k] } };
  new Function('module', 'Deno', js)(module, Deno);
  return module.exports as (h: unknown, s: string) => boolean;
}

const TRUSTED = { TRUSTED_AUTHSERV_ID: 'mx.receiver.example, backup.receiver.example' };

test('DMARC pass stamped by our receiver authenticates the sender', () => {
  const ok = loadSenderAuth(TRUSTED);
  eq(ok('mx.receiver.example; spf=pass smtp.mailfrom=gmail.com; dkim=pass header.d=gmail.com; dmarc=pass (p=NONE) header.from=gmail.com', 'boss@gmail.com'), true);
  eq(ok('backup.receiver.example;\r\n\tdmarc=pass header.from=gmail.com', 'boss@gmail.com'), true);
});

test('aligned DKIM pass authenticates without a DMARC verdict', () => {
  const ok = loadSenderAuth(TRUSTED);
  eq(ok('mx.receiver.example; dkim=pass header.d=mail.acme.com; spf=none', 'boss@acme.com'), true);
  eq(ok('mx.receiver.example; dkim=pass header.i=@acme.com', 'boss@acme.com'), true);
});

test('forged or weak results do not authenticate', () => {
  const ok = loadSenderAuth(TRUSTED);
  // Header written by the sender: their own authserv-id, not ours.
  eq(ok('attacker.example; dmarc=pass header.from=gmail.com', 'boss@gmail.com'), false);
  // DKIM pass for an unrelated domain.
  eq(ok('mx.receiver.example; dkim=pass header.d=evil.com; dmarc=fail header.from=gmail.com', 'boss@gmail.com'), false);
  // SPF alone is not enough (it validates the envelope, not From).
  eq(ok('mx.receiver.example; spf=pass smtp.mailfrom=gmail.com', 'boss@gmail.com'), false);
  // DMARC pass for a different From domain.
  eq(ok('mx.receiver.example; dmarc=pass header.from=evil.com', 'boss@gmail.com'), false);
  eq(ok('mx.receiver.example; dmarc=fail header.from=gmail.com', 'boss@gmail.com'), false);
  // A lookalike suffix is not alignment.
  eq(ok('mx.receiver.example; dkim=pass header.d=notgmail.com', 'boss@gmail.com'), false);
});

test('missing results or unconfigured trust fail closed', () => {
  eq(loadSenderAuth(TRUSTED)(null, 'boss@gmail.com'), false);
  eq(loadSenderAuth(TRUSTED)('', 'boss@gmail.com'), false);
  eq(loadSenderAuth({})('mx.receiver.example; dmarc=pass header.from=gmail.com', 'boss@gmail.com'), false);
});

test('a ".domain" entry trusts every inbound node under it, and nothing else', () => {
  const ok = loadSenderAuth({ TRUSTED_AUTHSERV_ID: '.hostinger.io' });
  const pass = '; dmarc=pass header.from=gmail.com';
  // Real authserv-ids seen on receipts@ (Dec 2026): a different node each time.
  for (const node of ['fr-int-smtpin31.hostinger.io', 'de-fra-smtpin3.hostinger.io', 'fr-int-smtpin17.hostinger.io']) {
    eq(ok(node + pass, 'boss@gmail.com'), true);
  }
  eq(ok('hostinger.io' + pass, 'boss@gmail.com'), false);          // bare domain isn't a node
  eq(ok('evilhostinger.io' + pass, 'boss@gmail.com'), false);      // lookalike, no dot boundary
  eq(ok('smtpin.hostinger.io.evil.com' + pass, 'boss@gmail.com'), false);
  eq(ok('attacker.example' + pass, 'boss@gmail.com'), false);
  // Exact entries keep working alongside suffix entries.
  const mixed = loadSenderAuth({ TRUSTED_AUTHSERV_ID: 'mx.receiver.example, .hostinger.io' });
  eq(mixed('mx.receiver.example' + pass, 'boss@gmail.com'), true);
  eq(mixed('other.receiver.example' + pass, 'boss@gmail.com'), false);
});

// ── S4: statement confirmation goes through the transactional RPC ───────────
test('statement-email no longer writes statement rows piecemeal', () => {
  const s = src('statement-email');
  eq(/from\("credit_card_statements"\)\s*\.insert/.test(s), false);
  eq(/from\("statement_line_items"\)/.test(s), false);
  eq(/rpc\("promote_statement_email_draft"/.test(s), true);
});

test('inbound-email only acknowledges a statement after durable acceptance', () => {
  const s = src('inbound-email');
  if (!/status === 0 \|\| status >= 500/.test(s)) throw new Error('5xx from statement-email must not be acknowledged');
  if (!/status: 502/.test(s)) throw new Error('retryable failures must answer 502');
});
