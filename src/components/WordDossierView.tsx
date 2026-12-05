import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Dices,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { loadAttestations, loadFormulas, loadWordDossier, type LexiconCore, type WordFormulaTuple } from '../lib/lexiconStore';
import { extractEnglishBaseWord } from '../lib/morphemes';
import { pickBestQuote } from '../lib/literaryQuotes';
import { IpaStudio } from './IpaStudio';
import { ColoredWord, HighlightedQuote, WordAnatomy } from './WordAnatomy';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';
import { UnifiedEtymologyTimeline } from './UnifiedEtymologyTimeline';

interface WordDossierViewProps {
  core: LexiconCore;
  wordId: string;
  userWords: Record<string, UserWordRecord>;
  ipaAccent: 'us' | 'uk';
  onAccentChange: (accent: 'us' | 'uk') => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSetKnowledgeLevel: (wordId: string, level: KnowledgeLevel) => void;
  onSurpriseMe: () => void;
  onJumpToIpaLab: (symbol: string) => void;
}

export const WordDossierView: React.FC<WordDossierViewProps> = ({
  core,
  wordId,
  userWords,
  ipaAccent,
  onAccentChange,
  onSelectWord,
  onSelectRoot,
  onSetKnowledgeLevel,
  onSurpriseMe,
  onJumpToIpaLab,
}) => {
  const [dossier, setDossier] = useState<WordDossier | null>(null);
  const [baseDossier, setBaseDossier] = useState<WordDossier | null>(null);
  const [attestation, setAttestation] = useState<string | null>(null);
  const [formula, setFormula] = useState<WordFormulaTuple | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [showAllSenses, setShowAllSenses] = useState(false);

  const record = userWords[wordId];

  useEffect(() => {
    let cancelled = false;
    const key = wordId.toLowerCase();
    setLoading(true);
    setLoadErr(null);
    setBaseDossier(null);
    setAttestation(null);
    setFormula(null);
    setShowAllSenses(false);

    loadAttestations()
      .then((map) => {
        if (!cancelled) {
          setAttestation(map[key] || null);
        }
      })
      .catch(() => {});

    loadFormulas()
      .then((map) => {
        if (!cancelled) {
          setFormula(map[key] || null);
        }
      })
      .catch(() => {});

    loadWordDossier(core, wordId)
      .then((res) => {
        if (cancelled) return;
        setDossier(res);
        setLoading(false);

        if (res) {
          const baseWord = extractEnglishBaseWord(res);
          if (baseWord && core.indexMap.has(baseWord)) {
            loadWordDossier(core, baseWord)
              .then((bd) => {
                if (!cancelled) setBaseDossier(bd);
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDossier(null);
          setLoadErr('Could not load this word. If you are offline, download the Offline Pack in Settings.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [core, wordId, retryNonce]);

  const visibleSenses = dossier
    ? showAllSenses
      ? dossier.senses
      : dossier.senses.slice(0, 3)
    : [];

  const curatedQuote = dossier ? pickBestQuote(dossier.word) : null;

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '1rem' }}>
          Opening <span className="word-specimen" style={{ fontStyle: 'italic' }}>{wordId}</span>…
        </div>
      ) : loadErr ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{ color: 'var(--ink-secondary)', maxWidth: '460px', fontSize: '0.98rem' }}>{loadErr}</div>
          <button className="btn btn-primary btn-sm" onClick={() => setRetryNonce((n) => n + 1)}>
            Retry “{wordId}”
          </button>
        </div>
      ) : !dossier ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
          Word “{wordId}” wasn’t found in this lexicon snapshot.
        </div>
      ) : (
        <div className="explore-grid">
          {/* LEFT COLUMN: STREAMLINED WORD DOSSIER */}
          <article className="card dossier-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {/* Eyebrow Metadata (pos · origin · attestation) Above United Color-Coded Headword */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.65rem', minWidth: 0 }}>
              <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.28rem',
                    fontSize: '0.88rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span style={{ fontStyle: 'italic', fontWeight: 500 }}>{dossier.pos.join(', ')}</span>
                  <span style={{ color: 'var(--border-strong)' }}>·</span>
                  <span>{dossier.origin}</span>
                  {attestation && (
                    <>
                      <span style={{ color: 'var(--border-strong)' }}>·</span>
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>{attestation}</span>
                    </>
                  )}
                </div>
                <h1 style={{ margin: 0, lineHeight: 1.06 }}>
                  <ColoredWord dossier={dossier} core={core} style={{ fontSize: 'clamp(1.95rem, 6.2vw, 3.15rem)' }} />
                </h1>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
                <button
                  className="bare-icon-btn touch-icon-btn"
                  onClick={onSurpriseMe}
                  title="Random word"
                  aria-label="Jump to random word"
                >
                  <Dices size={20} />
                </button>
                <KnowledgeBadge
                  record={record}
                  onChangeLevel={(lvl) => onSetKnowledgeLevel(dossier.id, lvl)}
                  size={42}
                />
              </div>
            </div>

            {/* Single-Row Color-Coded Morpheme Breakdown + Option A Word Formula with LIT. label */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <WordAnatomy dossier={dossier} core={core} />

              {formula && (
                <div
                  style={{
                    fontSize: '0.92rem',
                    lineHeight: 1.5,
                    color: 'var(--ink-secondary)',
                    padding: '0 0.1rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      color: 'var(--accent)',
                      marginRight: '0.42rem',
                      verticalAlign: '1px',
                    }}
                  >
                    LIT.
                  </span>
                  <span className="word-specimen" style={{ fontStyle: 'italic', fontSize: '1.02rem', color: 'var(--ink-primary)' }}>
                    “{formula[0]}”
                  </span>
                  <span style={{ margin: '0 0.42rem', color: 'var(--ink-muted)' }}>→</span>
                  <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                    {formula[1]}
                  </span>
                </div>
              )}
            </div>

            {/* Readable Normally-Spaced IPA Studio + Expandable Sound Breakdown */}
            <IpaStudio
              dossier={dossier}
              defaultAccent={ipaAccent}
              onAccentChange={onAccentChange}
              onJumpToIpaLab={onJumpToIpaLab}
            />

            {/* Featured Verified Literary Quote */}
            {curatedQuote && (
              <HighlightedQuote
                text={curatedQuote.text}
                author={curatedQuote.author}
                targetWord={dossier.word}
              />
            )}

            {/* Definitions & Highlighted Examples */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div className="eyebrow">Definitions</div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '1.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.9rem',
                  fontSize: '1.02rem',
                }}
              >
                {visibleSenses.map((s, idx) => (
                  <li key={idx} style={{ paddingLeft: '0.2rem' }}>
                    <div style={{ lineHeight: 1.58 }}>
                      {dossier.pos.length > 1 && (
                        <span
                          style={{
                            fontSize: '0.86rem',
                            fontWeight: 500,
                            fontStyle: 'italic',
                            color: 'var(--ink-muted)',
                            marginRight: '0.45rem',
                          }}
                        >
                          ({s.pos})
                        </span>
                      )}
                      {s.tags && s.tags.length > 0 && (
                        <span
                          style={{
                            fontSize: '0.78rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: 'var(--accent)',
                            fontWeight: 700,
                            marginRight: '0.45rem',
                          }}
                        >
                          {s.tags.join(' · ')}
                        </span>
                      )}
                      <span>{s.gloss}</span>
                    </div>

                    {s.examples && s.examples.length > 0 && !(idx === 0 && curatedQuote) && (
                      <div style={{ marginTop: '0.45rem' }}>
                        <HighlightedQuote text={s.examples[0]} targetWord={dossier.word} />
                      </div>
                    )}

                    {s.synonyms && s.synonyms.some((syn) => core.indexMap.has(syn)) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Synonyms:</span>
                        {s.synonyms
                          .filter((syn) => core.indexMap.has(syn))
                          .map((syn) => (
                            <button
                              key={syn}
                              className="chip chip-clickable word-specimen"
                              style={{ padding: '0.16rem 0.65rem', fontSize: '0.96rem' }}
                              onClick={() => onSelectWord(syn)}
                            >
                              {syn}
                            </button>
                          ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>

              {dossier.senses.length > 3 && (
                <div>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAllSenses((v) => !v)}
                  >
                    {showAllSenses ? (
                      <>
                        <ChevronUp size={15} /> Show fewer
                      </>
                    ) : (
                      <>
                        <ChevronDown size={15} /> Show {dossier.senses.length - 3} more
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>
          </article>

          {/* RIGHT COLUMN: UNIFIED ETYMOLOGY TIMELINE + INLINE WORD FAMILY RAILS */}
          <div className="dossier-sticky-col">
            <UnifiedEtymologyTimeline
              core={core}
              dossier={dossier}
              baseDossier={baseDossier}
              userWords={userWords}
              onSelectWord={onSelectWord}
              onSelectRoot={onSelectRoot}
            />
          </div>
        </div>
      )}
    </div>
  );
};

