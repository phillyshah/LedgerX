/**
 * Build-output guard for the login bootstrap (security/perf review F1).
 *
 * Follows the STATIC import graph from dist/index.html's entry script (plus
 * every <link rel="modulepreload">) — i.e. exactly the JavaScript a browser
 * must download before the login screen can render — and reports its gzip
 * size. Fails when:
 *   • any export-only or chart chunk (jsPDF, html2canvas, PDF.js, Recharts) is
 *     reachable from the entry, or
 *   • the total exceeds the budget (default 160 kB gzip; the pre-review
 *     baseline was 494.48 kB, and v13.25 ships at ~119 kB, so 160 leaves headroom without letting a
 *     heavy library slip back onto the login path).
 *
 *   npm run build && node scripts/check-bundle.mjs [--budget=160]
 */
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const DIST = 'dist';
const budgetArg = process.argv.find((a) => a.startsWith('--budget='));
const BUDGET_KB = budgetArg ? Number(budgetArg.split('=')[1]) : 160;
const FORBIDDEN = [/vendor-pdf/, /vendor-pdfjs/, /vendor-recharts/, /jspdf/i, /html2canvas/i, /pdf\.worker/];

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/index.html not found — run `npm run build` first');
  process.exit(2);
}
const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const roots = [
  ...html.matchAll(/<script[^>]+type="module"[^>]+src="\/?([^"]+)"/g),
  ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="\/?([^"]+)"/g),
].map((m) => m[1]);

const seen = new Set();
const queue = [...roots];
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const code = readFileSync(join(DIST, file), 'utf8');
  // Static imports only: `import ... from "./x.js"` and bare `import "./x.js"`.
  // Dynamic import("./x.js") is lazy by definition and is deliberately skipped.
  for (const m of code.matchAll(/(?:^|[;\s}])import\s*(?:[\w${},*\s]+?\s*from\s*)?["']\.\/([^"']+\.js)["']/g)) {
    queue.push(file.replace(/[^/]+$/, '') + m[1]);
  }
}

let total = 0;
const rows = [...seen].map((f) => {
  const gz = gzipSync(readFileSync(join(DIST, f))).length;
  total += gz;
  return { f, gz };
}).sort((a, b) => b.gz - a.gz);

for (const { f, gz } of rows) console.log(`${(gz / 1000).toFixed(2).padStart(8)} kB  ${f}`);
const totalKb = total / 1000;
console.log(`${totalKb.toFixed(2).padStart(8)} kB  TOTAL gzip on the login bootstrap (${rows.length} files; budget ${BUDGET_KB} kB)`);

const bad = rows.filter(({ f }) => FORBIDDEN.some((re) => re.test(f)));
let failed = false;
if (bad.length) {
  console.error(`✗ export/chart code is on the login path: ${bad.map((b) => b.f).join(', ')}`);
  failed = true;
}
if (totalKb > BUDGET_KB) {
  console.error(`✗ login bootstrap ${totalKb.toFixed(2)} kB exceeds the ${BUDGET_KB} kB budget`);
  failed = true;
}
if (failed) process.exit(1);
console.log('✓ login bootstrap is within budget and free of PDF/chart code');
