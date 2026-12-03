import type { Accent, Pronunciation, WordEntry } from "./model";

/**
 * Pronunciation helpers: accent order and the table of English sounds in
 * the International Phonetic Alphabet (IPA) that the Sounds screen teaches.
 *
 * The descriptions are short lines written for the app (source "etymon"),
 * the one small fixed table the plan accepts. Example words come from the
 * bundle, so nothing here needs curating per word.
 */

/** James, 2026-12-03: Canadian first, then US, then UK; switchable. */
export const DEFAULT_ACCENT_ORDER: Accent[] = ["CA", "US", "UK"];

export const ACCENTS: Record<Accent, { label: string; long: string; lang: string }> = {
  CA: { label: "CA", long: "Canadian", lang: "en-CA" },
  US: { label: "US", long: "American", lang: "en-US" },
  UK: { label: "UK", long: "British", lang: "en-GB" },
  AU: { label: "AU", long: "Australian", lang: "en-AU" },
  other: { label: "Other", long: "Other accent", lang: "en" },
};

/**
 * Orders a word's pronunciations by the learner's accent order. Accents not
 * in the order come next, then ones with no accent label.
 */
export function orderPronunciations(list: Pronunciation[], order: Accent[]): Pronunciation[] {
  const rank = (p: Pronunciation) => {
    if (!p.accent) return order.length + 1;
    const i = order.indexOf(p.accent);
    return i === -1 ? order.length : i;
  };
  return list
    .map((p, i) => ({ p, i }))
    .sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    .map(({ p }) => p);
}

export type SoundKind = "consonant" | "short vowel" | "long vowel" | "diphthong" | "r-coloured";

export interface Sound {
  /** The symbol shown, e.g. "θ". Also the id (`ipa:θ` for practice cards). */
  symbol: string;
  /** Other spellings dictionaries use for the same sound. */
  alt?: string[];
  kind: SoundKind;
  /** Plain-English description, e.g. "th as in thin". */
  says: string;
}

export const SOUNDS: Sound[] = [
  // Consonants
  { symbol: "p", kind: "consonant", says: "p as in pen" },
  { symbol: "b", kind: "consonant", says: "b as in bad" },
  { symbol: "t", kind: "consonant", says: "t as in top" },
  { symbol: "d", kind: "consonant", says: "d as in dog" },
  { symbol: "k", kind: "consonant", says: "k as in cat" },
  { symbol: "ɡ", alt: ["g"], kind: "consonant", says: "g as in go" },
  { symbol: "f", kind: "consonant", says: "f as in fan" },
  { symbol: "v", kind: "consonant", says: "v as in van" },
  { symbol: "θ", kind: "consonant", says: "th as in thin (no voice)" },
  { symbol: "ð", kind: "consonant", says: "th as in this (voiced)" },
  { symbol: "s", kind: "consonant", says: "s as in sun" },
  { symbol: "z", kind: "consonant", says: "z as in zoo" },
  { symbol: "ʃ", kind: "consonant", says: "sh as in ship" },
  { symbol: "ʒ", kind: "consonant", says: "s as in vision" },
  { symbol: "h", kind: "consonant", says: "h as in hat" },
  { symbol: "tʃ", alt: ["t͡ʃ", "ʧ"], kind: "consonant", says: "ch as in church" },
  { symbol: "dʒ", alt: ["d͡ʒ", "ʤ"], kind: "consonant", says: "j as in judge" },
  { symbol: "m", kind: "consonant", says: "m as in man" },
  { symbol: "n", kind: "consonant", says: "n as in no" },
  { symbol: "ŋ", kind: "consonant", says: "ng as in sing" },
  { symbol: "l", alt: ["ɫ"], kind: "consonant", says: "l as in leg" },
  { symbol: "ɹ", alt: ["r", "ɾ"], kind: "consonant", says: "r as in red" },
  { symbol: "j", kind: "consonant", says: "y as in yes" },
  { symbol: "w", kind: "consonant", says: "w as in wet" },
  // Short vowels
  { symbol: "ɪ", alt: ["ᵻ"], kind: "short vowel", says: "i as in sit" },
  { symbol: "ɛ", alt: ["e"], kind: "short vowel", says: "e as in bed" },
  { symbol: "æ", kind: "short vowel", says: "a as in cat" },
  { symbol: "ʌ", kind: "short vowel", says: "u as in cup" },
  { symbol: "ɒ", kind: "short vowel", says: "o as in hot (British)" },
  { symbol: "ʊ", kind: "short vowel", says: "oo as in book" },
  { symbol: "ə", kind: "short vowel", says: "a as in about: the weak, unstressed 'uh'" },
  { symbol: "i", kind: "short vowel", says: "y as in happy: a short ee" },
  // Long vowels
  { symbol: "iː", alt: ["i:"], kind: "long vowel", says: "ee as in see" },
  { symbol: "uː", alt: ["u:", "u"], kind: "long vowel", says: "oo as in food" },
  { symbol: "ɑː", alt: ["ɑ:", "ɑ"], kind: "long vowel", says: "a as in father" },
  { symbol: "ɔː", alt: ["ɔ:", "ɔ"], kind: "long vowel", says: "aw as in law" },
  { symbol: "ɜː", alt: ["ɜ:", "ɜ"], kind: "long vowel", says: "ur as in nurse (British)" },
  // R-coloured (North American)
  { symbol: "ɝ", alt: ["ɜɹ", "ɜr"], kind: "r-coloured", says: "ur as in nurse (North American)" },
  { symbol: "ɚ", alt: ["əɹ", "ər"], kind: "r-coloured", says: "er as in butter (North American)" },
  // Diphthongs
  { symbol: "eɪ", alt: ["ei"], kind: "diphthong", says: "ay as in day" },
  { symbol: "aɪ", alt: ["ai", "ʌɪ"], kind: "diphthong", says: "i as in time" },
  { symbol: "ɔɪ", alt: ["oɪ"], kind: "diphthong", says: "oy as in boy" },
  { symbol: "oʊ", alt: ["oː", "o"], kind: "diphthong", says: "o as in go (North American)" },
  { symbol: "əʊ", kind: "diphthong", says: "o as in go (British)" },
  { symbol: "aʊ", kind: "diphthong", says: "ow as in now" },
  { symbol: "ɪə", alt: ["ɪɚ"], kind: "diphthong", says: "ear as in near (British)" },
  { symbol: "ɛə", alt: ["eə", "ɛː"], kind: "diphthong", says: "air as in hair (British)" },
  { symbol: "ʊə", kind: "diphthong", says: "ure as in cure (British)" },
];

