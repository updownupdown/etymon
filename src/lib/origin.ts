import type { LineageStep, WordDossier, WordOrigin, WordPart } from '../types/lexicon';

export type PartKind = 'prefix' | 'root' | 'suffix';

export function partKind(form: string): PartKind {
  const f = form.trim();
  if (f.endsWith('-') && !f.startsWith('-')) return 'prefix';
  if (f.startsWith('-')) return 'suffix';
  return 'root';
}

/** The parts today's word can be split into, when the note gives them. */
export function modernParts(o: WordOrigin): WordPart[] | null {
  if (o.today) return o.today;
  if (o.parts && !o.parts.of) return o.parts.items;
  return null;
}

/** The oldest stage the note is sure of: going back from today, stop at the first doubtful step. */
export function oldestSureStep(o: Pick<WordOrigin, 'lineage'>): LineageStep | null {
  let sure: LineageStep | null = null;
  for (let i = o.lineage.length - 1; i >= 0; i--) {
    if (o.lineage[i].uncertain) break;
    sure = o.lineage[i];
  }
  return sure;
}

/** Ways a part can be spelled inside a word: whole, without a final e, y as i, or with its last letter doubled. */
function spellings(form: string): string[] {
  const f = form.replace(/^-|-$/g, '').toLowerCase();
  const out = [f];
  if (f.length > 2 && f.endsWith('e')) out.push(f.slice(0, -1));
  if (f.length > 2 && f.endsWith('y')) out.push(`${f.slice(0, -1)}i`);
  if (f.length > 2 && /[bdgklmnprt]$/.test(f)) out.push(f + f[f.length - 1]);
  return out;
}

/** The word cut at its parts, or null when the parts don't spell it out. */
export function splitWord(dossier: WordDossier): Array<{ text: string; kind: PartKind }> | null {
  const items = modernParts(dossier);
  if (!items || items.length < 2 || items.some((p) => p.lang) || dossier.parts?.kind === 'blend') return null;
  if ((dossier.origins ?? 1) > 1) return null;
  const word = dossier.word.toLowerCase();
  const walk = (i: number, at: number): number[] | null => {
    if (i === items.length) return at === word.length ? [] : null;
    for (const s of spellings(items[i].form)) {
      if (s && word.startsWith(s, at)) {
        const rest = walk(i + 1, at + s.length);
        if (rest) return [s.length, ...rest];
      }
    }
    return null;
  };
  const cuts = walk(0, 0);
  if (!cuts) return null;
  let at = 0;
  return cuts.map((len, i) => {
    const text = dossier.word.slice(at, at + len);
    at += len;
    return { text, kind: partKind(items[i].form) };
  });
}

/** "past participle of" as said of the younger form, for the line between two stages. */
export function relationText(relation: string): string {
  return relation.replace(/\s+(?:of|from)$/i, '').trim();
}
