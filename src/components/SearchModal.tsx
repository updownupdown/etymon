import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Clock, Dices, Search, Sparkles, X } from 'lucide-react';
import type { IndexEntry, RootEntry } from '../types/lexicon';
import type { CustomSet, UserWordRecord } from '../types/user';
import {
  foldDiacritics,
  getCachedUkIpa,
  getEntryIpa,
  loadFormulas,
  loadForms,
  loadUkIpa,
  searchLexicon,
  type FormKind,
  type LexiconCore,
  type WordFormulaTuple,
} from '../lib/lexiconStore';
import { findWordIn, FORM_KIND_TEXT, suggestWords } from '../lib/findWord';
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

const RECENT_SEARCHES_KEY = 'etymon-recent-searches-v1';
const MAX_RECENT_SEARCHES = 5;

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
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [formulas, setFormulas] = useState<Record<string, WordFormulaTuple> | null>(null);
  const [forms, setForms] = useState<Record<string, [string, FormKind]> | null>(null);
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
    loadForms().then((map) => {
      if (active) setForms(map);
    });
    if (ipaAccent === 'uk' && !ukIpaMap) {
      loadUkIpa()
        .then((map) => {
          if (active) setUkIpaMap(map);
        })
        .catch(() => {});
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [open, ipaAccent, ukIpaMap]);

  const bookmarkedSet = useMemo(() => {
    const s = new Set<string>();
    for (const cs of customSets) {
      for (const wid of cs.wordIds) s.add(wid);
    }
    return s;
  }, [customSets]);

  /** With an empty box: the words being learned, newest first, so they stay one tap away. */
  const ownWords: IndexEntry[] = useMemo(() => {
    const when = (id: string) => userWords[id]?.lastReviewedAt || userWords[id]?.addedAt || 0;
    return Object.values(userWords)
      .filter((r) => r.status === 'learning')
      .map((r) => core.indexMap.get(r.wordId))
      .filter((e): e is IndexEntry => Boolean(e))
      .sort((x, y) => when(y.id) - when(x.id))
      .slice(0, 12);
  }, [core, userWords]);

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

  const typed = query.trim();
  const isSoundQuery = /[/ˈˌəɜɪɛæʃʒθðŋɔʊɑɒ*]/.test(typed);

  /** "cajoled" leads to cajole, "colour" to color. */
  const viaForm = useMemo(
    () => (open && typed.length > 1 && !isSoundQuery && forms ? findWordIn(core, forms, typed) : null),
    [open, core, forms, typed, isSoundQuery]
  );

  const matches: IndexEntry[] = useMemo(() => {
    if (!open) return [];
    if (!typed) {
      return core.collections.dailyPool
        .slice(0, 14)
        .map((id) => core.indexMap.get(id))
        .filter((x): x is IndexEntry => Boolean(x));
    }
    const list = searchLexicon(core, typed, { limit: 24, formulas, accent: ipaAccent, ukIpa: ukIpaMap });
    if (!viaForm) return list;
    return [viaForm.entry, ...list.filter((e) => e.id !== viaForm.entry.id)];
  }, [open, core, typed, viaForm, formulas, ipaAccent, ukIpaMap]);

  /** Nearest spellings, only when nothing starts with what was typed. */
  const nearby: IndexEntry[] = useMemo(() => {
    if (!open || !core.isFullLoaded || !forms || viaForm || isSoundQuery || typed.length < 3) return [];
    const q = typed.toLowerCase();
    if (matches.some((e) => e.id.startsWith(q))) return [];
    return suggestWords(core, typed);
  }, [open, core, forms, viaForm, isSoundQuery, typed, matches]);

  const wordResults: IndexEntry[] = useMemo(() => {
    if (!nearby.length) return matches;
    const ids = new Set(nearby.map((e) => e.id));
    return [...nearby, ...matches.filter((e) => !ids.has(e.id))];
  }, [nearby, matches]);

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
  }, [query]);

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
        placeholder="Search a word, a root or a meaning"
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

  return (
    <AppModal
      open={open}
      onClose={onClose}
      ariaLabel="Search Etymon"
      headerContent={searchHeader}
      bodyPadding="0"
    >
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

        {!typed && ownWords.length > 0 && (
          <div style={{ marginBottom: '0.75rem', padding: '0.15rem 0.4rem' }}>
            <div className="eyebrow" style={{ marginBottom: '0.38rem' }}>Learning</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
              {ownWords.map((e) => (
                <button key={e.id} type="button" className="chip chip-clickable" onClick={() => handleSelectWordItem(e.id)}>
                  <span className="status-dot learning" />
                  <span className="word-specimen" style={{ fontSize: '0.98rem', fontWeight: 500 }}>{e.word}</span>
                </button>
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
            <span className="eyebrow">{!typed ? 'Suggested words' : nearby.length ? 'Did you mean' : 'Words'}</span>
            {!core.isFullLoaded && (
              <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Loading all the words…
              </span>
            )}
          </div>
          {wordResults.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              {!core.isFullLoaded ? 'Loading all the words…' : <>Nothing found for “{typed}”.</>}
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
              const formNote = idx === 0 && viaForm?.from ? `${viaForm.from}: ${FORM_KIND_TEXT[viaForm.kind ?? 'form']} ${w.word}` : null;
              return (
                <React.Fragment key={w.id}>
                {nearby.length > 0 && idx === nearby.length && (
                  <div className="eyebrow" style={{ padding: '0.6rem 0.65rem 0.35rem' }}>Other matches</div>
                )}
                <button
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
                    {formNote && (
                      <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--accent)', marginTop: '0.12rem' }}>{formNote}</div>
                    )}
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
                  {w.origin !== 'Other' && <span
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
                  </span>}
                </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </AppModal>
  );
};
