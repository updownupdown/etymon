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
  { form: 'oc', meaning: 'against, toward', minRem: 4, strict: true },
  { form: 'of', meaning: 'against, toward', minRem: 4, strict: true },
  { form: 'op', meaning: 'against, toward', minRem: 4, strict: true },
  { form: 'ac', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'af', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'ag', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'al', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'ap', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'ar', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'as', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'at', meaning: 'toward, to', minRem: 4, strict: true },
  { form: 'ef', meaning: 'out, out of', minRem: 4, strict: true },
  { form: 'ec', meaning: 'out, out of', minRem: 4, strict: true },
  { form: 'suc', meaning: 'under, from below', minRem: 4, strict: true },
  { form: 'suf', meaning: 'under, from below', minRem: 4, strict: true },
  { form: 'sug', meaning: 'under, from below', minRem: 4, strict: true },
  { form: 'sup', meaning: 'under, from below', minRem: 4, strict: true },
  { form: 'sus', meaning: 'under, up from below', minRem: 4, strict: true },
  { form: 'syl', meaning: 'together, with', minRem: 4, strict: true },
  { form: 'sys', meaning: 'together, with', minRem: 4, strict: true },
  { form: 'apo', meaning: 'away from, off', minRem: 4, strict: true },
  { form: 'cata', meaning: 'down, completely', minRem: 3, strict: true },
  { form: 'ecto', meaning: 'outside, outer', minRem: 3 },
  { form: 'philo', meaning: 'loving, fond of', minRem: 3 },
  { form: 'phil', meaning: 'loving, fond of', minRem: 4, strict: true },
  { form: 'miso', meaning: 'hating, averse to', minRem: 3 },
  { form: 're', meaning: 'again, back', minRem: 4, strict: true },
  { form: 'vaso', meaning: 'vessel, duct', minRem: 3 },
  { form: 'glyco', meaning: 'sweet, sugar', minRem: 3 },
  { form: 'haemo', meaning: 'blood', minRem: 3 },
  { form: 'chromo', meaning: 'color', minRem: 3 },
  { form: 'helio', meaning: 'sun', minRem: 3 },
  { form: 'litho', meaning: 'stone', minRem: 3 },
  { form: 'hepato', meaning: 'liver', minRem: 3 },
  { form: 'nephro', meaning: 'kidney', minRem: 3 },
  { form: 'pulmo', meaning: 'lung', minRem: 3 },
  { form: 'entero', meaning: 'intestine', minRem: 3 },
  { form: 'myo', meaning: 'muscle', minRem: 3 },
  { form: 'zoo', meaning: 'animal, living being', minRem: 3 },
  { form: 'un', meaning: 'not, reverse', minRem: 3 },
];

