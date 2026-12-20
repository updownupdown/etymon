import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Brain, CheckCircle2, Clock, Dices, Search, Sparkles, X } from 'lucide-react';
import type { IndexEntry, OriginBucket, RootEntry } from '../types/lexicon';
import type { CustomSet, UserWordRecord } from '../types/user';
import {
  foldDiacritics,
  getCachedUkIpa,
  getEntryIpa,
  loadDoublets,
  loadFormulas,
  loadUkIpa,
  searchLexicon,
  type LexiconCore,
  type WordFormulaTuple,
} from '../lib/lexiconStore';
import { AppModal } from './AppModal';
import { OriginIconCircle, getOriginVisualStyle } from './OriginBadge';

interface SearchModalProps {
  open: boolean;
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  customSets: CustomSet[];
  ipaAccent?: 'us' | 'uk';
  onClose: () => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSurpriseMe: () => void;
}

type LibraryScope = 'all' | 'bookmarked' | 'learning' | 'mastered';
type FeatureFilter = 'none' | 'doublet' | 'lit' | 'usuk';

function stripIpaBrackets(s: string): string {
  return s.trim().replace(/^[/[]|[/\]]$/g, '').replace(/\u0361|\u035c/g, '').replace(/\s+/g, '');
}

const RECENT_SEARCHES_KEY = 'etymon-recent-searches-v1';
const MAX_RECENT_SEARCHES = 5;

const ORIGINS: Array<OriginBucket | 'All'> = [
  'All',
  'Latin',
  'Greek',
  'Germanic',
  'French',
  'Norse',
  'Arabic',
  'Sanskrit',
  'Other',
];

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]) {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // Ignore private-browsing / storage quota errors
  }
}

/**
 * Diacritic-aware substring highlighter so queries like "spek", "perspic", or "/dʒ/"
 * visually spotlight the matched span inside headwords, roots, IPA, and glosses.
 */
