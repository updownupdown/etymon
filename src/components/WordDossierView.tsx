import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Dices,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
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
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [showAllSenses, setShowAllSenses] = useState(false);

  const record = userWords[wordId];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    setBaseDossier(null);
    setShowAllSenses(false);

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
          <article className="card" style={{ padding: '1.6rem', display: 'flex', flexDirection: 'column', gap: '1.3rem' }}>
            {/* United Color-Coded Headword + Random Word + Knowledge Ring */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.85rem' }}>
              <div style={{ minWidth: 0 }}>
                <h1 style={{ margin: 0, lineHeight: 1.08 }}>
                  <ColoredWord dossier={dossier} core={core} style={{ fontSize: 'clamp(2.35rem, 4.8vw, 3.15rem)' }} />
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.45rem', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                  <span style={{ fontStyle: 'italic', fontWeight: 500 }}>{dossier.pos.join(', ')}</span>
                  <span style={{ color: 'var(--border-strong)' }}>·</span>
                  <span>{dossier.origin}</span>
                </div>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                <button
                  className="bare-icon-btn"
                  onClick={onSurpriseMe}
                  title="Random word"
                  aria-label="Jump to random word"
                  style={{ padding: '0.45rem' }}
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

            {/* Borderless Color-Coded Morpheme Breakdown */}
            <WordAnatomy dossier={dossier} core={core} />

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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', position: 'sticky', top: '4.9rem' }}>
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

