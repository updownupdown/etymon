import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Eye,
  GraduationCap,
  HelpCircle,
  Layers,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CuratedTrack, WordDossier } from '../types/lexicon';
import type { PracticeMode, UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { getSchedulingPreviews, isRecordDue, Rating, type Grade } from '../lib/userDb';
import { playWordPronunciation } from '../lib/ipaData';
import { WordAnatomy } from './WordAnatomy';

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

  const pool: PromptKind[] = ['meaning'];
  if (hasRoot) pool.push('root');
  if (hasIpa) pool.push('ipa');
  return pool[idx % pool.length];
}

function humanizeInterval(short: string): string {
  const m = short.match(/^(\d+)(m|h|d|w|mo)$/);
  if (!m) return short;
  const n = Number(m[1]);
  const unit = m[2];
  if (unit === 'm') return n === 1 ? '1 min' : `${n} mins`;
  if (unit === 'h') return n === 1 ? '1 hour' : `${n} hours`;
  if (unit === 'd') return n === 1 ? '1 day' : `${n} days`;
  if (unit === 'w') return n === 1 ? '1 week' : `${n} weeks`;
  return n === 1 ? '1 month' : `${n} months`;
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
  const [showHelp, setShowHelp] = useState(false);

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

  const [loadingCard, setLoadingCard] = useState(false);

  useEffect(() => {
    const queueExhausted = sessionQueue.length === 0 || cursor >= sessionQueue.length;
    if (queueExhausted && sessionReviewed === 0) {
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
  }, [dueRecords, deckRecords, practiceAhead, sessionQueue.length, cursor, sessionReviewed]);

  const currentWordId = sessionQueue[cursor] || null;
  const currentRecord = currentWordId ? userWords[currentWordId] : null;

  useEffect(() => {
    if (!currentWordId) {
      setActiveDossier(null);
      setLoadingCard(false);
      return;
    }
    let cancelled = false;
    setLoadingCard(true);
    loadWordDossier(core, currentWordId)
      .then((d) => {
        if (!cancelled) {
          setActiveDossier(d);
          setLoadingCard(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveDossier(null);
          setLoadingCard(false);
        }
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
      setSessionQueue((q) => {
        const next = [...q];
        const insertAt = Math.min(next.length, cursor + 3);
        next.splice(insertAt, 0, currentWordId);
        return next;
      });
    }
    setCursor((c) => c + 1);
  };

  // Keyboard shortcuts remain active silently (documented in Settings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!activeDossier || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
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
      <div className="view-enter" style={{ maxWidth: '780px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="card" style={{ padding: '2.2rem 1.8rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '16px',
              background: 'var(--accent-terra-soft)',
              color: 'var(--accent-terra)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GraduationCap size={28} />
          </div>
          <h1 className="display-word" style={{ margin: 0, fontSize: '2.1rem' }}>
            Start Your Practice Deck
          </h1>
          <p style={{ margin: 0, maxWidth: '540px', color: 'var(--ink-secondary)', fontSize: '1rem' }}>
            Add words as you explore, or pick a curated pack below. Etyma uses spaced repetition to bring words back right before you’d forget them.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: '1rem',
          }}
        >
          {core.collections.tracks.slice(0, 6).map((t) => (
            <div key={t.id} className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.9rem' }}>
              <div>
                <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>{t.tag}</span>
                <h3 className="serif" style={{ margin: '0.35rem 0 0.3rem', fontSize: '1.25rem' }}>{t.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{t.subtitle}</p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddTrackToDeck(t);
                  setSessionQueue([]);
                }}
              >
                <Sparkles size={15} /> Add 5 Words to Start
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Loading current card's shard
  if (currentWordId && (loadingCard || !activeDossier)) {
    return (
      <div className="view-enter" style={{ maxWidth: '640px', margin: '1rem auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '3rem 1.8rem', color: 'var(--ink-muted)', fontSize: '1rem' }}>
          Loading next review card…
        </div>
      </div>
    );
  }

  // Session Finished or No Due Cards
  if (!currentWordId || !activeDossier) {
    return (
      <div className="view-enter" style={{ maxWidth: '620px', margin: '1rem auto', textAlign: 'center' }}>
        <div className="card celebrate" style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              background: 'var(--accent-sage-soft)',
              color: 'var(--accent-sage)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2 size={30} />
          </div>
          <h1 className="display-word" style={{ margin: 0, fontSize: '2.1rem' }}>
            {sessionReviewed > 0 ? 'Session Complete' : 'All Caught Up'}
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: '440px', fontSize: '1rem' }}>
            {sessionReviewed > 0
              ? `You reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'}. Your next review schedule has been saved locally.`
              : `No words are due right now across your ${deckRecords.length}-word study deck.`}
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.4rem' }}>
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
              <Layers size={16} /> Practice Ahead (12 words)
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => onSelectWord(deckRecords[0].wordId)}
            >
              <Compass size={16} /> Explore Words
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

  const revealCtaLabel =
    promptKind === 'meaning'
      ? 'Show Meaning'
      : promptKind === 'root'
        ? 'Show Word'
        : 'Show Word & Meaning';

  return (
    <div className="view-enter" style={{ maxWidth: '720px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Clean, Minimal Top Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <label style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
            Mode:
          </label>
          <select
            value={practiceMode}
            onChange={(e) => onModeChange(e.target.value as PracticeMode)}
            aria-label="Practice mode"
            style={{
              padding: '0.45rem 0.9rem',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.9rem',
              fontWeight: 500,
              color: 'var(--ink-primary)',
            }}
          >
            <option value="mixed">Smart Mix</option>
            <option value="meaning">Word Meaning</option>
            <option value="root">Root Detective</option>
            <option value="ipa">IPA Pronunciation</option>
          </select>

          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setShowHelp((v) => !v)}
            aria-expanded={showHelp}
            title="How spaced repetition works"
          >
            <HelpCircle size={15} />
            How it works
          </button>
        </div>

        <span style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', fontWeight: 600 }}>
          Word {cursor + 1} of {sessionQueue.length}
        </span>
      </div>

      {showHelp && (
        <div className="view-enter card-subtle" style={{ padding: '1rem 1.2rem', fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--ink-primary)' }}>How Practice Works:</strong> Think of the answer silently, then reveal to check yourself. Picking how easy it felt tells Etyma when to show the word next—missed words return in minutes so they stick, while familiar words wait days or weeks until they become <strong>Mastered</strong>.
        </div>
      )}

      <div className="progress-track" style={{ height: '7px' }}>
        <div className="progress-fill-terra" style={{ width: `${pct}%` }} />
      </div>

      {/* Main Review Card */}
      <div className="card" style={{ padding: '1.75rem 1.7rem', display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
        {/* PROMPT SECTION */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          {promptKind === 'meaning' && (
            <>
              <div style={{ fontSize: '0.95rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
                What does this word mean?
              </div>
              <div className="display-word" style={{ fontSize: 'clamp(2.35rem, 5vw, 3.1rem)' }}>
                {activeDossier.word}
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '0.92rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                  {activeDossier.primaryPos}
                </span>
                {activeIpa && (
                  <>
                    <span style={{ color: 'var(--border-strong)' }}>·</span>
                    <span className="mono-ipa" style={{ fontSize: '1.08rem', color: 'var(--accent-teal)' }}>
                      {activeIpa}
                    </span>
                    <button
                      className="btn btn-teal btn-sm"
                      onClick={handleSpeak}
                      aria-label={`Listen to ${activeDossier.word}`}
                    >
                      <Volume2 size={15} /> Listen
                    </button>
                  </>
                )}
              </div>
              {!revealed && (
                <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
                  Think of the definition in your head, then reveal to check.
                </div>
              )}
            </>
          )}

          {promptKind === 'root' && (
            <>
              <div style={{ fontSize: '0.95rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
                Which English {activeDossier.primaryPos} comes from this root and meaning?
              </div>
              <div
                className="chip"
                style={{
                  background: 'var(--accent-terra-soft)',
                  color: 'var(--accent-terra)',
                  borderColor: 'rgba(184, 86, 51, 0.28)',
                  padding: '0.45rem 1.05rem',
                  fontSize: '0.98rem',
                }}
              >
                <span className="serif" style={{ fontWeight: 700, fontSize: '1.12rem' }}>{activeDossier.lineage[0]?.form}</span>
                <span>
                  ({activeDossier.lineage[0]?.langName}
                  {activeDossier.lineage[0]?.meaning ? ` — “${activeDossier.lineage[0].meaning}”` : ''})
                </span>
              </div>
              <p className="serif" style={{ margin: '0.2rem 0 0', fontSize: '1.45rem', maxWidth: '560px', lineHeight: 1.4 }}>
                “{activeDossier.senses[0]?.gloss}”
              </p>
              {siblings.length > 0 && !revealed && (
                <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                  Related words from this root: {siblings.slice(0, 3).join(', ')}
                </div>
              )}
            </>
          )}

          {promptKind === 'ipa' && (
            <>
              <div style={{ fontSize: '0.95rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
                Which word matches this IPA pronunciation?
              </div>
              <div className="mono-ipa" style={{ fontSize: 'clamp(1.75rem, 4vw, 2.35rem)', color: 'var(--accent-teal)', fontWeight: 600 }}>
                {activeIpa}
              </div>
              <button className="btn btn-teal btn-sm" onClick={handleSpeak}>
                <Volume2 size={15} /> Hear Pronunciation
              </button>
              <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', maxWidth: '500px' }}>
                Hint ({activeDossier.primaryPos}): {activeDossier.senses[0]?.gloss.slice(0, 92)}
                {(activeDossier.senses[0]?.gloss.length || 0) > 92 ? '…' : ''}
              </div>
            </>
          )}
        </div>

        {/* REVEALED ANSWER (never duplicates the word/IPA when already shown in Meaning mode!) */}
        {revealed && (
          <div
            className="view-enter"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            {/* Only show the headword here if it was hidden during the prompt (Root / IPA modes) */}
            {promptKind !== 'meaning' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.7rem', flexWrap: 'wrap' }}>
                  <span className="display-word" style={{ fontSize: '2rem', color: 'var(--accent-terra)' }}>
                    {activeDossier.word}
                  </span>
                  {activeIpa && (
                    <span className="mono-ipa" style={{ fontSize: '0.98rem', color: 'var(--accent-teal)' }}>
                      {activeIpa}
                    </span>
                  )}
                </div>
                <button className="btn btn-teal btn-sm" onClick={handleSpeak}>
                  <Volume2 size={15} /> Listen
                </button>
              </div>
            )}

            {/* Definition & Example */}
            <div style={{ fontSize: '1.05rem', lineHeight: 1.6, color: 'var(--ink-primary)' }}>
              {activeDossier.senses[0]?.gloss}
            </div>

            {activeDossier.senses[0]?.examples?.[0] && (
              <blockquote
                className="serif"
                style={{
                  margin: 0,
                  paddingLeft: '0.9rem',
                  borderLeft: '2.5px solid var(--border-strong)',
                  fontStyle: 'italic',
                  fontSize: '1.02rem',
                  color: 'var(--ink-secondary)',
                }}
              >
                “{activeDossier.senses[0].examples[0]}”
              </blockquote>
            )}

            {/* Color-coded Word Anatomy */}
            <WordAnatomy dossier={activeDossier} compact />

            {/* Lineage Summary + Dossier Link */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              {activeDossier.lineage.length > 0 ? (
                <div style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--accent-terra)' }}>Origin:</strong>{' '}
                  {activeDossier.lineage
                    .filter((st, idx, arr) => arr.findIndex((x) => x.langName === st.langName) === idx)
                    .slice(0, 3)
                    .map((st, i) => (
                      <span key={`${st.lang}-${i}`}>
                        {i > 0 && ' → '}
                        {st.langName} <em className="serif" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{st.form}</em>
                        {st.meaning ? ` (“${st.meaning}”)` : ''}
                      </span>
                    ))}
                </div>
              ) : <span />}

              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onSelectWord(activeDossier.id)}
              >
                Full Word Dossier →
              </button>
            </div>

            {currentRecord?.note && (
              <div className="card-subtle" style={{ padding: '0.7rem 0.9rem', fontSize: '0.9rem', color: 'var(--accent-teal)' }}>
                <strong>Your note:</strong> {currentRecord.note}
              </div>
            )}
          </div>
        )}

        {/* ACTION AREA */}
        {!revealed ? (
          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.92rem', fontSize: '1rem' }}
            onClick={() => setRevealed(true)}
          >
            <Eye size={18} />
            {revealCtaLabel}
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', paddingTop: '0.35rem' }}>
            <div style={{ textAlign: 'center', fontSize: '0.92rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
              How well did you know this? Pick one to move to the next word:
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                gap: '0.6rem',
              }}
            >
              {(
                [
                  {
                    grade: Rating.Again,
                    label: "Didn't know",
                    prefix: 'Again in ',
                    color: 'var(--accent-crimson)',
                    bg: 'var(--accent-crimson-soft)',
                  },
                  {
                    grade: Rating.Hard,
                    label: 'Tricky',
                    prefix: 'Again in ',
                    color: 'var(--accent-amber)',
                    bg: 'var(--accent-amber-soft)',
                  },
                  {
                    grade: Rating.Good,
                    label: 'Got it',
                    prefix: 'Next in ',
                    color: 'var(--accent-sage)',
                    bg: 'var(--accent-sage-soft)',
                  },
                  {
                    grade: Rating.Easy,
                    label: 'Too easy',
                    prefix: 'Next in ',
                    color: 'var(--accent-teal)',
                    bg: 'var(--accent-teal-soft)',
                  },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.label}
                  onClick={() => handleGrade(btn.grade)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.18rem',
                    padding: '0.82rem 0.6rem',
                    borderRadius: 'var(--radius-md)',
                    background: btn.bg,
                    border: '1.5px solid transparent',
                    color: btn.color,
                    transition: 'transform 140ms var(--ease-spring)',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.98rem' }}>{btn.label}</span>
                  <span style={{ fontSize: '0.82rem', opacity: 0.92 }}>
                    {previews ? `${btn.prefix}${humanizeInterval(previews[btn.grade].label)}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
