export interface PhonemeInfo {
  symbol: string;
  name: string;
  category: 'vowel' | 'diphthong' | 'consonant' | 'prosody';
  articulation: string;
  cue: string;
  examples: string[];
}

export const IPA_PHONEMES: PhonemeInfo[] = [
  // Prosody & Stress
  {
    symbol: 'ˈ',
    name: 'Primary Stress',
    category: 'prosody',
    articulation: 'Suprasegmental stress mark',
    cue: 'Placed immediately before the syllable carrying the strongest pitch, loudness, and length.',
    examples: ['ˈɛl.ə.kwənt', 'pəˈrɪf.ə.ri'],
  },
  {
    symbol: 'ˌ',
    name: 'Secondary Stress',
    category: 'prosody',
    articulation: 'Secondary rhythmic prominence',
    cue: 'Placed before a syllable with lighter emphasis than primary stress, common in long Latinate words.',
    examples: ['ˌpɜː.spɪˈkeɪ.ʃəs', 'ˌsɜː.kəmˈspɛkt'],
  },
  {
    symbol: 'ː',
    name: 'Length Mark',
    category: 'prosody',
    articulation: 'Vowel prolongation',
    cue: 'Indicates the preceding vowel is held noticeably longer (especially prominent in British RP).',
    examples: ['fleece /fliːs/', 'thought /θɔːt/'],
  },

  // Monophthong Vowels
  {
    symbol: 'iː',
    name: 'Long Close Front',
    category: 'vowel',
    articulation: 'Tongue high and forward, lips spread',
    cue: 'Like "ee" in fleece, panacea, or specious.',
    examples: ['specious', 'panacea', 'elitist'],
  },
  {
    symbol: 'ɪ',
    name: 'Near-Close Front',
    category: 'vowel',
    articulation: 'Tongue high-front but relaxed (lax)',
    cue: 'Short "i" as in kit, bit, or perspicacious.',
    examples: ['conspicuous', 'auspicious', 'liminal'],
  },
  {
    symbol: 'ɛ',
    name: 'Open-Mid Front',
    category: 'vowel',
    articulation: 'Mouth slightly open, tongue mid-front',
    cue: 'Short "e" as in dress, met, or eloquent.',
    examples: ['eloquent', 'ephemeral', 'metaphor'],
  },
  {
    symbol: 'æ',
    name: 'Near-Open Front',
    category: 'vowel',
    articulation: 'Jaw dropped, tongue flat and forward',
    cue: 'Flat "a" as in trap, candid, or catalyst.',
    examples: ['candid', 'catalyst', 'labyrinth'],
  },
  {
    symbol: 'ə',
    name: 'Schwa (Mid Central)',
    category: 'vowel',
    articulation: 'Completely relaxed neutral tongue & jaw',
    cue: 'The signature unstressed vowel of English — like the "a" in about or final syllable of sofa.',
    examples: ['ephemeral', 'perspicacious', 'euphoria'],
  },
  {
    symbol: 'ɜː',
    name: 'Long Mid Central',
    category: 'vowel',
    articulation: 'Stressed central tongue, slightly rounded',
    cue: 'Stressed "ur" sound as in nurse, bird, or fertile (r-colored /ɝ/ in General American).',
    examples: ['fertile', 'circumspect', 'terse'],
  },
  {
    symbol: 'ɝ',
    name: 'R-Colored Mid Central',
    category: 'vowel',
    articulation: 'Stressed central vowel with curled/bunched r-coloring',
    cue: 'General American "er/ir/ur" vowel in bird, verbal, or circumspect.',
    examples: ['verdict', 'fertile', 'terse'],
  },
  {
    symbol: 'ɚ',
    name: 'Unstressed R-Colored Schwa',
    category: 'vowel',
    articulation: 'Unstressed schwa with r-coloring',
    cue: 'General American final "-er/-yr" as in specter, cipher, or zephyr.',
    examples: ['specter', 'cipher', 'zephyr'],
  },
  {
    symbol: 'ʌ',
    name: 'Open-Mid Back Unrounded',
    category: 'vowel',
    articulation: 'Tongue low-mid and relaxed, lips unrounded',
    cue: 'Short "u" as in strut, subtle, or umbra.',
    examples: ['subtle', 'umbra', 'abundant'],
  },
  {
    symbol: 'ɑː',
    name: 'Open Back Unrounded',
    category: 'vowel',
    articulation: 'Jaw open wide, tongue low and back',
    cue: 'Broad "ah" as in palm, father, or sarcasm.',
    examples: ['sarcasm', 'facade', 'bravado'],
  },
  {
    symbol: 'ɑ',
    name: 'Open Back Unrounded',
    category: 'vowel',
    articulation: 'Jaw open wide, tongue low and back',
    cue: 'General American "o/a" as in lot, chronic, or laconic.',
    examples: ['laconic', 'chronic', 'anomaly'],
  },
  {
    symbol: 'ɒ',
    name: 'Open Back Rounded (UK)',
    category: 'vowel',
    articulation: 'Jaw low, tongue back, gentle lip rounding',
    cue: 'British RP short "o" as in lot, chronic, or laconic.',
    examples: ['laconic', 'chronic', 'anomaly'],
  },
  {
    symbol: 'ɔː',
    name: 'Open-Mid Back Rounded',
    category: 'vowel',
    articulation: 'Tongue mid-back, lips noticeably rounded',
    cue: 'Long "aw" as in thought, caution, or auspicious.',
    examples: ['auspicious', 'caution', 'august'],
  },
  {
    symbol: 'ʊ',
    name: 'Near-Close Back Rounded',
    category: 'vowel',
    articulation: 'Back of tongue high but lax, lips loosely rounded',
    cue: 'Short "oo" as in foot, book, or fulsome.',
    examples: ['book', 'fulsome', 'cushion'],
  },
  {
    symbol: 'uː',
    name: 'Long Close Back Rounded',
    category: 'vowel',
    articulation: 'Back of tongue very high, lips tightly rounded',
    cue: 'Long "oo" as in goose, luminous, or prudent.',
    examples: ['luminous', 'pellucid', 'prudent'],
  },

  // Diphthongs
  {
    symbol: 'eɪ',
    name: 'FACE Diphthong',
    category: 'diphthong',
    articulation: 'Glides smoothly from mid-front /e/ toward high-front /ɪ/',
    cue: 'Long "a" as in face, day, or perspicacious.',
    examples: ['perspicacious', 'loquacious', 'equivocate'],
  },
  {
    symbol: 'aɪ',
    name: 'PRICE Diphthong',
    category: 'diphthong',
    articulation: 'Glides from open /a/ up toward /ɪ/',
    cue: 'Long "i" as in price, time, or paradigm.',
    examples: ['paradigm', 'incisive', 'sublime'],
  },
  {
    symbol: 'ɔɪ',
    name: 'CHOICE Diphthong',
    category: 'diphthong',
    articulation: 'Glides from rounded back /ɔ/ forward to /ɪ/',
    cue: '"oy/oi" as in choice, poise, or adroit.',
    examples: ['poise', 'adroit', 'boisterous'],
  },
  {
    symbol: 'oʊ',
    name: 'GOAT Diphthong (US)',
    category: 'diphthong',
    articulation: 'Glides from mid-back rounded /o/ toward /ʊ/',
    cue: 'General American long "o" as in goat, colloquial, or omen.',
    examples: ['colloquial', 'prolix', 'omen'],
  },
  {
    symbol: 'əʊ',
    name: 'GOAT Diphthong (UK)',
    category: 'diphthong',
    articulation: 'Glides from central schwa /ə/ toward rounded /ʊ/',
    cue: 'British RP long "o" as in goat, noble, or omen.',
    examples: ['noble', 'colloquial', 'omen'],
  },
  {
    symbol: 'aʊ',
    name: 'MOUTH Diphthong',
    category: 'diphthong',
    articulation: 'Glides from open /a/ up and back toward /ʊ/',
    cue: '"ow/ou" as in mouth, cloud, or profound.',
    examples: ['profound', 'astound', 'bounty'],
  },
  {
    symbol: 'juː',
    name: 'Palatal Glide + Long U',
    category: 'diphthong',
    articulation: 'Palatal /j/ onset sliding into close rounded /uː/',
    cue: '"yoo" as in music, euphoria, or hubris.',
    examples: ['euphoria', 'conspicuous', 'hubris'],
  },

  // Notable Consonants
  {
    symbol: 'θ',
    name: 'Voiceless Dental Fricative',
    category: 'consonant',
    articulation: 'Tongue tip gently between teeth, voiceless airflow',
    cue: 'Unvoiced "th" as in think, ethos, pathos, or catharsis (often marks Greek θ!).',
    examples: ['ethos', 'pathos', 'catharsis'],
  },
  {
    symbol: 'ð',
    name: 'Voiced Dental Fricative',
    category: 'consonant',
    articulation: 'Tongue tip between teeth with vocal cord vibration',
    cue: 'Voiced "th" as in this, fathom, or blithe (almost exclusively native Germanic!).',
    examples: ['fathom', 'blithe', 'weather'],
  },
  {
    symbol: 'ʃ',
    name: 'Voiceless Postalveolar Fricative',
    category: 'consonant',
    articulation: 'Tongue blade raised behind gum ridge, lips slightly rounded',
    cue: '"sh" sound in ship, specious, or auspicious (common in Latin -tious/-cious endings).',
    examples: ['specious', 'perspicacious', 'auspicious'],
  },
  {
    symbol: 'ʒ',
    name: 'Voiced Postalveolar Fricative',
    category: 'consonant',
    articulation: 'Same tongue position as /ʃ/ with vocal cord vibration',
    cue: 'Soft "zh" as in measure, azure, or genre (almost always French/Latin borrowings!).',
    examples: ['genre', 'measure', 'azure'],
  },
  {
    symbol: 'tʃ',
    name: 'Voiceless Affricate',
    category: 'consonant',
    articulation: 'Alveolar stop /t/ releasing directly into fricative /ʃ/',
    cue: '"ch" as in church, cherish, or chance.',
    examples: ['cherish', 'chance', 'chase'],
  },
  {
    symbol: 'dʒ',
    name: 'Voiced Affricate',
    category: 'consonant',
    articulation: 'Voiced stop /d/ releasing directly into /ʒ/',
    cue: '"j" or soft "g" as in judge, cogent, or fragile.',
    examples: ['cogent', 'fragile', 'jealous'],
  },
  {
    symbol: 'ŋ',
    name: 'Velar Nasal',
    category: 'consonant',
    articulation: 'Back of tongue seals against soft palate; air exits through nose',
    cue: '"ng" in sing, sanguine, or anguish.',
    examples: ['sanguine', 'anguish', 'languid'],
  },
  {
    symbol: 'ɹ',
    name: 'Alveolar Approximant',
    category: 'consonant',
    articulation: 'Tongue tip curled slightly back near gum ridge without touching',
    cue: 'Standard English "r" as in rhetoric, retrospect, or erudite.',
    examples: ['retrospect', 'erudite', 'rhetoric'],
  },
  {
    symbol: 'j',
    name: 'Palatal Approximant',
    category: 'consonant',
    articulation: 'Middle of tongue arches close to hard palate',
    cue: 'Consonant "y" sound as in yes, yearn, or yeoman (NOT English "j"!).',
    examples: ['yearn', 'yield', 'yeoman'],
  },
  {
    symbol: 'f',
    name: 'Voiceless Labiodental Fricative',
    category: 'consonant',
    articulation: 'Upper teeth lightly brush lower lip',
    cue: '"f" or Greek "ph-" as in metaphor, ephemeral, or fragile.',
    examples: ['ephemeral', 'metaphor', 'mellifluous'],
  },
  {
    symbol: 'v',
    name: 'Voiced Labiodental Fricative',
    category: 'consonant',
    articulation: 'Upper teeth brush lower lip with voice',
    cue: '"v" as in verdict, evanescent, or verisimilitude.',
    examples: ['verdict', 'evanescent', 'equivocate'],
  },
  {
    symbol: 'p',
    name: 'Voiceless Bilabial Stop',
    category: 'consonant',
    articulation: 'Both lips close briefly, then burst open with a puff of air',
    cue: '"p" as in perspicacious, paradigm, or pellucid.',
    examples: ['perspicacious', 'paradigm', 'pellucid'],
  },
  {
    symbol: 'b',
    name: 'Voiced Bilabial Stop',
    category: 'consonant',
    articulation: 'Both lips close and release with vocal cord vibration',
    cue: '"b" as in benediction, sublime, or hubris.',
    examples: ['benediction', 'sublime', 'hubris'],
  },
  {
    symbol: 't',
    name: 'Voiceless Alveolar Stop',
    category: 'consonant',
    articulation: 'Tongue tip taps firmly against the ridge behind upper teeth',
    cue: '"t" as in terse, transient, or catalyst.',
    examples: ['terse', 'transient', 'catalyst'],
  },
  {
    symbol: 'd',
    name: 'Voiced Alveolar Stop',
    category: 'consonant',
    articulation: 'Tongue tip touches alveolar ridge with voicing',
    cue: '"d" as in didactic, disaster, or doublet.',
    examples: ['didactic', 'disaster', 'candid'],
  },
  {
    symbol: 'k',
    name: 'Voiceless Velar Stop',
    category: 'consonant',
    articulation: 'Back of tongue stops airflow against the soft palate',
    cue: 'Hard "c/k/qu" as in candid, laconic, or colloquial.',
    examples: ['laconic', 'colloquial', 'cogent'],
  },
  {
    symbol: 'ɡ',
    name: 'Voiced Velar Stop',
    category: 'consonant',
    articulation: 'Back of tongue meets soft palate with vocal vibration',
    cue: 'Hard "g" as in enigma, guardian, or sanguine.',
    examples: ['enigma', 'guardian', 'sanguine'],
  },
  {
    symbol: 's',
    name: 'Voiceless Alveolar Fricative',
    category: 'consonant',
    articulation: 'Narrow groove along tongue tip creates crisp hiss',
    cue: '"s" or soft "c" as in specious, sincere, or sublime.',
    examples: ['sincere', 'specious', 'sublime'],
  },
  {
    symbol: 'z',
    name: 'Voiced Alveolar Fricative',
    category: 'consonant',
    articulation: 'Same groove as /s/ with buzzing voice',
    cue: '"z" or voiced "s" as in zealous, hazard, or resonant.',
    examples: ['zealous', 'hazard', 'disaster'],
  },
  {
    symbol: 'h',
    name: 'Voiceless Glottal Fricative',
    category: 'consonant',
    articulation: 'Open breathy airflow from the glottis',
    cue: '"h" as in halcyon, hubris, or hostile.',
    examples: ['halcyon', 'hubris', 'hostile'],
  },
  {
    symbol: 'm',
    name: 'Bilabial Nasal',
    category: 'consonant',
    articulation: 'Lips sealed while sound resonates through nasal cavity',
    cue: '"m" as in metaphor, mellifluous, or melancholy.',
    examples: ['metaphor', 'mellifluous', 'melancholy'],
  },
  {
    symbol: 'n',
    name: 'Alveolar Nasal',
    category: 'consonant',
    articulation: 'Tongue tip seals against gum ridge; nasal resonance',
    cue: '"n" as in nostalgia, nemesis, or nuance.',
    examples: ['nostalgia', 'nemesis', 'naive'],
  },
  {
    symbol: 'l',
    name: 'Alveolar Lateral Approximant',
    category: 'consonant',
    articulation: 'Tongue tip touches gum ridge while air flows around both sides',
    cue: '"l" as in luminous, laconic, or liminal.',
    examples: ['luminous', 'laconic', 'liminal'],
  },
  {
    symbol: 'w',
    name: 'Labio-Velar Approximant',
    category: 'consonant',
    articulation: 'Lips rounded tightly while back of tongue rises',
    cue: '"w" (or "u" in "qu-") as in eloquent, wistful, or warden.',
    examples: ['eloquent', 'wistful', 'warden'],
  },
  {
    symbol: 'ɾ',
    name: 'Alveolar Tap (Flap)',
    category: 'consonant',
    articulation: 'Tongue tip makes a single rapid tap against the alveolar ridge',
    cue: 'Quick "d"-like tap for medial "t/d" in General American better, atom, or phonetic.',
    examples: ['better', 'atom', 'phonetic'],
  },
];

