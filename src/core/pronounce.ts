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

export type Place =
  | "bilabial"
  | "labiodental"
  | "dental"
  | "alveolar"
  | "postalveolar"
  | "palatal"
  | "velar"
  | "glottal";
export type Manner = "plosive" | "nasal" | "fricative" | "affricate" | "approximant";

export interface Sound {
  /** The symbol shown, e.g. "θ". Also the id (`ipa:θ` for practice cards). */
  symbol: string;
  /** Other spellings dictionaries use for the same sound. */
  alt?: string[];
  kind: SoundKind;
  /** Plain-English description, e.g. "th as in thin". */
  says: string;
  /** Consonants: where and how the sound is made. */
  place?: Place;
  manner?: Manner;
  voiced?: boolean;
  lateral?: boolean;
  /**
   * Vowels: position on the vowel chart, 0-1 each. `front` 0 is the front of
   * the mouth, 1 the back; `open` 0 is close (tongue high), 1 open (jaw low).
   */
  front?: number;
  open?: number;
  rounded?: boolean;
  /** Diphthongs: the two chart positions the tongue glides between. */
  glide?: [[number, number], [number, number]];
}

export const SOUNDS: Sound[] = [
  // Consonants
  {
    symbol: "p",
    kind: "consonant",
    says: "p as in pen",
    place: "bilabial",
    manner: "plosive",
    voiced: false,
  },
  {
    symbol: "b",
    kind: "consonant",
    says: "b as in bad",
    place: "bilabial",
    manner: "plosive",
    voiced: true,
  },
  {
    symbol: "t",
    kind: "consonant",
    says: "t as in top",
    place: "alveolar",
    manner: "plosive",
    voiced: false,
  },
  {
    symbol: "d",
    kind: "consonant",
    says: "d as in dog",
    place: "alveolar",
    manner: "plosive",
    voiced: true,
  },
  {
    symbol: "k",
    kind: "consonant",
    says: "k as in cat",
    place: "velar",
    manner: "plosive",
    voiced: false,
  },
  {
    symbol: "ɡ",
    alt: ["g"],
    kind: "consonant",
    says: "g as in go",
    place: "velar",
    manner: "plosive",
    voiced: true,
  },
  {
    symbol: "f",
    kind: "consonant",
    says: "f as in fan",
    place: "labiodental",
    manner: "fricative",
    voiced: false,
  },
  {
    symbol: "v",
    kind: "consonant",
    says: "v as in van",
    place: "labiodental",
    manner: "fricative",
    voiced: true,
  },
  {
    symbol: "θ",
    kind: "consonant",
    says: "th as in thin (no voice)",
    place: "dental",
    manner: "fricative",
    voiced: false,
  },
  {
    symbol: "ð",
    kind: "consonant",
    says: "th as in this (voiced)",
    place: "dental",
    manner: "fricative",
    voiced: true,
  },
  {
    symbol: "s",
    kind: "consonant",
    says: "s as in sun",
    place: "alveolar",
    manner: "fricative",
    voiced: false,
  },
  {
    symbol: "z",
    kind: "consonant",
    says: "z as in zoo",
    place: "alveolar",
    manner: "fricative",
    voiced: true,
  },
  {
    symbol: "ʃ",
    kind: "consonant",
    says: "sh as in ship",
    place: "postalveolar",
    manner: "fricative",
    voiced: false,
  },
  {
    symbol: "ʒ",
    kind: "consonant",
    says: "s as in vision",
    place: "postalveolar",
    manner: "fricative",
    voiced: true,
  },
  {
    symbol: "h",
    kind: "consonant",
    says: "h as in hat",
    place: "glottal",
    manner: "fricative",
    voiced: false,
  },
  {
    symbol: "tʃ",
    alt: ["t͡ʃ", "ʧ"],
    kind: "consonant",
    says: "ch as in church",
    place: "postalveolar",
    manner: "affricate",
    voiced: false,
  },
  {
    symbol: "dʒ",
    alt: ["d͡ʒ", "ʤ"],
    kind: "consonant",
    says: "j as in judge",
    place: "postalveolar",
    manner: "affricate",
    voiced: true,
  },
  {
    symbol: "m",
    kind: "consonant",
    says: "m as in man",
    place: "bilabial",
    manner: "nasal",
    voiced: true,
  },
  {
    symbol: "n",
    kind: "consonant",
    says: "n as in no",
    place: "alveolar",
    manner: "nasal",
    voiced: true,
  },
  {
    symbol: "ŋ",
    kind: "consonant",
    says: "ng as in sing",
    place: "velar",
    manner: "nasal",
    voiced: true,
  },
  {
    symbol: "l",
    alt: ["ɫ"],
    kind: "consonant",
    says: "l as in leg",
    place: "alveolar",
    manner: "approximant",
    voiced: true,
    lateral: true,
  },
  {
    symbol: "ɹ",
    alt: ["r", "ɾ"],
    kind: "consonant",
    says: "r as in red",
    place: "alveolar",
    manner: "approximant",
    voiced: true,
  },
  {
    symbol: "j",
    kind: "consonant",
    says: "y as in yes",
    place: "palatal",
    manner: "approximant",
    voiced: true,
  },
  {
    symbol: "w",
    kind: "consonant",
    says: "w as in wet",
    place: "velar",
    manner: "approximant",
    voiced: true,
  },
  // Short vowels
  { symbol: "ɪ", alt: ["ᵻ"], kind: "short vowel", says: "i as in sit", front: 0.18, open: 0.16 },
  { symbol: "ɛ", alt: ["e"], kind: "short vowel", says: "e as in bed", front: 0.08, open: 0.62 },
  { symbol: "æ", kind: "short vowel", says: "a as in cat", front: 0.12, open: 0.88 },
  { symbol: "ʌ", kind: "short vowel", says: "u as in cup", front: 0.8, open: 0.7 },
  {
    symbol: "ɒ",
    kind: "short vowel",
    says: "o as in hot (British)",
    front: 1,
    open: 1,
    rounded: true,
  },
  {
    symbol: "ʊ",
    kind: "short vowel",
    says: "oo as in book",
    front: 0.82,
    open: 0.16,
    rounded: true,
  },
  {
    symbol: "ə",
    kind: "short vowel",
    says: "a as in about: the weak, unstressed 'uh'",
    front: 0.5,
    open: 0.5,
  },
  { symbol: "i", kind: "short vowel", says: "y as in happy: a short ee", front: 0.16, open: 0.02 },
  // Long vowels
  { symbol: "iː", alt: ["i:"], kind: "long vowel", says: "ee as in see", front: 0, open: 0 },
  {
    symbol: "uː",
    alt: ["u:", "u"],
    kind: "long vowel",
    says: "oo as in food",
    front: 1,
    open: 0,
    rounded: true,
  },
  {
    symbol: "ɑː",
    alt: ["ɑ:", "ɑ"],
    kind: "long vowel",
    says: "a as in father",
    front: 0.8,
    open: 1,
  },
  {
    symbol: "ɔː",
    alt: ["ɔ:", "ɔ"],
    kind: "long vowel",
    says: "aw as in law",
    front: 1,
    open: 0.64,
    rounded: true,
  },
  {
    symbol: "ɜː",
    alt: ["ɜ:", "ɜ"],
    kind: "long vowel",
    says: "ur as in nurse (British)",
    front: 0.4,
    open: 0.68,
  },
  // R-coloured (North American)
  {
    symbol: "ɝ",
    alt: ["ɜɹ", "ɜr"],
    kind: "r-coloured",
    says: "ur as in nurse (North American)",
    front: 0.62,
    open: 0.54,
  },
  {
    symbol: "ɚ",
    alt: ["əɹ", "ər"],
    kind: "r-coloured",
    says: "er as in butter (North American)",
    front: 0.64,
    open: 0.34,
  },
  // Diphthongs
  {
    symbol: "eɪ",
    alt: ["ei"],
    kind: "diphthong",
    says: "ay as in day",
    glide: [
      [0.06, 0.36],
      [0.18, 0.16],
    ],
  },
  {
    symbol: "aɪ",
    alt: ["ai", "ʌɪ"],
    kind: "diphthong",
    says: "i as in time",
    glide: [
      [0.3, 1],
      [0.18, 0.16],
    ],
  },
  {
    symbol: "ɔɪ",
    alt: ["oɪ"],
    kind: "diphthong",
    says: "oy as in boy",
    glide: [
      [1, 0.62],
      [0.18, 0.16],
    ],
  },
  {
    symbol: "oʊ",
    alt: ["oː", "o"],
    kind: "diphthong",
    says: "o as in go (North American)",
    glide: [
      [0.98, 0.36],
      [0.82, 0.16],
    ],
  },
  {
    symbol: "əʊ",
    kind: "diphthong",
    says: "o as in go (British)",
    glide: [
      [0.5, 0.5],
      [0.82, 0.16],
    ],
  },
  {
    symbol: "aʊ",
    kind: "diphthong",
    says: "ow as in now",
    glide: [
      [0.3, 1],
      [0.82, 0.16],
    ],
  },
  {
    symbol: "ɪə",
    alt: ["ɪɚ"],
    kind: "diphthong",
    says: "ear as in near (British)",
    glide: [
      [0.18, 0.16],
      [0.5, 0.5],
    ],
  },
  {
    symbol: "ɛə",
    alt: ["eə", "ɛː"],
    kind: "diphthong",
    says: "air as in hair (British)",
    glide: [
      [0.08, 0.62],
      [0.5, 0.5],
    ],
  },
  {
    symbol: "ʊə",
    kind: "diphthong",
    says: "ure as in cure (British)",
    glide: [
      [0.82, 0.16],
      [0.5, 0.5],
    ],
  },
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
