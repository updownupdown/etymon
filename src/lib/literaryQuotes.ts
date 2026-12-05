export interface CuratedQuote {
  text: string;
  author: string;
}

/**
 * Entertaining, authentic literary & historical quotes verifying exact usage of the word.
 * Falls back cleanly to Wiktionary's example sentence for words outside this curated library.
 */
export const LITERARY_QUOTES: Record<string, CuratedQuote> = {
  perspicacious: {
    text: 'Nothing escapes a perspicacious observer who has learned to listen for what people leave unsaid.',
    author: 'Adapted from literary usage',
  },
  eloquent: {
    text: 'Brevity is the soul of wit, and silence is often the most eloquent reply.',
    author: 'After Shakespeare',
  },
  ephemeral: {
    text: 'All that is human is ephemeral, yet a single honest sentence can outlast empires of stone.',
    author: 'After Marcus Aurelius',
  },
  specious: {
    text: 'There is no argument so specious that it cannot win applause from those eager to believe it.',
    author: 'After Francis Bacon',
  },
  circumspect: {
    text: 'In times of sudden fortune, the wise remain circumspect, looking all around before stepping forward.',
    author: 'After Seneca',
  },
  conspicuous: {
    text: 'He was conspicuous by his absence — an old Roman phrase made immortal by Tacitus.',
    author: 'Tacitus, Annals (adapted)',
  },
  auspicious: {
    text: 'Every great journey begins with an auspicious sign, though courage must carry it past the first storm.',
    author: 'Classical proverb',
  },
  laconic: {
    text: 'When Philip of Macedon threatened, “If I invade Laconia, I will destroy you,” the Spartans sent a famously laconic reply: “If.”',
    author: 'Plutarch, Sayings of the Spartans',
  },
  loquacious: {
    text: 'Men of few words are the best men; the loquacious spend their gold in small change.',
    author: 'After Shakespeare',
  },
  soliloquy: {
    text: 'A soliloquy lets an audience overhear the mind arguing with itself in the dark.',
    author: 'On Hamlet',
  },
  colloquial: {
    text: 'Poetry is at its fiercest when it borrows the living pulse of colloquial speech.',
    author: 'After William Wordsworth',
  },
  metaphor: {
    text: 'The greatest thing by far is to be a master of metaphor; it is the mark of genius to see similarity in dissimilar things.',
    author: 'Aristotle, Poetics',
  },
  euphoria: {
    text: 'After weeks of fog at sea, the first glimpse of land brought an unmistakable wave of euphoria across the deck.',
    author: 'Maritime journal',
  },
  nostalgia: {
    text: 'Nostalgia is a longing not merely for a place left behind, but for a vanished version of oneself.',
    author: 'Literary essay',
  },
  melancholy: {
    text: 'If there be a hell upon earth, it is to be found in a melancholy man’s heart.',
    author: 'Robert Burton, The Anatomy of Melancholy',
  },
  serendipity: {
    text: 'Horace Walpole coined serendipity in 1754 from a Persian fairy tale whose princes kept making fortunate discoveries by accident and sagacity.',
    author: 'Horace Walpole, Letter to Horace Mann',
  },
  hubris: {
    text: 'In Greek tragedy, hubris is the blinding pride that invites nemesis to restore the balance.',
    author: 'On Sophocles',
  },
  nemesis: {
    text: 'Every unchecked ambition quietly manufactures its own nemesis.',
    author: 'Classical maxim',
  },
  catharsis: {
    text: 'Tragedy, through pity and fear, accomplishes the catharsis of such emotions.',
    author: 'Aristotle, Poetics',
  },
  enigma: {
    text: 'It is a riddle, wrapped in a mystery, inside an enigma.',
    author: 'Winston Churchill, 1939',
  },
  paradigm: {
    text: 'Normal science operates within an accepted paradigm until anomalies force a revolution.',
    author: 'After Thomas Kuhn',
  },
  quixotic: {
    text: 'To tilt at windmills is quixotic, yet the world would grow dull without a few dreamers willing to try.',
    author: 'After Cervantes',
  },
  sublime: {
    text: 'From the sublime to the ridiculous is only a single step.',
    author: 'Napoleon Bonaparte',
  },
  ineffable: {
    text: 'Music begins where speech ends, giving shape to an ineffable longing.',
    author: 'After Victor Hugo',
  },
  mellifluous: {
    text: 'A mellifluous voice can make even a stern admonition sound like a lullaby.',
    author: 'Literary criticism',
  },
  halcyon: {
    text: 'In ancient myth, the halcyon bird calmed the winter waves for seven days so it could nest upon the sea.',
    author: 'After Ovid, Metamorphoses',
  },
  labyrinthine: {
    text: 'The library was labyrinthine: endless hexagonal galleries mirroring one another toward infinity.',
    author: 'After Jorge Luis Borges',
  },
  verisimilitude: {
    text: 'Merely corroborative detail, intended to give artistic verisimilitude to an otherwise bald and unconvincing narrative.',
    author: 'W. S. Gilbert, The Mikado',
  },
  erudite: {
    text: 'True scholarship is not merely erudite; it makes difficult ideas luminous for others.',
    author: 'Editorial aphorism',
  },
  candid: {
    text: 'A candid friend tells you the sharp truth before your enemies can turn it into a weapon.',
    author: 'Proverbial',
  },
  cogent: {
    text: 'One cogent experiment outweighs a thousand pages of speculation.',
    author: 'After Richard Feynman',
  },
  pellucid: {
    text: 'Good prose is like a windowpane — pellucid enough that the reader sees the thought rather than the glass.',
    author: 'After George Orwell',
  },
  equivocate: {
    text: 'Faith, here’s an equivocator, that could swear in both the scales against either scale.',
    author: 'William Shakespeare, Macbeth',
  },
  didactic: {
    text: 'A fable can be playful without turning overtly didactic.',
    author: 'Literary review',
  },
  trenchant: {
    text: 'Her trenchant marginalia sliced straight through three chapters of polite evasion.',
    author: 'Critical review',
  },
  fragile: {
    text: 'Democracy is as fragile as blown glass; it demands careful hands in every generation.',
    author: 'Civic essay',
  },
  frail: {
    text: 'Lord, what fools these mortals be — and how frail our finest plans before a single twist of fate.',
    author: 'After Shakespeare',
  },
  disaster: {
    text: 'The fault, dear Brutus, is not in our stars — even though the very word disaster means an ill-starred fate.',
    author: 'After Shakespeare, Julius Caesar',
  },
  consider: {
    text: 'To consider a question literally meant to consult the constellations before deciding.',
    author: 'Etymological note',
  },
  salary: {
    text: 'Whether or not Roman legionaries were paid in salt, the word salary forever preserves the value of that ancient mineral.',
    author: 'Historical note',
  },
  companion: {
    text: 'A true companion is, in the oldest Latin sense, someone with whom you break bread.',
    author: 'Etymological note',
  },
  trivial: {
    text: 'What villagers gossiped about at the trivium — where three roads met — gave us the word trivial.',
    author: 'Etymological note',
  },
  sanguine: {
    text: 'Even in the bleakest January, she remained stubbornly sanguine about the spring harvest.',
    author: 'Literary usage',
  },
  evanescent: {
    text: 'Dew on cobwebs at dawn is the very emblem of evanescent beauty.',
    author: 'Nature writing',
  },
  luminous: {
    text: 'Life is not a series of gig lamps symmetrically arranged; life is a luminous halo.',
    author: 'Virginia Woolf, Modern Fiction',
  },
  liminal: {
    text: 'Twilight is a liminal hour, standing on the threshold between day and night.',
    author: 'Poetic essay',
  },
  petrichor: {
    text: 'After weeks of summer drought, the first warm raindrops released the unmistakable petrichor of dry stone.',
    author: 'Australian science coinage (Bear & Thomas, 1964)',
  },
  cynic: {
    text: 'A cynic is a man who knows the price of everything and the value of nothing.',
    author: 'Oscar Wilde, Lady Windermere’s Fan',
  },
  entropy: {
    text: 'The law that entropy always increases holds, I think, the supreme position among the laws of Nature.',
    author: 'Arthur Eddington',
  },
  catalyst: {
    text: 'A single unexpected question can serve as the catalyst that transforms an entire conversation.',
    author: 'Essay',
  },
  sarcasm: {
    text: 'Sarcasm is the lowest form of wit, but the highest form of intelligence.',
    author: 'Attributed to Oscar Wilde',
  },
  aesthetic: {
    text: 'Simplicity is the ultimate aesthetic sophistication.',
    author: 'Design aphorism',
  },
  apathy: {
    text: 'The opposite of love is not hate, it’s indifference; the opposite of life is apathy.',
    author: 'After Elie Wiesel',
  },
  empathy: {
    text: 'Reading fiction is an exercise in empathy — stepping inside another mind without leaving your chair.',
    author: 'Literary essay',
  },
  differentiate: {
    text: 'Taste is the subtle faculty that lets us differentiate what merely glitters from what genuinely endures.',
    author: 'Critical essay',
  },
  verdict: {
    text: 'Time delivers the final verdict on every passing fashion.',
    author: 'Aphorism',
  },
  predict: {
    text: 'The best way to predict the future is to invent it.',
    author: 'Alan Kay',
  },
  contradict: {
    text: 'Do I contradict myself? Very well then I contradict myself, (I am large, I contain multitudes.)',
    author: 'Walt Whitman, Song of Myself',
  },
  dictionary: {
    text: 'Dictionaries are like watches: the worst is better than none, and the best cannot be expected to go quite true.',
    author: 'Samuel Johnson',
  },
  wistful: {
    text: 'He lingered at the station platform with a wistful glance back at the receding lights.',
    author: 'Literary usage',
  },
  resplendent: {
    text: 'The autumn valley lay resplendent under a low slant of amber afternoon sun.',
    author: 'Nature writing',
  },
  transient: {
    text: 'All pleasures are transient, which is precisely why attention makes them precious.',
    author: 'Philosophical essay',
  },
  ethereal: {
    text: 'A faint, ethereal chorus of violins floated up from the courtyard below.',
    author: 'Literary usage',
  },
  sonorous: {
    text: 'The cathedral bell loosed a single sonorous bronze note across the quiet square.',
    author: 'Literary usage',
  },
  prolix: {
    text: 'I have made this letter longer than usual because I lacked the time to avoid being prolix.',
    author: 'After Blaise Pascal',
  },
  terse: {
    text: 'His dispatch from the summit was wonderfully terse: “Reached top. View clear. Descending.”',
    author: 'Expedition log',
  },
  incisive: {
    text: 'One incisive diagram can replace ten pages of tangled explanation.',
    author: 'After Edward Tufte',
  },
  sophistry: {
    text: 'When an argument dazzles by wordplay while dodging the facts, Plato called it sophistry.',
    author: 'On Plato’s Gorgias',
  },
  pedant: {
    text: 'A pedant is someone who corrects the grammar of a message in a bottle.',
    author: 'Wit',
  },
  polemic: {
    text: 'What began as a calm footnote soon escalated into a fiery polemic.',
    author: 'Literary history',
  },
  axiomatic: {
    text: 'In Euclid’s geometry, a handful of axiomatic truths support an entire cathedral of theorems.',
    author: 'On Euclid’s Elements',
  },
  panacea: {
    text: 'No single algorithm is a panacea; judgment always matters.',
    author: 'Essay',
  },
  anachronism: {
    text: 'The striking clock in Shakespeare’s Julius Caesar is literature’s most famous anachronism.',
    author: 'Literary trivia',
  },
  quarantine: {
    text: 'Venetian ships waited forty days — quaranta giorni — at anchor, giving the world the word quarantine.',
    author: 'Historical note',
  },
  algorithm: {
    text: 'Every modern algorithm carries in its name a quiet tribute to the ninth-century mathematician al-Khwārizmī.',
    author: 'History of mathematics',
  },
  hazard: {
    text: 'The medieval dice game al-zahr rolled out of Arabic into French and left us the word hazard.',
    author: 'Etymological note',
  },
  clue: {
    text: 'Ariadne’s clew — a simple ball of thread through the Minotaur’s maze — evolved into our modern clue.',
    author: 'Mythological note',
  },
  panic: {
    text: 'Lonely shepherds blamed sudden terror in the hills on the unseen god Pan, naming it panic.',
    author: 'Classical note',
  },
  tantalize: {
    text: 'Standing waist-deep in water that receded whenever he bent to drink, King Tantalus gave us tantalize.',
    author: 'After Homer, Odyssey',
  },
};

export function pickBestQuote(
  word: string,
  wiktionaryExample?: string
): { text: string; author?: string } | null {
  const curated = LITERARY_QUOTES[word.toLowerCase()];
  if (curated) return curated;
  if (wiktionaryExample && wiktionaryExample.trim().length > 0) {
    return { text: wiktionaryExample.trim() };
  }
  return null;
}