// Normalize ASCII 'g' and 'r' aliases to IPA entries so Wiktionary variants resolve seamlessly
const PHONEME_MAP = new Map<string, PhonemeInfo>();
for (const p of IPA_PHONEMES) {
  PHONEME_MAP.set(p.symbol, p);
}
PHONEME_MAP.set('g', PHONEME_MAP.get('ɡ')!);
PHONEME_MAP.set('r', PHONEME_MAP.get('ɹ')!);
PHONEME_MAP.set('i', PHONEME_MAP.get('iː')!);
PHONEME_MAP.set('u', PHONEME_MAP.get('uː')!);
PHONEME_MAP.set('ju', PHONEME_MAP.get('juː')!);
PHONEME_MAP.set('ɔ', PHONEME_MAP.get('ɔː')!);
PHONEME_MAP.set('ɜ', PHONEME_MAP.get('ɜː')!);
PHONEME_MAP.set('e', PHONEME_MAP.get('ɛ')!);
PHONEME_MAP.set('a', PHONEME_MAP.get('æ')!);
PHONEME_MAP.set('o', PHONEME_MAP.get('oʊ')!);
PHONEME_MAP.set('ɫ', PHONEME_MAP.get('l')!);
PHONEME_MAP.set('t͡ʃ', PHONEME_MAP.get('tʃ')!);
PHONEME_MAP.set('d͡ʒ', PHONEME_MAP.get('dʒ')!);

