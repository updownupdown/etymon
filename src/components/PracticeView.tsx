import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  GitBranch,
  Layers,
  Link2,
  Quote,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import type { CuratedTrack, WordDossier } from '../types/lexicon';
import type { PracticeMode, UserWordRecord } from '../types/user';
import {
  hasClozePrompt,
  loadDoublets,
  loadFormulas,
  loadQuotes,
  loadWordDossier,
  type LexiconCore,
  type WordFormulaTuple,
} from '../lib/lexiconStore';
import type { DoubletPair } from '../lib/doubletsData';
import { isRecordDue, Rating, type Grade } from '../lib/userDb';
import { playWordPronunciation } from '../lib/ipaData';
import { buildClozeTargetRegex, pickBestClozeQuote, pickBestQuote } from '../lib/literaryQuotes';
import { ColoredWord, HighlightedQuote, preloadMorphemesForDossier, WordAnatomy } from './WordAnatomy';
import { OriginLineage, RootToken, sanitizeHistoricalForm } from './LinguisticPrimitives';
import { getOriginVisualStyle } from './OriginBadge';
import { useHorizontalSwipe } from '../lib/useSwipe';
import { KnowledgeRingButton, type KnowledgeLevel } from './KnowledgeBadge';
import { LoadingSpinner } from './LoadingSpinner';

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

type PromptKind = 'meaning' | 'root' | 'cloze' | 'ipa' | 'doublet' | 'literal';

const PRACTICE_MODE_OPTIONS: { value: PracticeMode; label: string }[] = [
  { value: 'mixed', label: 'Smart Mix' },
  { value: 'meaning', label: 'Word Meaning' },
  { value: 'root', label: 'Root Detective' },
  { value: 'cloze', label: 'Sentence Context' },
  { value: 'doublet', label: 'Doublet Twins' },
  { value: 'literal', label: 'Literal Meaning' },
  { value: 'ipa', label: 'IPA Pronunciation' },
];

function buildMaskedWordHint(word: string): string {
  if (word.length <= 2) return word[0] + ' _';
  return `${word[0]} ${'_ '.repeat(Math.min(7, Math.max(2, word.length - 2)))}${word[word.length - 1]}`;
}

function buildClozeSegments(text: string, targetWord: string): string[] | null {
  const segments = text.split(buildClozeTargetRegex(targetWord));
  return segments.length >= 3 ? segments : null;
}

