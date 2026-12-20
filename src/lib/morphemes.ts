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
  { form: 'for', meaning: 'away, completely, amiss', minRem: 3, strict: true },
  { form: 'pyr', meaning: 'fire, heat', minRem: 3, strict: true },
  { form: 'neur', meaning: 'nerve', minRem: 3, strict: true },
  { form: 'hydr', meaning: 'water', minRem: 3, strict: true },
  { form: 'chron', meaning: 'time', minRem: 2, strict: true },
  { form: 'psych', meaning: 'mind, soul', minRem: 3, strict: true },
  { form: 'therm', meaning: 'heat, temperature', minRem: 2, strict: true },
  { form: 'crypt', meaning: 'hidden, secret', minRem: 2, strict: true },
  { form: 'morph', meaning: 'form, shape', minRem: 2, strict: true },
  { form: 'phon', meaning: 'sound, voice', minRem: 2, strict: true },
  { form: 'phot', meaning: 'light', minRem: 2, strict: true },
  { form: 'cosm', meaning: 'universe, order', minRem: 2, strict: true },
  { form: 'astr', meaning: 'star, celestial', minRem: 2, strict: true },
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
  { form: 'calli', meaning: 'beautiful', minRem: 4, strict: true },
  { form: 'caco', meaning: 'bad, harsh', minRem: 3 },
  { form: 'melan', meaning: 'black, dark', minRem: 3, strict: true },
  { form: 'icono', meaning: 'image, likeness', minRem: 3 },
  { form: 'magn', meaning: 'great, large', minRem: 4, strict: true },
  { form: 'magni', meaning: 'great, large', minRem: 3 },
  { form: 'soli', meaning: 'alone, single', minRem: 4, strict: true },
  { form: 'veri', meaning: 'true, truth', minRem: 4, strict: true },
  { form: 'belli', meaning: 'war', minRem: 3, strict: true },
  { form: 'somn', meaning: 'sleep', minRem: 4, strict: true },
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
  { form: 'phonic', meaning: 'relating to sound or voice', minRem: 3 },
  { form: 'clastic', meaning: 'breaking, shattering', minRem: 3 },
  { form: 'cratic', meaning: 'relating to rule by', minRem: 3 },
  { form: 'metric', meaning: 'relating to measurement', minRem: 3 },
  { form: 'nomous', meaning: 'governed by law or custom', minRem: 3 },
  { form: 'ferous', meaning: 'bearing, yielding', minRem: 3 },
  { form: 'vorous', meaning: 'devouring, eating', minRem: 3 },
  { form: 'arious', meaning: 'belonging to, connected with', minRem: 3, strict: true },
  { form: 'acious', meaning: 'inclined to, full of', minRem: 3 },
  { form: 'itious', meaning: 'characterized by', minRem: 3 },
  { form: 'atious', meaning: 'tending toward', minRem: 3 },
  { form: 'icity', meaning: 'state or quality of', minRem: 3 },
  { form: 'arian', meaning: 'relating to, advocate of', minRem: 3, strict: true },
  { form: 'sexual', meaning: 'relating to sex or attraction', minRem: 3 },
  { form: 'sphere', meaning: 'globe, realm', minRem: 3 },
  { form: 'stasis', meaning: 'standing, stability', minRem: 3 },
  { form: 'plasty', meaning: 'molding, repair', minRem: 3 },
  { form: 'logist', meaning: 'specialist, scholar of', minRem: 3 },
  { form: 'itude', meaning: 'state or quality of', minRem: 3 },
  { form: 'ology', meaning: 'study or science of', minRem: 3 },
  { form: 'graphy', meaning: 'writing or recording', minRem: 3 },
  { form: 'phony', meaning: 'sound, voice', minRem: 3 },
  { form: 'phone', meaning: 'sound or instrument for sound', minRem: 3 },
  { form: 'clast', meaning: 'breaker, destroyer of', minRem: 3 },
  { form: 'machy', meaning: 'struggle, contest, warfare', minRem: 3 },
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
  { form: 'atory', meaning: 'relating to or place for', minRem: 3, strict: true },
  { form: 'itory', meaning: 'relating to or place for', minRem: 3, strict: true },
  { form: 'ative', meaning: 'tending to, relating to', minRem: 3, strict: true },
  { form: 'itive', meaning: 'tending to, relating to', minRem: 3, strict: true },
  { form: 'istic', meaning: 'characteristic of', minRem: 3, strict: true },
  { form: 'arium', meaning: 'place or enclosure for', minRem: 3, strict: true },
  { form: 'orium', meaning: 'place or chamber for', minRem: 3, strict: true },
  { form: 'uary', meaning: 'place for, relating to', minRem: 3, strict: true },
  { form: 'atic', meaning: 'of or relating to', minRem: 3, strict: true },
  { form: 'etic', meaning: 'relating to', minRem: 3, strict: true },
  { form: 'otic', meaning: 'characterized by', minRem: 3, strict: true },
  { form: 'ific', meaning: 'making, producing', minRem: 3, strict: true },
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
  { form: 'ose', meaning: 'full of, abounding in', minRem: 4, strict: true },
  { form: 'ile', meaning: 'capable of, tending to', minRem: 3, strict: true },
  { form: 'ane', meaning: 'belonging to, of', minRem: 4, strict: true },
  { form: 'ial', meaning: 'relating to', minRem: 3, strict: true },
  { form: 'ual', meaning: 'relating to', minRem: 3, strict: true },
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
  { form: 'id', meaning: 'having the quality of', minRem: 3, strict: true },
  { form: 'ia', meaning: 'state, realm, or condition', minRem: 4, strict: true },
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
  melancholy: [
    { text: 'melan', kind: 'prefix', meaning: 'black, dark (Greek melas)' },
    { text: 'chol', kind: 'root', meaning: 'bile, gall (Greek kholē)' },
    { text: 'y', kind: 'suffix', meaning: 'state or condition' },
  ],
  bibliography: [
    { text: 'biblio', kind: 'prefix', meaning: 'book (Greek biblion)' },
    { text: 'graph', kind: 'root', meaning: 'writing, recording' },
    { text: 'y', kind: 'suffix', meaning: 'system or list of' },
  ],
  iconoclast: [
    { text: 'icono', kind: 'prefix', meaning: 'image, sacred likeness (Greek eikōn)' },
    { text: 'clast', kind: 'root', meaning: 'breaker, smasher (Greek klastēs)' },
  ],
  misogynist: [
    { text: 'miso', kind: 'prefix', meaning: 'hating, averse to (Greek misein)' },
    { text: 'gyn', kind: 'root', meaning: 'woman (Greek gynē)' },
    { text: 'ist', kind: 'suffix', meaning: 'one who' },
  ],
  misanthrope: [
    { text: 'mis', kind: 'prefix', meaning: 'hating, averse to (Greek misein)' },
    { text: 'anthrop', kind: 'root', meaning: 'human, humankind (Greek anthrōpos)' },
    { text: 'e', kind: 'suffix', meaning: 'agent ending' },
  ],
  omnipotent: [{ text: 'omni', kind: 'prefix', meaning: 'all, every' }, { text: 'pot', kind: 'root', meaning: 'powerful, able' }, { text: 'ent', kind: 'suffix', meaning: 'being, having' }],
  omniscient: [{ text: 'omni', kind: 'prefix', meaning: 'all, every' }, { text: 'sci', kind: 'root', meaning: 'to know' }, { text: 'ent', kind: 'suffix', meaning: 'being, having' }],
  omnivorous: [{ text: 'omni', kind: 'prefix', meaning: 'all, every' }, { text: 'vor', kind: 'root', meaning: 'to devour, swallow' }, { text: 'ous', kind: 'suffix', meaning: 'characterized by' }],
  benevolent: [{ text: 'bene', kind: 'prefix', meaning: 'well, good' }, { text: 'vol', kind: 'root', meaning: 'to wish, will' }, { text: 'ent', kind: 'suffix', meaning: 'inclined to' }],
  malevolent: [{ text: 'male', kind: 'prefix', meaning: 'badly, ill' }, { text: 'vol', kind: 'root', meaning: 'to wish, will' }, { text: 'ent', kind: 'suffix', meaning: 'inclined to' }],
  magnanimous: [{ text: 'magn', kind: 'prefix', meaning: 'great, large' }, { text: 'anim', kind: 'root', meaning: 'spirit, soul, mind' }, { text: 'ous', kind: 'suffix', meaning: 'full of' }],
  pusillanimous: [{ text: 'pusill', kind: 'prefix', meaning: 'very small, petty' }, { text: 'anim', kind: 'root', meaning: 'spirit, courage' }, { text: 'ous', kind: 'suffix', meaning: 'characterized by' }],
  unanimous: [{ text: 'un', kind: 'prefix', meaning: 'one (Latin ūnus)' }, { text: 'anim', kind: 'root', meaning: 'mind, spirit' }, { text: 'ous', kind: 'suffix', meaning: 'sharing' }],
  circumference: [{ text: 'circum', kind: 'prefix', meaning: 'around' }, { text: 'fer', kind: 'root', meaning: 'to carry, bear' }, { text: 'ence', kind: 'suffix', meaning: 'state or measure' }],
  circumlocution: [{ text: 'circum', kind: 'prefix', meaning: 'around' }, { text: 'locut', kind: 'root', meaning: 'to speak' }, { text: 'ion', kind: 'suffix', meaning: 'act of' }],
  circumnavigate: [{ text: 'circum', kind: 'prefix', meaning: 'around' }, { text: 'navig', kind: 'root', meaning: 'to sail, steer a ship' }, { text: 'ate', kind: 'suffix', meaning: 'to perform' }],
  subterranean: [{ text: 'sub', kind: 'prefix', meaning: 'under, beneath' }, { text: 'terr', kind: 'root', meaning: 'earth, land' }, { text: 'anean', kind: 'suffix', meaning: 'belonging to' }],
  extraterrestrial: [{ text: 'extra', kind: 'prefix', meaning: 'outside, beyond' }, { text: 'terrestr', kind: 'root', meaning: 'earthly, of Earth' }, { text: 'ial', kind: 'suffix', meaning: 'relating to' }],
  transcribe: [{ text: 'tran', kind: 'prefix', meaning: 'across, over' }, { text: 'scribe', kind: 'root', meaning: 'to write' }],
  proscribe: [{ text: 'pro', kind: 'prefix', meaning: 'in front, publicly' }, { text: 'scribe', kind: 'root', meaning: 'to write' }],
  circumscribe: [{ text: 'circum', kind: 'prefix', meaning: 'around' }, { text: 'scribe', kind: 'root', meaning: 'to draw, write' }],
  manuscript: [{ text: 'manu', kind: 'prefix', meaning: 'by hand' }, { text: 'script', kind: 'root', meaning: 'written' }],
  postscript: [{ text: 'post', kind: 'prefix', meaning: 'after, behind' }, { text: 'script', kind: 'root', meaning: 'written' }],
  contradiction: [{ text: 'contra', kind: 'prefix', meaning: 'against, opposite' }, { text: 'dict', kind: 'root', meaning: 'to say, speak' }, { text: 'ion', kind: 'suffix', meaning: 'act or state' }],
  prediction: [{ text: 'pre', kind: 'prefix', meaning: 'beforehand' }, { text: 'dict', kind: 'root', meaning: 'to say, declare' }, { text: 'ion', kind: 'suffix', meaning: 'act of' }],
  jurisdiction: [{ text: 'juris', kind: 'prefix', meaning: 'of law, right' }, { text: 'dict', kind: 'root', meaning: 'speaking, declaring' }, { text: 'ion', kind: 'suffix', meaning: 'authority' }],
  valediction: [{ text: 'vale', kind: 'prefix', meaning: 'be well, farewell' }, { text: 'dict', kind: 'root', meaning: 'saying' }, { text: 'ion', kind: 'suffix', meaning: 'act of' }],
  sympathy: [{ text: 'sym', kind: 'prefix', meaning: 'together, with' }, { text: 'path', kind: 'root', meaning: 'feeling, suffering' }, { text: 'y', kind: 'suffix', meaning: 'state of' }],
  antipathy: [{ text: 'anti', kind: 'prefix', meaning: 'against, opposite' }, { text: 'path', kind: 'root', meaning: 'feeling' }, { text: 'y', kind: 'suffix', meaning: 'state of' }],
  synchronize: [{ text: 'syn', kind: 'prefix', meaning: 'together, same' }, { text: 'chron', kind: 'root', meaning: 'time' }, { text: 'ize', kind: 'suffix', meaning: 'to make' }],
  monochrome: [{ text: 'mono', kind: 'prefix', meaning: 'one, single' }, { text: 'chrome', kind: 'root', meaning: 'color' }],
  autonomy: [{ text: 'auto', kind: 'prefix', meaning: 'self, own' }, { text: 'nom', kind: 'root', meaning: 'law, custom' }, { text: 'y', kind: 'suffix', meaning: 'state of' }],
  astronomy: [{ text: 'astro', kind: 'prefix', meaning: 'star, celestial body' }, { text: 'nom', kind: 'root', meaning: 'law, arrangement' }, { text: 'y', kind: 'suffix', meaning: 'study of' }],
  gastronomy: [{ text: 'gastro', kind: 'prefix', meaning: 'stomach, belly' }, { text: 'nom', kind: 'root', meaning: 'law, custom' }, { text: 'y', kind: 'suffix', meaning: 'art of' }],
  democracy: [{ text: 'demo', kind: 'prefix', meaning: 'the people' }, { text: 'cracy', kind: 'root', meaning: 'rule, power' }],
  plutocracy: [{ text: 'pluto', kind: 'prefix', meaning: 'wealth, riches' }, { text: 'cracy', kind: 'root', meaning: 'rule, power' }],
  aristocracy: [{ text: 'aristo', kind: 'prefix', meaning: 'best, noblest' }, { text: 'cracy', kind: 'root', meaning: 'rule, government' }],
  oligarchy: [{ text: 'olig', kind: 'prefix', meaning: 'few, small group' }, { text: 'archy', kind: 'root', meaning: 'rule, leadership' }],
  anarchy: [{ text: 'an', kind: 'prefix', meaning: 'without, not' }, { text: 'arch', kind: 'root', meaning: 'ruler, chief' }, { text: 'y', kind: 'suffix', meaning: 'condition' }],
  calligraphy: [{ text: 'calli', kind: 'prefix', meaning: 'beautiful' }, { text: 'graph', kind: 'root', meaning: 'writing, drawing' }, { text: 'y', kind: 'suffix', meaning: 'art of' }],
  orthography: [{ text: 'ortho', kind: 'prefix', meaning: 'straight, correct' }, { text: 'graph', kind: 'root', meaning: 'writing' }, { text: 'y', kind: 'suffix', meaning: 'system of' }],
  choreography: [{ text: 'choreo', kind: 'prefix', meaning: 'choral dance' }, { text: 'graph', kind: 'root', meaning: 'writing, notation' }, { text: 'y', kind: 'suffix', meaning: 'art of' }],
  cacophony: [{ text: 'caco', kind: 'prefix', meaning: 'bad, harsh, ugly' }, { text: 'phon', kind: 'root', meaning: 'sound, voice' }, { text: 'y', kind: 'suffix', meaning: 'state of' }],
  euphony: [{ text: 'eu', kind: 'prefix', meaning: 'good, pleasing' }, { text: 'phon', kind: 'root', meaning: 'sound, voice' }, { text: 'y', kind: 'suffix', meaning: 'quality of' }],
  symphony: [{ text: 'sym', kind: 'prefix', meaning: 'together' }, { text: 'phon', kind: 'root', meaning: 'sound, voice' }, { text: 'y', kind: 'suffix', meaning: 'composition' }],
  telescope: [{ text: 'tele', kind: 'prefix', meaning: 'far off, distant' }, { text: 'scope', kind: 'root', meaning: 'to look, observe' }],
  microscope: [{ text: 'micro', kind: 'prefix', meaning: 'very small' }, { text: 'scope', kind: 'root', meaning: 'to look, examine' }],
  stethoscope: [{ text: 'stetho', kind: 'prefix', meaning: 'chest, breast' }, { text: 'scope', kind: 'root', meaning: 'to examine' }],
  metamorphosis: [{ text: 'meta', kind: 'prefix', meaning: 'across, change' }, { text: 'morph', kind: 'root', meaning: 'form, shape' }, { text: 'osis', kind: 'suffix', meaning: 'process of' }],
  amorphous: [{ text: 'a', kind: 'prefix', meaning: 'without, lacking' }, { text: 'morph', kind: 'root', meaning: 'form, shape' }, { text: 'ous', kind: 'suffix', meaning: 'having' }],
  anthropomorphic: [{ text: 'anthropo', kind: 'prefix', meaning: 'human' }, { text: 'morph', kind: 'root', meaning: 'form, shape' }, { text: 'ic', kind: 'suffix', meaning: 'pertaining to' }],
  philanthropy: [{ text: 'phil', kind: 'prefix', meaning: 'loving, fond of' }, { text: 'anthrop', kind: 'root', meaning: 'humankind' }, { text: 'y', kind: 'suffix', meaning: 'practice of' }],
  philosophy: [{ text: 'philo', kind: 'prefix', meaning: 'loving' }, { text: 'soph', kind: 'root', meaning: 'wisdom' }, { text: 'y', kind: 'suffix', meaning: 'pursuit of' }],
  bibliophile: [{ text: 'biblio', kind: 'prefix', meaning: 'book' }, { text: 'phile', kind: 'root', meaning: 'lover of' }],
  xenophobia: [{ text: 'xeno', kind: 'prefix', meaning: 'stranger, guest' }, { text: 'phob', kind: 'root', meaning: 'fear, dread' }, { text: 'ia', kind: 'suffix', meaning: 'condition' }],
  agoraphobia: [{ text: 'agora', kind: 'prefix', meaning: 'public marketplace' }, { text: 'phob', kind: 'root', meaning: 'fear, dread' }, { text: 'ia', kind: 'suffix', meaning: 'condition' }],
  claustrophobia: [{ text: 'claustro', kind: 'prefix', meaning: 'closed space, bolt' }, { text: 'phob', kind: 'root', meaning: 'fear, dread' }, { text: 'ia', kind: 'suffix', meaning: 'condition' }],
  aqueduct: [{ text: 'aque', kind: 'prefix', meaning: 'water' }, { text: 'duct', kind: 'root', meaning: 'leading, channel' }],
  viaduct: [{ text: 'via', kind: 'prefix', meaning: 'road, way' }, { text: 'duct', kind: 'root', meaning: 'leading, span' }],
  circumvent: [{ text: 'circum', kind: 'prefix', meaning: 'around' }, { text: 'vent', kind: 'root', meaning: 'to come' }],
  intervene: [{ text: 'inter', kind: 'prefix', meaning: 'between' }, { text: 'vene', kind: 'root', meaning: 'to come' }],
  contravene: [{ text: 'contra', kind: 'prefix', meaning: 'against' }, { text: 'vene', kind: 'root', meaning: 'to come, go' }],
  digress: [{ text: 'di', kind: 'prefix', meaning: 'apart, aside' }, { text: 'gress', kind: 'root', meaning: 'to step, walk' }],
  transgress: [{ text: 'trans', kind: 'prefix', meaning: 'across, beyond' }, { text: 'gress', kind: 'root', meaning: 'to step' }],
  dispel: [{ text: 'dis', kind: 'prefix', meaning: 'apart, away' }, { text: 'pel', kind: 'root', meaning: 'to drive, push' }],
  compel: [{ text: 'com', kind: 'prefix', meaning: 'together, forcefully' }, { text: 'pel', kind: 'root', meaning: 'to drive' }],
  protract: [{ text: 'pro', kind: 'prefix', meaning: 'forward, forth' }, { text: 'tract', kind: 'root', meaning: 'to pull, draw' }],
  retract: [{ text: 're', kind: 'prefix', meaning: 'back' }, { text: 'tract', kind: 'root', meaning: 'to pull, draw' }],
  interrupt: [{ text: 'inter', kind: 'prefix', meaning: 'between' }, { text: 'rupt', kind: 'root', meaning: 'to break, burst' }],
  bankrupt: [{ text: 'bank', kind: 'prefix', meaning: 'moneychanger’s bench' }, { text: 'rupt', kind: 'root', meaning: 'broken' }],
  belligerent: [{ text: 'belli', kind: 'prefix', meaning: 'war (Latin bellum)' }, { text: 'ger', kind: 'root', meaning: 'to wage, carry on' }, { text: 'ent', kind: 'suffix', meaning: 'acting as' }],
  antebellum: [{ text: 'ante', kind: 'prefix', meaning: 'before' }, { text: 'bell', kind: 'root', meaning: 'war' }, { text: 'um', kind: 'suffix', meaning: 'Latin neuter ending' }],
  convivial: [{ text: 'con', kind: 'prefix', meaning: 'together, with' }, { text: 'viv', kind: 'root', meaning: 'to live' }, { text: 'ial', kind: 'suffix', meaning: 'pertaining to' }],
  immortal: [{ text: 'im', kind: 'prefix', meaning: 'not' }, { text: 'mort', kind: 'root', meaning: 'death' }, { text: 'al', kind: 'suffix', meaning: 'subject to' }],
  translucent: [{ text: 'trans', kind: 'prefix', meaning: 'across, through' }, { text: 'luc', kind: 'root', meaning: 'to shine, light' }, { text: 'ent', kind: 'suffix', meaning: 'allowing' }],
  elucidate: [{ text: 'e', kind: 'prefix', meaning: 'out, forth' }, { text: 'lucid', kind: 'root', meaning: 'bright, clear' }, { text: 'ate', kind: 'suffix', meaning: 'to make' }],
  dissonance: [{ text: 'dis', kind: 'prefix', meaning: 'apart, clashing' }, { text: 'son', kind: 'root', meaning: 'sound' }, { text: 'ance', kind: 'suffix', meaning: 'state of' }],
  resonant: [{ text: 're', kind: 'prefix', meaning: 'back, again' }, { text: 'son', kind: 'root', meaning: 'to sound' }, { text: 'ant', kind: 'suffix', meaning: 'being' }],
  incredulous: [{ text: 'in', kind: 'prefix', meaning: 'not' }, { text: 'credul', kind: 'root', meaning: 'believing, trusting' }, { text: 'ous', kind: 'suffix', meaning: 'inclined to' }],
  immutable: [{ text: 'im', kind: 'prefix', meaning: 'not' }, { text: 'mut', kind: 'root', meaning: 'to change' }, { text: 'able', kind: 'suffix', meaning: 'capable of being' }],
  invincible: [{ text: 'in', kind: 'prefix', meaning: 'not' }, { text: 'vinc', kind: 'root', meaning: 'to conquer' }, { text: 'ible', kind: 'suffix', meaning: 'capable of being' }],
  infallible: [{ text: 'in', kind: 'prefix', meaning: 'not' }, { text: 'fall', kind: 'root', meaning: 'to err, deceive' }, { text: 'ible', kind: 'suffix', meaning: 'liable to' }],
  insomnia: [{ text: 'in', kind: 'prefix', meaning: 'without, not' }, { text: 'somn', kind: 'root', meaning: 'sleep' }, { text: 'ia', kind: 'suffix', meaning: 'state of' }],
  somnambulist: [{ text: 'somn', kind: 'prefix', meaning: 'sleep' }, { text: 'ambul', kind: 'root', meaning: 'to walk' }, { text: 'ist', kind: 'suffix', meaning: 'one who' }],
  preamble: [{ text: 'pre', kind: 'prefix', meaning: 'before, in front' }, { text: 'amble', kind: 'root', meaning: 'to walk' }],
  ambiguous: [{ text: 'ambi', kind: 'prefix', meaning: 'both ways' }, { text: 'gu', kind: 'root', meaning: 'to drive, lead (agere)' }, { text: 'ous', kind: 'suffix', meaning: 'tending to' }],
  prodigal: [{ text: 'prod', kind: 'prefix', meaning: 'forth, away' }, { text: 'ig', kind: 'root', meaning: 'to drive (agere)' }, { text: 'al', kind: 'suffix', meaning: 'inclined to' }],
  superfluous: [{ text: 'super', kind: 'prefix', meaning: 'over, above' }, { text: 'flu', kind: 'root', meaning: 'to flow' }, { text: 'ous', kind: 'suffix', meaning: 'full of' }],
  confluence: [{ text: 'con', kind: 'prefix', meaning: 'together' }, { text: 'flu', kind: 'root', meaning: 'to flow' }, { text: 'ence', kind: 'suffix', meaning: 'act or place of' }],
  incoherent: [{ text: 'in', kind: 'prefix', meaning: 'not' }, { text: 'coher', kind: 'root', meaning: 'to cling together' }, { text: 'ent', kind: 'suffix', meaning: 'being' }],
  transcend: [{ text: 'tran', kind: 'prefix', meaning: 'across, beyond' }, { text: 'scend', kind: 'root', meaning: 'to climb' }],
  precocious: [{ text: 'pre', kind: 'prefix', meaning: 'before, early' }, { text: 'coc', kind: 'root', meaning: 'to cook, ripen' }, { text: 'ious', kind: 'suffix', meaning: 'characterized by' }],
  interlude: [{ text: 'inter', kind: 'prefix', meaning: 'between' }, { text: 'lude', kind: 'root', meaning: 'play, game (lūdus)' }],
  prelude: [{ text: 'pre', kind: 'prefix', meaning: 'beforehand' }, { text: 'lude', kind: 'root', meaning: 'to play' }],
  neologism: [{ text: 'neo', kind: 'prefix', meaning: 'new' }, { text: 'log', kind: 'root', meaning: 'word, speech' }, { text: 'ism', kind: 'suffix', meaning: 'usage or coinage' }],
  eulogy: [{ text: 'eu', kind: 'prefix', meaning: 'well, good' }, { text: 'log', kind: 'root', meaning: 'speech, words' }, { text: 'y', kind: 'suffix', meaning: 'act of' }],
  protagonist: [{ text: 'prot', kind: 'prefix', meaning: 'first, chief' }, { text: 'agon', kind: 'root', meaning: 'contest, struggle' }, { text: 'ist', kind: 'suffix', meaning: 'combatant, actor' }],
  antagonist: [{ text: 'ant', kind: 'prefix', meaning: 'against' }, { text: 'agon', kind: 'root', meaning: 'contest, struggle' }, { text: 'ist', kind: 'suffix', meaning: 'one who' }],
  pseudonym: [{ text: 'pseud', kind: 'prefix', meaning: 'false, feigned' }, { text: 'onym', kind: 'root', meaning: 'name' }],
  anonymous: [{ text: 'an', kind: 'prefix', meaning: 'without, not' }, { text: 'onym', kind: 'root', meaning: 'name' }, { text: 'ous', kind: 'suffix', meaning: 'having' }],
  paradox: [{ text: 'para', kind: 'prefix', meaning: 'contrary to, beyond' }, { text: 'dox', kind: 'root', meaning: 'opinion, belief' }],
  orthodox: [{ text: 'ortho', kind: 'prefix', meaning: 'straight, true' }, { text: 'dox', kind: 'root', meaning: 'opinion, belief' }],
  heterodox: [{ text: 'hetero', kind: 'prefix', meaning: 'other, different' }, { text: 'dox', kind: 'root', meaning: 'opinion, teaching' }],
  pandemic: [{ text: 'pan', kind: 'prefix', meaning: 'all, every' }, { text: 'dem', kind: 'root', meaning: 'people' }, { text: 'ic', kind: 'suffix', meaning: 'pertaining to' }],
  pandemonium: [{ text: 'pan', kind: 'prefix', meaning: 'all' }, { text: 'demon', kind: 'root', meaning: 'spirit, demon' }, { text: 'ium', kind: 'suffix', meaning: 'place or hall' }],
  euphemism: [{ text: 'eu', kind: 'prefix', meaning: 'good, auspicious' }, { text: 'phem', kind: 'root', meaning: 'to speak' }, { text: 'ism', kind: 'suffix', meaning: 'expression' }],
  synergy: [{ text: 'syn', kind: 'prefix', meaning: 'together' }, { text: 'erg', kind: 'root', meaning: 'work, action' }, { text: 'y', kind: 'suffix', meaning: 'process' }],
  antithesis: [{ text: 'anti', kind: 'prefix', meaning: 'against, opposite' }, { text: 'thes', kind: 'root', meaning: 'placing, proposition' }, { text: 'is', kind: 'suffix', meaning: 'act or state' }],
  hypothesis: [{ text: 'hypo', kind: 'prefix', meaning: 'under, beneath' }, { text: 'thes', kind: 'root', meaning: 'placing' }, { text: 'is', kind: 'suffix', meaning: 'foundation' }],
  synthesis: [{ text: 'syn', kind: 'prefix', meaning: 'together' }, { text: 'thes', kind: 'root', meaning: 'placing, putting' }, { text: 'is', kind: 'suffix', meaning: 'process' }],
  perimeter: [{ text: 'peri', kind: 'prefix', meaning: 'around' }, { text: 'meter', kind: 'root', meaning: 'measure' }],
  barometer: [{ text: 'baro', kind: 'prefix', meaning: 'weight, pressure' }, { text: 'meter', kind: 'root', meaning: 'measure' }],
  symmetry: [{ text: 'sym', kind: 'prefix', meaning: 'together, alike' }, { text: 'metr', kind: 'root', meaning: 'measure' }, { text: 'y', kind: 'suffix', meaning: 'quality of' }],
  epidermis: [{ text: 'epi', kind: 'prefix', meaning: 'upon, outer' }, { text: 'derm', kind: 'root', meaning: 'skin, hide' }, { text: 'is', kind: 'suffix', meaning: 'layer' }],
  pachyderm: [{ text: 'pachy', kind: 'prefix', meaning: 'thick' }, { text: 'derm', kind: 'root', meaning: 'skin, hide' }],
  taxidermy: [{ text: 'taxi', kind: 'prefix', meaning: 'arrangement, order' }, { text: 'derm', kind: 'root', meaning: 'skin' }, { text: 'y', kind: 'suffix', meaning: 'craft of' }],
  allegory: [{ text: 'all', kind: 'prefix', meaning: 'other, different (Greek allos)' }, { text: 'egor', kind: 'root', meaning: 'to speak publicly (Greek agoreuein)' }, { text: 'y', kind: 'suffix', meaning: 'act or form of' }],
  cereal: [{ text: 'cere', kind: 'root', meaning: 'grain, Ceres (Roman goddess of agriculture)' }, { text: 'al', kind: 'suffix', meaning: 'relating to' }],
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
function extractGlossFromEtymologyText(
  etymologyText: string | undefined,
  form: string,
  allowFuzzyStem = true,
  wholeWord?: string
): string | undefined {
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

  if (!allowFuzzyStem) return undefined;

  // 2. Prefix stem match on transliterated Greek/Latin forms inside parentheses,
  // e.g. `σκελετός (skeletós, “dried up, withered, dried body...”)` for stem `skelet`.
  // Guard length delta (<= 3 chars) and reject candidates matching the whole compound word.
  const stem = stripDiacriticsLower(form);
  const wholeNorm = wholeWord ? stripDiacriticsLower(wholeWord) : '';
  if (stem.length >= 4) {
    const stemKey = stem.slice(0, Math.min(stem.length, 5));
    const pairRx = /([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF-]+)\s*(?:,\s*[“"']|\(\s*(?:[^()“"']{0,32},\s*)?[“"'])([^”"')]{2,72})[”"']/g;
    let pm: RegExpExecArray | null;
    while ((pm = pairRx.exec(etymologyText)) !== null) {
      const cand = stripDiacriticsLower(pm[1]);
      if (wholeNorm && cand.length >= wholeNorm.length - 1 && cand.startsWith(wholeNorm.slice(0, 6))) {
        continue;
      }
      if (
        cand.length >= 4 &&
        Math.abs(cand.length - stem.length) <= 3 &&
        (cand.startsWith(stemKey) || stem.startsWith(cand.slice(0, 4)))
      ) {
        const g = cleanGloss(pm[2]);
        if (g && g.toLowerCase() !== form.toLowerCase() && (!wholeWord || !g.toLowerCase().includes(wholeWord))) {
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

function latinizeGreekTranslit(s: string): string[] {
  const base = stripDiacriticsLower(s);
  if (!base) return [];
  const variants = new Set<string>([base]);
  const lat = base
    .replace(/kh/g, 'ch')
    .replace(/^rh/, 'r')
    .replace(/k/g, 'c');
  variants.add(lat);
  variants.add(lat.replace(/u/g, 'y'));
  variants.add(lat.replace(/ai/g, 'ae'));
  variants.add(lat.replace(/ai/g, 'e'));
  variants.add(lat.replace(/oi/g, 'e'));
  variants.add(lat.replace(/ei/g, 'i'));
  variants.add(lat.replace(/ou/g, 'u'));
  return Array.from(variants).filter((v) => v.length >= 2);
}

function matchStemPrefix(word: string, rawClassicalForm: string, romanizedHint?: string): string | null {
  const candidates = romanizedHint
    ? [...latinizeGreekTranslit(romanizedHint), ...latinizeGreekTranslit(rawClassicalForm)]
    : latinizeGreekTranslit(rawClassicalForm);

  for (const norm of candidates) {
    if (norm.length < 3) continue;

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
    // Strip common Latin/Greek nominative endings (-us, -um, -a, -es, -is, -os, -on, -o, -e, -er, -as)
    const strippedBases = [
      norm.replace(/(?:us|um|es|is|os|on|ae|er|as)$/, ''),
      norm.replace(/[aeiouy]$/, ''),
    ].filter((b) => b.length >= 3);

    for (const base of strippedBases) {
      if (word.startsWith(`${base}i`) && word.length - (base.length + 1) >= 2) {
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
  }
  return null;
}

/**
 * Extract classical 2-part compounds or root+suffix formations directly from Wiktionary's
 * prose etymology (supporting both Latin and Ancient Greek Unicode with parenthesized romanization).
 * Strictly verifies that every extracted part maps cleanly onto the exact spelling of `word`.
 */
function extractClassicalCompoundFromEtymology(
  word: string,
  etymologyText: string | undefined
): MorphemePart[] | null {
  if (!etymologyText || word.length < 5 || !/^[a-z]+$/.test(word)) return null;

  const plusIdx = etymologyText.indexOf('+');
  if (plusIdx === -1) return null;
  const beforePlus = etymologyText.slice(0, plusIdx);
  const langMatch = beforePlus.match(
    /(Medieval Latin|Late Latin|Vulgar Latin|Latin|Ancient Greek|Greek|Old French|Middle French|French)\b(?![^.]*\b(?:Latin|Greek|French)\b)/i
  );
  const classicalLang = langMatch ? langMatch[1] : undefined;

  // Pattern supporting Latin & Greek Unicode headwords + optional romanization before quoted gloss
  const compoundRx =
    /(?:from|of|;)\s+(?:(?:Medieval|Late|Vulgar|Ancient|Old|Middle)\s+)?(?:(?:Latin|Greek|French)\s+)?([*a-zA-Z\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)(?:,\s*[*a-zA-Z\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)?\s*\((?:([-a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)?[^()“"']{0,24},\s*)?[“"']([^”"')]{2,90})[”"']\)\s*\+\s*(-?[*a-zA-Z\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)(?:,\s*[*a-zA-Z\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)?(?:\s*\((?:from\s+([*a-zA-Z\u00C0-\u024F\u0370-\u03FF\u1F00-\u1FFF\u1E00-\u1EFF-]+)\s*\((?:([-a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)?[^()“"']{0,24},\s*)?[“"']([^”"')]{2,90})[”"']\)|(?:([-a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+)?[^()“"']{0,24},\s*)?[“"']([^”"')]{2,90})[”"'][^)]*)\))?/i;

  const m = etymologyText.match(compoundRx);
  if (!m) return null;

  const rawA = m[1];
  const romA = m[2];
  const glossA = m[3];
  const rawB = m[4];
  const nestedBForm = m[5];
  const nestedBRom = m[6];
  const nestedBGloss = m[7];
  const directBRom = m[8];
  const directBGloss = m[9];

  const effectiveBForm = nestedBForm || rawB;
  const effectiveBRom = nestedBRom || directBRom;
  const effectiveBGloss = nestedBGloss || directBGloss;
  const bCandidates = effectiveBRom
    ? [...latinizeGreekTranslit(effectiveBRom), ...latinizeGreekTranslit(effectiveBForm)]
    : latinizeGreekTranslit(effectiveBForm);
  const bNorm = bCandidates[0] || stripDiacriticsLower(effectiveBForm);
  const rawBNorm = (directBRom ? latinizeGreekTranslit(directBRom)[0] : '') || stripDiacriticsLower(rawB);

  const partA = matchStemPrefix(word, rawA, romA);
  if (!partA) return null;

  const rest = word.slice(partA.length);
  if (rest.length < 2) return null;

  const isPrefixA = rawA.endsWith('-') || Boolean(PREFIXES.find((p) => p.form === partA && p.form.length >= 4));
  const displayA = stripDiacriticsLower(rawA).length >= 2 ? rawA : romA || rawA;
  const firstPart: MorphemePart = {
    text: partA,
    kind: isPrefixA ? 'prefix' : 'root',
    meaning: formatClassicalMeaning(glossA, displayA, classicalLang),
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
      const displayB = stripDiacriticsLower(rawB).length >= 1 ? rawB : effectiveBRom ? `-${effectiveBRom}` : rawB;
      const meaning =
        sDef?.meaning
          ? `${sDef.meaning}${classicalLang ? ` (${classicalLang} ${displayB})` : ''}`
          : formatClassicalMeaning(effectiveBGloss, displayB, classicalLang);
      return [firstPart, { text: rest, kind: 'suffix', meaning }];
    }
  }

  // Case 3: Classical second root + optional English suffix (e.g. `bellum + -ger` or `καλλι- + -γραφία`)
  const bStemSet = new Set<string>();
  if (rawBNorm.length >= 2) bStemSet.add(rawBNorm);
  for (const bc of bCandidates) {
    if (bc.length >= 2) bStemSet.add(bc);
    const s1 = bc.replace(/(?:us|um|es|is|os|on|ere|are|ire|or|ia|ein|amai|omai)$/, '');
    if (s1.length >= 2) bStemSet.add(s1);
    const s2 = bc.replace(/[aeiouy]+$/, '');
    if (s2.length >= 2) {
      bStemSet.add(s2);
      if (s2.endsWith('pt') && s2.length >= 4) {
        bStemSet.add(`${s2.slice(0, -2)}ps`);
        bStemSet.add(`${s2.slice(0, -2)}pse`);
      }
    }
  }
  const bStems = Array.from(bStemSet);
  const displayBForm =
    stripDiacriticsLower(effectiveBForm).length >= 2 ? effectiveBForm : effectiveBRom || effectiveBForm;

  for (const bStem of bStems) {
    if (rest === bStem) {
      return [
        firstPart,
        { text: rest, kind: 'root', meaning: formatClassicalMeaning(effectiveBGloss, displayBForm, classicalLang) },
      ];
    }
    if (rest.startsWith(bStem) && rest.length > bStem.length) {
      const tail = rest.slice(bStem.length);
      const sDef = SUFFIXES.find((s) => s.form === tail);
      if (sDef || CLASSICAL_SUFFIX_CANDIDATES.includes(tail)) {
        return [
          firstPart,
          { text: bStem, kind: 'root', meaning: formatClassicalMeaning(effectiveBGloss, displayBForm, classicalLang) },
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

function conciseBaseSense(baseDossier: WordDossier, avoidWord?: string): string | undefined {
  const senses = baseDossier.senses || [];
  const avoidLow = avoidWord?.toLowerCase();
  const isCleanSense = (s: { gloss?: string; tags?: string[] }) =>
    Boolean(s.gloss) &&
    !(s.tags || []).some((t) => OBSCURE_SENSE_TAGS.has(t.toLowerCase())) &&
    (!avoidLow || !s.gloss!.toLowerCase().includes(avoidLow));
  const preferred =
    senses.find(isCleanSense) ||
    senses.find((s) => Boolean(s.gloss) && (!avoidLow || !s.gloss!.toLowerCase().includes(avoidLow)));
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
function findVerifiedRootHint(
  dossier: WordDossier,
  coreText: string,
  isBaseDossier = false,
  derivedWord?: string
): string | undefined {
  const wholeWord = derivedWord || dossier.word.toLowerCase();
  // 1. Prefer an explicit inline Wiktionary gloss for this exact morpheme (e.g. `sexual (“relating to sex or sexuality”)`)
  const inlineGloss = extractGlossFromEtymologyText(dossier.etymologyText, coreText, true, wholeWord);
  if (inlineGloss) {
    return inlineGloss;
  }

  // 2. Check our combining-form / suffix / bound-stem lexicon
  const suffixDef = SUFFIXES.find((s) => s.form === coreText);
  if (suffixDef) {
    return suffixDef.meaning;
  }
  const boundDef = CLASSICAL_BOUND_STEMS[coreText];
  if (boundDef) {
    return boundDef.meaning;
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
        if (wholeWord && lf.length >= wholeWord.length - 1 && lf.startsWith(wholeWord.slice(0, 6))) return false;
        return lf.startsWith(cleanCore.slice(0, 3)) || cleanCore.startsWith(lf.slice(0, 3));
      });
      if (matched) return `${cleanGloss(matched.meaning) || matched.meaning} (${matched.langName} ${matched.form})`;
    }
    return isBaseDossier ? conciseBaseSense(dossier, wholeWord) : undefined;
  }

  const firstMeaning = dossier.lineage.find((l) => {
    if (!l.meaning || l.meaning.endsWith(' root')) return false;
    if (wholeWord) {
      const lf = stripDiacriticsLower(l.form);
      if (!isBaseDossier && lf.length > coreText.length + 2 && lf.startsWith(wholeWord.slice(0, 5))) return false;
      if (l.meaning.toLowerCase().includes(wholeWord)) return false;
    }
    return true;
  });
  if (firstMeaning) {
    return `${cleanGloss(firstMeaning.meaning) || firstMeaning.meaning} (${firstMeaning.langName} ${firstMeaning.form})`;
  }

  if (isBaseDossier) {
    return conciseBaseSense(dossier, wholeWord);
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

      // Handle 2-part bound stem + suffix or prefix + bound stem directly (e.g. ['pyr-', '-ite'], ['gastro-', '-pod'])
      if (cleanedMorphemes.length === 2 && (first.endsWith('-') || last.startsWith('-'))) {
        const a = first.replace(/-/g, '');
        const b = last.replace(/-/g, '');
        if (a + b === w && a.length >= 2 && b.length >= 2) {
          const pDef = PREFIXES.find((p) => p.form === a);
          const sDef = SUFFIXES.find((s) => s.form === b);
          const aBound = CLASSICAL_BOUND_STEMS[a];
          const bBound = CLASSICAL_BOUND_STEMS[b];
          const aGloss =
            extractGlossFromEtymologyText(dossier.etymologyText, a, !pDef, w) ||
            aBound?.meaning ||
            pDef?.meaning ||
            findVerifiedRootHint(dossier, a, false);
          const bGloss =
            extractGlossFromEtymologyText(dossier.etymologyText, b, !sDef, w) ||
            sDef?.meaning ||
            bBound?.meaning ||
            (baseDossier ? conciseBaseSense(baseDossier, w) : undefined);
          if (aGloss && bGloss) {
            const firstIsPrefix = first.endsWith('-') && Boolean(pDef) && !last.startsWith('-');
            return [
              { text: a, kind: firstIsPrefix ? 'prefix' : 'root', meaning: aGloss },
              { text: b, kind: last.startsWith('-') || Boolean(sDef) ? 'suffix' : 'root', meaning: bGloss },
            ];
          }
        }
      }

      if (first.endsWith('-')) {
        const pClean = first.replace(/-+$/g, '');
        if (pClean.length >= 2 && core.startsWith(pClean) && core.length - pClean.length >= 3) {
          const def = PREFIXES.find((p) => p.form === pClean);
          const inline = extractGlossFromEtymologyText(dossier.etymologyText, pClean, !def, w);
          matchedPrefix = { text: pClean, meaning: inline || def?.meaning || CLASSICAL_BOUND_STEMS[pClean]?.meaning };
          core = core.slice(pClean.length);
        }
      }

      if (last.startsWith('-')) {
        const sClean = last.replace(/^-+/g, '');
        if (sClean.length >= 1 && core.endsWith(sClean) && core.length - sClean.length >= 3) {
          const def = SUFFIXES.find((s) => s.form === sClean);
          const inline = extractGlossFromEtymologyText(dossier.etymologyText, sClean, false, w);
          matchedSuffix = { text: sClean, meaning: def?.meaning || inline };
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
          const aGloss = extractGlossFromEtymologyText(dossier.etymologyText, a, !pDef, w);
          const bGloss = extractGlossFromEtymologyText(dossier.etymologyText, b, !sDef, w);
          return [
            { text: a, kind: pDef ? 'prefix' : 'root', meaning: aGloss || pDef?.meaning || CLASSICAL_BOUND_STEMS[a]?.meaning },
            { text: b, kind: sDef ? 'suffix' : 'root', meaning: bGloss || sDef?.meaning || CLASSICAL_BOUND_STEMS[b]?.meaning },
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
              (baseDossier ? findVerifiedRootHint(baseDossier, core, true, w) : undefined) ||
              findVerifiedRootHint(dossier, core, false, w);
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

  // 3. Classical bound-stem & lineage-verified prefix + stem (+ suffix) or stem + suffix breakdown
  if (w.length >= 6 && (dossier.origin === 'Latin' || dossier.origin === 'Greek' || dossier.origin === 'French')) {
    const lineageSteps = (dossier.lineage || []).filter(
      (l) => l.lang !== 'en' && l.meaning && !l.meaning.endsWith(' root')
    );

    const matchClassicalCore = (core: string, isPrefixed: boolean): string | undefined => {
      const bound = CLASSICAL_BOUND_STEMS[core];
      if (bound) {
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
      if (!isPrefixed && core.length >= 4) {
        const inline = extractGlossFromEtymologyText(dossier.etymologyText, core, true, w);
        if (inline && !inline.toLowerCase().includes(w)) {
          return inline;
        }
      }
      const lMatch = lineageSteps.find((l) => {
        const lf = stripDiacriticsLower(l.form).replace(/^[*+-]+|[-+]+$/g, '');
        if (lf.length < 3 || !lf.startsWith(core.slice(0, 3))) return false;
        if (isPrefixed) return !lf.startsWith(w.slice(0, 5));
        if (lf === w || lf.length > core.length + 2) return false;
        const mLow = (l.meaning || '').toLowerCase();
        return !mLow.includes(w) && !mLow.includes(core);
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
        const directMeaning = matchClassicalCore(afterP, true);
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
        const coreMeaning = matchClassicalCore(core, true);
        if (coreMeaning) {
          return [
            { text: p.form, kind: 'prefix', meaning: p.meaning },
            { text: core, kind: 'root', meaning: coreMeaning },
            { text: s.form, kind: 'suffix', meaning: s.meaning },
          ];
        }
      }
    }

    // 3b. Unprefixed classical bound-stem + suffix (e.g. bellic+ose, greg+arious, fabric+ate, found+ation, text+ile, fort+itude, luc+id)
    for (const s of SUFFIXES) {
      if (s.form.length < 2 || !w.endsWith(s.form)) continue;
      const core = w.slice(0, w.length - s.form.length);
      if (core.length < 3 || core.length > 9) continue;
      if (!CLASSICAL_BOUND_STEMS[core]) {
        if (s.form.length >= 3 && core.length >= 4) {
          const linCoreMeaning = matchClassicalCore(core, false);
          if (linCoreMeaning) {
            return [
              { text: core, kind: 'root', meaning: linCoreMeaning },
              { text: s.form, kind: 'suffix', meaning: s.meaning },
            ];
          }
        }
        continue;
      }
      const coreMeaning = matchClassicalCore(core, false);
      if (coreMeaning) {
        return [
          { text: core, kind: 'root', meaning: coreMeaning },
          { text: s.form, kind: 'suffix', meaning: s.meaning },
        ];
      }
    }
  }

  return null;
}

const CLASSICAL_BOUND_STEMS: Record<string, { meaning: string; clues: string[] }> = {
  text: { meaning: 'to weave (Latin texere)', clues: ['texo', 'texer', 'textil', 'weave', 'woven'] },
  fabric: { meaning: 'workshop, craft (Latin fabrica)', clues: ['fabrica', 'faber', 'workshop', 'fashion'] },
  found: { meaning: 'bottom, base (Latin fundus)', clues: ['fundus', 'fundat', 'bottom', 'founding'] },
  fund: { meaning: 'bottom, base (Latin fundus)', clues: ['fundus', 'fundam', 'bottom'] },
  torqu: { meaning: 'to twist (Latin torquēre)', clues: ['torquer', 'tort', 'twist'] },
  tort: { meaning: 'to twist (Latin torquēre)', clues: ['torquer', 'tort', 'twist'] },
  torm: { meaning: 'twisting instrument (Latin tormentum)', clues: ['torment', 'torquer', 'twist'] },
  cert: { meaning: 'settled, sure (Latin certus)', clues: ['certus', 'cerno', 'certain', 'sure'] },
  certain: { meaning: 'settled, sure (Latin certus)', clues: ['certus', 'certain', 'sure'] },
  obitu: { meaning: 'going down, death (Latin obitus)', clues: ['obitus', 'obire', 'death'] },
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
  versat: { meaning: 'to turn repeatedly (Latin versāre)', clues: ['vers', 'vert', 'turn'] },
  volv: { meaning: 'to roll, turn (Latin volvere)', clues: ['volv', 'volut', 'roll'] },
  volut: { meaning: 'to roll, turn (Latin volvere)', clues: ['volv', 'volut', 'roll'] },
  volat: { meaning: 'to fly (Latin volāre)', clues: ['volar', 'volat', 'fly', 'wing'] },
  capt: { meaning: 'to take, seize (Latin capere)', clues: ['cap', 'cept', 'cip', 'take', 'seiz'] },
  cept: { meaning: 'to take, receive (Latin capere)', clues: ['cap', 'cept', 'cip', 'take'] },
  cip: { meaning: 'to take (Latin capere)', clues: ['cap', 'cept', 'cip', 'take'] },
  cap: { meaning: 'to take, hold (Latin capere)', clues: ['capax', 'capere', 'capac', 'hold', 'roomy'] },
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
  voc: { meaning: 'to call, voice (Latin vocāre)', clues: ['voc', 'vok', 'vox', 'call', 'voice'] },
  vok: { meaning: 'to call, voice (Latin vocāre)', clues: ['voc', 'vok', 'vox', 'call', 'voice'] },
  vid: { meaning: 'to see (Latin vidēre)', clues: ['vid', 'vis', 'see'] },
  vis: { meaning: 'to see (Latin vidēre)', clues: ['vid', 'vis', 'see'] },
  curr: { meaning: 'to run, flow (Latin currere)', clues: ['curr', 'curs', 'run'] },
  curs: { meaning: 'to run (Latin currere)', clues: ['curr', 'curs', 'run'] },
  grad: { meaning: 'to step, walk (Latin gradī)', clues: ['grad', 'gress', 'step'] },
  gress: { meaning: 'to step, go (Latin gradī)', clues: ['grad', 'gress', 'step'] },
  greg: { meaning: 'flock, herd (Latin grex)', clues: ['greg', 'grex', 'flock', 'herd'] },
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
  bell: { meaning: 'war (Latin bellum)', clues: ['bellum', 'bellic', 'war'] },
  bellic: { meaning: 'warlike, of war (Latin bellicus)', clues: ['bellum', 'bellic', 'war'] },
  pugn: { meaning: 'to fight, fist (Latin pugnāre)', clues: ['pugn', 'fight', 'fist'] },
  ten: { meaning: 'to hold fast (Latin tenēre)', clues: ['tenax', 'tener', 'tenac', 'hold'] },
  tin: { meaning: 'to hold (Latin tenēre)', clues: ['tener', 'tinere', 'hold'] },
  vor: { meaning: 'to devour, swallow (Latin vorāre)', clues: ['vorar', 'vorax', 'vorac', 'devour', 'swallow'] },
  aud: { meaning: 'to dare (Latin audēre)', clues: ['audax', 'auder', 'audac', 'dare', 'bold'] },
  mend: { meaning: 'fault, falsehood (Latin mendum)', clues: ['mendax', 'mendac', 'false', 'lie'] },
  sag: { meaning: 'keenly perceptive (Latin sagīre)', clues: ['sagax', 'sagac', 'sagir', 'keen', 'perceive'] },
  rap: { meaning: 'to seize, snatch (Latin rapere)', clues: ['rapax', 'rapac', 'raper', 'seize', 'snatch'] },
  fall: { meaning: 'to deceive, err (Latin fallere)', clues: ['fallax', 'fallac', 'faller', 'deceiv'] },
  ver: { meaning: 'true, truth (Latin vērus)', clues: ['verax', 'verus', 'verac', 'true', 'truth'] },
  luc: { meaning: 'light, shine (Latin lūx)', clues: ['lucer', 'lucid', 'lux', 'light', 'shine', 'clear'] },
  lumin: { meaning: 'light (Latin lūmen)', clues: ['lumen', 'lumin', 'light'] },
  cand: { meaning: 'to shine white, glow (Latin candēre)', clues: ['cander', 'candid', 'white', 'shine', 'glow'] },
  splend: { meaning: 'to shine, gleam (Latin splendēre)', clues: ['splend', 'shine', 'gleam', 'bright'] },
  plac: { meaning: 'to please, calm (Latin placēre)', clues: ['placer', 'placid', 'placat', 'calm', 'please', 'appease'] },
  ferv: { meaning: 'to boil, glow (Latin fervēre)', clues: ['ferver', 'fervid', 'fervor', 'boil', 'hot'] },
  pall: { meaning: 'to be pale (Latin pallēre)', clues: ['paller', 'pallid', 'pale'] },
  torp: { meaning: 'to be numb, sluggish (Latin torpēre)', clues: ['torper', 'torpid', 'numb', 'stiff'] },
  morb: { meaning: 'disease (Latin morbus)', clues: ['morbus', 'morbid', 'diseas', 'sick'] },
  sord: { meaning: 'filth, dirt (Latin sordēs)', clues: ['sordes', 'sordid', 'filth', 'dirty'] },
  frig: { meaning: 'cold (Latin frīgus)', clues: ['frigus', 'frigid', 'cold'] },
  rig: { meaning: 'to be stiff (Latin rigēre)', clues: ['riger', 'rigid', 'stiff'] },
  turg: { meaning: 'to swell (Latin turgēre)', clues: ['turger', 'turgid', 'swell', 'swollen'] },
  sip: { meaning: 'to taste, be wise (Latin sapere)', clues: ['saper', 'sapid', 'insipid', 'taste'] },
  sap: { meaning: 'to taste, be wise (Latin sapere)', clues: ['saper', 'sapid', 'sapien', 'wise', 'taste'] },
  trep: { meaning: 'to tremble (Latin trepidus)', clues: ['trepid', 'trembl', 'alarm'] },
  fort: { meaning: 'strong, brave (Latin fortis)', clues: ['fortis', 'fortitud', 'strong', 'strength'] },
  sol: { meaning: 'alone, single (Latin sōlus)', clues: ['solus', 'solitud', 'alone', 'solitar'] },
  plen: { meaning: 'full (Latin plēnus)', clues: ['plenus', 'plenitud', 'full'] },
  rect: { meaning: 'straight, right (Latin rēctus)', clues: ['rectus', 'reger', 'straight', 'upright'] },
  serv: { meaning: 'slave, serve (Latin servus)', clues: ['servus', 'servir', 'servitud', 'slave', 'serve'] },
  grat: { meaning: 'pleasing, thankful (Latin grātus)', clues: ['gratus', 'gratitud', 'thank', 'pleas'] },
  apt: { meaning: 'fitted, suited (Latin aptus)', clues: ['aptus', 'aptitud', 'fit'] },
  frag: { meaning: 'to break (Latin frangere)', clues: ['frang', 'fragil', 'fract', 'break'] },
  fract: { meaning: 'to break (Latin frangere)', clues: ['frang', 'fract', 'break'] },
  doc: { meaning: 'to teach (Latin docēre)', clues: ['docer', 'docil', 'doct', 'teach'] },
  tact: { meaning: 'to touch (Latin tangere)', clues: ['tang', 'tact', 'touch'] },
  tang: { meaning: 'to touch (Latin tangere)', clues: ['tang', 'tact', 'touch'] },
  puer: { meaning: 'boy, child (Latin puer)', clues: ['puer', 'boy', 'child'] },
  sen: { meaning: 'old (Latin senex)', clues: ['senex', 'senil', 'old'] },
  vir: { meaning: 'man, vigor (Latin vir)', clues: ['viril', 'man', 'manly'] },
  host: { meaning: 'stranger, enemy (Latin hostis)', clues: ['hostis', 'hostil', 'enemy', 'stranger'] },
  fut: { meaning: 'to pour out easily (Latin fūtilis)', clues: ['futil', 'fundere', 'pour', 'leaky'] },
  fert: { meaning: 'to bear, produce (Latin ferre)', clues: ['fertil', 'ferre', 'bear', 'carry'] },
  fer: { meaning: 'to bear, carry (Latin ferre)', clues: ['ferre', 'phor', 'bear', 'carry'] },
  phor: { meaning: 'to bear, carry (Greek pherein)', clues: ['pher', 'phor', 'bear', 'carry'] },
  culp: { meaning: 'fault, blame (Latin culpa)', clues: ['culpa', 'blame', 'fault', 'guilt'] },
  tempor: { meaning: 'time (Latin tempus)', clues: ['tempus', 'tempor', 'time'] },
  corpor: { meaning: 'body (Latin corpus)', clues: ['corpus', 'corpor', 'body'] },
  corp: { meaning: 'body (Latin corpus)', clues: ['corpus', 'corpor', 'body'] },
  sanguin: { meaning: 'blood (Latin sanguis)', clues: ['sanguis', 'sanguin', 'blood'] },
  somn: { meaning: 'sleep (Latin somnus)', clues: ['somnus', 'somn', 'sleep'] },
  nocturn: { meaning: 'of the night (Latin nocturnus)', clues: ['nox', 'noct', 'night'] },
  diurn: { meaning: 'of the day (Latin diurnus)', clues: ['dies', 'diurn', 'day'] },
  matern: { meaning: 'motherly (Latin māternus)', clues: ['mater', 'mother'] },
  patern: { meaning: 'fatherly (Latin paternus)', clues: ['pater', 'father'] },
  fratern: { meaning: 'brotherly (Latin frāternus)', clues: ['frater', 'brother'] },
  vern: { meaning: 'spring (Latin vēr)', clues: ['vernal', 'spring'] },
  sanct: { meaning: 'sacred, holy (Latin sānctus)', clues: ['sanct', 'sancir', 'holy', 'sacred'] },
  agr: { meaning: 'field, land (Latin ager)', clues: ['ager', 'agrari', 'field', 'land'] },
  mund: { meaning: 'world (Latin mundus)', clues: ['mundus', 'mundan', 'world'] },
  urb: { meaning: 'city (Latin urbs)', clues: ['urbs', 'urban', 'city'] },
  anim: { meaning: 'breath, spirit, mind (Latin animus)', clues: ['anim', 'spirit', 'soul', 'mind', 'breath'] },
  magn: { meaning: 'great, large (Latin magnus)', clues: ['magnus', 'magnitud', 'great', 'large'] },
  mult: { meaning: 'many (Latin multus)', clues: ['multus', 'multitud', 'many'] },
  memor: { meaning: 'mindful, remembering (Latin memor)', clues: ['memor', 'mindful', 'rememb'] },
  nomin: { meaning: 'name (Latin nōmen)', clues: ['nomen', 'nomin', 'name'] },
  nov: { meaning: 'new (Latin novus)', clues: ['novus', 'novel', 'new'] },
  pac: { meaning: 'peace (Latin pāx)', clues: ['pax', 'pac', 'peace'] },
  grav: { meaning: 'heavy, serious (Latin gravis)', clues: ['gravis', 'gravit', 'heavy'] },
  lev: { meaning: 'light in weight, lift (Latin levis)', clues: ['levis', 'levit', 'leviar', 'light', 'lift'] },
  liber: { meaning: 'free (Latin līber)', clues: ['liber', 'free'] },
  jur: { meaning: 'law, oath (Latin iūs)', clues: ['ius', 'iur', 'jur', 'law', 'oath'] },
  judic: { meaning: 'judge (Latin iūdex)', clues: ['iudex', 'judic', 'judge'] },
  leg: { meaning: 'to read, choose, or law (Latin legere / lēx)', clues: ['leger', 'lex', 'legis', 'read', 'choose', 'law'] },
  lect: { meaning: 'to gather, read, choose (Latin legere)', clues: ['leger', 'lect', 'read', 'choose', 'gather'] },
  mit: { meaning: 'to send (Latin mittere)', clues: ['mitter', 'miss', 'send'] },
  miss: { meaning: 'to send (Latin mittere)', clues: ['mitter', 'miss', 'send'] },
  mov: { meaning: 'to move (Latin movēre)', clues: ['mover', 'mot', 'move'] },
  mot: { meaning: 'to move (Latin movēre)', clues: ['mover', 'mot', 'move'] },
  mut: { meaning: 'to change (Latin mūtāre)', clues: ['mutar', 'mutab', 'change'] },
  nat: { meaning: 'to be born (Latin nāscī)', clues: ['nasci', 'natus', 'born', 'birth'] },
  nav: { meaning: 'ship (Latin nāvis)', clues: ['navis', 'ship', 'sail'] },
  path: { meaning: 'feeling, suffering (Greek pathos)', clues: ['pathos', 'path', 'feel', 'suffer'] },
  anthrop: { meaning: 'human, humankind (Greek anthrōpos)', clues: ['anthrop', 'human', 'man'] },
  gyn: { meaning: 'woman (Greek gynē)', clues: ['gyn', 'gun', 'woman'] },
  soph: { meaning: 'wise, wisdom (Greek sophos)', clues: ['soph', 'wise', 'wisdom'] },
  graph: { meaning: 'to write, draw (Greek graphein)', clues: ['graph', 'write', 'draw'] },
  log: { meaning: 'word, reason, study (Greek logos)', clues: ['logos', 'logia', 'word', 'speech', 'study'] },
  arch: { meaning: 'rule, chief, first (Greek arkhē)', clues: ['arkh', 'arch', 'rule', 'chief', 'first'] },
  crat: { meaning: 'power, rule (Greek kratos)', clues: ['krat', 'crat', 'power', 'rule'] },
  dem: { meaning: 'people (Greek dēmos)', clues: ['demos', 'people'] },
  thet: { meaning: 'placed, set (Greek tithenai)', clues: ['tithen', 'thet', 'thes', 'place', 'put'] },
  thes: { meaning: 'placing, proposition (Greek thesis)', clues: ['tithen', 'thesis', 'place', 'put'] },
  clast: { meaning: 'broken, breaker (Greek klastos)', clues: ['klast', 'clast', 'break'] },
  antho: { meaning: 'flower, blossom (Greek anthos)', clues: ['anthos', 'flower'] },
  anth: { meaning: 'flower, blossom (Greek anthos)', clues: ['anthos', 'flower'] },
};

