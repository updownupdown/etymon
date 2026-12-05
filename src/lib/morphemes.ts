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
  { form: 'anthropo', meaning: 'human, humankind', minRem: 3 },
  { form: 'counter', meaning: 'against, opposite', minRem: 3 },
  { form: 'electro', meaning: 'electric, electricity', minRem: 3 },
  { form: 'circum', meaning: 'around', minRem: 3 },
  { form: 'contra', meaning: 'against, opposite', minRem: 3 },
  { form: 'hetero', meaning: 'other, different', minRem: 3 },
  { form: 'pseudo', meaning: 'false, pretended', minRem: 3 },
  { form: 'psycho', meaning: 'mind, soul', minRem: 3 },
  { form: 'thermo', meaning: 'heat, temperature', minRem: 3 },
  { form: 'chrono', meaning: 'time', minRem: 3 },
  { form: 'crypto', meaning: 'hidden, secret', minRem: 3 },
  { form: 'cardio', meaning: 'heart', minRem: 3 },
  { form: 'biblio', meaning: 'book', minRem: 3 },
  { form: 'morpho', meaning: 'form, shape', minRem: 3 },
  { form: 'pneumo', meaning: 'breath, lung, air', minRem: 3 },
  { form: 'techno', meaning: 'art, craft, skill', minRem: 3 },
  { form: 'quadri', meaning: 'four', minRem: 3 },
  { form: 'gastro', meaning: 'stomach', minRem: 3 },
  { form: 'extra', meaning: 'outside, beyond', minRem: 3 },
  { form: 'hyper', meaning: 'over, excessive', minRem: 3 },
  { form: 'infra', meaning: 'below, beneath', minRem: 3 },
  { form: 'inter', meaning: 'between, among', minRem: 3 },
  { form: 'intra', meaning: 'within, inside', minRem: 3 },
  { form: 'intro', meaning: 'inward, into', minRem: 3 },
  { form: 'macro', meaning: 'large, broad', minRem: 3 },
  { form: 'micro', meaning: 'small, minute', minRem: 3 },
  { form: 'multi', meaning: 'many', minRem: 3 },
  { form: 'proto', meaning: 'first, original', minRem: 3 },
  { form: 'retro', meaning: 'backward, back', minRem: 3 },
  { form: 'super', meaning: 'above, over', minRem: 3 },
  { form: 'supra', meaning: 'above, beyond', minRem: 3 },
  { form: 'trans', meaning: 'across, beyond', minRem: 3 },
  { form: 'ultra', meaning: 'beyond, extreme', minRem: 3 },
  { form: 'under', meaning: 'beneath, below', minRem: 3 },
  { form: 'hydro', meaning: 'water', minRem: 3 },
  { form: 'neuro', meaning: 'nerve, nervous system', minRem: 3 },
  { form: 'socio', meaning: 'society, companion', minRem: 3 },
  { form: 'astro', meaning: 'star, celestial', minRem: 3 },
  { form: 'photo', meaning: 'light', minRem: 3 },
  { form: 'phono', meaning: 'sound, voice', minRem: 3 },
  { form: 'paleo', meaning: 'ancient, old', minRem: 3 },
  { form: 'ortho', meaning: 'straight, correct', minRem: 3 },
  { form: 'cosmo', meaning: 'universe, order', minRem: 3 },
  { form: 'audio', meaning: 'hearing, sound', minRem: 3 },
  { form: 'video', meaning: 'seeing, visual', minRem: 3 },
  { form: 'cyber', meaning: 'steered, digital', minRem: 3 },
  { form: 'derma', meaning: 'skin', minRem: 3 },
  { form: 'osteo', meaning: 'bone', minRem: 3 },
  { form: 'patho', meaning: 'suffering, disease', minRem: 3 },
  { form: 'tauto', meaning: 'the same', minRem: 3 },
  { form: 'andro', meaning: 'man, male', minRem: 3 },
  { form: 'penta', meaning: 'five', minRem: 3 },
  { form: 'tetra', meaning: 'four', minRem: 3 },
  { form: 'milli', meaning: 'thousandth', minRem: 3 },
  { form: 'centi', meaning: 'hundred, hundredth', minRem: 3 },
  { form: 'amphi', meaning: 'both, around', minRem: 3 },
  { form: 'anti', meaning: 'against, opposite', minRem: 3 },
  { form: 'ante', meaning: 'before, prior to', minRem: 3 },
  { form: 'ambi', meaning: 'both, around', minRem: 3 },
  { form: 'arch', meaning: 'chief, principal', minRem: 3 },
  { form: 'auto', meaning: 'self', minRem: 3 },
  { form: 'bene', meaning: 'well, good', minRem: 3 },
  { form: 'cryo', meaning: 'cold, frost', minRem: 3 },
  { form: 'deca', meaning: 'ten', minRem: 3 },
  { form: 'demi', meaning: 'half, partly', minRem: 3 },
  { form: 'demo', meaning: 'people', minRem: 3 },
  { form: 'endo', meaning: 'within, inner', minRem: 3 },
  { form: 'equi', meaning: 'equal', minRem: 3 },
  { form: 'fore', meaning: 'before, in front', minRem: 3 },
  { form: 'giga', meaning: 'giant, billion', minRem: 3 },
  { form: 'gyno', meaning: 'woman, female', minRem: 3 },
  { form: 'hemi', meaning: 'half', minRem: 3 },
  { form: 'hemo', meaning: 'blood', minRem: 3 },
  { form: 'homo', meaning: 'same, alike', minRem: 3 },
  { form: 'hypo', meaning: 'under, beneath', minRem: 3 },
  { form: 'kilo', meaning: 'thousand', minRem: 3 },
  { form: 'male', meaning: 'bad, ill', minRem: 3 },
  { form: 'mega', meaning: 'great, million', minRem: 3 },
  { form: 'meso', meaning: 'middle', minRem: 3 },
  { form: 'meta', meaning: 'across, beyond, change', minRem: 3 },
  { form: 'mono', meaning: 'one, single', minRem: 3 },
  { form: 'nano', meaning: 'dwarf, billionth', minRem: 3 },
  { form: 'octo', meaning: 'eight', minRem: 3 },
  { form: 'octa', meaning: 'eight', minRem: 3 },
  { form: 'omni', meaning: 'all, every', minRem: 3 },
  { form: 'over', meaning: 'above, excessive', minRem: 3 },
  { form: 'para', meaning: 'beside, beyond', minRem: 3 },
  { form: 'peri', meaning: 'around, near', minRem: 3 },
  { form: 'poly', meaning: 'many', minRem: 3 },
  { form: 'post', meaning: 'after, behind', minRem: 3 },
  { form: 'pyro', meaning: 'fire, heat', minRem: 3 },
  { form: 'self', meaning: 'of or by oneself', minRem: 3 },
  { form: 'semi', meaning: 'half, partly', minRem: 3 },
  { form: 'tele', meaning: 'far, distant', minRem: 3 },
  { form: 'theo', meaning: 'god, divine', minRem: 3 },
  { form: 'vice', meaning: 'in place of, deputy', minRem: 3 },
  { form: 'xeno', meaning: 'foreign, stranger', minRem: 3 },
  { form: 'allo', meaning: 'other, different', minRem: 3 },
  { form: 'bio', meaning: 'life, living', minRem: 3 },
  { form: 'eco', meaning: 'house, environment', minRem: 3 },
  { form: 'exo', meaning: 'outside, outer', minRem: 3 },
  { form: 'geo', meaning: 'earth', minRem: 3 },
  { form: 'iso', meaning: 'equal, same', minRem: 3 },
  { form: 'neo', meaning: 'new, recent', minRem: 3 },
  { form: 'pan', meaning: 'all, every', minRem: 3 },
  { form: 'tri', meaning: 'three', minRem: 3 },
  { form: 'uni', meaning: 'one, single', minRem: 3 },
  { form: 'dys', meaning: 'bad, difficult, impaired', minRem: 3 },
  { form: 'mid', meaning: 'middle', minRem: 3 },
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
  { form: 'sur', meaning: 'over, above', minRem: 4, strict: true },
  { form: 'sym', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'syn', meaning: 'together, with', minRem: 3, strict: true },
  { form: 'ab', meaning: 'away from', minRem: 4, strict: true },
  { form: 'ad', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'be', meaning: 'thoroughly, to make', minRem: 4, strict: true },
  { form: 'bi', meaning: 'two, twice', minRem: 4, strict: true },
  { form: 'co', meaning: 'together, jointly', minRem: 4, strict: true },
  { form: 'de', meaning: 'down, off, away', minRem: 4, strict: true },
  { form: 'di', meaning: 'two, apart', minRem: 4, strict: true },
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
  { form: 'sexual', meaning: 'relating to sex or attraction', minRem: 3 },
  { form: 'sphere', meaning: 'globe, realm', minRem: 3 },
  { form: 'stasis', meaning: 'standing, stability', minRem: 3 },
  { form: 'plasty', meaning: 'molding, repair', minRem: 3 },
  { form: 'logist', meaning: 'specialist, scholar of', minRem: 3 },
  { form: 'itude', meaning: 'state or quality of', minRem: 3 },
  { form: 'ology', meaning: 'study or science of', minRem: 3 },
  { form: 'graphy', meaning: 'writing or recording', minRem: 3 },
  { form: 'phobia', meaning: 'fear or aversion', minRem: 3 },
  { form: 'phile', meaning: 'lover or enthusiast of', minRem: 3 },
  { form: 'pathy', meaning: 'feeling or disease', minRem: 3 },
  { form: 'scopy', meaning: 'visual examination', minRem: 3 },
  { form: 'mancy', meaning: 'divination by', minRem: 3 },
  { form: 'latry', meaning: 'worship of', minRem: 3 },
  { form: 'archy', meaning: 'rule or government', minRem: 3 },
  { form: 'meter', meaning: 'measuring instrument', minRem: 3 },
  { form: 'metry', meaning: 'measurement of', minRem: 3 },
  { form: 'morph', meaning: 'form or shape', minRem: 3 },
  { form: 'esque', meaning: 'in the style of', minRem: 3 },
  { form: 'proof', meaning: 'resistant to', minRem: 3 },
  { form: 'ation', meaning: 'act or process of', minRem: 3 },
  { form: 'ition', meaning: 'act or state of', minRem: 3 },
  { form: 'cracy', meaning: 'rule or government', minRem: 3 },
  { form: 'scope', meaning: 'instrument for viewing', minRem: 3 },
  { form: 'escent', meaning: 'beginning to become', minRem: 3 },
  { form: 'tropy', meaning: 'turning toward', minRem: 3 },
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
  { form: 'hood', meaning: 'state, condition, group', minRem: 3 },
  { form: 'cide', meaning: 'killer or killing of', minRem: 3 },
  { form: 'gram', meaning: 'written or drawn record', minRem: 3 },
  { form: 'vore', meaning: 'eater of', minRem: 3 },
  { form: 'gamy', meaning: 'marriage, union', minRem: 3 },
  { form: 'geny', meaning: 'origin, production', minRem: 3 },
  { form: 'nomy', meaning: 'system of laws or knowledge', minRem: 3 },
  { form: 'opia', meaning: 'vision, sight', minRem: 3 },
  { form: 'tomy', meaning: 'cutting, incision', minRem: 3 },
  { form: 'like', meaning: 'resembling, characteristic of', minRem: 3 },
  { form: 'wise', meaning: 'in the manner or direction of', minRem: 3 },
  { form: 'ette', meaning: 'small, diminutive', minRem: 3 },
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
  { form: 'dom', meaning: 'realm, state, condition', minRem: 3 },
  { form: 'nym', meaning: 'name, word', minRem: 3 },
  { form: 'gen', meaning: 'that which produces', minRem: 3 },
  { form: 'ier', meaning: 'one associated with', minRem: 3, strict: true },
  { form: 'eer', meaning: 'one concerned with', minRem: 3, strict: true },
  { form: 'ant', meaning: 'performing or being', minRem: 3, strict: true },
  { form: 'ent', meaning: 'performing or being', minRem: 3, strict: true },
  { form: 'ate', meaning: 'to make or having', minRem: 3, strict: true },
  { form: 'ful', meaning: 'full of', minRem: 3 },
  { form: 'ous', meaning: 'full of, having', minRem: 3 },
  { form: 'ish', meaning: 'somewhat, like', minRem: 3 },
  { form: 'oid', meaning: 'resembling', minRem: 3 },
  { form: 'ure', meaning: 'act, process, result', minRem: 3, strict: true },
  { form: 'ing', meaning: 'action, process, or quality of', minRem: 3 },
  { form: 'age', meaning: 'collection, act, or state', minRem: 3, strict: true },
  { form: 'al', meaning: 'relating to', minRem: 4, strict: true },
  { form: 'ic', meaning: 'pertaining to', minRem: 4, strict: true },
  { form: 'ly', meaning: 'in a manner of', minRem: 4 },
  { form: 'ed', meaning: 'having, characterized by', minRem: 4, strict: true },
  { form: 'er', meaning: 'one who, or more', minRem: 4, strict: true },
  { form: 'or', meaning: 'one who performs', minRem: 4, strict: true },
  { form: 'y', meaning: 'characterized by, state of', minRem: 4, strict: true },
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
  homophobia: [
    { text: 'homo', kind: 'root', meaning: 'short for homosexual (Greek homos, “same”)' },
    { text: 'phobia', kind: 'suffix', meaning: 'fear or aversion (Greek phobos)' },
  ],
  cavalier: [
    { text: 'caval', kind: 'root', meaning: 'horse (Late Latin caballus)' },
    { text: 'ier', kind: 'suffix', meaning: 'one who, mounted soldier (Romance -ārius)' },
  ],
  cogent: [
    { text: 'cog', kind: 'root', meaning: 'to drive together, compel (Latin cōgere = co- + agere)' },
    { text: 'ent', kind: 'suffix', meaning: 'performing or characterized by' },
  ],
};

