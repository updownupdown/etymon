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

const VOWEL_MAP_ROWS: { height: string; front: string[]; central: string[]; back: string[] }[] = [
  { height: 'Close', front: ['iː', 'ɪ'], central: [], back: ['ʊ', 'uː'] },
  { height: 'Mid', front: ['ɛ'], central: ['ə', 'ɜː', 'ɝ', 'ɚ'], back: ['ɔː'] },
  { height: 'Open', front: ['æ'], central: ['ʌ'], back: ['ɑː', 'ɑ', 'ɒ'] },
];

const CONSONANT_PLACES = ['Lips', 'Teeth / Ridge', 'Palate', 'Back'] as const;
const CONSONANT_MATRIX: { manner: string; cells: string[][] }[] = [
  { manner: 'Stops', cells: [['p', 'b'], ['t', 'd'], [], ['k', 'ɡ']] },
  { manner: 'Fricatives', cells: [['f', 'v'], ['θ', 'ð', 's', 'z'], ['ʃ', 'ʒ'], ['h']] },
  { manner: 'Affricates', cells: [[], [], ['tʃ', 'dʒ'], []] },
  { manner: 'Nasals & Glides', cells: [['m', 'w'], ['n', 'l', 'ɹ'], ['j'], ['ŋ']] },
];

