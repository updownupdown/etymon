import type { Bundle, Pronunciation, Root, Tier, WordEntry } from "./model";
import { SOURCES, wiktionaryUrl, type Source, type Sourced } from "./sources";

export const BUNDLE_VERSION = 2;

interface V1Word extends Omit<WordEntry, "ipa" | "tier"> {
  ipa?: Sourced<string>;
  review?: "reviewed" | "unreviewed";
}

/**
 * Reads bundle version 1 (the sample and the data spike) as version 2:
 * reviewed words become core, unreviewed ones extra, and the single IPA
 * string becomes a one-item list with no accent.
 */
export function upgradeBundle(raw: Bundle | (Omit<Bundle, "words"> & { words: V1Word[] })): Bundle {
  if (raw.version !== 1) return raw as Bundle;
  const words = (raw.words as V1Word[]).map(({ review, ipa, ...w }): WordEntry => {
    const tier: Tier = review === "reviewed" ? "core" : "extra";
    const list: Sourced<Pronunciation[]> | undefined = ipa
      ? { value: [{ value: ipa.value }], from: ipa.from }
      : undefined;
    return { ...w, tier, ...(list ? { ipa: list } : {}) };
  });
  const roots = raw.roots.map((r) => {
    const { review: _review, ...rest } = r as Root & { review?: string };
    return rest;
  });
  return { ...raw, version: BUNDLE_VERSION, roots, words };
}

export interface BundleIndex {
  bundle: Bundle;
  /** Every word; in split data these are summaries (`partial`). */
  words: Map<string, WordEntry>;
  roots: Map<string, Root>;
  /** Roots each word belongs to. */
  rootsOfWord: Map<string, Root[]>;
  /** The full entry: fetches the word's file when the index only has a summary. */
  loadWord: (id: string) => Promise<WordEntry | undefined>;
}

export function indexBundle(
  bundle: Bundle,
  loadFull?: (word: WordEntry) => Promise<WordEntry | undefined>,
): BundleIndex {
  const words = new Map(bundle.words.map((w) => [w.id, w]));
  const roots = new Map(bundle.roots.map((r) => [r.id, r]));
  const rootsOfWord = new Map<string, Root[]>();
  for (const root of bundle.roots) {
    for (const id of root.family) rootsOfWord.set(id, [...(rootsOfWord.get(id) ?? []), root]);
  }
  const loadWord = async (id: string) => {
    const w = words.get(id);
    if (!w || !w.partial || !loadFull) return w;
    return (await loadFull(w)) ?? w;
  };
  return { bundle, words, roots, rootsOfWord, loadWord };
}

// --- split data (bundle v3): index.json + words/<chunk>.json ----------------

/** A Sourced field as stored: `from` left out when it is the word's own source. */
type Packed<T> = { value: T; from?: Source | "rule" };

export interface PackedWord {
  id: string;
  tier: WordEntry["tier"];
  tierReason?: string;
  zipf?: number;
  literal?: string;
  src?: Source;
  /** Wiktionary revision of the word's page; stands for the usual `src`. */
  rev?: number;
  chunk?: string;
  partial?: boolean;
  senses: {
    partOfSpeech: string;
    definition: Packed<string>;
    examples?: Packed<string>[];
  }[];
  ipa?: Packed<Pronunciation[]>;
  parts?: Packed<NonNullable<WordEntry["parts"]>["value"]>;
  etymology?: Packed<NonNullable<WordEntry["etymology"]>["value"]>;
  related?: string[];
}

export interface PackedIndex {
  version: 3;
  generated: string;
  roots: Root[];
  words: PackedWord[];
}

const RULE_SOURCE: Source = { source: "etymon", retrieved: "split by Etymon's rules" };

/** Restores the `from` on every field and the defaults the app expects. */
export function unpackWord(raw: PackedWord): WordEntry {
  const base: Source = raw.src ?? {
    source: "wiktionary",
    url: wiktionaryUrl(raw.id),
    ...(raw.rev ? { retrieved: `rev ${raw.rev}` } : {}),
  };
  const fix = <T>(item?: Packed<T>): Sourced<T> | undefined =>
    item && {
      value: item.value,
      from: item.from === "rule" ? RULE_SOURCE : (item.from ?? base),
    };
  const { src: _src, rev: _rev, senses, ipa, parts, etymology, ...rest } = raw;
  const word: WordEntry = {
    ...rest,
    senses: senses.map((s) => ({
      partOfSpeech: s.partOfSpeech,
      definition: fix(s.definition)!,
      examples: (s.examples ?? []).map((e) => fix(e)!),
    })),
  };
  if (ipa) word.ipa = fix(ipa);
  if (parts) word.parts = fix(parts);
  if (etymology) word.etymology = fix(etymology);
  return word;
}