function stripDiacriticsLower(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/gi, '')
    .toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extract an explicit parenthetical gloss directly attached to a morpheme in Wiktionary's
 * etymology text, e.g. `homo- (“same”) + sexual (“relating to sex or sexuality”)`.
 */
function extractGlossFromEtymologyText(etymologyText: string | undefined, form: string): string | undefined {
  if (!etymologyText || form.length < 2) return undefined;
  const escaped = escapeRegExp(form);
  // Match `form- (“gloss”)`, `-form (“gloss”)`, or `form (translit, “gloss”)`
  const re = new RegExp(
    `(?:^|[\\s,+(/“"'])-?${escaped}-?\\s*\\((?:[^()“"']{0,32},\\s*)?[“"']([^”"')]{2,64})[”"']\\)`,
    'i'
  );
  const m = etymologyText.match(re);
  if (m && m[1]) {
    const cleaned = m[1].trim().replace(/\s+/g, ' ');
    if (cleaned.length >= 2) return cleaned;
  }
  return undefined;
}

/**
 * Extract explicit English affix/compound formulas from Wiktionary's prose etymology when
 * structured `morphemes` was not emitted, e.g.:
 *   "From satisfy + -ing." -> ["satisfy", "-ing"]
 *   "From astro- + physics." -> ["astro-", "physics"]
 *   "From chronological + -ly." -> ["chronological", "-ly"]
 * Only accepts splits whose spelling actually reconciles with the English word.
 */
