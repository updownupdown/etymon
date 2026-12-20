import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, AudioLines, RefreshCw, Volume2 } from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import {
  getCachedUkIpa,
  getEntryIpa,
  loadUkIpa,
  loadWordDossier,
  type LexiconCore,
} from '../lib/lexiconStore';
import { isCleanGameWord, type GameStageStatus } from '../lib/gameControls';
import { playWordPronunciation } from '../lib/ipaData';
import { LoadingSpinner } from './LoadingSpinner';

interface IpaSprintGameProps {
  core: LexiconCore;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
  hideHeader?: boolean;
  resetSignal?: number;
  onStatusChange?: (status: GameStageStatus) => void;
}

function stripIpaChrome(ipa: string): string {
  return ipa.replace(/^[/[]|[/\]]$/g, '').replace(/[ˈˌ.]/g, '');
}

function countSyllables(ipa: string): number {
  const clean = ipa.replace(/^[/[]|[/\]]$/g, '');
  const parts = clean.split(/[ˈˌ.]/).filter(Boolean);
  return Math.max(1, parts.length);
}

export const IpaSprintGame: React.FC<IpaSprintGameProps> = ({
  core,
  ipaAccent,
  onSelectWord,
  onOpenGames,
  hideHeader = false,
  resetSignal = 0,
  onStatusChange,
}) => {
  const [quizSeed, setQuizSeed] = useState(() => Math.floor(Math.random() * 5000));
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [advanceDelayMs, setAdvanceDelayMs] = useState<number>(950);
  const [speaking, setSpeaking] = useState(false);
  const [ukIpaMap, setUkIpaMap] = useState<Record<string, string> | null>(() => getCachedUkIpa());
  const timerRef = useRef<number | null>(null);
  const lastResetRef = useRef(resetSignal);
  const coreRef = useRef(core);
  coreRef.current = core;

  useEffect(() => {
    if (ipaAccent !== 'uk' || ukIpaMap) return;
    let cancelled = false;
    loadUkIpa().then((m) => {
      if (!cancelled) setUkIpaMap(m);
    });
    return () => {
      cancelled = true;
    };
  }, [ipaAccent, ukIpaMap]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (resetSignal !== lastResetRef.current) {
      lastResetRef.current = resetSignal;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setQuizSeed((s) => s + 1 + Math.floor(Math.random() * 17));
      setQuizAnswer(null);
    }
  }, [resetSignal]);

  useEffect(() => {
    onStatusChange?.({
      canReveal: false,
      solved: false,
    });
  }, [onStatusChange]);

  const ukReady = ipaAccent !== 'uk' || Boolean(ukIpaMap);

  // Latch quiz options per (quizSeed, ipaAccent, ukReady) using coreRef so bootCore -> fullCore
  // never reshuffles or replaces the 4 buttons while the player is reading/tapping.
  const ipaQuiz = useMemo(() => {
    if (!ukReady) return null;
    const activeCore = coreRef.current;
    const dailySet = new Set(activeCore.collections.dailyPool);
    const pool = activeCore.collections.dailyPool
      .map((id) => activeCore.indexMap.get(id))
      .filter((e): e is IndexEntry =>
        Boolean(
          e &&
            getEntryIpa(e, ipaAccent, ukIpaMap) &&
            /^[a-z]+$/.test(e.word) &&
            e.word.length >= 4 &&
            e.word.length <= 12 &&
            isCleanGameWord(e.word, e.shortGloss)
        )
      );
    if (pool.length < 4) return null;

    const target = pool[(quizSeed * 19 + 7) % pool.length];
    const targetDisplayIpa = getEntryIpa(target, ipaAccent, ukIpaMap);
    const targetSyllables = countSyllables(targetDisplayIpa);
    const targetCleanIpa = stripIpaChrome(targetDisplayIpa);
    const targetIpaStart1 = targetCleanIpa.slice(0, 1);
    const targetIpaStart2 = targetCleanIpa.slice(0, 2);
    const targetIpaEnd2 = targetCleanIpa.slice(-2);
    const firstChar = target.id[0];
    const firstTwo = target.id.slice(0, 2);
    const lastTwo = target.id.slice(-2);

    // Scan available lexicon so decoys share the same onset sound/letter (e.g. "travel" -> "trivial", "tremble", "trouble")
    const scored: { entry: IndexEntry; score: number }[] = [];
    for (let i = 0; i < activeCore.index.length; i++) {
      const cand = activeCore.index[i];
      const candIpa = getEntryIpa(cand, ipaAccent, ukIpaMap);
      if (cand.id === target.id || !candIpa) continue;
      if (!/^[a-z]+$/.test(cand.word)) continue;
      if (cand.tier > 2) continue;
      if (!isCleanGameWord(cand.word, cand.shortGloss)) continue;
      if (Math.abs(cand.word.length - target.word.length) > 2) continue;
      // Avoid trivial inflectional variants of the exact same word
      if (cand.id.startsWith(target.id) || target.id.startsWith(cand.id)) continue;
      if (cand.id.slice(0, 5) === target.id.slice(0, 5)) continue;

      const candCleanIpa = stripIpaChrome(candIpa);
      if (candCleanIpa === targetCleanIpa) continue; // skip homophones!

      let score = 0;
      if (candCleanIpa.slice(0, 1) === targetIpaStart1) score += 16;
      if (candCleanIpa.slice(0, 2) === targetIpaStart2) score += 12;
      if (cand.id[0] === firstChar) score += 12;
      if (cand.id.slice(0, 2) === firstTwo) score += 8;
      if (countSyllables(candIpa) === targetSyllables) score += 6;
      if (candCleanIpa.slice(-2) === targetIpaEnd2) score += 5;
      if (cand.id.slice(-2) === lastTwo) score += 4;
      if (cand.word.length === target.word.length) score += 3;
      if (cand.tier === 1) score += 7;
      if (dailySet.has(cand.id)) score += 5;

      if (score >= 22) {
        scored.push({ entry: cand, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const topBucket = scored.slice(0, Math.min(24, scored.length));
    const distractors: IndexEntry[] = [];
    for (let i = 0; i < topBucket.length && distractors.length < 3; i++) {
      const pick = topBucket[(i + quizSeed * 3) % topBucket.length].entry;
      if (!distractors.some((d) => d.id === pick.id)) {
        distractors.push(pick);
      }
    }

    // Fallback to same-starting-letter words from pool if fewer than 3 strong phonetic matches
    if (distractors.length < 3) {
      for (const cand of pool) {
        if (cand.id === target.id || distractors.some((d) => d.id === cand.id)) continue;
        if (cand.id[0] === firstChar) {
          distractors.push(cand);
          if (distractors.length >= 3) break;
        }
      }
    }
    let fb = 1;
    while (distractors.length < 3) {
      const cand = pool[(quizSeed * 19 + 7 + fb * 13) % pool.length];
      if (cand.id !== target.id && !distractors.some((d) => d.id === cand.id)) {
        distractors.push(cand);
      }
      fb++;
    }

    // Unbiased Fisher-Yates shuffle seeded with full round entropy (fixes charCodeAt(1) tie-bias!)
    const options = [target, ...distractors];
    const seedStr = `${quizSeed}:${target.id}:${distractors.map((d) => d.id).join(',')}`;
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let i = options.length - 1; i > 0; i--) {
      h = (Math.imul(h ^ (h >>> 15), 2246822507) + 1013904223) >>> 0;
      const j = h % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
    return { target, targetDisplayIpa, options };
  }, [quizSeed, ipaAccent, ukReady, ukIpaMap]);

  const handlePlayTarget = async () => {
    if (!ipaQuiz || speaking) return;
    setSpeaking(true);
    try {
      const dossier = await loadWordDossier(coreRef.current, ipaQuiz.target.id);
      const primaryUrl = ipaAccent === 'uk' ? dossier?.audio?.uk : dossier?.audio?.us;
      const fallbackRealUrl = ipaAccent === 'uk' ? dossier?.audio?.us : dossier?.audio?.uk;
      await playWordPronunciation(ipaQuiz.target.word, primaryUrl || fallbackRealUrl, ipaAccent);
    } catch {
      await playWordPronunciation(ipaQuiz.target.word, undefined, ipaAccent);
    }
    setSpeaking(false);
  };

  const advance = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setQuizSeed((s) => s + 1);
    setQuizAnswer(null);
  };

  const handlePick = (pickedId: string) => {
    if (!ipaQuiz) return;
    if (quizAnswer) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      onSelectWord(pickedId);
      return;
    }

    const isCorrect = pickedId === ipaQuiz.target.id;
    const delayMs = isCorrect ? 950 : 2000;
    setAdvanceDelayMs(delayMs);
    setQuizAnswer(pickedId);

    timerRef.current = window.setTimeout(() => {
      setQuizSeed((s) => s + 1);
      setQuizAnswer(null);
      timerRef.current = null;
    }, delayMs);
  };

  if (!ipaQuiz) {
    return (
      <div className="card" style={{ padding: '1.8rem' }}>
        <LoadingSpinner size={28} minHeight="170px" label="Loading IPA sprint" />
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {!hideHeader && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <AudioLines size={15} style={{ color: 'var(--ipa-accent)' }} />
            <span className="eyebrow" style={{ color: 'var(--ipa-accent)' }}>IPA Sound Sprint</span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            {onOpenGames && (
              <button
                onClick={onOpenGames}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}
              >
                All games <ArrowRight size={14} />
              </button>
            )}
            <button className="bare-icon-btn" onClick={advance} title="Skip" aria-label="Next IPA word">
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
      )}

      <div style={{ textAlign: 'center', padding: '0.55rem 0 0.25rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.55rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="mono-ipa" style={{ fontSize: 'clamp(1.7rem, 5.5vw, 2.4rem)', fontWeight: 500, color: 'var(--ipa-accent)' }}>
            {ipaQuiz.targetDisplayIpa}
          </span>
          <button
            className="bare-icon-btn"
            onClick={handlePlayTarget}
            title="Play real human pronunciation"
            aria-label="Play audio clue"
            style={{ color: 'var(--ipa-accent)' }}
          >
            <Volume2 size={22} />
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
          gap: '0.65rem',
        }}
      >
        {ipaQuiz.options.map((opt) => {
          const isPicked = quizAnswer === opt.id;
          const isRight = opt.id === ipaQuiz.target.id;
          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';
          let glow = false;
          let sweepColor = 'transparent';

          if (quizAnswer) {
            if (isRight) {
              bg = 'var(--accent-sage-soft)';
              border = 'var(--accent-sage)';
              color = 'var(--accent-sage)';
              glow = quizAnswer === ipaQuiz.target.id;
              sweepColor = 'color-mix(in srgb, var(--accent-sage) 20%, transparent)';
            } else if (isPicked) {
              bg = 'var(--accent-crimson-soft)';
              border = 'var(--accent-crimson)';
              color = 'var(--accent-crimson)';
              sweepColor = 'color-mix(in srgb, var(--accent-crimson) 18%, transparent)';
            }
          }

          return (
            <button
              key={`${quizSeed}-${opt.id}`}
              onClick={() => handlePick(opt.id)}
              className={`word-specimen ${glow ? 'win-glow' : ''}`}
              style={{
                position: 'relative',
                overflow: 'hidden',
                padding: '0.92rem 1rem 0.82rem',
                borderRadius: 'var(--radius-md)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontSize: '1.16rem',
                fontWeight: 600,
                lineHeight: 1,
                transition: 'background 140ms ease, border-color 140ms ease, color 140ms ease',
              }}
            >
              {isPicked && (
                <span
                  className="drill-progress-fill"
                  style={{ background: sweepColor, animationDuration: `${advanceDelayMs}ms` }}
                  aria-hidden="true"
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{opt.word}</span>
            </button>
          );
        })}
      </div>

    </div>
  );
};