function choosePromptKind(
  mode: PracticeMode,
  dossier: WordDossier,
  idx: number,
  hasDoublet: boolean,
  hasLiteral: boolean
): PromptKind {
  const hasRoot = dossier.lineage.length > 0 && Boolean(dossier.lineage[0].form);
  const hasIpa = Boolean(dossier.ipa.us || dossier.ipa.uk);
  const clozeQuote = pickBestClozeQuote(dossier.word, dossier.senses);
  const hasCloze = Boolean(clozeQuote && buildClozeSegments(clozeQuote.text, dossier.word));

  if (mode === 'meaning') return 'meaning';
  if (mode === 'root') return hasRoot ? 'root' : 'meaning';
  if (mode === 'cloze') return hasCloze ? 'cloze' : 'meaning';
  if (mode === 'ipa') return hasIpa ? 'ipa' : 'meaning';
  if (mode === 'doublet') return hasDoublet ? 'doublet' : 'meaning';
  if (mode === 'literal') return hasLiteral ? 'literal' : 'meaning';

  const pool: PromptKind[] = ['meaning'];
  if (hasRoot) pool.push('root');
  if (hasCloze) pool.push('cloze');
  if (hasDoublet) pool.push('doublet');
  if (hasLiteral) pool.push('literal');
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

const BRAIN_RING_OPTIONS: {
  grade: Grade;
  level: KnowledgeLevel;
  ariaLabel: string;
}[] = [
  { grade: Rating.Again, level: 1, ariaLabel: 'Learning (1/3) — review again soon' },
  { grade: Rating.Hard, level: 2, ariaLabel: 'Familiar (2/3) — review sooner' },
  { grade: Rating.Good, level: 3, ariaLabel: 'Confident (3/3) — standard interval' },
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
  const [queueInitialized, setQueueInitialized] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState<Grade>(Rating.Good);
  const [activeDossier, setActiveDossier] = useState<WordDossier | null>(null);
  const [formulasMap, setFormulasMap] = useState<Record<string, WordFormulaTuple>>({});
  const [loadingCard, setLoadingCard] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionResults, setSessionResults] = useState<Array<{ wordId: string; grade: Grade }>>([]);
  const [speaking, setSpeaking] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [modeMenuCoords, setModeMenuCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  const modeBtnRef = useRef<HTMLButtonElement | null>(null);
  const modeMenuRef = useRef<HTMLDivElement | null>(null);
  const cardShownAtRef = useRef<number>(Date.now());
  const seenInSessionRef = useRef<Set<string>>(new Set());
  const userWordsRef = useRef(userWords);
  userWordsRef.current = userWords;
  const coreRef = useRef(core);
  coreRef.current = core;
  const collectionTrackRef = useRef(collectionTrack);
  collectionTrackRef.current = collectionTrack;

  const [quotesReady, setQuotesReady] = useState(false);
  const [formulasReady, setFormulasReady] = useState(false);
  const [doubletsList, setDoubletsList] = useState<DoubletPair[] | null>(null);
  const [doubletsReady, setDoubletsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadFormulas()
      .then((m) => {
        if (!cancelled) {
          setFormulasMap(m);
          setFormulasReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFormulasReady(true);
      });
    loadQuotes()
      .then(() => {
        if (!cancelled) setQuotesReady(true);
      })
      .catch(() => {
        if (!cancelled) setQuotesReady(true);
      });
    loadDoublets()
      .then((list) => {
        if (!cancelled) {
          setDoubletsList(list);
          setDoubletsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setDoubletsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const doubletByWord = useMemo(() => {
    const map = new Map<string, { partner: string; source: string; sourceLang: string; note: string }>();
    if (!doubletsList) return map;
    for (const pair of doubletsList) {
      const l = pair.left.toLowerCase();
      const r = pair.right.toLowerCase();
      if (!map.has(l)) {
        map.set(l, { partner: pair.right, source: pair.source, sourceLang: pair.sourceLang, note: pair.note });
      }
      if (!map.has(r)) {
        map.set(r, { partner: pair.left, source: pair.source, sourceLang: pair.sourceLang, note: pair.note });
      }
    }
    return map;
  }, [doubletsList]);

  useEffect(() => {
    if (!modeMenuOpen) return;
    const update = () => {
      const btn = modeBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(230, vw - 24);
      const left = Math.max(12, Math.min(rect.left, vw - width - 12));
      const top = rect.bottom + 6;
      setModeMenuCoords({ top, left, width });
    };
    update();
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (!t) return;
      if (modeBtnRef.current?.contains(t) || modeMenuRef.current?.contains(t)) return;
      setModeMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModeMenuOpen(false);
    };
    window.addEventListener('resize', update);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [modeMenuOpen]);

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

  const matchesMode = useCallback(
    (id: string): boolean => {
      const entry = core.indexMap.get(id);
      if (!entry) return false;
      if (practiceMode === 'root') return entry.rootIds.length > 0;
      if (practiceMode === 'ipa') return Boolean(entry.ipa);
      if (practiceMode === 'cloze') return hasClozePrompt(core, id);
      if (practiceMode === 'doublet') return doubletByWord.has(id.toLowerCase());
      if (practiceMode === 'literal') return Boolean(formulasMap[id]?.[0] || formulasMap[entry.word.toLowerCase()]?.[0]);
      return true;
    },
    [core, practiceMode, doubletByWord, formulasMap]
  );

  const buildNextBatch = useCallback(
    (track: CuratedTrack | null): string[] => {
      const wordsMap = userWordsRef.current;
      const seen = seenInSessionRef.current;
      const now = Date.now();

      if (track) {
        const allValid = track.wordIds.filter((id) => core.indexMap.has(id));
        const modeValid = allValid.filter(matchesMode);
        const valid = modeValid.length > 0 ? modeValid : allValid;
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

      const eligiblePool =
        practiceMode === 'doublet'
          ? Array.from(doubletByWord.keys()).filter((id) => core.indexMap.has(id))
          : curatedPool.filter(matchesMode);
      const pool = eligiblePool.length > 0 ? eligiblePool : curatedPool;

      const dueIds = shuffleArray(
        Object.values(wordsMap)
          .filter((r) => isRecordDue(r, now) && !seen.has(r.wordId) && matchesMode(r.wordId))
          .map((r) => r.wordId)
      ).slice(0, 8);

      const picked = new Set<string>(dueIds);
      const freshUnseen = pool.filter(
        (id) => !picked.has(id) && !seen.has(id) && wordsMap[id]?.status !== 'mastered'
      );
      for (const id of shuffleArray(freshUnseen)) {
        if (picked.size >= BATCH_SIZE) break;
        picked.add(id);
      }

      if (picked.size < BATCH_SIZE) {
        seen.clear();
        const fallback = shuffleArray(pool.filter((id) => !picked.has(id)));
        for (const id of fallback) {
          if (picked.size >= BATCH_SIZE) break;
          picked.add(id);
        }
      }

      return Array.from(picked);
    },
    [core, curatedPool, matchesMode, practiceMode, doubletByWord]
  );

  const buildNextBatchRef = useRef(buildNextBatch);
  buildNextBatchRef.current = buildNextBatch;

  const trackKey = collectionTrack?.id ?? '__smart_mix__';
  const modeDataReady =
    (practiceMode !== 'cloze' || quotesReady) &&
    (practiceMode !== 'doublet' || doubletsReady) &&
    (practiceMode !== 'literal' || formulasReady);

  // Initialize queue ONLY when track identity, practiceMode, or required mode dataset becomes ready
  useEffect(() => {
    if (!modeDataReady) {
      setQueueInitialized(false);
      return;
    }
    const batch = buildNextBatchRef.current(collectionTrackRef.current);
    setSessionQueue(batch);
    setCursor(0);
    setSessionReviewed(0);
    setSessionResults([]);
    setRevealed(false);
    setActiveDossier(null);
    setLoadError(null);
    setQueueInitialized(true);
    setRetryNonce((n) => n + 1);
  }, [trackKey, practiceMode, modeDataReady]);

  const currentWordId = sessionQueue[cursor] || null;

  useEffect(() => {
    if (!queueInitialized) {
      setLoadingCard(true);
      return;
    }
    if (!currentWordId) {
      setActiveDossier(null);
      setLoadingCard(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    const activeCore = coreRef.current;
    setLoadingCard(true);
    setLoadError(null);
    loadWordDossier(activeCore, currentWordId)
      .then(async (d) => {
        if (d) await preloadMorphemesForDossier(d, activeCore);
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
  }, [queueInitialized, currentWordId, retryNonce]);

  useEffect(() => {
    const next1 = sessionQueue[cursor + 1];
    const next2 = sessionQueue[cursor + 2];
    if (next1) loadWordDossier(core, next1).catch(() => {});
    if (next2) loadWordDossier(core, next2).catch(() => {});
  }, [core, sessionQueue, cursor]);

  const activeDoublet = activeDossier ? doubletByWord.get(activeDossier.id.toLowerCase()) || doubletByWord.get(activeDossier.word.toLowerCase()) || null : null;
  const activeLiteralTuple = activeDossier ? formulasMap[activeDossier.id] || formulasMap[activeDossier.word.toLowerCase()] || null : null;

  const promptKind: PromptKind = activeDossier
    ? choosePromptKind(practiceMode, activeDossier, cursor, Boolean(activeDoublet), Boolean(activeLiteralTuple?.[0]))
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
      setSessionResults((prev) => {
        const filtered = prev.filter((item) => item.wordId !== currentWordId);
        return [...filtered, { wordId: currentWordId, grade: finalGrade }];
      });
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
    setSessionResults([]);
    setRevealed(false);
  };

  const handleRequeueLearning = (learningIds: string[]) => {
    if (learningIds.length === 0) return;
    setSessionQueue(shuffleArray(learningIds));
    setCursor(0);
    setSessionReviewed(0);
    setSessionResults([]);
    setRevealed(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!activeDossier) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.code === 'Space' || e.key === 'Enter') && e.target instanceof HTMLButtonElement) {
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

  const cardSwipe = useHorizontalSwipe({
    enabled: Boolean(activeDossier && !loadError),
    onSwipeLeft: () => {
      if (!revealed) handleReveal();
      else handleCommitAndNext();
    },
  });

  const handleSpeak = async () => {
    if (!activeDossier || speaking) return;
    setSpeaking(true);
    const primaryUrl = ipaAccent === 'uk' ? activeDossier.audio?.uk : activeDossier.audio?.us;
    const fallbackUrl = ipaAccent === 'uk' ? activeDossier.audio?.us : activeDossier.audio?.uk;
    await playWordPronunciation(activeDossier.word, primaryUrl || fallbackUrl, ipaAccent);
    setSpeaking(false);
  };

  if (queueInitialized && !currentWordId) {
    const learningWords = sessionResults.filter((r) => r.grade === Rating.Again).map((r) => r.wordId);
    const familiarWords = sessionResults.filter((r) => r.grade === Rating.Hard).map((r) => r.wordId);
    const confidentWords = sessionResults.filter((r) => r.grade === Rating.Good).map((r) => r.wordId);
    const recapGroups = [
      { key: 'learning', label: 'Learning', color: 'var(--accent-amber)', bg: 'var(--accent-amber-soft)', ids: learningWords },
      { key: 'familiar', label: 'Familiar', color: 'var(--accent)', bg: 'var(--accent-soft)', ids: familiarWords },
      { key: 'confident', label: 'Confident', color: 'var(--accent-sage)', bg: 'var(--accent-sage-soft)', ids: confidentWords },
    ].filter((g) => g.ids.length > 0);

    return (
      <div className="view-enter" style={{ maxWidth: '640px', margin: '0.5rem auto', textAlign: 'center' }}>
        <div
          className="card celebrate"
          style={{ padding: '2.2rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.15rem' }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: 'var(--accent-sage-soft)',
              color: 'var(--accent-sage)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2 size={26} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.8rem' }}>
              Round complete
            </h1>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: '420px', fontSize: '0.96rem' }}>
              {collectionTrack
                ? `Reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'} from “${collectionTrack.title}”.`
                : `Reviewed ${sessionReviewed} ${sessionReviewed === 1 ? 'word' : 'words'}. Ready for a fresh mix?`}
            </p>
          </div>

          {recapGroups.length > 0 && (
            <div
              style={{
                width: '100%',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                textAlign: 'left',
              }}
            >
              {recapGroups.map((grp) => (
                <div key={grp.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: grp.color,
                        flexShrink: 0,
                      }}
                    />
                    <span className="eyebrow" style={{ color: grp.color }}>
                      {grp.label} ({grp.ids.length})
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {grp.ids.map((wid) => {
                      const entry = core.indexMap.get(wid);
                      return (
                        <button
                          key={wid}
                          type="button"
                          onClick={() => onSelectWord(wid)}
                          style={{
                            padding: '0.3rem 0.72rem',
                            borderRadius: 'var(--radius-pill)',
                            background: grp.bg,
                            color: 'var(--ink-primary)',
                            fontSize: '0.98rem',
                            fontWeight: 500,
                            border: '1px solid transparent',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                          }}
                          className="word-specimen"
                          title={`Explore ${entry?.word || wid}`}
                        >
                          {entry?.word || wid}
                          <ArrowUpRight size={12} style={{ color: 'var(--ink-muted)' }} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.2rem' }}>
            {learningWords.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleRequeueLearning(learningWords)}
              >
                <RotateCcw size={15} /> Re-queue {learningWords.length} Learning
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={handleStartAnotherBatch}>
              <Layers size={16} /> Keep practicing
            </button>
            {collectionTrack && onClearCollection && (
              <button type="button" className="btn btn-secondary" onClick={onClearCollection}>
                Return to Smart Mix
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const cardReady = queueInitialized && !loadError && !loadingCard && Boolean(activeDossier && activeDossier.id === currentWordId);
  const totalInBatch = Math.max(1, sessionQueue.length || BATCH_SIZE);
  const pct = Math.min(100, Math.round(((cursor + 1) / totalInBatch) * 100));
  const activeIpa =
    cardReady && activeDossier
      ? ipaAccent === 'uk'
        ? activeDossier.ipa.uk || activeDossier.ipa.us
        : activeDossier.ipa.us || activeDossier.ipa.uk
      : undefined;
  const primaryRoot = cardReady && activeDossier?.rootIds[0] ? core.rootMap.get(activeDossier.rootIds[0]) : null;
  const siblings =
    cardReady && activeDossier
      ? primaryRoot
        ? primaryRoot.wordIds.filter((w) => w !== activeDossier.id).slice(0, 4)
        : activeDossier.doublets || activeDossier.related?.slice(0, 4) || []
      : [];
  const quote =
    cardReady && activeDossier
      ? promptKind === 'cloze'
        ? pickBestClozeQuote(activeDossier.word, activeDossier.senses)
        : pickBestQuote(activeDossier.word, activeDossier.senses[0]?.examples?.[0], activeDossier.senses)
      : null;

  const RevealIcon =
    promptKind === 'meaning' || promptKind === 'cloze'
      ? BookOpen
      : promptKind === 'root'
        ? GitBranch
        : promptKind === 'doublet'
          ? Link2
          : promptKind === 'literal'
            ? Quote
            : AudioLines;

  // Combined prompt + reveal label (tells the user directly what they are guessing in one place!)
  const combinedRevealLabel =
    !cardReady || !activeDossier
      ? 'Reveal'
      : promptKind === 'meaning'
        ? 'Reveal meaning'
        : promptKind === 'root'
          ? `Reveal the ${activeDossier.primaryPos}`
          : promptKind === 'doublet'
            ? 'Reveal twin word'
            : 'Reveal word';

  const clozeSegments =
    promptKind === 'cloze' && activeDossier && quote
      ? buildClozeSegments(quote.text, activeDossier.word)
      : null;

  const activeModeMeta =
    PRACTICE_MODE_OPTIONS.find((m) => m.value === practiceMode) || PRACTICE_MODE_OPTIONS[0];
  const activeFormula: WordFormulaTuple | null =
    cardReady && activeDossier
      ? formulasMap[activeDossier.id] || formulasMap[activeDossier.word.toLowerCase()] || null
      : null;

  return (
    <div className="practice-stage">
      {/* Persistent Top Bar: Custom Mode Dropdown + Collection Pill + Borderless Progress Pill */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem', flexWrap: 'wrap', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            ref={modeBtnRef}
            type="button"
            onClick={() => setModeMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={modeMenuOpen}
            aria-label="Practice mode"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.44rem 0.78rem',
              borderRadius: 'var(--radius-md)',
              background: modeMenuOpen ? 'var(--bg-subtle)' : 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--ink-primary)',
              fontSize: '0.9rem',
              fontWeight: 500,
              boxShadow: 'var(--shadow-sm)',
              transition: 'background 140ms ease, border-color 140ms ease',
            }}
          >
            <span>{activeModeMeta.label}</span>
            <ChevronDown
              size={16}
              className={`chevron-rot ${modeMenuOpen ? 'open' : ''}`}
              style={{ color: modeMenuOpen ? 'var(--accent)' : 'var(--ink-muted)', flexShrink: 0 }}
            />
          </button>

          {modeMenuOpen && modeMenuCoords &&
            createPortal(
              <div
                ref={modeMenuRef}
                role="menu"
                aria-label="Practice mode"
                style={{
                  position: 'fixed',
                  top: `${modeMenuCoords.top}px`,
                  left: `${modeMenuCoords.left}px`,
                  width: `${modeMenuCoords.width}px`,
                  zIndex: 95,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '0.4rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.16rem',
                }}
              >
                {PRACTICE_MODE_OPTIONS.map((opt) => {
                  const active = opt.value === practiceMode;
                  return (
                    <button
                      key={opt.value}
                      role="menuitemradio"
                      aria-checked={active}
                      type="button"
                      onClick={() => {
                        setModeMenuOpen(false);
                        if (opt.value !== practiceMode) {
                          setRevealed(false);
                          onModeChange(opt.value);
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.54rem 0.7rem',
                        borderRadius: 'var(--radius-sm)',
                        background: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--ink-primary)',
                        fontSize: '0.92rem',
                        fontWeight: 500,
                        textAlign: 'left',
                      }}
                    >
                      <span>{opt.label}</span>
                      {active && <Check size={15} style={{ flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>,
              document.body
            )}

          {collectionTrack && onClearCollection && (
            <button
              className="chip chip-active"
              onClick={onClearCollection}
              title="Exit collection practice"
              style={{ gap: '0.35rem', padding: '0.28rem 0.7rem' }}
            >
              <span>{collectionTrack.title}</span>
              <X size={14} />
            </button>
          )}
        </div>

        {/* Smoothly Animated Borderless Progress Pill */}
        <div
          className="practice-progress-pill"
          role="progressbar"
          aria-valuenow={cursor + 1}
          aria-valuemin={1}
          aria-valuemax={totalInBatch}
        >
          <div className="practice-progress-fill" style={{ width: `${pct}%` }} />
          <span className="practice-progress-text">
            {cursor + 1} of {totalInBatch}
          </span>
        </div>
      </div>

      {/* VERTICALLY CENTERED MAIN WORD CARD (equalized whitespace above & below) */}
      <div className="practice-card-wrap">
        {loadError ? (
          <div className="card" style={{ padding: '2.2rem 1.8rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.9rem', width: '100%', textAlign: 'center' }}>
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
        ) : !cardReady || !activeDossier ? (
          <div className="card" style={{ padding: '2rem 1.8rem', width: '100%' }}>
            <LoadingSpinner size={30} minHeight="180px" label="Loading practice card" />
          </div>
        ) : (
        <div
          className="card"
          {...cardSwipe.bindings}
          style={{
            padding: '1.5rem 1.6rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.05rem',
            width: '100%',
            transform: cardSwipe.offsetX ? `translateX(${cardSwipe.offsetX}px)` : undefined,
            transition: cardSwipe.isDragging ? 'none' : 'transform 180ms var(--ease-smooth)',
          }}
        >
          {/* PROMPT CONTENT */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.6rem', padding: '0.4rem 0' }}>
            {promptKind === 'meaning' && (
              <>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <ColoredWord dossier={activeDossier} core={core} style={{ fontSize: 'clamp(2.4rem, 5.5vw, 3.25rem)' }} />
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
                      <span className="mono-ipa" style={{ fontSize: '1.2rem', color: 'var(--ipa-accent)' }}>
                        {activeIpa}
                      </span>
                      <button
                        className="bare-icon-btn"
                        onClick={handleSpeak}
                        aria-label={`Pronounce ${activeDossier.word}`}
                        style={{ color: speaking ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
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
                <div
                  style={{
                    fontSize: '1.32rem',
                    fontWeight: 500,
                    maxWidth: '540px',
                    lineHeight: 1.4,
                    color: 'var(--ink-primary)',
                  }}
                >
                  {activeDossier.senses[0]?.gloss}
                </div>

                {activeDossier.lineage[0] && (
                  <div
                    style={{
                      padding: '0.5rem 1rem',
                      borderRadius: 'var(--radius-md)',
                      background: getOriginVisualStyle(activeDossier.lineage[0].lang, activeDossier.lineage[0].langName).bg,
                      marginTop: '0.15rem',
                    }}
                  >
                    <RootToken
                      form={activeDossier.lineage[0].form}
                      lang={activeDossier.lineage[0].lang}
                      meaning={
                        activeDossier.lineage[0].meaning ||
                        (primaryRoot?.meaning && !/\broot$/i.test(primaryRoot.meaning) ? primaryRoot.meaning : undefined)
                      }
                      langName={activeDossier.lineage[0].langName}
                      size="lg"
                    />
                  </div>
                )}

                {siblings.length > 0 && (
                  <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                    Related: {siblings.slice(0, 3).join(', ')}
                  </div>
                )}
              </>
            )}

            {promptKind === 'cloze' && clozeSegments && quote && (
              <>
                <div className="eyebrow" style={{ color: 'var(--accent)' }}>
                  Fill in the blank
                </div>
                <blockquote
                  className="word-specimen"
                  style={{
                    display: 'block',
                    margin: 0,
                    maxWidth: '560px',
                    fontStyle: 'italic',
                    fontSize: 'clamp(1.12rem, 3.2vw, 1.32rem)',
                    lineHeight: 1.62,
                    color: 'var(--ink-primary)',
                  }}
                >
                  “
                  {clozeSegments.map((seg, idx) =>
                    idx % 2 === 1 ? (
                      revealed ? (
                        <mark key={idx} className="quote-highlight">
                          {seg}
                        </mark>
                      ) : (
                        <span
                          key={idx}
                          style={{
                            display: 'inline-block',
                            minWidth: '5.5rem',
                            padding: '0 0.45rem',
                            margin: '0 0.15rem',
                            borderBottom: '2px solid var(--accent)',
                            color: 'var(--accent)',
                            fontFamily: 'var(--font-sans)',
                            fontStyle: 'normal',
                            fontWeight: 600,
                            fontSize: '0.86rem',
                            letterSpacing: '0.06em',
                          }}
                        >
                          {activeDossier.word[0]}_____
                        </span>
                      )
                    ) : (
                      <React.Fragment key={idx}>{seg}</React.Fragment>
                    )
                  )}
                  ”
                </blockquote>
                {quote.author && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    — {quote.author}
                  </div>
                )}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.15rem' }}>
                  <span style={{ fontSize: '0.86rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                    {activeDossier.primaryPos}
                  </span>
                  {activeDossier.lineage[0] && (() => {
                    const rawMeaning =
                      activeDossier.lineage[0].meaning ||
                      (primaryRoot?.meaning && !/\broot$/i.test(primaryRoot.meaning) ? primaryRoot.meaning : '');
                    const cleanMeaning = rawMeaning && !/\broot$/i.test(rawMeaning) ? rawMeaning : '';
                    return (
                      <>
                        <span style={{ color: 'var(--border-strong)' }}>·</span>
                        <span
                          style={{
                            fontSize: '0.86rem',
                            color: getOriginVisualStyle(activeDossier.lineage[0].lang, activeDossier.lineage[0].langName).color,
                            fontWeight: 500,
                          }}
                        >
                          root <span className="word-specimen" style={{ fontStyle: 'italic', fontWeight: 500 }}>{sanitizeHistoricalForm(activeDossier.lineage[0].form)}</span>
                          {cleanMeaning ? ` “${cleanMeaning}”` : ''}
                        </span>
                      </>
                    );
                  })()}
                </div>
              </>
            )}

            {promptKind === 'doublet' && activeDoublet && (
              <>
                <div className="eyebrow" style={{ color: 'var(--origin-latin)' }}>
                  Shared ancestral root
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <span className="word-specimen" style={{ fontSize: 'clamp(1.75rem, 4.5vw, 2.2rem)', fontWeight: 500, color: 'var(--ink-primary)' }}>
                    {activeDoublet.partner}
                  </span>
                  <span style={{ fontSize: '0.92rem', color: 'var(--ink-muted)' }}>
                    ← {activeDoublet.sourceLang}{' '}
                    <em className="word-specimen" style={{ color: getOriginVisualStyle('', activeDoublet.sourceLang).color, fontWeight: 500 }}>
                      {activeDoublet.source}
                    </em>
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: '1.18rem',
                    fontWeight: 500,
                    letterSpacing: '0.14em',
                    color: 'var(--accent)',
                    padding: '0.45rem 1.05rem',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--accent-soft)',
                    marginTop: '0.15rem',
                  }}
                >
                  {buildMaskedWordHint(activeDossier.word)}
                </div>
                <div style={{ fontSize: '0.92rem', color: 'var(--ink-muted)' }}>
                  <em>{activeDossier.primaryPos}</em> · {activeDossier.word.length} letters
                </div>
              </>
            )}

            {promptKind === 'literal' && activeLiteralTuple && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      letterSpacing: '0.09em',
                      color: 'var(--accent)',
                    }}
                  >
                    LIT.
                  </span>
                  <span style={{ fontSize: '0.88rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                    {activeDossier.primaryPos}
                  </span>
                </div>
                <div
                  className="word-specimen"
                  style={{
                    fontSize: 'clamp(1.65rem, 4.4vw, 2.25rem)',
                    fontStyle: 'italic',
                    fontWeight: 500,
                    color: 'var(--ink-primary)',
                    maxWidth: '520px',
                    lineHeight: 1.32,
                  }}
                >
                  “{activeLiteralTuple[0]}”
                </div>
                <div
                  style={{
                    fontSize: '0.94rem',
                    color: 'var(--ink-muted)',
                    letterSpacing: '0.12em',
                  }}
                >
                  {buildMaskedWordHint(activeDossier.word)}
                </div>
              </>
            )}

            {promptKind === 'ipa' && (
              <>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span className="mono-ipa" style={{ fontSize: 'clamp(1.85rem, 4.5vw, 2.45rem)', color: 'var(--ipa-accent)', fontWeight: 500 }}>
                    {activeIpa}
                  </span>
                  <button
                    className="bare-icon-btn"
                    onClick={handleSpeak}
                    aria-label="Hear pronunciation"
                    style={{ color: speaking ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
                  >
                    <Volume2 size={22} />
                  </button>
                </div>
                <div style={{ fontSize: '0.98rem', color: 'var(--ink-secondary)', maxWidth: '520px', lineHeight: 1.5 }}>
                  <span style={{ fontStyle: 'italic', color: 'var(--ink-muted)', marginRight: '0.4rem' }}>
                    {activeDossier.primaryPos}
                  </span>
                  {activeDossier.senses[0]?.gloss}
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
                paddingTop: '1.2rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.05rem',
              }}
            >
              {promptKind !== 'meaning' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                    <ColoredWord dossier={activeDossier} core={core} style={{ fontSize: '2.15rem' }} />
                    <button
                      className="bare-icon-btn"
                      onClick={() => onSelectWord(activeDossier.id)}
                      title={`Open full entry for ${activeDossier.word}`}
                      aria-label={`Open full entry for ${activeDossier.word}`}
                    >
                      <ArrowUpRight size={19} />
                    </button>
                  </div>
                  {activeIpa && promptKind !== 'ipa' && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <span className="mono-ipa" style={{ fontSize: '1.08rem', color: 'var(--ipa-accent)' }}>
                        {activeIpa}
                      </span>
                      <button
                        className="bare-icon-btn"
                        onClick={handleSpeak}
                        aria-label={`Pronounce ${activeDossier.word}`}
                        style={{ color: speaking ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
                      >
                        <Volume2 size={18} />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {promptKind !== 'root' && promptKind !== 'ipa' && (
                <div
                  style={{
                    fontSize: promptKind === 'meaning' ? '1.24rem' : '1.05rem',
                    fontWeight: promptKind === 'meaning' ? 500 : 400,
                    lineHeight: promptKind === 'meaning' ? 1.48 : 1.56,
                    color: 'var(--ink-primary)',
                  }}
                >
                  {activeDossier.senses[0]?.gloss}
                </div>
              )}

              {promptKind === 'doublet' && activeDoublet?.note && (
                <div
                  style={{
                    fontSize: '0.92rem',
                    color: 'var(--ink-secondary)',
                    background: 'var(--bg-subtle)',
                    padding: '0.68rem 0.9rem',
                    borderRadius: 'var(--radius-md)',
                    lineHeight: 1.5,
                  }}
                >
                  {activeDoublet.note}
                </div>
              )}

              {quote && promptKind !== 'cloze' && (
                <HighlightedQuote
                  text={quote.text}
                  author={quote.author}
                  targetWord={activeDossier.word}
                />
              )}

              <WordAnatomy dossier={activeDossier} core={core} compact />

              {promptKind === 'meaning' && activeFormula && (
                <div style={{ fontSize: '0.92rem', lineHeight: 1.5, color: 'var(--ink-secondary)' }}>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      color: 'var(--accent)',
                      marginRight: '0.42rem',
                      verticalAlign: '1px',
                    }}
                  >
                    LIT.
                  </span>
                  <span className="word-specimen" style={{ fontStyle: 'italic', fontSize: '1.02rem', color: 'var(--ink-primary)' }}>
                    “{activeFormula[0]}”
                  </span>
                  <span style={{ margin: '0 0.42rem', color: 'var(--ink-muted)' }}>→</span>
                  <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                    {activeFormula[1]}
                  </span>
                </div>
              )}

              {promptKind !== 'meaning' && activeDossier.lineage.length > 0 && (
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
        )}
      </div>

      {/* PERSISTENT FIXED BOTTOM ACTION BAR — never shifts, only replaces its contents */}
      <div className="practice-action-bar">
        {!revealed ? (
          <button
            className="btn btn-primary"
            style={{ width: '100%', height: '46px', padding: '0 1.2rem', fontSize: '1rem' }}
            disabled={!cardReady}
            onClick={handleReveal}
          >
            <RevealIcon size={17} />
            {combinedRevealLabel}
          </button>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              width: '100%',
            }}
          >
            {/* Left: 3 Brain + Ring Knowledge Confidence Buttons (unified with KnowledgeBadge!) */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }} role="radiogroup" aria-label="Knowledge level">
              {BRAIN_RING_OPTIONS.map((opt) => {
                const active = selectedGrade === opt.grade;
                return (
                  <KnowledgeRingButton
                    key={opt.level}
                    level={opt.level}
                    size={44}
                    selected={active}
                    muted={!active}
                    onClick={() => setSelectedGrade(opt.grade)}
                    ariaLabel={opt.ariaLabel}
                  />
                );
              })}
            </div>

            {/* Right: Clear Primary Next Button */}
            <button
              className="btn btn-primary"
              onClick={() => handleCommitAndNext()}
              style={{ height: '46px', padding: '0 1.85rem', fontSize: '1rem' }}
            >
              Next <ArrowRight size={17} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
