/**
 * Translate the per-model failure codes that the OCR edge functions return.
 *
 * The functions (extract-receipt, extract-invoice, extract-statement) answer a
 * total failure with `errors: { "<model>": "<code>" }`, and the scanners flatten
 * that to "model: code | model: code". The codes are deliberately NOT English
 * prose: the verbatim OpenAI text stays server-side, because a 401 body quotes
 * the API key. Codes are safe to show and specific enough to act on -- but they
 * are user-visible, so they go through t() like every other string.
 *
 * Applied to the composed message rather than the code map so a caller only has
 * to wrap its existing catch, with no change to any scanner signature. Anything
 * unrecognised is passed through untouched, so a plain network error or an
 * HTTP-status message still reads normally.
 */
const KNOWN = [
  'unsupported_param', 'unknown_model', 'auth',
  'quota', 'rate_limited', 'timeout', 'empty', 'failed',
] as const;

export type ModelErrorCode = (typeof KNOWN)[number];

export function translateModelErrors(
  message: string,
  t: (key: string) => string,
): string {
  if (!message) return message;
  let out = message;
  for (const code of KNOWN) {
    // Only after "<model>: ", so the word never gets swapped out of prose.
    out = out.replace(
      new RegExp(`(:\\s*)${code}\\b`, 'g'),
      (_m, sep: string) => `${sep}${t(`ocr.modelErr.${code}`)}`,
    );
  }
  return out;
}
