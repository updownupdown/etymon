import type { Bundle, Pronunciation, Root, Tier, WordEntry } from "./model";
import { SOURCES, type Sourced } from "./sources";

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
  words: Map<string, WordEntry>;
  roots: Map<string, Root>;
  /** Roots each word belongs to. */
  rootsOfWord: Map<string, Root[]>;
}

export function indexBundle(bundle: Bundle): BundleIndex {
  const words = new Map(bundle.words.map((w) => [w.id, w]));
  const roots = new Map(bundle.roots.map((r) => [r.id, r]));
  const rootsOfWord = new Map<string, Root[]>();
  for (const root of bundle.roots) {
    for (const id of root.family) rootsOfWord.set(id, [...(rootsOfWord.get(id) ?? []), root]);
  }
  return { bundle, words, roots, rootsOfWord };
}

export async function loadBundle(
  url = `${import.meta.env.BASE_URL}data/bundle.json`,
): Promise<BundleIndex> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn't load word data (${res.status}).`);
  const bundle = upgradeBundle(await res.json());
  const errors = validateBundle(bundle);
  if (errors.length) console.warn("Word data has problems:", errors);
  return indexBundle(bundle);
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
