import en from './en.json';

export type Language = 'en' | 'pt-BR';

type Dict = Record<string, string>;

// English ships in the entry bundle as the always-available fallback.
// Every other locale is a separate chunk fetched only when that language
// is chosen, so English users never download Portuguese strings (and vice
// versa after the first switch, the browser cache serves it).
const loaded: Partial<Record<Language, Dict>> = { en };
const loaders: Record<Exclude<Language, 'en'>, () => Promise<{ default: Dict }>> = {
  'pt-BR': () => import('./pt-BR.json'),
};
const pending = new Map<Language, Promise<void>>();
const listeners = new Set<() => void>();
let revision = 0;

/** Returns the dictionary for `lang` if it has loaded, else English. */
export function getDictionary(lang: Language): Dict {
  return loaded[lang] ?? en;
}

export function englishDictionary(): Dict {
  return en;
}

export function isDictionaryLoaded(lang: Language): boolean {
  return lang in loaded;
}

/** Fetches a locale chunk once; later calls share the same promise. */
export function loadDictionary(lang: Language): Promise<void> {
  if (loaded[lang]) return Promise.resolve();
  const existing = pending.get(lang);
  if (existing) return existing;
  const p = loaders[lang as Exclude<Language, 'en'>]()
    .then((m) => {
      loaded[lang] = m.default;
      revision++;
      listeners.forEach((fn) => fn());
    })
    .catch(() => {
      // Network hiccup: stay on English and allow a retry next time.
      pending.delete(lang);
    });
  pending.set(lang, p);
  return p;
}

export function subscribeDictionaries(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function dictionariesRevision(): number {
  return revision;
}

export const localeMap: Record<Language, string> = {
  'en': 'en-US',
  'pt-BR': 'pt-BR',
};

export const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en',    label: 'English' },
  { code: 'pt-BR', label: 'Português (Brasil)' },
];

export function isLanguage(v: unknown): v is Language {
  return v === 'en' || v === 'pt-BR';
}
