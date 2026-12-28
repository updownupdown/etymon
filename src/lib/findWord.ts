import type { IndexEntry } from '../types/lexicon';
import { everydayForm } from './everydayForms';
import { foldDiacritics, loadForms, loadLexiconCore, type FormKind, type LexiconCore } from './lexiconStore';

/** How a typed word or a link reached a page that has another headword. */
export interface FoundWord {
  entry: IndexEntry;
  /** The word as asked for, when it isn't the headword itself. */
  from?: string;
  kind?: FormKind | 'ending';
}

export const FORM_KIND_TEXT: Record<FormKind | 'ending', string> = {
  past: 'a past form of',
  plural: 'the plural of',
  comparison: 'a form of',
  form: 'a form of',
  spelling: 'another spelling of',
  misspelling: 'a common misspelling of',
  contraction: 'a contraction built on',
  ending: 'a form of',
};

/**
 * Words a regular ending could belong to, best guess first.
 * The same rules as `regular_base` in scripts/etl/build_lexicon.py: forms.json leaves out what these
 * rules already find, so change both together.
 */
export function regularBases(form: string): string[] {
  const out: string[] = [];
  const add = (stem: string, ...ends: string[]) => {
    for (const e of ends) out.push(stem + e);
    if (stem.length > 3 && stem[stem.length - 1] === stem[stem.length - 2] && ends.includes('')) {
      out.push(stem.slice(0, -1));
    }
  };
  if (form.endsWith("'s")) add(form.slice(0, -2), '');
  for (const suffix of ['ies', 'ied', 'ier', 'iest', 'ily']) {
    if (form.endsWith(suffix) && form.length > suffix.length + 1) out.push(`${form.slice(0, -suffix.length)}y`);
  }
  for (const suffix of ['ed', 'ing', 'er', 'est']) {
    if (form.endsWith(suffix) && form.length > suffix.length + 2) {
      const stem = form.slice(0, -suffix.length);
      if ('cgsuvz'.includes(stem[stem.length - 1])) add(stem, 'e', '');
      else add(stem, '', 'e');
    }
  }
  if (form.endsWith('es') && form.length > 4) {
    if (/(?:[sxz]|ch|sh|o)es$/.test(form)) add(form.slice(0, -2), '', 'e');
    else out.push(form.slice(0, -1));
  } else if (form.endsWith('s') && !form.endsWith('ss') && form.length > 3) {
    out.push(form.slice(0, -1));
  }
  return out;
}

/** British spellings that follow a pattern, for the few the data doesn't list. */
const SPELLING_SWAPS: Array<[RegExp, string]> = [
  [/our(?=$|s$|ed$|ing$|ful|able|ite|less)/, 'or'],
  [/tre(?=$|s$)/, 'ter'],
  [/is(?=e$|es$|ed$|ing$|er$|ers$|ation)/, 'iz'],
  [/ys(?=e$|es$|ed$|ing$)/, 'yz'],
  [/ogue(?=$|s$)/, 'og'],
  [/ence(?=$|s$)/, 'ense'],
  [/ae/, 'e'],
  [/oe/, 'e'],
  [/ll(?=ed$|ing$|er$|ers$)/, 'l'],
];

function clean(raw: string): string {
  return raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[_+]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s"“”'.,;:!?()]+|[\s"“”'.,;:!?()]+$/g, '');
}

function lookUp(core: LexiconCore, forms: FormsMap, q: string): FoundWord | null {
  const everyday = everydayForm(q);
  const meant = everyday && core.indexMap.get(everyday.of);
  if (meant) return { entry: meant, from: q, kind: everyday.kind };
  const exact = core.indexMap.get(q);
  if (exact) return { entry: exact };
  const listed = forms[q];
  if (listed) {
    const entry = core.indexMap.get(listed[0]);
    if (entry) return { entry, from: q, kind: listed[1] };
  }
  for (const b of regularBases(q)) {
    const entry = core.indexMap.get(b);
    if (entry) return { entry, from: q, kind: 'ending' };
  }
  return null;
}

type FormsMap = Record<string, [string, FormKind]>;

/** The page a word belongs to: itself, the word it is a form of, or the spelling the pages use. */
export function findWordIn(core: LexiconCore, forms: FormsMap, raw: string): FoundWord | null {
  const q = clean(raw);
  if (!q) return null;
  const direct = lookUp(core, forms, q);
  if (direct) return direct;
  const tries = new Set<string>();
  const folded = foldDiacritics(q);
  if (folded !== q) tries.add(folded);
  if (q.includes('-')) {
    tries.add(q.replace(/-/g, ''));
    tries.add(q.replace(/-/g, ' '));
  }
  if (q.includes(' ')) {
    tries.add(q.replace(/ /g, ''));
    tries.add(q.replace(/ /g, '-'));
  }
  for (const [rx, to] of SPELLING_SWAPS) {
    if (rx.test(q)) tries.add(q.replace(rx, to));
  }
  for (const t of tries) {
    const hit = lookUp(core, forms, t);
    if (hit) return { entry: hit.entry, from: q, kind: hit.kind ?? 'spelling' };
  }
  return null;
}

export async function findWord(raw: string): Promise<FoundWord | null> {
  const [core, forms] = await Promise.all([loadLexiconCore(), loadForms()]);
  return findWordIn(core, forms, raw);
}

/** Letters changed, missing, added or swapped between two words; gives up past `max`. */
function editDistance(a: string, b: string, max: number): number {
  const n = b.length;
  let before: number[] = [];
  let prev: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row: number[] = [i];
    let best = i;
    for (let j = 1; j <= n; j++) {
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1);
      row[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[n];
}

/** Letters that sound alike in English spelling, so "fonetic" is near "phonetic". */
function soundKey(s: string): string {
  return s
    .replace(/^(?:kn|gn|pn)/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^ps/, 's')
    .replace(/ph/g, 'f')
    .replace(/(?:sc|c)(?=[eiy])/g, 's')
    .replace(/ck|ch(?=[lr])|q|c/g, 'k')
    .replace(/gh(?=t|$)/g, '')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/[aeiouy]+/g, 'a')
    .replace(/(.)\1+/g, '$1');
}

/** Words spelled most like the one typed, for "Did you mean". */
export function suggestWords(core: LexiconCore, raw: string, limit = 6): IndexEntry[] {
  const q = foldDiacritics(clean(raw));
  if (q.length < 3 || q.length > 28 || !/^[a-z' -]+$/.test(q)) return [];
  const max = q.length <= 4 ? 1 : q.length <= 7 ? 2 : 3;
  const sound = soundKey(q);
  const scored: Array<{ e: IndexEntry; score: number }> = [];
  for (const e of core.index) {
    const w = e.id;
    if (Math.abs(w.length - q.length) > max) continue;
    const d = editDistance(q, w, max);
    if (d > max) continue;
    const alike = soundKey(w) === sound;
    if (d > 2 && !alike) continue;
    const score = d * 10 - (alike ? 9 : 0) + (w[0] === q[0] ? 0 : 6) + e.tier;
    scored.push({ e, score });
  }
  scored.sort((x, y) => x.score - y.score || x.e.id.length - y.e.id.length || x.e.id.localeCompare(y.e.id));
  const cut = scored.length ? scored[0].score + 12 : 0;
  return scored.filter((s) => s.score <= cut).slice(0, limit).map((s) => s.e);
}
