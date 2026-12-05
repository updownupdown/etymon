import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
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

  const record = userWords[wordId];
  const status: MasteryStatus = record?.status || 'undiscovered';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    setActiveRootIdx(0);
    setEditingNote(false);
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
          setLoadErr('Could not load this word shard. If you are offline, download the Full Offline Pack in Atlas → Settings.');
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

  const tierLabel = dossier?.tier === 1 ? 'Core' : dossier?.tier === 2 ? 'Elevated' : 'Scholarly';

  const handleSaveNote = () => {
    onSaveNote(wordId, noteDraft.trim());
    setEditingNote(false);
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Exploration Trail & Quick Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            overflowX: 'auto',
            maxWidth: '100%',
            paddingBottom: '2px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.76rem',
              color: 'var(--ink-muted)',
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            <History size={13} /> Trail
          </span>
          {trail.slice(0, 7).map((tid, idx) => (
            <React.Fragment key={`${tid}-${idx}`}>
              {idx > 0 && <ArrowRight size={12} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />}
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

        <button className="btn btn-secondary btn-sm" onClick={onSurpriseMe}>
          <Dices size={14} />
          Surprise Word
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
          Opening dossier for <span className="serif" style={{ fontStyle: 'italic' }}>{wordId}</span>…
        </div>
      ) : loadErr ? (
        <div className="card" style={{ padding: '2.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{ color: 'var(--ink-secondary)', maxWidth: '460px' }}>{loadErr}</div>
          <button className="btn btn-primary btn-sm" onClick={() => setRetryNonce((n) => n + 1)}>
            Retry Loading “{wordId}”
          </button>
        </div>
      ) : !dossier ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
          Word “{wordId}” wasn’t found in this lexicon snapshot.
        </div>
      ) : (
        <div className="explore-grid">
          {/* LEFT COLUMN: WORD DOSSIER */}
          <article className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Headword & Mastery Controls */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <h1 className="display-word" style={{ margin: 0, fontSize: 'clamp(2rem, 4vw, 2.75rem)' }}>
                    {dossier.word}
                  </h1>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  {dossier.pos.map((p) => (
                    <span
                      key={p}
                      className="chip"
                      style={{ fontStyle: 'italic', background: 'var(--bg-subtle)', color: 'var(--ink-primary)' }}
                    >
                      {p}
                    </span>
                  ))}
                  <span className="chip">{dossier.origin} origin</span>
                  <span className="chip">{tierLabel}</span>
                </div>
              </div>

              {/* Mastery Control Trio */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                {status === 'undiscovered' && (
                  <>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'learning')}
                    >
                      <BookmarkPlus size={15} />
                      Add to Study Deck
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'mastered')}
                      title="Mark as already known"
                    >
                      <CheckCircle2 size={15} />
                      Know It
                    </button>
                  </>
                )}
                {status === 'learning' && (
                  <>
                    <button
                      className="btn btn-amber btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'undiscovered')}
                      title="Remove from study deck"
                    >
                      <BookmarkCheck size={15} />
                      In Study Deck
                    </button>
                    <button
                      className="btn btn-sage btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'mastered')}
                    >
                      <CheckCircle2 size={15} />
                      Mark Mastered
                    </button>
                  </>
                )}
                {status === 'mastered' && (
                  <>
                    <button
                      className="btn btn-sage btn-sm"
                      onClick={() => onSetStatus(dossier.id, 'learning')}
                      title="Move back to active study deck"
                    >
                      <CheckCircle2 size={15} />
                      Mastered
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Interactive IPA Studio */}
            <IpaStudio
              dossier={dossier}
              defaultAccent={ipaAccent}
              onAccentChange={onAccentChange}
              onJumpToIpaLab={onJumpToIpaLab}
            />

            {/* Definitions & Examples */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="eyebrow">Definitions &amp; Nuance</div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                {dossier.senses.map((s, idx) => (
                  <li key={idx} style={{ paddingLeft: '0.2rem' }}>
                    <div style={{ lineHeight: 1.55 }}>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          fontStyle: 'italic',
                          color: 'var(--ink-muted)',
                          marginRight: '0.45rem',
                        }}
                      >
                        ({s.pos})
                      </span>
                      {s.tags && s.tags.length > 0 && (
                        <span
                          style={{
                            fontSize: '0.7rem',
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
                          margin: '0.35rem 0 0',
                          paddingLeft: '0.75rem',
                          borderLeft: '2px solid var(--border-strong)',
                          fontStyle: 'italic',
                          fontSize: '0.94rem',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        “{s.examples[0]}”
                      </blockquote>
                    )}

                    {s.synonyms && s.synonyms.some((syn) => core.indexMap.has(syn)) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.4rem' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Synonyms:</span>
                        {s.synonyms
                          .filter((syn) => core.indexMap.has(syn))
                          .map((syn) => (
                            <button
                              key={syn}
                              className="chip chip-clickable"
                              style={{ fontSize: '0.72rem', padding: '0.12rem 0.5rem' }}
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
            </section>

            {/* Etymological Doublets Callout */}
            {dossier.doublets && dossier.doublets.length > 0 && (
              <section
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-terra-soft)',
                  border: '1px solid rgba(184, 86, 51, 0.22)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--accent-terra)',
                  }}
                >
                  <Link2 size={14} /> Etymological Doublets
                </div>
                <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                  Twin words descended from the exact same ancient source via different historical routes:
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  {dossier.doublets.map((d) => (
                    <button
                      key={d}
                      className="chip chip-clickable"
                      style={{ background: 'var(--bg-surface)', fontWeight: 600 }}
                      onClick={() => onSelectWord(d)}
                    >
                      <span className={`status-dot ${userWords[d]?.status || 'undiscovered'}`} />
                      <span className="serif" style={{ fontSize: '0.92rem' }}>{d}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Etymology Lineage & Prose */}
            <section
              style={{
                paddingTop: '1rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.8rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div className="eyebrow">Etymology &amp; Historical Lineage</div>
                {dossier.morphemes && dossier.morphemes.length >= 2 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
                    {dossier.morphemes.map((m, i) => (
                      <React.Fragment key={`${m}-${i}`}>
                        {i > 0 && <span style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>+</span>}
                        <span
                          className="mono-ipa"
                          style={{
                            fontSize: '0.76rem',
                            padding: '0.12rem 0.45rem',
                            borderRadius: '6px',
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          {m}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>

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
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>
                          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)', marginRight: '0.4rem' }}>
                            {step.langName}
                          </span>
                          {linkedRoot ? (
                            <button
                              className="serif"
                              onClick={() => onSelectRoot(linkedRoot.id)}
                              style={{
                                fontWeight: 700,
                                fontSize: '1.02rem',
                                color: 'var(--accent-terra)',
                                textDecoration: 'underline',
                                textDecorationStyle: 'dotted',
                                textUnderlineOffset: '3px',
                              }}
                              title={`Open ${linkedRoot.form} root constellation (${linkedRoot.totalWords} words)`}
                            >
                              {step.form}
                            </button>
                          ) : (
                            <span className="serif" style={{ fontWeight: 600, fontSize: '1rem', fontStyle: 'italic' }}>
                              {step.form}
                            </span>
                          )}
                          {step.meaning && (
                            <span style={{ color: 'var(--ink-secondary)', marginLeft: '0.4rem' }}>
                              “{step.meaning}”
                            </span>
                          )}
                          {step.relation && step.relation !== 'derived' && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                marginLeft: '0.45rem',
                                color: 'var(--ink-muted)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                              }}
                            >
                              · {step.relation}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  <li className="lineage-item current-step">
                    <span className="lineage-dot">★</span>
                    <div style={{ fontSize: '0.88rem' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent-teal)', marginRight: '0.4rem' }}>
                        Modern English
                      </span>
                      <span className="serif" style={{ fontWeight: 700, fontSize: '1.04rem' }}>
                        {dossier.word}
                      </span>
                    </div>
                  </li>
                </ol>
              )}

              {dossier.etymologyText && (
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                  {dossier.etymologyText}
                </p>
              )}
            </section>

            {/* Personal Note / Mnemonic */}
            <section
              style={{
                paddingTop: '0.9rem',
                borderTop: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <NotebookPen size={13} /> Personal Mnemonic / Note
                </span>
                {!editingNote && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setNoteDraft(record?.note || '');
                      setEditingNote(true);
                    }}
                  >
                    {record?.note ? 'Edit' : '+ Add Note'}
                  </button>
                )}
              </div>

              {editingNote ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={3}
                    placeholder="Write a personal hook, imagery, or sentence to remember this word..."
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-canvas)',
                      fontSize: '0.86rem',
                      resize: 'vertical',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '0.45rem', justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditingNote(false)}>
                      Cancel
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={handleSaveNote}>
                      Save Note
                    </button>
                  </div>
                </div>
              ) : record?.note ? (
                <div
                  className="card-subtle"
                  style={{ padding: '0.65rem 0.85rem', fontSize: '0.86rem', color: 'var(--ink-secondary)', whiteSpace: 'pre-wrap' }}
                >
                  {record.note}
                </div>
              ) : (
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Saved locally in your browser — also shown during FSRS reviews.
                </div>
              )}
            </section>
          </article>

          {/* RIGHT COLUMN: INTERACTIVE CONSTELLATION + RELATED */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', position: 'sticky', top: '4.7rem' }}>
            {/* Root Family Switcher if multiple roots */}
            {roots.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <GitBranch size={13} /> Ancestor Roots:
                </span>
                {roots.map((r, i) => (
                  <button
                    key={r.id}
                    className={`chip ${i === activeRootIdx ? 'chip-active' : 'chip-clickable'}`}
                    onClick={() => setActiveRootIdx(i)}
                  >
                    <span className="serif" style={{ fontWeight: 600 }}>{r.form}</span>
                    <span style={{ opacity: 0.8 }}>({r.langName})</span>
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

            {/* Jump to Full Root Page or Derived/Related Shelf */}
            {activeRoot && (
              <div
                className="card"
                style={{
                  padding: '0.95rem 1.1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: '0.85rem' }}>
                  <Sparkles size={14} style={{ color: 'var(--accent-terra)', verticalAlign: '-2px', marginRight: '0.35rem' }} />
                  Explore all <strong>{activeRoot.totalWords}</strong> English descendants of{' '}
                  <span className="serif" style={{ fontWeight: 700 }}>{activeRoot.form}</span>
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => onSelectRoot(activeRoot.id)}>
                  Open Root Family →
                </button>
              </div>
            )}

            {((dossier.derived && dossier.derived.length > 0) || (dossier.related && dossier.related.length > 0)) && (
              <div className="card" style={{ padding: '1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                <div className="eyebrow">Derived &amp; Linked Words</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {Array.from(new Set([...(dossier.derived || []), ...(dossier.related || [])]))
                    .slice(0, 18)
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
