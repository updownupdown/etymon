import React, { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, GraduationCap, Plus, Search, Trash2 } from 'lucide-react';
import type { CuratedTrack } from '../types/lexicon';
import type { CustomSet, UserWordRecord } from '../types/user';
import type { LexiconCore } from '../lib/lexiconStore';

interface SetsViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  customSets: CustomSet[];
  onOpenSet: (trackId: string) => void;
  onPracticeSet: (track: CuratedTrack) => void;
  onCreateCustomSet: (title: string) => void;
  onDeleteCustomSet: (setId: string) => void;
}

export const SetsView: React.FC<SetsViewProps> = ({
  core,
  userWords,
  customSets,
  onOpenSet,
  onPracticeSet,
  onCreateCustomSet,
  onDeleteCustomSet,
}) => {
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [sortMode, setSortMode] = useState<'default' | 'progress' | 'unstarted' | 'alpha'>('default');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  const customTracks: CuratedTrack[] = useMemo(
    () =>
      customSets.map((s) => ({
        id: `custom:${s.id}`,
        title: s.title,
        subtitle:
          s.id === 'saved'
            ? 'Words you bookmarked while exploring.'
            : 'Your personal custom study set.',
        tag: 'My Sets',
        wordIds: s.wordIds,
      })),
    [customSets]
  );

  const tags = useMemo(() => {
    const seen = new Set<string>();
    for (const t of core.collections.tracks) {
      if (t.tag) seen.add(t.tag);
    }
    const base = ['All'];
    if (customTracks.length > 0) base.push('My Sets');
    return [...base, ...Array.from(seen)];
  }, [core.collections.tracks, customTracks.length]);

  const allTracks = useMemo(() => [...customTracks, ...core.collections.tracks], [customTracks, core.collections.tracks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allTracks.filter((t) => {
      if (tagFilter !== 'All' && t.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.tag.toLowerCase().includes(q) ||
        t.wordIds.some((w) => w.includes(q))
      );
    });
    if (sortMode === 'alpha') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    const progressRatio = (t: CuratedTrack) => {
      const len = Math.max(1, t.wordIds.length);
      let done = 0;
      for (const id of t.wordIds) {
        const st = userWords[id]?.status;
        if (st === 'mastered') done += 1;
        else if (st === 'learning') done += 0.35;
      }
      return done / len;
    };
    if (sortMode === 'progress') {
      return [...list].sort((a, b) => progressRatio(b) - progressRatio(a) || a.title.localeCompare(b.title));
    }
    if (sortMode === 'unstarted') {
      return [...list].sort((a, b) => progressRatio(a) - progressRatio(b) || a.title.localeCompare(b.title));
    }
    return list;
  }, [allTracks, tagFilter, query, sortMode, userWords]);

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

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    onCreateCustomSet(title);
    setNewTitle('');
    setCreating(false);
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Header Row: Set Count + Distributed Progress + Search + New Set */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.65rem' }}>
        <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
          <strong>{filtered.length}</strong> sets ·{' '}
          <strong style={{ color: 'var(--accent-sage)' }}>{overallProgress.mastered}</strong> mastered ·{' '}
          <strong>{overallProgress.learning}</strong> learning of {overallProgress.total} curated words
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 240px', maxWidth: '380px', minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.42rem 0.78rem',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              flex: '1 1 0',
              minWidth: 0,
            }}
          >
            <Search size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter sets or words…"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.88rem', width: '100%', minWidth: 0 }}
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCreating((v) => !v)}
            style={{ flexShrink: 0 }}
          >
            <Plus size={15} /> New Set
          </button>
        </div>
      </div>

      {/* Inline Custom Set Creator */}
      {creating && (
        <form
          onSubmit={handleCreateSubmit}
          className="card view-enter"
          style={{
            padding: '0.9rem 1.05rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            flexWrap: 'wrap',
          }}
        >
          <Bookmark size={16} style={{ color: 'var(--set-accent)', flexShrink: 0 }} />
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Name your custom set (e.g. GRE Favorites, Book Club)…"
            maxLength={44}
            autoFocus
            style={{
              flex: '1 1 200px',
              minWidth: 0,
              padding: '0.45rem 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-canvas)',
              fontSize: '0.9rem',
              outline: 'none',
            }}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={!newTitle.trim()}>
            Create
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreating(false)}>
            Cancel
          </button>
        </form>
      )}

      {/* Category Filter Pills + Sort Controls (uniform font-weight prevents 1px shift on toggle) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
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

        <div className="segmented-bar" role="group" aria-label="Sort sets" style={{ flexShrink: 0 }}>
          {(
            [
              ['default', 'Default'],
              ['progress', 'Most Progress'],
              ['unstarted', 'Unstarted'],
              ['alpha', 'A–Z'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={sortMode === key}
              className={`segmented-btn ${sortMode === key ? 'active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '0.32rem 0.62rem' }}
              onClick={() => setSortMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Sets Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))',
          gap: '1rem',
        }}
      >
        {filtered.map((track) => {
          const isCustom = track.id.startsWith('custom:');
          const rawCustomId = isCustom ? track.id.slice(7) : null;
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
                      color: isCustom ? 'var(--accent)' : 'var(--set-accent)',
                      background: isCustom ? 'var(--accent-soft)' : 'var(--set-soft)',
                      padding: '0.18rem 0.55rem',
                      borderRadius: 'var(--radius-pill)',
                    }}
                  >
                    {track.tag}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                      {mastered}/{track.wordIds.length} mastered
                    </span>
                    {isCustom && rawCustomId && rawCustomId !== 'saved' && (
                      <button
                        type="button"
                        className="bare-icon-btn"
                        aria-label={`Delete ${track.title}`}
                        title="Delete custom set"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomSet(rawCustomId);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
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
                    Browse {track.wordIds.length} {track.wordIds.length === 1 ? 'word' : 'words'} <ArrowRight size={14} />
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={track.wordIds.length === 0}
                    style={{ opacity: track.wordIds.length === 0 ? 0.45 : 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (track.wordIds.length > 0) onPracticeSet(track);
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
