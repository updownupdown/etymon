import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Dices, GitFork, GraduationCap, LayoutGrid, Search, Sparkles } from 'lucide-react';
import type { RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, type LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { PieNotationHelper } from './PieNotationHelper';
import { OriginIconCircle, getOriginVisualStyle } from './OriginBadge';
import { RootTreeExplorer } from './RootTreeExplorer';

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

  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [wordLimit, setWordLimit] = useState<number>(24);
  const [rootWordFilter, setRootWordFilter] = useState('');
  const [detailViewMode, setDetailViewMode] = useState<'list' | 'tree'>('list');

  useEffect(() => {
    setSelectedBranchId('all');
    setWordLimit(24);
    setRootWordFilter('');
  }, [selectedRootId]);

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
    const pctM = Math.round((mastered.length / Math.max(1, activeRoot.wordIds.length)) * 100);
    const pctL = Math.round((learning.length / Math.max(1, activeRoot.wordIds.length)) * 100);

    const validBranches = activeRoot.branches
      .map((b) => ({
        ...b,
        validWords: b.wordIds.filter((id) => core.indexMap.has(id)),
      }))
      .filter((b) => b.validWords.length > 0);

    const activeBranch =
      selectedBranchId === 'all'
        ? null
        : validBranches.find((b) => b.id === selectedBranchId) || null;

    const baseWordIds = activeBranch
      ? activeBranch.validWords
      : activeRoot.wordIds.filter((id) => core.indexMap.has(id));

    const q = foldDiacritics(rootWordFilter.trim());
    const displayedWordIds = q
      ? baseWordIds.filter((wid) => {
          const idx = core.indexMap.get(wid);
          return idx && (foldDiacritics(idx.word).includes(q) || foldDiacritics(idx.shortGloss).includes(q));
        })
      : baseWordIds;

    return (
      <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <div className="segmented-bar" role="tablist" aria-label="Root view mode">
            <button
              type="button"
              role="tab"
              aria-selected={detailViewMode === 'list'}
              className={`segmented-btn ${detailViewMode === 'list' ? 'active' : ''}`}
              onClick={() => setDetailViewMode('list')}
            >
              <LayoutGrid size={14} /> List
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={detailViewMode === 'tree'}
              className={`segmented-btn ${detailViewMode === 'tree' ? 'active' : ''}`}
              onClick={() => setDetailViewMode('tree')}
            >
              <GitFork size={14} /> Tree
            </button>
          </div>

          <button className="btn btn-primary btn-sm" onClick={() => onPracticeRoot(activeRoot)}>
            <GraduationCap size={15} /> Practice this root
          </button>
        </div>

        {/* Unified Compact Root Header + Branch Filter + Scannable Word Grid / Visual Tree */}
        <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1.05rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <OriginIconCircle lang={activeRoot.lang} langName={activeRoot.langName} size={38} iconSize={22} />
              <h1
                className="word-specimen"
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.9rem, 4vw, 2.5rem)',
                  fontWeight: 700,
                  fontStyle: 'italic',
                  color: getOriginVisualStyle(activeRoot.lang, activeRoot.langName).color,
                  lineHeight: 1.2,
                }}
              >
                {sanitizeHistoricalForm(activeRoot.form)}
              </h1>
              <PieNotationHelper form={sanitizeHistoricalForm(activeRoot.form)} lang={activeRoot.lang} />
              {activeRoot.meaning && !/\broot$/i.test(activeRoot.meaning.trim()) && (
                <span style={{ fontSize: '1.14rem', fontWeight: 500, color: 'var(--ink-primary)' }}>
                  “{activeRoot.meaning}”
                </span>
              )}
              <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                {activeRoot.langName}
              </span>
            </div>

            <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
              <strong style={{ color: 'var(--accent-sage)' }}>{mastered.length}</strong> mastered ·{' '}
              <strong style={{ color: 'var(--accent-amber)' }}>{learning.length}</strong> learning ·{' '}
              <strong>{activeRoot.totalWords}</strong> words
            </div>
          </div>

          <div className="progress-track" style={{ height: '6px' }}>
            <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
            <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
          </div>

          {((detailViewMode === 'list' && validBranches.length > 1) || activeRoot.wordIds.length > 18) && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.15rem' }}>
              {detailViewMode === 'list' && validBranches.length > 1 ? (
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    className={`chip ${selectedBranchId === 'all' ? 'chip-active' : 'chip-clickable'}`}
                    onClick={() => {
                      setSelectedBranchId('all');
                      setWordLimit(24);
                    }}
                  >
                    All ({activeRoot.wordIds.length})
                  </button>
                  {validBranches.slice(0, 8).map((b) => (
                    <button
                      key={b.id}
                      className={`chip ${selectedBranchId === b.id ? 'chip-active' : 'chip-clickable'}`}
                      onClick={() => {
                        setSelectedBranchId(b.id);
                        setWordLimit(24);
                      }}
                    >
                      <span>{sanitizeHistoricalForm(b.form)}</span>
                      <span style={{ fontSize: '0.76rem', opacity: 0.78 }}>{b.validWords.length}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                  Tap any branch to expand or collapse · tap a word to open
                </span>
              )}

              {activeRoot.wordIds.length > 18 && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.34rem 0.75rem',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-strong)',
                    minWidth: '150px',
                    flex: '1 1 160px',
                    maxWidth: '240px',
                  }}
                >
                  <Search size={14} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                  <input
                    value={rootWordFilter}
                    onChange={(e) => setRootWordFilter(e.target.value)}
                    placeholder="Filter words…"
                    style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.84rem', width: '100%' }}
                  />
                </div>
              )}
            </div>
          )}

          {detailViewMode === 'tree' ? (
            <RootTreeExplorer
              root={activeRoot}
              core={core}
              userWords={userWords}
              filterQuery={rootWordFilter}
              onSelectWord={onSelectWord}
            />
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
                  gap: '0.58rem',
                }}
              >
                {displayedWordIds.slice(0, wordLimit).map((wid) => {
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
                        padding: '0.68rem 0.85rem',
                        borderRadius: 'var(--radius-md)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.18rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.35rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', minWidth: 0 }}>
                          <span className={`status-dot ${st}`} />
                          <span className="word-specimen" style={{ fontWeight: 600, fontSize: '1.12rem' }}>{idx.word}</span>
                        </span>
                        <span style={{ fontSize: '0.76rem', fontStyle: 'italic', color: 'var(--ink-muted)', flexShrink: 0 }}>
                          {idx.pos}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--ink-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {idx.shortGloss}
                      </div>
                    </button>
                  );
                })}
              </div>

              {wordLimit < displayedWordIds.length && (
                <div style={{ textAlign: 'center', paddingTop: '0.2rem' }}>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setWordLimit((n) => n + 24)}
                  >
                    <ChevronDown size={15} />
                    Show more ({displayedWordIds.length - wordLimit} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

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

      {/* Language Filter Pills — consistent font weight prevents 1px shift on click */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
        {LANG_FILTERS.map((lf) => {
          const active = langFilter === lf.code;
          return (
            <button
              key={lf.code}
              className="chip chip-clickable"
              style={
                active
                  ? {
                      background: 'var(--root-accent)',
                      color: 'var(--root-ink)',
                      borderColor: 'var(--root-accent)',
                    }
                  : undefined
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
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                      {r.langName}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                      {r.totalWords} words
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginTop: '0.38rem', minHeight: '32px' }}>
                    <OriginIconCircle lang={r.lang} langName={r.langName} size={32} iconSize={18} />
                    <span
                      className="word-specimen"
                      style={{
                        fontSize: '1.46rem',
                        fontWeight: 700,
                        fontStyle: 'italic',
                        color: getOriginVisualStyle(r.lang, r.langName).color,
                        lineHeight: 1.25,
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
                    <span style={{ color: getOriginVisualStyle(r.lang, r.langName).color, fontWeight: 600 }}>Explore →</span>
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
