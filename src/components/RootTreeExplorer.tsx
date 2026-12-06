import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { IndexEntry, RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, type LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { getOriginVisualStyle, OriginIconCircle } from './OriginBadge';

interface RootTreeExplorerProps {
  root: RootEntry;
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  filterQuery: string;
  onSelectWord: (wordId: string) => void;
}

interface TreeBranchNode {
  id: string;
  label: string;
  isItalicForm: boolean;
  langName: string;
  langCode?: string;
  words: IndexEntry[];
}

const COMMON_PREFIX_BUCKETS: Array<{ key: string; label: string; test: RegExp }> = [
  { key: 'con', label: 'con- / com-', test: /^(con|com|col|cor|co)(?=[a-z]{3})/ },
  { key: 'in', label: 'in- / im-', test: /^(in|im|il|ir)(?=[a-z]{3})/ },
  { key: 're', label: 're-', test: /^re(?=[a-z]{3})/ },
  { key: 'ex', label: 'ex- / e-', test: /^(ex|ef)(?=[a-z]{3})/ },
  { key: 'de', label: 'de-', test: /^de(?=[a-z]{3})/ },
  { key: 'pro', label: 'pro- / pre-', test: /^(pro|pre)(?=[a-z]{3})/ },
  { key: 'dis', label: 'dis- / di-', test: /^(dis|dif)(?=[a-z]{3})/ },
  { key: 'sub', label: 'sub- / sup-', test: /^(sub|sup|suc|suf|sur)(?=[a-z]{3})/ },
  { key: 'ad', label: 'ad- / ac- / ap-', test: /^(ad|ac|af|ag|al|ap|ar|as|at)(?=[a-z]{4})/ },
  { key: 'un', label: 'un-', test: /^un(?=[a-z]{3})/ },
  { key: 'trans', label: 'trans- / inter-', test: /^(trans|inter)(?=[a-z]{3})/ },
  { key: 'anti', label: 'anti- / auto-', test: /^(anti|auto|poly|syn|sym)(?=[a-z]{3})/ },
];

function cleanBranchForm(rawForm: string, langName: string): { label: string; isItalicForm: boolean } {
  const trimmed = rawForm.trim();
  if (/^direct\b/i.test(trimmed)) {
    return { label: 'Direct lineage', isItalicForm: false };
  }
  if (/^other\b/i.test(trimmed)) {
    return { label: 'Other derivatives', isItalicForm: false };
  }
  let stripped = trimmed;
  if (langName && stripped.toLowerCase().startsWith(langName.toLowerCase() + ' ')) {
    stripped = stripped.slice(langName.length).trim();
  }
  return {
    label: sanitizeHistoricalForm(stripped || trimmed),
    isItalicForm: true,
  };
}

function buildTreeBranches(root: RootEntry, core: LexiconCore, filterQuery: string): TreeBranchNode[] {
  const q = foldDiacritics(filterQuery.trim());
  const matchesFilter = (e: IndexEntry) =>
    !q || foldDiacritics(e.word).includes(q) || foldDiacritics(e.shortGloss).includes(q);

  // 1. Prefer real historical daughter branches from roots.json when >= 2 exist
  const histBranches: TreeBranchNode[] = [];
  const covered = new Set<string>();

  for (const b of root.branches) {
    const words = b.wordIds
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && matchesFilter(e)));
    if (words.length === 0) continue;
    for (const w of words) covered.add(w.id);
    const { label, isItalicForm } = cleanBranchForm(b.form, b.langName);
    histBranches.push({
      id: b.id,
      label,
      isItalicForm,
      langName: b.langName || root.langName,
      words,
    });
  }

  if (histBranches.length >= 2) {
    // Capture any root words not assigned to a named historical branch
    const leftover = root.wordIds
      .filter((id) => !covered.has(id))
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && matchesFilter(e)));

    histBranches.sort((a, b) => b.words.length - a.words.length);
    const top = histBranches.slice(0, 7);
    if (histBranches.length > 7) {
      const mergedWords: IndexEntry[] = [];
      for (const extra of histBranches.slice(7)) mergedWords.push(...extra.words);
      mergedWords.push(...leftover);
      if (mergedWords.length > 0) {
        top.push({
          id: 'other-branches',
          label: 'Other pathways',
          isItalicForm: false,
          langName: root.langName,
          langCode: root.lang,
          words: mergedWords,
        });
      }
    } else if (leftover.length > 0) {
      top.push({
        id: 'direct-descendants',
        label: 'Direct descendants',
        isItalicForm: false,
        langName: root.langName,
        langCode: root.lang,
        words: leftover,
      });
    }
    return top;
  }

  // 2. Single-branch root: partition by Origin pathway (if >= 2 origins exist)
  const allWords = root.wordIds
    .map((id) => core.indexMap.get(id))
    .filter((e): e is IndexEntry => Boolean(e && matchesFilter(e)));

  if (allWords.length === 0) return [];

  const byOrigin = new Map<string, IndexEntry[]>();
  for (const w of allWords) {
    const key = w.origin || 'Other';
    const arr = byOrigin.get(key) || [];
    arr.push(w);
    byOrigin.set(key, arr);
  }

  if (byOrigin.size >= 2) {
    return Array.from(byOrigin.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 6)
      .map(([originName, words]) => ({
        id: `origin:${originName}`,
        label: `${originName} pathway`,
        isItalicForm: false,
        langName: originName,
        words,
      }));
  }

  // 3. Same single origin: partition by morphological prefix clusters
  const byPrefix = new Map<string, { label: string; words: IndexEntry[] }>();
  const coreStem: IndexEntry[] = [];

  for (const w of allWords) {
    const hit = COMMON_PREFIX_BUCKETS.find((b) => b.test.test(w.word));
    if (hit) {
      const cur = byPrefix.get(hit.key) || { label: hit.label, words: [] };
      cur.words.push(w);
      byPrefix.set(hit.key, cur);
    } else {
      coreStem.push(w);
    }
  }

  const prefixGroups = Array.from(byPrefix.entries())
    .filter(([, g]) => g.words.length >= 2)
    .sort((a, b) => b[1].words.length - a[1].words.length)
    .slice(0, 5);

  // Move singletons back into coreStem
  const assignedIds = new Set(prefixGroups.flatMap(([, g]) => g.words.map((w) => w.id)));
  const remainingCore = allWords.filter((w) => !assignedIds.has(w.id));

  if (prefixGroups.length >= 2 || (prefixGroups.length === 1 && remainingCore.length > 0)) {
    const nodes: TreeBranchNode[] = [];
    if (remainingCore.length > 0) {
      nodes.push({
        id: 'stem:core',
        label: 'Core stem',
        isItalicForm: false,
        langName: root.langName,
        langCode: root.lang,
        words: remainingCore,
      });
    }
    for (const [k, g] of prefixGroups) {
      nodes.push({
        id: `prefix:${k}`,
        label: g.label,
        isItalicForm: true,
        langName: root.langName,
        langCode: root.lang,
        words: g.words,
      });
    }
    return nodes;
  }

  // 4. Fallback single branch
  return [
    {
      id: 'all-descendants',
      label: 'English descendants',
      isItalicForm: false,
      langName: root.langName,
      langCode: root.lang,
      words: allWords,
    },
  ];
}

