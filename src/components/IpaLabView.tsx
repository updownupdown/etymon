import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Flame,
  GraduationCap,
  Grid3X3,
  List,
  MapPin,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { IPA_PHONEMES, lookupPhoneme, playWordPronunciation, type PhonemeInfo } from '../lib/ipaData';
import { AppModal } from './AppModal';

interface IpaLabViewProps {
  core: LexiconCore;
  initialSymbol?: string | null;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
}

type IpaTopMode = 'learn' | 'drill';
type ChartViewMode = 'groups' | 'mouth' | 'list';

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

const GRAPHEME_PATTERNS: Record<string, RegExp> = {
  'θ': /th/i,
  'ð': /th/i,
  'ʃ': /sh|ti(?=[aeiou])|ci(?=[aeiou])|si(?=[aeiou])|ss(?=[iu])|ch/i,
  'ʒ': /su(?=[re])|si(?=o)|ge|z/i,
  'tʃ': /tch|ch|tu(?=[r])/i,
  'dʒ': /dge|dg|j|g(?=[eiy])/i,
  'ŋ': /ng|n(?=[kgc])/i,
  'f': /ph|ff|gh|f/i,
  'v': /v/i,
  'p': /pp|p/i,
  'b': /bb|b/i,
  't': /tt|t/i,
  'd': /dd|d/i,
  'ɾ': /tt|dd|t|d/i,
  'k': /ck|qu|ch|k|c/i,
  'ɡ': /gg|gu|g/i,
  's': /ss|sc|ce|ci|cy|s/i,
  'z': /zz|z|s/i,
  'h': /wh|h/i,
  'm': /mm|m/i,
  'n': /nn|kn|n/i,
  'l': /ll|l/i,
  'ɹ': /rr|wr|r/i,
  'w': /wh|qu|w/i,
  'j': /y|eu|u/i,
  'iː': /ee|ea|ie|ei|ae|e|i/i,
  'ɪ': /i|y|e/i,
  'ɛ': /ea|e/i,
  'æ': /a/i,
  'ə': /[aeiou]/i,
  'ɜː': /ear|er|ir|ur|or/i,
  'ɝ': /ear|er|ir|ur|or/i,
  'ɚ': /er|or|ar|ur/i,
  'ʌ': /ou|u|o/i,
  'ɑː': /ar|al|a/i,
  'ɑ': /a|o/i,
  'ɒ': /o|a/i,
  'ɔː': /au|aw|al|or|ough|o/i,
  'ʊ': /oo|ou|u/i,
  'uː': /oo|ou|ew|ue|ui|u/i,
  'eɪ': /ai|ay|ei|ey|a/i,
  'aɪ': /igh|ie|y|i/i,
  'ɔɪ': /oi|oy/i,
  'oʊ': /oa|ow|ou|o/i,
  'əʊ': /oa|ow|ou|o/i,
  'aʊ': /ou|ow/i,
  'juː': /eu|ew|ue|u/i,
};

function splitAroundPhoneme(ipa: string, symbol: string): { before: string; match: string; after: string } | null {
  const clean = ipa.trim().replace(/^[/[]|[/\]]$/g, '');
  let idx = clean.indexOf(symbol);
  let matched = symbol;

  if (idx === -1 && symbol === 'tʃ') {
    idx = clean.indexOf('t͡ʃ');
    matched = 't͡ʃ';
  } else if (idx === -1 && symbol === 'dʒ') {
    idx = clean.indexOf('d͡ʒ');
    matched = 'd͡ʒ';
  }
  if (idx === -1) return null;

  return {
    before: clean.slice(0, idx),
    match: matched,
    after: clean.slice(idx + matched.length),
  };
}

function splitWordByPhoneme(word: string, symbol: string, relativePos: number): { before: string; match: string; after: string } {
  const rx = GRAPHEME_PATTERNS[symbol];
  if (!rx) return { before: '', match: '', after: word };
  const globalRx = new RegExp(rx.source, 'gi');
  const matches = Array.from(word.matchAll(globalRx));
  if (!matches.length) return { before: '', match: '', after: word };

  let best = matches[0];
  let bestDist = Infinity;
  for (const m of matches) {
    const pos = (m.index ?? 0) / Math.max(1, word.length);
    const dist = Math.abs(pos - relativePos);
    if (dist < bestDist) {
      bestDist = dist;
      best = m;
    }
  }
  const start = best.index ?? 0;
  const text = best[0];
  return {
    before: word.slice(0, start),
    match: text,
    after: word.slice(start + text.length),
  };
}

