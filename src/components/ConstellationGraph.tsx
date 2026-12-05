import React, { useMemo, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import type { IndexEntry, RootEntry, WordDossier } from '../types/lexicon';
import type { MasteryStatus, UserWordRecord } from '../types/user';

interface ConstellationGraphProps {
  root?: RootEntry | null;
  fallbackWord?: WordDossier | null;
  activeWordId: string;
  indexMap: Map<string, IndexEntry>;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
}

interface PositionedBranch {
  id: string;
  label: string;
  x: number;
  y: number;
  words: {
    id: string;
    word: string;
    x: number;
    y: number;
    status: MasteryStatus;
    isActive: boolean;
  }[];
}

function compactBranchLabel(raw: string): string {
  const s = raw
    .replace(/^Direct Proto-Indo-European branch$/i, 'Direct PIE branch')
    .replace(/^Proto-Indo-European\s+/i, 'PIE ')
    .replace(/^Proto-West Germanic\s+/i, 'P.W.Gmc ')
    .replace(/^Proto-Germanic\s+/i, 'P.Gmc ')
    .replace(/^Proto-Italic\s+/i, 'P.Ital ')
    .replace(/^Proto-Hellenic\s+/i, 'P.Hell ')
    .replace(/^Ancient Greek\s+/i, 'Gk. ')
    .replace(/^Middle English\s+/i, 'ME ')
    .replace(/^Old English\s+/i, 'OE ')
    .replace(/^Old French\s+/i, 'OF ')
    .replace(/^Middle French\s+/i, 'Mid.Fr ')
    .replace(/^Medieval Latin\s+/i, 'Med.Lat ')
    .replace(/^Late Latin\s+/i, 'Late Lat ')
    .replace(/^Anglo-Norman\s+/i, 'Anglo-Norm ');
  return s.length > 26 ? s.slice(0, 25) + '…' : s;
}

export const ConstellationGraph: React.FC<ConstellationGraphProps> = ({
  root,
  fallbackWord,
  activeWordId,
  indexMap,
  userWords,
  onSelectWord,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [showAll, setShowAll] = useState(false);

  // Build graph layout cleanly for either a Root Family or a Direct Word-Connections Fallback
  const layout = useMemo(() => {
    const maxWords = showAll ? 28 : 14;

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

      const chosenBranches: { id: string; label: string; wordIds: string[] }[] = [];
      let totalPicked = 0;

      for (const b of branchesRaw.slice(0, 4)) {
        const valid = b.wordIds.filter((id) => indexMap.has(id));
        if (!valid.length) continue;
        const containsActive = valid.includes(activeWordId);
        const cap = Math.max(2, Math.min(containsActive ? 7 : 5, maxWords - totalPicked));
        let picked = valid.slice(0, cap);
        if (containsActive && !picked.includes(activeWordId)) {
          picked = [activeWordId, ...picked.slice(0, cap - 1)];
        }
        chosenBranches.push({ id: b.id, label: b.form, wordIds: picked });
        totalPicked += picked.length;
        if (totalPicked >= maxWords) break;
      }

      const allPickedIds = new Set(chosenBranches.flatMap((b) => b.wordIds));
      if (indexMap.has(activeWordId) && !allPickedIds.has(activeWordId) && chosenBranches.length > 0) {
        chosenBranches[0].wordIds = [activeWordId, ...chosenBranches[0].wordIds.slice(0, 5)];
      }

      const rowStep = 44;
      const branchGap = 20;
      let currentY = 44;
      const positioned: PositionedBranch[] = [];
      for (const b of chosenBranches) {
        const startY = currentY;
        const wordNodes = b.wordIds.map((wid) => {
          const y = currentY;
          currentY += rowStep;
          return {
            id: wid,
            word: indexMap.get(wid)?.word || wid,
            x: 562,
            y,
            status: (userWords[wid]?.status || 'undiscovered') as MasteryStatus,
            isActive: wid === activeWordId,
          };
        });
        const endY = currentY - rowStep;
        positioned.push({
          id: b.id,
          label: compactBranchLabel(b.label),
          x: 320,
          y: (startY + endY) / 2,
          words: wordNodes,
        });
        currentY += branchGap;
      }

      const width = 700;
      const height = Math.max(360, currentY + 34);
      const rootPos = { x: 102, y: height / 2 };

      const masteredCount = root.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
      const learningCount = root.wordIds.filter((id) => userWords[id]?.status === 'learning').length;

      return {
        mode: 'root' as const,
        width,
        height,
        rootPos,
        rootTitle: root.form,
        rootSub: root.meaning.length > 26 ? root.meaning.slice(0, 24) + '…' : root.meaning,
        branches: positioned,
        totalFamilySize: root.totalWords,
        shownCount: positioned.reduce((s, b) => s + b.words.length, 0),
        masteredCount,
        learningCount,
      };
    }

    // Fallback: direct network of doublets, derived, and related words around fallbackWord
    const links: { label: string; ids: string[] }[] = [];
    if (fallbackWord?.doublets?.length) {
      links.push({ label: 'Doublets', ids: fallbackWord.doublets.filter((id) => indexMap.has(id)).slice(0, 5) });
    }
    if (fallbackWord?.derived?.length) {
      links.push({ label: 'Derived terms', ids: fallbackWord.derived.filter((id) => indexMap.has(id)).slice(0, 6) });
    }
    if (fallbackWord?.related?.length) {
      links.push({ label: 'Related words', ids: fallbackWord.related.filter((id) => indexMap.has(id)).slice(0, 6) });
    }

    const validBranches = links.filter((l) => l.ids.length > 0);
    const totalRows = Math.max(3, validBranches.reduce((s, b) => s + b.ids.length, 0));
    const rowStep = 46;
    const height = Math.max(320, totalRows * rowStep + 70);
    const width = 680;
    const rootPos = { x: 112, y: height / 2 };

    let currentY = 48;
    const positioned: PositionedBranch[] = validBranches.map((b, i) => {
      const startY = currentY;
      const words = b.ids.map((wid) => {
        const y = currentY;
        currentY += rowStep;
        return {
          id: wid,
          word: indexMap.get(wid)?.word || wid,
          x: 542,
          y,
          status: (userWords[wid]?.status || 'undiscovered') as MasteryStatus,
          isActive: wid === activeWordId,
        };
      });
      const endY = currentY - rowStep;
      currentY += 16;
      return { id: `fb-${i}`, label: b.label, x: 318, y: (startY + endY) / 2, words };
    });

    return {
      mode: 'fallback' as const,
      width,
      height,
      rootPos,
      rootTitle: fallbackWord?.word || activeWordId,
      rootSub: fallbackWord?.origin || 'Word Network',
      branches: positioned,
      totalFamilySize: positioned.reduce((s, b) => s + b.words.length, 0),
      shownCount: positioned.reduce((s, b) => s + b.words.length, 0),
      masteredCount: 0,
      learningCount: 0,
    };
  }, [root, fallbackWord, activeWordId, indexMap, userWords, showAll]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('.graph-clickable-node')) return;
    setDragging(true);
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
  };

  const handlePointerUp = () => setDragging(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const dotColor = (s: MasteryStatus) =>
    s === 'mastered' ? 'var(--accent-sage)' : s === 'learning' ? 'var(--accent-amber)' : 'transparent';

  return (
    <div className="card" style={{ padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {/* Header + Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div className="eyebrow" style={{ color: 'var(--accent-terra)' }}>
            {root ? `${root.langName} Constellation` : 'Word Connections'}
          </div>
          <div className="serif" style={{ fontSize: '1.15rem', fontWeight: 600, marginTop: '0.1rem' }}>
            {root ? (
              <>
                {root.form}{' '}
                <span style={{ color: 'var(--ink-secondary)', fontWeight: 400, fontStyle: 'italic' }}>
                  “{root.meaning}”
                </span>
              </>
            ) : (
              <>Connections around {fallbackWord?.word}</>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span className="status-dot mastered" /> Mastered
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span className="status-dot learning" /> Learning
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <span className="status-dot undiscovered" /> Unexplored
          </span>
        </div>
      </div>

      {/* SVG Canvas */}
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-canvas)',
          border: '1px solid var(--border-subtle)',
          overflow: 'hidden',
          touchAction: 'none',
        }}
      >
        {layout.branches.length === 0 ? (
          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
            No multi-word root cluster mapped for this entry yet. Explore its lineage steps on the left or try a connected word!
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            style={{
              width: '100%',
              height: 'auto',
              minHeight: '340px',
              display: 'block',
              cursor: dragging ? 'grabbing' : 'grab',
              userSelect: 'none',
            }}
          >
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: 'center' }}>
              {/* Edges: Root -> Branches */}
              {layout.branches.map((b) => {
                const hasActive = b.words.some((w) => w.isActive);
                const x1 = layout.rootPos.x + 84;
                const y1 = layout.rootPos.y;
                const x2 = b.x - 92;
                const y2 = b.y;
                const mx = (x1 + x2) / 2;
                return (
                  <path
                    key={`e-rb-${b.id}`}
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={hasActive ? 'var(--accent-terra)' : 'var(--border-strong)'}
                    strokeWidth={hasActive ? 2.4 : 1.35}
                    opacity={hasActive ? 0.95 : 0.7}
                  />
                );
              })}

              {/* Edges: Branches -> Words */}
              {layout.branches.flatMap((b) =>
                b.words.map((w) => {
                  const x1 = b.x + 92;
                  const y1 = b.y;
                  const x2 = w.x - 94;
                  const y2 = w.y;
                  const mx = (x1 + x2) / 2;
                  const strokeColor = w.isActive
                    ? 'var(--accent-terra)'
                    : w.status === 'mastered'
                      ? 'var(--accent-sage)'
                      : w.status === 'learning'
                        ? 'var(--accent-amber)'
                        : 'var(--border-strong)';
                  return (
                    <path
                      key={`e-bw-${b.id}-${w.id}`}
                      d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={w.isActive ? 2.5 : w.status !== 'undiscovered' ? 1.8 : 1.2}
                      strokeDasharray={w.status === 'undiscovered' && !w.isActive ? '4 4' : undefined}
                      opacity={w.isActive ? 1 : w.status !== 'undiscovered' ? 0.85 : 0.55}
                    />
                  );
                })
              )}

              {/* Root Anchor Node */}
              <g>
                <rect
                  x={layout.rootPos.x - 84}
                  y={layout.rootPos.y - 30}
                  width={168}
                  height={60}
                  rx={14}
                  fill="var(--accent-terra)"
                />
                <text
                  x={layout.rootPos.x}
                  y={layout.rootPos.y - 4}
                  textAnchor="middle"
                  fill="var(--accent-terra-ink)"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily="Newsreader, Georgia, serif"
                >
                  {layout.rootTitle.length > 18 ? layout.rootTitle.slice(0, 17) + '…' : layout.rootTitle}
                </text>
                <text
                  x={layout.rootPos.x}
                  y={layout.rootPos.y + 15}
                  textAnchor="middle"
                  fill="var(--accent-terra-ink)"
                  fontSize="11"
                  fontFamily="Outfit, sans-serif"
                  opacity="0.92"
                >
                  {layout.rootSub}
                </text>
              </g>

              {/* Branch Intermediate Nodes */}
              {layout.branches.map((b) => {
                const hasActive = b.words.some((w) => w.isActive);
                return (
                  <g key={`nb-${b.id}`}>
                    <rect
                      x={b.x - 92}
                      y={b.y - 20}
                      width={184}
                      height={40}
                      rx={10}
                      fill="var(--bg-surface)"
                      stroke={hasActive ? 'var(--accent-terra)' : 'var(--border-subtle)'}
                      strokeWidth={hasActive ? 1.9 : 1.2}
                    />
                    <text
                      x={b.x}
                      y={b.y + 4.5}
                      textAnchor="middle"
                      fill="var(--ink-secondary)"
                      fontSize="12.5"
                      fontWeight="500"
                      fontFamily="Outfit, sans-serif"
                    >
                      {b.label}
                    </text>
                  </g>
                );
              })}

              {/* Descendant Word Nodes */}
              {layout.branches.flatMap((b) =>
                b.words.map((w) => (
                  <g
                    key={`nw-${b.id}-${w.id}`}
                    className="graph-clickable-node"
                    onClick={() => onSelectWord(w.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={w.x - 94}
                      y={w.y - 18}
                      width={192}
                      height={36}
                      rx={18}
                      fill={
                        w.isActive
                          ? 'var(--accent-terra-soft)'
                          : w.status === 'mastered'
                            ? 'var(--accent-sage-soft)'
                            : w.status === 'learning'
                              ? 'var(--accent-amber-soft)'
                              : 'var(--bg-surface)'
                      }
                      stroke={
                        w.isActive
                          ? 'var(--accent-terra)'
                          : w.status === 'mastered'
                            ? 'var(--accent-sage)'
                            : w.status === 'learning'
                              ? 'var(--accent-amber)'
                              : 'var(--border-strong)'
                      }
                      strokeWidth={w.isActive ? 2.2 : 1.25}
                    />
                    <circle
                      cx={w.x - 75}
                      cy={w.y}
                      r={5}
                      fill={dotColor(w.status)}
                      stroke={
                        w.status === 'undiscovered' ? 'var(--ink-muted)' : dotColor(w.status)
                      }
                      strokeWidth={1.5}
                    />
                    <text
                      x={w.x - 62}
                      y={w.y + 5}
                      fill="var(--ink-primary)"
                      fontSize="14.5"
                      fontWeight={w.isActive ? '700' : '500'}
                      fontFamily="Newsreader, Georgia, serif"
                    >
                      {w.word.length > 18 ? w.word.slice(0, 17) + '…' : w.word}
                    </text>
                  </g>
                ))
              )}
            </g>
          </svg>
        )}

        {/* Zoom Controls Overlay */}
        {layout.branches.length > 0 && (
          <div
            style={{
              position: 'absolute',
              right: '0.65rem',
              bottom: '0.65rem',
              display: 'flex',
              gap: '0.28rem',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '0.22rem',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <button
              className="btn-sm"
              onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.18).toFixed(2)))}
              title="Zoom in"
              aria-label="Zoom in"
              style={{ padding: '0.3rem', color: 'var(--ink-secondary)' }}
            >
              <Plus size={14} />
            </button>
            <button
              className="btn-sm"
              onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.18).toFixed(2)))}
              title="Zoom out"
              aria-label="Zoom out"
              style={{ padding: '0.3rem', color: 'var(--ink-secondary)' }}
            >
              <Minus size={14} />
            </button>
            <button
              className="btn-sm"
              onClick={resetView}
              title="Reset view"
              aria-label="Reset view"
              style={{ padding: '0.3rem', color: 'var(--ink-secondary)' }}
            >
              <RotateCcw size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Footer Progress & Expand */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
          fontSize: '0.8rem',
          color: 'var(--ink-secondary)',
        }}
      >
        <div>
          {root ? (
            <span>
              <strong style={{ color: 'var(--accent-sage)' }}>{layout.masteredCount}</strong> mastered ·{' '}
              <strong style={{ color: 'var(--accent-amber)' }}>{layout.learningCount}</strong> learning ·{' '}
              {layout.totalFamilySize} words in family
            </span>
          ) : (
            <span>Click any connected node to traverse its lineage</span>
          )}
        </div>
        {root && root.wordIds.length > 14 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setShowAll((v) => !v)}
          >
            <Maximize2 size={13} />
            {showAll ? 'Compact view' : `Expand (${Math.min(28, root.wordIds.length)} nodes)`}
          </button>
        )}
      </div>
    </div>
  );
};
