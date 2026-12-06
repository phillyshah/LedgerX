/**
 * Guards for the login-bootstrap split (security/perf review F1).
 */
import { readFileSync } from 'node:fs';
import { test, eq } from './harness';

test('releaseNotesMeta LATEST_RELEASE_ID matches the newest release note', () => {
  const meta = readFileSync('src/i18n/releaseNotesMeta.ts', 'utf8');
  const notes = readFileSync('src/i18n/releaseNotes.ts', 'utf8');
  const latest = meta.match(/LATEST_RELEASE_ID = '([^']+)'/)?.[1];
  const first = notes.slice(notes.indexOf('RELEASE_NOTES')).match(/id: '([^']+)'/)?.[1];
  eq(latest, first);
});

test('only English is bundled statically; other locales load on demand', () => {
  const idx = readFileSync('src/i18n/index.ts', 'utf8');
  eq(/^import \w+ from '\.\/pt-BR\.json'/m.test(idx), false);
  eq(idx.includes("import('./pt-BR.json')"), true);
});

test('login screen lazy-loads Help and What\'s New (README + release archive)', () => {
  const auth = readFileSync('src/components/AuthForm.tsx', 'utf8');
  eq(/^import .*'\.\/(HelpModal|LoginWhatsNewModal)'/m.test(auth), false);
  for (const f of ['BellButton', 'AppFooter']) {
    const s = readFileSync(`src/components/${f}.tsx`, 'utf8');
    eq(s.includes("'../i18n/releaseNotes'"), false);
  }
});

test('every pt-BR key exists in English and vice versa', () => {
  const en = Object.keys(JSON.parse(readFileSync('src/i18n/en.json', 'utf8')));
  const pt = new Set(Object.keys(JSON.parse(readFileSync('src/i18n/pt-BR.json', 'utf8'))));
  eq(en.filter((k) => !pt.has(k)).join(', '), '');
  eq([...pt].filter((k) => !en.includes(k)).join(', '), '');
});
