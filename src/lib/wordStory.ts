import type { LineageStep, OriginBucket, RootBranch, RootEntry, WordDossier, WordPart } from '../types/lexicon';
import type { CognatesData, CognateTuple, LexiconCore } from './lexiconStore';
import { classifyOriginVisual, type OriginVisualKind } from '../components/OriginBadge';
import { sanitizeHistoricalForm } from '../components/LinguisticPrimitives';
import insightsJson from '../data/insights.json';

export type WordTab = 'Word' | 'Origin' | 'Letters' | 'Meanings' | 'Family' | 'Abroad';

/** Facts written by hand and checked against two sources each. See scripts/check_insights.py. */
export interface LetterStory {
  /** [when, letters]. Letters are split by spaces; "_" marks a sound that is gone. */
  rows: Array<[string, string]>;
  /** Column number to [the letter, what happened to it]. */
  notes: Record<string, [string, string]>;
  hint: string;
}
export interface MeaningStory {
  of: string;
  /** [first year in writing, meaning, 1 when it is still in use] */
  items: Array<[number, string, 1?]>;
  note?: string;
  hint: string;
}
export interface AbroadGroup {
  kind: OriginVisualKind;
  title: string;
  text: string;
  /** [word, language, kind when it differs from the group's] */
  words: Array<[string, string, OriginVisualKind?]>;
}
export interface WordInsight {
  why?: string;
  letters?: LetterStory;
  meanings?: MeaningStory;
  abroad?: { hint: string; groups: AbroadGroup[] };
  sources: string[];
}

const INSIGHTS = insightsJson as unknown as Record<string, WordInsight>;

export function insightFor(id: string): WordInsight | null {
  return Object.prototype.hasOwnProperty.call(INSIGHTS, id) ? INSIGHTS[id] : null;
}

/** Newsreader draws ī with its bar out of place, so it is built from a dotless i and a bar. For display only. */
export function showForm(form: string): string {
  return sanitizeHistoricalForm(form).replace(/ī/g, '\u0131\u0304');
}

const BUCKET_KIND: Record<OriginBucket, OriginVisualKind> = {
  Latin: 'latin',
  Greek: 'greek',
  French: 'french',
  Germanic: 'germanic',
  Norse: 'germanic',
  Sanskrit: 'global',
  Arabic: 'global',
  Other: 'global',
} as Record<OriginBucket, OriginVisualKind>;

export function kindOfWord(core: LexiconCore, id: string): OriginVisualKind {
  const e = core.indexMap.get(id.toLowerCase());
  return e ? BUCKET_KIND[e.origin] ?? 'global' : 'global';
}

export const kindOfStep = (s: { lang: string; langName: string }): OriginVisualKind =>
  s.lang === 'en' ? 'english' : classifyOriginVisual(s.lang, s.langName);

/** Living languages by the family their words mostly belong to, for the colour of a tile. */
const LANGUAGE_KIND: Record<string, OriginVisualKind> = {};
for (const n of ['German', 'Dutch', 'Danish', 'Swedish', 'Norwegian', 'Icelandic', 'Faroese', 'Frisian', 'West Frisian', 'North Frisian', 'Saterland Frisian', 'Scots', 'Yiddish', 'Afrikaans', 'Luxembourgish', 'Low German', 'English'])
  LANGUAGE_KIND[n] = 'germanic';
for (const n of ['French', 'Spanish', 'Italian', 'Portuguese', 'Romanian', 'Catalan', 'Galician', 'Occitan', 'Sardinian', 'Latin']) LANGUAGE_KIND[n] = 'latin';
LANGUAGE_KIND.Greek = 'greek';
export const kindOfLanguage = (name: string): OriginVisualKind => LANGUAGE_KIND[name] ?? 'global';

const first = (s: string) => s.split(/[;]/)[0].trim();
const quoted = (s: string) => `“${first(s)}”`;
/** A meaning in full when it is short enough for a sentence, otherwise its first part. */
const meant = (s: string) => (s.length <= 44 ? `“${s}”` : quoted(s));

