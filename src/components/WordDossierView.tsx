import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Dices,
  Plus,
  Scale,
  Search,
  X,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { CustomSet, UserWordRecord } from '../types/user';
import {
  loadAttestations,
  loadNuances,
  loadQuotes,
  loadWordDossier,
  type FormKind,
  type LexiconCore,
} from '../lib/lexiconStore';
import { pickBestQuote } from '../lib/literaryQuotes';
import { getNuanceGroupForWord } from '../lib/nuancePairs';
import { LoadingSpinner } from './LoadingSpinner';
import { IpaStudio } from './IpaStudio';
import { ColoredWord, HighlightedQuote } from './WordAnatomy';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';
import { getOriginVisualStyle } from './OriginBadge';
import { OriginCard } from './OriginCard';
import { WordFamilyCard } from './WordFamilyCard';
import { findWord, FORM_KIND_TEXT, suggestWords, type FoundWord } from '../lib/findWord';

interface WordDossierViewProps {
  core: LexiconCore;
  wordId: string;
  userWords: Record<string, UserWordRecord>;
  customSets: CustomSet[];
  ipaAccent: 'us' | 'uk';
  onAccentChange: (accent: 'us' | 'uk') => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSetKnowledgeLevel: (wordId: string, level: KnowledgeLevel) => void;
  onToggleWordInSet: (setId: string, wordId: string) => void;
  onCreateCustomSet: (title: string, initialWordId?: string) => void;
  onSurpriseMe: () => void;
  onJumpToIpaLab: (symbol: string) => void;
  onOpenSearch: () => void;
}

