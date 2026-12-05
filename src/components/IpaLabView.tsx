import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Grid3X3, List, MapPin, RefreshCw, Volume2, X } from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { IPA_PHONEMES, lookupPhoneme, playWordPronunciation, type PhonemeInfo } from '../lib/ipaData';

interface IpaLabViewProps {
  core: LexiconCore;
  initialSymbol?: string | null;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
}

type ChartViewMode = 'groups' | 'mouth' | 'list';

// Classic English Vowel Trapezoid rows (Front · Central · Back)
const VOWEL_MAP_ROWS: { height: string; front: string[]; central: string[]; back: string[] }[] = [
  { height: 'Close (High)', front: ['iː', 'ɪ'], central: [], back: ['ʊ', 'uː'] },
  { height: 'Mid', front: ['ɛ'], central: ['ə', 'ɜː', 'ɝ', 'ɚ'], back: ['ɔː'] },
  { height: 'Open (Low)', front: ['æ'], central: ['ʌ'], back: ['ɑː', 'ɑ', 'ɒ'] },
];

// Consonant Place × Manner matrix
const CONSONANT_PLACES = ['Lips', 'Teeth / Ridge', 'Palate', 'Back / Glottis'] as const;
const CONSONANT_MATRIX: { manner: string; cells: string[][] }[] = [
  { manner: 'Stops', cells: [['p', 'b'], ['t', 'd'], [], ['k', 'ɡ']] },
  { manner: 'Fricatives', cells: [['f', 'v'], ['θ', 'ð', 's', 'z'], ['ʃ', 'ʒ'], ['h']] },
  { manner: 'Affricates', cells: [[], [], ['tʃ', 'dʒ'], []] },
  { manner: 'Nasals & Glides', cells: [['m', 'w'], ['n', 'l', 'ɹ'], ['j'], ['ŋ']] },
];

/**
 * Split a word's IPA string around the first occurrence of `symbol`
 * so we can horizontally align every word directly on the target phoneme column!
 */