function listed(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Steps the note is sure of, youngest first: going back from today, stop at the first doubtful one. */
function sureSteps(lineage: LineageStep[]): LineageStep[] {
  const out: LineageStep[] = [];
  for (let i = lineage.length - 1; i >= 0; i--) {
    if (lineage[i].uncertain) break;
    out.push(lineage[i]);
  }
  return out;
}

const partsAreToday = (d: WordDossier) => d.parts && !d.parts.of && d.parts.kind !== 'surface' && d.parts.items.length > 1;

/** A run of text; `em` runs are words from other languages. */
export type Rich = Array<string | { em: string }>;

/**
 * One plain sentence on where the word came from. It is put together only from what the word's own
 * note states, or taken from a checked entry. Null when the note gives nothing firm to say.
 */
export function whySentence(d: WordDossier, bases: WordDossier[]): Rich | null {
  const own = insightFor(d.id)?.why;
  if (own) return parseRich(own);
  if (isPlainCompound(d)) return null; // its parts stand on a card of their own, right below

  if (d.literal && !d.doubt) {
    const [lit, of] = d.literal;
    const at = of.lastIndexOf(' ');
    const sure = sureSteps(d.lineage);
    if (at > 0 && sure.some((s) => of === `${s.langName} ${s.form}`)) {
      return [`It comes from ${of.slice(0, at)} `, { em: showForm(of.slice(at + 1)) }, `, literally ${quoted(lit)}.`];
    }
  }
  if (partsAreToday(d) && !d.parts!.uncertain) {
    const forms = d.parts!.items.map((p) => `“${showForm(p.form)}”`);
    if (d.parts!.kind === 'blend') return [`It’s a blend of ${listed(forms)}.`];
    if (d.parts!.items.every((p) => !p.lang)) return [`It’s built from ${listed(forms)}.`];
  }
  const sure = sureSteps(d.lineage);
  if (sure.length) {
    if (sure.length === 1 && sure[0].lang === 'en') {
      const s = sure[0];
      if (s.relation && /^(clipping|shortening|contraction|alteration|variant|abbreviation|blend|diminutive|corruption|ellipsis) of$/i.test(s.relation)) {
        const how = s.relation.toLowerCase().replace(/ of$/, '');
        if (/^(clipping|shortening|contraction|abbreviation|ellipsis)$/.test(how)) return [`It’s short for “${showForm(s.form)}”.`];
        const rel = /^(corruption|alteration)$/.test(how) ? 'an altered form' : `a ${how}`;
        return [`It’s ${rel} of “${showForm(s.form)}”.`];
      }
      return [`It comes from “${showForm(s.form)}”.`];
    }
    const oldestMeant = [...sure].reverse().find((s) => s.meaning && !/\.\.\.|…|\[/.test(s.meaning) && first(s.meaning).toLowerCase() !== d.word.toLowerCase());
    const step = oldestMeant ?? sure[sure.length - 1];
    const form = { em: showForm(step.form) };
    const says = step.meaning && !/\.\.\.|…|\[/.test(step.meaning) ? step.meaning : null;
    if (step.langName === 'Middle English') {
      return says ? ['In Middle English, ', form, ` meant ${meant(says)}.`] : ['In Middle English it was ', form, '.'];
    }
    if (step.lang === 'ang') {
      return says ? ['In Old English, ', form, ` meant ${meant(says)}.`] : ['It was already in Old English, as ', form, '.'];
    }
    if (step.lang === 'en') return [`It comes from “${showForm(step.form)}”.`];
    return [`It goes back to ${step.langName} `, form, says ? `, ${meant(says)}.` : '.'];
  }
  if (bases.length) return [`It’s built on “${bases[0].word}”.`];
  if (d.end === 'unknown' && !d.lineage.length && !d.parts) return ['Nobody knows for certain where this word came from.'];
  if (d.parts?.kind === 'surface' && d.parts.items.every((p) => !p.lang)) {
    return [`Its parts today are ${listed(d.parts.items.map((p) => `“${showForm(p.form)}”`))}.`];
  }
  return null;
}

/** Checked entries mark foreign words with _underscores_. */
export function parseRich(text: string): Rich {
  return text.split(/_([^_]+)_/).map((t, i) => (i % 2 ? { em: showForm(t) } : t)).filter((t) => t !== '');
}

/** True for words such as "keyboard": two English parts and nothing more to tell, which fits on the first tab. */
export function isPlainCompound(d: WordDossier): boolean {
  return Boolean(
    partsAreToday(d) && !d.lineage.length && !d.base && !d.others?.length && !d.doubt && d.parts!.items.every((p) => !p.lang) && d.etymologyText.length < 90
  );
}

export function hasOrigin(d: WordDossier): boolean {
  return !isPlainCompound(d) && Boolean(d.lineage.length || d.parts || d.base || d.etymologyText || d.others?.length);
}

export function relatives(d: WordDossier, cognates: CognatesData | null): { items: CognateTuple[]; via: string | null } {
  if (!cognates) return { items: [], via: null };
  const own = cognates.byWord[d.id];
  if (own?.length) return { items: own, via: null };
  for (const rid of d.rootIds) if (cognates.byRoot[rid]?.length) return { items: cognates.byRoot[rid], via: rid };
  return { items: [], via: null };
}

// ------------------------------------------------------------------ family tree

export interface FamilyNode {
  key: string;
  text: string;
  /** Page to open, for an English word. */
  word?: string;
  root?: string;
  gloss?: string;
  lang?: string;
  kind: OriginVisualKind;
  me?: boolean;
  /** On the way from the root to the word this page is about. */
  path?: boolean;
  kids: FamilyNode[];
}

const kindByName = (langName: string): OriginVisualKind => classifyOriginVisual('', langName);

function branchForm(b: RootBranch): string {
  return b.form.startsWith(`${b.langName} `) ? b.form.slice(b.langName.length + 1) : b.form;
}

/** Every word a root is known to have given English, grouped by the older word each came through. */
function familyOf(core: LexiconCore, root: RootEntry, me: string): FamilyNode {
  // Two old words can be spelled alike, so a name can have more than one entry: take the one that holds these words.
  const byName = new Map<string, RootEntry[]>();
  for (const r of core.roots) {
    const name = `${r.langName} ${r.form}`;
    byName.set(name, [...(byName.get(name) ?? []), r]);
  }
  const leaf = (id: string): FamilyNode | null => {
    const e = core.indexMap.get(id);
    return e
      ? { key: `w:${id}`, text: e.word, word: id, gloss: id === me ? undefined : e.shortGloss, kind: BUCKET_KIND[e.origin] ?? 'global', me: id === me, path: id === me, kids: [] }
      : null;
  };
  const order = (a: FamilyNode, b: FamilyNode) => {
    if (Boolean(a.path) !== Boolean(b.path)) return a.path ? -1 : 1;
    const size = (n: FamilyNode): number => (n.kids.length ? n.kids.reduce((s, k) => s + size(k), 0) : 1);
    const tier = (n: FamilyNode): number => (n.word ? core.indexMap.get(n.word)?.tier ?? 3 : Math.min(3, ...n.kids.map(tier)));
    return tier(a) - tier(b) || size(b) - size(a) || a.text.localeCompare(b.text);
  };
  const build = (branches: RootBranch[], allowed: Set<string>, seen: Set<string>): FamilyNode[] => {
    const nodes: FamilyNode[] = [];
    const placed = new Set<string>();
    for (const b of branches) {
      const ids = b.wordIds.filter((w) => allowed.has(w));
      if (!ids.length) continue;
      ids.forEach((w) => placed.add(w));
      const name = `${b.langName} ${branchForm(b)}`;
      const deeper = byName.get(name)?.find((r) => ids.every((w) => r.wordIds.includes(w)));
      const inner = deeper && !seen.has(name) ? build(deeper.branches, new Set(ids), new Set([...seen, name])) : ids.map(leaf).filter((n): n is FamilyNode => Boolean(n));
      const kids = inner.sort(order);
      if (!kids.length) continue;
      nodes.push({
        key: `b:${name}`,
        text: showForm(branchForm(b)),
        root: deeper?.id,
        gloss: b.meaning ? `“${first(b.meaning)}”` : undefined,
        lang: b.langName,
        kind: kindByName(b.langName),
        path: kids.some((k) => k.path),
        kids,
      });
    }
    for (const id of allowed) {
      if (placed.has(id)) continue;
      const n = leaf(id);
      if (n) nodes.push(n);
    }
    return nodes.sort(order);
  };
  const top = `${root.langName} ${root.form}`;
  const kids = build(root.branches, new Set(root.wordIds), new Set([top]));
  return {
    key: `r:${root.id}`,
    text: showForm(root.form) || root.translit || root.form,
    root: root.id,
    gloss: root.meaning && !/\broot$/i.test(root.meaning) ? `“${first(root.meaning)}”` : undefined,
    lang: root.langName,
    kind: kindOfStep(root),
    path: true,
    kids,
  };
}

/** The families a word belongs to. One that sits wholly inside another is left out. */
export function families(core: LexiconCore, d: WordDossier): FamilyNode[] {
  const roots = d.rootIds
    .map((id) => core.rootMap.get(id))
    .filter((r): r is RootEntry => Boolean(r))
    .sort((a, b) => b.wordIds.length - a.wordIds.length);
  const kept: RootEntry[] = [];
  for (const r of roots) {
    const inside = kept.some((k) => {
      const all = new Set(k.wordIds);
      return r.wordIds.every((w) => all.has(w));
    });
    if (!inside && r.wordIds.some((w) => w !== d.id)) kept.push(r);
  }
  return kept.map((r) => familyOf(core, r, d.id));
}

/** The best-known few relatives, for the line that says why the tab is worth opening. */
export function familyHint(core: LexiconCore, d: WordDossier): string | null {
  const ids = Array.from(new Set(d.rootIds.flatMap((r) => core.rootMap.get(r)?.wordIds ?? []).concat(d.doublets ?? [])));
  const stem = d.id.slice(0, 4);
  const picks: string[] = [];
  const known = ids
    .map((id) => core.indexMap.get(id))
    .filter((e) => e && e.id !== d.id)
    .sort((a, b) => a!.tier - b!.tier || a!.word.length - b!.word.length);
  for (const e of known) {
    if (!e || e.id.startsWith(stem) || picks.some((p) => p.slice(0, 4).toLowerCase() === e.id.slice(0, 4))) continue;
    picks.push(e.word);
    if (picks.length === 3) break;
  }
  if (!picks.length && known.length) picks.push(known[0]!.word);
  if (!picks.length) return null;
  const words = picks.map((p) => `“${p}”`);
  words[0] = `“${picks[0][0].toUpperCase()}${picks[0].slice(1)}”`;
  return `${listed(words)} ${picks.length > 1 ? 'are relatives' : 'is a relative'}.`;
}

export function originHint(d: WordDossier, bases: WordDossier[]): string {
  const line = d.lineage.some((s) => s.lang !== 'en') ? d.lineage : bases.length ? bases[bases.length - 1].lineage : d.lineage;
  const names = sureSteps(line).map((s) => s.langName).filter((n, i, a) => n !== 'English' && a.indexOf(n) === i);
  if (names.length > 1) {
    const oldest = names[names.length - 1];
    const via = names.slice(0, -1).filter((n) => !/^Proto-|^Middle English$|^Late Middle English$/.test(n)).pop();
    return via ? `Through ${via}, back to ${oldest}.` : `Back to ${oldest}.`;
  }
  if (names.length === 1) return `Back to ${names[0]}.`;
  if (d.end === 'unknown') return 'Where the trail stops.';
  if (d.parts) return 'What it’s made of.';
  return 'What the dictionary’s note says.';
}

export function abroadHint(items: CognateTuple[]): string {
  const two = items.slice(0, 2).map((c) => `${c[1]} “${c[2]}”`);
  return `${two.join(', ')}${items.length > 2 ? ' and more' : ''}.`;
}

export type { WordPart };