const MULTI_CHAR_SYMBOLS = [
  'juː', 'ju', 't͡ʃ', 'd͡ʒ', 'tʃ', 'dʒ', 'eɪ', 'aɪ', 'ɔɪ', 'oʊ', 'əʊ', 'aʊ',
  'iː', 'uː', 'ɑː', 'ɔː', 'ɜː', 'ɪə', 'eə', 'ʊə',
];

export interface IpaToken {
  text: string;
  info?: PhonemeInfo;
}

export function tokenizeIpa(ipa: string): IpaToken[] {
  const clean = ipa.trim().replace(/^[/[]|[/\]]$/g, '');
  const tokens: IpaToken[] = [];
  let i = 0;

  while (i < clean.length) {
    let matched = false;
    for (const sym of MULTI_CHAR_SYMBOLS) {
      if (clean.startsWith(sym, i)) {
        tokens.push({ text: sym, info: PHONEME_MAP.get(sym) });
        i += sym.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const ch = clean[i];
      tokens.push({ text: ch, info: PHONEME_MAP.get(ch) });
      i += 1;
    }
  }
  return tokens;
}

export function lookupPhoneme(symbol: string): PhonemeInfo | undefined {
  return PHONEME_MAP.get(symbol);
}

let activeAudio: HTMLAudioElement | null = null;

function pickVoiceForAccent(accent: 'us' | 'uk'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const targetLang = accent === 'uk' ? 'en-gb' : 'en-us';
  const preferredNames =
    accent === 'uk'
      ? ['google uk english', 'daniel', 'serena', 'arthur', 'martha', 'libby', 'ryan', 'sonia', 'kate']
      : ['google us english', 'samantha', 'alex', 'ava', 'allison', 'aria', 'guy', 'jenny', 'aria'];

  const matching = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(targetLang));
  if (matching.length === 0) return null;

  for (const hint of preferredNames) {
    const hit = matching.find((v) => v.name.toLowerCase().includes(hint));
    if (hit) return hit;
  }
  return matching[0];
}