function extractProseMorphemesFromEtymology(word: string, etymologyText: string | undefined): string[] | null {
  if (!etymologyText) return null;
  const m = etymologyText.match(
    /(?:^|\.\s+)(?:From|Equivalent to)\s+([a-zA-Z]+-?)\s*\+\s*(-?[a-zA-Z]+)(?=[\s.,;)(]|$)/i
  );
  if (!m) return null;
  const rawA = m[1].toLowerCase();
  const rawB = m[2].toLowerCase();
  const a = rawA.replace(/-/g, '');
  const b = rawB.replace(/-/g, '');
  if (a.length < 2 || b.length < 1) return null;

  // Reject prose noise like "arms + possibly"
  if (!rawA.endsWith('-') && !rawB.startsWith('-')) {
    return a + b === word ? [rawA, rawB] : null;
  }

  // Verify prefix split: word starts with a and remainder matches b (or near-match)
  if (rawA.endsWith('-') && word.startsWith(a) && word.length - a.length >= 3) {
    return [rawA, rawB];
  }

  // Verify suffix split: word ends with b and stem is compatible with a (direct, silent-e drop, y->i, double consonant)
  if (rawB.startsWith('-') && word.endsWith(b) && word.length - b.length >= 3) {
    const stem = word.slice(0, word.length - b.length);
    const compatible =
      stem === a ||
      (a.endsWith('e') && stem === a.slice(0, -1)) ||
      (a.endsWith('y') && stem === `${a.slice(0, -1)}i`) ||
      (stem.length === a.length + 1 && stem.startsWith(a) && stem[stem.length - 1] === a[a.length - 1]) ||
      (a.endsWith('le') && stem === a.slice(0, -2));
    if (compatible) {
      return [rawA, rawB];
    }
  }

  return null;
}