export interface Mark {
  symbol: string;
  name: string;
  says: string;
}

export const MARKS: Mark[] = [
  {
    symbol: "ˈ",
    name: "Main stress",
    says: "The next syllable is the loud one: /ˈpɹɒdʒɛkt/ (a project).",
  },
  {
    symbol: "ˌ",
    name: "Second stress",
    says: "A lighter stress, as on the first syllable of /ˌɪnfɚˈmeɪʃən/.",
  },
  { symbol: "ː", name: "Long", says: "Hold the vowel before it longer: /iː/ in see." },
  {
    symbol: ".",
    name: "Syllable break",
    says: "Marks where syllables split, when it isn't obvious.",
  },
  { symbol: "/ /", name: "Slashes", says: "The sounds a speaker means, ignoring small details." },
  {
    symbol: "[ ]",
    name: "Brackets",
    says: "A close, detailed transcription of how it's actually said.",
  },
  { symbol: "( )", name: "Optional", says: "A sound some speakers say and others drop." },
];

const SKIP = new Set(["/", "[", "]", "(", ")", "ˈ", "ˌ", ".", " ", "‿", "-", "ˑ", "̯", "̩", "ʔ"]);

/** Every spelling we recognise, longest first, mapped to its sound. */
const LOOKUP: [string, Sound][] = SOUNDS.flatMap((s) =>
  [s.symbol, ...(s.alt ?? [])].map((a) => [a, s] as [string, Sound]),
).sort((a, b) => b[0].length - a[0].length);

export interface Token {
  text: string;
  /** Missing for stress marks, slashes and anything unrecognised. */
  sound?: Sound;
}

/** Splits an IPA string into sounds and marks. */
export function tokenize(ipa: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const s = ipa.normalize("NFC");
  while (i < s.length) {
    const ch = s[i]!;
    if (SKIP.has(ch)) {
      out.push({ text: ch });
      i++;
      continue;
    }
    const hit = LOOKUP.find(([spelling]) => s.startsWith(spelling, i));
    if (hit) {
      // A long mark straight after a short symbol (iː written as i + ː) is part of it.
      out.push({ text: hit[0], sound: hit[1] });
      i += hit[0].length;
    } else {
      out.push({ text: ch });
      i++;
    }
  }
  return out;
}

export function soundsIn(ipa: string): Set<string> {
  return new Set(
    tokenize(ipa)
      .map((t) => t.sound?.symbol)
      .filter((x): x is string => Boolean(x)),
  );
}

/** First pronunciation in the learner's accent order. */
export function mainPronunciation(
  word: WordEntry,
  order: Accent[] = DEFAULT_ACCENT_ORDER,
): Pronunciation | undefined {
  return word.ipa ? orderPronunciations(word.ipa.value, order)[0] : undefined;
}

/**
 * Picks example words for each sound from the bundle: core words first, then
 * the most frequent, at most `per` each.
 */
export function examplesBySound(
  words: Iterable<WordEntry>,
  order: Accent[] = DEFAULT_ACCENT_ORDER,
  per = 3,
): Map<string, { word: WordEntry; ipa: string }[]> {
  const tierRank = { core: 0, extra: 1, hidden: 2 };
  const ranked = [...words]
    .filter((w) => w.ipa?.value.length && w.tier !== "hidden")
    .sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || (b.zipf ?? 0) - (a.zipf ?? 0));
  const out = new Map<string, { word: WordEntry; ipa: string }[]>();
  for (const word of ranked) {
    const ipa = mainPronunciation(word, order)!.value;
    for (const sym of soundsIn(ipa)) {
      const list = out.get(sym) ?? [];
      if (list.length < per) out.set(sym, [...list, { word, ipa }]);
    }
  }
  return out;
}

/** Speaks a word with the device's voice for the accent, when it has one. */
export function speak(text: string, accent: Accent = "US"): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const lang = ACCENTS[accent].lang;
  const u = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang.replace("_", "-") === lang) ??
    voices.find((v) => v.lang.startsWith("en"));
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? lang;
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}