export function playWordPronunciation(word: string, audioUrl?: string, accent: 'us' | 'uk' = 'us'): Promise<'audio' | 'tts' | 'none'> {
  return new Promise((resolve) => {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }

    const speakWithVoice = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(word);
          utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
          const voice = pickVoiceForAccent(accent);
          if (voice) utter.voice = voice;
          utter.rate = 0.92;
          utter.onend = () => resolve('tts');
          utter.onerror = () => resolve('none');
          window.speechSynthesis.speak(utter);
          return;
        } catch {
          resolve('none');
          return;
        }
      }
      resolve('none');
    };

    const fallbackTts = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        if (window.speechSynthesis.getVoices().length === 0) {
          let fired = false;
          const once = () => {
            if (fired) return;
            fired = true;
            window.speechSynthesis.removeEventListener?.('voiceschanged', once);
            speakWithVoice();
          };
          window.speechSynthesis.addEventListener?.('voiceschanged', once);
          setTimeout(once, 180);
          return;
        }
      }
      speakWithVoice();
    };

    if (audioUrl && navigator.onLine !== false) {
      try {
        const audio = new Audio(audioUrl);
        activeAudio = audio;
        audio.onended = () => resolve('audio');
        audio.onerror = () => fallbackTts();
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => fallbackTts());
        }
        return;
      } catch {
        fallbackTts();
        return;
      }
    }

    fallbackTts();
  });
}
