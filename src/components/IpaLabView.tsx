import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  Headphones,
  List,
  RefreshCw,
  Speech,
  Volume2,
} from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import {
  getCachedUkIpa,
  getEntryIpa,
  loadUkIpa,
  loadWordDossier,
  type LexiconCore,
} from '../lib/lexiconStore';
import { isCleanGameWord } from '../lib/gameControls';
import { IPA_PHONEMES, lookupPhoneme, playWordPronunciation, tokenizeIpa, type PhonemeInfo } from '../lib/ipaData';
import { useHorizontalSwipe } from '../lib/useSwipe';
import { AppModal } from './AppModal';

interface IpaLabViewProps {
  core: LexiconCore;
  initialSymbol?: string | null;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
}

type ChartViewMode = 'groups' | 'mouth' | 'list' | 'minimal';

interface MinimalPairSet {
  id: string;
  label: string;
  leftSym: string;
  rightSym: string;
  tip: string;
  pairs: [string, string][];
}

const MINIMAL_PAIR_SETS: MinimalPairSet[] = [
  {
    id: 'i-iy',
    label: '/ɪ/ vs /iː/',
    leftSym: 'ɪ',
    rightSym: 'iː',
    tip: 'Short, relaxed front vowel vs. tense, higher “ee” vowel.',
    pairs: [
      ['ship', 'sheep'],
      ['bit', 'beat'],
      ['live', 'leave'],
      ['slip', 'sleep'],
      ['sit', 'seat'],
      ['fill', 'feel'],
    ],
  },
  {
    id: 'ae-eh',
    label: '/æ/ vs /ɛ/',
    leftSym: 'æ',
    rightSym: 'ɛ',
    tip: 'Lower, wider jaw opening for /æ/ vs. mid-front /ɛ/.',
    pairs: [
      ['bat', 'bet'],
      ['pan', 'pen'],
      ['sand', 'send'],
      ['tan', 'ten'],
      ['bad', 'bed'],
      ['man', 'men'],
    ],
  },
  {
    id: 'th-dh',
    label: '/θ/ vs /ð/ & /t/',
    leftSym: 'θ',
    rightSym: 'ð',
    tip: 'Soft airflow between teeth: voiceless /θ/ vs. voiced /ð/ (or stopped /t/).',
    pairs: [
      ['bath', 'bathe'],
      ['breath', 'breathe'],
      ['ether', 'either'],
      ['thank', 'tank'],
      ['three', 'tree'],
    ],
  },
  {
    id: 'b-v',
    label: '/b/ vs /v/',
    leftSym: 'b',
    rightSym: 'v',
    tip: 'Both lips stop the air for /b/; lower lip meets upper teeth continuously for /v/.',
    pairs: [
      ['berry', 'very'],
      ['best', 'vest'],
      ['boat', 'vote'],
      ['ban', 'van'],
      ['curb', 'curve'],
    ],
  },
  {
    id: 'l-r',
    label: '/l/ vs /ɹ/',
    leftSym: 'l',
    rightSym: 'ɹ',
    tip: 'Tongue tip touches the ridge for /l/; bunches or curls back freely for /ɹ/.',
    pairs: [
      ['light', 'right'],
      ['lock', 'rock'],
      ['lead', 'read'],
      ['collect', 'correct'],
      ['long', 'wrong'],
    ],
  },
  {
    id: 's-sh',
    label: '/s/ vs /ʃ/',
    leftSym: 's',
    rightSym: 'ʃ',
    tip: 'Sharp alveolar hiss /s/ vs. rounded, pulled-back palatal hush /ʃ/.',
    pairs: [
      ['see', 'she'],
      ['sell', 'shell'],
      ['sip', 'ship'],
      ['sock', 'shock'],
      ['save', 'shave'],
    ],
  },
  {
    id: 'ch-j',
    label: '/tʃ/ vs /dʒ/',
    leftSym: 'tʃ',
    rightSym: 'dʒ',
    tip: 'Voiceless affricate /tʃ/ vs. voiced counterpart /dʒ/.',
    pairs: [
      ['cheap', 'jeep'],
      ['choke', 'joke'],
      ['rich', 'ridge'],
      ['batch', 'badge'],
    ],
  },
  {
    id: 'n-ng',
    label: '/n/ vs /ŋ/',
    leftSym: 'n',
    rightSym: 'ŋ',
    tip: 'Front tongue-tip nasal /n/ vs. back velar nasal /ŋ/.',
    pairs: [
      ['sin', 'sing'],
      ['win', 'wing'],
      ['thin', 'thing'],
      ['ban', 'bang'],
    ],
  },
];

