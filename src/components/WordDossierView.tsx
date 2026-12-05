import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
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
import { IpaStudio } from './IpaStudio';
import { WordAnatomy } from './WordAnatomy';
import { ConstellationGraph } from './ConstellationGraph';

interface WordDossierViewProps {
  core: LexiconCore;
  wordId: string;
  trail: string[];
  userWords: Record<string, UserWordRecord>;
  ipaAccent: 'us' | 'uk';
  onAccentChange: (accent: 'us' | 'uk') => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSetStatus: (wordId: string, status: MasteryStatus) => void;
  onSaveNote: (wordId: string, note: string) => void;
  onSurpriseMe: () => void;
  onJumpToIpaLab: (symbol: string) => void;
}

export const WordDossierView: React.FC<WordDossierViewProps> = ({
  core,
  wordId,
  trail,
  userWords,
  ipaAccent,
  onAccentChange,
  onSelectWord,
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

  const record = userWords[wordId];
  const status: MasteryStatus = record?.status || 'undiscovered';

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

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Clean Trail Bar (only shown when navigating multiple words) + Random Word */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: trail.length > 1 ? 'space-between' : 'flex-end',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        {trail.length > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              overflowX: 'auto',
              maxWidth: '100%',
              paddingBottom: '2px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.32rem',
                fontSize: '0.84rem',
                color: 'var(--ink-muted)',
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              <History size={14} /> Trail
            </span>
            {trail.slice(0, 6).map((tid, idx) => (
              <React.Fragment key={`${tid}-${idx}`}>
                {idx > 0 && <ArrowRight size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />}
                <button
                  className={`chip ${tid === wordId ? 'chip-active' : 'chip-clickable'}`}
                  onClick={() => onSelectWord(tid)}
                  style={{ flexShrink: 0 }}
                >
                  {tid}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        <button className="btn btn-secondary btn-sm" onClick={onSurpriseMe}>
          <Dices size={15} />
          Random Word
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '1rem' }}>
          Opening <span className="serif" style={{ fontStyle: 'italic' }}>{wordId}</span>…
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
            {/* Headword & Single Clean Mastery Action */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h1 className="display-word" style={{ margin: 0, fontSize: 'clamp(2.2rem, 4.5vw, 3rem)' }}>
                  {dossier.word}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.45rem', fontSize: '0.94rem', color: 'var(--ink-secondary)' }}>
                  <span style={{ fontStyle: 'italic', fontWeight: 500 }}>{dossier.pos.join(', ')}</span>
                  <span style={{ color: 'var(--border-strong)' }}>·</span>
                  <span>{dossier.origin} origin</span>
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
                      title="Remove from practice deck"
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
                    title="Move back to active practice"
                  >
                    <CheckCircle2 size={16} />
                    Mastered ✓
                  </button>
                )}
              </div>
            </div>

            {/* Color-Coded Word Anatomy (Prefix / Root / Suffix) */}
            <WordAnatomy dossier={dossier} />

            {/* Interactive IPA Studio */}
            <IpaStudio
              dossier={dossier}
              defaultAccent={ipaAccent}
              onAccentChange={onAccentChange}
              onJumpToIpaLab={onJumpToIpaLab}
            />

            {/* Definitions & Examples */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              <div className="eyebrow">Definitions</div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '1.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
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
                            color: 'var(--accent-terra)',
                            fontWeight: 700,
                            marginRight: '0.45rem',
                          }}
                        >
                          {s.tags.join(' · ')}
                        </span>
                      )}
                      <span>{s.gloss}</span>
                    </div>

                    {s.examples && s.examples.length > 0 && (
                      <blockquote
                        className="serif"
                        style={{
                          margin: '0.4rem 0 0',
                          paddingLeft: '0.85rem',
                          borderLeft: '2.5px solid var(--border-strong)',
                          fontStyle: 'italic',
                          fontSize: '1.02rem',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        “{s.examples[0]}”
                      </blockquote>
                    )}

                    {s.synonyms && s.synonyms.some((syn) => core.indexMap.has(syn)) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.45rem' }}>
                        <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Synonyms:</span>
                        {s.synonyms
                          .filter((syn) => core.indexMap.has(syn))
                          .map((syn) => (
                            <button
                              key={syn}
                              className="chip chip-clickable"
                              style={{ padding: '0.18rem 0.62rem' }}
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
                        <ChevronUp size={15} /> Show fewer definitions
                      </>
                    ) : (
                      <>
                        <ChevronDown size={15} /> Show {dossier.senses.length - 3} more definitions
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
                  background: 'var(--accent-terra-soft)',
                  border: '1px solid rgba(184, 86, 51, 0.24)',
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
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--accent-terra)',
                  }}
                >
                  <Link2 size={15} /> Etymological Doublets
                </div>
                <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                  Twin words born from the exact same root via different historical roads:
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
                      <span className="serif" style={{ fontSize: '1.02rem' }}>{d}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Etymology Lineage & Prose */}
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
                        <div style={{ fontSize: '0.96rem', lineHeight: 1.5 }}>
                          <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink-muted)', marginRight: '0.45rem' }}>
                            {step.langName}
                          </span>
                          {linkedRoot ? (
                            <button
                              className="serif"
                              onClick={() => onSelectRoot(linkedRoot.id)}
                              style={{
                                fontWeight: 700,
                                fontSize: '1.12rem',
                                color: 'var(--accent-terra)',
                                textDecoration: 'underline',
                                textDecorationStyle: 'dotted',
                                textUnderlineOffset: '3px',
                              }}
                              title={`Explore ${linkedRoot.form} root family`}
                            >
                              {step.form}
                            </button>
                          ) : (
                            <span className="serif" style={{ fontWeight: 600, fontSize: '1.08rem', fontStyle: 'italic' }}>
                              {step.form}
                            </span>
                          )}
                          {step.meaning && (
                            <span style={{ color: 'var(--ink-secondary)', marginLeft: '0.45rem' }}>
                              “{step.meaning}”
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  <li className="lineage-item current-step">
                    <span className="lineage-dot">★</span>
                    <div style={{ fontSize: '0.96rem' }}>
                      <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--accent-teal)', marginRight: '0.45rem' }}>
                        Modern English
                      </span>
                      <span className="serif" style={{ fontWeight: 700, fontSize: '1.12rem' }}>
                        {dossier.word}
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

            {/* Personal Note (quiet when empty, visible when saved or editing) */}
            <section style={{ paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
              {editingNote ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <div className="eyebrow">Personal Note / Mnemonic</div>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={3}
                    placeholder="Write a personal hook or memory cue for this word..."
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
                      Save Note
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
                  <NotebookPen size={15} /> Add a personal note
                </button>
              )}
            </section>
          </article>

          {/* RIGHT COLUMN: INTERACTIVE CONSTELLATION + RELATED */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', position: 'sticky', top: '4.9rem' }}>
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
                    <span className="serif" style={{ fontWeight: 600 }}>{r.form}</span>
                    <span style={{ opacity: 0.85 }}>({r.langName})</span>
                  </button>
                ))}
              </div>
            )}

            <ConstellationGraph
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
                  padding: '1rem 1.2rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.92rem' }}>
                  <Sparkles size={15} style={{ color: 'var(--accent-terra)', verticalAlign: '-2px', marginRight: '0.35rem' }} />
                  All <strong>{activeRoot.totalWords}</strong> English words from{' '}
                  <span className="serif" style={{ fontWeight: 700 }}>{activeRoot.form}</span>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onSelectRoot(activeRoot.id)}>
                  Open Root Family →
                </button>
              </div>
            )}

            {((dossier.derived && dossier.derived.length > 0) || (dossier.related && dossier.related.length > 0)) && (
              <div className="card" style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="eyebrow">Derived &amp; Related Words</div>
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
                        {w}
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
