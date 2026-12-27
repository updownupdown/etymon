import React, { useMemo } from 'react';
import type { WordDossier } from '../../types/lexicon';
import type { LexiconCore } from '../../lib/lexiconStore';
import type { DoubletPair } from '../../lib/doubletsData';
import { families, kindOfWord, type FamilyNode } from '../../lib/wordStory';
import { LoadingSpinner } from '../LoadingSpinner';
import { Group, Tile, tint } from './parts';

interface Row {
  node: FamilyNode;
  depth: number;
  /** For each level above: whether its line carries on below this row. */
  rails: boolean[];
  last: boolean;
}

function flatten(node: FamilyNode, depth = 0, rails: boolean[] = [], last = true, out: Row[] = []): Row[] {
  out.push({ node, depth, rails, last });
  node.kids.forEach((k, i) => {
    const end = i === node.kids.length - 1;
    flatten(k, depth + 1, depth === 0 ? [] : [...rails, !last], end, out);
  });
  return out;
}

/** Every relative in view: thin lines, the meaning underneath and the language on the right. */
const Tree: React.FC<{ root: FamilyNode; onSelectWord: (id: string) => void; onSelectRoot: (id: string) => void }> = ({ root, onSelectWord, onSelectRoot }) => {
  const rows = useMemo(() => flatten(root), [root]);
  return (
    <ul className="wp-tree">
      {rows.map(({ node, depth, rails, last }, i) => {
        const open = node.me ? null : node.word ? () => onSelectWord(node.word!) : node.root ? () => onSelectRoot(node.root!) : null;
        const inner = (
          <>
            <span className="txt">
              <b>{node.text}</b>
              {node.gloss && <small>{node.gloss}</small>}
            </span>
            {node.lang && <u>{node.lang}</u>}
          </>
        );
        return (
          <li key={`${node.key}-${i}`} className={`${node.kids.length ? 'old' : 'leaf'} ${node.me ? 'me' : ''} ${node.path ? 'path' : ''}`} style={{ ...tint(node.kind), ['--d' as string]: depth }}>
            {rails.map((on, j) => on && <i key={j} className="rail" style={{ ['--r' as string]: j }} aria-hidden="true" />)}
            {depth > 0 && !last && <i className="rail" style={{ ['--r' as string]: depth - 1 }} aria-hidden="true" />}
            {depth > 0 && <i className="elbow" aria-hidden="true" />}
            {node.kids.length > 0 && <i className="stem" aria-hidden="true" />}
            <i className="dot" aria-hidden="true" />
            {open ? (
              <button type="button" onClick={open}>
                {inner}
              </button>
            ) : (
              <div>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export const FamilyTab: React.FC<{
  core: LexiconCore;
  dossier: WordDossier;
  doublets: string[];
  doubletPairs: DoubletPair[] | null;
  onSelectWord: (id: string) => void;
  onSelectRoot: (id: string) => void;
}> = ({ core, dossier, doublets, doubletPairs, onSelectWord, onSelectRoot }) => {
  const trees = useMemo(() => families(core, dossier), [core, dossier]);
  const note = useMemo(() => {
    const twins = new Set(doublets);
    return doubletPairs?.find((p) => p.note && ((p.left === dossier.id && twins.has(p.right)) || (p.right === dossier.id && twins.has(p.left))))?.note ?? null;
  }, [doubletPairs, doublets, dossier.id]);

  if (!core.isFullLoaded && dossier.rootIds.length) return <LoadingSpinner label="Loading the family" minHeight="30vh" />;
  return (
    <>
      {trees.map((t) => (
        <Group key={t.key}>
          <Tree root={t} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />
        </Group>
      ))}
      {doublets.length > 0 && (
        <Group title="Same source, different path">
          <ul className="wp-tiles flow">
            {doublets.map((d) => (
              <Tile key={d} kind={kindOfWord(core, d)} word={core.indexMap.get(d)?.word ?? d} onOpen={() => onSelectWord(d)} />
            ))}
          </ul>
          <p className="wp-after">{note ?? `English took the same older word more than once, so “${dossier.word}” has ${doublets.length === 1 ? 'a twin' : 'twins'}.`}</p>
        </Group>
      )}
      {trees.length > 0 && <p className="wp-src">Words in italics are the older ones. Each link is read from the words’ own notes.</p>}
    </>
  );
};
