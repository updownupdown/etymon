import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LineageStep, OtherOrigin, WordDossier, WordOrigin } from '../types/lexicon';
import { loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { relationText } from '../lib/origin';
import { renderNoteText, splitNote } from '../lib/noteText';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { PieNotationHelper } from './PieNotationHelper';
import { classifyOriginVisual, ORIGIN_VISUAL_STYLE, OriginGlyph } from './OriginBadge';
import { WordAnatomy } from './WordAnatomy';

interface OriginCardProps {
  core: LexiconCore;
  dossier: WordDossier;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

/** Follows "built from this English word" links, so "facially" can show where "facial" came from. */
function useBaseWords(core: LexiconCore, dossier: WordDossier): WordDossier[] {
  const [bases, setBases] = useState<{ id: string; list: WordDossier[] }>({ id: '', list: [] });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list: WordDossier[] = [];
      let next = dossier.base;
      while (next && list.length < 4 && next !== dossier.id && !list.some((b) => b.id === next)) {
        const b = await loadWordDossier(core, next).catch(() => null);
        if (!b) break;
        list.push(b);
        next = b.base;
      }
      if (!cancelled) setBases({ id: dossier.id, list });
    })();
    return () => {
      cancelled = true;
    };
  }, [core, dossier]);
  return bases.id === dossier.id ? bases.list : [];
}

interface Rung {
  step: LineageStep;
  /** The note this stage was read from belongs to this English word, when it isn't the page's own. */
  isBase?: boolean;
}

function rungsFor(origin: WordOrigin, bases: WordDossier[]): Rung[] {
  if (bases.length === 0) return origin.lineage.map((step) => ({ step }));
  const out: Rung[] = [];
  for (let i = bases.length - 1; i >= 0; i--) {
    const b = bases[i];
    // A base that was itself built from another base repeats that word as its only step.
    if (i === bases.length - 1) out.push(...b.lineage.map((step) => ({ step })));
    const child: WordOrigin = i === 0 ? origin : bases[i - 1];
    const link = child.lineage.length === 1 && child.lineage[0].lang === 'en' ? child.lineage[0].relation : undefined;
    out.push({ step: { lang: 'en', langName: 'English', form: b.word, relation: link }, isBase: true });
  }
  return out;
}

function statusText(origin: WordOrigin, hasLine: boolean): string | null {
  if (origin.end === 'unknown') return hasLine ? 'Before that, the origin is unknown.' : 'The origin is unknown.';
  if (origin.end === 'disputed') {
    return hasLine ? 'Before that, the note gives more than one possibility.' : 'The note gives more than one possibility.';
  }
  if (origin.doubt && !origin.lineage.some((s) => s.uncertain) && !origin.parts?.uncertain) {
    return 'The note isn’t sure about part of this.';
  }
  return null;
}