const VOWEL_MAP_ROWS: { height: string; front: string[]; central: string[]; back: string[] }[] = [
  { height: 'Close', front: ['iː', 'ɪ'], central: [], back: ['ʊ', 'uː'] },
  { height: 'Mid', front: ['ɛ'], central: ['ə', 'ɜː', 'ɝ', 'ɚ'], back: ['ɔː'] },
  { height: 'Open', front: ['æ'], central: ['ʌ'], back: ['ɑː', 'ɑ', 'ɒ'] },
];

const CONSONANT_PLACES = ['Lips', 'Teeth / Ridge', 'Palate', 'Back'] as const;
const CONSONANT_MATRIX: { manner: string; cells: string[][] }[] = [
  { manner: 'Stops', cells: [['p', 'b'], ['t', 'd', 'ɾ'], [], ['k', 'ɡ']] },
  { manner: 'Fricatives', cells: [['f', 'v'], ['θ', 'ð', 's', 'z'], ['ʃ', 'ʒ'], ['h']] },
  { manner: 'Affricates', cells: [[], [], ['tʃ', 'dʒ'], []] },
  { manner: 'Nasals & Glides', cells: [['m', 'w'], ['n', 'l', 'ɹ'], ['j'], ['ŋ']] },
];

function splitAroundPhoneme(ipa: string, symbol: string): { before: string; match: string; after: string } | null {
  // Only inspect the primary /.../ transcription (ignore secondary [...] narrow brackets if both appear)
  const primary = ipa.trim().split(/\s+\[/)[0];
  const clean = primary.replace(/^[/[]|[/\]]$/g, '');

  if (symbol === 'ː') {
    const idx = clean.indexOf('ː');
    if (idx === -1) return null;
    return { before: clean.slice(0, idx), match: 'ː', after: clean.slice(idx + 1) };
  }

  // Tokenize into true multi-char phonemes first so /ɪ/ never falsely matches inside /eɪ/ or /aɪ/,
  // /ʊ/ never matches inside /oʊ/ or /aʊ/, and /t/ or /ʃ/ never matches inside /tʃ/!
  const tokens = tokenizeIpa(clean);
  let pos = 0;
  for (const tok of tokens) {
    const exactMatch =
      tok.text === symbol ||
      (symbol === 'tʃ' && tok.text === 't͡ʃ') ||
      (symbol === 'dʒ' && tok.text === 'd͡ʒ') ||
      (symbol === 'ɡ' && tok.text === 'g') ||
      (symbol === 'ɹ' && tok.text === 'r') ||
      (symbol === 'juː' && tok.text === 'ju');
    if (exactMatch) {
      return {
        before: clean.slice(0, pos),
        match: tok.text,
        after: clean.slice(pos + tok.text.length),
      };
    }
    pos += tok.text.length;
  }
  return null;
}

export const IpaLabView: React.FC<IpaLabViewProps> = ({
  core,
  initialSymbol = null,
  ipaAccent,
  onSelectWord,
}) => {
  const [chartMode, setChartMode] = useState<ChartViewMode>('groups');
  const [ukIpaMap, setUkIpaMap] = useState<Record<string, string> | null>(() => getCachedUkIpa());
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 960px)').matches : true
  );
  const [inspectPhoneme, setInspectPhoneme] = useState<PhonemeInfo | null>(() => {
    if (initialSymbol) return lookupPhoneme(initialSymbol) || lookupPhoneme('θ') || IPA_PHONEMES[0];
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 960px)').matches) {
      return lookupPhoneme('θ') || IPA_PHONEMES[0];
    }
    return null;
  });
  const [mobileModalOpen, setMobileModalOpen] = useState<boolean>(Boolean(initialSymbol));

  useEffect(() => {
    if (ipaAccent !== 'uk' || ukIpaMap) return;
    let cancelled = false;
    loadUkIpa().then((m) => {
      if (!cancelled) setUkIpaMap(m);
    });
    return () => {
      cancelled = true;
    };
  }, [ipaAccent, ukIpaMap]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 960px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      if (e.matches) {
        setMobileModalOpen(false);
        setInspectPhoneme((cur) => cur || lookupPhoneme('θ') || IPA_PHONEMES[0]);
      }
    };
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (initialSymbol) {
      const found = lookupPhoneme(initialSymbol);
      if (found) {
        setInspectPhoneme(found);
        if (!window.matchMedia('(min-width: 960px)').matches) {
          setMobileModalOpen(true);
        }
      }
    }
  }, [initialSymbol]);

  const handleSelectPhoneme = (p: PhonemeInfo) => {
    setInspectPhoneme(p);
    if (!isDesktop) {
      setMobileModalOpen(true);
    }
  };

  const activeInspectorPhoneme = inspectPhoneme || (isDesktop ? lookupPhoneme('θ') || IPA_PHONEMES[0] : null);

  const [minimalSetId, setMinimalSetId] = useState<string>(MINIMAL_PAIR_SETS[0].id);
  const [speakingWord, setSpeakingWord] = useState<string | null>(null);
  const [quizActive, setQuizActive] = useState(false);
  const [quizPair, setQuizPair] = useState<[string, string] | null>(null);
  const [quizTarget, setQuizTarget] = useState<0 | 1>(0);
  const [quizPick, setQuizPick] = useState<0 | 1 | null>(null);

  const activeMinimalSet = useMemo(
    () => MINIMAL_PAIR_SETS.find((s) => s.id === minimalSetId) || MINIMAL_PAIR_SETS[0],
    [minimalSetId]
  );

  const handleSpeakWord = useCallback(
    async (wordId: string) => {
      setSpeakingWord(wordId);
      try {
        const dossier = await loadWordDossier(core, wordId);
        const primaryUrl = ipaAccent === 'uk' ? dossier?.audio?.uk : dossier?.audio?.us;
        const fallbackRealUrl = ipaAccent === 'uk' ? dossier?.audio?.us : dossier?.audio?.uk;
        await playWordPronunciation(wordId, primaryUrl || fallbackRealUrl, ipaAccent);
      } catch {
        await playWordPronunciation(wordId, undefined, ipaAccent);
      } finally {
        setSpeakingWord((cur) => (cur === wordId ? null : cur));
      }
    },
    [core, ipaAccent]
  );

  const dealQuizPair = useCallback(
    (set: MinimalPairSet, autoPlay = true) => {
      const pair = set.pairs[Math.floor(Math.random() * set.pairs.length)];
      const target: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
      setQuizPair(pair);
      setQuizTarget(target);
      setQuizPick(null);
      if (autoPlay) {
        void handleSpeakWord(pair[target]);
      }
    },
    [handleSpeakWord]
  );

  const handleSpeakExample = async (entry: IndexEntry) => {
    await handleSpeakWord(entry.id);
  };

  const alignedWords = useMemo(() => {
    if (!activeInspectorPhoneme) return [];
    const sym = activeInspectorPhoneme.symbol;
    const dailySet = new Set(core.collections.dailyPool);
    const curatedSet = new Set(activeInspectorPhoneme.examples.map((w) => w.toLowerCase()));

    // Score matching words so familiar everyday words always appear instead of obscure alphabetical A-words
    const scored: {
      entry: IndexEntry;
      score: number;
      ipaBefore: string;
      ipaMatch: string;
      ipaAfter: string;
    }[] = [];

    for (const entry of core.index) {
      const targetIpa = getEntryIpa(entry, ipaAccent, ukIpaMap);
      if (!targetIpa || !/^[a-z]+$/.test(entry.word)) continue;
      if (entry.word.length < 3 || entry.word.length > 13) continue;
      if (!isCleanGameWord(entry.word, entry.shortGloss)) continue;
      const ipaSplit = splitAroundPhoneme(targetIpa, sym);
      if (!ipaSplit) continue;

      let score = 0;
      if (curatedSet.has(entry.id)) score += 60;
      if (dailySet.has(entry.id)) score += 30;
      if (entry.tier === 1) score += 24;
      else if (entry.tier === 2) score += 10;
      if (entry.word.length >= 4 && entry.word.length <= 8) score += 12;
      else if (entry.word.length <= 10) score += 6;
      if (entry.rootIds.length > 0) score += 6;
      // Spread across the alphabet rather than clustering all 'a...' words
      score += ((entry.id.charCodeAt(0) * 17 + entry.id.length * 7) % 11) * 0.25;

      scored.push({
        entry,
        score,
        ipaBefore: ipaSplit.before,
        ipaMatch: ipaSplit.match,
        ipaAfter: ipaSplit.after,
      });
    }

    scored.sort((a, b) => b.score - a.score);
    // Pick up to 10 diverse familiar words (at most 2 starting with the same letter)
    const rows: typeof scored = [];
    const letterCounts = new Map<string, number>();
    for (const item of scored) {
      const ch = item.entry.word[0];
      const cnt = letterCounts.get(ch) || 0;
      if (cnt >= 2 && scored.length > 15) continue;
      letterCounts.set(ch, cnt + 1);
      rows.push(item);
      if (rows.length >= 10) break;
    }
    return rows;
  }, [core, activeInspectorPhoneme, ipaAccent, ukIpaMap]);

  const stepPhoneme = useCallback(
    (delta: -1 | 1) => {
      if (!activeInspectorPhoneme) return;
      const idx = IPA_PHONEMES.findIndex((p) => p.symbol === activeInspectorPhoneme.symbol);
      if (idx === -1) return;
      const nextIdx = (idx + delta + IPA_PHONEMES.length) % IPA_PHONEMES.length;
      setInspectPhoneme(IPA_PHONEMES[nextIdx]);
    },
    [activeInspectorPhoneme]
  );

  useEffect(() => {
    if (!activeInspectorPhoneme) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      // Only step on mobile when the phoneme sheet is open, or on desktop when no other modal is open
      if (!isDesktop && !mobileModalOpen) return;
      if (isDesktop && document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      stepPhoneme(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeInspectorPhoneme, isDesktop, mobileModalOpen, stepPhoneme]);

  const phonemeSwipe = useHorizontalSwipe({
    enabled: Boolean(activeInspectorPhoneme),
    onSwipeLeft: () => stepPhoneme(1),
    onSwipeRight: () => stepPhoneme(-1),
  });

  const renderSymbolBtn = (symbol: string) => {
    const p = lookupPhoneme(symbol);
    if (!p) return null;
    const active = activeInspectorPhoneme?.symbol === p.symbol && (isDesktop || mobileModalOpen);
    return (
      <button
        key={symbol}
        onClick={() => handleSelectPhoneme(p)}
        className="mono-ipa"
        style={{
          minWidth: '48px',
          padding: '0.52rem 0.72rem',
          borderRadius: 'var(--radius-sm)',
          fontSize: '1.14rem',
          fontWeight: 500,
          background: active ? 'var(--ipa-accent)' : 'var(--bg-subtle)',
          color: active ? 'var(--ipa-ink)' : 'var(--ink-primary)',
          border: '1px solid transparent',
          transition: 'all 130ms ease',
        }}
        title={`${p.name} — ${p.cue}`}
      >
        {p.symbol}
      </button>
    );
  };

  const renderInspectorHeader = (phoneme: PhonemeInfo) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.55rem', minWidth: 0, flexWrap: 'wrap' }}>
        <span className="mono-ipa" style={{ fontSize: '1.55rem', fontWeight: 500, color: 'var(--ipa-accent)', lineHeight: 1 }}>
          /{phoneme.symbol}/
        </span>
        <span className="ui-heading" style={{ fontSize: '1.08rem', color: 'var(--ink-primary)' }}>
          {phoneme.name}
        </span>
      </div>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.1rem', flexShrink: 0 }}>
        <button
          className="bare-icon-btn"
          onClick={() => stepPhoneme(-1)}
          aria-label="Previous sound"
          title="Previous sound"
        >
          <ChevronLeft size={19} />
        </button>
        <button
          className="bare-icon-btn"
          onClick={() => stepPhoneme(1)}
          aria-label="Next sound"
          title="Next sound"
        >
          <ChevronRight size={19} />
        </button>
      </div>
    </div>
  );

  const renderInspectorBody = (phoneme: PhonemeInfo, closeOnSelectWord: boolean) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
        <div style={{ fontSize: '1rem', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
          {phoneme.cue}
        </div>
        <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
          {phoneme.articulation}
        </div>
      </div>

      {alignedWords.length > 0 && (
        <div
          style={{
            paddingTop: '0.9rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.28rem',
          }}
        >
          <div className="eyebrow" style={{ marginBottom: '0.3rem', color: 'var(--ipa-accent)' }}>
            Words with this sound
          </div>
          {alignedWords.map(({ entry, ipaBefore, ipaMatch, ipaAfter }) => (
            <div
              key={entry.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr) auto',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.42rem 0.25rem',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <button
                onClick={() => {
                  if (closeOnSelectWord) setMobileModalOpen(false);
                  onSelectWord(entry.id);
                }}
                className="word-specimen"
                style={{
                  display: 'block',
                  fontSize: '1.12rem',
                  fontWeight: 500,
                  color: 'var(--ink-primary)',
                  textAlign: 'left',
                  minWidth: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={`Open ${entry.word}`}
              >
                {entry.word}
              </button>

              <div
                className="mono-ipa"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto 1fr',
                  alignItems: 'baseline',
                  fontSize: '1.02rem',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <span style={{ textAlign: 'right', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                  /{ipaBefore}
                </span>
                <span
                  style={{
                    color: 'var(--ipa-accent)',
                    fontWeight: 500,
                    background: 'var(--ipa-soft)',
                    borderRadius: '4px',
                    padding: '0 2px',
                  }}
                >
                  {ipaMatch}
                </span>
                <span style={{ textAlign: 'left', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ipaAfter}/
                </span>
              </div>

              <button
                className="bare-icon-btn"
                onClick={() => handleSpeakExample(entry)}
                aria-label={`Pronounce ${entry.word}`}
              >
                <Volume2 size={17} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const chartCard = (
    <div className="card" style={{ padding: '1.4rem 1.5rem' }}>
      {chartMode === 'groups' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {(
            [
              ['vowel', 'Vowels'],
              ['diphthong', 'Diphthongs'],
              ['consonant', 'Consonants'],
              ['prosody', 'Stress & Length'],
            ] as const
          ).map(([cat, title]) => (
            <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '0.52rem' }}>
              <div className="eyebrow" style={{ color: 'var(--ipa-accent)' }}>{title}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {IPA_PHONEMES.filter((p) => p.category === cat).map((p) => renderSymbolBtn(p.symbol))}
              </div>
            </div>
          ))}
        </div>
      )}

      {chartMode === 'mouth' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: '0.5rem', color: 'var(--ipa-accent)' }}>Vowels</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '0.35rem 0.5rem', fontWeight: 600 }} />
                    <th style={{ padding: '0.35rem 0.5rem', fontWeight: 600 }}>Front</th>
                    <th style={{ padding: '0.35rem 0.5rem', fontWeight: 600 }}>Central</th>
                    <th style={{ padding: '0.35rem 0.5rem', fontWeight: 600 }}>Back</th>
                  </tr>
                </thead>
                <tbody>
                  {VOWEL_MAP_ROWS.map((row) => (
                    <tr key={row.height} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '0.55rem 0.5rem', color: 'var(--ink-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {row.height}
                      </td>
                      <td style={{ padding: '0.5rem 0.4rem' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>{row.front.map(renderSymbolBtn)}</div>
                      </td>
                      <td style={{ padding: '0.5rem 0.4rem' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>{row.central.map(renderSymbolBtn)}</div>
                      </td>
                      <td style={{ padding: '0.5rem 0.4rem' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>{row.back.map(renderSymbolBtn)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: '0.5rem', color: 'var(--ipa-accent)' }}>Consonants</div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }} />
                    {CONSONANT_PLACES.map((pl) => (
                      <th key={pl} style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }}>{pl}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CONSONANT_MATRIX.map((row) => (
                    <tr key={row.manner} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '0.55rem 0.45rem', color: 'var(--ink-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {row.manner}
                      </td>
                      {row.cells.map((syms, ci) => (
                        <td key={ci} style={{ padding: '0.45rem 0.35rem' }}>
                          <div style={{ display: 'flex', gap: '0.32rem', flexWrap: 'wrap' }}>{syms.map(renderSymbolBtn)}</div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: '0.5rem', color: 'var(--ipa-accent)' }}>Diphthongs &amp; Stress</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
              {IPA_PHONEMES.filter((p) => p.category === 'diphthong' || p.category === 'prosody').map((p) =>
                renderSymbolBtn(p.symbol)
              )}
            </div>
          </div>
        </div>
      )}

      {chartMode === 'list' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.45rem' }}>
          {IPA_PHONEMES.map((p) => {
            const active = activeInspectorPhoneme?.symbol === p.symbol && (isDesktop || mobileModalOpen);
            return (
              <button
                key={p.symbol}
                onClick={() => handleSelectPhoneme(p)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '56px minmax(0, 1fr)',
                  alignItems: 'center',
                  gap: '0.75rem',
                  textAlign: 'left',
                  padding: '0.62rem 0.78rem',
                  borderRadius: 'var(--radius-sm)',
                  background: active ? 'var(--ipa-soft)' : 'var(--bg-subtle)',
                  border: active ? '1px solid var(--ipa-accent)' : '1px solid transparent',
                }}
              >
                <span className="mono-ipa" style={{ fontSize: '1.2rem', fontWeight: 500, color: 'var(--ipa-accent)', textAlign: 'center' }}>
                  /{p.symbol}/
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.94rem', color: 'var(--ink-primary)' }}>{p.name}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.cue}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {chartMode === 'minimal' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {/* Contrast Selector Pills (constant font-weight prevents shift) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            {MINIMAL_PAIR_SETS.map((set) => {
              const active = set.id === minimalSetId;
              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => {
                    setMinimalSetId(set.id);
                    if (quizActive) dealQuizPair(set, false);
                  }}
                  className="mono-ipa"
                  style={{
                    padding: '0.36rem 0.78rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.9rem',
                    fontWeight: 500,
                    background: active ? 'var(--ipa-accent)' : 'var(--bg-subtle)',
                    color: active ? 'var(--ipa-ink)' : 'var(--ink-primary)',
                    border: '1px solid transparent',
                    transition: 'background 130ms ease, color 130ms ease',
                  }}
                >
                  {set.label}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.65rem',
              padding: '0.65rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
              {activeMinimalSet.tip}
            </div>
            <button
              type="button"
              className={quizActive ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              onClick={() => {
                if (quizActive) {
                  setQuizActive(false);
                } else {
                  setQuizActive(true);
                  dealQuizPair(activeMinimalSet, true);
                }
              }}
              style={{ flexShrink: 0, fontWeight: 500 }}
            >
              <Headphones size={14} /> {quizActive ? 'Exit quiz' : 'Listen & pick'}
            </button>
          </div>

          {quizActive && quizPair ? (
            <div
              style={{
                padding: '1.3rem 1.2rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1rem',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                Which word did you hear?
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleSpeakWord(quizPair[quizTarget])}
                style={{ padding: '0.6rem 1.25rem', fontWeight: 500 }}
              >
                <Volume2 size={18} style={{ color: 'var(--ipa-accent)' }} />
                {speakingWord === quizPair[quizTarget] ? 'Playing…' : 'Play sound'}
              </button>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '0.75rem',
                  width: '100%',
                  maxWidth: '420px',
                }}
              >
                {([0, 1] as const).map((side) => {
                  const wordId = quizPair[side];
                  const entry = core.indexMap.get(wordId);
                  const ipa = entry ? getEntryIpa(entry, ipaAccent, ukIpaMap) : '';
                  const answered = quizPick !== null;
                  const isCorrectSide = side === quizTarget;
                  const isPickedSide = side === quizPick;
                  let bg = 'var(--bg-surface)';
                  let border = 'var(--border-strong)';
                  if (answered) {
                    if (isCorrectSide) {
                      bg = 'var(--accent-sage-soft)';
                      border = 'var(--accent-sage)';
                    } else if (isPickedSide) {
                      bg = 'var(--accent-amber-soft)';
                      border = 'var(--accent-amber)';
                    }
                  }
                  return (
                    <button
                      key={wordId}
                      type="button"
                      onClick={() => {
                        if (quizPick === null) setQuizPick(side);
                      }}
                      style={{
                        padding: '0.95rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        background: bg,
                        border: `1.5px solid ${border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.25rem',
                        cursor: answered ? 'default' : 'pointer',
                        transition: 'background 140ms ease, border-color 140ms ease',
                      }}
                    >
                      <span className="word-specimen" style={{ fontSize: '1.28rem', fontWeight: 500, color: 'var(--ink-primary)' }}>
                        {wordId}
                      </span>
                      {answered && ipa && (
                        <span className="mono-ipa" style={{ fontSize: '0.94rem', fontWeight: 500, color: 'var(--ipa-accent)' }}>
                          {ipa}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {quizPick !== null && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => dealQuizPair(activeMinimalSet, true)}
                  style={{ fontWeight: 500 }}
                >
                  <RefreshCw size={14} /> Next pair
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
                gap: '0.65rem',
              }}
            >
              {activeMinimalSet.pairs.map(([w1, w2]) => (
                <div
                  key={`${w1}-${w2}`}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.65rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-subtle)',
                  }}
                >
                  {[w1, w2].map((wid, i) => {
                    const entry = core.indexMap.get(wid);
                    const ipa = entry ? getEntryIpa(entry, ipaAccent, ukIpaMap) : '';
                    const isPlaying = speakingWord === wid;
                    return (
                      <React.Fragment key={wid}>
                        {i === 1 && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', userSelect: 'none' }}>
                            vs
                          </span>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.16rem', minWidth: 0 }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', minWidth: 0 }}>
                            <button
                              type="button"
                              onClick={() => onSelectWord(wid)}
                              className="word-specimen"
                              style={{
                                fontSize: '1.14rem',
                                fontWeight: 500,
                                color: 'var(--ink-primary)',
                                padding: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.14rem',
                                textAlign: 'left',
                              }}
                              title={`Open ${wid}`}
                            >
                              {wid}
                              <ArrowUpRight size={12} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                            </button>
                            <button
                              type="button"
                              className="bare-icon-btn"
                              onClick={() => void handleSpeakWord(wid)}
                              aria-label={`Pronounce ${wid}`}
                              style={{ padding: '0.2rem', color: isPlaying ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
                            >
                              <Volume2 size={15} />
                            </button>
                          </div>
                          {ipa && (
                            <span className="mono-ipa" style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--ipa-accent)' }}>
                              {ipa}
                            </span>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="view-enter"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
    >
      {/* Clean Chart Layout Toggle (header already identifies IPA) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="segmented-bar" role="tablist" aria-label="IPA chart layout">
          <button
            role="tab"
            aria-selected={chartMode === 'groups'}
            className={`segmented-btn ${chartMode === 'groups' ? 'active' : ''}`}
            onClick={() => setChartMode('groups')}
          >
            <Grid3X3 size={15} /> Groups
          </button>
          <button
            role="tab"
            aria-selected={chartMode === 'mouth'}
            className={`segmented-btn ${chartMode === 'mouth' ? 'active' : ''}`}
            onClick={() => setChartMode('mouth')}
          >
            <Speech size={15} /> Articulation
          </button>
          <button
            role="tab"
            aria-selected={chartMode === 'list'}
            className={`segmented-btn ${chartMode === 'list' ? 'active' : ''}`}
            onClick={() => setChartMode('list')}
          >
            <List size={15} /> List
          </button>
          <button
            role="tab"
            aria-selected={chartMode === 'minimal'}
            className={`segmented-btn ${chartMode === 'minimal' ? 'active' : ''}`}
            onClick={() => setChartMode('minimal')}
          >
            <Headphones size={15} /> Minimal Pairs
          </button>
        </div>
      </div>

      {/* Desktop (>=960px) Side-by-Side Chart + Sticky Sound Inspector; Minimal Pairs uses full width */}
      {isDesktop && chartMode !== 'minimal' ? (
        <div className="ipa-desktop-split">
          {chartCard}
          {activeInspectorPhoneme && (
            <aside
              className="card"
              aria-label={`Sound details for ${activeInspectorPhoneme.symbol}`}
              style={{
                padding: '1.35rem 1.45rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                position: 'sticky',
                top: '4.9rem',
              }}
            >
              {renderInspectorHeader(activeInspectorPhoneme)}
              {renderInspectorBody(activeInspectorPhoneme, false)}
            </aside>
          )}
        </div>
      ) : (
        chartCard
      )}

      {/* MOBILE SOUND INSPECTOR MODAL (<960px only) — Swipe left/right to step sounds */}
      <AppModal
        open={!isDesktop && mobileModalOpen && Boolean(activeInspectorPhoneme)}
        onClose={() => setMobileModalOpen(false)}
        ariaLabel={activeInspectorPhoneme ? `Phoneme ${activeInspectorPhoneme.symbol}` : 'Phoneme details'}
        headerContent={activeInspectorPhoneme ? renderInspectorHeader(activeInspectorPhoneme) : null}
      >
        {activeInspectorPhoneme && (
          <div
            {...phonemeSwipe.bindings}
            style={{
              maxWidth: '640px',
              margin: '0 auto',
              transform: phonemeSwipe.offsetX ? `translateX(${phonemeSwipe.offsetX}px)` : undefined,
              transition: phonemeSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
            }}
          >
            {renderInspectorBody(activeInspectorPhoneme, true)}
          </div>
        )}
      </AppModal>
    </div>
  );
};
