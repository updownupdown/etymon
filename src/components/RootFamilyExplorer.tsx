import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, GitBranch } from 'lucide-react';
import type { IndexEntry, RootEntry, WordDossier } from '../types/lexicon';
import type { MasteryStatus, UserWordRecord } from '../types/user';

interface RootFamilyExplorerProps {
  root?: RootEntry | null;
  fallbackWord?: WordDossier | null;
  activeWordId: string;
  indexMap: Map<string, IndexEntry>;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
}

/**
 * Responsive, zero-pan, zero-zoom interactive etymology tree.
 * Works natively at every width (360px phone to desktop) with clean vertical branch
 * connectors and touch-friendly descendant tiles.
 */
export const RootFamilyExplorer: React.FC<RootFamilyExplorerProps> = ({
  root,
  fallbackWord,
  activeWordId,
  indexMap,
  userWords,
  onSelectWord,
}) => {
  const [expanded, setExpanded] = useState(false);

  const tree = useMemo(() => {
    if (root) {
      const branchesRaw = root.branches.length
        ? root.branches
        : [
            {
              id: `${root.id}::all`,
              form: `${root.langName} descendants`,
              langName: root.langName,
              wordIds: root.wordIds,
            },
          ];

      const maxPerBranch = expanded ? 24 : 6;
      const branches = branchesRaw
        .slice(0, expanded ? 8 : 4)
        .map((b) => {
          const valid = b.wordIds.filter((id) => indexMap.has(id));
          let shown = valid.slice(0, maxPerBranch);
          if (valid.includes(activeWordId) && !shown.includes(activeWordId)) {
            shown = [activeWordId, ...shown.slice(0, maxPerBranch - 1)];
          }
          return {
            id: b.id,
            label: b.form,
            totalInBranch: valid.length,
            words: shown.map((wid) => ({
              id: wid,
              entry: indexMap.get(wid)!,
              status: (userWords[wid]?.status || 'undiscovered') as MasteryStatus,
              isActive: wid === activeWordId,
            })),
          };
        })
        .filter((b) => b.words.length > 0);

      const mastered = root.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
      const learning = root.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
      const shownTotal = branches.reduce((s, b) => s + b.words.length, 0);

      return {
        kind: 'root' as const,
        rootForm: root.form,
        rootLang: root.langName,
        rootMeaning: root.meaning,
        totalWords: root.totalWords,
        mastered,
        learning,
        shownTotal,
        branches,
      };
    }

    // Fallback: direct connections around the current word
    const groups: { id: string; label: string; ids: string[] }[] = [];
    if (fallbackWord?.doublets?.length) {
      groups.push({ id: 'doublets', label: 'Etymological doublets', ids: fallbackWord.doublets });
    }
    if (fallbackWord?.derived?.length) {
      groups.push({ id: 'derived', label: 'Derived words', ids: fallbackWord.derived });
    }
    if (fallbackWord?.related?.length) {
      groups.push({ id: 'related', label: 'Related words', ids: fallbackWord.related });
    }

    const branches = groups
      .map((g) => {
        const valid = g.ids.filter((id) => indexMap.has(id));
        return {
          id: g.id,
          label: g.label,
          totalInBranch: valid.length,
          words: valid.slice(0, expanded ? 20 : 8).map((wid) => ({
            id: wid,
            entry: indexMap.get(wid)!,
            status: (userWords[wid]?.status || 'undiscovered') as MasteryStatus,
            isActive: wid === activeWordId,
          })),
        };
      })
      .filter((b) => b.words.length > 0);

    return {
      kind: 'fallback' as const,
      rootForm: fallbackWord?.word || activeWordId,
      rootLang: fallbackWord?.origin || 'English',
      rootMeaning: 'Related & derived words',
      totalWords: branches.reduce((s, b) => s + b.totalInBranch, 0),
      mastered: 0,
      learning: 0,
      shownTotal: branches.reduce((s, b) => s + b.words.length, 0),
      branches,
    };
  }, [root, fallbackWord, activeWordId, indexMap, userWords, expanded]);

  const pctM = Math.round((tree.mastered / Math.max(1, tree.totalWords)) * 100);
  const pctL = Math.round((tree.learning / Math.max(1, tree.totalWords)) * 100);

  return (
    <div className="card" style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      {/* Root Anchor Header */}
      <div
        style={{
          padding: '0.95rem 1.1rem',
          borderRadius: 'var(--radius-md)',
          background: 'var(--accent-soft)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
            {tree.kind === 'root' && (
              <GitBranch size={15} style={{ color: 'var(--accent)', alignSelf: 'center', flexShrink: 0 }} />
            )}
            <span className="word-specimen" style={{ fontSize: '1.6rem', fontWeight: 700, fontStyle: tree.kind === 'root' ? 'italic' : 'normal', color: 'var(--accent)', lineHeight: 1.1 }}>
              {tree.rootForm}
            </span>
            <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
              {tree.rootLang}
            </span>
          </div>
          {tree.kind === 'root' && (
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              {tree.totalWords} words
            </span>
          )}
        </div>

        {tree.rootMeaning && (
          <div
            style={{
              fontSize: tree.kind === 'root' ? '0.94rem' : '0.86rem',
              color: 'var(--ink-secondary)',
              fontStyle: tree.kind === 'root' ? 'italic' : 'normal',
            }}
          >
            {tree.kind === 'root' ? `“${tree.rootMeaning}”` : tree.rootMeaning}
          </div>
        )}

        {tree.kind === 'root' && (
          <div className="progress-track" style={{ height: '5px', background: 'rgba(61, 77, 183, 0.14)' }}>
            <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
            <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
          </div>
        )}
      </div>

      {/* Tree Branches (Native Vertical Layout — Zero Pan/Zoom!) */}
      {tree.branches.length === 0 ? (
        <div style={{ padding: '1.2rem 0.5rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.94rem' }}>
          No connected root family mapped for this entry yet.
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            paddingLeft: '0.95rem',
            borderLeft: '2px solid var(--border-subtle)',
            marginLeft: '0.45rem',
          }}
        >
          {tree.branches.map((branch) => {
            const hasActive = branch.words.some((w) => w.isActive);
            return (
              <div key={branch.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {/* Subtle horizontal tick connecting branch to spine */}
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-0.95rem',
                    top: '0.68rem',
                    width: '0.7rem',
                    height: '2px',
                    background: hasActive ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                />
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span
                    style={{
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: hasActive ? 'var(--accent)' : 'var(--ink-secondary)',
                    }}
                  >
                    {branch.label}
                  </span>
                  {branch.totalInBranch > branch.words.length && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      +{branch.totalInBranch - branch.words.length} more
                    </span>
                  )}
                </div>

                {/* Responsive Word Chips Grid */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
                  {branch.words.map(({ id, entry, status, isActive }) => (
                    <button
                      key={id}
                      onClick={() => onSelectWord(id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.42rem',
                        padding: '0.42rem 0.78rem',
                        borderRadius: 'var(--radius-sm)',
                        background: isActive
                          ? 'var(--accent-soft)'
                          : status === 'mastered'
                            ? 'var(--accent-sage-soft)'
                            : status === 'learning'
                              ? 'var(--accent-amber-soft)'
                              : 'var(--bg-subtle)',
                        border: `1.5px solid ${isActive ? 'var(--accent)' : 'transparent'}`,
                        transition: 'transform 130ms ease, background 130ms ease',
                      }}
                      title={entry.shortGloss}
                    >
                      <span className={`status-dot ${status}`} />
                      <span
                        className="word-specimen"
                        style={{
                          fontSize: '1.08rem',
                          fontWeight: isActive ? 700 : 500,
                          color: isActive ? 'var(--accent)' : 'var(--ink-primary)',
                        }}
                      >
                        {entry.word}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expand / Collapse + Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
          paddingTop: '0.4rem',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span className="status-dot mastered" /> Mastered
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span className="status-dot learning" /> Studying
          </span>
        </div>

        {tree.totalWords > tree.shownTotal || expanded ? (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? (
              <>
                <ChevronUp size={15} /> Show less
              </>
            ) : (
              <>
                <ChevronDown size={15} /> Show more ({tree.totalWords})
              </>
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
};
