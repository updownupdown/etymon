import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  CheckCircle2,
  Frown,
  GitBranch,
  Layers,
  Meh,
  Smile,
  Volume2,
  X,
} from 'lucide-react';
import type { CuratedTrack, WordDossier } from '../types/lexicon';
import type { PracticeMode, UserWordRecord } from '../types/user';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { isRecordDue, Rating, type Grade } from '../lib/userDb';
import { playWordPronunciation } from '../lib/ipaData';
import { pickBestQuote } from '../lib/literaryQuotes';
import { ColoredWord, HighlightedQuote, WordAnatomy } from './WordAnatomy';
import { OriginLineage, RootToken } from './LinguisticPrimitives';

interface PracticeViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  practiceMode: PracticeMode;
  ipaAccent: 'us' | 'uk';
  collectionTrack?: CuratedTrack | null;
  onClearCollection?: () => void;
  onModeChange: (mode: PracticeMode) => void;
  onRateCard: (wordId: string, grade: Grade) => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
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
  if (elapsedMs < 4500) return Rating.Good;
  if (elapsedMs < 12000) return Rating.Hard;
  return Rating.Again;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const FACE_OPTIONS: {
  grade: Grade;
  ariaLabel: string;
  icon: React.ComponentType<{ size?: number }>;
  color: string;
  bg: string;
}[] = [
  {
    grade: Rating.Again,
    ariaLabel: 'Struggled — review again soon',
    icon: Frown,
    color: 'var(--accent-crimson)',
    bg: 'var(--accent-crimson-soft)',
  },
  {
    grade: Rating.Hard,
    ariaLabel: 'Uncertain — review sooner',
    icon: Meh,
    color: 'var(--accent-amber)',
    bg: 'var(--accent-amber-soft)',
  },
  {
    grade: Rating.Good,
    ariaLabel: 'Confident — standard interval',
    icon: Smile,
    color: 'var(--accent-sage)',
    bg: 'var(--accent-sage-soft)',
  },
];

const BATCH_SIZE = 15;

