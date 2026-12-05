import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, GitBranch, History, Search, Sparkles, X } from 'lucide-react';
import type { IndexEntry, OriginBucket, RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, searchLexicon, type LexiconCore } from '../lib/lexiconStore';

interface SearchModalProps {
  open: boolean;
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  recentWords?: string[];
  onClose: () => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSurpriseMe: () => void;
}

const ORIGINS: Array<OriginBucket | 'All'> = [
  'All',
  'Latin',
  'Greek',
  'Germanic',
  'French',
  'Norse',
  'Arabic',
  'Sanskrit',
];

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  core,
  userWords,
  recentWords = [],
  onClose,
  onSelectWord,
  onSelectRoot,
  onSurpriseMe,
}) => {
  const [query, setQuery] = useState('');
  const [origin, setOrigin] = useState<OriginBucket | 'All'>('All');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const wordResults: IndexEntry[] = useMemo(() => {
    if (!open) return [];
    if (!query.trim() && origin === 'All') {
      // Show curated engaging words when search is empty
      return core.collections.dailyPool
        .slice(0, 12)
        .map((id) => core.indexMap.get(id))
        .filter((x): x is IndexEntry => Boolean(x));
    }
    return searchLexicon(core, query, { origin, limit: 24 });
  }, [open, core, query, origin]);

  const rootResults: RootEntry[] = useMemo(() => {
    if (!open || !query.trim()) return [];
    const q = foldDiacritics(query.trim());
    const out: RootEntry[] = [];
    for (const r of core.roots) {
      if (
        foldDiacritics(r.form).includes(q) ||
        foldDiacritics(r.meaning).includes(q) ||
        foldDiacritics(r.langName).includes(q)
      ) {
        out.push(r);
        if (out.length >= 4) break;
      }
    }
    return out;
  }, [open, core, query]);

  const totalItems = rootResults.length + wordResults.length;

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, origin]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => (totalItems > 0 ? (prev + 1) % totalItems : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => (totalItems > 0 ? (prev - 1 + totalItems) % totalItems : 0));
    } else if (e.key === 'Enter' && totalItems > 0) {
      e.preventDefault();
      if (selectedIdx < rootResults.length) {
        onSelectRoot(rootResults[selectedIdx].id);
        onClose();
      } else {
        const w = wordResults[selectedIdx - rootResults.length];
        if (w) {
          onSelectWord(w.id);
          onClose();
        }
      }
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="search-modal" role="dialog" aria-modal="true" aria-label="Search Etyma">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.7rem',
            padding: '0.95rem 1.15rem',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={19} style={{ color: 'var(--accent-terra)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search 28,000+ words, roots (*spek-), meanings, or /IPA/..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: '0.98rem',
              color: 'var(--ink-primary)',
            }}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              style={{ color: 'var(--ink-muted)', padding: '0.2rem' }}
            >
              <X size={16} />
            </button>
          )}
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onSurpriseMe();
              onClose();
            }}
            title="Jump to a random fascinating word"
          >
            <Dices size={14} />
            Surprise
          </button>
        </div>

        {/* Origin Filters */}
        <div
          style={{
            display: 'flex',
            gap: '0.35rem',
            padding: '0.6rem 1.15rem',
            overflowX: 'auto',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-subtle)',
          }}
        >
          {ORIGINS.map((o) => (
            <button
              key={o}
              className={`chip ${origin === o ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => setOrigin(o)}
              style={{ flexShrink: 0 }}
            >
              {o}
            </button>
          ))}
        </div>

        {/* Results */}
        <div style={{ maxHeight: '56vh', overflowY: 'auto', padding: '0.5rem' }}>
          {!query.trim() && origin === 'All' && recentWords.length > 0 && (
            <div style={{ marginBottom: '0.65rem', padding: '0.2rem 0.55rem 0.45rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.45rem' }}>
                <History size={12} /> History
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {recentWords.slice(0, 8).map((wid) => (
                  <button
                    key={wid}
                    className="chip chip-clickable"
                    onClick={() => {
                      onSelectWord(wid);
                      onClose();
                    }}
                    style={{ padding: '0.24rem 0.68rem' }}
                  >
                    <span className={`status-dot ${userWords[wid]?.status || 'undiscovered'}`} />
                    <span className="word-specimen" style={{ fontSize: '0.98rem', fontWeight: 500 }}>
                      {wid}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {rootResults.length > 0 && (
            <div style={{ marginBottom: '0.4rem' }}>
              <div className="eyebrow" style={{ padding: '0.35rem 0.65rem' }}>
                Matching Roots
              </div>
              {rootResults.map((r, i) => {
                const active = selectedIdx === i;
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      onSelectRoot(r.id);
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIdx(i)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.6rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      background: active ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.38rem', flexWrap: 'wrap' }}>
                        <GitBranch size={13} style={{ color: 'var(--accent)', alignSelf: 'center' }} />
                        <span className="word-specimen" style={{ fontWeight: 700, fontStyle: 'italic', fontSize: '1.1rem', color: 'var(--accent)' }}>
                          {r.form}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                          {r.langName}
                        </span>
                      </span>
                      <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '0.1rem' }}>
                        “{r.meaning}”
                      </div>
                    </div>
                    <span className="chip" style={{ flexShrink: 0 }}>
                      <Sparkles size={12} /> {r.totalWords} words
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <div className="eyebrow" style={{ padding: '0.35rem 0.65rem' }}>
              {query.trim() || origin !== 'All' ? `Words (${wordResults.length})` : 'Suggested Words'}
            </div>
            {wordResults.length === 0 ? (
              <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
                No matching words found. Try searching a root like <code>*spek-</code>, an IPA phoneme like <code>/ʃəs/</code>, or a broader origin filter.
              </div>
            ) : (
              wordResults.map((w, idx) => {
                const flatIdx = rootResults.length + idx;
                const active = selectedIdx === flatIdx;
                const status = userWords[w.id]?.status || 'undiscovered';
                return (
                  <button
                    key={w.id}
                    onClick={() => {
                      onSelectWord(w.id);
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIdx(flatIdx)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.62rem 0.75rem',
                      borderRadius: 'var(--radius-md)',
                      background: active ? 'var(--bg-subtle)' : 'transparent',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <span className={`status-dot ${status}`} />
                        <span className="serif" style={{ fontWeight: 600, fontSize: '1.16rem', color: 'var(--ink-primary)' }}>
                          {w.word}
                        </span>
                        <span style={{ fontSize: '0.84rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                          {w.pos}
                        </span>
                        {w.ipa && (
                          <span className="mono-ipa" style={{ fontSize: '0.88rem', color: 'var(--accent-teal)' }}>
                            {w.ipa}
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: '0.9rem',
                          color: 'var(--ink-secondary)',
                          marginTop: '0.18rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {w.shortGloss}
                      </div>
                    </div>
                    <span className="chip" style={{ flexShrink: 0, fontSize: '0.8rem' }}>
                      {w.origin}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
