import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, AudioLines, Flame, RefreshCw, Volume2 } from 'lucide-react';
import type { IndexEntry } from '../types/lexicon';
import type { LexiconCore } from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';

interface IpaSprintGameProps {
  core: LexiconCore;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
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
}) => {
  const [quizSeed, setQuizSeed] = useState(() => Math.floor(Math.random() * 5000));
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [advanceDelayMs, setAdvanceDelayMs] = useState<number>(950);
  const [streak, setStreak] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const ipaQuiz = useMemo(() => {
    const pool = core.collections.dailyPool
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && e.ipa && e.word.length >= 4 && e.word.length <= 13));
    if (pool.length < 4) return null;

    const target = pool[(quizSeed * 19 + 7) % pool.length];
    const targetSyllables = countSyllables(target.ipa);
    const firstChar = target.id[0];
    const lastTwo = target.id.slice(-2);

    const scored: { entry: IndexEntry; score: number }[] = [];
    for (let i = 0; i < core.index.length; i++) {
      const cand = core.index[i];
      if (cand.id === target.id || !cand.ipa) continue;
      if (Math.abs(cand.word.length - target.word.length) > 2) continue;
      if (cand.id.slice(0, 5) === target.id.slice(0, 5)) continue;

      let score = 0;
      if (cand.id[0] === firstChar) score += 5;
      if (cand.id.slice(-2) === lastTwo) score += 4;
      if (countSyllables(cand.ipa) === targetSyllables) score += 4;
      if (cand.word.length === target.word.length) score += 3;
      if (cand.pos === target.pos) score += 2;
      if (score >= 9) {
        scored.push({ entry: cand, score });
        if (scored.length >= 40) break;
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const distractors: IndexEntry[] = [];
    for (let i = 0; i < scored.length && distractors.length < 3; i++) {
      const pick = scored[(i + quizSeed * 3) % scored.length].entry;
      if (!distractors.some((d) => d.id === pick.id)) {
        distractors.push(pick);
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

    const options = [target, ...distractors].sort(
      (a, b) =>
        ((a.id.charCodeAt(1 % a.id.length) + quizSeed * 7) % 17) -
        ((b.id.charCodeAt(1 % b.id.length) + quizSeed * 7) % 17)
    );
    return { target, options };
  }, [core, quizSeed]);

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
    setStreak((s) => (isCorrect ? s + 1 : 0));

    timerRef.current = window.setTimeout(() => {
      setQuizSeed((s) => s + 1);
      setQuizAnswer(null);
      timerRef.current = null;
    }, delayMs);
  };

  if (!ipaQuiz) return null;

  return (
    <div className="card" style={{ padding: '1.4rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <AudioLines size={15} style={{ color: 'var(--ipa-accent)' }} />
          <span className="eyebrow" style={{ color: 'var(--ipa-accent)' }}>IPA Sound Sprint</span>
          {streak >= 1 && (
            <span
              className="chip"
              style={{
                background: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
                borderColor: 'transparent',
                padding: '0.1rem 0.5rem',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              <Flame size={12} /> {streak}
            </span>
          )}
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

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem', padding: '0.55rem 0', flexWrap: 'wrap' }}>
        <span className="mono-ipa" style={{ fontSize: 'clamp(1.75rem, 4.5vw, 2.3rem)', fontWeight: 600, color: 'var(--ipa-accent)' }}>
          {ipaQuiz.target.ipa}
        </span>
        <button
          className="bare-icon-btn"
          onClick={() => playWordPronunciation(ipaQuiz.target.word, undefined, ipaAccent)}
          aria-label="Hear pronunciation"
          style={{ color: 'var(--ipa-accent)' }}
        >
          <Volume2 size={22} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
        {ipaQuiz.options.map((opt) => {
          const picked = quizAnswer === opt.id;
          const isTarget = opt.id === ipaQuiz.target.id;
          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-subtle)';
          let color = 'var(--ink-primary)';
          let sweepColor = 'transparent';

          if (quizAnswer) {
            if (isTarget) {
              bg = 'var(--accent-sage-soft)';
              border = 'var(--accent-sage)';
              color = 'var(--accent-sage)';
              sweepColor = 'rgba(35, 132, 90, 0.2)';
            } else if (picked) {
              bg = 'var(--accent-amber-soft)';
              border = 'var(--accent-amber)';
              color = 'var(--accent-amber)';
              sweepColor = 'rgba(180, 105, 14, 0.2)';
            }
          }

          return (
            <button
              key={`${quizSeed}-${opt.id}`}
              onClick={() => handlePick(opt.id)}
              className="word-specimen"
              style={{
                position: 'relative',
                overflow: 'hidden',
                padding: '0.9rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                background: bg,
                border: `1.5px solid ${border}`,
                color,
                fontSize: '1.22rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'border-color 140ms ease, color 140ms ease, background 140ms ease',
              }}
            >
              {picked && (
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