function splitAroundPhoneme(ipa: string, symbol: string): { before: string; match: string; after: string } | null {
  const clean = ipa.trim().replace(/^[/[]|[/\]]$/g, '');
  let idx = clean.indexOf(symbol);
  let matched = symbol;

  // Handle common Wiktionary tied affricate variants (d͡ʒ / t͡ʃ)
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

export const IpaLabView: React.FC<IpaLabViewProps> = ({
  core,
  initialSymbol = null,
  ipaAccent,
  onSelectWord,
}) => {
  const [chartMode, setChartMode] = useState<ChartViewMode>('groups');
  const [selectedPhoneme, setSelectedPhoneme] = useState<PhonemeInfo>(
    (initialSymbol && lookupPhoneme(initialSymbol)) ||
      IPA_PHONEMES.find((p) => p.symbol === 'θ') ||
      IPA_PHONEMES[0]
  );

  // Quick Drill state with smart auto-advance
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [drillStreak, setDrillStreak] = useState(0);
  const [autoAdvancePaused, setAutoAdvancePaused] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialSymbol) {
      const found = lookupPhoneme(initialSymbol);
      if (found) setSelectedPhoneme(found);
    }
  }, [initialSymbol]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Build aligned concordance rows for the selected phoneme
  const alignedWords = useMemo(() => {
    const sym = selectedPhoneme.symbol;
    const rows: { entry: IndexEntry; before: string; match: string; after: string }[] = [];
    // Prefer engaging curated dailyPool words first, then general lexicon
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
      const split = splitAroundPhoneme(entry.ipa, sym);
      if (split) {
        rows.push({ entry, ...split });
        if (rows.length >= 10) break;
      }
    }
    return rows;
  }, [core, selectedPhoneme]);

  // IPA Quick Drill question
  const ipaQuiz = useMemo(() => {
    const pool = core.collections.dailyPool
      .map((id) => core.indexMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e && e.ipa));
    if (pool.length < 4) return null;
    const targetIdx = (quizSeed * 17 + 5) % pool.length;
    const target = pool[targetIdx];
    const distractors = [
      pool[(targetIdx + 11) % pool.length],
      pool[(targetIdx + 29) % pool.length],
      pool[(targetIdx + 47) % pool.length],
    ];
    const options = [target, ...distractors].sort(
      (a, b) =>
        ((a.id.charCodeAt(0) + quizSeed) % 13) - ((b.id.charCodeAt(0) + quizSeed) % 13)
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
      // Already answered — clicking any option jumps straight to that word's dossier
      if (timerRef.current) window.clearTimeout(timerRef.current);
      onSelectWord(pickedId);
      return;
    }

    const isCorrect = pickedId === ipaQuiz.target.id;
    setQuizAnswer(pickedId);
    setDrillStreak((s) => (isCorrect ? s + 1 : 0));

    if (!autoAdvancePaused) {
      const delayMs = isCorrect ? 950 : 2200;
      timerRef.current = window.setTimeout(() => {
        setQuizSeed((s) => s + 1);
        setQuizAnswer(null);
        timerRef.current = null;
      }, delayMs);
    }
  };

  const renderSymbolBtn = (symbol: string) => {
    const p = lookupPhoneme(symbol);
    if (!p) return null;
    const active = selectedPhoneme.symbol === p.symbol;
    return (
      <button
        key={symbol}
        onClick={() => setSelectedPhoneme(p)}
        className="mono-ipa"
        style={{
          minWidth: '48px',
          padding: '0.52rem 0.72rem',
          borderRadius: 'var(--radius-sm)',
          fontSize: '1.1rem',
          fontWeight: 600,
          background: active ? 'var(--accent-teal)' : 'var(--bg-subtle)',
          color: active ? '#fff' : 'var(--ink-primary)',
          border: `1.5px solid ${active ? 'var(--accent-teal)' : 'var(--border-subtle)'}`,
          transition: 'all 140ms ease',
        }}
        title={`${p.name} — ${p.cue}`}
      >
        {p.symbol}
      </button>
    );
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Top Row: View Switcher + Quick Drill */}
      <div className="explore-grid">
        {/* LEFT: MULTI-VIEW IPA CHART */}
        <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem' }}>
            <div>
              <div className="eyebrow" style={{ color: 'var(--accent-teal)' }}>IPA Phoneme Chart</div>
              <h2 className="serif" style={{ margin: '0.2rem 0 0', fontSize: '1.55rem', fontWeight: 600 }}>
                Explore English Sounds
              </h2>
            </div>

            {/* 3 Ways to View the Chart */}
            <div className="segmented-bar" role="tablist" aria-label="IPA chart layout">
              <button
                className={`segmented-btn ${chartMode === 'groups' ? 'active' : ''}`}
                onClick={() => setChartMode('groups')}
                style={{ padding: '0.38rem 0.78rem', fontSize: '0.84rem' }}
              >
                <Grid3X3 size={14} /> Groups
              </button>
              <button
                className={`segmented-btn ${chartMode === 'mouth' ? 'active' : ''}`}
                onClick={() => setChartMode('mouth')}
                style={{ padding: '0.38rem 0.78rem', fontSize: '0.84rem' }}
              >
                <MapPin size={14} /> Mouth Map
              </button>
              <button
                className={`segmented-btn ${chartMode === 'list' ? 'active' : ''}`}
                onClick={() => setChartMode('list')}
                style={{ padding: '0.38rem 0.78rem', fontSize: '0.84rem' }}
              >
                <List size={14} /> List
              </button>
            </div>
          </div>

          {/* VIEW 1: SOUND GROUPS */}
          {chartMode === 'groups' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {(
                [
                  ['vowel', 'Monophthong Vowels'],
                  ['diphthong', 'Diphthongs (Glides)'],
                  ['consonant', 'Consonants'],
                  ['prosody', 'Stress & Length'],
                ] as const
              ).map(([cat, title]) => (
                <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div className="eyebrow">{title}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {IPA_PHONEMES.filter((p) => p.category === cat).map((p) => renderSymbolBtn(p.symbol))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* VIEW 2: MOUTH MAP (VOWEL TRAPEZOID + CONSONANT MATRIX) */}
          {chartMode === 'mouth' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <div className="eyebrow" style={{ marginBottom: '0.55rem' }}>
                  Vowel Mouth Position (Tongue Height × Front/Back)
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '0.4rem 0.5rem', fontWeight: 600 }}>Tongue</th>
                        <th style={{ padding: '0.4rem 0.5rem', fontWeight: 600 }}>Front</th>
                        <th style={{ padding: '0.4rem 0.5rem', fontWeight: 600 }}>Central</th>
                        <th style={{ padding: '0.4rem 0.5rem', fontWeight: 600 }}>Back</th>
                      </tr>
                    </thead>
                    <tbody>
                      {VOWEL_MAP_ROWS.map((row) => (
                        <tr key={row.height} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.6rem 0.5rem', color: 'var(--ink-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            {row.height}
                          </td>
                          <td style={{ padding: '0.55rem 0.45rem' }}>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {row.front.map(renderSymbolBtn)}
                            </div>
                          </td>
                          <td style={{ padding: '0.55rem 0.45rem' }}>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {row.central.map(renderSymbolBtn)}
                            </div>
                          </td>
                          <td style={{ padding: '0.55rem 0.45rem' }}>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {row.back.map(renderSymbolBtn)}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: '0.55rem' }}>
                  Consonant Place × Manner
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '0.4rem 0.45rem', fontWeight: 600 }}>Manner</th>
                        {CONSONANT_PLACES.map((pl) => (
                          <th key={pl} style={{ padding: '0.4rem 0.45rem', fontWeight: 600 }}>
                            {pl}
                          </th>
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
                            <td key={ci} style={{ padding: '0.5rem 0.35rem' }}>
                              <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                                {syms.map(renderSymbolBtn)}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: '0.45rem' }}>Diphthongs &amp; Stress</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {IPA_PHONEMES.filter((p) => p.category === 'diphthong' || p.category === 'prosody').map((p) =>
                    renderSymbolBtn(p.symbol)
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: SCANNABLE REFERENCE LIST */}
          {chartMode === 'list' && (
            <div style={{ maxHeight: '540px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem', paddingRight: '0.2rem' }}>
              {IPA_PHONEMES.map((p) => {
                const active = selectedPhoneme.symbol === p.symbol;
                return (
                  <button
                    key={p.symbol}
                    onClick={() => setSelectedPhoneme(p)}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '58px minmax(0, 1fr)',
                      alignItems: 'center',
                      gap: '0.75rem',
                      textAlign: 'left',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      background: active ? 'var(--accent-teal-soft)' : 'var(--bg-subtle)',
                      border: `1.5px solid ${active ? 'var(--accent-teal)' : 'transparent'}`,
                    }}
                  >
                    <span className="mono-ipa" style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent-teal)', textAlign: 'center' }}>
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

        {/* RIGHT: SELECTED PHONEME INSPECTOR + ALIGNED CONCORDANCE + AUTO-ADVANCING QUICK DRILL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          {/* Selected Sound & Vertically Aligned Concordance */}
          <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.7rem' }}>
                <span className="mono-ipa" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--accent-teal)', lineHeight: 1 }}>
                  /{selectedPhoneme.symbol}/
                </span>
                <h3 className="serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>
                  {selectedPhoneme.name}
                </h3>
              </div>
              <span className="chip">{selectedPhoneme.category}</span>
            </div>

            <div style={{ fontSize: '0.95rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              <div><strong>How it sounds:</strong> {selectedPhoneme.cue}</div>
              <div style={{ marginTop: '0.2rem', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
                <strong>Articulation:</strong> {selectedPhoneme.articulation}
              </div>
            </div>

            {/* Vertically Aligned Word Stack */}
            <div style={{ paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
                <span className="eyebrow">
                  Words Aligned on{' '}
                  <span className="mono-ipa" style={{ textTransform: 'none', color: 'var(--accent-teal)', fontSize: '0.92rem' }}>
                    /{selectedPhoneme.symbol}/
                  </span>
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Scan down the highlighted sound</span>
              </div>

              {alignedWords.length === 0 ? (
                <div style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                  No exact IPA matches found for /{selectedPhoneme.symbol}/ in this snapshot.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                  {alignedWords.map(({ entry, before, match, after }) => (
                    <div
                      key={entry.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(115px, 145px) minmax(0, 1fr) auto',
                        alignItems: 'center',
                        gap: '0.65rem',
                        padding: '0.5rem 0.7rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-subtle)',
                      }}
                    >
                      <button
                        onClick={() => onSelectWord(entry.id)}
                        className="serif"
                        style={{
                          textAlign: 'left',
                          fontSize: '1.08rem',
                          fontWeight: 600,
                          color: 'var(--ink-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={`Open dossier for ${entry.word}`}
                      >
                        {entry.word}
                      </button>

                      {/* Horizontally aligned IPA rail */}
                      <div
                        className="mono-ipa"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr auto 1fr',
                          alignItems: 'center',
                          fontSize: '0.98rem',
                          overflow: 'hidden',
                        }}
                      >
                        <span
                          style={{
                            textAlign: 'right',
                            color: 'var(--ink-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'clip',
                          }}
                        >
                          /{before}
                        </span>
                        <span
                          style={{
                            padding: '0.08rem 0.34rem',
                            margin: '0 0.08rem',
                            borderRadius: '6px',
                            background: 'var(--accent-teal)',
                            color: '#FFFFFF',
                            fontWeight: 700,
                            lineHeight: 1.25,
                          }}
                        >
                          {match}
                        </span>
                        <span
                          style={{
                            textAlign: 'left',
                            color: 'var(--ink-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {after}/
                        </span>
                      </div>

                      <button
                        className="icon-btn"
                        style={{ width: 32, height: 32, color: 'var(--accent-teal)' }}
                        onClick={() => playWordPronunciation(entry.word, undefined, ipaAccent)}
                        aria-label={`Listen to ${entry.word}`}
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AUTO-ADVANCING IPA QUICK DRILL */}
          {ipaQuiz && (
            <div className="card" style={{ padding: '1.4rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>IPA Quick Drill</span>
                  {drillStreak >= 2 && (
                    <span
                      className="chip"
                      style={{
                        background: 'var(--accent-amber-soft)',
                        color: 'var(--accent-amber)',
                        borderColor: 'transparent',
                        fontWeight: 700,
                        padding: '0.15rem 0.6rem',
                      }}
                    >
                      <Flame size={13} /> {drillStreak} in a row
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <button
                    className="chip chip-clickable"
                    style={{ fontSize: '0.8rem', padding: '0.22rem 0.65rem' }}
                    onClick={() => setAutoAdvancePaused((p) => !p)}
                    title="Toggle auto-advance after answering"
                  >
                    Auto-next: {autoAdvancePaused ? 'Off' : 'On'}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={advanceDrill}>
                    <RefreshCw size={14} /> Skip
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>Which word matches this pronunciation?</div>
                  <div className="mono-ipa" style={{ fontSize: '1.55rem', fontWeight: 600, color: 'var(--accent-teal)', marginTop: '0.25rem' }}>
                    {ipaQuiz.target.ipa}
                  </div>
                </div>
                <button
                  className="btn btn-teal btn-sm"
                  onClick={() => playWordPronunciation(ipaQuiz.target.word, undefined, ipaAccent)}
                >
                  <Volume2 size={15} /> Hear Hint
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                {ipaQuiz.options.map((opt) => {
                  const picked = quizAnswer === opt.id;
                  const isTarget = opt.id === ipaQuiz.target.id;
                  let bg = 'var(--bg-subtle)';
                  let border = 'var(--border-subtle)';
                  let color = 'var(--ink-primary)';

                  if (quizAnswer) {
                    if (isTarget) {
                      bg = 'var(--accent-sage-soft)';
                      border = 'var(--accent-sage)';
                      color = 'var(--accent-sage)';
                    } else if (picked) {
                      bg = 'var(--accent-crimson-soft)';
                      border = 'var(--accent-crimson)';
                      color = 'var(--accent-crimson)';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleDrillPick(opt.id)}
                      style={{
                        padding: '0.78rem 0.9rem',
                        borderRadius: 'var(--radius-md)',
                        background: bg,
                        border: `1.5px solid ${border}`,
                        color,
                        fontFamily: 'var(--font-serif)',
                        fontSize: '1.15rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        transition: 'all 150ms ease',
                      }}
                    >
                      {quizAnswer && isTarget && <Check size={16} />}
                      {quizAnswer && picked && !isTarget && <X size={16} />}
                      {opt.word}
                    </button>
                  );
                })}
              </div>

              {quizAnswer && (
                <div style={{ fontSize: '0.86rem', color: quizAnswer === ipaQuiz.target.id ? 'var(--accent-sage)' : 'var(--accent-crimson)', fontWeight: 600 }}>
                  {quizAnswer === ipaQuiz.target.id
                    ? autoAdvancePaused
                      ? 'Correct! Click Skip for the next word.'
                      : 'Correct! Moving to next word…'
                    : autoAdvancePaused
                      ? `That was “${ipaQuiz.target.word}” (${ipaQuiz.target.ipa}).`
                      : `Not quite — that’s “${ipaQuiz.target.word}”. Advancing shortly…`}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