function countSyllables(ipa: string): number {
  const dots = (ipa.match(/\./g) || []).length;
  const stresses = (ipa.match(/[ˈˌ]/g) || []).length;
  return Math.max(1, dots + 1, stresses);
}

export const IpaLabView: React.FC<IpaLabViewProps> = ({
  core,
  initialSymbol = null,
  ipaAccent,
  onSelectWord,
}) => {
  const [topMode, setTopMode] = useState<IpaTopMode>('learn');
  const [chartMode, setChartMode] = useState<ChartViewMode>('groups');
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

  // Drill state
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [advanceDelayMs, setAdvanceDelayMs] = useState<number>(950);
  const [drillStreak, setDrillStreak] = useState(0);
  const timerRef = useRef<number | null>(null);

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
        setTopMode('learn');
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

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const activeInspectorPhoneme = inspectPhoneme || (isDesktop ? lookupPhoneme('θ') || IPA_PHONEMES[0] : null);

  const alignedWords = useMemo(() => {
    if (!activeInspectorPhoneme) return [];
    const sym = activeInspectorPhoneme.symbol;
    const rows: {
      entry: IndexEntry;
      ipaBefore: string;
      ipaMatch: string;
      ipaAfter: string;
      wordBefore: string;
      wordMatch: string;
      wordAfter: string;
    }[] = [];

    const seen = new Set<string>();
    const scanOrder: IndexEntry[] = [];
    for (const id of core.collections.dailyPool) {
      const e = core.indexMap.get(id);
      if (e) {
        scanOrder.push(e);
        seen.add(e.id);
      }
    }
    for (const e of core.index) {
      if (!seen.has(e.id)) scanOrder.push(e);
    }

    for (const entry of scanOrder) {
      if (!entry.ipa) continue;
      const ipaSplit = splitAroundPhoneme(entry.ipa, sym);
      if (!ipaSplit) continue;
      const totalIpaLen = Math.max(1, ipaSplit.before.length + ipaSplit.match.length + ipaSplit.after.length);
      const relPos = ipaSplit.before.length / totalIpaLen;
      const wordSplit = splitWordByPhoneme(entry.word, sym, relPos);
      rows.push({
        entry,
        ipaBefore: ipaSplit.before,
        ipaMatch: ipaSplit.match,
        ipaAfter: ipaSplit.after,
        wordBefore: wordSplit.before,
        wordMatch: wordSplit.match,
        wordAfter: wordSplit.after,
      });
      if (rows.length >= 12) break;
    }
    return rows;
  }, [core, activeInspectorPhoneme]);

  const ipaQuiz = useMemo(() => {
    const pool = core.collections.dailyPool
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && e.ipa && e.word.length >= 4 && e.word.length <= 13));
    if (pool.length < 4) return null;

    const target = pool[(quizSeed * 19 + 7) % pool.length];
    const targetSyllables = countSyllables(target.ipa);
    const firstChar = target.id[0];
    const lastTwo = target.id.slice(-2);

    const scored: { entry: IndexEntry; score: number }[] = [];
    for (let i = 0; i < core.index.length; i++) {
      const cand = core.index[i];
      if (cand.id === target.id || !cand.ipa) continue;
      if (Math.abs(cand.word.length - target.word.length) > 2) continue;
      if (cand.id.slice(0, 5) === target.id.slice(0, 5)) continue;

      let score = 0;
      if (cand.id[0] === firstChar) score += 5;
      if (cand.id.slice(-2) === lastTwo) score += 4;
      if (countSyllables(cand.ipa) === targetSyllables) score += 4;
      if (cand.word.length === target.word.length) score += 3;
      if (cand.pos === target.pos) score += 2;
      if (score >= 9) {
        scored.push({ entry: cand, score });
        if (scored.length >= 40) break;
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const distractors: IndexEntry[] = [];
    for (let i = 0; i < scored.length && distractors.length < 3; i++) {
      const pick = scored[(i + quizSeed * 3) % scored.length].entry;
      if (!distractors.some((d) => d.id === pick.id)) {
        distractors.push(pick);
      }
    }
    let fb = 1;
    while (distractors.length < 3) {
      const cand = pool[(quizSeed * 19 + 7 + fb * 13) % pool.length];
      if (cand.id !== target.id && !distractors.some((d) => d.id === cand.id)) {
        distractors.push(cand);
      }
      fb++;
    }

    const options = [target, ...distractors].sort(
      (a, b) =>
        ((a.id.charCodeAt(1 % a.id.length) + quizSeed * 7) % 17) -
        ((b.id.charCodeAt(1 % b.id.length) + quizSeed * 7) % 17)
    );
    return { target, options };
  }, [core, quizSeed]);

  const advanceDrill = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setQuizSeed((s) => s + 1);
    setQuizAnswer(null);
  };

  const handleDrillPick = (pickedId: string) => {
    if (!ipaQuiz) return;
    if (quizAnswer) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      onSelectWord(pickedId);
      return;
    }

    const isCorrect = pickedId === ipaQuiz.target.id;
    const delayMs = isCorrect ? 950 : 2000;
    setAdvanceDelayMs(delayMs);
    setQuizAnswer(pickedId);
    setDrillStreak((s) => (isCorrect ? s + 1 : 0));

    timerRef.current = window.setTimeout(() => {
      setQuizSeed((s) => s + 1);
      setQuizAnswer(null);
      timerRef.current = null;
    }, delayMs);
  };

  const stepPhoneme = (delta: -1 | 1) => {
    if (!activeInspectorPhoneme) return;
    const idx = IPA_PHONEMES.findIndex((p) => p.symbol === activeInspectorPhoneme.symbol);
    if (idx === -1) return;
    const nextIdx = (idx + delta + IPA_PHONEMES.length) % IPA_PHONEMES.length;
    setInspectPhoneme(IPA_PHONEMES[nextIdx]);
  };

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
          fontWeight: active ? 700 : 500,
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
        <span className="mono-ipa" style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--ipa-accent)', lineHeight: 1 }}>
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
          {alignedWords.map(({ entry, ipaBefore, ipaMatch, ipaAfter, wordBefore, wordMatch, wordAfter }) => (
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
                  display: 'grid',
                  gridTemplateColumns: wordMatch ? '1fr auto 1fr' : '1fr',
                  alignItems: 'baseline',
                  fontSize: '1.12rem',
                  fontWeight: 500,
                  color: 'var(--ink-primary)',
                  textAlign: 'left',
                  minWidth: 0,
                  overflow: 'hidden',
                }}
                title={`Open ${entry.word}`}
              >
                {wordMatch ? (
                  <>
                    <span style={{ textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden' }}>{wordBefore}</span>
                    <span style={{ color: 'var(--ipa-accent)', fontWeight: 700 }}>{wordMatch}</span>
                    <span style={{ textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{wordAfter}</span>
                  </>
                ) : (
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.word}</span>
                )}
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
                <span style={{ color: 'var(--ipa-accent)', fontWeight: 700, padding: '0 1px' }}>
                  {ipaMatch}
                </span>
                <span style={{ textAlign: 'left', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ipaAfter}/
                </span>
              </div>

              <button
                className="bare-icon-btn"
                onClick={() => playWordPronunciation(entry.word, undefined, ipaAccent)}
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
                <span className="mono-ipa" style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--ipa-accent)', textAlign: 'center' }}>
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
    </div>
  );

  return (
    <div
      className={topMode === 'drill' ? 'view-enter ipa-drill-stage' : 'view-enter'}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
    >
      {/* Consistent-Height Toggles Row: Learn/Drill + Chart Layout */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="segmented-bar" role="tablist" aria-label="IPA mode">
          <button
            role="tab"
            aria-selected={topMode === 'learn'}
            className={`segmented-btn ${topMode === 'learn' ? 'active' : ''}`}
            onClick={() => setTopMode('learn')}
          >
            <BookOpen size={15} /> Learn
          </button>
          <button
            role="tab"
            aria-selected={topMode === 'drill'}
            className={`segmented-btn ${topMode === 'drill' ? 'active' : ''}`}
            onClick={() => setTopMode('drill')}
          >
            <GraduationCap size={15} /> Drill
          </button>
        </div>

        {topMode === 'learn' && (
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
              <MapPin size={15} /> Mouth
            </button>
            <button
              role="tab"
              aria-selected={chartMode === 'list'}
              className={`segmented-btn ${chartMode === 'list' ? 'active' : ''}`}
              onClick={() => setChartMode('list')}
            >
              <List size={15} /> List
            </button>
          </div>
        )}
      </div>

      {/* LEARN MODE: Desktop (>=960px) Side-by-Side Chart + Sticky Sound Inspector; Mobile (<960px) Full-Width Chart + Modal */}
      {topMode === 'learn' &&
        (isDesktop ? (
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
        ))}

      {/* MOBILE SOUND INSPECTOR MODAL (<960px only) */}
      <AppModal
        open={!isDesktop && mobileModalOpen && Boolean(activeInspectorPhoneme)}
        onClose={() => setMobileModalOpen(false)}
        ariaLabel={activeInspectorPhoneme ? `Phoneme ${activeInspectorPhoneme.symbol}` : 'Phoneme details'}
        headerContent={activeInspectorPhoneme ? renderInspectorHeader(activeInspectorPhoneme) : null}
      >
        {activeInspectorPhoneme && (
          <div style={{ maxWidth: '640px', margin: '0 auto' }}>
            {renderInspectorBody(activeInspectorPhoneme, true)}
          </div>
        )}
      </AppModal>

      {/* DRILL MODE — Vertically Centered with Equal Space Above & Below */}
      {topMode === 'drill' && ipaQuiz && (
        <div className="ipa-drill-wrap">
          <div style={{ maxWidth: '620px', width: '100%', margin: '0 auto' }}>
            <div className="card" style={{ padding: '1.5rem 1.6rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: '28px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', height: '28px' }}>
                  <span className="eyebrow" style={{ color: 'var(--ipa-accent)', lineHeight: 1 }}>IPA Drill</span>
                  <span
                    aria-live="polite"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.22rem',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: 'var(--accent-amber)',
                      lineHeight: 1,
                      visibility: drillStreak >= 1 ? 'visible' : 'hidden',
                    }}
                  >
                    <Flame size={15} />
                    <span>{drillStreak}</span>
                  </span>
                </div>

                <button className="bare-icon-btn" onClick={advanceDrill} title="Skip" aria-label="Skip drill">
                  <RefreshCw size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem', padding: '0.5rem 0', flexWrap: 'wrap' }}>
                <span className="mono-ipa" style={{ fontSize: 'clamp(1.75rem, 4.5vw, 2.25rem)', fontWeight: 600, color: 'var(--ipa-accent)' }}>
                  {ipaQuiz.target.ipa}
                </span>
                <button
                  className="bare-icon-btn"
                  onClick={() => playWordPronunciation(ipaQuiz.target.word, undefined, ipaAccent)}
                  aria-label="Hear pronunciation hint"
                >
                  <Volume2 size={21} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                {ipaQuiz.options.map((opt) => {
                  const picked = quizAnswer === opt.id;
                  const isTarget = opt.id === ipaQuiz.target.id;
                  let bg = 'var(--bg-subtle)';
                  let border = 'var(--border-subtle)';
                  let color = 'var(--ink-primary)';
                  let sweepColor = 'transparent';

                  if (quizAnswer) {
                    if (isTarget) {
                      bg = 'var(--accent-sage-soft)';
                      border = 'var(--accent-sage)';
                      color = 'var(--accent-sage)';
                      sweepColor = 'rgba(35, 132, 90, 0.2)';
                    } else if (picked) {
                      bg = 'var(--accent-crimson-soft)';
                      border = 'var(--accent-crimson)';
                      color = 'var(--accent-crimson)';
                      sweepColor = 'rgba(194, 59, 67, 0.18)';
                    }
                  }

                  return (
                    <button
                      key={`${quizSeed}-${opt.id}`}
                      onClick={() => handleDrillPick(opt.id)}
                      className="word-specimen"
                      style={{
                        position: 'relative',
                        overflow: 'hidden',
                        padding: '0.9rem 0.9rem',
                        borderRadius: 'var(--radius-md)',
                        background: bg,
                        border: `1.5px solid ${border}`,
                        color,
                        fontSize: '1.24rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'border-color 140ms ease, color 140ms ease, background 140ms ease',
                      }}
                    >
                      {picked && (
                        <span
                          className="drill-progress-fill"
                          style={{
                            background: sweepColor,
                            animationDuration: `${advanceDelayMs}ms`,
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1 }}>{opt.word}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
