import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookmarkPlus, GitBranch, Search, Sparkles } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, type LexiconCore } from '../lib/lexiconStore';
import { ConstellationGraph } from './ConstellationGraph';

interface RootsBrowserViewProps {
  core: LexiconCore;
  selectedRootId: string | null;
  userWords: Record<string, UserWordRecord>;
  onSelectRoot: (rootId: string | null) => void;
  onSelectWord: (wordId: string) => void;
  onBatchAddToDeck: (wordIds: string[], label: string) => void;
}

const LANG_FILTERS = [
  { code: 'all', label: 'All Languages' },
  { code: 'ine-pro', label: 'Proto-Indo-European' },
  { code: 'la', label: 'Latin' },
  { code: 'grc', label: 'Ancient Greek' },
  { code: 'gem-pro', label: 'Proto-Germanic' },
  { code: 'ang', label: 'Old English' },
  { code: 'fro', label: 'Old French' },
  { code: 'non', label: 'Old Norse' },
  { code: 'ar', label: 'Arabic' },
  { code: 'sa', label: 'Sanskrit' },
];

export const RootsBrowserView: React.FC<RootsBrowserViewProps> = ({
  core,
  selectedRootId,
  userWords,
  onSelectRoot,
  onSelectWord,
  onBatchAddToDeck,
}) => {
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'size' | 'progress' | 'alpha'>('size');
  const [visibleCount, setVisibleCount] = useState(36);

  const activeRoot: RootEntry | null = selectedRootId ? core.rootMap.get(selectedRootId) || null : null;

  const filteredRoots = useMemo(() => {
    const q = foldDiacritics(query.trim());
    const list = core.roots.filter((r) => {
      if (langFilter !== 'all' && r.lang !== langFilter) return false;
      if (!q) return true;
      return (
        foldDiacritics(r.form).includes(q) ||
        foldDiacritics(r.meaning).includes(q) ||
        foldDiacritics(r.langName).includes(q) ||
        r.wordIds.some((w) => w.includes(q))
      );
    });

    if (sortBy === 'progress') {
      return [...list].sort((a, b) => {
        const pa = a.wordIds.filter((w) => userWords[w] && userWords[w].status !== 'undiscovered').length;
        const pb = b.wordIds.filter((w) => userWords[w] && userWords[w].status !== 'undiscovered').length;
        if (pb !== pa) return pb - pa;
        return b.totalWords - a.totalWords;
      });
    }
    if (sortBy === 'alpha') {
      return [...list].sort((a, b) => a.form.replace(/^\*/, '').localeCompare(b.form.replace(/^\*/, '')));
    }
    return list;
  }, [core.roots, query, langFilter, sortBy, userWords]);

  if (activeRoot) {
    const mastered = activeRoot.wordIds.filter((w) => userWords[w]?.status === 'mastered');
    const learning = activeRoot.wordIds.filter((w) => userWords[w]?.status === 'learning');
    const undiscovered = activeRoot.wordIds.filter((w) => !userWords[w] || userWords[w].status === 'undiscovered');
    const pctM = Math.round((mastered.length / Math.max(1, activeRoot.wordIds.length)) * 100);
    const pctL = Math.round((learning.length / Math.max(1, activeRoot.wordIds.length)) * 100);

    return (
      <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => onSelectRoot(null)}>
            <ArrowLeft size={14} /> All Root Families
          </button>

          {undiscovered.length > 0 && (
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onBatchAddToDeck(undiscovered.slice(0, 5), activeRoot.form)}
            >
              <BookmarkPlus size={14} /> Add {Math.min(5, undiscovered.length)} Unexplored to Deck
            </button>
          )}
        </div>

        {/* Root Header Banner */}
        <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>{activeRoot.langName} Root</span>
              <h1 className="display-word" style={{ margin: '0.2rem 0 0', fontSize: 'clamp(1.9rem, 4vw, 2.6rem)' }}>
                {activeRoot.form}{' '}
                <span style={{ fontWeight: 400, fontStyle: 'italic', color: 'var(--ink-secondary)', fontSize: '0.72em' }}>
                  “{activeRoot.meaning}”
                </span>
              </h1>
            </div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              <strong style={{ color: 'var(--accent-sage)' }}>{mastered.length}</strong> mastered ·{' '}
              <strong style={{ color: 'var(--accent-amber)' }}>{learning.length}</strong> learning ·{' '}
              <strong>{activeRoot.totalWords}</strong> descendants
            </div>
          </div>
          <div className="progress-track">
            <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
            <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
          </div>
        </div>

        {/* Interactive Constellation */}
        <ConstellationGraph
          root={activeRoot}
          activeWordId={activeRoot.wordIds[0]}
          indexMap={core.indexMap}
          userWords={userWords}
          onSelectWord={onSelectWord}
        />

        {/* Complete Descendant Directory */}
        <div className="card" style={{ padding: '1.3rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="eyebrow">All English Descendants in Lexicon ({activeRoot.wordIds.length})</div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
              gap: '0.6rem',
            }}
          >
            {activeRoot.wordIds.map((wid) => {
              const idx = core.indexMap.get(wid);
              if (!idx) return null;
              const st = userWords[wid]?.status || 'undiscovered';
              return (
                <button
                  key={wid}
                  className="card-interactive"
                  onClick={() => onSelectWord(wid)}
                  style={{
                    textAlign: 'left',
                    padding: '0.75rem 0.9rem',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span className={`status-dot ${st}`} />
                      <span className="serif" style={{ fontWeight: 700, fontSize: '1.04rem' }}>{idx.word}</span>
                    </span>
                    <span style={{ fontSize: '0.72rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>{idx.pos}</span>
                  </div>
                  {idx.ipa && (
                    <div className="mono-ipa" style={{ fontSize: '0.74rem', color: 'var(--accent-teal)' }}>
                      {idx.ipa}
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--ink-secondary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {idx.shortGloss}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem' }}>
        <div>
          <div className="eyebrow" style={{ color: 'var(--accent-terra)' }}>Root Constellations</div>
          <h1 className="display-word" style={{ margin: '0.2rem 0 0', fontSize: 'clamp(1.75rem, 3.5vw, 2.35rem)' }}>
            Explore Ancient Word Roots
          </h1>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            {filteredRoots.length.toLocaleString()} productive root families linking English vocabulary back to PIE, Latin, Greek, Old English &amp; beyond.
          </p>
        </div>

        {/* Search + Sort Controls */}
        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.48rem 0.85rem',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              minWidth: '275px',
            }}
          >
            <Search size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(36);
              }}
              placeholder="Filter roots, meanings, or words…"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.86rem', width: '100%' }}
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'size' | 'progress' | 'alpha')}
            aria-label="Sort roots"
            style={{
              padding: '0.48rem 0.85rem',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.84rem',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="size">Most Descendants</option>
            <option value="progress">Most Illuminated</option>
            <option value="alpha">A–Z</option>
          </select>
        </div>
      </div>

      {/* Language Filter Strip */}
      <div style={{ display: 'flex', gap: '0.4rem', overflowX: 'auto', paddingBottom: '0.2rem' }}>
        {LANG_FILTERS.map((lf) => (
          <button
            key={lf.code}
            className={`chip ${langFilter === lf.code ? 'chip-active' : 'chip-clickable'}`}
            onClick={() => {
              setLangFilter(lf.code);
              setVisibleCount(36);
            }}
            style={{ flexShrink: 0 }}
          >
            {lf.label}
          </button>
        ))}
      </div>

      {/* Root Grid or Empty State */}
      {filteredRoots.length === 0 ? (
        <div className="card" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <div className="serif" style={{ fontSize: '1.25rem', fontWeight: 600 }}>
            No root families match “{query}”
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', maxWidth: '420px' }}>
            Try searching a simplified root (like <code>spek</code>, <code>bher</code>, <code>deyk</code>), an English meaning (like <code>carry</code> or <code>look</code>), or switching language filter.
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setLangFilter('all');
            }}
          >
            Clear Filters
          </button>
        </div>
      ) : (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(285px, 1fr))',
          gap: '0.95rem',
        }}
      >
        {filteredRoots.slice(0, visibleCount).map((r) => {
          const mastered = r.wordIds.filter((w) => userWords[w]?.status === 'mastered').length;
          const learning = r.wordIds.filter((w) => userWords[w]?.status === 'learning').length;
          const pctM = Math.round((mastered / Math.max(1, r.wordIds.length)) * 100);
          const pctL = Math.round((learning / Math.max(1, r.wordIds.length)) * 100);

          return (
            <div
              key={r.id}
              className="card-interactive"
              onClick={() => onSelectRoot(r.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectRoot(r.id);
                }
              }}
              style={{
                padding: '1.1rem 1.2rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.75rem',
                cursor: 'pointer',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                    {r.langName}
                  </span>
                  <span className="chip" style={{ fontSize: '0.72rem', padding: '0.14rem 0.52rem' }}>
                    <GitBranch size={11} /> {r.totalWords}
                  </span>
                </div>

                <div className="serif" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--accent-terra)', marginTop: '0.28rem' }}>
                  {r.form}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '0.12rem', fontStyle: 'italic' }}>
                  “{r.meaning}”
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                {r.wordIds.slice(0, 5).map((wid) => (
                  <span
                    key={wid}
                    className="chip"
                    style={{ fontSize: '0.72rem', padding: '0.12rem 0.48rem', background: 'var(--bg-canvas)' }}
                  >
                    <span className={`status-dot ${userWords[wid]?.status || 'undiscovered'}`} />
                    {wid}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                <div className="progress-track" style={{ height: '5px' }}>
                  <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                  <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{mastered + learning} of {r.wordIds.length} illuminated</span>
                  <span style={{ color: 'var(--accent-teal)', fontWeight: 600 }}>Explore →</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {visibleCount < filteredRoots.length && (
        <div style={{ textAlign: 'center', paddingTop: '0.5rem' }}>
          <button
            className="btn btn-secondary"
            onClick={() => setVisibleCount((c) => c + 36)}
          >
            <Sparkles size={15} />
            Load More Roots ({filteredRoots.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
};
