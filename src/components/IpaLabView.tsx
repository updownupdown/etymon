import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  List,
  MapPin,
  Volume2,
} from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { IPA_PHONEMES, lookupPhoneme, playWordPronunciation, type PhonemeInfo } from '../lib/ipaData';
import { useHorizontalSwipe } from '../lib/useSwipe';
import { AppModal } from './AppModal';

interface IpaLabViewProps {
  core: LexiconCore;
  initialSymbol?: string | null;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
}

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

export const IpaLabView: React.FC<IpaLabViewProps> = ({
  core,
  initialSymbol = null,
  ipaAccent,
  onSelectWord,
}) => {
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

  const handleSpeakExample = async (entry: IndexEntry) => {
    try {
      const dossier = await loadWordDossier(core, entry.id);
      const primaryUrl = ipaAccent === 'uk' ? dossier?.audio?.uk : dossier?.audio?.us;
      const fallbackRealUrl = ipaAccent === 'uk' ? dossier?.audio?.us : dossier?.audio?.uk;
      await playWordPronunciation(entry.word, primaryUrl || fallbackRealUrl, ipaAccent);
    } catch {
      await playWordPronunciation(entry.word, undefined, ipaAccent);
    }
  };

  const alignedWords = useMemo(() => {
    if (!activeInspectorPhoneme) return [];
    const sym = activeInspectorPhoneme.symbol;
    const dailySet = new Set(core.collections.dailyPool);

    // Score matching words so familiar everyday words always appear instead of obscure alphabetical A-words
    const scored: {
      entry: IndexEntry;
      score: number;
      ipaBefore: string;
      ipaMatch: string;
      ipaAfter: string;
      wordBefore: string;
      wordMatch: string;
      wordAfter: string;
    }[] = [];

    for (const entry of core.index) {
      if (!entry.ipa || !/^[a-z]+$/.test(entry.word)) continue;
      if (entry.word.length < 3 || entry.word.length > 13) continue;
      const ipaSplit = splitAroundPhoneme(entry.ipa, sym);
      if (!ipaSplit) continue;
      const totalIpaLen = Math.max(1, ipaSplit.before.length + ipaSplit.match.length + ipaSplit.after.length);
      const relPos = ipaSplit.before.length / totalIpaLen;
      const wordSplit = splitWordByPhoneme(entry.word, sym, relPos);

      let score = 0;
      if (dailySet.has(entry.id)) score += 30;
      if (entry.tier === 1) score += 24;
      else if (entry.tier === 2) score += 10;
      if (entry.word.length >= 4 && entry.word.length <= 8) score += 12;
      else if (entry.word.length <= 10) score += 6;
      if (entry.rootIds.length > 0) score += 6;
      if (wordSplit.match) score += 5;
      // Spread across the alphabet rather than clustering all 'a...' words
      score += ((entry.id.charCodeAt(0) * 17 + entry.id.length * 7) % 11) * 0.25;

      scored.push({
        entry,
        score,
        ipaBefore: ipaSplit.before,
        ipaMatch: ipaSplit.match,
        ipaAfter: ipaSplit.after,
        wordBefore: wordSplit.before,
        wordMatch: wordSplit.match,
        wordAfter: wordSplit.after,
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
  }, [core, activeInspectorPhoneme]);

  const stepPhoneme = (delta: -1 | 1) => {
    if (!activeInspectorPhoneme) return;
    const idx = IPA_PHONEMES.findIndex((p) => p.symbol === activeInspectorPhoneme.symbol);
    if (idx === -1) return;
    const nextIdx = (idx + delta + IPA_PHONEMES.length) % IPA_PHONEMES.length;
    setInspectPhoneme(IPA_PHONEMES[nextIdx]);
  };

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
  });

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
      className="view-enter"
      style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}
    >
      {/* Simplified Header Row: Title + Chart Layout Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.65rem' }}>
            IPA Sound Guide
          </h1>
        </div>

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
      </div>

      {/* Desktop (>=960px) Side-by-Side Chart + Sticky Sound Inspector; Mobile (<960px) Full-Width Chart + Modal */}
      {isDesktop ? (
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