export function unpackIndex(index: PackedIndex): Bundle {
  return {
    version: BUNDLE_VERSION,
    generated: index.generated,
    roots: index.roots,
    words: index.words.map(unpackWord),
  };
}

export async function loadBundle(base = `${import.meta.env.BASE_URL}data/`): Promise<BundleIndex> {
  const res = await fetch(`${base}index.json`);
  if (res.ok) {
    const bundle = unpackIndex((await res.json()) as PackedIndex);
    report(bundle);
    const chunks = new Map<string, Promise<Map<string, WordEntry>>>();
    const loadChunk = (chunk: string) => {
      let p = chunks.get(chunk);
      if (!p) {
        p = fetch(`${base}words/${encodeURIComponent(chunk)}.json`)
          .then((r) => {
            if (!r.ok) throw new Error(`word file ${chunk}: ${r.status}`);
            return r.json() as Promise<{ words: PackedWord[] }>;
          })
          .then(({ words }) => new Map(words.map((w) => [w.id, unpackWord({ ...w, chunk })])));
        p.catch(() => chunks.delete(chunk));
        chunks.set(chunk, p);
      }
      return p;
    };
    return indexBundle(bundle, async (w) =>
      w.chunk ? (await loadChunk(w.chunk)).get(w.id) : undefined,
    );
  }
  // Older single-file data (bundle v1/v2).
  const old = await fetch(`${base}bundle.json`);
  if (!old.ok) throw new Error(`Couldn't load word data (${res.status}).`);
  const bundle = upgradeBundle(await old.json());
  report(bundle);
  return indexBundle(bundle);
}

function report(bundle: Bundle) {
  const errors = validateBundle(bundle);
  if (errors.length) console.warn("Word data has problems:", errors);
}

/** Checks the rules the app relies on. Returns a list of problems, empty when valid. */
export function validateBundle(bundle: Bundle): string[] {
  const errors: string[] = [];
  if (bundle.version !== BUNDLE_VERSION)
    errors.push(`version ${bundle.version} != ${BUNDLE_VERSION}`);
  const wordIds = new Set<string>();
  const rootIds = new Set(bundle.roots.map((r) => r.id));

  const checkSource = (where: string, item: Sourced<unknown> | undefined) => {
    if (item === undefined) return;
    if (!item.from || !(item.from.source in SOURCES))
      errors.push(`${where}: missing or unknown source`);
  };

  for (const w of bundle.words) {
    if (wordIds.has(w.id)) errors.push(`word ${w.id}: duplicate`);
    wordIds.add(w.id);
    checkSource(`word ${w.id} ipa`, w.ipa);
    checkSource(`word ${w.id} parts`, w.parts);
    checkSource(`word ${w.id} etymology`, w.etymology);
    if (!w.senses.length) errors.push(`word ${w.id}: no senses`);
    if (!["core", "extra", "hidden"].includes(w.tier)) errors.push(`word ${w.id}: bad tier`);
    w.senses.forEach((s, i) => {
      checkSource(`word ${w.id} sense ${i}`, s.definition);
      s.examples.forEach((e, j) => checkSource(`word ${w.id} sense ${i} example ${j}`, e));
    });
    for (const p of w.parts?.value ?? []) {
      if (p.rootId && !rootIds.has(p.rootId))
        errors.push(`word ${w.id}: part ${p.text} names unknown root ${p.rootId}`);
    }
  }
  for (const r of bundle.roots) {
    checkSource(`root ${r.id} note`, r.note);
    for (const id of r.family)
      if (!wordIds.has(id)) errors.push(`root ${r.id}: family member ${id} has no entry`);
    if (r.completeAt < 1) errors.push(`root ${r.id}: completeAt must be at least 1`);
  }
  return errors;
}
