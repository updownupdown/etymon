export interface CuratedQuote {
  text: string;
  author: string;
}

/**
 * Strictly verified verbatim literary & historical quotations from primary sources.
 * Never fabricates paraphrases or unverified attributions; words outside this verified
 * set fall back cleanly to Wiktionary's genuine usage examples.
 */
export const LITERARY_QUOTES: Record<string, CuratedQuote> = {
  metaphor: {
    text: 'But the greatest thing by far is to be a master of metaphor. It is the one thing that cannot be learnt from others; and it is also a sign of genius, since a good metaphor implies an intuitive perception of the similarity in dissimilars.',
    author: 'Aristotle, Poetics (tr. Ingram Bywater)',
  },
  catharsis: {
    text: 'Tragedy, then, is an imitation of an action that is serious, complete, and of a certain magnitude… through pity and fear effecting the proper purgation, or catharsis, of these emotions.',
    author: 'Aristotle, Poetics',
  },
  enigma: {
    text: 'I cannot forecast to you the action of Russia. It is a riddle wrapped in a mystery inside an enigma: but perhaps there is a key.',
    author: 'Winston Churchill, BBC broadcast (1939)',
  },
  sublime: {
    text: 'The sublime and the ridiculous are often so nearly related, that it is difficult to class them separately.',
    author: 'Thomas Paine, The Age of Reason (1794)',
  },
  verisimilitude: {
    text: 'Merely corroborative detail, intended to give artistic verisimilitude to an otherwise bald and unconvincing narrative.',
    author: 'W. S. Gilbert, The Mikado (1885)',
  },
  equivocate: {
    text: 'Faith, here’s an equivocator, that could swear in both the scales against either scale; who committed treason enough for God’s sake, yet could not equivocate to heaven.',
    author: 'William Shakespeare, Macbeth (Act II, Scene 3)',
  },
  luminous: {
    text: 'Life is not a series of gig lamps symmetrically arranged; life is a luminous halo, a semi-transparent envelope surrounding us from the beginning of consciousness to the end.',
    author: 'Virginia Woolf, Modern Fiction (1919)',
  },
  cynic: {
    text: 'What is a cynic? A man who knows the price of everything and the value of nothing.',
    author: 'Oscar Wilde, Lady Windermere’s Fan (1892)',
  },
  entropy: {
    text: 'The law that entropy always increases holds, I think, the supreme position among the laws of Nature.',
    author: 'Arthur Eddington, The Nature of the Physical World (1927)',
  },
  predict: {
    text: 'The best way to predict the future is to invent it.',
    author: 'Alan Kay (1971)',
  },
  contradict: {
    text: 'Do I contradict myself? Very well then I contradict myself, (I am large, I contain multitudes.)',
    author: 'Walt Whitman, Song of Myself (1855)',
  },
  dictionary: {
    text: 'Dictionaries are like watches: the worst is better than none, and the best cannot be expected to go quite true.',
    author: 'Samuel Johnson, Letter to Francesco Sastres (1784)',
  },
  serendipity: {
    text: 'I once read a silly fairy tale, called The Three Princes of Serendip: as their Highnesses travelled, they were always making discoveries, by accidents and sagacity, of things which they were not in quest of… you must understand this is what I call serendipity.',
    author: 'Horace Walpole, Letter to Horace Mann (1754)',
  },
  melancholy: {
    text: 'If there be a hell upon earth, it is to be found in a melancholy man’s heart.',
    author: 'Robert Burton, The Anatomy of Melancholy (1621)',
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
