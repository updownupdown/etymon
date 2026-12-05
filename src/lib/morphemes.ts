import type { WordDossier } from '../types/lexicon';

export type MorphemeKind = 'prefix' | 'root' | 'suffix' | 'connector';

export interface MorphemePart {
  text: string;
  kind: MorphemeKind;
  meaning?: string;
  origin?: string;
}

interface AffixDef {
  form: string;
  meaning: string;
  minRem: number;
  strict?: boolean; // requires classical origin or longer word to avoid false splits
}

// Ordered longest-first so "circum-" matches before "con-", "-acious" before "-ous"
const PREFIXES: AffixDef[] = [
  { form: 'counter', meaning: 'against, opposite', minRem: 3 },
  { form: 'circum', meaning: 'around', minRem: 3 },
  { form: 'contra', meaning: 'against, opposite', minRem: 3 },
  { form: 'pseudo', meaning: 'false, pretended', minRem: 3 },
  { form: 'extra', meaning: 'outside, beyond', minRem: 3 },
  { form: 'hyper', meaning: 'over, excessive', minRem: 3 },
  { form: 'inter', meaning: 'between, among', minRem: 3 },
  { form: 'intra', meaning: 'within, inside', minRem: 3 },
  { form: 'intro', meaning: 'inward, into', minRem: 3 },
  { form: 'macro', meaning: 'large, broad', minRem: 3 },
  { form: 'micro', meaning: 'small, minute', minRem: 3 },
  { form: 'multi', meaning: 'many', minRem: 3 },
  { form: 'proto', meaning: 'first, original', minRem: 3 },
  { form: 'retro', meaning: 'backward, back', minRem: 3 },
  { form: 'super', meaning: 'above, over', minRem: 3 },
  { form: 'trans', meaning: 'across, beyond', minRem: 3 },
  { form: 'ultra', meaning: 'beyond, extreme', minRem: 3 },
  { form: 'under', meaning: 'beneath, below', minRem: 3 },
  { form: 'anti', meaning: 'against, opposite', minRem: 3 },
  { form: 'auto', meaning: 'self', minRem: 3 },
  { form: 'bene', meaning: 'well, good', minRem: 3 },
  { form: 'equi', meaning: 'equal', minRem: 3 },
  { form: 'fore', meaning: 'before, in front', minRem: 3 },
  { form: 'hypo', meaning: 'under, beneath', minRem: 3 },
  { form: 'male', meaning: 'bad, ill', minRem: 3 },
  { form: 'meta', meaning: 'across, beyond, change', minRem: 3 },
  { form: 'mono', meaning: 'one, single', minRem: 3 },
  { form: 'omni', meaning: 'all, every', minRem: 3 },
  { form: 'over', meaning: 'above, excessive', minRem: 3 },
  { form: 'para', meaning: 'beside, beyond', minRem: 3 },
  { form: 'peri', meaning: 'around, near', minRem: 3 },
  { form: 'poly', meaning: 'many', minRem: 3 },
  { form: 'post', meaning: 'after, behind', minRem: 3 },
  { form: 'semi', meaning: 'half, partly', minRem: 3 },
  { form: 'tele', meaning: 'far, distant', minRem: 3 },
  { form: 'ana', meaning: 'up, back, again', minRem: 4, strict: true },
  { form: 'cat', meaning: 'down, thoroughly', minRem: 4, strict: true },
  { form: 'col', meaning: 'together, with', minRem: 4, strict: true },
  { form: 'com', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'con', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'cor', meaning: 'together, with', minRem: 4, strict: true },
  { form: 'dia', meaning: 'through, across', minRem: 4, strict: true },
  { form: 'dif', meaning: 'apart, away', minRem: 4, strict: true },
  { form: 'dis', meaning: 'apart, opposite of', minRem: 3 },
  { form: 'epi', meaning: 'upon, over', minRem: 4, strict: true },
  { form: 'mal', meaning: 'bad, poorly', minRem: 4, strict: true },
  { form: 'mis', meaning: 'wrongly, badly', minRem: 3 },
  { form: 'non', meaning: 'not', minRem: 3 },
  { form: 'out', meaning: 'beyond, surpassing', minRem: 3 },
  { form: 'per', meaning: 'through, thoroughly', minRem: 4, strict: true },
  { form: 'pre', meaning: 'before', minRem: 3, strict: true },
  { form: 'pro', meaning: 'forward, forth', minRem: 4, strict: true },
  { form: 'sub', meaning: 'under, below', minRem: 3, strict: true },
  { form: 'sym', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'syn', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'ab', meaning: 'away from', minRem: 4, strict: true },
  { form: 'ad', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'bi', meaning: 'two, twice', minRem: 4, strict: true },
  { form: 'co', meaning: 'together, jointly', minRem: 4, strict: true },
  { form: 'de', meaning: 'down, off, away', minRem: 4, strict: true },
  { form: 'em', meaning: 'in, into', minRem: 4, strict: true },
  { form: 'en', meaning: 'in, into', minRem: 4, strict: true },
  { form: 'eu', meaning: 'good, well', minRem: 4, strict: true },
  { form: 'ex', meaning: 'out, out of', minRem: 4, strict: true },
  { form: 'il', meaning: 'not, into', minRem: 4, strict: true },
  { form: 'im', meaning: 'not, into', minRem: 4, strict: true },
  { form: 'in', meaning: 'in, into, or not', minRem: 4, strict: true },
  { form: 'ir', meaning: 'not', minRem: 4, strict: true },
  { form: 'ob', meaning: 'against, toward', minRem: 4, strict: true },
  { form: 're', meaning: 'again, back', minRem: 4, strict: true },
  { form: 'un', meaning: 'not, reverse', minRem: 3 },
];