interface LineProps {
  core: LexiconCore;
  word: string;
  wordId: string;
  origin: WordOrigin;
  bases: WordDossier[];
  rootIds: string[];
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

const OriginLine: React.FC<LineProps> = ({ core, word, wordId, origin, bases, rootIds, onSelectWord, onSelectRoot }) => {
  const rungs = rungsFor(origin, bases);
  // The note that reaches furthest back decides how the line ends.
  const oldest: WordOrigin = bases.length ? bases[bases.length - 1] : origin;
  const status = statusText(oldest, rungs.length > 0);

  if (rungs.length === 0) {
    if (status) return <div className="origin-status">{status}</div>;
    if (origin.parts) return null;
    return (
      <div className="origin-status">
        {origin.etymologyText ? 'The note doesn’t give a clear line, so none is drawn.' : `No origin note for “${word}” yet.`}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      <ol className="uet-list" aria-label={`Where “${word}” came from, oldest first`}>
        {rungs.map(({ step }, i) => {
          const visual = ORIGIN_VISUAL_STYLE[classifyOriginVisual(step.lang, step.langName)];
          const form = sanitizeHistoricalForm(step.form) || step.translit || '';
          const root = rootIds
            .map((r) => core.rootMap.get(r))
            .find((r) => r && r.lang === step.lang && sanitizeHistoricalForm(r.form) === sanitizeHistoricalForm(step.form));
          const pageId = step.lang === 'en' ? step.form.toLowerCase() : '';
          const open = root
            ? () => onSelectRoot(root.id)
            : pageId && pageId !== wordId && core.indexMap.has(pageId)
              ? () => onSelectWord(pageId)
              : null;
          const text = (
            <>
              {form}
              {step.translit && step.translit !== form && <span className="origin-translit"> {step.translit}</span>}
            </>
          );
          return (
            <li key={`${step.lang}-${form}-${i}`} className="uet-rung" style={{ paddingBottom: '0.72rem' }}>
              <span className="uet-line" aria-hidden="true" />
              <span className="uet-circle" style={{ background: visual.fill, color: visual.circleInk }} aria-hidden="true">
                <OriginGlyph kind={classifyOriginVisual(step.lang, step.langName)} />
              </span>
              <div style={{ flex: '1 1 0', minWidth: 0 }}>
                <div className="origin-rung-row">
                  <div className="origin-rung-form">
                    {step.uncertain && <span className="origin-maybe">possibly</span>}
                    {open ? (
                      <button
                        type="button"
                        className="word-specimen origin-form origin-form-link"
                        style={{ color: visual.color, fontStyle: step.lang === 'en' ? 'normal' : 'italic' }}
                        onClick={open}
                        title={root ? `Words from ${form}` : `Open ${form}`}
                      >
                        {text}
                      </button>
                    ) : (
                      <span
                        className="word-specimen origin-form"
                        style={{ color: visual.color, fontStyle: step.lang === 'en' ? 'normal' : 'italic' }}
                      >
                        {text}
                      </span>
                    )}
                    <PieNotationHelper form={form} lang={step.lang} />
                  </div>
                  <span className="origin-lang">{step.langName}</span>
                </div>
                {step.also && (
                  <div className="origin-sub">
                    {step.also.join}{' '}
                    {step.also.langName !== step.langName && <>{step.also.langName} </>}
                    <span className="word-specimen" style={{ fontStyle: 'italic' }}>
                      {sanitizeHistoricalForm(step.also.form)}
                    </span>
                  </div>
                )}
                {(step.meaning || step.literal) && (
                  <div className="origin-gloss">
                    {step.meaning && <>“{step.meaning}”</>}
                    {step.literal && step.literal !== step.meaning && (
                      <>
                        {step.meaning && ', '}literally “{step.literal}”
                      </>
                    )}
                  </div>
                )}
                {step.relation && <div className="origin-sub">↓ {relationText(step.relation)}</div>}
              </div>
            </li>
          );
        })}
        <li className="uet-rung" style={{ paddingBottom: 0 }}>
          <span
            className="uet-circle"
            style={{ background: ORIGIN_VISUAL_STYLE.english.fill, color: ORIGIN_VISUAL_STYLE.english.circleInk }}
            aria-hidden="true"
          >
            <OriginGlyph kind="english" />
          </span>
          <div className="origin-rung-row" style={{ flex: '1 1 0', minWidth: 0 }}>
            <span className="word-specimen origin-form" style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
              {word}
            </span>
            <span className="origin-lang" style={{ color: 'var(--accent)' }}>
              English today
            </span>
          </div>
        </li>
      </ol>
      {status && <div className="origin-status">{status}</div>}
    </div>
  );
};

const OriginNote: React.FC<{ raw: string }> = ({ raw }) => {
  const paragraphs = useMemo(() => splitNote(raw), [raw]);
  if (paragraphs.length === 0) return null;
  return (
    <div className="origin-note">
      {paragraphs.map((p, i) => (
        <p key={i}>{renderNoteText(p)}</p>
      ))}
    </div>
  );
};

const POS_ORDER = (pos?: string[]) => (pos && pos.length ? pos.join(', ') : '');

const OtherOriginRow: React.FC<{
  core: LexiconCore;
  dossier: WordDossier;
  origin: OtherOrigin;
  index: number;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}> = ({ core, dossier, origin, index, onSelectWord, onSelectRoot }) => {
  const [open, setOpen] = useState(false);
  const gloss = dossier.senses.find((s) => s.o === index)?.gloss;
  return (
    <div className="origin-other">
      <button type="button" className="origin-other-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span style={{ minWidth: 0 }}>
          <span className="word-specimen" style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--ink-primary)' }}>
            {dossier.word}
          </span>{' '}
          <em style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>{POS_ORDER(origin.pos)}</em>
          {gloss && <span className="origin-other-gloss">{gloss}</span>}
        </span>
        <ChevronDown size={20} className={`chevron-rot ${open ? 'open' : ''}`} style={{ flexShrink: 0, color: 'var(--ink-muted)' }} />
      </button>
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', padding: '0.2rem 0 0.4rem' }}>
          <WordAnatomy origin={origin} core={core} onSelectWord={onSelectWord} />
          <OriginLine
            core={core}
            word={dossier.word}
            wordId={dossier.id}
            origin={origin}
            bases={[]}
            rootIds={[]}
            onSelectWord={onSelectWord}
            onSelectRoot={onSelectRoot}
          />
          <OriginNote raw={origin.etymologyText} />
        </div>
      )}
    </div>
  );
};

/** Where the word came from: the line, its parts and the note they were read from. */
export const OriginCard: React.FC<OriginCardProps> = ({ core, dossier, onSelectWord, onSelectRoot }) => {
  const bases = useBaseWords(core, dossier);
  const others = dossier.others ?? [];
  return (
    <section className="card dossier-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }} aria-label="Origin">
      <h2 className="eyebrow" style={{ margin: 0, color: 'var(--root-accent)' }}>
        Origin
        {others.length > 0 && dossier.pos.length > 0 && ` of the ${dossier.pos[0]}`}
        {others.length === 0 && dossier.about && dossier.pos.length > 1 && ` of the ${dossier.about}`}
      </h2>

      <WordAnatomy origin={dossier} core={core} onSelectWord={onSelectWord} />

      <OriginLine
        core={core}
        word={dossier.word}
        wordId={dossier.id}
        origin={dossier}
        bases={bases}
        rootIds={[...dossier.rootIds, ...bases.flatMap((b) => b.rootIds)]}
        onSelectWord={onSelectWord}
        onSelectRoot={onSelectRoot}
      />

      {dossier.mixed && (
        <div className="origin-status">The note covers more than one origin. The line follows the first.</div>
      )}

      {dossier.etymologyText && <OriginNote raw={dossier.etymologyText} />}

      {others.length > 0 && (
        <div className="origin-others">
          <div className="origin-sub" style={{ fontWeight: 600 }}>
            {others.length === 1 ? 'Same spelling, another word' : 'Same spelling, other words'}
          </div>
          {others.map((o, i) => (
            <OtherOriginRow
              key={`${dossier.id}-${i}`}
              core={core}
              dossier={dossier}
              origin={o}
              index={i + 1}
              onSelectWord={onSelectWord}
              onSelectRoot={onSelectRoot}
            />
          ))}
        </div>
      )}
    </section>
  );
};
