import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Dices,
  GitBranch,
  Link2,
  Sparkles,
} from 'lucide-react';
import type { RootEntry, WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { pickBestQuote } from '../lib/literaryQuotes';
import { IpaStudio } from './IpaStudio';
import { ColoredWord, HighlightedQuote, WordAnatomy } from './WordAnatomy';
import { RootFamilyExplorer } from './RootFamilyExplorer';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';
import { OriginLineage } from './LinguisticPrimitives';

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
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [activeRootIdx, setActiveRootIdx] = useState(0);
  const [showAllSenses, setShowAllSenses] = useState(false);

  const record = userWords[wordId];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    setActiveRootIdx(0);
    setShowAllSenses(false);

    loadWordDossier(core, wordId)
      .then((res) => {
        if (!cancelled) {
          setDossier(res);
          setLoading(false);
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

  const roots: RootEntry[] = (dossier?.rootIds || [])
    .map((rid) => core.rootMap.get(rid))
    .filter((r): r is RootEntry => Boolean(r));
  const activeRoot = roots[activeRootIdx] || roots[0] || null;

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
                  <ColoredWord dossier={dossier} style={{ fontSize: 'clamp(2.35rem, 4.8vw, 3.15rem)' }} />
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
            <WordAnatomy dossier={dossier} />

            {/* Pale IPA Studio with Bare Speaker Icon */}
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

            {/* Etymological Doublets Callout */}
            {dossier.doublets && dossier.doublets.length > 0 && (
              <section
                style={{
                  padding: '1rem 1.15rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--accent)',
                  }}
                >
                  <Link2 size={15} /> Doublets
                </div>
                <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                  Twin words descended from the same ancient source via different historical paths:
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {dossier.doublets.map((d) => (
                    <button
                      key={d}
                      className="chip chip-clickable"
                      style={{ fontWeight: 600 }}
                      onClick={() => onSelectWord(d)}
                    >
                      <span className={`status-dot ${userWords[d]?.status || 'undiscovered'}`} />
                      <span className="word-specimen" style={{ fontSize: '1.05rem' }}>{d}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Unified Etymology Lineage & History */}
            <section
              style={{
                paddingTop: '1.1rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem',
              }}
            >
              <div className="eyebrow">Etymology &amp; History</div>

              {dossier.lineage.length > 0 && (
                <OriginLineage
                  lineage={dossier.lineage}
                  currentWord={dossier.word}
                  roots={core.roots}
                  onSelectRoot={onSelectRoot}
                  showModernEnd={true}
                />
              )}

              {dossier.etymologyText && (
                <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                  {dossier.etymologyText}
                </p>
              )}
            </section>
          </article>

          {/* RIGHT COLUMN: ZERO-ZOOM RESPONSIVE ROOT FAMILY TREE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', position: 'sticky', top: '4.9rem' }}>
            {roots.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', color: 'var(--root-accent)' }}>
                  <GitBranch size={14} /> Roots:
                </span>
                {roots.map((r, i) => {
                  const active = i === activeRootIdx;
                  return (
                    <button
                      key={r.id}
                      className="chip chip-clickable"
                      style={
                        active
                          ? {
                              background: 'var(--root-accent)',
                              color: 'var(--root-ink)',
                              borderColor: 'var(--root-accent)',
                            }
                          : undefined
                      }
                      onClick={() => setActiveRootIdx(i)}
                    >
                      <span className="word-specimen" style={{ fontWeight: 600, fontStyle: 'italic', fontSize: '1rem' }}>{r.form}</span>
                      <span style={{ fontSize: '0.74rem', opacity: 0.85 }}>{r.langName}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <RootFamilyExplorer
              root={activeRoot}
              fallbackWord={dossier}
              activeWordId={dossier.id}
              indexMap={core.indexMap}
              userWords={userWords}
              onSelectWord={onSelectWord}
            />

            {activeRoot && (
              <div
                className="card"
                style={{
                  padding: '0.95rem 1.15rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.92rem' }}>
                  <Sparkles size={15} style={{ color: 'var(--root-accent)', verticalAlign: '-2px', marginRight: '0.35rem' }} />
                  All <strong>{activeRoot.totalWords}</strong> words from{' '}
                  <span className="word-specimen" style={{ fontWeight: 700, fontStyle: 'italic', fontSize: '1.08rem', color: 'var(--root-accent)' }}>{activeRoot.form}</span>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onSelectRoot(activeRoot.id)}>
                  Open Family →
                </button>
              </div>
            )}

            {activeRoot && ((dossier.derived && dossier.derived.length > 0) || (dossier.related && dossier.related.length > 0)) && (
              <div className="card" style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                <div className="eyebrow">Derived &amp; Related</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {Array.from(new Set([...(dossier.derived || []), ...(dossier.related || [])]))
                    .slice(0, 14)
                    .map((w) => (
                      <button
                        key={w}
                        className="chip chip-clickable"
                        onClick={() => onSelectWord(w)}
                      >
                        <span className={`status-dot ${userWords[w]?.status || 'undiscovered'}`} />
                        <span className="word-specimen" style={{ fontSize: '1rem' }}>{w}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