const SUFFIXES: AffixDef[] = [
  { form: 'acious', meaning: 'inclined to, full of', minRem: 3 },
  { form: 'itious', meaning: 'characterized by', minRem: 3 },
  { form: 'atious', meaning: 'tending toward', minRem: 3 },
  { form: 'itude', meaning: 'state or quality of', minRem: 3 },
  { form: 'ology', meaning: 'study or science of', minRem: 3 },
  { form: 'graphy', meaning: 'writing or recording', minRem: 3 },
  { form: 'phobia', meaning: 'fear or aversion', minRem: 3 },
  { form: 'ation', meaning: 'act or process of', minRem: 3 },
  { form: 'ition', meaning: 'act or state of', minRem: 3 },
  { form: 'cracy', meaning: 'rule or government', minRem: 3 },
  { form: 'scope', meaning: 'instrument for viewing', minRem: 3 },
  { form: 'escent', meaning: 'beginning to become', minRem: 3 },
  { form: 'able', meaning: 'capable of being', minRem: 3 },
  { form: 'ible', meaning: 'capable of being', minRem: 3 },
  { form: 'ical', meaning: 'relating to', minRem: 3 },
  { form: 'ious', meaning: 'full of, having', minRem: 3 },
  { form: 'eous', meaning: 'resembling, made of', minRem: 3 },
  { form: 'uous', meaning: 'characterized by', minRem: 3 },
  { form: 'tion', meaning: 'act or state of', minRem: 3 },
  { form: 'sion', meaning: 'act or state of', minRem: 3 },
  { form: 'ment', meaning: 'result or action', minRem: 3 },
  { form: 'ness', meaning: 'state or quality', minRem: 3 },
  { form: 'less', meaning: 'without', minRem: 3 },
  { form: 'ance', meaning: 'state or quality of', minRem: 3 },
  { form: 'ence', meaning: 'state or quality of', minRem: 3 },
  { form: 'ward', meaning: 'in the direction of', minRem: 3 },
  { form: 'ship', meaning: 'status or condition', minRem: 3 },
  { form: 'ity', meaning: 'quality or state', minRem: 3 },
  { form: 'ety', meaning: 'quality or state', minRem: 3 },
  { form: 'ive', meaning: 'tending to, quality', minRem: 3 },
  { form: 'ory', meaning: 'place or pertaining to', minRem: 3 },
  { form: 'ary', meaning: 'relating to, place for', minRem: 3 },
  { form: 'ize', meaning: 'to make or become', minRem: 3 },
  { form: 'ise', meaning: 'to make or become', minRem: 3 },
  { form: 'ify', meaning: 'to cause or make', minRem: 3 },
  { form: 'ist', meaning: 'one who practices', minRem: 3 },
  { form: 'ism', meaning: 'doctrine, state, or act', minRem: 3 },
  { form: 'ant', meaning: 'performing or being', minRem: 3, strict: true },
  { form: 'ent', meaning: 'performing or being', minRem: 3, strict: true },
  { form: 'ate', meaning: 'to make or having', minRem: 3, strict: true },
  { form: 'ful', meaning: 'full of', minRem: 3 },
  { form: 'ous', meaning: 'full of, having', minRem: 3 },
  { form: 'ish', meaning: 'somewhat, like', minRem: 3 },
  { form: 'oid', meaning: 'resembling', minRem: 3 },
  { form: 'ure', meaning: 'act, process, result', minRem: 3, strict: true },
  { form: 'al', meaning: 'relating to', minRem: 4, strict: true },
  { form: 'ic', meaning: 'pertaining to', minRem: 4, strict: true },
  { form: 'ly', meaning: 'in a manner of', minRem: 4 },
  { form: 'er', meaning: 'one who, or more', minRem: 4, strict: true },
  { form: 'or', meaning: 'one who performs', minRem: 4, strict: true },
];