const SUFFIXES: AffixDef[] = [
  { form: 'graphical', meaning: 'relating to writing or drawing', minRem: 3 },
  { form: 'logical', meaning: 'relating to the study or reason of', minRem: 3 },
  { form: 'morphism', meaning: 'having the form or state of', minRem: 3 },
  { form: 'iferous', meaning: 'bearing, producing', minRem: 3 },
  { form: 'ivorous', meaning: 'feeding upon', minRem: 3 },
  { form: 'onymous', meaning: 'having a name of', minRem: 3 },
  { form: 'loquent', meaning: 'speaking in a manner', minRem: 3 },
  { form: 'graphic', meaning: 'written, drawn, vivid', minRem: 3 },
  { form: 'morphic', meaning: 'having the shape of', minRem: 3 },
  { form: 'philic', meaning: 'attracted to, loving', minRem: 3 },
  { form: 'philia', meaning: 'fondness or affinity for', minRem: 3 },
  { form: 'phobic', meaning: 'fearing or repelling', minRem: 3 },
  { form: 'pathic', meaning: 'relating to feeling or disease', minRem: 3 },
  { form: 'cratic', meaning: 'relating to rule by', minRem: 3 },
  { form: 'metric', meaning: 'relating to measurement', minRem: 3 },
  { form: 'nomous', meaning: 'governed by law or custom', minRem: 3 },
  { form: 'ferous', meaning: 'bearing, yielding', minRem: 3 },
  { form: 'vorous', meaning: 'devouring, eating', minRem: 3 },
  { form: 'acious', meaning: 'inclined to, full of', minRem: 3 },
  { form: 'itious', meaning: 'characterized by', minRem: 3 },
  { form: 'atious', meaning: 'tending toward', minRem: 3 },
  { form: 'icity', meaning: 'state or quality of', minRem: 3 },
  { form: 'sexual', meaning: 'relating to sex or attraction', minRem: 3 },
  { form: 'sphere', meaning: 'globe, realm', minRem: 3 },
  { form: 'stasis', meaning: 'standing, stability', minRem: 3 },
  { form: 'plasty', meaning: 'molding, repair', minRem: 3 },
  { form: 'logist', meaning: 'specialist, scholar of', minRem: 3 },
  { form: 'itude', meaning: 'state or quality of', minRem: 3 },
  { form: 'ology', meaning: 'study or science of', minRem: 3 },
  { form: 'graphy', meaning: 'writing or recording', minRem: 3 },
  { form: 'phobia', meaning: 'fear or aversion', minRem: 3 },
  { form: 'phobe', meaning: 'one who fears or avoids', minRem: 3 },
  { form: 'phile', meaning: 'lover or enthusiast of', minRem: 3 },
  { form: 'pathy', meaning: 'feeling or disease', minRem: 3 },
  { form: 'scopy', meaning: 'visual examination', minRem: 3 },
  { form: 'mancy', meaning: 'divination by', minRem: 3 },
  { form: 'latry', meaning: 'worship of', minRem: 3 },
  { form: 'archy', meaning: 'rule or government', minRem: 3 },
  { form: 'meter', meaning: 'measuring instrument', minRem: 3 },
  { form: 'metry', meaning: 'measurement of', minRem: 3 },
  { form: 'morph', meaning: 'form or shape', minRem: 3 },
  { form: 'logue', meaning: 'speech, discourse, account', minRem: 3 },
  { form: 'graph', meaning: 'something written or instrument recording', minRem: 3 },
  { form: 'loquy', meaning: 'manner of speaking', minRem: 3 },
  { form: 'pedia', meaning: 'learning, instruction', minRem: 3 },
  { form: 'gogue', meaning: 'leader, guide', minRem: 3 },
  { form: 'lysis', meaning: 'loosening, dissolving', minRem: 3 },
  { form: 'lytic', meaning: 'loosening, breaking down', minRem: 3 },
  { form: 'algia', meaning: 'pain', minRem: 3 },
  { form: 'fugal', meaning: 'fleeing or driving away from', minRem: 3 },
  { form: 'nomic', meaning: 'relating to law or management of', minRem: 3 },
  { form: 'esque', meaning: 'in the style of', minRem: 3 },
  { form: 'proof', meaning: 'resistant to', minRem: 3 },
  { form: 'ation', meaning: 'act or process of', minRem: 3 },
  { form: 'ition', meaning: 'act or state of', minRem: 3 },
  { form: 'cracy', meaning: 'rule or government', minRem: 3 },
  { form: 'scope', meaning: 'instrument for viewing', minRem: 3 },
  { form: 'escent', meaning: 'beginning to become', minRem: 3 },
  { form: 'tropy', meaning: 'turning toward', minRem: 3 },
  { form: 'logy', meaning: 'study, speech, or account of', minRem: 3 },
  { form: 'onym', meaning: 'name, word', minRem: 3 },
  { form: 'crat', meaning: 'advocate or member of rule by', minRem: 3 },
  { form: 'fuge', meaning: 'that which flees or expels', minRem: 3 },
  { form: 'osis', meaning: 'process, state, or condition', minRem: 3, strict: true },
  { form: 'itis', meaning: 'inflammation of', minRem: 3, strict: true },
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
  { form: 'ine', meaning: 'of or resembling', minRem: 3, strict: true },
  { form: 'ite', meaning: 'native, follower, or mineral of', minRem: 3, strict: true },
  { form: 'ian', meaning: 'belonging to, specialist in', minRem: 3, strict: true },
  { form: 'ean', meaning: 'belonging to, relating to', minRem: 3, strict: true },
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
  { form: 'ion', meaning: 'act, process, or state of', minRem: 3, strict: true },
  { form: 'man', meaning: 'person, practitioner', minRem: 3, strict: true },
  { form: 'al', meaning: 'relating to', minRem: 4, strict: true },
  { form: 'ic', meaning: 'pertaining to', minRem: 4, strict: true },
  { form: 'in', meaning: 'chemical or substance derived from', minRem: 4, strict: true },
  { form: 'ly', meaning: 'in a manner of', minRem: 4 },
  { form: 'ed', meaning: 'having, characterized by', minRem: 4, strict: true },
  { form: 'er', meaning: 'one who, or more', minRem: 4, strict: true },
  { form: 'or', meaning: 'one who performs', minRem: 4, strict: true },
  { form: 'worthy', meaning: 'deserving of, fit for', minRem: 3 },
  { form: 'scape', meaning: 'view, expanse, scene', minRem: 3 },
  { form: 'craft', meaning: 'skill, art, vessel', minRem: 3 },
  { form: 'work', meaning: 'labor, creation, structure', minRem: 3 },
  { form: 'fold', meaning: 'multiplied by, having parts', minRem: 3 },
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
    { text: 'ep', kind: 'prefix', meaning: 'upon, for (Greek epi-)' },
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

function cleanGloss(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let s = raw.trim().replace(/\s+/g, ' ');
  // Keep first clause if very long with semicolons
  if (s.length > 48 && s.includes(';')) {
    s = s.split(';')[0].trim();
  }
  if (s.length > 56 && s.includes(',')) {
    const parts = s.split(',').map((p) => p.trim());
    s = parts.slice(0, 2).join(', ');
  }
  return s.length >= 2 ? s : undefined;
}

/**
 * Extract an explicit parenthetical gloss directly attached to a morpheme in Wiktionary's
 * etymology text, e.g. `homo- (“same”) + sexual (“relating to sex or sexuality”)`,
 * or a closely matching classical stem like `skeletós, “dried up, withered, dried body”`.
 */
function extractGlossFromEtymologyText(etymologyText: string | undefined, form: string): string | undefined {
  if (!etymologyText || form.length < 2) return undefined;
  const escaped = escapeRegExp(form);
  // 1. Direct match: `form- (“gloss”)`, `-form (“gloss”)`, or `form (translit, “gloss”)`
  const re = new RegExp(
    `(?:^|[\\s,+(/“"'])-?${escaped}-?\\s*\\((?:[^()“"']{0,36},\\s*)?[“"']([^”"')]{2,72})[”"']\\)`,
    'i'
  );
  const m = etymologyText.match(re);
  if (m && m[1]) {
    return cleanGloss(m[1]);
  }

  // 2. Prefix stem match on transliterated Greek/Latin forms inside parentheses,
  // e.g. `σκελετός (skeletós, “dried up, withered, dried body...”)` for stem `skelet`
  const stem = stripDiacriticsLower(form);
  if (stem.length >= 4) {
    const stemKey = stem.slice(0, Math.min(stem.length, 5));
    const pairRx = /([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)\s*(?:,\s*[“"']|\(\s*(?:[^()“"']{0,32},\s*)?[“"'])([^”"')]{2,72})[”"']/g;
    let pm: RegExpExecArray | null;
    while ((pm = pairRx.exec(etymologyText)) !== null) {
      const cand = stripDiacriticsLower(pm[1]);
      if (cand.length >= 4 && (cand.startsWith(stemKey) || stem.startsWith(cand.slice(0, 4)))) {
        const g = cleanGloss(pm[2]);
        if (g && g.toLowerCase() !== form.toLowerCase()) {
          return g;
        }
      }
    }
  }

  return undefined;
}

/**
 * Check whether a word's stem before a suffix is morphologically compatible with a base word `a`
 * (covering direct match, silent-e drop, y->i, double consonant, -le drop, and classical noun
 * stem alternations like skeleton->skelet, cranium->crani, phenomenon->phenomen, larynx->laryng,
 * matrix->matric, synthesis->synthet, drama->dramat).
 */
function isCompatibleStem(stem: string, a: string): boolean {
  if (stem === a) return true;
  if (a.endsWith('e') && stem === a.slice(0, -1)) return true;
  if (a.endsWith('y') && stem === `${a.slice(0, -1)}i`) return true;
  if (stem.length === a.length + 1 && stem.startsWith(a) && stem[stem.length - 1] === a[a.length - 1]) return true;
  if (a.endsWith('le') && (stem === a.slice(0, -2) || stem === `${a.slice(0, -2)}il`)) return true;
  // Latinate -ate -> -at (compensate + -ory -> compensat + ory)
  if (a.endsWith('ate') && stem === a.slice(0, -1)) return true;
  // Classical noun stem stripping: -on, -um, -us, -is, -os, -a, -es, -en (e.g. skeleton -> skelet)
  const stripped = a.replace(/(?:on|um|us|is|os|es|en|a)$/, '');
  if (stripped.length >= 3 && (stem === stripped || stem === `${stripped}e` || stem === `${stripped}i` || stem === `${stripped}o`)) {
    return true;
  }
  // Greek/Latin -x -> -c / -g (e.g. larynx -> laryng/larynge, matrix -> matric)
  if (a.endsWith('x')) {
    const base = a.slice(0, -1);
    if (base.length >= 3 && (stem === `${base}c` || stem === `${base}g` || stem === `${base}ge` || stem === `${base}gi`)) {
      return true;
    }
  }
  // Greek -sis -> -t (synthesis -> synthet), -ma -> -mat (drama -> dramat)
  if (a.endsWith('sis') && stem === `${a.slice(0, -3)}t`) return true;
  if (a.endsWith('ma') && stem === `${a}t`) return true;
  return false;
}

/**
 * Extract explicit English affix/compound formulas from Wiktionary's prose etymology when
 * structured `morphemes` was not emitted, e.g.:
 *   "From satisfy + -ing." -> ["satisfy", "-ing"]
 *   "From skeleton + -al." -> ["skeleton", "-al"]
 *   "By surface analysis, compatible + -ity." -> ["compatible", "-ity"]
 *   "From French banalité, from banal, equivalent to banal + -ity." -> ["banal", "-ity"]
 * Only accepts splits whose spelling actually reconciles with the English word.
 */
function extractProseMorphemesFromEtymology(word: string, etymologyText: string | undefined): string[] | null {
  if (!etymologyText) return null;
  const patterns = [
    /(?:^|[.;]\s+)(?:(?:Derived|Formed)\s+from|From|Equivalent to)\s+(?:(?:New|Late|Medieval)\s+Latin\s+|Middle\s+English\s+)?([a-zA-Z]+-?)(?:\s*\([^)]{1,60}\))?\s*\+\s*(-?[a-zA-Z]+)(?=[\s.,;)(]|$)/i,
    /\bBy\s+surface\s+analysis,\s+([a-zA-Z]+-?)(?:\s*\([^)]{1,60}\))?\s*\+\s*(-?[a-zA-Z]+)(?=[\s.,;)(]|$)/i,
    /,\s*equivalent\s+to\s+([a-zA-Z]+-?)(?:\s*\([^)]{1,60}\))?\s*\+\s*(-?[a-zA-Z]+)(?=[\s.,;)(]|$)/i,
  ];

  for (const rx of patterns) {
    const m = etymologyText.match(rx);
    if (!m) continue;
    const rawA = m[1].toLowerCase();
    const rawB = m[2].toLowerCase();
    const a = rawA.replace(/-/g, '');
    const b = rawB.replace(/-/g, '');
    if (a.length < 2 || b.length < 1) continue;

    // Reject prose noise like "arms + possibly"
    if (!rawA.endsWith('-') && !rawB.startsWith('-')) {
      if (a + b === word) return [rawA, rawB];
      continue;
    }

    // Verify prefix split: word starts with a and remainder matches b (or near-match)
    if (rawA.endsWith('-') && word.startsWith(a) && word.length - a.length >= 3) {
      return [rawA, rawB];
    }

    // Verify suffix split: word ends with b and stem is compatible with a
    if (rawB.startsWith('-') && word.endsWith(b) && word.length - b.length >= 3) {
      const stem = word.slice(0, word.length - b.length);
      if (isCompatibleStem(stem, a)) {
        return [rawA, rawB];
      }
    }
  }

  return null;
}

/**
 * If a word's Wiktionary etymology explicitly derives it from an English base word + affix
 * (e.g. "From satisfy + -ing.", "From skeleton + -al.", or "Derived from New Latin laryngeus + -al, from larynx"),
 * return that base word ID so we can follow the chain offline through our local lexicon shards.
 */
export function extractEnglishBaseWord(dossier: WordDossier): string | null {
  const w = dossier.word.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CURATED_ANATOMIES, w) || w.length < 5 || !/^[a-z]+$/.test(w)) return null;

  const rawMorphemes =
    dossier.morphemes && dossier.morphemes.length >= 2
      ? dossier.morphemes
      : extractProseMorphemesFromEtymology(w, dossier.etymologyText);

  if (!rawMorphemes || rawMorphemes.length !== 2) return null;

  const cleaned = rawMorphemes
    .map((m) => m.replace(/<.*$/, '').replace(/>.*$/, '').trim().toLowerCase())
    .filter((m) => /^[a-z-]+$/.test(m));
  if (cleaned.length !== 2) return null;

  const [first, second] = cleaned;
  // Base + suffix (e.g. ["satisfy", "-ing"], ["skeleton", "-al"], or ["laryngeus", "-al"])
  if (!first.startsWith('-') && !first.endsWith('-') && second.startsWith('-') && first.length >= 3 && first !== w) {
    // If the first morpheme looks like a New Latin stem (e.g. laryngeus) and prose names `from larynx`, prefer larynx
    if (dossier.etymologyText && /(?:eus|ius|icus|alis|aris|atus|osus|ivus)$/.test(first)) {
      const inner = dossier.etymologyText.match(/,\s*from\s+([a-z]{3,18})(?=[\s.,;)(]|$)/i);
      if (inner && inner[1]) {
        const cand = inner[1].toLowerCase();
        if (cand !== w && cand.slice(0, 3) === first.slice(0, 3)) {
          return cand;
        }
      }
    }
    return first;
  }
  // Prefix + base (e.g. ["un-", "satisfying"])
  if (first.endsWith('-') && !second.startsWith('-') && !second.endsWith('-') && second.length >= 3 && second !== w) {
    return second;
  }
  return null;
}

