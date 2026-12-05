import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  GitBranch,
  GraduationCap,
  Layers,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import type { CuratedTrack, WordDossier } from '../types/lexicon';
import type { PracticeMode, UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { isRecordDue, Rating, type Grade } from '../lib/userDb';
import { playWordPronunciation } from '../lib/ipaData';
import { pickBestQuote } from '../lib/literaryQuotes';
import { ColoredWord, HighlightedQuote, WordAnatomy } from './WordAnatomy';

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

function guessDifficultyFromElapsedMs(elapsedMs: number): Grade {
  if (elapsedMs < 3500) return Rating.Easy;
  if (elapsedMs < 9000) return Rating.Good;
  if (elapsedMs < 18000) return Rating.Hard;
  return Rating.Again;
}

const DIFFICULTY_OPTIONS: {
  grade: Grade;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  color: string;
  bg: string;
}[] = [
  { grade: Rating.Again, label: 'Again', icon: RotateCcw, color: 'var(--accent-crimson)', bg: 'var(--accent-crimson-soft)' },
  { grade: Rating.Hard, label: 'Hard', icon: AlertCircle, color: 'var(--accent-amber)', bg: 'var(--accent-amber-soft)' },
  { grade: Rating.Good, label: 'Good', icon: Check, color: 'var(--accent-sage)', bg: 'var(--accent-sage-soft)' },
  { grade: Rating.Easy, label: 'Easy', icon: Zap, color: 'var(--accent)', bg: 'var(--accent-soft)' },
];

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
  const [selectedGrade, setSelectedGrade] = useState<Grade>(Rating.Good);
  const [activeDossier, setActiveDossier] = useState<WordDossier | null>(null);
  const [loadingCard, setLoadingCard] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const cardShownAtRef = useRef<number>(Date.now());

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
          cardShownAtRef.current = Date.now();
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

  const promptKind: PromptKind = activeDossier
    ? choosePromptKind(practiceMode, activeDossier, cursor)
    : 'meaning';

  const handleReveal = () => {
    const elapsed = Date.now() - cardShownAtRef.current;
    setSelectedGrade(guessDifficultyFromElapsedMs(elapsed));
    setRevealed(true);
  };

  const handleCommitAndNext = (gradeOverride?: Grade) => {
    if (!currentWordId) return;
    const finalGrade = gradeOverride ?? selectedGrade;
    onRateCard(currentWordId, finalGrade);
    setSessionReviewed((n) => n + 1);
    setRevealed(false);

    if (finalGrade === Rating.Again) {
      setSessionQueue((q) => {
        const next = [...q];
        const insertAt = Math.min(next.length, cursor + 3);
        next.splice(insertAt, 0, currentWordId);
        return next;
      });
    }
    setCursor((c) => c + 1);
  };

  // Silent keyboard shortcuts (documented only in Settings)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !activeDossier ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.code === 'Space' || e.key === 'Enter') && !revealed) {
        e.preventDefault();
        handleReveal();
      } else if (revealed) {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          handleCommitAndNext();
        } else if (e.key === '1') setSelectedGrade(Rating.Again);
        else if (e.key === '2') setSelectedGrade(Rating.Hard);
        else if (e.key === '3') setSelectedGrade(Rating.Good);
        else if (e.key === '4') setSelectedGrade(Rating.Easy);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDossier, revealed, cursor, currentWordId, selectedGrade]);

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
              width: 54,
              height: 54,
              borderRadius: '16px',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GraduationCap size={27} />
          </div>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.85rem' }}>
            Start your practice deck
          </h1>
          <p style={{ margin: 0, maxWidth: '500px', color: 'var(--ink-secondary)', fontSize: '0.98rem' }}>
            Pick a collection below or add words while exploring.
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
                <span className="eyebrow" style={{ color: 'var(--accent)' }}>{t.tag}</span>
                <h3 className="ui-heading" style={{ margin: '0.35rem 0 0.3rem', fontSize: '1.16rem' }}>{t.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{t.subtitle}</p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddTrackToDeck(t);
                  setSessionQueue([]);
                }}
              >
                <Sparkles size={15} /> Add 5 words
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Loading shard
  if (currentWordId && (loadingCard || !activeDossier)) {
    return (
      <div className="view-enter" style={{ maxWidth: '640px', margin: '1rem auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '3rem 1.8rem', color: 'var(--ink-muted)', fontSize: '1rem' }}>
          Loading next card…
        </div>
      </div>
    );
  }

  // Session Finished / No Due Cards
  if (!currentWordId || !activeDossier) {
    return (
      <div className="view-enter" style={{ maxWidth: '600px', margin: '1rem auto', textAlign: 'center' }}>
        <div className="card celebrate" style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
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
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.85rem' }}>
            {sessionReviewed > 0 ? 'Session complete' : 'All caught up'}
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: '420px', fontSize: '0.98rem' }}>
            {sessionReviewed > 0
              ? `Reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'}.`
              : `No words are due right now across your ${deckRecords.length}-word deck.`}
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.3rem' }}>
            <button
              className="btn btn-primary"
              onClick={() => {
                setPracticeAhead(true);
                const sorted = [...deckRecords].sort((a, b) => (a.lastReviewedAt || 0) - (b.lastReviewedAt || 0));
                setSessionQueue(sorted.slice(0, 12).map((r) => r.wordId));
                setCursor(0);
                setSessionReviewed(0);
                setRevealed(false);
              }}
            >
              <Layers size={16} /> Practice ahead
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => onSelectWord(deckRecords[0].wordId)}
            >
              <Compass size={16} /> Explore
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
  const quote = pickBestQuote(activeDossier.word, activeDossier.senses[0]?.examples?.[0]);
  const distinctLineage = activeDossier.lineage
    .filter((st, idx, arr) => arr.findIndex((x) => x.langName === st.langName) === idx)
    .slice(0, 3);

  const PromptIcon =
    promptKind === 'meaning' ? BookOpen : promptKind === 'root' ? GitBranch : AudioLines;

  const promptHeaderText =
    promptKind === 'meaning'
      ? 'Define this word'
      : promptKind === 'root'
        ? `Find the ${activeDossier.primaryPos}`
        : 'Identify the word';

  const revealBtnLabel = promptKind === 'meaning' ? 'Show meaning' : 'Show word';

  return (
    <div className="view-enter" style={{ maxWidth: '680px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Clean Header Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <select
          value={practiceMode}
          onChange={(e) => onModeChange(e.target.value as PracticeMode)}
          aria-label="Practice mode"
          style={{
            padding: '0.42rem 0.9rem',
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

        <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
          {cursor + 1} / {sessionQueue.length}
        </span>
      </div>

      <div className="progress-track" style={{ height: '5px' }}>
        <div className="progress-fill-terra" style={{ width: `${pct}%` }} />
      </div>

      {/* CLEARLY BOUNDED WORD CARD (Question + Answer only; Actions sit cleanly OUTSIDE below!) */}
      <div className="card" style={{ padding: '1.4rem 1.6rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Prompt Type Label + Icon */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: 'var(--accent)', fontSize: '0.9rem', fontWeight: 600 }}>
            <PromptIcon size={16} />
            <span>{promptHeaderText}</span>
          </div>

          {revealed && (
            <button
              className="bare-icon-btn"
              onClick={() => onSelectWord(activeDossier.id)}
              title="Open full word entry"
              aria-label={`Open full entry for ${activeDossier.word}`}
            >
              <ArrowUpRight size={19} />
            </button>
          )}
        </div>

        {/* PROMPT CONTENT */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.65rem', padding: '0.35rem 0' }}>
          {promptKind === 'meaning' && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <ColoredWord dossier={activeDossier} style={{ fontSize: 'clamp(2.4rem, 5.5vw, 3.25rem)' }} />
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <span style={{ fontSize: '0.94rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                  {activeDossier.primaryPos}
                </span>
                {activeIpa && (
                  <>
                    <span style={{ color: 'var(--border-strong)' }}>·</span>
                    <span className="mono-ipa" style={{ fontSize: '1.22rem', color: 'var(--accent)' }}>
                      {activeIpa}
                    </span>
                    <button
                      className="bare-icon-btn"
                      onClick={handleSpeak}
                      aria-label={`Pronounce ${activeDossier.word}`}
                      style={{ color: speaking ? 'var(--accent)' : 'var(--ink-secondary)' }}
                    >
                      <Volume2 size={19} />
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {promptKind === 'root' && (
            <>
              {/* Meaning first — clear and natural reading order */}
              <div style={{ fontSize: '1.35rem', fontWeight: 500, maxWidth: '540px', lineHeight: 1.4, color: 'var(--ink-primary)' }}>
                {activeDossier.senses[0]?.gloss}
              </div>

              {/* Root clue (large root form, smaller language label) */}
              {activeDossier.lineage[0] && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    gap: '0.5rem',
                    padding: '0.48rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-soft)',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    marginTop: '0.2rem',
                  }}
                >
                  <span className="word-specimen" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent)' }}>
                    {activeDossier.lineage[0].form}
                  </span>
                  {activeDossier.lineage[0].meaning && (
                    <span style={{ fontSize: '0.94rem', color: 'var(--ink-primary)' }}>
                      “{activeDossier.lineage[0].meaning}”
                    </span>
                  )}
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {activeDossier.lineage[0].langName}
                  </span>
                </div>
              )}

              {siblings.length > 0 && !revealed && (
                <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                  Related: {siblings.slice(0, 3).join(', ')}
                </div>
              )}
            </>
          )}

          {promptKind === 'ipa' && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <span className="mono-ipa" style={{ fontSize: 'clamp(1.85rem, 4.5vw, 2.45rem)', color: 'var(--accent)', fontWeight: 600 }}>
                  {activeIpa}
                </span>
                <button
                  className="bare-icon-btn"
                  onClick={handleSpeak}
                  aria-label="Hear pronunciation"
                  style={{ color: speaking ? 'var(--accent)' : 'var(--ink-secondary)' }}
                >
                  <Volume2 size={22} />
                </button>
              </div>
              <div style={{ fontSize: '0.96rem', color: 'var(--ink-secondary)', maxWidth: '480px' }}>
                <span style={{ fontStyle: 'italic', color: 'var(--ink-muted)', marginRight: '0.4rem' }}>
                  {activeDossier.primaryPos}
                </span>
                {activeDossier.senses[0]?.gloss.slice(0, 92)}
                {(activeDossier.senses[0]?.gloss.length || 0) > 92 ? '…' : ''}
              </div>
            </>
          )}
        </div>

        {/* REVEALED ANSWER SECTION */}
        {revealed && (
          <div
            className="view-enter"
            style={{
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '1.3rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1rem',
            }}
          >
            {promptKind !== 'meaning' && (
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.65rem', flexWrap: 'wrap' }}>
                <ColoredWord dossier={activeDossier} style={{ fontSize: '2.2rem' }} />
                {activeIpa && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span className="mono-ipa" style={{ fontSize: '1.08rem', color: 'var(--accent)' }}>
                      {activeIpa}
                    </span>
                    <button
                      className="bare-icon-btn"
                      onClick={handleSpeak}
                      aria-label={`Pronounce ${activeDossier.word}`}
                    >
                      <Volume2 size={18} />
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Definition */}
            {promptKind !== 'root' && (
              <div style={{ fontSize: '1.06rem', lineHeight: 1.58, color: 'var(--ink-primary)' }}>
                {activeDossier.senses[0]?.gloss}
              </div>
            )}

            {/* Highlighted Quote */}
            {quote && (
              <HighlightedQuote
                text={quote.text}
                author={quote.author}
                targetWord={activeDossier.word}
              />
            )}

            {/* Borderless Morpheme Breakdown */}
            <WordAnatomy dossier={activeDossier} compact />

            {/* Compact Lineage (larger root form, smaller language label) */}
            {distinctLineage.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0.45rem', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                {distinctLineage.map((st, i) => (
                  <React.Fragment key={`${st.lang}-${i}`}>
                    {i > 0 && <span style={{ color: 'var(--ink-muted)' }}>→</span>}
                    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.3rem' }}>
                      <span className="word-specimen" style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                        {st.form}
                      </span>
                      <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        {st.langName}
                      </span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}

            {currentRecord?.note && (
              <div className="card-subtle" style={{ padding: '0.7rem 0.9rem', fontSize: '0.9rem', color: 'var(--accent-teal)' }}>
                {currentRecord.note}
              </div>
            )}
          </div>
        )}
      </div>

      {/* SEPARATE ACTION BAR BELOW THE WORD CARD */}
      {!revealed ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.92rem', fontSize: '1rem' }}
            onClick={handleReveal}
          >
            {revealBtnLabel}
          </button>
        </div>
      ) : (
        <div
          className="view-enter"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
            padding: '0.25rem 0.15rem',
          }}
        >
          {/* Left: Optional Difficulty Icon Picker (preselected automatically by response time) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              Difficulty
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }} role="radiogroup" aria-label="Difficulty">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedGrade === opt.grade;
                return (
                  <button
                    key={opt.label}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedGrade(opt.grade)}
                    title={opt.label}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: active ? '0.46rem 0.82rem' : '0.46rem 0.56rem',
                      borderRadius: 'var(--radius-pill)',
                      background: active ? opt.bg : 'var(--bg-surface)',
                      color: active ? opt.color : 'var(--ink-muted)',
                      border: `1.5px solid ${active ? opt.color : 'var(--border-subtle)'}`,
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      transition: 'all 150ms var(--ease-spring)',
                    }}
                  >
                    <Icon size={16} />
                    {active && <span>{opt.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Clear Primary Next Button */}
          <button
            className="btn btn-primary"
            onClick={() => handleCommitAndNext()}
            style={{ padding: '0.78rem 1.8rem', fontSize: '1rem' }}
          >
            Next <ArrowRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
};