export const RootTreeExplorer: React.FC<RootTreeExplorerProps> = ({
  root,
  core,
  userWords,
  filterQuery,
  onSelectWord,
}) => {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 780 : false
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [expandedWordLists, setExpandedWordLists] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 780px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    setCollapsedIds(new Set());
    setExpandedWordLists(new Set());
  }, [root.id]);

  const branches = useMemo(
    () => buildTreeBranches(root, core, filterQuery),
    [root, core, filterQuery]
  );

  const rootStyle = getOriginVisualStyle(root.lang, root.langName);
  const showMeaning = Boolean(root.meaning && !/\broot$/i.test(root.meaning.trim()));
  const useDesktopFan = isDesktop && branches.length >= 2 && branches.length <= 4;

  const toggleBranchCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMoreWords = (id: string) => {
    setExpandedWordLists((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (branches.length === 0) {
    return (
      <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
        No matching descendants for “{filterQuery}”.
      </div>
    );
  }

  const renderWordPills = (branch: TreeBranchNode, initialLimit: number) => {
    const showAll = expandedWordLists.has(branch.id) || Boolean(filterQuery.trim());
    const shown = showAll ? branch.words : branch.words.slice(0, initialLimit);
    const remaining = branch.words.length - shown.length;

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem', paddingTop: '0.5rem' }}>
        {shown.map((entry) => {
          const st = userWords[entry.id]?.status || 'undiscovered';
          return (
            <button
              key={entry.id}
              type="button"
              className="chip chip-clickable"
              onClick={() => onSelectWord(entry.id)}
              title={`${entry.word} (${entry.pos}) — ${entry.shortGloss}`}
              style={{ gap: '0.36rem', padding: '0.3rem 0.7rem' }}
            >
              <span className={`status-dot ${st}`} />
              <span className="word-specimen" style={{ fontSize: '0.98rem', fontWeight: 600 }}>
                {entry.word}
              </span>
            </button>
          );
        })}
        {remaining > 0 && (
          <button
            type="button"
            className="chip chip-clickable"
            onClick={() => toggleMoreWords(branch.id)}
            style={{
              fontSize: '0.8rem',
              fontWeight: 600,
              color: 'var(--accent)',
              padding: '0.3rem 0.65rem',
            }}
          >
            +{remaining} more
          </button>
        )}
        {showAll && branch.words.length > initialLimit && !filterQuery.trim() && (
          <button
            type="button"
            className="chip chip-clickable"
            onClick={() => toggleMoreWords(branch.id)}
            style={{
              fontSize: '0.8rem',
              color: 'var(--ink-muted)',
              padding: '0.3rem 0.65rem',
            }}
          >
            Show less
          </button>
        )}
      </div>
    );
  };

  // DESKTOP TOP-DOWN FAN-OUT TREE (2–4 daughter branches)
  if (useDesktopFan) {
    const n = branches.length;
    return (
      <div className="root-tree-wrap" aria-label={`Etymological tree for ${root.form}`}>
        {/* Centered Ancestor Root Node */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div
            className="root-tree-ancestor"
            style={{
              background: rootStyle.bg,
              borderColor: rootStyle.color,
            }}
          >
            <OriginIconCircle lang={root.lang} langName={root.langName} size={30} iconSize={17} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.06rem', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span
                  className="word-specimen"
                  style={{ fontSize: '1.28rem', fontWeight: 700, fontStyle: 'italic', color: rootStyle.color, lineHeight: 1.15 }}
                >
                  {sanitizeHistoricalForm(root.form)}
                </span>
                <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                  {root.langName}
                </span>
              </div>
              {showMeaning && (
                <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.3 }}>
                  “{root.meaning}”
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Crisp SVG Bezier Canopy Connecting Ancestor -> Daughter Branches */}
        <svg
          className="root-tree-canopy"
          viewBox="0 0 1000 54"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {branches.map((b, i) => {
            const xEnd = ((i + 0.5) / n) * 1000;
            const bStyle = getOriginVisualStyle(b.langCode || '', b.langName);
            return (
              <path
                key={b.id}
                d={`M 500 0 C 500 28, ${xEnd} 22, ${xEnd} 54`}
                fill="none"
                stroke={bStyle.color}
                strokeWidth="2.2"
                strokeOpacity="0.48"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Branch Columns */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
            gap: '0.75rem',
            alignItems: 'start',
          }}
        >
          {branches.map((b) => {
            const bStyle = getOriginVisualStyle(b.langCode || '', b.langName);
            const isCollapsed = collapsedIds.has(b.id);
            return (
              <div
                key={b.id}
                className="root-tree-branch-card"
                style={{ borderTop: `3px solid ${bStyle.color}` }}
              >
                <button
                  type="button"
                  onClick={() => toggleBranchCollapse(b.id)}
                  aria-expanded={!isCollapsed}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                    textAlign: 'left',
                    padding: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                    <OriginIconCircle lang={b.langCode || ''} langName={b.langName} size={24} iconSize={13} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        className={b.isItalicForm ? 'word-specimen' : 'ui-heading'}
                        style={{
                          fontSize: b.isItalicForm ? '1.08rem' : '0.94rem',
                          fontWeight: 700,
                          fontStyle: b.isItalicForm ? 'italic' : 'normal',
                          color: bStyle.color,
                          lineHeight: 1.2,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {b.label}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                        {b.langName} · {b.words.length} {b.words.length === 1 ? 'word' : 'words'}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`chevron-rot ${!isCollapsed ? 'open' : ''}`}
                    style={{ color: 'var(--ink-muted)', flexShrink: 0 }}
                  />
                </button>

                {!isCollapsed && renderWordPills(b, 10)}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // MOBILE-FIRST & MULTI-BRANCH VERTICAL SPINE TREE (Zero Horizontal Overflow at 360px!)
  return (
    <div className="root-tree-wrap" aria-label={`Etymological tree for ${root.form}`}>
      {/* Root Trunk Cap */}
      <div
        className="root-tree-ancestor"
        style={{
          background: rootStyle.bg,
          borderColor: rootStyle.color,
          width: 'fit-content',
          maxWidth: '100%',
        }}
      >
        <OriginIconCircle lang={root.lang} langName={root.langName} size={28} iconSize={16} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.04rem', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span
              className="word-specimen"
              style={{ fontSize: '1.2rem', fontWeight: 700, fontStyle: 'italic', color: rootStyle.color, lineHeight: 1.15 }}
            >
              {sanitizeHistoricalForm(root.form)}
            </span>
            <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              {root.langName}
            </span>
          </div>
          {showMeaning && (
            <span style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.3 }}>
              “{root.meaning}”
            </span>
          )}
        </div>
      </div>

      {/* Vertical Spine + Curved Elbow Branches */}
      <div className="root-tree-spine" style={{ ['--tree-trunk' as string]: rootStyle.color }}>
        {branches.map((b, idx) => {
          const bStyle = getOriginVisualStyle(b.langCode || '', b.langName);
          const isCollapsed = collapsedIds.has(b.id);
          const isLast = idx === branches.length - 1;
          return (
            <div key={b.id} className={`root-tree-spine-row ${isLast ? 'is-last' : ''}`}>
              <span className="root-tree-elbow" style={{ borderColor: bStyle.color }} aria-hidden="true" />
              <div
                className="root-tree-branch-card"
                style={{ flex: 1, minWidth: 0, borderLeft: `3px solid ${bStyle.color}` }}
              >
                <button
                  type="button"
                  onClick={() => toggleBranchCollapse(b.id)}
                  aria-expanded={!isCollapsed}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    textAlign: 'left',
                    padding: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                    <OriginIconCircle lang={b.langCode || ''} langName={b.langName} size={24} iconSize={13} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span
                          className={b.isItalicForm ? 'word-specimen' : 'ui-heading'}
                          style={{
                            fontSize: b.isItalicForm ? '1.08rem' : '0.94rem',
                            fontWeight: 700,
                            fontStyle: b.isItalicForm ? 'italic' : 'normal',
                            color: bStyle.color,
                            lineHeight: 1.2,
                          }}
                        >
                          {b.label}
                        </span>
                        <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                          {b.langName}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                      {b.words.length}
                    </span>
                    <ChevronDown
                      size={17}
                      className={`chevron-rot ${!isCollapsed ? 'open' : ''}`}
                      style={{ color: 'var(--ink-muted)' }}
                    />
                  </div>
                </button>

                {!isCollapsed && renderWordPills(b, 8)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