function formatClassicalMeaning(gloss: string | undefined, form: string, langLabel?: string): string | undefined {
  const g = cleanGloss(gloss);
  const cleanForm = form.trim();
  if (g && langLabel) return `${g} (${langLabel} ${cleanForm})`;
  if (g) return `${g} (${cleanForm})`;
  return undefined;
}

const LATIN_FACIO_FORMS = new Set(['facio', 'facere', 'fico', 'ficare', 'ficens', 'ficiens', 'factus', 'factor']);
const CLASSICAL_SUFFIX_CANDIDATES = [
  'acious', 'itious', 'atious', 'ation', 'ition', 'ical', 'ious', 'eous', 'uous',
  'able', 'ible', 'ment', 'ance', 'ence', 'tion', 'sion', 'ity', 'ety', 'ive',
  'ory', 'ary', 'ize', 'ise', 'ify', 'fy', 'ist', 'ism', 'ant', 'ent', 'ate',
  'ous', 'ure', 'ing', 'age', 'ier', 'eer', 'al', 'ic', 'ar', 'id', 'il', 'ile',
  'or', 'er', 'ed', 'ia', 'y',
];

function matchStemPrefix(word: string, rawClassicalForm: string): string | null {
  const norm = stripDiacriticsLower(rawClassicalForm);
  if (norm.length < 3) return null;

  // Exact prefix of word matching norm (e.g. "satis" in "satisfy", "bene" in "benefactor")
  if (word.startsWith(norm) && word.length - norm.length >= 2) {
    return norm;
  }
  // Latin -x -> -c stem alternation (e.g. pāx -> pac- in pacify)
  if (norm.endsWith('x')) {
    const cStem = `${norm.slice(0, -1)}c`;
    if (word.startsWith(cStem) && word.length - cStem.length >= 2) {
      return cStem;
    }
  }
  // Strip common Latin/Greek nominative endings (-us, -um, -a, -es, -is, -os, -on, -o, -e, -er)
  const strippedBases = [
    norm.replace(/(?:us|um|es|is|os|on|ae|er)$/, ''),
    norm.replace(/[aeiou]$/, ''),
  ].filter((b) => b.length >= 3);

  for (const base of strippedBases) {
    // Linking vowel -i- or -o- (e.g. bellum -> belli-, magnus -> magni-)
    if (word.startsWith(`${base}i`) && word.length - (base.length + 1) >= 2) {
      // Only leave 'i' with the second part for '-ify' verbs (clar + ify vs belli + ger, magni + fic + ent)
      const afterBase = word.slice(base.length);
      if (afterBase === 'ify') {
        return base;
      }
      return `${base}i`;
    }
    if (word.startsWith(`${base}o`) && word.length - (base.length + 1) >= 2) {
      return `${base}o`;
    }
    if (word.startsWith(base) && word.length - base.length >= 2) {
      return base;
    }
  }

  // Fallback: longest shared prefix >= 3 chars
  let shared = 0;
  while (shared < word.length && shared < norm.length && word[shared] === norm[shared]) {
    shared++;
  }
  if (shared >= 3 && word.length - shared >= 2) {
    return word.slice(0, shared);
  }
  return null;
}