export const WordDossierView: React.FC<WordDossierViewProps> = ({
  core,
  wordId,
  userWords,
  customSets,
  ipaAccent,
  onAccentChange,
  onSelectWord,
  onSelectRoot,
  onSetKnowledgeLevel,
  onToggleWordInSet,
  onCreateCustomSet,
  onSurpriseMe,
  onJumpToIpaLab,
  onOpenSearch,
}) => {
  const [dossier, setDossier] = useState<WordDossier | null>(null);
  /** Set when the address held another form of this word, such as "cajoled". */
  const [found, setFound] = useState<FoundWord | null>(null);
  const [attestation, setAttestation] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [showAllSenses, setShowAllSenses] = useState(false);
  const [enrichTick, setEnrichTick] = useState(0);

  // Bookmark / Save-to-Set Popover
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const [newSetName, setNewSetName] = useState('');
  const bookmarkBtnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  const pageId = dossier?.id ?? wordId;
  const record = userWords[pageId];
  const isBookmarked = customSets.some((s) => s.wordIds.includes(pageId));

  useEffect(() => {
    setBookmarkOpen(false);
    setNewSetName('');
  }, [wordId]);

  useEffect(() => {
    let active = true;
    Promise.all([loadNuances(), loadQuotes()])
      .then(() => {
        if (active) setEnrichTick((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!bookmarkOpen) return;
    const updatePos = () => {
      const btn = bookmarkBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(280, vw - 24);
      const left = Math.max(12, Math.min(rect.right - width, vw - width - 12));
      const top = Math.min(rect.bottom + 8, window.innerHeight - 280);
      setPopoverCoords({ top: Math.max(12, top), left, width });
    };
    updatePos();
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (bookmarkBtnRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setBookmarkOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBookmarkOpen(false);
    };
    window.addEventListener('resize', updatePos);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePos);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [bookmarkOpen]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    setAttestation(null);
    setFound(null);
    setShowAllSenses(false);

    (async () => {
      let word = await loadWordDossier(core, wordId);
      let via: FoundWord | null = null;
      if (!word) {
        via = await findWord(wordId);
        if (via) word = await loadWordDossier(core, via.entry.id);
      }
      if (cancelled) return;
      setFound(via);
      setDossier(word);
      setLoading(false);
      if (word) {
        const dates = await loadAttestations();
        if (!cancelled) setAttestation(dates[word.id] || null);
      }
    })().catch(() => {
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

  void enrichTick;
  const curatedQuote = dossier ? pickBestQuote(dossier.word) : null;
  const nuanceGroup = dossier ? getNuanceGroupForWord(dossier.id) : null;

  const handleBookmarkClick = () => {
    if (!dossier) return;
    if (!isBookmarked) {
      // 1-tap instant bookmark into Saved Words, while opening popover to organize further
      onToggleWordInSet('saved', dossier.id);
    }
    setBookmarkOpen((v) => !v);
  };

  const handleAddCustomSet = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSetName.trim();
    if (!title || !dossier) return;
    onCreateCustomSet(title, dossier.id);
    setNewSetName('');
  };

  // Ensure Saved Words always appears as the first option in the popover
  const setsForMenu: CustomSet[] = customSets.some((s) => s.id === 'saved')
    ? customSets
    : [{ id: 'saved', title: 'Saved Words', wordIds: [], createdAt: 0 }, ...customSets];

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {loading ? (
        <div className="card" style={{ padding: '2rem', display: 'flex', minHeight: '220px' }}>
          <LoadingSpinner label={`Loading ${wordId}`} />
        </div>
      ) : loadErr ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{ color: 'var(--ink-secondary)', maxWidth: '460px', fontSize: '0.98rem' }}>{loadErr}</div>
          <button className="btn btn-primary btn-sm" onClick={() => setRetryNonce((n) => n + 1)}>
            Retry “{wordId}”
          </button>
        </div>
      ) : !dossier ? (
        <MissingWord core={core} word={wordId} onSelectWord={onSelectWord} onOpenSearch={onOpenSearch} />
      ) : (
        <div className="explore-grid word-grid">
          <div className="dossier-col">
          <article className="card dossier-card wp-head" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {found?.from && (
              <div className="form-note" role="status">
                “{found.from}” is {FORM_KIND_TEXT[found.kind ?? 'form']} <strong>{dossier.word}</strong>.
              </div>
            )}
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
                  {dossier.origin !== 'Other' && (
                    <>
                      <span style={{ color: 'var(--border-strong)' }}>·</span>
                      <span>{dossier.origin}</span>
                    </>
                  )}
                  {attestation && (
                    <>
                      <span style={{ color: 'var(--border-strong)' }}>·</span>
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>{attestation}</span>
                    </>
                  )}
                </div>
                <h1 style={{ margin: 0, lineHeight: 1.06 }}>
                  <ColoredWord dossier={dossier} style={{ fontSize: 'clamp(1.95rem, 6.2vw, 3.15rem)' }} />
                </h1>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem', flexShrink: 0 }}>
                <button
                  ref={bookmarkBtnRef}
                  className="bare-icon-btn touch-icon-btn"
                  onClick={handleBookmarkClick}
                  title={isBookmarked ? 'Saved to My Sets' : 'Save to My Sets'}
                  aria-label={isBookmarked ? 'Manage saved sets for this word' : 'Bookmark this word'}
                  style={{ color: isBookmarked ? 'var(--set-accent)' : 'var(--ink-muted)' }}
                >
                  <Bookmark size={20} fill={isBookmarked ? 'currentColor' : 'none'} />
                </button>
                <KnowledgeBadge
                  record={record}
                  onChangeLevel={(lvl) => onSetKnowledgeLevel(dossier.id, lvl)}
                  size={42}
                />
              </div>
            </div>

            {!found?.from && dossier.formOf && core.indexMap.has(dossier.formOf[0]) && (
              <div className="form-note">
                Also {FORM_KIND_TEXT[(dossier.formOf[1] in FORM_KIND_TEXT ? dossier.formOf[1] : 'form') as FormKind]}{' '}
                <button type="button" className="origin-form-link" style={{ fontWeight: 600, color: 'var(--accent)', padding: 0 }} onClick={() => onSelectWord(dossier.formOf![0])}>
                  {core.indexMap.get(dossier.formOf[0])?.word}
                </button>
                .
              </div>
            )}
            {dossier.senses[0] && (
              <p className="wp-gist">{dossier.senses[0].gloss}</p>
            )}

            {/* Readable Normally-Spaced IPA Studio + Expandable Sound Breakdown */}
            <IpaStudio
              dossier={dossier}
              defaultAccent={ipaAccent}
              onAccentChange={onAccentChange}
              onJumpToIpaLab={onJumpToIpaLab}
            />

          </article>

          <article className="card dossier-card wp-defs" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {/* Featured Verified Literary Quote */}
            {curatedQuote && (
              <HighlightedQuote
                text={curatedQuote.text}
                author={curatedQuote.author}
                targetWord={dossier.word}
              />
            )}

            {/* Definitions & Highlighted Examples (Full POS + topic on own subtle line above flush-left definition) */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div className="eyebrow">Definitions</div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: 0,
                  listStyle: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.95rem',
                  fontSize: '1.02rem',
                }}
              >
                {visibleSenses.map((s, idx) => {
                  const metaParts: string[] = [];
                  if ((dossier.pos.length > 1 || s.o) && s.pos) {
                    metaParts.push(s.pos.trim().toLowerCase());
                  }
                  if (s.tags && s.tags.length > 0) {
                    for (const t of s.tags) metaParts.push(t.toLowerCase());
                  }
                  const hasMeta = metaParts.length > 0;
                  const newOrigin = Boolean(s.o) && s.o !== visibleSenses[idx - 1]?.o;

                  return (
                    <li
                      key={idx}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      {newOrigin && (
                        <div className="sense-origin">Another word spelled “{dossier.word}”</div>
                      )}
                      {hasMeta && (
                        <div
                          style={{
                            paddingLeft: '1.65rem',
                            fontSize: '0.8rem',
                            fontWeight: 500,
                            fontStyle: 'italic',
                            color: 'var(--ink-muted)',
                            lineHeight: 1.3,
                            marginBottom: 0,
                          }}
                        >
                          {metaParts.join(' · ')}
                        </div>
                      )}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.45rem minmax(0, 1fr)',
                          alignItems: 'baseline',
                          columnGap: '0.2rem',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '1rem',
                            fontWeight: 500,
                            color: 'var(--ink-primary)',
                            lineHeight: 1.58,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {idx + 1}.
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ lineHeight: 1.58 }}>
                            {s.gloss}
                          </div>

                          {s.examples && s.examples.length > 0 && !(idx === 0 && curatedQuote) && (
                            <div style={{ marginTop: '0.45rem' }}>
                              <HighlightedQuote text={s.examples[0]} targetWord={dossier.word} />
                            </div>
                          )}

                          {s.synonyms && s.synonyms.some((syn) => core.indexMap.has(syn.toLowerCase())) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.48rem' }}>
                              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Synonyms:</span>
                              {s.synonyms
                                .filter((syn) => core.indexMap.has(syn.toLowerCase()))
                                .map((syn) => {
                                  const synEntry = core.indexMap.get(syn.toLowerCase());
                                  const oStyle = synEntry ? getOriginVisualStyle('', synEntry.origin) : null;
                                  return (
                                    <button
                                      key={syn}
                                      className="chip chip-clickable word-specimen"
                                      style={{
                                        padding: '0.16rem 0.65rem',
                                        fontSize: '0.95rem',
                                        background: oStyle?.bg,
                                        color: oStyle?.color,
                                        borderColor: oStyle
                                          ? `color-mix(in srgb, ${oStyle.color} 28%, transparent)`
                                          : undefined,
                                        gap: '0.32rem',
                                      }}
                                      title={synEntry ? `${syn} (${synEntry.origin})` : syn}
                                      onClick={() => onSelectWord(syn.toLowerCase())}
                                    >
                                      <span>{syn}</span>
                                      {synEntry && synEntry.origin !== 'Other' && (
                                        <span
                                          style={{
                                            fontFamily: 'var(--font-sans)',
                                            fontSize: '0.68rem',
                                            fontWeight: 500,
                                            opacity: 0.78,
                                            letterSpacing: '0.01em',
                                          }}
                                        >
                                          {synEntry.origin}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                            </div>
                          )}

                          {s.antonyms && s.antonyms.some((ant) => core.indexMap.has(ant.toLowerCase())) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.42rem' }}>
                              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Antonyms:</span>
                              {s.antonyms
                                .filter((ant) => core.indexMap.has(ant.toLowerCase()))
                                .map((ant) => (
                                  <button
                                    key={ant}
                                    className="chip chip-clickable word-specimen"
                                    style={{ padding: '0.16rem 0.65rem', fontSize: '0.95rem' }}
                                    onClick={() => onSelectWord(ant.toLowerCase())}
                                  >
                                    {ant}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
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

            {/* Often Confused / Nuance Pairs Callout */}
            {nuanceGroup && (
              <section
                className="card-subtle"
                style={{
                  padding: '0.95rem 1.05rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: 'var(--accent)',
                  }}
                >
                  <Scale size={14} /> Often Confused With
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
                  {nuanceGroup.words.map((item) => {
                    const isCurrent = item.word.toLowerCase() === dossier.id;
                    const exists = core.indexMap.has(item.word.toLowerCase());
                    return (
                      <div key={item.word} style={{ fontSize: '0.92rem', lineHeight: 1.48, color: 'var(--ink-secondary)' }}>
                        {isCurrent || !exists ? (
                          <span
                            className="word-specimen"
                            style={{ fontWeight: 700, fontSize: '1.02rem', color: 'var(--ink-primary)', marginRight: '0.4rem' }}
                          >
                            {item.word}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectWord(item.word.toLowerCase())}
                            className="word-specimen"
                            style={{
                              fontWeight: 700,
                              fontSize: '1.02rem',
                              color: 'var(--accent)',
                              textDecoration: 'underline',
                              textDecorationStyle: 'dotted',
                              textUnderlineOffset: '3px',
                              marginRight: '0.4rem',
                            }}
                          >
                            {item.word}
                          </button>
                        )}
                        <span>— {item.note}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </article>
          </div>

          <div className="dossier-col">
            <div className="wp-origin">
              <OriginCard core={core} dossier={dossier} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />
            </div>
            <div className="wp-family">
              <WordFamilyCard
                core={core}
                dossier={dossier}
                userWords={userWords}
                onSelectWord={onSelectWord}
                onSelectRoot={onSelectRoot}
              />
            </div>
          </div>
        </div>
      )}

      {/* Subtle Plateless Random Word Trigger at Bottom of Page */}
      {!loading && dossier && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.35rem' }}>
          <button
            type="button"
            onClick={onSurpriseMe}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.45rem 0.75rem',
              fontSize: '0.88rem',
              fontWeight: 500,
              color: 'var(--ink-muted)',
              transition: 'color 140ms ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--ink-primary)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--ink-muted)')}
          >
            <Dices size={16} />
            <span>Random word</span>
          </button>
        </div>
      )}

      {/* Save-to-Set Portaled Popover */}
      {bookmarkOpen && dossier && popoverCoords &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Save word to sets"
            style={{
              position: 'fixed',
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
              width: `${popoverCoords.width}px`,
              zIndex: 95,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
              padding: '0.85rem 0.95rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>Save to My Sets</span>
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setBookmarkOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', maxHeight: '190px', overflowY: 'auto' }}>
              {setsForMenu.map((s) => {
                const included = s.wordIds.includes(dossier.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onToggleWordInSet(s.id, dossier.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.48rem 0.6rem',
                      borderRadius: 'var(--radius-sm)',
                      background: included ? 'var(--set-soft)' : 'var(--bg-subtle)',
                      color: included ? 'var(--set-accent)' : 'var(--ink-primary)',
                      fontSize: '0.9rem',
                      fontWeight: 500,
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <span style={{ fontSize: '0.76rem', opacity: 0.78 }}>{s.wordIds.length}</span>
                      {included && <Check size={15} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddCustomSet} style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                value={newSetName}
                onChange={(e) => setNewSetName(e.target.value)}
                placeholder="New set name…"
                maxLength={40}
                style={{
                  flex: '1 1 0',
                  minWidth: 0,
                  padding: '0.42rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-canvas)',
                  fontSize: '0.86rem',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!newSetName.trim()}
                style={{ padding: '0.42rem 0.65rem', opacity: newSetName.trim() ? 1 : 0.45 }}
                aria-label="Create set"
              >
                <Plus size={15} />
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};

/** Shown when an address or link holds a word that has no page, with the nearest words to try. */
const MissingWord: React.FC<{
  core: LexiconCore;
  word: string;
  onSelectWord: (wordId: string) => void;
  onOpenSearch: () => void;
}> = ({ core, word, onSelectWord, onOpenSearch }) => {
  const near = useMemo(() => suggestWords(core, word), [core, word]);
  return (
    <div className="card dossier-card missing-word">
      <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.4rem', overflowWrap: 'anywhere' }}>
        No page for “{word}” yet
      </h1>
      {near.length > 0 && (
        <>
          <div style={{ color: 'var(--ink-secondary)' }}>Did you mean one of these?</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {near.map((e) => (
              <button key={e.id} type="button" className="chip chip-clickable" style={{ minHeight: '40px' }} onClick={() => onSelectWord(e.id)}>
                <span className="word-specimen" style={{ fontSize: '1.05rem', fontWeight: 500 }}>
                  {e.word}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenSearch}>
          <Search size={16} /> Search
        </button>
      </div>
    </div>
  );
};
