import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  GitBranch,
  History,
  Link2,
  NotebookPen,
  Sparkles,
} from 'lucide-react';
import type { RootEntry, WordDossier } from '../types/lexicon';
import type { MasteryStatus, UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { pickBestQuote } from '../lib/literaryQuotes';
import { IpaStudio } from './IpaStudio';
import { ColoredWord, HighlightedQuote, WordAnatomy } from './WordAnatomy';
import { RootFamilyExplorer } from './RootFamilyExplorer';

interface WordDossierViewProps {
  core: LexiconCore;
  wordId: string;
  historyList: string[]; // chronological: older on the left, newer on the right
  historyIndex: number;
  userWords: Record<string, UserWordRecord>;
  ipaAccent: 'us' | 'uk';
  onAccentChange: (accent: 'us' | 'uk') => void;
  onSelectWord: (wordId: string) => void;
  onStepHistory: (delta: -1 | 1) => void;
  onJumpHistoryIndex: (idx: number) => void;
  onSelectRoot: (rootId: string) => void;
  onSetStatus: (wordId: string, status: MasteryStatus) => void;
  onSaveNote: (wordId: string, note: string) => void;
  onSurpriseMe: () => void;
  onJumpToIpaLab: (symbol: string) => void;
}

export const WordDossierView: React.FC<WordDossierViewProps> = ({
  core,
  wordId,
  historyList,
  historyIndex,
  userWords,
  ipaAccent,
  onAccentChange,
  onSelectWord,
  onStepHistory,
  onJumpHistoryIndex,
  onSelectRoot,
  onSetStatus,
  onSaveNote,
  onSurpriseMe,
  onJumpToIpaLab,
}) => {
  const [dossier, setDossier] = useState<WordDossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [activeRootIdx, setActiveRootIdx] = useState(0);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [showAllSenses, setShowAllSenses] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyMenuRef = useRef<HTMLDivElement>(null);

  const record = userWords[wordId];
  const status: MasteryStatus = record?.status || 'undiscovered';

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (historyMenuRef.current && !historyMenuRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    setActiveRootIdx(0);
    setEditingNote(false);
    setShowAllSenses(false);
    setNoteDraft(userWords[wordId]?.note || '');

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

  const handleSaveNote = () => {
    onSaveNote(wordId, noteDraft.trim());
    setEditingNote(false);
  };

  const visibleSenses = dossier
    ? showAllSenses
      ? dossier.senses
      : dossier.senses.slice(0, 3)
    : [];

  const curatedQuote = dossier ? pickBestQuote(dossier.word) : null;
  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < historyList.length - 1;

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Compact Right-Aligned History Dropdown + Prev/Next + Bare Dice Icon */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.45rem' }}>
        {historyList.length > 1 && (
          <div ref={historyMenuRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
            <button
              className="bare-icon-btn"
              disabled={!canGoBack}
              onClick={() => onStepHistory(-1)}
              title="Previous word"
              aria-label="Previous word"
              style={{ opacity: canGoBack ? 1 : 0.35, cursor: canGoBack ? 'pointer' : 'default' }}
            >
              <ChevronLeft size={18} />
            </button>

            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-expanded={historyOpen}
              style={{ gap: '0.38rem', padding: '0.38rem 0.72rem' }}
            >
              <History size={14} />
              <span>History</span>
              <ChevronDown size={14} />
            </button>

            <button
              className="bare-icon-btn"
              disabled={!canGoForward}
              onClick={() => onStepHistory(1)}
              title="Next word"
              aria-label="Next word"
              style={{ opacity: canGoForward ? 1 : 0.35, cursor: canGoForward ? 'pointer' : 'default' }}
            >
              <ChevronRight size={18} />
            </button>

            {historyOpen && (
              <div
                className="card view-enter"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  minWidth: '210px',
                  maxHeight: '280px',
                  overflowY: 'auto',
                  padding: '0.35rem',
                  zIndex: 50,
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                <div className="eyebrow" style={{ padding: '0.3rem 0.6rem', fontSize: '0.7rem' }}>
                  Older → Newer
                </div>
                {historyList.map((wid, idx) => {
                  const isCurrent = idx === historyIndex;
                  return (
                    <button
                      key={`${wid}-${idx}`}
                      onClick={() => {
                        onJumpHistoryIndex(idx);
                        setHistoryOpen(false);
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        padding: '0.45rem 0.65rem',
                        borderRadius: 'var(--radius-sm)',
                        background: isCurrent ? 'var(--accent-soft)' : 'transparent',
                        color: isCurrent ? 'var(--accent)' : 'var(--ink-primary)',
                        textAlign: 'left',
                      }}
                    >
                      <span className="word-specimen" style={{ fontSize: '1.04rem', fontWeight: isCurrent ? 700 : 500 }}>
                        {wid}
                      </span>
                      {isCurrent && <Check size={14} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <button
          className="bare-icon-btn"
          onClick={onSurpriseMe}
          title="Random word"
          aria-label="Jump to random word"
        >
          <Dices size={20} />
        </button>
      </div>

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
          <article className="card" style={{ padding: '1.65rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
            {/* United Color-Coded Headword + Clean Mastery Action */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h1 style={{ margin: 0, lineHeight: 1.08 }}>
                  <ColoredWord dossier={dossier} style={{ fontSize: 'clamp(2.35rem, 4.8vw, 3.15rem)' }} />
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.45rem', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                  <span style={{ fontStyle: 'italic', fontWeight: 500 }}>{dossier.pos.join(', ')}</span>
                  <span style={{ color: 'var(--border-strong)' }}>·</span>
                  <span>{dossier.origin}</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                {status === 'undiscovered' && (
                  <>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'learning')}
                    >
                      <BookmarkPlus size={16} />
                      Add to Practice
                    </button>
                    <button
                      onClick={() => onSetStatus(dossier.id, 'mastered')}
                      style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 500 }}
                    >
                      I already know this
                    </button>
                  </>
                )}
                {status === 'learning' && (
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-amber btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'undiscovered')}
                    >
                      <BookmarkCheck size={16} />
                      Studying
                    </button>
                    <button
                      className="btn btn-sage btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'mastered')}
                    >
                      <CheckCircle2 size={16} />
                      Mastered
                    </button>
                  </div>
                )}
                {status === 'mastered' && (
                  <button
                    className="btn btn-sage btn-sm"
                    onClick={() => onSetStatus(dossier.id, 'learning')}
                  >
                    <CheckCircle2 size={16} />
                    Mastered ✓
                  </button>
                )}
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

            {/* Featured Literary Quote (if curated for this word) */}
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
                      style={{ background: 'var(--bg-surface)', fontWeight: 600 }}
                      onClick={() => onSelectWord(d)}
                    >
                      <span className={`status-dot ${userWords[d]?.status || 'undiscovered'}`} />
                      <span className="word-specimen" style={{ fontSize: '1.05rem' }}>{d}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Etymology Lineage & Prose (larger root forms, smaller language names) */}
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
                <ol className="lineage-list">
                  {dossier.lineage.map((step, i) => {
                    const isFirst = i === 0;
                    const linkedRoot = core.roots.find(
                      (r) => r.lang === step.lang && r.form.toLowerCase() === step.form.toLowerCase()
                    );
                    return (
                      <li key={`${step.lang}-${step.form}-${i}`} className={`lineage-item ${isFirst ? 'root-step' : ''}`}>
                        <span className="lineage-dot">{i + 1}</span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0.42rem', lineHeight: 1.45 }}>
                          {linkedRoot ? (
                            <button
                              className="word-specimen"
                              onClick={() => onSelectRoot(linkedRoot.id)}
                              style={{
                                fontWeight: 700,
                                fontSize: '1.22rem',
                                color: 'var(--accent)',
                                textDecoration: 'underline',
                                textDecorationStyle: 'dotted',
                                textUnderlineOffset: '3px',
                              }}
                              title={`Explore ${linkedRoot.form} root family`}
                            >
                              {step.form}
                            </button>
                          ) : (
                            <span className="word-specimen" style={{ fontWeight: 600, fontSize: '1.16rem', fontStyle: 'italic' }}>
                              {step.form}
                            </span>
                          )}
                          {step.meaning && (
                            <span style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)' }}>
                              “{step.meaning}”
                            </span>
                          )}
                          <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
                            {step.langName}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                  <li className="lineage-item current-step">
                    <span className="lineage-dot">★</span>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.42rem' }}>
                      <span className="word-specimen" style={{ fontWeight: 700, fontSize: '1.2rem' }}>
                        {dossier.word}
                      </span>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-teal)' }}>
                        Modern English
                      </span>
                    </div>
                  </li>
                </ol>
              )}

              {dossier.etymologyText && (
                <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                  {dossier.etymologyText}
                </p>
              )}
            </section>

            {/* Quiet Collapsible Personal Note */}
            <section style={{ paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
              {editingNote ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div className="eyebrow">Personal Note</div>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={3}
                    placeholder="Write a personal hook or memory cue..."
                    style={{
                      width: '100%',
                      padding: '0.75rem 0.9rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-canvas)',
                      fontSize: '0.95rem',
                      resize: 'vertical',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditingNote(false)}>
                      Cancel
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={handleSaveNote}>
                      Save
                    </button>
                  </div>
                </div>
              ) : record?.note ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="eyebrow">Your Note</span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setNoteDraft(record.note || '');
                        setEditingNote(true);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                  <div className="card-subtle" style={{ padding: '0.75rem 0.95rem', fontSize: '0.94rem', color: 'var(--ink-secondary)', whiteSpace: 'pre-wrap' }}>
                    {record.note}
                  </div>
                </div>
              ) : (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setNoteDraft('');
                    setEditingNote(true);
                  }}
                >
                  <NotebookPen size={15} /> Add note
                </button>
              )}
            </section>
          </article>

          {/* RIGHT COLUMN: ZERO-ZOOM RESPONSIVE ROOT FAMILY TREE */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', position: 'sticky', top: '4.9rem' }}>
            {roots.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
                  <GitBranch size={14} /> Roots:
                </span>
                {roots.map((r, i) => (
                  <button
                    key={r.id}
                    className={`chip ${i === activeRootIdx ? 'chip-active' : 'chip-clickable'}`}
                    onClick={() => setActiveRootIdx(i)}
                  >
                    <span className="word-specimen" style={{ fontWeight: 600, fontSize: '1rem' }}>{r.form}</span>
                    <span style={{ fontSize: '0.74rem', opacity: 0.8 }}>{r.langName}</span>
                  </button>
                ))}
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
                  <Sparkles size={15} style={{ color: 'var(--accent)', verticalAlign: '-2px', marginRight: '0.35rem' }} />
                  All <strong>{activeRoot.totalWords}</strong> words from{' '}
                  <span className="word-specimen" style={{ fontWeight: 700, fontSize: '1.08rem' }}>{activeRoot.form}</span>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onSelectRoot(activeRoot.id)}>
                  Open Family →
                </button>
              </div>
            )}

            {((dossier.derived && dossier.derived.length > 0) || (dossier.related && dossier.related.length > 0)) && (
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