/**
 * Extract classical 2-part compounds or root+suffix formations directly from Wiktionary's
 * prose etymology (e.g. `from satis (“enough, sufficient”) + faciō (“to make; to do”)` or
 * `from faciēs (“form, figure; face”) + -ālis (“-al”)`).
 * Strictly verifies that every extracted part maps cleanly onto the exact spelling of `word`.
 */
function extractClassicalCompoundFromEtymology(
  word: string,
  etymologyText: string | undefined
): MorphemePart[] | null {
  if (!etymologyText || word.length < 5 || !/^[a-z]+$/.test(word)) return null;

  // Detect dominant classical language mentioned before the '+' formula
  const plusIdx = etymologyText.indexOf('+');
  if (plusIdx === -1) return null;
  const beforePlus = etymologyText.slice(0, plusIdx);
  const langMatch = beforePlus.match(
    /(Medieval Latin|Late Latin|Vulgar Latin|Latin|Ancient Greek|Greek|Old French|Middle French|French)\b(?![^.]*\b(?:Latin|Greek|French)\b)/i
  );
  const classicalLang = langMatch ? langMatch[1] : undefined;

  // Pattern: `formA (optional alt, “glossA”) + formB (optional alt or `(from verb (“glossB”))` or “glossB”)`
  const compoundRx =
    /(?:from|of|;)\s+(?:(?:Medieval|Late|Vulgar|Ancient|Old|Middle)\s+)?(?:(?:Latin|Greek|French)\s+)?([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)(?:,\s*[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)?\s*\((?:[^()“"']{0,32},\s*)?[“"']([^”"')]{2,90})[”"']\)\s*\+\s*(-?[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)(?:,\s*[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)?(?:\s*\((?:from\s+([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)\s*\((?:[^()“"']{0,24},\s*)?[“"']([^”"')]{2,90})[”"']\)|(?:[^()“"']{0,32},\s*)?[“"']([^”"')]{2,90})[”"'][^)]*)\))?/i;

  const m = etymologyText.match(compoundRx);
  if (!m) return null;

  const rawA = m[1];
  const glossA = m[2];
  const rawB = m[3];
  const nestedBForm = m[4];
  const nestedBGloss = m[5];
  const directBGloss = m[6];

  const effectiveBForm = nestedBForm || rawB;
  const effectiveBGloss = nestedBGloss || directBGloss;
  const bNorm = stripDiacriticsLower(effectiveBForm);
  const rawBNorm = stripDiacriticsLower(rawB);

  const partA = matchStemPrefix(word, rawA);
  if (!partA) return null;

  const rest = word.slice(partA.length);
  if (rest.length < 2) return null;

  const isPrefixA = rawA.endsWith('-') || Boolean(PREFIXES.find((p) => p.form === partA && p.form.length >= 4));
  const firstPart: MorphemePart = {
    text: partA,
    kind: isPrefixA ? 'prefix' : 'root',
    meaning: formatClassicalMeaning(glossA, rawA, classicalLang),
  };

  // Case 1: Latin faciō / facere / -ficō / -ficēns compound (satisfy, clarify, amplify, pacify, benefactor, magnificent)
  if (LATIN_FACIO_FORMS.has(bNorm) || LATIN_FACIO_FORMS.has(rawBNorm)) {
    const facGloss = effectiveBGloss || 'to make, do';
    const facLabel = formatClassicalMeaning(facGloss, nestedBForm || rawB.replace(/^-/, ''), classicalLang || 'Latin');

    if (rest === 'fy' || rest === 'ify') {
      return [firstPart, { text: rest, kind: 'root', meaning: facLabel }];
    }
    for (const stem of ['fact', 'fic', 'fect', 'fice']) {
      if (rest === stem) {
        return [firstPart, { text: stem, kind: 'root', meaning: facLabel }];
      }
      if (rest.startsWith(stem) && rest.length > stem.length) {
        const tail = rest.slice(stem.length);
        const sDef = SUFFIXES.find((s) => s.form === tail);
        if (sDef || CLASSICAL_SUFFIX_CANDIDATES.includes(tail)) {
          return [
            firstPart,
            { text: stem, kind: 'root', meaning: facLabel },
            { text: tail, kind: 'suffix', meaning: sDef?.meaning },
          ];
        }
      }
    }
  }

  // Case 2: Classical suffix (e.g. `faciēs + -ālis` -> `faci` + `al`)
  if (rawB.startsWith('-') && !nestedBForm) {
    const sDef = SUFFIXES.find((s) => s.form === rest);
    const matchesSuffix =
      rest === rawBNorm ||
      rawBNorm.startsWith(rest) ||
      (effectiveBGloss && effectiveBGloss.toLowerCase().includes(`-${rest}`));
    if (matchesSuffix && (sDef || CLASSICAL_SUFFIX_CANDIDATES.includes(rest))) {
      const meaning =
        sDef?.meaning
          ? `${sDef.meaning}${classicalLang ? ` (${classicalLang} ${rawB})` : ''}`
          : formatClassicalMeaning(effectiveBGloss, rawB, classicalLang);
      return [firstPart, { text: rest, kind: 'suffix', meaning }];
    }
  }

  // Case 3: Classical second root + optional English suffix (e.g. `bellum + -ger (from gerō)` -> `belli` + `ger` + `ent`)
  const bStems = Array.from(
    new Set([
      rawBNorm,
      bNorm,
      bNorm.replace(/(?:us|um|es|is|os|on|ere|are|ire|or)$/, ''),
      bNorm.replace(/[aeiou]$/, ''),
    ])
  ).filter((s) => s.length >= 2);

  for (const bStem of bStems) {
    if (rest === bStem) {
      return [
        firstPart,
        { text: rest, kind: 'root', meaning: formatClassicalMeaning(effectiveBGloss, effectiveBForm, classicalLang) },
      ];
    }
    if (rest.startsWith(bStem) && rest.length > bStem.length) {
      const tail = rest.slice(bStem.length);
      const sDef = SUFFIXES.find((s) => s.form === tail);
      if (sDef || CLASSICAL_SUFFIX_CANDIDATES.includes(tail)) {
        return [
          firstPart,
          { text: bStem, kind: 'root', meaning: formatClassicalMeaning(effectiveBGloss, effectiveBForm, classicalLang) },
          { text: tail, kind: 'suffix', meaning: sDef?.meaning },
        ];
      }
    }
  }

  return null;
}