export const PracticeView: React.FC<PracticeViewProps> = ({
  core,
  userWords,
  practiceMode,
  ipaAccent,
  collectionTrack = null,
  onClearCollection,
  onModeChange,
  onRateCard,
  onSelectWord,
  onSelectRoot,
}) => {
  const [sessionQueue, setSessionQueue] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(Rating.Good);
  const [activeDossier, setActiveDossier] = useState<WordDossier | null>(null);
  const [loadingCard, setLoadingCard] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  const cardShownAtRef = useRef<number>(Date.now());
  const seenInSessionRef = useRef<Set<string>>(new Set());
  const userWordsRef = useRef(userWords);
  userWordsRef.current = userWords;

  // Master discovery pool combining dailyPool + all curated collections
  const curatedPool = useMemo(() => {
    const set = new Set<string>();
    for (const id of core.collections.dailyPool) {
      if (core.indexMap.has(id)) set.add(id);
    }
    for (const t of core.collections.tracks) {
      for (const id of t.wordIds) {
        if (core.indexMap.has(id)) set.add(id);
      }
    }
    return Array.from(set);
  }, [core]);

  const buildNextBatch = useCallback(
    (track: CuratedTrack | null): string[] => {
      const wordsMap = userWordsRef.current;
      const seen = seenInSessionRef.current;
      const now = Date.now();

      if (track) {
        const valid = track.wordIds.filter((id) => core.indexMap.has(id));
        const unseen = valid.filter((id) => !seen.has(id));
        const source = unseen.length > 0 ? unseen : valid;
        if (unseen.length === 0) {
          for (const id of valid) seen.delete(id);
        }
        const due = source.filter((id) => wordsMap[id] && isRecordDue(wordsMap[id], now));
        const nonMastered = source.filter(
          (id) => !due.includes(id) && wordsMap[id]?.status !== 'mastered'
        );
        const mastered = source.filter((id) => wordsMap[id]?.status === 'mastered');
        return [...shuffleArray(due), ...shuffleArray(nonMastered), ...shuffleArray(mastered)].slice(
          0,
          Math.min(BATCH_SIZE, valid.length)
        );
      }

      // Automated general Practice: blend due FSRS words + fresh varied curated words
      const dueIds = Object.values(wordsMap)
        .filter((r) => isRecordDue(r, now) && !seen.has(r.wordId) && core.indexMap.has(r.wordId))
        .sort((a, b) => {
          const da = a.fsrsCard?.due ? new Date(a.fsrsCard.due).getTime() : 0;
          const db = b.fsrsCard?.due ? new Date(b.fsrsCard.due).getTime() : 0;
          return da - db;
        })
        .map((r) => r.wordId)
        .slice(0, 8);

      const picked = new Set<string>(dueIds);
      const freshUnseen = curatedPool.filter(
        (id) => !picked.has(id) && !seen.has(id) && wordsMap[id]?.status !== 'mastered'
      );
      for (const id of shuffleArray(freshUnseen)) {
        if (picked.size >= BATCH_SIZE) break;
        picked.add(id);
      }

      // If the user has explored almost the whole curated pool this session, reset session memory
      if (picked.size < BATCH_SIZE) {
        seen.clear();
        const fallback = shuffleArray(curatedPool.filter((id) => !picked.has(id)));
        for (const id of fallback) {
          if (picked.size >= BATCH_SIZE) break;
          picked.add(id);
        }
      }

      return Array.from(picked);
    },
    [core, curatedPool]
  );

  // Initialize queue whenever collection scope changes
  useEffect(() => {
    const batch = buildNextBatch(collectionTrack);
    setSessionQueue(batch);
    setCursor(0);
    setSessionReviewed(0);
    setRevealed(false);
    setLoadError(null);
  }, [collectionTrack, buildNextBatch]);

  const currentWordId = sessionQueue[cursor] || null;

  useEffect(() => {
    if (!currentWordId) {
      setActiveDossier(null);
      setLoadingCard(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoadingCard(true);
    setLoadError(null);
    loadWordDossier(core, currentWordId)
      .then((d) => {
        if (cancelled) return;
        if (!d) {
          setActiveDossier(null);
          setLoadError(`Could not find entry for “${currentWordId}”.`);
        } else {
          setActiveDossier(d);
          cardShownAtRef.current = Date.now();
        }
        setLoadingCard(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setActiveDossier(null);
          setLoadError(err instanceof Error ? err.message : 'Failed to load card.');
          setLoadingCard(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [core, currentWordId, retryNonce]);

  // Silently prefetch the next 2 cards in the session so Next is instantaneous
  useEffect(() => {
    const next1 = sessionQueue[cursor + 1];
    const next2 = sessionQueue[cursor + 2];
    if (next1) loadWordDossier(core, next1).catch(() => {});
    if (next2) loadWordDossier(core, next2).catch(() => {});
  }, [core, sessionQueue, cursor]);

  const promptKind: PromptKind = activeDossier
    ? choosePromptKind(practiceMode, activeDossier, cursor)
    : 'meaning';

  const handleReveal = useCallback(() => {
    const elapsed = Date.now() - cardShownAtRef.current;
    setSelectedGrade(guessDifficultyFromElapsedMs(elapsed));
    setRevealed(true);
  }, []);

  const handleCommitAndNext = useCallback(
    (gradeOverride?: Grade) => {
      if (!currentWordId) return;
      const finalGrade = gradeOverride ?? selectedGrade;
      onRateCard(currentWordId, finalGrade);
      seenInSessionRef.current.add(currentWordId);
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
    },
    [currentWordId, selectedGrade, onRateCard, cursor]
  );

  const handleStartAnotherBatch = () => {
    const nextBatch = buildNextBatch(collectionTrack);
    setSessionQueue(nextBatch);
    setCursor(0);
    setSessionReviewed(0);
    setRevealed(false);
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
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDossier, revealed, handleReveal, handleCommitAndNext]);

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

  // Explicit error recovery instead of infinite loading screen
  if (currentWordId && loadError) {
    return (
      <div className="view-enter" style={{ maxWidth: '600px', margin: '0.5rem auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '2.2rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.9rem' }}>
          <div style={{ color: 'var(--ink-secondary)', fontSize: '0.96rem' }}>
            {loadError}
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button className="btn btn-primary btn-sm" onClick={() => setRetryNonce((n) => n + 1)}>
              Retry
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setCursor((c) => c + 1)}>
              Skip word
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Loading shard
  if (currentWordId && (loadingCard || !activeDossier || activeDossier.id !== currentWordId)) {
    return (
      <div className="view-enter" style={{ maxWidth: '640px', margin: '0.5rem auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '3rem 1.8rem', color: 'var(--ink-muted)', fontSize: '1rem' }}>
          Loading next card…
        </div>
      </div>
    );
  }

  // Round Finished
  if (!currentWordId || !activeDossier) {
    return (
      <div className="view-enter" style={{ maxWidth: '600px', margin: '0.5rem auto', textAlign: 'center' }}>
        <div
          className="card celebrate"
          style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}
        >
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
            Round complete
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: '420px', fontSize: '0.98rem' }}>
            {collectionTrack
              ? `Reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'} from “${collectionTrack.title}”.`
              : `Reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'}. Ready for a fresh mix?`}
          </p>
          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.3rem' }}>
            <button className="btn btn-primary" onClick={handleStartAnotherBatch}>
              <Layers size={16} /> Keep practicing
            </button>
            {collectionTrack && onClearCollection && (
              <button className="btn btn-secondary" onClick={onClearCollection}>
                Return to Smart Mix
              </button>
            )}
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
    <div
      className="view-enter"
      style={{ maxWidth: '680px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
    >
      {/* Clean Header Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <select
            className="ui-select"
            value={practiceMode}
            onChange={(e) => onModeChange(e.target.value as PracticeMode)}
            aria-label="Practice mode"
          >
            <option value="mixed">Smart Mix</option>
            <option value="meaning">Word Meaning</option>
            <option value="root">Root Detective</option>
            <option value="ipa">IPA Pronunciation</option>
          </select>

          {collectionTrack && onClearCollection && (
            <button
              className="chip chip-active"
              onClick={onClearCollection}
              title="Exit collection practice"
              style={{ gap: '0.4rem' }}
            >
              <span>{collectionTrack.title}</span>
              <X size={14} />
            </button>
          )}
        </div>

        <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
          {cursor + 1} / {sessionQueue.length}
        </span>
      </div>

      <div className="progress-track" style={{ height: '5px' }}>
        <div className="progress-fill-terra" style={{ width: `${pct}%` }} />
      </div>

      {/* CLEARLY BOUNDED WORD CARD */}
      <div className="card" style={{ padding: '1.4rem 1.6rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Prompt Type Label + Icon */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: 'var(--accent)', fontSize: '0.9rem', fontWeight: 600 }}>
          <PromptIcon size={16} />
          <span>{promptHeaderText}</span>
        </div>

        {/* PROMPT CONTENT */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.65rem', padding: '0.35rem 0' }}>
          {promptKind === 'meaning' && (
            <>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <ColoredWord dossier={activeDossier} style={{ fontSize: 'clamp(2.4rem, 5.5vw, 3.25rem)' }} />
                {revealed && (
                  <button
                    className="bare-icon-btn"
                    onClick={() => onSelectWord(activeDossier.id)}
                    title={`Open full entry for ${activeDossier.word}`}
                    aria-label={`Open full entry for ${activeDossier.word}`}
                    style={{ alignSelf: 'flex-start', marginTop: '0.25rem' }}
                  >
                    <ArrowUpRight size={20} />
                  </button>
                )}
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
              <div style={{ fontSize: '1.35rem', fontWeight: 500, maxWidth: '540px', lineHeight: 1.4, color: 'var(--ink-primary)' }}>
                {activeDossier.senses[0]?.gloss}
              </div>

              {activeDossier.lineage[0] && (
                <div
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-soft)',
                    marginTop: '0.2rem',
                  }}
                >
                  <RootToken
                    form={activeDossier.lineage[0].form}
                    meaning={activeDossier.lineage[0].meaning}
                    langName={activeDossier.lineage[0].langName}
                    size="lg"
                  />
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
              paddingTop: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1rem',
            }}
          >
            {promptKind !== 'meaning' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                  <ColoredWord dossier={activeDossier} style={{ fontSize: '2.2rem' }} />
                  <button
                    className="bare-icon-btn"
                    onClick={() => onSelectWord(activeDossier.id)}
                    title={`Open full entry for ${activeDossier.word}`}
                    aria-label={`Open full entry for ${activeDossier.word}`}
                  >
                    <ArrowUpRight size={19} />
                  </button>
                </div>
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

            {/* Unified Vertical Origin Lineage */}
            {activeDossier.lineage.length > 0 && (
              <OriginLineage
                lineage={activeDossier.lineage}
                roots={core.roots}
                onSelectRoot={onSelectRoot}
                maxSteps={3}
                showModernEnd={false}
              />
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
            padding: '0.25rem 0.15rem',
          }}
        >
          {/* Left: 3 Icon-Only Facial Expression Difficulty Buttons (no text, no "Difficulty" label) */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }} role="radiogroup" aria-label="Recall ease">
            {FACE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedGrade === opt.grade;
              return (
                <button
                  key={opt.ariaLabel}
                  role="radio"
                  aria-checked={active}
                  aria-label={opt.ariaLabel}
                  title={opt.ariaLabel}
                  onClick={() => setSelectedGrade(opt.grade)}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: active ? opt.bg : 'var(--bg-surface)',
                    color: active ? opt.color : 'var(--ink-muted)',
                    border: `1.5px solid ${active ? opt.color : 'var(--border-strong)'}`,
                    transform: active ? 'scale(1.06)' : 'scale(1)',
                    transition: 'all 150ms var(--ease-spring)',
                  }}
                >
                  <Icon size={20} />
                </button>
              );
            })}
          </div>

          {/* Right: Clear Primary Next Button */}
          <button
            className="btn btn-primary"
            onClick={() => handleCommitAndNext()}
            style={{ padding: '0.78rem 1.85rem', fontSize: '1rem' }}
          >
            Next <ArrowRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
};
