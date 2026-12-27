import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LineageStep, OtherOrigin, WordDossier, WordOrigin, WordPart } from '../../types/lexicon';
import type { LexiconCore } from '../../lib/lexiconStore';
import { renderNoteText, splitNote } from '../../lib/noteText';
import { kindOfStep, kindOfWord, showForm } from '../../lib/wordStory';
import { classifyOriginVisual } from '../OriginBadge';
import { PieNotationHelper } from '../PieNotationHelper';
import { Group, Tile, tint } from './parts';

interface Nav {
  core: LexiconCore;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

interface Rung {
  step: LineageStep;
  /** The older form that these parts belong to stands at this stage. */
  parts?: WordPart[];
  uncertainParts?: boolean;
}

function rungsFor(origin: WordOrigin, bases: WordDossier[]): Rung[] {
  const own = (o: WordOrigin): Rung[] =>
    o.lineage.map((step) => (o.parts?.of === step.form ? { step, parts: o.parts.items, uncertainParts: o.parts.uncertain } : { step }));
  if (!bases.length) return own(origin);
  const out: Rung[] = [];
  for (let i = bases.length - 1; i >= 0; i--) {
    const b = bases[i];
    // A base that was itself built from another base repeats that word as its only step.
    if (i === bases.length - 1) out.push(...own(b));
    const child: WordOrigin = i === 0 ? origin : bases[i - 1];
    const link = child.lineage.length === 1 && child.lineage[0].lang === 'en' ? child.lineage[0].relation : undefined;
    out.push({ step: { lang: 'en', langName: 'English', form: b.word, relation: link } });
  }
  return out;
}

const PartTiles: React.FC<Nav & { items: WordPart[] }> = ({ core, items, onSelectWord }) => (
  <ul className="wp-tiles">
    {items.map((p, i) => {
      const page = p.lang ? '' : p.form.toLowerCase();
      const open = page && core.indexMap.has(page);
      const form = showForm(p.form) || p.translit || p.form;
      return (
        <Tile
          key={`${p.form}-${i}`}
          kind={p.lang ? classifyOriginVisual('', p.lang) : open ? kindOfWord(core, page) : 'global'}
          word={form}
          italic={Boolean(p.lang)}
          note={
            p.meaning || (p.translit && p.translit !== form) ? (
              <>
                {p.translit && p.translit !== form && <>{p.translit} </>}
                {p.meaning && <>“{p.meaning}”</>}
              </>
            ) : undefined
          }
          onOpen={open ? () => onSelectWord(page) : undefined}
        />
      );
    })}
  </ul>
);

function statusRow(origin: WordOrigin, hasLine: boolean): { head: string; text: string } | null {
  if (origin.end === 'unknown') return { head: hasLine ? 'Earlier still' : 'Origin', text: 'Nobody knows' };
  if (origin.end === 'disputed') return { head: hasLine ? 'Earlier still' : 'Origin', text: 'More than one idea' };
  return null;
}

const OriginLine: React.FC<Nav & { word: string; wordId: string; origin: WordOrigin; bases: WordDossier[]; rootIds: string[]; date?: string | null }> = ({
  core,
  word,
  wordId,
  origin,
  bases,
  rootIds,
  date,
  onSelectWord,
  onSelectRoot,
}) => {
  const rungs = rungsFor(origin, bases);
  const oldest: WordOrigin = bases.length ? bases[bases.length - 1] : origin;
  const end = statusRow(oldest, rungs.length > 0);
  const today = origin.today ?? (origin.parts && !origin.parts.of ? origin.parts.items : null);
  const surface = Boolean(origin.today) || origin.parts?.kind === 'surface';
  const unsure = oldest.doubt && !end && !oldest.lineage.some((s) => s.uncertain) && !oldest.parts?.uncertain;

  return (
    <>
      <ol className="wp-chron" aria-label={`Where “${word}” came from, starting today`}>
        <li style={tint('english')}>
          <small>
            English
            {date && <span>{date}</span>}
          </small>
          <div>
            <b className="now">{word}</b>
            {today && today.length > 1 && (
              <>
                <p>
                  {surface
                    ? 'Its parts today:'
                    : origin.parts?.kind === 'blend'
                      ? origin.parts.uncertain
                        ? 'Possibly a blend of:'
                        : 'A blend of:'
                      : origin.parts?.uncertain
                        ? 'Possibly built from:'
                        : 'Built from:'}
                </p>
                <PartTiles core={core} items={today} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />
              </>
            )}
          </div>
        </li>
        {[...rungs].reverse().map(({ step, parts, uncertainParts }, i) => {
          const form = showForm(step.form) || step.translit || '';
          const proto = step.langName.startsWith('Proto-');
          const root = rootIds.map((r) => core.rootMap.get(r)).find((r) => r && r.lang === step.lang && showForm(r.form) === showForm(step.form));
          const pageId = step.lang === 'en' ? step.form.toLowerCase() : '';
          const open = root ? () => onSelectRoot(root.id) : pageId && pageId !== wordId && core.indexMap.has(pageId) ? () => onSelectWord(pageId) : null;
          const body = (
            <>
              {form}
              {step.translit && step.translit !== form && <span className="tr"> {step.translit}</span>}
            </>
          );
          return (
            <li key={`${step.lang}-${form}-${i}`} style={tint(kindOfStep(step))} className={step.uncertain ? 'maybe' : proto ? 'proto' : undefined}>
              <small>{step.langName}</small>
              <div>
                {step.relation && <p className="rel">{step.relation}</p>}
                {step.uncertain && <p className="rel">possibly</p>}
                {open ? (
                  <button type="button" className={`form ${step.lang === 'en' ? 'en' : ''}`} onClick={open}>
                    {body}
                  </button>
                ) : (
                  <b className={step.lang === 'en' ? 'en' : undefined}>{body}</b>
                )}
                <PieNotationHelper form={form} lang={step.lang} />
                {step.meaning && <em>“{step.meaning}”</em>}
                {step.literal && step.literal !== step.meaning && <em>literally “{step.literal}”</em>}
                {step.also && (
                  <p>
                    {step.also.join} {step.also.langName !== step.langName && `${step.also.langName} `}
                    <i>{showForm(step.also.form)}</i>
                  </p>
                )}
                {parts && parts.length > 1 && (
                  <>
                    <p>{uncertainParts ? 'Possibly made of:' : 'Made of:'}</p>
                    <PartTiles core={core} items={parts} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />
                  </>
                )}
              </div>
            </li>
          );
        })}
        {end && (
          <li className="unknown">
            <small>{end.head}</small>
            <div>
              <b>{end.text}</b>
            </div>
          </li>
        )}
      </ol>
      {rungs.some((x) => x.step.langName.startsWith('Proto-')) && (
        <p className="wp-after">A * marks a form worked out by comparing languages. It was never found in writing.</p>
      )}
      {unsure && <p className="wp-after">The dictionary isn’t sure about part of this.</p>}
      {!rungs.length && !end && !today && (
        <p className="wp-after">{origin.etymologyText ? 'The note below doesn’t give a clear line, so none is drawn.' : `There’s no origin note for “${word}” yet.`}</p>
      )}
    </>
  );
};

const Note: React.FC<{ raw: string }> = ({ raw }) => {
  const paragraphs = useMemo(() => splitNote(raw), [raw]);
  return (
    <div className="wp-note">
      {paragraphs.map((p, i) => (
        <p key={i}>{renderNoteText(p)}</p>
      ))}
    </div>
  );
};

const OtherRow: React.FC<Nav & { dossier: WordDossier; origin: OtherOrigin; index: number }> = ({ dossier, origin, index, ...nav }) => {
  const [open, setOpen] = useState(false);
  const gloss = dossier.senses.find((s) => s.o === index)?.gloss;
  return (
    <div className="wp-other">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>
          <b>{dossier.word}</b> <em>{origin.pos?.join(', ')}</em>
          {gloss && <small>{gloss}</small>}
        </span>
        <ChevronDown size={20} className={`chevron-rot ${open ? 'open' : ''}`} />
      </button>
      {open && (
        <div>
          <OriginLine {...nav} word={dossier.word} wordId={dossier.id} origin={origin} bases={[]} rootIds={[]} />
          {origin.etymologyText && <Note raw={origin.etymologyText} />}
        </div>
      )}
    </div>
  );
};

/** Where the word came from: the line back, its parts and the note they were read from. */
export const OriginTab: React.FC<Nav & { dossier: WordDossier; bases: WordDossier[]; date: string | null }> = ({ dossier, bases, date, ...nav }) => {
  const others = dossier.others ?? [];
  const which = others.length > 0 && dossier.pos.length > 0 ? dossier.pos[0] : dossier.about && dossier.pos.length > 1 ? dossier.about : null;
  return (
    <>
      <Group title={which ? `The ${which}` : undefined}>
        <OriginLine
          {...nav}
          word={dossier.word}
          wordId={dossier.id}
          origin={dossier}
          bases={bases}
          rootIds={[...dossier.rootIds, ...bases.flatMap((b) => b.rootIds)]}
          date={date}
        />
        {dossier.mixed && <p className="wp-after">The note covers more than one origin. The line follows the first.</p>}
      </Group>
      {others.length > 0 && (
        <Group title={others.length === 1 ? 'Same spelling, another word' : 'Same spelling, other words'}>
          {others.map((o, i) => (
            <OtherRow key={i} {...nav} dossier={dossier} origin={o} index={i + 1} />
          ))}
        </Group>
      )}
      {dossier.etymologyText && (
        <Group title="The dictionary’s note">
          <Note raw={dossier.etymologyText} />
          <p className="wp-after">From Wiktionary. The line above is read from this note.</p>
        </Group>
      )}
    </>
  );
};