/**
 * Reconcile a base word's morpheme breakdown with a derived word's stem (allowing exact match,
 * dropped silent-e, or y->i spelling shift on the final segment).
 */
function adaptBasePartsToCore(baseParts: MorphemePart[], core: string): MorphemePart[] | null {
  const joined = baseParts.map((p) => p.text).join('');
  if (joined === core) return baseParts;

  const last = baseParts[baseParts.length - 1];
  const prefixText = baseParts
    .slice(0, -1)
    .map((p) => p.text)
    .join('');

  if (!core.startsWith(prefixText)) return null;
  const newLastText = core.slice(prefixText.length);
  if (newLastText.length < 1) return null;

  const compatible =
    (last.text.endsWith('e') && newLastText === last.text.slice(0, -1)) ||
    (last.text.endsWith('y') && newLastText === `${last.text.slice(0, -1)}i`) ||
    (newLastText.length === last.text.length + 1 &&
      newLastText.startsWith(last.text) &&
      newLastText[newLastText.length - 1] === last.text[last.text.length - 1]);

  if (!compatible) return null;
  return [...baseParts.slice(0, -1), { ...last, text: newLastText }];
}

const OBSCURE_SENSE_TAGS = new Set(['obsolete', 'archaic', 'dialectal', 'historical', 'dated', 'rare', 'slang']);