const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const cleanQ = query.trim().replace(/^[/[*]+|[/\]]+$/g, '');
  const needle = foldDiacritics(cleanQ);
  if (!needle || needle.length < 2) return <>{text}</>;

  // Build index map from folded characters back to original string indices
  const foldedChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!;
    const step = cp > 0xffff ? 2 : 1;
    const ch = text.slice(i, i + step);
    const f = foldDiacritics(ch);
    for (const fc of f) {
      foldedChars.push(fc);
      origStarts.push(i);
      origEnds.push(i + step);
    }
    i += step;
  }

  const foldedText = foldedChars.join('');
  const matchAt = foldedText.indexOf(needle);
  if (matchAt === -1) return <>{text}</>;

  const start = origStarts[matchAt];
  const end = origEnds[matchAt + needle.length - 1];
  if (start === undefined || end === undefined || start >= end) return <>{text}</>;

  return (
    <>
      {text.slice(0, start)}
      <mark className="search-mark">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
};

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  core,
  userWords,
  customSets,
  ipaAccent = 'us',
  onClose,
  onSelectWord,
  onSelectRoot,
  onSurpriseMe,
}) => {
  const [query, setQuery] = useState('');
  const [origin, setOrigin] = useState<OriginBucket | 'All'>('All');
  const [scope, setScope] = useState<LibraryScope>('all');
  const [featureFilter, setFeatureFilter] = useState<FeatureFilter>('none');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [formulas, setFormulas] = useState<Record<string, WordFormulaTuple> | null>(null);
  const [doubletSet, setDoubletSet] = useState<Set<string> | null>(null);
  const [ukIpaMap, setUkIpaMap] = useState<Record<string, string> | null>(() => getCachedUkIpa());
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedIdx(0);
    setRecentSearches(loadRecentSearches());
    let active = true;
    loadFormulas()
      .then((map) => {
        if (active) setFormulas(map);
      })
      .catch(() => {});
    if ((ipaAccent === 'uk' || featureFilter === 'usuk') && !ukIpaMap) {
      loadUkIpa()
        .then((map) => {
          if (active) setUkIpaMap(map);
        })
        .catch(() => {});
    }
    if (featureFilter === 'doublet' && !doubletSet) {
      loadDoublets()
        .then((list) => {
          if (!active) return;
          const set = new Set<string>();
          for (const pair of list) {
            set.add(pair.left.toLowerCase());
            set.add(pair.right.toLowerCase());
          }
          setDoubletSet(set);
        })
        .catch(() => {});
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [open, ipaAccent, ukIpaMap, featureFilter, doubletSet]);

  const bookmarkedSet = useMemo(() => {
    const s = new Set<string>();
    for (const cs of customSets) {
      for (const wid of cs.wordIds) s.add(wid);
    }
    return s;
  }, [customSets]);

  const scopeCounts = useMemo(() => {
    let learning = 0;
    let mastered = 0;
    for (const rec of Object.values(userWords)) {
      if (rec.status === 'learning') learning++;
      else if (rec.status === 'mastered') mastered++;
    }
    return {
      bookmarked: bookmarkedSet.size,
      learning,
      mastered,
    };
  }, [bookmarkedSet, userWords]);

  const recordSearch = (term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    setRecentSearches((prev) => {
      const next = [cleaned, ...prev.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(
        0,
        MAX_RECENT_SEARCHES
      );
      saveRecentSearches(next);
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((x) => x !== term);
      saveRecentSearches(next);
      return next;
    });
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    saveRecentSearches([]);
  };

  const wordResults: IndexEntry[] = useMemo(() => {
    if (!open) return [];

    const matchesFeature = (e: IndexEntry): boolean => {
      if (featureFilter === 'none') return true;
      if (featureFilter === 'doublet') {
        if (!doubletSet) return false;
        return doubletSet.has(e.id.toLowerCase()) || doubletSet.has(e.word.toLowerCase());
      }
      if (featureFilter === 'lit') {
        if (!formulas) return false;
        return Boolean(formulas[e.id]?.[0] || formulas[e.word.toLowerCase()]?.[0]);
      }
      if (featureFilter === 'usuk') {
        if (!ukIpaMap || !e.ipa) return false;
        const uk = ukIpaMap[e.id] || ukIpaMap[e.word.toLowerCase()];
        if (!uk) return false;
        return stripIpaBrackets(e.ipa) !== stripIpaBrackets(uk);
      }
      return true;
    };

    // When filtering by Bookmarked / Learning / Mastered, search across the user's vocabulary
    if (scope !== 'all') {
      const matchesScope = (e: IndexEntry) => {
        if (origin !== 'All' && e.origin !== origin) return false;
        if (!matchesFeature(e)) return false;
        if (scope === 'bookmarked') return bookmarkedSet.has(e.id);
        if (scope === 'learning') return userWords[e.id]?.status === 'learning';
        return userWords[e.id]?.status === 'mastered';
      };

      const q = query.trim().toLowerCase();
      const qFolded = foldDiacritics(q);
      const qStripped = q.replace(/^[/[]|[/\]]$/g, '');

      const pool: IndexEntry[] = [];
      for (const e of core.index) {
        if (!matchesScope(e)) continue;
        if (!q) {
          pool.push(e);
          continue;
        }
        const w = e.word.toLowerCase();
        const lit = formulas?.[e.id]?.[0];
        const targetIpa = getEntryIpa(e, ipaAccent, ukIpaMap);
        if (
          w.includes(q) ||
          (qStripped && (targetIpa.toLowerCase().includes(qStripped) || e.ipa.toLowerCase().includes(qStripped))) ||
          (lit && qFolded.length >= 3 && foldDiacritics(lit).includes(qFolded)) ||
          e.shortGloss.toLowerCase().includes(q) ||
          e.rootIds.some((r) => r.toLowerCase().includes(q) || foldDiacritics(r).includes(qFolded))
        ) {
          pool.push(e);
        }
      }

      if (q) {
        pool.sort((a, b) => {
          const aw = a.word.toLowerCase();
          const bw = b.word.toLowerCase();
          const aScore = aw === q ? 0 : aw.startsWith(q) ? 1 : aw.includes(q) ? 2 : 3;
          const bScore = bw === q ? 0 : bw.startsWith(q) ? 1 : bw.includes(q) ? 2 : 3;
          if (aScore !== bScore) return aScore - bScore;
          return aw.localeCompare(bw);
        });
      } else {
        pool.sort((a, b) => {
          const ta = userWords[a.id]?.lastReviewedAt || userWords[a.id]?.addedAt || 0;
          const tb = userWords[b.id]?.lastReviewedAt || userWords[b.id]?.addedAt || 0;
          if (tb !== ta) return tb - ta;
          return a.word.localeCompare(b.word);
        });
      }

      return pool.slice(0, 32);
    }

    if (featureFilter !== 'none' && !query.trim()) {
      const pool: IndexEntry[] = [];
      for (const e of core.index) {
        if (origin !== 'All' && e.origin !== origin) continue;
        if (!matchesFeature(e)) continue;
        pool.push(e);
        if (pool.length >= 60) break;
      }
      return pool.slice(0, 32);
    }

    if (!query.trim() && origin === 'All') {
      return core.collections.dailyPool
        .slice(0, 14)
        .map((id) => core.indexMap.get(id))
        .filter((x): x is IndexEntry => Boolean(x));
    }
    const base = searchLexicon(core, query, { origin, limit: featureFilter === 'none' ? 24 : 160, formulas, accent: ipaAccent, ukIpa: ukIpaMap });
    return featureFilter === 'none' ? base : base.filter(matchesFeature).slice(0, 32);
  }, [open, core, query, origin, scope, featureFilter, doubletSet, bookmarkedSet, userWords, formulas, ipaAccent, ukIpaMap]);

  const rootResults: RootEntry[] = useMemo(() => {
    if (!open || !query.trim() || scope !== 'all') return [];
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
  }, [open, core, query, scope]);

  const totalItems = rootResults.length + wordResults.length;

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, origin, scope, featureFilter]);

  useEffect(() => {
    if (!open) return;
    const activeEl = resultsRef.current?.querySelector(`[data-search-idx="${selectedIdx}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [open, selectedIdx]);

  const handleSelectRootItem = (rootId: string) => {
    recordSearch(query);
    onSelectRoot(rootId);
    onClose();
  };

  const handleSelectWordItem = (wordId: string) => {
    recordSearch(query);
    onSelectWord(wordId);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => (totalItems > 0 ? (prev + 1) % totalItems : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => (totalItems > 0 ? (prev - 1 + totalItems) % totalItems : 0));
    } else if (e.key === 'Enter' && totalItems > 0) {
      e.preventDefault();
      if (selectedIdx < rootResults.length) {
        handleSelectRootItem(rootResults[selectedIdx].id);
      } else {
        const w = wordResults[selectedIdx - rootResults.length];
        if (w) {
          handleSelectWordItem(w.id);
        }
      }
    }
  };

  const searchHeader = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', width: '100%' }}>
      <Search size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search words, roots (*spek-), literal meanings, or /IPA/…"
        style={{
          flex: 1,
          minWidth: 0,
          border: 'none',
          outline: 'none',
          background: 'transparent',
          fontSize: '0.98rem',
          color: 'var(--ink-primary)',
        }}
      />
      {query && (
        <button
          className="bare-icon-btn"
          onClick={() => {
            setQuery('');
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      )}
      <button
        className="bare-icon-btn"
        onClick={() => {
          onSurpriseMe();
          onClose();
        }}
        title="Random word"
        aria-label="Jump to random word"
      >
        <Dices size={18} />
      </button>
    </div>
  );

  const scopeHeading =
    scope === 'bookmarked'
      ? `Bookmarked (${wordResults.length})`
      : scope === 'learning'
        ? `Learning (${wordResults.length})`
        : scope === 'mastered'
          ? `Mastered (${wordResults.length})`
          : query.trim() || origin !== 'All' || featureFilter !== 'none'
            ? `Words (${wordResults.length})`
            : 'Suggested Words';

  return (
    <AppModal
      open={open}
      onClose={onClose}
      ariaLabel="Search Etymon"
      headerContent={searchHeader}
      bodyPadding="0"
    >
      {/* Library Scope + Origin Filters */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          padding: '0.68rem 1.25rem',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-subtle)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}>
          <button
            type="button"
            className={`chip ${scope === 'all' ? 'chip-active' : 'chip-clickable'}`}
            onClick={() => setScope('all')}
          >
            All words
          </button>
          <button
            type="button"
            className={`chip ${scope === 'bookmarked' ? 'chip-active' : 'chip-clickable'}`}
            onClick={() => setScope((s) => (s === 'bookmarked' ? 'all' : 'bookmarked'))}
          >
            <Bookmark size={12} /> Bookmarked
            {scopeCounts.bookmarked > 0 && <span style={{ opacity: 0.78 }}>{scopeCounts.bookmarked}</span>}
          </button>
          <button
            type="button"
            className={`chip ${scope === 'learning' ? 'chip-active' : 'chip-clickable'}`}
            onClick={() => setScope((s) => (s === 'learning' ? 'all' : 'learning'))}
          >
            <Brain size={12} /> Learning
            {scopeCounts.learning > 0 && <span style={{ opacity: 0.78 }}>{scopeCounts.learning}</span>}
          </button>
          {scopeCounts.mastered > 0 && (
            <button
              type="button"
              className={`chip ${scope === 'mastered' ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => setScope((s) => (s === 'mastered' ? 'all' : 'mastered'))}
            >
              <CheckCircle2 size={12} /> Mastered
              <span style={{ opacity: 0.78 }}>{scopeCounts.mastered}</span>
            </button>
          )}
          <span style={{ width: '1px', height: '16px', background: 'var(--border-subtle)', margin: '0 0.12rem' }} aria-hidden="true" />
          {(
            [
              ['doublet', 'Has Doublet'],
              ['lit', 'Has LIT.'],
              ['usuk', 'US ≠ UK'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip ${featureFilter === key ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => setFeatureFilter((cur) => (cur === key ? 'none' : key))}
              style={{ fontSize: '0.78rem', padding: '0.24rem 0.62rem' }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
          {ORIGINS.map((o) => (
            <button
              key={o}
              type="button"
              className={`chip ${origin === o ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => setOrigin(o)}
              style={{ fontSize: '0.78rem', padding: '0.24rem 0.65rem' }}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div ref={resultsRef} style={{ padding: '0.65rem 0.9rem 1.25rem', maxWidth: '860px', margin: '0 auto' }}>
        {/* Recent Searches (shown when query is empty) */}
        {!query.trim() && recentSearches.length > 0 && (
          <div style={{ marginBottom: '0.75rem', padding: '0.15rem 0.4rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
                marginBottom: '0.38rem',
              }}
            >
              <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <Clock size={11} /> Recent Searches
              </span>
              <button
                type="button"
                onClick={clearRecentSearches}
                style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)' }}
              >
                Clear
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
              {recentSearches.map((term) => (
                <span
                  key={term}
                  className="chip"
                  style={{ padding: '0.22rem 0.32rem 0.22rem 0.68rem', gap: '0.25rem' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    style={{ fontSize: '0.84rem', color: 'var(--ink-primary)', padding: 0 }}
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    className="bare-icon-btn"
                    onClick={() => removeRecentSearch(term)}
                    aria-label={`Remove "${term}" from recent searches`}
                    style={{ padding: '0.16rem', color: 'var(--ink-muted)' }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {rootResults.length > 0 && (
          <div style={{ marginBottom: '0.55rem' }}>
            <div className="eyebrow" style={{ padding: '0.35rem 0.65rem', color: 'var(--root-accent)' }}>
              Matching Roots
            </div>
            {rootResults.map((r, i) => {
              const active = selectedIdx === i;
              return (
                <button
                  key={r.id}
                  data-search-idx={i}
                  onClick={() => handleSelectRootItem(r.id)}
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
                    background: active ? 'var(--root-soft)' : 'transparent',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <OriginIconCircle lang={r.lang} langName={r.langName} size={24} iconSize={18} />
                      <span
                        className="word-specimen"
                        style={{
                          fontWeight: 500,
                          fontStyle: 'italic',
                          fontSize: '1.1rem',
                          color: getOriginVisualStyle(r.lang, r.langName).color,
                        }}
                      >
                        <HighlightedText text={r.form} query={query} />
                      </span>
                      <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        <HighlightedText text={r.langName} query={query} />
                      </span>
                    </span>
                    {r.meaning && !/\broot$/i.test(r.meaning.trim()) && (
                      <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: '0.16rem' }}>
                        “<HighlightedText text={r.meaning} query={query} />”
                      </div>
                    )}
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
              padding: '0.35rem 0.65rem',
            }}
          >
            <span className="eyebrow">{scopeHeading}</span>
            {!core.isFullLoaded && (
              <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Loading full 28,000-word index…
              </span>
            )}
          </div>
          {wordResults.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              {!core.isFullLoaded ? (
                'Loading full 28,000-word lexicon…'
              ) : scope === 'bookmarked' && scopeCounts.bookmarked === 0 ? (
                'No bookmarked words yet — tap the bookmark icon on any word to save it to a custom set.'
              ) : scope === 'learning' && scopeCounts.learning === 0 ? (
                'No words currently in Learning — start a Practice session or mark a word to track it here.'
              ) : (
                <>
                  No matching words found. Try searching a root like <code>*spek-</code>, an IPA phoneme like{' '}
                  <code>/ʃəs/</code>, or a broader filter.
                </>
              )}
            </div>
          ) : (
            wordResults.map((w, idx) => {
              const flatIdx = rootResults.length + idx;
              const active = selectedIdx === flatIdx;
              const status = userWords[w.id]?.status || 'undiscovered';
              const isBookmarked = bookmarkedSet.has(w.id);
              const qFolded = foldDiacritics(query.trim());
              const rawLit = formulas?.[w.id]?.[0];
              const showLitMatch = Boolean(rawLit && qFolded.length >= 3 && foldDiacritics(rawLit).includes(qFolded));
              const displayIpa = getEntryIpa(w, ipaAccent, ukIpaMap);
              return (
                <button
                  key={w.id}
                  data-search-idx={flatIdx}
                  onClick={() => handleSelectWordItem(w.id)}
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
                      <span className="word-specimen" style={{ fontWeight: 600, fontSize: '1.16rem', color: 'var(--ink-primary)' }}>
                        <HighlightedText text={w.word} query={query} />
                      </span>
                      {isBookmarked && (
                        <Bookmark
                          size={12}
                          fill="currentColor"
                          style={{ color: 'var(--accent)', alignSelf: 'center', flexShrink: 0 }}
                          aria-label="Bookmarked"
                        />
                      )}
                      <span style={{ fontSize: '0.84rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                        {w.pos}
                      </span>
                      {displayIpa && (
                        <span className="mono-ipa" style={{ fontSize: '0.88rem', color: 'var(--ipa-accent)' }}>
                          <HighlightedText text={displayIpa} query={query} />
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
                      {showLitMatch && rawLit && (
                        <span style={{ marginRight: '0.45rem' }}>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 700,
                              letterSpacing: '0.07em',
                              color: 'var(--accent)',
                              marginRight: '0.28rem',
                            }}
                          >
                            LIT.
                          </span>
                          <span className="word-specimen" style={{ fontStyle: 'italic', color: 'var(--ink-primary)' }}>
                            “<HighlightedText text={rawLit} query={query} />”
                          </span>
                          <span style={{ margin: '0 0.32rem', color: 'var(--ink-muted)' }}>→</span>
                        </span>
                      )}
                      <HighlightedText text={w.shortGloss} query={query} />
                    </div>
                  </div>
                  <span
                    className="chip"
                    style={{
                      flexShrink: 0,
                      fontSize: '0.8rem',
                      color: getOriginVisualStyle('', w.origin).color,
                      background: getOriginVisualStyle('', w.origin).bg,
                      borderColor: 'transparent',
                    }}
                  >
                    {w.origin}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </AppModal>
  );
};