/**
 * Only attach a root hint when the word has a single unambiguous root lineage
 * or an explicit inline gloss in Wiktionary's etymology text.
 */
function findVerifiedRootHint(dossier: WordDossier, coreText: string): string | undefined {
  // 1. Prefer an explicit inline Wiktionary gloss for this exact morpheme (e.g. `sexual (“relating to sex or sexuality”)`)
  const inlineGloss = extractGlossFromEtymologyText(dossier.etymologyText, coreText);
  if (inlineGloss) {
    return inlineGloss;
  }

  // 2. Check our combining-form / suffix lexicon in case a combining form stayed as core (e.g. "-sexual", "-phobia")
  const suffixDef = SUFFIXES.find((s) => s.form === coreText);
  if (suffixDef) {
    return suffixDef.meaning;
  }

  // 3. Check unambiguous root lineage
  const pieSteps = dossier.lineage.filter((l) => l.lang === 'ine-pro');
  if (pieSteps.length > 1) {
    // Multi-root compound: only match a lineage step whose form clearly shares the stem
    const cleanCore = stripDiacriticsLower(coreText);
    if (cleanCore.length >= 3) {
      const matched = dossier.lineage.find((l) => {
        if (!l.meaning || l.meaning.endsWith(' root')) return false;
        const lf = stripDiacriticsLower(l.form);
        return lf.startsWith(cleanCore.slice(0, 3)) || cleanCore.startsWith(lf.slice(0, 3));
      });
      if (matched) return `${matched.meaning} (${matched.langName} ${matched.form})`;
    }
    return undefined;
  }

  const firstMeaning = dossier.lineage.find((l) => l.meaning && !l.meaning.endsWith(' root'));
  if (firstMeaning) {
    return `${firstMeaning.meaning} (${firstMeaning.langName} ${firstMeaning.form})`;
  }
  return undefined;
}

