import React, { useMemo } from 'react';
import type { OriginBucket } from '../types/lexicon';
import type { DailyActivity, UserWordRecord } from '../types/user';
import type { LexiconCore } from '../lib/lexiconStore';
import { todayKey } from '../lib/userDb';

interface ProgressViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  activity: Record<string, DailyActivity>;
  solvedPuzzlesCount: number;
  onSelectRoot: (rootId: string) => void;
}

const ORIGIN_COLORS: Record<OriginBucket, string> = {
  Latin: 'var(--origin-latin)',
  Greek: 'var(--origin-greek)',
  Germanic: 'var(--origin-germanic)',
  French: 'var(--origin-french)',
  Norse: 'var(--origin-norse)',
  Arabic: 'var(--origin-arabic)',
  Sanskrit: 'var(--origin-sanskrit)',
  Other: 'var(--origin-other)',
};

export const ProgressView: React.FC<ProgressViewProps> = ({
  core,
  userWords,
  activity,
  solvedPuzzlesCount,
  onSelectRoot,
}) => {
  const stats = useMemo(() => {
    const records = Object.values(userWords).filter((r) => r.status !== 'undiscovered');
    const mastered = records.filter((r) => r.status === 'mastered');
    const learning = records.filter((r) => r.status === 'learning');

    const originCounts = new Map<OriginBucket, number>();
    for (const r of records) {
      const idx = core.indexMap.get(r.wordId);
      if (!idx) continue;
      originCounts.set(idx.origin, (originCounts.get(idx.origin) || 0) + 1);
    }

    const originBreakdown = Array.from(originCounts.entries()).sort((a, b) => b[1] - a[1]);

    const rootProgress = core.roots
      .map((root) => {
        const m = root.wordIds.filter((w) => userWords[w]?.status === 'mastered').length;
        const l = root.wordIds.filter((w) => userWords[w]?.status === 'learning').length;
        return { root, mastered: m, learning: l, touched: m + l };
      })
      .filter((x) => x.touched > 0)
      .sort((a, b) => b.touched - a.touched || b.root.totalWords - a.root.totalWords)
      .slice(0, 12);

    const days: { date: string; score: number }[] = [];
    const cursor = new Date();
    cursor.setDate(cursor.getDate() - 69);
    for (let i = 0; i < 70; i++) {
      const key = todayKey(cursor);
      const a = activity[key];
      const score = a ? a.reviews + a.wordsDiscovered + a.puzzlesSolved * 2 : 0;
      days.push({ date: key, score });
      cursor.setDate(cursor.getDate() + 1);
    }

    return {
      totalTouched: records.length,
      masteredCount: mastered.length,
      learningCount: learning.length,
      originBreakdown,
      rootProgress,
      heatmap: days,
    };
  }, [userWords, core, activity]);

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      <div>
        <div className="eyebrow" style={{ color: 'var(--accent-terra)' }}>Your Lexicon Atlas</div>
        <h1 className="display-word" style={{ margin: '0.2rem 0 0', fontSize: '2.1rem' }}>
          Vocabulary &amp; Root Progress
        </h1>
      </div>

      {/* Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '1rem',
        }}
      >
        <div className="card" style={{ padding: '1.25rem 1.35rem' }}>
          <div className="eyebrow">Mastered</div>
          <div className="serif" style={{ fontSize: '2.4rem', fontWeight: 700, color: 'var(--accent-sage)', marginTop: '0.2rem', lineHeight: 1.1 }}>
            {stats.masteredCount}
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>Illuminated in constellations</div>
        </div>
        <div className="card" style={{ padding: '1.25rem 1.35rem' }}>
          <div className="eyebrow">Studying</div>
          <div className="serif" style={{ fontSize: '2.4rem', fontWeight: 700, color: 'var(--accent-amber)', marginTop: '0.2rem', lineHeight: 1.1 }}>
            {stats.learningCount}
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>In your practice deck</div>
        </div>
        <div className="card" style={{ padding: '1.25rem 1.35rem' }}>
          <div className="eyebrow">Root Families</div>
          <div className="serif" style={{ fontSize: '2.4rem', fontWeight: 700, color: 'var(--accent-terra)', marginTop: '0.2rem', lineHeight: 1.1 }}>
            {stats.rootProgress.length}
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>of {core.manifest.rootCount.toLocaleString()} explored</div>
        </div>
        <div className="card" style={{ padding: '1.25rem 1.35rem' }}>
          <div className="eyebrow">Puzzles Solved</div>
          <div className="serif" style={{ fontSize: '2.4rem', fontWeight: 700, color: 'var(--accent-teal)', marginTop: '0.2rem', lineHeight: 1.1 }}>
            {solvedPuzzlesCount}
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>of {core.manifest.puzzleCount} Root Kinship</div>
        </div>
      </div>

      {/* Origin Breakdown + Heatmap Side-by-Side on Desktop */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '1.15rem',
        }}
      >
        <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>
              Historical Origin Mix
            </h2>
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              {stats.totalTouched} words
            </span>
          </div>

          {stats.totalTouched === 0 ? (
            <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--ink-muted)' }}>
              Add words to your study deck or mark known words to see the Latin, Greek, Germanic, French, and Norse balance of your vocabulary.
            </p>
          ) : (
            <>
              <div className="progress-track" style={{ height: '16px' }}>
                {stats.originBreakdown.map(([origin, count]) => {
                  const pct = (count / stats.totalTouched) * 100;
                  return (
                    <div
                      key={origin}
                      style={{ width: `${pct}%`, background: ORIGIN_COLORS[origin] }}
                      title={`${origin}: ${count} (${Math.round(pct)}%)`}
                    />
                  );
                })}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.95rem', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                {stats.originBreakdown.map(([origin, count]) => (
                  <span key={origin} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: ORIGIN_COLORS[origin] }} />
                    <strong>{origin}</strong> {Math.round((count / stats.totalTouched) * 100)}% ({count})
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>
              10-Week Study Rhythm
            </h2>
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>Daily activity</span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(14, minmax(0, 1fr))',
              gap: '6px',
              maxWidth: '460px',
            }}
          >
            {stats.heatmap.map((d) => {
              const bg =
                d.score === 0
                  ? 'var(--bg-inset)'
                  : d.score <= 3
                    ? 'var(--accent-sage-soft)'
                    : d.score <= 10
                      ? 'var(--accent-sage)'
                      : 'var(--accent-terra)';
              return (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.score} activity points`}
                  style={{
                    aspectRatio: '1 / 1',
                    borderRadius: '4px',
                    background: bg,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Illuminated Root Families */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
        <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 600 }}>
          Illuminated Root Families
        </h2>
        {stats.rootProgress.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.95rem', color: 'var(--ink-muted)' }}>
            Words you study or master light up their ancient root families here.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {stats.rootProgress.map(({ root, mastered, learning }) => {
              const pctM = Math.round((mastered / Math.max(1, root.wordIds.length)) * 100);
              const pctL = Math.round((learning / Math.max(1, root.wordIds.length)) * 100);
              return (
                <div
                  key={root.id}
                  className="card-subtle"
                  style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <div>
                      <span className="serif" style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--accent-terra)' }}>
                        {root.form}
                      </span>
                      <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginLeft: '0.55rem' }}>
                        {root.langName} — “{root.meaning}”
                      </span>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSelectRoot(root.id)}
                    >
                      {mastered + learning}/{root.wordIds.length} · Explore →
                    </button>
                  </div>
                  <div className="progress-track" style={{ height: '7px' }}>
                    <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                    <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
