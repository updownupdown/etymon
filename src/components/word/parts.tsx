import React from 'react';
import type { OriginVisualKind } from '../OriginBadge';
import { ORIGIN_VISUAL_STYLE } from '../OriginBadge';
import type { Rich } from '../../lib/wordStory';

/** Sets the colour that a tile, dot or word takes from the language it comes from. */
export const tint = (kind: OriginVisualKind): React.CSSProperties => ({ ['--k' as string]: ORIGIN_VISUAL_STYLE[kind].color });

/** One group of related facts, on its own card. */
export const Group: React.FC<{ title?: React.ReactNode; className?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ title, className = '', style, children }) => (
  <section className={`wp-group ${className}`} style={style}>
    {title && <h2 className="wp-h">{title}</h2>}
    {children}
  </section>
);

/** A coloured box is always a word, and its colour shows where the word comes from. */
export const Tile: React.FC<{ kind: OriginVisualKind; word: string; note?: React.ReactNode; italic?: boolean; onOpen?: () => void }> = ({ kind, word, note, italic, onOpen }) => {
  const inner = (
    <>
      <b className={italic ? 'it' : undefined}>{word}</b>
      {note && <small>{note}</small>}
    </>
  );
  return (
    <li style={tint(kind)}>
      {onOpen ? (
        <button type="button" className="wp-tile" onClick={onOpen}>
          {inner}
        </button>
      ) : (
        <span className="wp-tile">{inner}</span>
      )}
    </li>
  );
};

export const RichText: React.FC<{ text: Rich }> = ({ text }) => (
  <>{text.map((t, i) => (typeof t === 'string' ? <React.Fragment key={i}>{t}</React.Fragment> : <i key={i}>{t.em}</i>))}</>
);