// Hand-crafted, linguistically verified breakdowns for iconic showcase words
const CURATED_ANATOMIES: Record<string, MorphemePart[]> = {
  perspicacious: [
    { text: 'per', kind: 'prefix', meaning: 'through, thoroughly' },
    { text: 'spic', kind: 'root', meaning: 'to look, observe (Latin specere)' },
    { text: 'acious', kind: 'suffix', meaning: 'inclined to, keen in' },
  ],
  circumspect: [
    { text: 'circum', kind: 'prefix', meaning: 'around, on all sides' },
    { text: 'spect', kind: 'root', meaning: 'to look, watch (Latin specere)' },
  ],
  conspicuous: [
    { text: 'con', kind: 'prefix', meaning: 'completely, intensively' },
    { text: 'spic', kind: 'root', meaning: 'to look, catch sight of' },
    { text: 'uous', kind: 'suffix', meaning: 'characterized by' },
  ],
  auspicious: [
    { text: 'au', kind: 'prefix', meaning: 'bird (Latin avis)' },
    { text: 'spic', kind: 'root', meaning: 'to watch, observe' },
    { text: 'ious', kind: 'suffix', meaning: 'characterized by' },
  ],
  retrospect: [
    { text: 'retro', kind: 'prefix', meaning: 'backward, back' },
    { text: 'spect', kind: 'root', meaning: 'to look (Latin specere)' },
  ],
  introspection: [
    { text: 'intro', kind: 'prefix', meaning: 'inward, within' },
    { text: 'spect', kind: 'root', meaning: 'to look' },
    { text: 'ion', kind: 'suffix', meaning: 'act or process of' },
  ],
  specious: [
    { text: 'spec', kind: 'root', meaning: 'appearance, look (Latin species)' },
    { text: 'ious', kind: 'suffix', meaning: 'full of, having' },
  ],
  ephemeral: [
    { text: 'eph', kind: 'prefix', meaning: 'upon, for (Greek epi-)' },
    { text: 'hemer', kind: 'root', meaning: 'day (Greek hēmera)' },
    { text: 'al', kind: 'suffix', meaning: 'pertaining to' },
  ],
  metaphor: [
    { text: 'meta', kind: 'prefix', meaning: 'across, over' },
    { text: 'phor', kind: 'root', meaning: 'to carry (Greek pherein)' },
  ],
  euphoria: [
    { text: 'eu', kind: 'prefix', meaning: 'well, good' },
    { text: 'phor', kind: 'root', meaning: 'to bear, carry (Greek pherein)' },
    { text: 'ia', kind: 'suffix', meaning: 'state or condition' },
  ],
  periphery: [
    { text: 'peri', kind: 'prefix', meaning: 'around' },
    { text: 'pher', kind: 'root', meaning: 'to carry, bear' },
    { text: 'y', kind: 'suffix', meaning: 'noun ending' },
  ],
  eloquent: [
    { text: 'e', kind: 'prefix', meaning: 'out, forth (Latin ex-)' },
    { text: 'loqu', kind: 'root', meaning: 'to speak (Latin loquī)' },
    { text: 'ent', kind: 'suffix', meaning: 'characterized by' },
  ],
  loquacious: [
    { text: 'loqu', kind: 'root', meaning: 'to speak, talk (Latin loquī)' },
    { text: 'acious', kind: 'suffix', meaning: 'inclined to, full of' },
  ],
  soliloquy: [
    { text: 'soli', kind: 'prefix', meaning: 'alone (Latin sōlus)' },
    { text: 'loqu', kind: 'root', meaning: 'to speak' },
    { text: 'y', kind: 'suffix', meaning: 'act of' },
  ],
  colloquial: [
    { text: 'col', kind: 'prefix', meaning: 'together (Latin com-)' },
    { text: 'loqu', kind: 'root', meaning: 'to speak' },
    { text: 'ial', kind: 'suffix', meaning: 'pertaining to' },
  ],
  equivocate: [
    { text: 'equi', kind: 'prefix', meaning: 'equal' },
    { text: 'voc', kind: 'root', meaning: 'voice, call (Latin vōx)' },
    { text: 'ate', kind: 'suffix', meaning: 'verb ending (to make/use)' },
  ],
  pellucid: [
    { text: 'pel', kind: 'prefix', meaning: 'through, thoroughly (Latin per-)' },
    { text: 'luc', kind: 'root', meaning: 'light, clear (Latin lūx)' },
    { text: 'id', kind: 'suffix', meaning: 'adjective quality' },
  ],
  benediction: [
    { text: 'bene', kind: 'prefix', meaning: 'well, good' },
    { text: 'dict', kind: 'root', meaning: 'to say, speak (Latin dīcere)' },
    { text: 'ion', kind: 'suffix', meaning: 'act of' },
  ],
  malediction: [
    { text: 'male', kind: 'prefix', meaning: 'badly, ill' },
    { text: 'dict', kind: 'root', meaning: 'to say, speak' },
    { text: 'ion', kind: 'suffix', meaning: 'act of' },
  ],
  contradict: [
    { text: 'contra', kind: 'prefix', meaning: 'against' },
    { text: 'dict', kind: 'root', meaning: 'to speak, say' },
  ],
  predict: [
    { text: 'pre', kind: 'prefix', meaning: 'before, ahead' },
    { text: 'dict', kind: 'root', meaning: 'to say, tell' },
  ],
  verdict: [
    { text: 'ver', kind: 'prefix', meaning: 'true (Latin vērus)' },
    { text: 'dict', kind: 'root', meaning: 'saying, speech (Latin dictum)' },
  ],
  dictionary: [
    { text: 'dict', kind: 'root', meaning: 'to speak, say (Latin dīcere)' },
    { text: 'ion', kind: 'suffix', meaning: 'a speaking, word' },
    { text: 'ary', kind: 'suffix', meaning: 'collection or place for' },
  ],
  disaster: [
    { text: 'dis', kind: 'prefix', meaning: 'bad, ill, apart' },
    { text: 'aster', kind: 'root', meaning: 'star (Greek astron)' },
  ],
  consider: [
    { text: 'con', kind: 'prefix', meaning: 'with, thoroughly' },
    { text: 'sider', kind: 'root', meaning: 'star, constellation (Latin sīdus)' },
  ],
  anachronism: [
    { text: 'ana', kind: 'prefix', meaning: 'back, against' },
    { text: 'chron', kind: 'root', meaning: 'time (Greek khronos)' },
    { text: 'ism', kind: 'suffix', meaning: 'instance or state' },
  ],
  synchronicity: [
    { text: 'syn', kind: 'prefix', meaning: 'together, same' },
    { text: 'chron', kind: 'root', meaning: 'time (Greek khronos)' },
    { text: 'icity', kind: 'suffix', meaning: 'state or quality' },
  ],
  empathy: [
    { text: 'em', kind: 'prefix', meaning: 'in, into (Greek en-)' },
    { text: 'path', kind: 'root', meaning: 'feeling, suffering (Greek pathos)' },
    { text: 'y', kind: 'suffix', meaning: 'state of' },
  ],
  apathy: [
    { text: 'a', kind: 'prefix', meaning: 'without, not (Greek an-)' },
    { text: 'path', kind: 'root', meaning: 'feeling, emotion' },
    { text: 'y', kind: 'suffix', meaning: 'state of' },
  ],
  nostalgia: [
    { text: 'nost', kind: 'root', meaning: 'homecoming (Greek nostos)' },
    { text: 'alg', kind: 'root', meaning: 'pain, ache (Greek algos)' },
    { text: 'ia', kind: 'suffix', meaning: 'condition' },
  ],
  companion: [
    { text: 'com', kind: 'prefix', meaning: 'with, together' },
    { text: 'pan', kind: 'root', meaning: 'bread (Latin pānis)' },
    { text: 'ion', kind: 'suffix', meaning: 'one who shares' },
  ],
  evanescent: [
    { text: 'e', kind: 'prefix', meaning: 'out, away (Latin ex-)' },
    { text: 'van', kind: 'root', meaning: 'empty, vanish (Latin vānus)' },
    { text: 'escent', kind: 'suffix', meaning: 'beginning to become' },
  ],
  mellifluous: [
    { text: 'melli', kind: 'prefix', meaning: 'honey (Latin mel)' },
    { text: 'flu', kind: 'root', meaning: 'to flow (Latin fluere)' },
    { text: 'ous', kind: 'suffix', meaning: 'full of' },
  ],
  verisimilitude: [
    { text: 'veri', kind: 'prefix', meaning: 'true (Latin vērus)' },
    { text: 'simil', kind: 'root', meaning: 'like, similar' },
    { text: 'itude', kind: 'suffix', meaning: 'quality or state' },
  ],
  ineffable: [
    { text: 'in', kind: 'prefix', meaning: 'not' },
    { text: 'ef', kind: 'prefix', meaning: 'out (Latin ex-)' },
    { text: 'f', kind: 'root', meaning: 'to speak (Latin fārī)' },
    { text: 'able', kind: 'suffix', meaning: 'capable of being' },
  ],
  differentiate: [
    { text: 'dif', kind: 'prefix', meaning: 'apart, away (Latin dis-)' },
    { text: 'fer', kind: 'root', meaning: 'to carry, bear (Latin ferre)' },
    { text: 'ent', kind: 'suffix', meaning: 'characteristic quality' },
    { text: 'iate', kind: 'suffix', meaning: 'to make or cause' },
  ],
  difference: [
    { text: 'dif', kind: 'prefix', meaning: 'apart, away' },
    { text: 'fer', kind: 'root', meaning: 'to carry, bear' },
    { text: 'ence', kind: 'suffix', meaning: 'state or quality' },
  ],
  diagnosis: [
    { text: 'dia', kind: 'prefix', meaning: 'apart, thoroughly' },
    { text: 'gnos', kind: 'root', meaning: 'knowledge (Greek gnōsis)' },
    { text: 'is', kind: 'suffix', meaning: 'process or state' },
  ],
  paradigm: [
    { text: 'para', kind: 'prefix', meaning: 'beside, alongside' },
    { text: 'digm', kind: 'root', meaning: 'to show, pattern (Greek deiknynai)' },
  ],
  catalyst: [
    { text: 'cata', kind: 'prefix', meaning: 'down, completely' },
    { text: 'ly', kind: 'root', meaning: 'to loosen, dissolve (Greek lyein)' },
    { text: 'st', kind: 'suffix', meaning: 'agent noun' },
  ],
  luminous: [
    { text: 'lumin', kind: 'root', meaning: 'light (Latin lūmen)' },
    { text: 'ous', kind: 'suffix', meaning: 'full of' },
  ],
  liminal: [
    { text: 'limin', kind: 'root', meaning: 'threshold (Latin līmen)' },
    { text: 'al', kind: 'suffix', meaning: 'relating to' },
  ],
  transient: [
    { text: 'trans', kind: 'prefix', meaning: 'across, through' },
    { text: 'i', kind: 'root', meaning: 'to go (Latin īre)' },
    { text: 'ent', kind: 'suffix', meaning: 'doing, being' },
  ],
  resplendent: [
    { text: 're', kind: 'prefix', meaning: 'intensively, back' },
    { text: 'splend', kind: 'root', meaning: 'to shine, glitter' },
    { text: 'ent', kind: 'suffix', meaning: 'having the quality of' },
  ],
  trivial: [
    { text: 'tri', kind: 'prefix', meaning: 'three' },
    { text: 'vi', kind: 'root', meaning: 'road, way (Latin via)' },
    { text: 'al', kind: 'suffix', meaning: 'pertaining to (crossroads)' },
  ],
  fragile: [
    { text: 'frag', kind: 'root', meaning: 'to break (Latin frangere)' },
    { text: 'ile', kind: 'suffix', meaning: 'capable of being' },
  ],
  incisive: [
    { text: 'in', kind: 'prefix', meaning: 'into' },
    { text: 'cis', kind: 'root', meaning: 'to cut (Latin caedere)' },
    { text: 'ive', kind: 'suffix', meaning: 'tending to' },
  ],
  prolix: [
    { text: 'pro', kind: 'prefix', meaning: 'forward, forth' },
    { text: 'lix', kind: 'root', meaning: 'flowing, poured out (Latin liquēre)' },
  ],
  erudite: [
    { text: 'e', kind: 'prefix', meaning: 'out of (Latin ex-)' },
    { text: 'rud', kind: 'root', meaning: 'rough, untaught (Latin rudis)' },
    { text: 'ite', kind: 'suffix', meaning: 'characterized by' },
  ],
  obloquy: [
    { text: 'ob', kind: 'prefix', meaning: 'against' },
    { text: 'loqu', kind: 'root', meaning: 'to speak' },
    { text: 'y', kind: 'suffix', meaning: 'act or state' },
  ],
  abdicate: [
    { text: 'ab', kind: 'prefix', meaning: 'away, off' },
    { text: 'dic', kind: 'root', meaning: 'to proclaim, speak' },
    { text: 'ate', kind: 'suffix', meaning: 'to do or make' },
  ],
  interdict: [
    { text: 'inter', kind: 'prefix', meaning: 'between' },
    { text: 'dict', kind: 'root', meaning: 'to speak, decree' },
  ],
  panacea: [
    { text: 'pan', kind: 'prefix', meaning: 'all, every (Greek pān)' },
    { text: 'ace', kind: 'root', meaning: 'cure, remedy (Greek akos)' },
    { text: 'a', kind: 'suffix', meaning: 'noun ending' },
  ],
  entropy: [
    { text: 'en', kind: 'prefix', meaning: 'in, inside' },
    { text: 'trop', kind: 'root', meaning: 'turn, transformation (Greek tropē)' },
    { text: 'y', kind: 'suffix', meaning: 'state or measure' },
  ],
  crepuscular: [
    { text: 'crepuscul', kind: 'root', meaning: 'twilight, dusk (Latin crepusculum)' },
    { text: 'ar', kind: 'suffix', meaning: 'relating to' },
  ],
};