function conciseBaseSense(baseDossier: WordDossier): string | undefined {
  const senses = baseDossier.senses || [];
  const preferred =
    senses.find((s) => !(s.tags || []).some((t) => OBSCURE_SENSE_TAGS.has(t.toLowerCase()))) ||
    senses[0];
  const raw = preferred?.gloss;
  if (!raw) return undefined;
  let s = raw
    .replace(/\([^)]*\)/g, '')
    .split(';')[0]
    .split('.')[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length > 54) {
    s = `${s.slice(0, 50).replace(/\s+\S*$/, '')}…`;
  }
  if (s.length < 3) return undefined;
  return `${s.charAt(0).toLowerCase()}${s.slice(1)}`;
}

/**
 * Only attach a root hint when the word has a single unambiguous root lineage,
 * an explicit inline gloss in Wiktionary's etymology text, or a verified base word gloss.
 */
function findVerifiedRootHint(dossier: WordDossier, coreText: string, isBaseDossier = false): string | undefined {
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
      if (matched) return `${cleanGloss(matched.meaning) || matched.meaning} (${matched.langName} ${matched.form})`;
    }
    return isBaseDossier ? conciseBaseSense(dossier) : undefined;
  }

  const firstMeaning = dossier.lineage.find((l) => l.meaning && !l.meaning.endsWith(' root'));
  if (firstMeaning) {
    return `${cleanGloss(firstMeaning.meaning) || firstMeaning.meaning} (${firstMeaning.langName} ${firstMeaning.form})`;
  }

  if (isBaseDossier) {
    return conciseBaseSense(dossier);
  }
  return undefined;
}

/**
 * Segment an English word into color-coded morphemes (prefix, root, suffix).
 * Uses hand-verified anatomies, explicit Wiktionary affix/compound formulas,
 * classical Latin/Greek compound formulas, and optional base-word chain resolution
 * (e.g. `satisfying` -> `satisfy` -> `satis` + `fy` + `ing`). Never guesses splits blindly.
 */
