import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Eye,
  GraduationCap,
  Layers,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CuratedTrack, WordDossier } from '../types/lexicon';
import type { PracticeMode, UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { getSchedulingPreviews, isRecordDue, Rating, type Grade } from '../lib/userDb';
import { playWordPronunciation } from '../lib/ipaData';

interface PracticeViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  practiceMode: PracticeMode;
  ipaAccent: 'us' | 'uk';
  onModeChange: (mode: PracticeMode) => void;
  onRateCard: (wordId: string, grade: Grade) => void;
  onSelectWord: (wordId: string) => void;
  onAddTrackToDeck: (track: CuratedTrack) => void;
}

type PromptKind = 'meaning' | 'root' | 'ipa';

function choosePromptKind(mode: PracticeMode, dossier: WordDossier, idx: number): PromptKind {
  const hasRoot = dossier.lineage.length > 0 && Boolean(dossier.lineage[0].form);
  const hasIpa = Boolean(dossier.ipa.us || dossier.ipa.uk);

  if (mode === 'meaning') return 'meaning';
  if (mode === 'root') return hasRoot ? 'root' : 'meaning';
  if (mode === 'ipa') return hasIpa ? 'ipa' : 'meaning';

  // Mixed smart rotation
  const pool: PromptKind[] = ['meaning'];
  if (hasRoot) pool.push('root');
  if (hasIpa) pool.push('ipa');
  return pool[idx % pool.length];
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  core,
  userWords,
  practiceMode,
  ipaAccent,
  onModeChange,
  onRateCard,
  onSelectWord,
  onAddTrackToDeck,
}) => {
  const [practiceAhead, setPracticeAhead] = useState(false);
  const [sessionQueue, setSessionQueue] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [activeDossier, setActiveDossier] = useState<WordDossier | null>(null);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  const deckRecords = useMemo(
    () => Object.values(userWords).filter((r) => r.status !== 'undiscovered'),
    [userWords]
  );

  const dueRecords = useMemo(() => {
    const now = Date.now();
    return deckRecords
      .filter((r) => isRecordDue(r, now))
      .sort((a, b) => {
        const da = a.fsrsCard?.due ? new Date(a.fsrsCard.due).getTime() : 0;
        const db = b.fsrsCard?.due ? new Date(b.fsrsCard.due).getTime() : 0;
        return da - db;
      });
  }, [deckRecords]);

  // Initialize queue when entering Practice or toggling Practice Ahead
  useEffect(() => {
    if (sessionQueue.length === 0) {
      if (dueRecords.length > 0) {
        setSessionQueue(dueRecords.slice(0, 20).map((r) => r.wordId));
        setCursor(0);
        setRevealed(false);
      } else if (practiceAhead && deckRecords.length > 0) {
        const sorted = [...deckRecords].sort((a, b) => (a.lastReviewedAt || 0) - (b.lastReviewedAt || 0));
        setSessionQueue(sorted.slice(0, 15).map((r) => r.wordId));
        setCursor(0);
        setRevealed(false);
      }
    }
  }, [dueRecords, deckRecords, practiceAhead, sessionQueue.length]);

  const currentWordId = sessionQueue[cursor] || null;
  const currentRecord = currentWordId ? userWords[currentWordId] : null;

  useEffect(() => {
    if (!currentWordId) {
      setActiveDossier(null);
      return;
    }
    let cancelled = false;
    loadWordDossier(core, currentWordId)
      .then((d) => {
        if (!cancelled) setActiveDossier(d);
      })
      .catch(() => {
        if (!cancelled) setActiveDossier(null);
      });
    return () => {
      cancelled = true;
    };
  }, [core, currentWordId]);

  const previews = useMemo(() => {
    if (!currentRecord) return null;
    return getSchedulingPreviews(currentRecord);
  }, [currentRecord]);

  const promptKind: PromptKind = activeDossier
    ? choosePromptKind(practiceMode, activeDossier, cursor)
    : 'meaning';

  const handleGrade = (grade: Grade) => {
    if (!currentWordId) return;
    onRateCard(currentWordId, grade);
    setSessionReviewed((n) => n + 1);
    setRevealed(false);

    if (grade === Rating.Again) {
      // Re-queue failed card 2 slots later in the current session
      setSessionQueue((q) => {
        const next = [...q];
        const insertAt = Math.min(next.length, cursor + 3);
        next.splice(insertAt, 0, currentWordId);
        return next;
      });
    }
    setCursor((c) => c + 1);
  };

  // Keyboard shortcuts: Space to reveal, 1-4 to rate
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!activeDossier || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        if (e.key === '1') handleGrade(Rating.Again);
        else if (e.key === '2') handleGrade(Rating.Hard);
        else if (e.key === '3') handleGrade(Rating.Good);
        else if (e.key === '4') handleGrade(Rating.Easy);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDossier, revealed, cursor, currentWordId]);

  const handleSpeak = async () => {
    if (!activeDossier || speaking) return;
    setSpeaking(true);
    const url =
      ipaAccent === 'uk'
        ? activeDossier.audio?.uk || activeDossier.audio?.us
        : activeDossier.audio?.us || activeDossier.audio?.uk;
    await playWordPronunciation(activeDossier.word, url, ipaAccent);
    setSpeaking(false);
  };

  // Empty Deck Onboarding
  if (deckRecords.length === 0) {
    return (
      <div className="view-enter" style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
        <div className="card" style={{ padding: '2rem 1.8rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem' }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '16px',
              background: 'var(--accent-terra-soft)',
              color: 'var(--accent-terra)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GraduationCap size={26} />
          </div>
          <h1 className="display-word" style={{ margin: 0, fontSize: '2rem' }}>
            Build Your Spaced-Repetition Deck
          </h1>
          <p style={{ margin: 0, maxWidth: '520px', color: 'var(--ink-secondary)', fontSize: '0.94rem' }}>
            Add any word you discover while exploring, or pick a curated starter pack below to begin FSRS practice with Root Detective, IPA Decode, and Nuance recall cards.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
            gap: '0.95rem',
          }}
        >
          {core.collections.tracks.slice(0, 6).map((t) => (
            <div key={t.id} className="card" style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
              <div>
                <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>{t.tag}</span>
                <h3 className="serif" style={{ margin: '0.3rem 0 0.25rem', fontSize: '1.15rem' }}>{t.title}</h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>{t.subtitle}</p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddTrackToDeck(t);
                  setSessionQueue([]);
                }}
              >
                <Sparkles size={14} /> Start with 5 Words
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Session Finished or No Due Cards
  if (!currentWordId || !activeDossier) {
    return (
      <div className="view-enter" style={{ maxWidth: '620px', margin: '1rem auto', textAlign: 'center' }}>
        <div className="card celebrate" style={{ padding: '2.4rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.95rem' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--accent-sage-soft)',
              color: 'var(--accent-sage)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2 size={28} />
          </div>
          <h1 className="display-word" style={{ margin: 0, fontSize: '2rem' }}>
            {sessionReviewed > 0 ? 'Session Complete!' : 'All Caught Up'}
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: '420px' }}>
            {sessionReviewed > 0
              ? `You completed ${sessionReviewed} spaced-repetition ${sessionReviewed === 1 ? 'review' : 'reviews'}. Your next FSRS intervals are saved locally and your Root Atlas has been updated.`
              : `No cards are strictly due right now across your ${deckRecords.length}-word study deck.`}
          </p>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.4rem' }}>
            <button
              className="btn btn-primary"
              onClick={() => {
                setPracticeAhead(true);
                const sorted = [...deckRecords].sort((a, b) => (a.lastReviewedAt || 0) - (b.lastReviewedAt || 0));
                setSessionQueue(sorted.slice(0, 12).map((r) => r.wordId));
                setCursor(0);
                setRevealed(false);
              }}
            >
              <Layers size={16} /> Practice Ahead (12 cards)
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => onSelectWord(deckRecords[0].wordId)}
            >
              <Compass size={16} /> Explore Constellations
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.min(100, Math.round(((cursor + 1) / Math.max(1, sessionQueue.length)) * 100));
  const activeIpa =
    ipaAccent === 'uk'
      ? activeDossier.ipa.uk || activeDossier.ipa.us
      : activeDossier.ipa.us || activeDossier.ipa.uk;
  const primaryRoot = activeDossier.rootIds[0] ? core.rootMap.get(activeDossier.rootIds[0]) : null;
  const siblings = primaryRoot
    ? primaryRoot.wordIds.filter((w) => w !== activeDossier.id).slice(0, 4)
    : activeDossier.doublets || activeDossier.related?.slice(0, 4) || [];

  return (
    <div className="view-enter" style={{ maxWidth: '720px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Top Bar: Mode Switcher + Progress */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {(
            [
              ['mixed', 'Smart Mix'],
              ['meaning', 'Meaning'],
              ['root', 'Root Detective'],
              ['ipa', 'IPA Decode'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              className={`chip ${practiceMode === m ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => onModeChange(m)}
            >
              {label}
            </button>
          ))}
        </div>

        <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 600 }}>
          Card {cursor + 1} of {sessionQueue.length}
        </span>
      </div>

      <div className="progress-track" style={{ height: '7px' }}>
        <div className="progress-fill-terra" style={{ width: `${pct}%` }} />
      </div>

      {/* Main Flashcard */}
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Card Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span
            className="chip"
            style={{
              background:
                promptKind === 'root'
                  ? 'var(--accent-terra-soft)'
                  : promptKind === 'ipa'
                    ? 'var(--accent-teal-soft)'
                    : 'var(--bg-subtle)',
              color:
                promptKind === 'root'
                  ? 'var(--accent-terra)'
                  : promptKind === 'ipa'
                    ? 'var(--accent-teal)'
                    : 'var(--ink-primary)',
              borderColor: 'transparent',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              fontSize: '0.7rem',
            }}
          >
            {promptKind === 'root' ? 'Root Detective' : promptKind === 'ipa' ? 'IPA Decode' : 'Meaning & Nuance'}
          </span>

          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            {activeDossier.origin} · {activeDossier.primaryPos}
          </span>
        </div>

        {/* PROMPT AREA */}
        <div style={{ textAlign: 'center', padding: '0.75rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem' }}>
          {promptKind === 'meaning' && (
            <>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Recall the meaning, nuance, and root origin of:
              </div>
              <div className="display-word" style={{ fontSize: 'clamp(2.2rem, 5vw, 3rem)' }}>
                {activeDossier.word}
              </div>
              {activeIpa && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="mono-ipa" style={{ fontSize: '1rem', color: 'var(--accent-teal)' }}>
                    {activeIpa}
                  </span>
                  <button
                    className="icon-btn"
                    onClick={handleSpeak}
                    style={{ width: 30, height: 30, color: 'var(--accent-teal)' }}
                    aria-label="Listen"
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
              )}
            </>
          )}

          {promptKind === 'root' && (
            <>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Which English {activeDossier.primaryPos} descends from this root?
              </div>
              <div
                className="chip"
                style={{
                  background: 'var(--accent-terra)',
                  color: 'var(--accent-terra-ink)',
                  borderColor: 'transparent',
                  padding: '0.4rem 1rem',
                  fontSize: '0.95rem',
                }}
              >
                <span className="serif" style={{ fontWeight: 700 }}>{activeDossier.lineage[0]?.form}</span>
                <span style={{ opacity: 0.9 }}>
                  ({activeDossier.lineage[0]?.langName}
                  {activeDossier.lineage[0]?.meaning ? `: “${activeDossier.lineage[0].meaning}”` : ''})
                </span>
              </div>
              <p className="serif" style={{ margin: '0.35rem 0 0', fontSize: '1.35rem', maxWidth: '520px', lineHeight: 1.38 }}>
                “{activeDossier.senses[0]?.gloss}”
              </p>
              {siblings.length > 0 && (
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Cousins in this family: {siblings.slice(0, 3).join(', ')}
                </div>
              )}
            </>
          )}

          {promptKind === 'ipa' && (
            <>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Decode this IPA transcription and recall the word &amp; meaning:
              </div>
              <div className="mono-ipa" style={{ fontSize: 'clamp(1.6rem, 4vw, 2.25rem)', color: 'var(--accent-teal)', fontWeight: 600 }}>
                {activeIpa}
              </div>
              <button className="btn btn-teal btn-sm" onClick={handleSpeak}>
                <Volume2 size={14} /> Hear Audio Hint
              </button>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', maxWidth: '480px' }}>
                Hint ({activeDossier.primaryPos}): {activeDossier.senses[0]?.gloss.slice(0, 88)}
                {(activeDossier.senses[0]?.gloss.length || 0) > 88 ? '…' : ''}
              </div>
            </>
          )}
        </div>

        {/* REVEALED ANSWER */}
        {revealed && (
          <div
            className="view-enter"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.65rem', flexWrap: 'wrap' }}>
                <span className="display-word" style={{ fontSize: '1.85rem' }}>{activeDossier.word}</span>
                {activeIpa && (
                  <span className="mono-ipa" style={{ fontSize: '0.9rem', color: 'var(--accent-teal)' }}>
                    {activeIpa}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button className="btn btn-teal btn-sm" onClick={handleSpeak}>
                  <Volume2 size={14} /> Listen
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onSelectWord(activeDossier.id)}
                >
                  Open Dossier →
                </button>
              </div>
            </div>

            <div style={{ fontSize: '0.95rem', lineHeight: 1.55 }}>
              <strong>{activeDossier.primaryPos}:</strong> {activeDossier.senses[0]?.gloss}
            </div>

            {activeDossier.senses[0]?.examples?.[0] && (
              <blockquote
                className="serif"
                style={{
                  margin: 0,
                  paddingLeft: '0.8rem',
                  borderLeft: '2px solid var(--border-strong)',
                  fontStyle: 'italic',
                  color: 'var(--ink-secondary)',
                }}
              >
                “{activeDossier.senses[0].examples[0]}”
              </blockquote>
            )}

            {activeDossier.lineage.length > 0 && (
              <div className="card-subtle" style={{ padding: '0.75rem 0.9rem', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                <strong style={{ color: 'var(--accent-terra)' }}>Lineage:</strong>{' '}
                {activeDossier.lineage.map((st, i) => (
                  <span key={`${st.lang}-${i}`}>
                    {i > 0 && ' → '}
                    {st.langName} <em className="serif" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{st.form}</em>
                    {st.meaning ? ` (“${st.meaning}”)` : ''}
                  </span>
                ))}
              </div>
            )}

            {currentRecord?.note && (
              <div style={{ fontSize: '0.82rem', color: 'var(--accent-teal)' }}>
                <strong>Your note:</strong> {currentRecord.note}
              </div>
            )}

            {siblings.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>Related in constellation:</span>
                {siblings.map((s) => (
                  <button
                    key={s}
                    className="chip chip-clickable"
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => onSelectWord(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ACTION BAR */}
        {!revealed ? (
          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.85rem' }}
            onClick={() => setRevealed(true)}
          >
            <Eye size={17} />
            Reveal Answer <span style={{ opacity: 0.72, fontSize: '0.78rem', fontWeight: 500 }}>(Space)</span>
          </button>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '0.55rem',
            }}
          >
            {(
              [
                { grade: Rating.Again, label: 'Again', key: '1', color: 'var(--accent-crimson)', bg: 'var(--accent-crimson-soft)' },
                { grade: Rating.Hard, label: 'Hard', key: '2', color: 'var(--accent-amber)', bg: 'var(--accent-amber-soft)' },
                { grade: Rating.Good, label: 'Good', key: '3', color: 'var(--accent-sage)', bg: 'var(--accent-sage-soft)' },
                { grade: Rating.Easy, label: 'Easy', key: '4', color: 'var(--accent-teal)', bg: 'var(--accent-teal-soft)' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.label}
                onClick={() => handleGrade(btn.grade)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.12rem',
                  padding: '0.7rem 0.4rem',
                  borderRadius: 'var(--radius-md)',
                  background: btn.bg,
                  border: `1.5px solid transparent`,
                  color: btn.color,
                  transition: 'transform 140ms var(--ease-spring)',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{btn.label}</span>
                <span style={{ fontSize: '0.74rem', opacity: 0.9 }}>
                  {previews ? previews[btn.grade].label : ''} · [{btn.key}]
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