function findRootHint(dossier: WordDossier): string | undefined {
  const firstMeaning = dossier.lineage.find((l) => l.meaning && !l.meaning.endsWith(' root'));
  if (firstMeaning) {
    return `${firstMeaning.meaning} (${firstMeaning.langName} ${firstMeaning.form})`;
  }
  if (dossier.lineage[0]) {
    return `${dossier.lineage[0].langName} ${dossier.lineage[0].form}`;
  }
  return undefined;
}

/**
 * Segment an English word into color-coded morphemes (prefix, root, suffix).
 * Returns null if the word is best viewed as a single indivisible root.
 */
export function analyzeWordMorphemes(dossier: WordDossier): MorphemePart[] | null {
  const w = dossier.word.toLowerCase();
  if (CURATED_ANATOMIES[w]) {
    return CURATED_ANATOMIES[w];
  }

  // Only attempt structural splitting on clean single alphabetic words >= 5 letters
  if (w.length < 5 || !/^[a-z]+$/.test(w)) {
    return null;
  }

  const isClassical =
    dossier.origin === 'Latin' ||
    dossier.origin === 'Greek' ||
    dossier.origin === 'French';

  // Check if Wiktionary gave us explicit morphemes (e.g. ["un-", "happy"] or ["nation", "-al"])
  let matchedPrefix: { text: string; meaning?: string } | null = null;
  let matchedSuffix: { text: string; meaning?: string } | null = null;
  let core = w;

  if (dossier.morphemes && dossier.morphemes.length >= 2) {
    const first = dossier.morphemes[0].toLowerCase();
    const last = dossier.morphemes[dossier.morphemes.length - 1].toLowerCase();
    if (first.endsWith('-')) {
      const pClean = first.slice(0, -1);
      if (pClean.length >= 2 && core.startsWith(pClean) && core.length - pClean.length >= 3) {
        const def = PREFIXES.find((p) => p.form === pClean);
        matchedPrefix = { text: pClean, meaning: def?.meaning || 'prefix' };
        core = core.slice(pClean.length);
      }
    }
    if (last.startsWith('-')) {
      const sClean = last.slice(1);
      if (sClean.length >= 2 && core.endsWith(sClean) && core.length - sClean.length >= 3) {
        const def = SUFFIXES.find((s) => s.form === sClean);
        matchedSuffix = { text: sClean, meaning: def?.meaning || 'suffix' };
        core = core.slice(0, core.length - sClean.length);
      }
    }
  }

  // Fallback to validated prefix dictionary
  if (!matchedPrefix) {
    for (const p of PREFIXES) {
      if (!core.startsWith(p.form)) continue;
      const remLen = core.length - p.form.length;
      if (remLen < p.minRem) continue;
      if (p.strict && !isClassical && core.length < 8) continue;
      matchedPrefix = { text: p.form, meaning: p.meaning };
      core = core.slice(p.form.length);
      break;
    }
  }

  // Fallback to validated suffix dictionary
  if (!matchedSuffix) {
    for (const s of SUFFIXES) {
      if (!core.endsWith(s.form)) continue;
      const remLen = core.length - s.form.length;
      if (remLen < s.minRem) continue;
      if (s.strict && !isClassical && w.length < 7) continue;
      matchedSuffix = { text: s.form, meaning: s.meaning };
      core = core.slice(0, core.length - s.form.length);
      break;
    }
  }

  if (!matchedPrefix && !matchedSuffix) {
    return null;
  }

  const parts: MorphemePart[] = [];
  if (matchedPrefix) {
    parts.push({ text: matchedPrefix.text, kind: 'prefix', meaning: matchedPrefix.meaning });
  }
  if (core.length > 0) {
    parts.push({ text: core, kind: 'root', meaning: findRootHint(dossier) || 'core root' });
  }
  if (matchedSuffix) {
    parts.push({ text: matchedSuffix.text, kind: 'suffix', meaning: matchedSuffix.meaning });
  }

  return parts.length >= 2 ? parts : null;
}