/**
 * Segment an English word into color-coded morphemes (prefix, root, suffix).
 * Only splits using authoritative hand-verified anatomies or explicit Wiktionary
 * affix/compound formulas — never guesses splits heuristically.
 */
export function analyzeWordMorphemes(dossier: WordDossier): MorphemePart[] | null {
  const w = dossier.word.toLowerCase();
  if (CURATED_ANATOMIES[w]) {
    return CURATED_ANATOMIES[w];
  }

  if (w.length < 5 || !/^[a-z]+$/.test(w)) {
    return null;
  }

  // Use structured Wiktionary morphemes first, or fall back to explicit prose formulas ("From satisfy + -ing.")
  const rawMorphemes =
    dossier.morphemes && dossier.morphemes.length >= 2
      ? dossier.morphemes
      : extractProseMorphemesFromEtymology(w, dossier.etymologyText);

  if (!rawMorphemes || rawMorphemes.length < 2) {
    return null;
  }

  // Clean any legacy Wiktionary template modifiers (e.g. "homo-<t:...>")
  const cleanedMorphemes = rawMorphemes
    .map((m) => m.replace(/<.*$/, '').replace(/>.*$/, '').trim().toLowerCase())
    .filter((m) => /^[a-z-]+$/.test(m) && m.replace(/-/g, '').length >= 1);

  if (cleanedMorphemes.length < 2) {
    return null;
  }

  let matchedPrefix: { text: string; meaning?: string } | null = null;
  let matchedSuffix: { text: string; meaning?: string } | null = null;
  let core = w;

  const first = cleanedMorphemes[0];
  const last = cleanedMorphemes[cleanedMorphemes.length - 1];

  if (first.endsWith('-')) {
    const pClean = first.replace(/-+$/g, '');
    if (pClean.length >= 2 && core.startsWith(pClean) && core.length - pClean.length >= 3) {
      const def = PREFIXES.find((p) => p.form === pClean);
      const inline = extractGlossFromEtymologyText(dossier.etymologyText, pClean);
      matchedPrefix = { text: pClean, meaning: inline || def?.meaning };
      core = core.slice(pClean.length);
    }
  }

  if (last.startsWith('-')) {
    const sClean = last.replace(/^-+/g, '');
    if (sClean.length >= 1 && core.endsWith(sClean) && core.length - sClean.length >= 3) {
      const def = SUFFIXES.find((s) => s.form === sClean);
      const inline = extractGlossFromEtymologyText(dossier.etymologyText, sClean);
      matchedSuffix = { text: sClean, meaning: inline || def?.meaning };
      core = core.slice(0, core.length - sClean.length);
    }
  }

  // Handle clean 2-part compounds from Wiktionary (e.g. ["break", "water"])
  if (!matchedPrefix && !matchedSuffix && cleanedMorphemes.length === 2) {
    const a = cleanedMorphemes[0].replace(/-/g, '');
    const b = cleanedMorphemes[1].replace(/-/g, '');
    if (a + b === w && a.length >= 2 && b.length >= 2) {
      const pDef = PREFIXES.find((p) => p.form === a);
      const sDef = SUFFIXES.find((s) => s.form === b);
      const aGloss = extractGlossFromEtymologyText(dossier.etymologyText, a);
      const bGloss = extractGlossFromEtymologyText(dossier.etymologyText, b);
      return [
        { text: a, kind: pDef ? 'prefix' : 'root', meaning: aGloss || pDef?.meaning },
        { text: b, kind: sDef ? 'suffix' : 'root', meaning: bGloss || sDef?.meaning },
      ];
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
    parts.push({ text: core, kind: 'root', meaning: findVerifiedRootHint(dossier, core) });
  }
  if (matchedSuffix) {
    parts.push({ text: matchedSuffix.text, kind: 'suffix', meaning: matchedSuffix.meaning });
  }

  return parts.length >= 2 ? parts : null;
}
