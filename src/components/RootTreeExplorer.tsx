import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpLeft, Search } from 'lucide-react';
import type { IndexEntry, RootEntry } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { foldDiacritics, loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { PieNotationHelper } from './PieNotationHelper';
import { getOriginVisualStyle, OriginIconCircle } from './OriginBadge';

interface RootTreeExplorerProps {
  root: RootEntry;
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
  onBrowseOrigin: (langCode: string) => void;
}

interface TreeBranchNode {
  id: string;
  label: string;
  rawForm?: string;
  meaning?: string;
  isItalicForm: boolean;
  langName: string;
  langCode?: string;
  words: IndexEntry[];
}

function tidyBranchGloss(raw: string): string {
  let s = raw.trim().replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
  if (s.length > 68 && s.includes(';')) {
    s = s.split(';')[0].trim();
  }
  return s;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

  const histBranches: TreeBranchNode[] = [];
  const covered = new Set<string>();

  const rootMeaningByForm = new Map<string, string>();
  for (const r of core.roots) {
    if (r.meaning && !/\broot$/i.test(r.meaning.trim())) {
      const m = tidyBranchGloss(r.meaning);
      rootMeaningByForm.set(`${foldDiacritics(r.langName)} ${foldDiacritics(r.form)}`, m);
      if (!rootMeaningByForm.has(foldDiacritics(r.form))) {
        rootMeaningByForm.set(foldDiacritics(r.form), m);
      }
    }
  }

  for (const b of root.branches) {
    const words = b.wordIds
      .map((id) => core.indexMap.get(id))
      .filter((e): e is IndexEntry => Boolean(e && matchesFilter(e)));
    if (words.length === 0) continue;
    for (const w of words) covered.add(w.id);
    const { label, isItalicForm } = cleanBranchForm(b.form, b.langName);
    const resolvedMeaning =
      (b.meaning && tidyBranchGloss(b.meaning)) ||
      (isItalicForm
        ? rootMeaningByForm.get(`${foldDiacritics(b.langName || root.langName)} ${foldDiacritics(label)}`) ||
          rootMeaningByForm.get(foldDiacritics(label))
        : undefined);
    histBranches.push({
      id: b.id,
      label,
      rawForm: b.form,
      meaning: resolvedMeaning,
      isItalicForm,
      langName: b.langName || root.langName,
      words,
    });
  }

  if (histBranches.length >= 2) {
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

  const byPrefix = new Map<string, { label: string; words: IndexEntry[] }>();
  for (const w of allWords) {
    const hit = COMMON_PREFIX_BUCKETS.find((b) => b.test.test(w.word));
    if (hit) {
      const cur = byPrefix.get(hit.key) || { label: hit.label, words: [] };
      cur.words.push(w);
      byPrefix.set(hit.key, cur);
    }
  }

  const prefixGroups = Array.from(byPrefix.entries())
    .filter(([, g]) => g.words.length >= 2)
    .sort((a, b) => b[1].words.length - a[1].words.length)
    .slice(0, 5);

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
  onSelectWord,
  onBrowseOrigin,
}) => {
  const [filterQuery, setFilterQuery] = useState('');
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 780 : false
  );
  const [expandedWordLists, setExpandedWordLists] = useState<Set<string>>(() => new Set());
  const [branchMeanings, setBranchMeanings] = useState<Record<string, string>>({});

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 780px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    setFilterQuery('');
    setExpandedWordLists(new Set());
    setBranchMeanings({});
  }, [root.id]);

  const branches = useMemo(
    () => buildTreeBranches(root, core, filterQuery),
    [root, core, filterQuery]
  );

  // Resolve authentic meanings for historical branch forms from cached word shard lineages
  useEffect(() => {
    const unresolved = branches.filter((b) => b.isItalicForm && !b.meaning && b.words.length > 0);
    if (unresolved.length === 0) return;

    let cancelled = false;
    (async () => {
      const found: Record<string, string> = {};
      await Promise.all(
        unresolved.map(async (b) => {
          const foldedLabel = foldDiacritics(b.label);
          const foldedRaw = foldDiacritics(b.rawForm || `${b.langName} ${b.label}`);
          const dossiers = (
            await Promise.all(b.words.slice(0, 3).map((w) => loadWordDossier(core, w.id).catch(() => null)))
          ).filter((d): d is NonNullable<typeof d> => Boolean(d));

          // 1. Exact lineage step gloss
          for (const d of dossiers) {
            const step = d.lineage?.find(
              (l) =>
                l.meaning &&
                (foldDiacritics(l.form) === foldedLabel ||
                  foldDiacritics(`${l.langName} ${l.form}`) === foldedRaw)
            );
            if (step?.meaning) {
              found[b.id] = tidyBranchGloss(step.meaning);
              return;
            }
          }

          // 2. Inline Wiktionary gloss in etymologyText: e.g. Latin febris (“a fever”)
          if (b.label.length >= 2) {
            const re = new RegExp(
              `${escapeRegExp(b.label)}(?:,\\s*[^(“"\\n]{1,30})?\\s*\\([“"]([^”"\\)]{2,90})[”"]\\)`,
              'i'
            );
            for (const d of dossiers) {
              const m = d.etymologyText?.match(re);
              if (m?.[1]) {
                found[b.id] = tidyBranchGloss(m[1]);
                return;
              }
            }
          }

          // 3. Immediate downstream lineage step gloss (same word family stage when Wiktionary omits intermediate gloss)
          for (const d of dossiers) {
            if (!d.lineage) continue;
            const idx = d.lineage.findIndex(
              (l) =>
                foldDiacritics(l.form) === foldedLabel ||
                foldDiacritics(`${l.langName} ${l.form}`) === foldedRaw
            );
            if (idx >= 0) {
              const downstream = d.lineage.slice(idx + 1).find((l) => l.meaning);
              if (downstream?.meaning) {
                found[b.id] = tidyBranchGloss(downstream.meaning);
                return;
              }
            }
          }
        })
      );

      if (!cancelled && Object.keys(found).length > 0) {
        setBranchMeanings((prev) => ({ ...prev, ...found }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [branches, core]);

  const rootStyle = getOriginVisualStyle(root.lang, root.langName);
  const showMeaning = Boolean(root.meaning && !/\broot$/i.test(root.meaning.trim()));
  const useDesktopFan = isDesktop && branches.length >= 2 && branches.length <= 4;

  const mastered = root.wordIds.filter((w) => userWords[w]?.status === 'mastered');
  const learning = root.wordIds.filter((w) => userWords[w]?.status === 'learning');
  const pctM = Math.round((mastered.length / Math.max(1, root.wordIds.length)) * 100);
  const pctL = Math.round((learning.length / Math.max(1, root.wordIds.length)) * 100);

  const toggleMoreWords = (id: string) => {
    setExpandedWordLists((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderWordPills = (branch: TreeBranchNode, initialLimit: number) => {
    const showAll = expandedWordLists.has(branch.id) || Boolean(filterQuery.trim());
    const shown = showAll ? branch.words : branch.words.slice(0, initialLimit);
    const remaining = branch.words.length - shown.length;

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem', paddingTop: '0.52rem' }}>
        {shown.map((entry) => {
          const st = userWords[entry.id]?.status || 'undiscovered';
          return (
            <button
              key={entry.id}
              type="button"
              className="chip chip-clickable"
              onClick={() => onSelectWord(entry.id)}
              title={`${entry.word} (${entry.pos}) — ${entry.shortGloss}`}
              style={{ gap: '0.36rem', padding: '0.3rem 0.72rem' }}
            >
              <span className={`status-dot ${st}`} />
              <span className="word-specimen" style={{ fontSize: '0.98rem', fontWeight: 500 }}>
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
              fontWeight: 500,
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

  const originAncestorNode = (centered: boolean) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: centered ? 'center' : 'flex-start' }}>
      <button
        type="button"
        onClick={() => onBrowseOrigin(root.lang)}
        className="chip chip-clickable"
        title={`Browse all ${root.langName} roots`}
        style={{
          gap: '0.45rem',
          padding: '0.32rem 0.8rem 0.32rem 0.42rem',
          background: rootStyle.bg,
          borderColor: 'transparent',
          color: rootStyle.color,
          fontWeight: 500,
        }}
      >
        <OriginIconCircle lang={root.lang} langName={root.langName} size={24} iconSize={18} />
        <span>{root.langName}</span>
        <ArrowUpLeft size={13} style={{ opacity: 0.75 }} />
      </button>
      <div
        aria-hidden="true"
        style={{
          width: '2px',
          height: '16px',
          background: 'var(--border-strong)',
          marginLeft: centered ? 0 : '13px',
        }}
      />
    </div>
  );

  const mainRootNode = (centered: boolean) => (
    <div
      className="root-tree-ancestor"
      style={{
        background: 'var(--bg-subtle)',
        borderColor: 'var(--border-strong)',
        width: centered ? 'fit-content' : '100%',
        maxWidth: '100%',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: '0.55rem',
        padding: '0.85rem 1.05rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.55rem 0.9rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', minWidth: 0 }}>
          <OriginIconCircle lang={root.lang} langName={root.langName} size={24} iconSize={18} />
          <h1
            className="word-specimen"
            style={{
              margin: 0,
              fontSize: 'clamp(1.65rem, 3.8vw, 2.15rem)',
              fontWeight: 500,
              fontStyle: 'italic',
              color: rootStyle.color,
              lineHeight: 1.15,
            }}
          >
            {sanitizeHistoricalForm(root.form)}
          </h1>
          <PieNotationHelper form={sanitizeHistoricalForm(root.form)} lang={root.lang} />
          {showMeaning && (
            <span style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--ink-primary)' }}>
              “{root.meaning}”
            </span>
          )}
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>
          <strong style={{ color: 'var(--accent-sage)', fontWeight: 600 }}>{mastered.length}</strong> mastered ·{' '}
          <strong style={{ color: 'var(--accent-amber)', fontWeight: 600 }}>{learning.length}</strong> learning ·{' '}
          <strong style={{ fontWeight: 600 }}>{root.totalWords}</strong> words
        </div>
      </div>

      <div className="progress-track" style={{ height: '5px' }}>
        <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
        <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
      </div>

      {root.wordIds.length > 18 && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.72rem',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            maxWidth: '240px',
            marginTop: '0.1rem',
          }}
        >
          <Search size={14} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <input
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter words…"
            style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: '0.84rem', width: '100%' }}
          />
        </div>
      )}
    </div>
  );

  // DESKTOP TOP-DOWN FAN-OUT TREE (2–4 daughter branches)
  if (useDesktopFan) {
    const n = branches.length;
    return (
      <div className="card" style={{ padding: '1.35rem 1.45rem' }}>
        <div className="root-tree-wrap" aria-label={`Etymological tree for ${root.form}`}>
          {originAncestorNode(true)}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            {mainRootNode(true)}
          </div>

          {branches.length === 0 ? (
            <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
              No matching descendants for “{filterQuery}”.
            </div>
          ) : (
            <>
              <svg
                className="root-tree-canopy"
                viewBox="0 0 1000 50"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {branches.map((b, i) => {
                  const xEnd = ((i + 0.5) / n) * 1000;
                  return (
                    <path
                      key={b.id}
                      d={`M 500 0 C 500 26, ${xEnd} 20, ${xEnd} 50`}
                      fill="none"
                      stroke="var(--border-strong)"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>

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
                  const bMeaning = b.meaning || branchMeanings[b.id];
                  return (
                    <div
                      key={b.id}
                      className="root-tree-branch-card"
                      style={{ borderTop: `3px solid ${bStyle.color}` }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                          <OriginIconCircle lang={b.langCode || ''} langName={b.langName} size={24} iconSize={18} />
                          <span
                            className={b.isItalicForm ? 'word-specimen' : 'ui-heading'}
                            style={{
                              fontSize: b.isItalicForm ? '1.1rem' : '0.94rem',
                              fontWeight: 500,
                              fontStyle: b.isItalicForm ? 'italic' : 'normal',
                              color: bStyle.color,
                              lineHeight: 1.2,
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {b.label}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', textAlign: 'right', flexShrink: 0 }}>
                          {b.langName}
                        </span>
                      </div>

                      {bMeaning && (
                        <div
                          style={{
                            fontSize: '0.84rem',
                            color: 'var(--ink-secondary)',
                            lineHeight: 1.35,
                            marginTop: '0.28rem',
                          }}
                        >
                          “{bMeaning}”
                        </div>
                      )}

                      {renderWordPills(b, 12)}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // MOBILE-FIRST & MULTI-BRANCH VERTICAL SPINE TREE (Zero Horizontal Overflow at 360px!)
  return (
    <div className="card" style={{ padding: '1.25rem 1.25rem' }}>
      <div className="root-tree-wrap" aria-label={`Etymological tree for ${root.form}`}>
        {originAncestorNode(false)}
        {mainRootNode(false)}

        {branches.length === 0 ? (
          <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.92rem' }}>
            No matching descendants for “{filterQuery}”.
          </div>
        ) : (
          <div className="root-tree-spine">
            {branches.map((b, idx) => {
              const bStyle = getOriginVisualStyle(b.langCode || '', b.langName);
              const bMeaning = b.meaning || branchMeanings[b.id];
              const isLast = idx === branches.length - 1;
              return (
                <div key={b.id} className={`root-tree-spine-row ${isLast ? 'is-last' : ''}`}>
                  <span className="root-tree-elbow" aria-hidden="true" />
                  <div
                    className="root-tree-branch-card"
                    style={{ flex: 1, minWidth: 0, borderLeft: `3px solid ${bStyle.color}` }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
                        <OriginIconCircle lang={b.langCode || ''} langName={b.langName} size={24} iconSize={18} />
                        <span
                          className={b.isItalicForm ? 'word-specimen' : 'ui-heading'}
                          style={{
                            fontSize: b.isItalicForm ? '1.1rem' : '0.94rem',
                            fontWeight: 500,
                            fontStyle: b.isItalicForm ? 'italic' : 'normal',
                            color: bStyle.color,
                            lineHeight: 1.2,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {b.label}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', textAlign: 'right', flexShrink: 0 }}>
                        {b.langName}
                      </span>
                    </div>

                    {bMeaning && (
                      <div
                        style={{
                          fontSize: '0.84rem',
                          color: 'var(--ink-secondary)',
                          lineHeight: 1.35,
                          marginTop: '0.28rem',
                        }}
                      >
                        “{bMeaning}”
                      </div>
                    )}

                    {renderWordPills(b, 10)}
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
