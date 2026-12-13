export interface DoubletPair {
  left: string;
  right: string;
  source: string;
  sourceLang: string;
  note: string;
}

/**
 * Compact 15-pair starter deck for instant 0ms first render before `public/data/doublets.json`
 * (1,000+ verified etymological doublet pairs) finishes loading in the background.
 */
export const STARTER_DOUBLETS: DoubletPair[] = [
  {
    left: 'fragile',
    right: 'frail',
    source: 'fragilis',
    sourceLang: 'Latin',
    note: '“Frail” softened through Old French; “fragile” was borrowed straight from Latin.',
  },
  {
    left: 'hostel',
    right: 'hospital',
    source: 'hospitāle',
    sourceLang: 'Latin',
    note: 'Old French eroded hospitāle into “hostel” (and “hotel”); scholars later took “hospital” directly.',
  },
  {
    left: 'royal',
    right: 'regal',
    source: 'rēgālis',
    sourceLang: 'Latin',
    note: '“Royal” passed through Old French roial; “regal” kept the crisp Latin g.',
  },
  {
    left: 'loyal',
    right: 'legal',
    source: 'lēgālis',
    sourceLang: 'Latin',
    note: 'Both come from Latin lēx (“law”) — Old French voiced and vocalized the g into “loyal”.',
  },
  {
    left: 'crypt',
    right: 'grotto',
    source: 'κρυπτή',
    sourceLang: 'Ancient Greek',
    note: 'Italian grotta reshaped Greek kryptē (“hidden vault”), while scholars borrowed “crypt” intact.',
  },
  {
    left: 'cipher',
    right: 'zero',
    source: 'صِفْر',
    sourceLang: 'Arabic',
    note: 'Arabic ṣifr (“empty”) entered Italian as zefiro → “zero” and Medieval Latin as cifra → “cipher”.',
  },
  {
    left: 'shirt',
    right: 'skirt',
    source: '*skurtijǭ',
    sourceLang: 'Proto-Germanic',
    note: 'Old English palatalized sk- to sh- (“shirt”), while Old Norse skyrta kept hard sk- (“skirt”).',
  },
  {
    left: 'cattle',
    right: 'capital',
    source: 'capitālis',
    sourceLang: 'Latin',
    note: 'Anglo-Norman catel (“movable wealth, livestock”) and learned “capital” share Latin caput (“head”).',
  },
  {
    left: 'grammar',
    right: 'glamour',
    source: 'grammatica',
    sourceLang: 'Latin',
    note: 'Scots altered “grammar” (learning, occult spellcraft) into “glamour” — magical allure!',
  },
  {
    left: 'treason',
    right: 'tradition',
    source: 'trāditiō',
    sourceLang: 'Latin',
    note: 'Latin trāditiō (“handing over”) split into handing down customs (“tradition”) vs. handing over to enemies (“treason”).',
  },
  {
    left: 'guest',
    right: 'hostile',
    source: '*gʰóstis',
    sourceLang: 'PIE',
    note: 'PIE *gʰóstis (“stranger”) became Germanic “guest” via hospitality and Latin hostis (“enemy”) → “hostile”.',
  },
  {
    left: 'warden',
    right: 'guardian',
    source: '*wardōną',
    sourceLang: 'Proto-Germanic',
    note: 'Norman French kept Germanic w- (“warden”), whereas Central French turned w- into gu- (“guardian”).',
  },
  {
    left: 'potion',
    right: 'poison',
    source: 'pōtiō',
    sourceLang: 'Latin',
    note: 'Old French shifted Latin pōtiō (“a draught”) into “poison” (a lethal draught); “potion” was re-borrowed.',
  },
  {
    left: 'adamant',
    right: 'diamond',
    source: 'ἀδάμας',
    sourceLang: 'Ancient Greek',
    note: 'Greek adámas (“untameable”) yielded both unyielding “adamant” and Medieval Latin diamās → “diamond”.',
  },
  {
    left: 'flower',
    right: 'bloom',
    source: '*bʰleh₃-',
    sourceLang: 'PIE',
    note: 'PIE *bʰleh₃- (“to blossom”) entered English via Old Norse blómi (“bloom”) and Old French flor (“flower”).',
  },
];