export function analyzeWordMorphemes(
  dossier: WordDossier,
  baseDossier?: WordDossier | null
): MorphemePart[] | null {
  const w = dossier.word.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CURATED_ANATOMIES, w)) {
    return CURATED_ANATOMIES[w];
  }

  if (w.length < 5 || !/^[a-z]+$/.test(w)) {
    return null;
  }

  // 1. Use structured Wiktionary morphemes first, or fall back to explicit prose formulas ("From satisfy + -ing.")
  const rawMorphemes =
    dossier.morphemes && dossier.morphemes.length >= 2
      ? dossier.morphemes
      : extractProseMorphemesFromEtymology(w, dossier.etymologyText);

  if (rawMorphemes && rawMorphemes.length >= 2) {
    // Clean any legacy Wiktionary template modifiers (e.g. "homo-<t:...>")
    const cleanedMorphemes = rawMorphemes
      .map((m) => m.replace(/<.*$/, '').replace(/>.*$/, '').trim().toLowerCase())
      .filter((m) => /^[a-z-]+$/.test(m) && m.replace(/-/g, '').length >= 1);

    if (cleanedMorphemes.length >= 2) {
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

      if (matchedPrefix || matchedSuffix) {
        const parts: MorphemePart[] = [];
        if (matchedPrefix) {
          parts.push({ text: matchedPrefix.text, kind: 'prefix', meaning: matchedPrefix.meaning });
        }

        if (core.length > 0) {
          // Follow base-word chain if available (e.g. satisfying -> satisfy -> satis + fy + ing)
          let expandedBase: MorphemePart[] | null = null;
          if (baseDossier && baseDossier.id !== dossier.id) {
            const baseParts = analyzeWordMorphemes(baseDossier);
            if (baseParts && baseParts.length >= 2) {
              expandedBase = adaptBasePartsToCore(baseParts, core);
            }
          }

          if (expandedBase) {
            parts.push(...expandedBase);
          } else {
            const hint =
              findVerifiedRootHint(dossier, core, false) ||
              (baseDossier ? findVerifiedRootHint(baseDossier, core, true) : undefined);
            parts.push({ text: core, kind: 'root', meaning: hint });
          }
        }

        if (matchedSuffix) {
          parts.push({ text: matchedSuffix.text, kind: 'suffix', meaning: matchedSuffix.meaning });
        }

        if (parts.length >= 2 && parts.map((p) => p.text).join('') === w) {
          return parts;
        }
      }
    }
  }

  // 2. Fall back to explicit classical compound / root+suffix formulas inside Wiktionary prose
  const classical = extractClassicalCompoundFromEtymology(w, dossier.etymologyText);
  if (classical && classical.length >= 2 && classical.map((p) => p.text).join('') === w) {
    return classical;
  }

  // 3. Classical bound-stem & lineage-verified prefix + stem (+ suffix) breakdown for borrowed Latin/Greek compounds
  if (w.length >= 6 && (dossier.origin === 'Latin' || dossier.origin === 'Greek' || dossier.origin === 'French')) {
    const lineageSteps = (dossier.lineage || []).filter(
      (l) => l.lang !== 'en' && l.meaning && !l.meaning.endsWith(' root')
    );

    const matchClassicalCore = (core: string): string | undefined => {
      const bound = CLASSICAL_BOUND_STEMS[core];
      if (bound) {
        // Confirm semantic/formal alignment in etymologyText or lineage to prevent homograph false positives
        const etLow = stripDiacriticsLower(dossier.etymologyText || '');
        if (
          bound.clues.some((c) => etLow.includes(c)) ||
          lineageSteps.some((l) => {
            const lf = stripDiacriticsLower(l.form).replace(/^[*+-]+|[-+]+$/g, '');
            return bound.clues.some((c) => lf.includes(c) || (l.meaning || '').toLowerCase().includes(c));
          })
        ) {
          return bound.meaning;
        }
      }
      const lMatch = lineageSteps.find((l) => {
        const lf = stripDiacriticsLower(l.form).replace(/^[*+-]+|[-+]+$/g, '');
        return lf.length >= 3 && lf.startsWith(core.slice(0, 3)) && !lf.startsWith(w.slice(0, 5));
      });
      if (lMatch) {
        return `${cleanGloss(lMatch.meaning) || lMatch.meaning} (${lMatch.langName} ${lMatch.form})`;
      }
      return undefined;
    };

    for (const p of PREFIXES) {
      if (p.form.length < 2 || !w.startsWith(p.form)) continue;
      const afterP = w.slice(p.form.length);
      if (afterP.length < 3) continue;

      if (afterP.length <= 8 && (p.form.length >= 3 || Boolean(CLASSICAL_BOUND_STEMS[afterP]))) {
        const directMeaning = matchClassicalCore(afterP);
        if (directMeaning) {
          return [
            { text: p.form, kind: 'prefix', meaning: p.meaning },
            { text: afterP, kind: 'root', meaning: directMeaning },
          ];
        }
      }

      for (const s of SUFFIXES) {
        if (s.form.length < 2 || !afterP.endsWith(s.form)) continue;
        const core = afterP.slice(0, afterP.length - s.form.length);
        if (core.length < 3) continue;
        if (p.form.length < 3 && !CLASSICAL_BOUND_STEMS[core]) continue;
        const coreMeaning = matchClassicalCore(core);
        if (coreMeaning) {
          return [
            { text: p.form, kind: 'prefix', meaning: p.meaning },
            { text: core, kind: 'root', meaning: coreMeaning },
            { text: s.form, kind: 'suffix', meaning: s.meaning },
          ];
        }
      }
    }
  }

  return null;
}

