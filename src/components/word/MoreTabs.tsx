import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { WordDossier } from '../../types/lexicon';
import type { CognateTuple, LexiconCore } from '../../lib/lexiconStore';
import { kindOfLanguage, kindOfStep, parseRich, showForm, type AbroadGroup, type LetterStory, type MeaningStory } from '../../lib/wordStory';
import type { OriginVisualKind } from '../OriginBadge';
import { Group, RichText, Tile, tint } from './parts';

const and = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
const Source: React.FC<{ names: string[] }> = ({ names }) => <p className="wp-src">Checked against {and(names)}.</p>;

/** Old spellings stacked up, so a letter can be followed down to today. */
export const LettersTab: React.FC<{ story: LetterStory; sources: string[] }> = ({ story, sources }) => {
  const keys = Object.keys(story.notes).map(Number);
  const [sel, setSel] = useState(keys[0]);
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Array<{ d: string; on: boolean; hot: boolean; gone: boolean }>>([]);
  const grid = useMemo(() => story.rows.map(([when, letters]) => ({ when, cells: letters.split(' ') })), [story]);
  const n = grid[0].cells.length;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const c = Array.from(el.querySelectorAll<HTMLElement>('[data-c]'));
      const next: typeof lines = [];
      for (let r = 0; r + 1 < grid.length; r++)
        for (let i = 0; i < n; i++) {
          const a = c[r * n + i];
          const b = c[(r + 1) * n + i];
          if (grid[r].cells[i] === '_') continue;
          const gone = grid[r + 1].cells[i] === '_';
          next.push({
            d: `M${a.offsetLeft + a.offsetWidth / 2} ${a.offsetTop + a.offsetHeight - 6}V${b.offsetTop + (gone ? 18 : 9)}`,
            on: keys.includes(i),
            hot: i === sel,
            gone,
          });
        }
      setLines(next);
      const band = el.querySelector<HTMLElement>('.band');
      if (band) {
        band.style.width = `${c[sel].offsetWidth}px`;
        band.style.transform = `translateX(${c[sel].offsetLeft}px)`;
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, sel, n]);

  const note = story.notes[String(sel)];
  return (
    <>
      <Group>
        <div className="wp-letters" ref={box} style={{ ['--n' as string]: n }}>
          <i className="band" aria-hidden="true" />
          <svg aria-hidden="true">
            {lines.map((l, i) => (
              <path key={i} d={l.d} className={`${l.on ? 'on' : ''} ${l.hot ? 'hot' : ''} ${l.gone ? 'gone' : ''}`} />
            ))}
          </svg>
          {grid.map(({ when, cells }, r) => {
            const [a, b] = when.split(/, (.*)/);
            return (
              <div className="row" key={r}>
                <small>
                  {a}
                  {b && <span>{b}</span>}
                </small>
                {cells.map((c, i) => {
                  const has = keys.includes(i);
                  const cls = `${c === '_' ? 'off' : ''} ${has ? 'ch' : ''} ${c.length > 3 ? 'long' : ''}`;
                  return has ? (
                    <button key={i} type="button" data-c={i} className={cls} aria-pressed={i === sel} aria-label={c === '_' ? `${story.notes[String(i)][0]}, silent` : c} onClick={() => setSel(i)}>
                      {c === '_' ? <s /> : c}
                    </button>
                  ) : (
                    <span key={i} data-c={i} className={cls}>
                      {c === '_' ? <s /> : c}
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className="wp-say" aria-live="polite">
          <b>{note[0]}</b>
          <span>
            <RichText text={parseRich(note[1])} />
          </span>
        </p>
      </Group>
      <Source names={sources} />
    </>
  );
};

/** When each meaning first turns up in writing. */
export const MeaningsTab: React.FC<{ story: MeaningStory; sources: string[] }> = ({ story, sources }) => {
  const start = Math.floor(story.items[0][0] / 100) * 100;
  const end = 2026;
  const at = (y: number) => (y - start) / (end - start);
  const gap = end - start > 700 ? 200 : 100;
  const ticks: number[] = [];
  for (let y = start; y <= end - gap * 0.6; y += y === 900 ? 300 : gap) ticks.push(y);
  const older = story.items.some((s) => !s[2]);
  return (
    <>
      <Group>
        <p className="wp-mt">
          <RichText text={parseRich(story.of)} /> has meant
        </p>
        <div className="wp-time">
          <div className="grid" aria-hidden="true">
            {ticks.map((y) => (
              <i key={y} style={{ left: `${at(y) * 100}%` }} />
            ))}
          </div>
          {story.items.map(([y, text, live]) => (
            <div key={`${y}-${text}`} className={`bar ${live ? 'live' : ''} ${at(y) > 0.5 ? 'late' : ''}`} style={{ ['--s' as string]: at(y) }}>
              <span />
              <p>
                <small>{y}</small> <b>{text}</b>
              </p>
            </div>
          ))}
          <div className="axis" aria-hidden="true">
            {ticks.map((y) => (
              <i key={y} style={{ left: `${at(y) * 100}%` }}>
                {y}
              </i>
            ))}
            <i className="now">Now</i>
          </div>
        </div>
      </Group>
      <p className="wp-src">
        The dates show when a meaning first turns up in writing. Round years are approximate. {story.note && <>{story.note} </>}
        {older && 'The sources don’t say when a meaning ended, so the older ones fade. '}
        Checked against {and(sources)}.
      </p>
    </>
  );
};

const FAMILY_TITLE: Record<OriginVisualKind, string> = {
  germanic: 'English’s closest neighbours',
  latin: 'Languages that grew from Latin',
  greek: 'Greek',
  global: 'Further away',
  french: 'French',
  pie: 'Older languages',
  english: 'English',
};

/** The same old word, or the same idea, in other languages today. */
export const AbroadTab: React.FC<{
  core: LexiconCore;
  dossier: WordDossier;
  groups?: AbroadGroup[];
  sources?: string[];
  items: CognateTuple[];
  via: string | null;
}> = ({ core, dossier, groups, sources, items, via }) => {
  if (groups) {
    return (
      <>
        {groups.map((g) => (
          <Group key={g.title} title={<span style={{ color: 'var(--k)' }}><RichText text={parseRich(g.title)} /></span>} style={tint(g.kind)} className="wp-abroad">
            <p className="wp-lead">
              <RichText text={parseRich(g.text)} />
            </p>
            <ul className="wp-tiles flow">
              {g.words.map(([w, lang, kind]) => (
                <Tile key={`${w}-${lang}`} kind={kind ?? g.kind} word={w} note={lang} />
              ))}
            </ul>
          </Group>
        ))}
        {sources && <Source names={sources} />}
      </>
    );
  }
  const root = via ? core.rootMap.get(via) : undefined;
  const byKind = new Map<OriginVisualKind, CognateTuple[]>();
  for (const c of items) {
    const k = kindOfLanguage(c[1]);
    byKind.set(k, [...(byKind.get(k) ?? []), c]);
  }
  return (
    <>
      {[...byKind].map(([k, words]) => (
        <Group key={k} title={<span style={{ color: 'var(--k)' }}>{FAMILY_TITLE[k]}</span>} style={tint(k)} className="wp-abroad">
          <ul className="wp-tiles flow">
            {words.map(([code, lang, form, gloss]) => (
              <Tile
                key={`${code}-${form}`}
                kind={k}
                word={form}
                note={
                  <>
                    {lang}
                    {gloss && gloss.toLowerCase() !== dossier.word.toLowerCase() && <span className="g">“{gloss}”</span>}
                  </>
                }
              />
            ))}
          </ul>
        </Group>
      ))}
      <p className="wp-src">
        {root ? (
          <>
            These come from <i style={{ color: tint(kindOfStep(root))['--k' as never] }}>{showForm(root.form)}</i> too, the older word behind “{dossier.word}”. They may mean something different today.
          </>
        ) : (
          <>Each one grew from the same older word as “{dossier.word}”, as its note on Wiktionary says.</>
        )}
      </p>
    </>
  );
};
