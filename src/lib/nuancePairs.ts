export interface NuanceGroup {
  id: string;
  words: { word: string; note: string }[];
}

const NUANCE_GROUPS: NuanceGroup[] = [
  {
    id: 'perspicacious-perspicuous',
    words: [
      { word: 'perspicacious', note: 'keenly perceptive and insightful (describing a mind)' },
      { word: 'perspicuous', note: 'clearly expressed and easy to understand (describing writing or speech)' },
    ],
  },
  {
    id: 'venal-venial',
    words: [
      { word: 'venal', note: 'open to bribery; corrupt (from Latin vēnum, “sale”)' },
      { word: 'venial', note: 'minor and easily forgiven (from Latin venia, “pardon”)' },
    ],
  },
  {
    id: 'empathy-sympathy',
    words: [
      { word: 'empathy', note: 'feeling directly inside another person’s emotional state' },
      { word: 'sympathy', note: 'feeling compassion or sorrow alongside someone else' },
    ],
  },
  {
    id: 'cavalier-nonchalant',
    words: [
      { word: 'cavalier', note: 'dismissively offhand toward something serious' },
      { word: 'nonchalant', note: 'casually calm and unconcerned without arrogance' },
    ],
  },
  {
    id: 'complacent-complaisant',
    words: [
      { word: 'complacent', note: 'smugly self-satisfied and unaware of danger' },
      { word: 'complaisant', note: 'eager to please and obligingly agreeable' },
    ],
  },
  {
    id: 'flout-flaunt',
    words: [
      { word: 'flout', note: 'to openly defy or mock a rule or convention' },
      { word: 'flaunt', note: 'to display ostentatiously to attract notice' },
    ],
  },
  {
    id: 'disinterested-uninterested',
    words: [
      { word: 'disinterested', note: 'impartial and unbiased, with no personal stake' },
      { word: 'uninterested', note: 'bored or lacking curiosity' },
    ],
  },
  {
    id: 'affect-effect',
    words: [
      { word: 'affect', note: 'usually a verb meaning to influence or alter' },
      { word: 'effect', note: 'usually a noun meaning a result (or verb: to bring about)' },
    ],
  },
  {
    id: 'elicit-illicit',
    words: [
      { word: 'elicit', note: 'to draw out a response, truth, or reaction' },
      { word: 'illicit', note: 'forbidden by law, rules, or custom' },
    ],
  },
  {
    id: 'tortuous-torturous',
    words: [
      { word: 'tortuous', note: 'full of twists, turns, or winding complexity' },
      { word: 'torturous', note: 'causing extreme pain, agony, or suffering' },
    ],
  },
  {
    id: 'enormity-enormousness',
    words: [
      { word: 'enormity', note: 'extreme wickedness or the grave scale of a tragedy' },
      { word: 'enormousness', note: 'vast physical size or sheer magnitude' },
    ],
  },
  {
    id: 'ingenuous-disingenuous-ingenious',
    words: [
      { word: 'ingenuous', note: 'innocent, candid, and unsuspicious' },
      { word: 'disingenuous', note: 'insincere; pretending to know less than one does' },
      { word: 'ingenious', note: 'clever, inventive, and brilliantly resourceful' },
    ],
  },
  {
    id: 'proscribe-prescribe',
    words: [
      { word: 'proscribe', note: 'to officially forbid, outlaw, or condemn' },
      { word: 'prescribe', note: 'to recommend or authorize a remedy or rule' },
    ],
  },
  {
    id: 'enervate-energize',
    words: [
      { word: 'enervate', note: 'to drain of energy and weaken (literally “cut the sinews”)' },
      { word: 'energize', note: 'to fill with vitality, enthusiasm, or power' },
    ],
  },
  {
    id: 'mendacious-meretricious',
    words: [
      { word: 'mendacious', note: 'untruthful and given to lying' },
      { word: 'meretricious', note: 'flashily attractive on the surface yet cheap or hollow' },
    ],
  },
  {
    id: 'perquisite-prerequisite',
    words: [
      { word: 'perquisite', note: 'an extra perk or privilege of a job or office' },
      { word: 'prerequisite', note: 'a condition required beforehand' },
    ],
  },
  {
    id: 'reticent-reluctant',
    words: [
      { word: 'reticent', note: 'reserved and inclined to keep silent' },
      { word: 'reluctant', note: 'unwilling or hesitant to act' },
    ],
  },
  {
    id: 'tenuous-tentative',
    words: [
      { word: 'tenuous', note: 'very weak, slender, or insubstantial' },
      { word: 'tentative', note: 'provisional, uncertain, and subject to change' },
    ],
  },
  {
    id: 'credulous-credible',
    words: [
      { word: 'credulous', note: 'overly ready to believe things without proof' },
      { word: 'credible', note: 'trustworthy and convincing enough to be believed' },
    ],
  },
  {
    id: 'epigram-epitaph-epigraph',
    words: [
      { word: 'epigram', note: 'a brief, witty, pointed remark or poem' },
      { word: 'epitaph', note: 'an inscription honoring someone on a tomb' },
      { word: 'epigraph', note: 'a short quotation set at the start of a book or chapter' },
    ],
  },
  {
    id: 'allude-elude',
    words: [
      { word: 'allude', note: 'to refer indirectly or hint at something' },
      { word: 'elude', note: 'to escape from or evade capture or understanding' },
    ],
  },
  {
    id: 'amoral-immoral',
    words: [
      { word: 'amoral', note: 'outside morality altogether; unconcerned with right or wrong' },
      { word: 'immoral', note: 'actively violating moral principles' },
    ],
  },
  {
    id: 'appraise-apprise',
    words: [
      { word: 'appraise', note: 'to assess the value, quality, or worth of something' },
      { word: 'apprise', note: 'to inform or notify someone of news' },
    ],
  },
  {
    id: 'bemused-amused',
    words: [
      { word: 'bemused', note: 'puzzled, bewildered, or lost in thought' },
      { word: 'amused', note: 'entertained or finding something funny' },
    ],
  },
  {
    id: 'censor-censure',
    words: [
      { word: 'censor', note: 'to suppress or remove objectionable material' },
      { word: 'censure', note: 'to express stern formal disapproval or rebuke' },
    ],
  },
  {
    id: 'discrete-discreet',
    words: [
      { word: 'discrete', note: 'individually separate and distinct' },
      { word: 'discreet', note: 'careful, tactful, and mindful of privacy' },
    ],
  },
  {
    id: 'eminent-imminent',
    words: [
      { word: 'eminent', note: 'famous, distinguished, and respected in a field' },
      { word: 'imminent', note: 'about to happen very soon' },
    ],
  },
  {
    id: 'exacerbate-exasperate',
    words: [
      { word: 'exacerbate', note: 'to make an existing problem or pain worse' },
      { word: 'exasperate', note: 'to irritate or frustrate someone intensely' },
    ],
  },
  {
    id: 'fortuitous-fortunate',
    words: [
      { word: 'fortuitous', note: 'happening by sheer chance (often happily so)' },
      { word: 'fortunate', note: 'blessed with good luck or favorable outcomes' },
    ],
  },
  {
    id: 'imply-infer',
    words: [
      { word: 'imply', note: 'to suggest indirectly (what the speaker does)' },
      { word: 'infer', note: 'to deduce from evidence (what the listener does)' },
    ],
  },
  {
    id: 'loath-loathe',
    words: [
      { word: 'loath', note: 'adjective meaning reluctant or unwilling' },
      { word: 'loathe', note: 'verb meaning to feel intense disgust or hatred' },
    ],
  },
  {
    id: 'luxuriant-luxurious',
    words: [
      { word: 'luxuriant', note: 'lush, abundant, and richly growing' },
      { word: 'luxurious', note: 'opulent, sumptuous, and richly comfortable' },
    ],
  },
  {
    id: 'mitigate-militate',
    words: [
      { word: 'mitigate', note: 'to soften, lessen, or reduce severity' },
      { word: 'militate', note: 'to act as a strong force against (usually “militate against”)' },
    ],
  },
  {
    id: 'noisome-noisy',
    words: [
      { word: 'noisome', note: 'foul-smelling, offensive, or noxious (from “annoy”, not “noise”)' },
      { word: 'noisy', note: 'loud or full of sound' },
    ],
  },
  {
    id: 'officious-official',
    words: [
      { word: 'officious', note: 'intrusively pushy in offering unwanted advice or authority' },
      { word: 'official', note: 'formally authorized or relating to a public office' },
    ],
  },
  {
    id: 'palate-palette',
    words: [
      { word: 'palate', note: 'the roof of the mouth or a person’s sense of taste' },
      { word: 'palette', note: 'an artist’s mixing board or range of colors' },
    ],
  },
  {
    id: 'penultimate-ultimate',
    words: [
      { word: 'penultimate', note: 'second to last (Latin paene “almost” + ultimus “last”)' },
      { word: 'ultimate', note: 'final, furthest, or greatest' },
    ],
  },
  {
    id: 'precipitate-precipitous',
    words: [
      { word: 'precipitate', note: 'rashly hasty, or to trigger suddenly' },
      { word: 'precipitous', note: 'dangerously steep like a cliff' },
    ],
  },
  {
    id: 'presumptuous-presumptive',
    words: [
      { word: 'presumptuous', note: 'overstepping bounds with bold arrogance' },
      { word: 'presumptive', note: 'assumed by reasonable expectation (e.g., heir presumptive)' },
    ],
  },
  {
    id: 'refute-rebut',
    words: [
      { word: 'refute', note: 'to decisively prove a claim false' },
      { word: 'rebut', note: 'to offer counterarguments disputing a claim' },
    ],
  },
  {
    id: 'specious-spurious',
    words: [
      { word: 'specious', note: 'superficially plausible yet subtly fallacious' },
      { word: 'spurious', note: 'fake, forged, or lacking genuine validity' },
    ],
  },
  {
    id: 'turgid-turbid',
    words: [
      { word: 'turgid', note: 'swollen, or pompously overinflated in style' },
      { word: 'turbid', note: 'cloudy, muddy, or stirred up with sediment' },
    ],
  },
  {
    id: 'voracious-veracious',
    words: [
      { word: 'voracious', note: 'ravenous; devouring eagerly in huge quantities' },
      { word: 'veracious', note: 'truthful, accurate, and habitually honest' },
    ],
  },
  {
    id: 'simple-simplistic',
    words: [
      { word: 'simple', note: 'plain, clear, and uncomplicated (neutral or positive)' },
      { word: 'simplistic', note: 'oversimplified to the point of ignoring real complexity' },
    ],
  },
  {
    id: 'climactic-climatic',
    words: [
      { word: 'climactic', note: 'relating to a dramatic peak or climax' },
      { word: 'climatic', note: 'relating to weather patterns or climate' },
    ],
  },
  {
    id: 'emigrate-immigrate',
    words: [
      { word: 'emigrate', note: 'to leave one’s own country to settle elsewhere (e- “out”)' },
      { word: 'immigrate', note: 'to move into a new country to live (im- “in”)' },
    ],
  },
];

const NUANCE_BY_WORD = new Map<string, NuanceGroup>();
for (const group of NUANCE_GROUPS) {
  for (const item of group.words) {
    NUANCE_BY_WORD.set(item.word.toLowerCase(), group);
  }
}

export function getNuanceGroupForWord(wordId: string): NuanceGroup | null {
  return NUANCE_BY_WORD.get(wordId.toLowerCase()) || null;
}
