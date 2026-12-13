import type { IndexEntry, KinshipPuzzle, RootEntry } from '../types/lexicon';
import type { LexiconCore } from './lexiconStore';
import { isCleanGameWord } from './gameControls';
import { sanitizeHistoricalForm } from '../components/LinguisticPrimitives';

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

/**
 * Filter a root's descendants down to crisp, recognizable English words that don't
 * trivially share the same 4-letter opening stem (making Root Kinship genuinely fun!).
 */
function pickDiverseKin(root: RootEntry, core: LexiconCore, seed: number): IndexEntry[] | null {
  const valid: IndexEntry[] = [];
  for (const wid of root.wordIds) {
    const entry = core.indexMap.get(wid);
    if (!entry) continue;
    if (entry.word.length < 4 || entry.word.length > 14) continue;
    if (!/^[a-z]+$/.test(entry.word)) continue;
    if (!isCleanGameWord(entry.word, entry.shortGloss)) continue;
    valid.push(entry);
  }
  if (valid.length < 3) return null;

  // Prefer Tier 1 & 2 words first, shuffled deterministically by seed
  const t1 = seededShuffle(valid.filter((e) => e.tier === 1), seed + 7);
  const t2 = seededShuffle(valid.filter((e) => e.tier === 2), seed + 13);
  const t3 = seededShuffle(valid.filter((e) => e.tier > 2), seed + 29);
  const ordered = [...t1, ...t2, ...t3];

  const chosen: IndexEntry[] = [];
  const usedStems = new Set<string>();
  const usedEndings = new Set<string>();

  for (const cand of ordered) {
    const stem4 = cand.word.slice(0, 4);
    const end4 = cand.word.length >= 6 ? cand.word.slice(-4) : '';
    if (usedStems.has(stem4)) continue;
    if (end4 && usedEndings.has(end4)) continue;
    chosen.push(cand);
    usedStems.add(stem4);
    if (end4) usedEndings.add(end4);
    if (chosen.length === 3) return chosen;
  }

  // Relax to 3-letter stem distinctness if root has tight spelling family
  if (chosen.length < 3) {
    for (const cand of ordered) {
      if (chosen.some((c) => c.id === cand.id)) continue;
      if (chosen.some((c) => c.word.startsWith(cand.word) || cand.word.startsWith(c.word))) continue;
      chosen.push(cand);
      if (chosen.length === 3) return chosen;
    }
  }

  return chosen.length === 3 ? chosen : null;
}

/**
 * Pick 2 tempting decoys from core.index that do NOT belong to `root` (or any shared root
 * of the kin words), favoring phonetic/orthographic lookalikes (matching opening letters).
 */
function pickCleverDecoys(
  root: RootEntry,
  kin: IndexEntry[],
  core: LexiconCore,
  seed: number
): string[] | null {
  const kinIds = new Set(kin.map((k) => k.id));
  const forbiddenRoots = new Set<string>([root.id]);
  for (const k of kin) {
    for (const r of k.rootIds) forbiddenRoots.add(r);
  }

  const targetPrefixes = new Set(kin.map((k) => k.word.slice(0, 2)));
  const targetFirstLetters = new Set(kin.map((k) => k.word[0]));

  const strongDecoys: IndexEntry[] = [];
  const fallbackDecoys: IndexEntry[] = [];

  // Sample deterministically across the index without scanning all 28k on every call
  const total = core.index.length;
  const stride = Math.max(1, Math.floor(total / 900));
  const startOffset = seed % stride;

  for (let i = startOffset; i < total; i += stride) {
    const e = core.index[i];
    if (e.tier > 2) continue;
    if (e.word.length < 4 || e.word.length > 13) continue;
    if (!/^[a-z]+$/.test(e.word)) continue;
    if (!isCleanGameWord(e.word, e.shortGloss)) continue;
    if (kinIds.has(e.id)) continue;
    if (e.rootIds.some((r) => forbiddenRoots.has(r))) continue;

    if (targetPrefixes.has(e.word.slice(0, 2))) {
      strongDecoys.push(e);
    } else if (targetFirstLetters.has(e.word[0])) {
      fallbackDecoys.push(e);
    }
  }

  const pool = [...seededShuffle(strongDecoys, seed + 101), ...seededShuffle(fallbackDecoys, seed + 211)];
  const decoys: string[] = [];
  const used = new Set<string>();

  for (const d of pool) {
    if (used.has(d.word.slice(0, 3))) continue;
    decoys.push(d.id);
    used.add(d.word.slice(0, 3));
    if (decoys.length === 2) return decoys;
  }

  return decoys.length === 2 ? decoys : null;
}

let cachedEligibleRoots: RootEntry[] | null = null;
let cachedRootsSourceRef: RootEntry[] | null = null;

function getEligibleRoots(core: LexiconCore): RootEntry[] {
  if (cachedEligibleRoots && cachedRootsSourceRef === core.roots) {
    return cachedEligibleRoots;
  }
  const list = core.roots.filter((r) => {
    if (r.wordIds.length < 4) return false;
    const m = (r.meaning || '').trim();
    if (m.length < 2 || /\broot$/i.test(m)) return false;
    return true;
  });
  // Sort deterministically by rich size so top roots are high-quality, while keeping full variety
  cachedEligibleRoots = list;
  cachedRootsSourceRef = core.roots;
  return list;
}

/**
 * Total count of distinct procedural + curated puzzles available (easily 1,000+ once full roots load).
 */
export function getAvailableKinshipCount(core: LexiconCore): number {
  const curatedCount = core.collections.kinshipPuzzles.length;
  const eligible = getEligibleRoots(core).length;
  // Each eligible root supports multiple distinct 3-word samplings across rounds
  return curatedCount + eligible * 3;
}

/**
 * Generates an infinite stream of Root Kinship challenges combining the curated starter puzzles
 * with procedurally synthesized puzzles from Etymon's full PIE / Latin / Greek root graph.
 */
export function getKinshipPuzzle(core: LexiconCore, stepIndex: number): KinshipPuzzle | null {
  const curated = core.collections.kinshipPuzzles;
  const idx = Math.abs(stepIndex);

  if (idx < curated.length) {
    return curated[idx];
  }

  const eligible = getEligibleRoots(core);
  if (eligible.length === 0) {
    return curated.length > 0 ? curated[idx % curated.length] : null;
  }

  const procIdx = idx - curated.length;
  const round = Math.floor(procIdx / eligible.length);
  const basePos = procIdx % eligible.length;

  // Try a handful of deterministic root slots until we build a crisp puzzle
  for (let attempt = 0; attempt < 16; attempt++) {
    const root = eligible[(basePos + attempt * 7) % eligible.length];
    const seed = hashStr(`${root.id}:${round}:${attempt}`);
    const kin = pickDiverseKin(root, core, seed);
    if (!kin) continue;
    const decoys = pickCleverDecoys(root, kin, core, seed);
    if (!decoys) continue;

    const cleanForm = sanitizeHistoricalForm(root.form);
    const kinWords = kin.map((k) => k.id);
    const meaning = root.meaning.trim();
    const explanation = `${kinWords[0]}, ${kinWords[1]}, and ${kinWords[2]} all descend from ${root.langName} ${cleanForm} (“${meaning}”). ${decoys[0]} and ${decoys[1]} come from unrelated roots.`;

    return {
      id: `proc:${root.id}:r${round}`,
      rootForm: cleanForm,
      rootLang: root.langName,
      rootMeaning: meaning,
      kinWords,
      decoys,
      explanation,
    };
  }

  return curated.length > 0 ? curated[idx % curated.length] : null;
}