// Map IPA phonemes to likely English letter patterns so we can highlight relevant letters inside the English word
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

  // Pick the match closest to where the phoneme occurs proportionally inside the IPA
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
  const [chartMode, setChartMode] = useState<ChartViewMode>('groups');
  const [selectedPhoneme, setSelectedPhoneme] = useState<PhonemeInfo>(
    (initialSymbol && lookupPhoneme(initialSymbol)) ||
      IPA_PHONEMES.find((p) => p.symbol === 'θ') ||
      IPA_PHONEMES[0]
  );

  // Auto-advancing Quick Drill (always auto-next)
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [drillStreak, setDrillStreak] = useState(0);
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

  // Build aligned English + IPA word rows for the selected phoneme
  const alignedWords = useMemo(() => {
    const sym = selectedPhoneme.symbol;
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
      if (rows.length >= 10) break;
    }
    return rows;
  }, [core, selectedPhoneme]);

  // Harder IPA Quick Drill: pick phonetically & length-similar distractors from the full 28k lexicon!
  const ipaQuiz = useMemo(() => {
    const pool = core.collections.dailyPool
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && e.ipa && e.word.length >= 4 && e.word.length <= 13));
    if (pool.length < 4) return null;

    const target = pool[(quizSeed * 19 + 7) % pool.length];
    const targetSyllables = countSyllables(target.ipa);
    const firstChar = target.id[0];
    const lastTwo = target.id.slice(-2);

    // Score candidates across the full lexicon for genuine phonetic/orthographic closeness
    const scored: { entry: IndexEntry; score: number }[] = [];
    for (let i = 0; i < core.index.length; i++) {
      const cand = core.index[i];
      if (cand.id === target.id || !cand.ipa) continue;
      if (Math.abs(cand.word.length - target.word.length) > 2) continue;
      // Avoid obvious inflections/same 5-letter stem as target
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
    // Fallback if fewer than 3 close matches found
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
    setQuizAnswer(pickedId);
    setDrillStreak((s) => (isCorrect ? s + 1 : 0));

    const delayMs = isCorrect ? 900 : 2100;
    timerRef.current = window.setTimeout(() => {
      setQuizSeed((s) => s + 1);
      setQuizAnswer(null);
      timerRef.current = null;
    }, delayMs);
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
          minWidth: '46px',
          padding: '0.48rem 0.68rem',
          borderRadius: 'var(--radius-sm)',
          fontSize: '1.12rem',
          fontWeight: active ? 700 : 500,
          background: active ? 'var(--accent)' : 'var(--bg-subtle)',
          color: active ? 'var(--accent-ink)' : 'var(--ink-primary)',
          transition: 'all 130ms ease',
        }}
        title={`${p.name} — ${p.cue}`}
      >
        {p.symbol}
      </button>
    );
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div className="explore-grid">
        {/* LEFT: MULTI-VIEW IPA CHART */}
        <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.35rem' }}>
              IPA Chart
            </h2>

            <div className="segmented-bar" role="tablist" aria-label="IPA chart layout">
              <button
                className={`segmented-btn ${chartMode === 'groups' ? 'active' : ''}`}
                onClick={() => setChartMode('groups')}
                style={{ padding: '0.36rem 0.78rem', fontSize: '0.84rem' }}
              >
                <Grid3X3 size={14} /> Groups
              </button>
              <button
                className={`segmented-btn ${chartMode === 'mouth' ? 'active' : ''}`}
                onClick={() => setChartMode('mouth')}
                style={{ padding: '0.36rem 0.78rem', fontSize: '0.84rem' }}
              >
                <MapPin size={14} /> Mouth Map
              </button>
              <button
                className={`segmented-btn ${chartMode === 'list' ? 'active' : ''}`}
                onClick={() => setChartMode('list')}
                style={{ padding: '0.36rem 0.78rem', fontSize: '0.84rem' }}
              >
                <List size={14} /> List
              </button>
            </div>
          </div>

          {/* VIEW 1: GROUPS */}
          {chartMode === 'groups' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {(
                [
                  ['vowel', 'Vowels'],
                  ['diphthong', 'Diphthongs'],
                  ['consonant', 'Consonants'],
                  ['prosody', 'Stress & Length'],
                ] as const
              ).map(([cat, title]) => (
                <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
                  <div className="eyebrow">{title}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
                    {IPA_PHONEMES.filter((p) => p.category === cat).map((p) => renderSymbolBtn(p.symbol))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* VIEW 2: MOUTH MAP */}
          {chartMode === 'mouth' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              <div>
                <div className="eyebrow" style={{ marginBottom: '0.5rem' }}>Vowels</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }} />
                        <th style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }}>Front</th>
                        <th style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }}>Central</th>
                        <th style={{ padding: '0.35rem 0.45rem', fontWeight: 600 }}>Back</th>
                      </tr>
                    </thead>
                    <tbody>
                      {VOWEL_MAP_ROWS.map((row) => (
                        <tr key={row.height} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.55rem 0.45rem', color: 'var(--ink-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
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
                <div className="eyebrow" style={{ marginBottom: '0.5rem' }}>Consonants</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                    <thead>
                      <tr style={{ color: 'var(--ink-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '0.35rem 0.4rem', fontWeight: 600 }} />
                        {CONSONANT_PLACES.map((pl) => (
                          <th key={pl} style={{ padding: '0.35rem 0.4rem', fontWeight: 600 }}>{pl}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CONSONANT_MATRIX.map((row) => (
                        <tr key={row.manner} style={{ borderTop: '1px solid var(--border-subtle)' }}>
                          <td style={{ padding: '0.55rem 0.4rem', color: 'var(--ink-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                            {row.manner}
                          </td>
                          {row.cells.map((syms, ci) => (
                            <td key={ci} style={{ padding: '0.45rem 0.35rem' }}>
                              <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>{syms.map(renderSymbolBtn)}</div>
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

          {/* VIEW 3: LIST */}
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
                      gridTemplateColumns: '56px minmax(0, 1fr)',
                      alignItems: 'center',
                      gap: '0.75rem',
                      textAlign: 'left',
                      padding: '0.58rem 0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      background: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    }}
                  >
                    <span className="mono-ipa" style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--accent)', textAlign: 'center' }}>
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

        {/* RIGHT: SELECTED PHONEME + DUAL-COLUMN ALIGNED CONCORDANCE + HARDER AUTO-NEXT DRILL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="mono-ipa" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--accent)', lineHeight: 1 }}>
                /{selectedPhoneme.symbol}/
              </span>
              <h3 className="ui-heading" style={{ margin: 0, fontSize: '1.25rem' }}>
                {selectedPhoneme.name}
              </h3>
            </div>

            <div style={{ fontSize: '0.95rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              {selectedPhoneme.cue}{' '}
              <span style={{ color: 'var(--ink-muted)' }}>({selectedPhoneme.articulation}.)</span>
            </div>

            {/* Clean Dual-Column Aligned Word & IPA Stack (no instructional headers, bold cobalt highlight, bare speaker icon) */}
            {alignedWords.length > 0 && (
              <div
                style={{
                  paddingTop: '0.85rem',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.28rem',
                }}
              >
                {alignedWords.map(({ entry, ipaBefore, ipaMatch, ipaAfter, wordBefore, wordMatch, wordAfter }) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(115px, 1fr) minmax(140px, 1.35fr) auto',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.42rem 0.55rem',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {/* Column 1: English Word aligned on relevant letters */}
                    <button
                      onClick={() => onSelectWord(entry.id)}
                      className="word-specimen"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: wordMatch ? '1fr auto 1fr' : '1fr',
                        alignItems: 'baseline',
                        fontSize: '1.16rem',
                        fontWeight: 500,
                        color: 'var(--ink-primary)',
                        textAlign: 'left',
                      }}
                      title={`Open ${entry.word}`}
                    >
                      {wordMatch ? (
                        <>
                          <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{wordBefore}</span>
                          <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{wordMatch}</span>
                          <span style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{wordAfter}</span>
                        </>
                      ) : (
                        <span>{entry.word}</span>
                      )}
                    </button>

                    {/* Column 2: IPA aligned directly on target phoneme (bold cobalt, no solid plate) */}
                    <div
                      className="mono-ipa"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr auto 1fr',
                        alignItems: 'baseline',
                        fontSize: '1.05rem',
                        overflow: 'hidden',
                      }}
                    >
                      <span style={{ textAlign: 'right', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                        /{ipaBefore}
                      </span>
                      <span style={{ color: 'var(--accent)', fontWeight: 700, padding: '0 1px' }}>
                        {ipaMatch}
                      </span>
                      <span style={{ textAlign: 'left', color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {ipaAfter}/
                      </span>
                    </div>

                    {/* Column 3: Bare speaker icon */}
                    <button
                      className="bare-icon-btn"
                      onClick={() => playWordPronunciation(entry.word, undefined, ipaAccent)}
                      aria-label={`Pronounce ${entry.word}`}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* HARDER, ALWAYS AUTO-ADVANCING QUICK DRILL */}
          {ipaQuiz && (
            <div className="card" style={{ padding: '1.4rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                  <span className="eyebrow" style={{ color: 'var(--accent)' }}>IPA Drill</span>
                  {drillStreak >= 2 && (
                    <span
                      className="chip"
                      style={{
                        background: 'var(--accent-amber-soft)',
                        color: 'var(--accent-amber)',
                        fontWeight: 700,
                        padding: '0.15rem 0.6rem',
                      }}
                    >
                      <Flame size={13} /> {drillStreak}
                    </span>
                  )}
                </div>

                <button className="bare-icon-btn" onClick={advanceDrill} title="Skip" aria-label="Skip drill">
                  <RefreshCw size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="mono-ipa" style={{ fontSize: '1.75rem', fontWeight: 600, color: 'var(--accent)' }}>
                  {ipaQuiz.target.ipa}
                </span>
                <button
                  className="bare-icon-btn"
                  onClick={() => playWordPronunciation(ipaQuiz.target.word, undefined, ipaAccent)}
                  aria-label="Hear pronunciation hint"
                >
                  <Volume2 size={20} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                {ipaQuiz.options.map((opt) => {
                  const picked = quizAnswer === opt.id;
                  const isTarget = opt.id === ipaQuiz.target.id;
                  let bg = 'var(--bg-subtle)';
                  let border = 'transparent';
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
                      className="word-specimen"
                      style={{
                        padding: '0.82rem 0.9rem',
                        borderRadius: 'var(--radius-md)',
                        background: bg,
                        border: `1.5px solid ${border}`,
                        color,
                        fontSize: '1.22rem',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        transition: 'all 140ms ease',
                      }}
                    >
                      {quizAnswer && isTarget && <Check size={16} />}
                      {quizAnswer && picked && !isTarget && <X size={16} />}
                      {opt.word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
