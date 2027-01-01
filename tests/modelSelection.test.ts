/**
 * Guards the OpenAI model migration (v13.28).
 *
 * gpt-4o and gpt-4o-mini shut down 2027-01-14 (OpenAI deprecations page,
 * checked 2026-12-31; named replacement gpt-6-luna, which measured testing
 * on 2027-01-01 then disqualified -- see extract-receipt). Every OCR path in this
 * app used them, and the emailed-receipt path fails SILENTLY when a model
 * call errors — inbound-email swallows it and writes prefilled={}, so users
 * get blank forms and nothing in the logs says why. A deprecated model string
 * creeping back in is therefore not a lint nit; it is a silent outage with a
 * date on it.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { test, eq } from './harness';

const FN_DIR = 'supabase/functions';
const OCR_FUNCTIONS = [
  'extract-receipt', 'extract-invoice', 'extract-statement',
  'inbound-email', 'whatsapp-inbound',
];

/** Source with comments stripped — a model named in prose is fine. */
function code(fn: string): string {
  return readFileSync(`${FN_DIR}/${fn}/index.ts`, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

const SHUTDOWN = ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-5.1', 'gpt-5.4-nano'];

test('no edge function names a shut-down model in code', () => {
  const offenders: string[] = [];
  for (const fn of readdirSync(FN_DIR)) {
    let src: string;
    try { src = code(fn); } catch { continue; }
    for (const m of SHUTDOWN) {
      // Word-boundary on the right so gpt-4o does not match gpt-4o-mini twice,
      // and so a longer live name is never flagged by a shorter dead prefix.
      if (new RegExp(`["'\`]${m.replace(/\./g, '\\.')}["'\`]`).test(src)) {
        offenders.push(`${fn} -> ${m}`);
      }
    }
  }
  if (offenders.length) {
    throw new Error(
      `shut-down model(s) referenced in code: ${offenders.join(', ')}. ` +
      `gpt-4o/gpt-4o-mini stop serving 2027-01-14.`);
  }
});

test('every OCR function reads its model from env with a default', () => {
  for (const fn of OCR_FUNCTIONS) {
    const src = code(fn);
    if (!/Deno\.env\.get\("OPENAI_MODEL_PRIMARY"\)/.test(src)) {
      throw new Error(`${fn} does not read OPENAI_MODEL_PRIMARY — a model swap would need a code change`);
    }
    if (!/Deno\.env\.get\("OPENAI_MODEL_FALLBACK"\)/.test(src)) {
      throw new Error(`${fn} does not read OPENAI_MODEL_FALLBACK`);
    }
  }
});

test('all five functions default to the same model pair', () => {
  const pairs = new Set<string>();
  for (const fn of OCR_FUNCTIONS) {
    const src = code(fn);
    const p = /OPENAI_MODEL_PRIMARY"\)\s*\?\?\s*"([^"]+)"/.exec(src);
    const f = /OPENAI_MODEL_FALLBACK"\)\s*\?\?\s*"([^"]+)"/.exec(src);
    if (!p || !f) throw new Error(`${fn}: could not read its defaults`);
    pairs.add(`${p[1]}|${f[1]}`);
  }
  // Drift here means one function quietly runs a different model from the
  // rest, which shows up as inconsistent extraction quality, not an error.
  eq(pairs.size, 1);
  eq([...pairs][0], 'gpt-5.6-luna|gpt-6-astra');
});

test('no call site hardcodes a model instead of using the constants', () => {
  for (const fn of OCR_FUNCTIONS) {
    const src = code(fn);
    // `model:` in a request body must reference a constant, never a literal.
    for (const m of src.matchAll(/\bmodel:\s*("[^"]*")/g)) {
      throw new Error(`${fn} hardcodes model: ${m[1]} — use MODEL_PRIMARY`);
    }
  }
});