const CLASSICAL_BOUND_STEMS: Record<string, { meaning: string; clues: string[] }> = {
  flu: { meaning: 'to flow (Latin fluere)', clues: ['flu', 'flow'] },
  flux: { meaning: 'to flow (Latin fluere)', clues: ['flu', 'flow'] },
  spect: { meaning: 'to look, observe (Latin specere)', clues: ['spec', 'spic', 'spek', 'look', 'observ'] },
  spic: { meaning: 'to look, see (Latin specere)', clues: ['spec', 'spic', 'spek', 'look', 'see'] },
  spir: { meaning: 'to breathe (Latin spīrāre)', clues: ['spir', 'breath'] },
  spire: { meaning: 'to breathe (Latin spīrāre)', clues: ['spir', 'breath'] },
  dict: { meaning: 'to say, speak (Latin dīcere)', clues: ['dic', 'dict', 'say', 'speak'] },
  duct: { meaning: 'to lead (Latin dūcere)', clues: ['duc', 'lead'] },
  duce: { meaning: 'to lead (Latin dūcere)', clues: ['duc', 'lead'] },
  tract: { meaning: 'to draw, pull (Latin trahere)', clues: ['trah', 'tract', 'draw', 'pull'] },
  port: { meaning: 'to carry (Latin portāre)', clues: ['port', 'carry'] },
  ject: { meaning: 'to throw, cast (Latin iacere)', clues: ['iac', 'jac', 'ject', 'throw'] },
  scrib: { meaning: 'to write (Latin scrībere)', clues: ['scrib', 'script', 'write'] },
  script: { meaning: 'to write (Latin scrībere)', clues: ['scrib', 'script', 'write'] },
  struct: { meaning: 'to build, pile up (Latin struere)', clues: ['stru', 'build'] },
  rupt: { meaning: 'to break, burst (Latin rumpere)', clues: ['rump', 'rupt', 'break', 'burst'] },
  flect: { meaning: 'to bend (Latin flectere)', clues: ['flect', 'flex', 'bend'] },
  flex: { meaning: 'to bend (Latin flectere)', clues: ['flect', 'flex', 'bend'] },
  plic: { meaning: 'to fold (Latin plicāre)', clues: ['plic', 'plek', 'fold'] },
  vers: { meaning: 'to turn (Latin vertere)', clues: ['vert', 'vers', 'turn'] },
  vert: { meaning: 'to turn (Latin vertere)', clues: ['vert', 'vers', 'turn'] },
  volv: { meaning: 'to roll, turn (Latin volvere)', clues: ['volv', 'volut', 'roll'] },
  volut: { meaning: 'to roll, turn (Latin volvere)', clues: ['volv', 'volut', 'roll'] },
  capt: { meaning: 'to take, seize (Latin capere)', clues: ['cap', 'cept', 'cip', 'take', 'seiz'] },
  cept: { meaning: 'to take, receive (Latin capere)', clues: ['cap', 'cept', 'cip', 'take'] },
  cip: { meaning: 'to take (Latin capere)', clues: ['cap', 'cept', 'cip', 'take'] },
  prehend: { meaning: 'to grasp, seize (Latin prehendere)', clues: ['prehend', 'prehens', 'grasp', 'seiz'] },
  prehens: { meaning: 'to grasp, seize (Latin prehendere)', clues: ['prehend', 'prehens', 'grasp', 'seiz'] },
  pend: { meaning: 'to hang, weigh (Latin pendere)', clues: ['pend', 'pens', 'hang', 'weigh'] },
  pens: { meaning: 'to weigh, consider (Latin pendere)', clues: ['pend', 'pens', 'weigh'] },
  pon: { meaning: 'to put, place (Latin pōnere)', clues: ['pon', 'pos', 'put', 'place'] },
  pos: { meaning: 'to put, place (Latin pōnere)', clues: ['pon', 'pos', 'put', 'place'] },
  posit: { meaning: 'to put, place (Latin pōnere)', clues: ['pon', 'pos', 'put', 'place'] },
  press: { meaning: 'to press (Latin premere)', clues: ['prem', 'press'] },
  clud: { meaning: 'to close, shut (Latin claudere)', clues: ['claud', 'clud', 'clus', 'shut', 'close'] },
  clude: { meaning: 'to close, shut (Latin claudere)', clues: ['claud', 'clud', 'clus', 'shut', 'close'] },
  clus: { meaning: 'to close, shut (Latin claudere)', clues: ['claud', 'clud', 'clus', 'shut', 'close'] },
  pel: { meaning: 'to drive, push (Latin pellere)', clues: ['pell', 'puls', 'drive', 'push'] },
  puls: { meaning: 'to drive, push (Latin pellere)', clues: ['pell', 'puls', 'drive', 'push'] },
  voc: { meaning: 'to call, voice (Latin vocāre)', clues: ['voc', 'vok', 'call', 'voice'] },
  vok: { meaning: 'to call, voice (Latin vocāre)', clues: ['voc', 'vok', 'call', 'voice'] },
  vid: { meaning: 'to see (Latin vidēre)', clues: ['vid', 'vis', 'see'] },
  vis: { meaning: 'to see (Latin vidēre)', clues: ['vid', 'vis', 'see'] },
  curr: { meaning: 'to run, flow (Latin currere)', clues: ['curr', 'curs', 'run'] },
  curs: { meaning: 'to run (Latin currere)', clues: ['curr', 'curs', 'run'] },
  grad: { meaning: 'to step, walk (Latin gradī)', clues: ['grad', 'gress', 'step'] },
  gress: { meaning: 'to step, go (Latin gradī)', clues: ['grad', 'gress', 'step'] },
  greg: { meaning: 'flock, herd (Latin grex)', clues: ['greg', 'grex', 'flock'] },
  loqu: { meaning: 'to speak (Latin loquī)', clues: ['loqu', 'locut', 'speak'] },
  locut: { meaning: 'to speak (Latin loquī)', clues: ['loqu', 'locut', 'speak'] },
  mort: { meaning: 'death (Latin mors)', clues: ['mors', 'mort', 'death', 'die'] },
  viv: { meaning: 'to live (Latin vīvere)', clues: ['viv', 'vit', 'live', 'life'] },
  vit: { meaning: 'life (Latin vīta)', clues: ['viv', 'vit', 'life'] },
  chron: { meaning: 'time (Greek khronos)', clues: ['khron', 'chron', 'time'] },
  morph: { meaning: 'form, shape (Greek morphē)', clues: ['morph', 'form', 'shape'] },
  phon: { meaning: 'sound, voice (Greek phōnē)', clues: ['phon', 'sound', 'voice'] },
  phot: { meaning: 'light (Greek phōs)', clues: ['phot', 'phos', 'light'] },
  therm: { meaning: 'heat (Greek thermos)', clues: ['therm', 'heat', 'warm'] },
  hydr: { meaning: 'water (Greek hydōr)', clues: ['hydr', 'hudor', 'water'] },
};

