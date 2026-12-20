import React, { useMemo, useState } from 'react';
import { Dices, GraduationCap, Search, Sparkles } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, type LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { OriginIconCircle, getOriginVisualStyle } from './OriginBadge';
import { RootTreeExplorer } from './RootTreeExplorer';
import { LoadingSpinner } from './LoadingSpinner';

interface RootsBrowserViewProps {
  core: LexiconCore;
  selectedRootId: string | null;
  userWords: Record<string, UserWordRecord>;
  onSelectRoot: (rootId: string | null) => void;
  onSelectWord: (wordId: string) => void;
  onPracticeRoot: (root: RootEntry) => void;
  onRandomRoot: () => void;
}

const LANG_FILTERS = [
  { code: 'all', label: 'All Languages' },
  { code: 'ine-pro', label: 'Proto-Indo-European' },
  { code: 'la', label: 'Latin' },
  { code: 'grc', label: 'Ancient Greek' },
  { code: 'gem-pro', label: 'Proto-Germanic' },
  { code: 'itc-pro', label: 'Proto-Italic' },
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
  onPracticeRoot,
  onRandomRoot,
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

  const handleBrowseOrigin = (langCode: string) => {
    const hasFilter = LANG_FILTERS.some((lf) => lf.code === langCode);
    setLangFilter(hasFilter ? langCode : 'all');
    setQuery('');
    setVisibleCount(36);
    onSelectRoot(null);
  };

  if (!core.isFullLoaded) {
    return <LoadingSpinner minHeight="42vh" label={selectedRootId ? 'Loading root family' : 'Loading root families'} />;
  }

  if (activeRoot) {
    return (
      <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '0.6rem' }}>
          <button className="btn btn-primary btn-sm" onClick={() => onPracticeRoot(activeRoot)}>
            <GraduationCap size={15} /> Practice this root
          </button>
        </div>

        <RootTreeExplorer
          root={activeRoot}
          core={core}
          userWords={userWords}
          onSelectWord={onSelectWord}
          onBrowseOrigin={handleBrowseOrigin}
        />

        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.25rem' }}>
          <button
            type="button"
            onClick={onRandomRoot}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.45rem 0.75rem',
              fontSize: '0.88rem',
              fontWeight: 500,
              color: 'var(--ink-muted)',
              transition: 'color 140ms ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--ink-primary)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--ink-muted)')}
          >
            <Dices size={16} />
            <span>Random root</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.75rem' }}>
            Word Roots
          </h1>
          <p style={{ margin: '0.22rem 0 0', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
            {filteredRoots.length.toLocaleString()} root families ·{' '}
            <strong style={{ color: 'var(--root-accent)' }}>
              {core.roots.filter((r) => r.wordIds.some((w) => userWords[w]?.status === 'mastered' || userWords[w]?.status === 'learning')).length}
            </strong>{' '}
            explored
          </p>
        </div>

        {/* Single-Row Search + Sort Controls (fits on one row on typical phones!) */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'nowrap', alignItems: 'center', flex: '1 1 280px', maxWidth: '460px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.44rem 0.78rem',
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
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(36);
              }}
              placeholder="Search…"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.88rem', width: '100%', minWidth: 0 }}
            />
          </div>

          <select
            className="ui-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'size' | 'progress' | 'alpha')}
            aria-label="Sort roots"
            style={{ flexShrink: 0 }}
          >
            <option value="size">Most Descendants</option>
            <option value="progress">Most Illuminated</option>
            <option value="alpha">A–Z</option>
          </select>
        </div>
      </div>

      {/* Language Filter Pills — color-coded selected & unselected, constant font weight */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
        {LANG_FILTERS.map((lf) => {
          const active = langFilter === lf.code;
          const isAll = lf.code === 'all';
          const originStyle = isAll ? null : getOriginVisualStyle(lf.code, lf.label);
          return (
            <button
              key={lf.code}
              className="chip chip-clickable"
              style={
                isAll
                  ? active
                    ? {
                        background: 'var(--ink-primary)',
                        color: 'var(--bg-surface)',
                        borderColor: 'var(--ink-primary)',
                      }
                    : {
                        background: 'var(--bg-subtle)',
                        color: 'var(--ink-secondary)',
                        borderColor: 'transparent',
                      }
                  : active
                    ? {
                        background: originStyle!.fill,
                        color: '#FFFFFF',
                        borderColor: originStyle!.fill,
                      }
                    : {
                        background: originStyle!.bg,
                        color: originStyle!.color,
                        borderColor: 'transparent',
                      }
              }
              onClick={() => {
                setLangFilter(lf.code);
                setVisibleCount(36);
              }}
            >
              {lf.label}
            </button>
          );
        })}
      </div>

      {/* Root Grid or Empty State */}
      {filteredRoots.length === 0 ? (
        <div className="card" style={{ padding: '2.5rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <div className="ui-heading" style={{ fontSize: '1.2rem' }}>
            No root families match “{query}”
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)', maxWidth: '420px' }}>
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
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '0.9rem',
          }}
        >
          {filteredRoots.slice(0, visibleCount).map((r) => {
            const mastered = r.wordIds.filter((w) => userWords[w]?.status === 'mastered').length;
            const learning = r.wordIds.filter((w) => userWords[w]?.status === 'learning').length;
            const pctM = Math.round((mastered / Math.max(1, r.wordIds.length)) * 100);
            const pctL = Math.round((learning / Math.max(1, r.wordIds.length)) * 100);
            const originStyle = getOriginVisualStyle(r.lang, r.langName);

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
                  gap: '0.72rem',
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: originStyle.color }}>
                      {r.langName}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                      {r.totalWords} words
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.38rem', minHeight: '24px' }}>
                    <OriginIconCircle lang={r.lang} langName={r.langName} size={24} iconSize={18} />
                    <span
                      className="word-specimen"
                      style={{
                        fontSize: '1.46rem',
                        fontWeight: 500,
                        fontStyle: 'italic',
                        color: originStyle.color,
                        lineHeight: 1.2,
                      }}
                    >
                      {sanitizeHistoricalForm(r.form)}
                    </span>
                  </div>
                  {r.meaning && !/\broot$/i.test(r.meaning.trim()) && (
                    <div style={{ fontSize: '1.08rem', fontWeight: 500, color: 'var(--ink-primary)', marginTop: '0.32rem', lineHeight: 1.38 }}>
                      “{r.meaning}”
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                  {r.wordIds.slice(0, 5).join(', ')}
                  {r.wordIds.length > 5 ? '…' : ''}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div className="progress-track" style={{ height: '5px' }}>
                    <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                    <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>{mastered + learning} of {r.wordIds.length} explored</span>
                    <span style={{ color: originStyle.color, fontWeight: 600 }}>Explore →</span>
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
