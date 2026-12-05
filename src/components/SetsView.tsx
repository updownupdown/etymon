import React, { useMemo, useState } from 'react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import type { CuratedTrack } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import type { LexiconCore } from '../lib/lexiconStore';

interface SetsViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  onOpenSet: (trackId: string) => void;
  onPracticeSet: (track: CuratedTrack) => void;
}

export const SetsView: React.FC<SetsViewProps> = ({
  core,
  userWords,
  onOpenSet,
  onPracticeSet,
}) => {
  const [tagFilter, setTagFilter] = useState<string>('All');

  const tags = useMemo(() => {
    const seen = new Set<string>();
    for (const t of core.collections.tracks) {
      if (t.tag) seen.add(t.tag);
    }
    return ['All', ...Array.from(seen)];
  }, [core.collections.tracks]);

  const filtered = useMemo(() => {
    if (tagFilter === 'All') return core.collections.tracks;
    return core.collections.tracks.filter((t) => t.tag === tagFilter);
  }, [core.collections.tracks, tagFilter]);

  // Distributed progress indicator across all curated sets
  const overallProgress = useMemo(() => {
    const uniqueWords = new Set<string>();
    for (const t of core.collections.tracks) {
      for (const wid of t.wordIds) uniqueWords.add(wid);
    }
    let mastered = 0;
    let learning = 0;
    for (const wid of uniqueWords) {
      const st = userWords[wid]?.status;
      if (st === 'mastered') mastered++;
      else if (st === 'learning') learning++;
    }
    return { total: uniqueWords.size, mastered, learning };
  }, [core.collections.tracks, userWords]);

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Top Filter Pills + Compact Distributed Progress */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {tags.map((tag) => {
            const active = tagFilter === tag;
            return (
              <button
                key={tag}
                className="chip chip-clickable"
                style={
                  active
                    ? {
                        background: 'var(--set-accent)',
                        color: 'var(--set-ink)',
                        borderColor: 'var(--set-accent)',
                        fontWeight: 600,
                      }
                    : undefined
                }
                onClick={() => setTagFilter(tag)}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
          <strong style={{ color: 'var(--accent-sage)' }}>{overallProgress.mastered}</strong> mastered ·{' '}
          <strong>{overallProgress.learning}</strong> learning of {overallProgress.total} curated words
        </span>
      </div>

      {/* Sets Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: '1rem',
        }}
      >
        {filtered.map((track) => {
          const mastered = track.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
          const learning = track.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
          const pctM = Math.round((mastered / Math.max(1, track.wordIds.length)) * 100);
          const pctL = Math.round((learning / Math.max(1, track.wordIds.length)) * 100);

          return (
            <div
              key={track.id}
              className="card-interactive"
              onClick={() => onOpenSet(track.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenSet(track.id);
                }
              }}
              style={{
                padding: '1.3rem 1.4rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <span
                    className="eyebrow"
                    style={{
                      color: 'var(--set-accent)',
                      background: 'var(--set-soft)',
                      padding: '0.18rem 0.55rem',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    {track.tag}
                  </span>
                  <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    {mastered}/{track.wordIds.length} mastered
                  </span>
                </div>
                <h3 className="ui-heading" style={{ margin: '0.55rem 0 0.25rem', fontSize: '1.16rem' }}>
                  {track.title}
                </h3>
                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  {track.subtitle}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div className="progress-track">
                  <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                  <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontWeight: 500 }}>
                    Browse {track.wordIds.length} words <ArrowRight size={14} />
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPracticeSet(track);
                    }}
                  >
                    <GraduationCap size={14} /> Practice
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
