import type { KinshipPuzzle } from '../types/lexicon';
import familiesJson from '../data/games/root-families.json';

/**
 * Root Kinship puzzles: three words from one root and two from others.
 *
 * Every word on screen, the two wrong ones included, comes from the families in root-families.json, which were read
 * one by one. So the game knows where a wrong word really comes from, instead of only not knowing a link.
 * scripts/check_games.py goes through every wrong word this can put beside every family.
 */

interface Family {
  root: string;
  kin: string;
  form: string;
  langName: string;
  meaning: string;
  words: string[];
}

const FAMILIES = familiesJson.families as Family[];
/** Words with a second root of their own, as "logotype" has in logo-, and the kin that second root belongs to. */
const MIXED = familiesJson.mixed as Record<string, string[]>;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Whether two words show the same `n` letters in a row, which would give the family away: "script", "subscript". */
function shareLetters(a: string, b: string, n: number): boolean {
  for (let i = 0; i + n <= a.length; i++) if (b.includes(a.slice(i, i + n))) return true;
  return false;
}

const plain = (s: string) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();

function pickKin(family: Family, seed: number): string[] | null {
  const pool = seededShuffle(family.words.filter((w) => w.length > 3 && w !== plain(family.form)), seed + 7);
  for (let a = 0; a < pool.length; a++) {
    const chosen = [pool[a]];
    for (const w of pool.slice(a + 1)) {
      if (chosen.some((c) => c.slice(0, 3) === w.slice(0, 3) || shareLetters(c, w, 4))) continue;
      // Three words that all show "run" are no puzzle either.
      if (chosen.length === 2 && [...w].some((_, i) => i + 3 <= w.length && chosen.every((c) => c.includes(w.slice(i, i + 3))))) continue;
      chosen.push(w);
      if (chosen.length === 3) return chosen;
    }
  }
  return null;
}

interface Decoy {
  word: string;
  family: Family;
}

const ALL_WORDS: Decoy[] = FAMILIES.flatMap((family) => family.words.filter((w) => w.length > 3).map((word) => ({ word, family })));

/** Two words from other roots that look as if they might belong: they open like one of the three. */
function pickDecoys(family: Family, kin: string[], seed: number): Decoy[] | null {
  const open = new Set(kin.map((w) => w.slice(0, 2)));
  const first = new Set(kin.map((w) => w[0]));
  const fits = ALL_WORDS.filter(
    ({ word, family: f }) => f.kin !== family.kin && !MIXED[word]?.includes(family.kin) && !kin.some((k) => shareLetters(k, word, 4))
  );
  const alike = ({ word }: Decoy) => (open.has(word.slice(0, 2)) ? 0 : first.has(word[0]) ? 1 : 2);
  const out: Decoy[] = [];
  for (const d of seededShuffle(fits, seed + 101).sort((a, b) => alike(a) - alike(b))) {
    if (kin.some((k) => k.slice(0, 3) === d.word.slice(0, 3))) continue;
    if (out.some((o) => o.family.kin === d.family.kin || o.word.slice(0, 3) === d.word.slice(0, 3) || shareLetters(o.word, d.word, 4))) continue;
    out.push(d);
    if (out.length === 2) return out;
  }
  return null;
}

const PLAYABLE = FAMILIES.filter((f) => pickKin(f, 1));

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The puzzle at a place in an endless row. Every family comes up once before any comes back. */
export function getKinshipPuzzle(step: number): KinshipPuzzle {
  const round = Math.floor(step / PLAYABLE.length);
  const family = seededShuffle(PLAYABLE, hashStr(`round ${round}`))[step % PLAYABLE.length];
  const seed = hashStr(`${family.root}:${round}`);
  const kin = pickKin(family, seed) ?? pickKin(family, 1)!;
  const decoys = pickDecoys(family, kin, seed) ?? [];
  return {
    id: `${family.root}:${round}`,
    rootForm: family.form,
    rootLang: family.langName,
    rootMeaning: family.meaning,
    kinWords: kin,
    decoys: decoys.map((d) => d.word),
    explanation:
      `${capital(kin[0])}, ${kin[1]} and ${kin[2]} all go back to ${family.langName} ${family.form} (“${family.meaning}”).` +
      decoys.map((d) => `\n${capital(d.word)} goes back to ${d.family.langName} ${d.family.form} (“${d.family.meaning}”).`).join(''),
  };
}

/** Somewhere to start, so a new visit doesn't open on the same puzzle. */
export const randomKinshipStep = (): number => Math.floor(Math.random() * PLAYABLE.length * 40);
