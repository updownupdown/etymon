import React, { useMemo, useState } from 'react';
import { ChevronRight, Clock, Dices, GitBranch, Globe, Repeat, Type } from 'lucide-react';
import type { SenseItem, WordDossier } from '../../types/lexicon';
import type { LexiconCore } from '../../lib/lexiconStore';
import type { NuanceGroup } from '../../lib/nuancePairs';
import { isPlainCompound, kindOfWord, showForm, whySentence, type WordTab } from '../../lib/wordStory';
import type { OriginVisualKind } from '../OriginBadge';
import { HighlightedQuote } from '../WordAnatomy';
import { IpaStudio } from '../IpaStudio';
import { Group, RichText, Tile, tint } from './parts';

const ICON: Record<Exclude<WordTab, 'Word'>, React.ComponentType<{ size?: number }>> = {
  Origin: Clock,
  Letters: Type,
  Meanings: Repeat,
  Family: GitBranch,
  Abroad: Globe,
};

const SHOWN = 2;
const SOURCE_NAME: Record<string, string> = { Latin: 'Latin', Greek: 'Greek', French: 'French', Germanic: 'Germanic', Norse: 'Old Norse', Arabic: 'Arabic', Sanskrit: 'Sanskrit' };

interface SameIdea {
  sense: SenseItem;
  rows: Array<{ source: string; kind: OriginVisualKind; words: Array<{ id: string; word: string; me?: boolean }> }>;
}

/** Words for one meaning that reached English from different places. */
function sameIdea(core: LexiconCore, d: WordDossier): SameIdea | null {
  for (const sense of d.senses) {
    if (sense.o || !sense.synonyms?.length) continue;
    const by = new Map<string, Array<{ id: string; word: string; me?: boolean }>>();
    const own = core.indexMap.get(d.id);
    if (own && own.origin !== 'Other') by.set(own.origin, [{ id: d.id, word: d.word, me: true }]);
    for (const s of sense.synonyms) {
      const e = core.indexMap.get(s.toLowerCase());
      if (!e || e.origin === 'Other' || e.id === d.id) continue;
      const list = by.get(e.origin) ?? [];
      if (list.length < 4) by.set(e.origin, [...list, { id: e.id, word: e.word }]);
    }
    if (by.size < 2) continue;
    return {
      sense,
      rows: [...by].map(([source, words]) => ({ source, kind: kindOfWord(core, words[0].id), words })),
    };
  }
  return null;
}

const Alike: React.FC<{ label: string; words?: string[]; core: LexiconCore; onSelectWord: (id: string) => void }> = ({ label, words, core, onSelectWord }) => {
  const known = (words ?? []).filter((w) => core.indexMap.has(w.toLowerCase()));
  if (!known.length) return null;
  return (
    <p className="alike">
      <span>{label}</span>
      {known.map((w, i) => (
        <React.Fragment key={w}>
          {i > 0 && ', '}
          <button type="button" onClick={() => onSelectWord(w.toLowerCase())}>
            {w}
          </button>
        </React.Fragment>
      ))}
    </p>
  );
};

export const WordTabMain: React.FC<{
  core: LexiconCore;
  dossier: WordDossier;
  bases: WordDossier[];
  tabs: Array<{ id: Exclude<WordTab, 'Word'>; hint: string }>;
  notice: React.ReactNode;
  quote: { text: string; author?: string } | null;
  nuance: NuanceGroup | null;
  ipaAccent: 'us' | 'uk';
  onAccentChange: (a: 'us' | 'uk') => void;
  onJumpToIpaLab: (symbol: string) => void;
  onOpenTab: (id: string) => void;
  onSelectWord: (id: string) => void;
  onSurpriseMe: () => void;
}> = ({ core, dossier, bases, tabs, notice, quote, nuance, ipaAccent, onAccentChange, onJumpToIpaLab, onOpenTab, onSelectWord, onSurpriseMe }) => {
  const [all, setAll] = useState(false);
  const why = useMemo(() => whySentence(dossier, bases), [dossier, bases]);
  const idea = useMemo(() => sameIdea(core, dossier), [core, dossier]);
  const senses = all ? dossier.senses : dossier.senses.slice(0, SHOWN);
  const example = quote ? null : (dossier.senses.find((s) => !s.o && s.examples?.length)?.examples?.[0].replace(/^["“](.*)["”]$/s, '$1') ?? null);
  const related = useMemo(() => {
    const seen = new Set([dossier.id]);
    return [...(dossier.derived ?? []), ...(dossier.related ?? [])]
      .filter((id) => core.indexMap.has(id) && !seen.has(id) && seen.add(id))
      .map((id) => core.indexMap.get(id)!)
      .sort((a, b) => a.tier - b.tier || a.word.length - b.word.length)
      .slice(0, 16);
  }, [core, dossier]);

  return (
    <>
      <Group className="first">
        {notice}
        {why && (
          <p className="wp-why">
            <RichText text={why} />
          </p>
        )}
        <ol className={`wp-defs ${why ? 'ruled' : ''}`}>
          {senses.map((s, i) => {
            const meta = [...(s.pos && s.pos.trim().toLowerCase() !== dossier.pos[0]?.toLowerCase() ? [s.pos.trim().toLowerCase()] : []), ...(s.tags ?? []).map((t) => t.toLowerCase())];
            const another = Boolean(s.o) && s.o !== senses[i - 1]?.o;
            return (
              <li key={i}>
                {another && <p className="another">Another word spelled “{dossier.word}”</p>}
                <span>{i + 1}.</span>
                <div>
                  {s.gloss} {meta.length > 0 && <small>{meta.join(', ')}</small>}
                  {all && s.examples?.[0] && s.examples[0] !== example && <HighlightedQuote text={s.examples[0]} targetWord={dossier.word} />}
                  {s !== idea?.sense && <Alike label="Similar" words={s.synonyms} core={core} onSelectWord={onSelectWord} />}
                  <Alike label="Opposite" words={s.antonyms} core={core} onSelectWord={onSelectWord} />
                </div>
              </li>
            );
          })}
        </ol>
        {dossier.senses.length > SHOWN && (
          <button type="button" className="wp-more" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : `${dossier.senses.length - SHOWN} more`}
          </button>
        )}
      </Group>

      {tabs.length > 0 && (
        <Group title="More about this word">
          <div className="wp-look">
            {tabs.map(({ id, hint }) => {
              const Icon = ICON[id];
              return (
                <button key={id} type="button" onClick={() => onOpenTab(id)}>
                  <i>
                    <Icon size={20} />
                  </i>
                  <span>
                    <small>{id}</small>
                    {hint}
                  </span>
                  <ChevronRight size={16} />
                </button>
              );
            })}
          </div>
        </Group>
      )}

      {isPlainCompound(dossier) && (
        <Group title={dossier.parts!.kind === 'blend' ? 'A blend of' : 'Built from'}>
          <ul className="wp-tiles">
            {dossier.parts!.items.map((p, i) => {
              const e = core.indexMap.get(p.form.toLowerCase());
              return (
                <Tile
                  key={i}
                  kind={e ? kindOfWord(core, e.id) : 'global'}
                  word={showForm(p.form)}
                  note={p.meaning ? `“${p.meaning}”` : undefined}
                  onOpen={e ? () => onSelectWord(e.id) : undefined}
                />
              );
            })}
          </ul>
        </Group>
      )}

      {idea && (
        <Group title={`Same idea, ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][idea.rows.length] ?? idea.rows.length} sources`}>
          {idea.sense !== dossier.senses[0] && <p className="wp-lead">{idea.sense.gloss}</p>}
          <ul className="wp-layers">
            {idea.rows.map((r) => (
              <li key={r.source} style={tint(r.kind)}>
                <span>
                  {r.words.map((w, i) => (
                    <React.Fragment key={w.id}>
                      {i > 0 && ', '}
                      {w.me ? <b>{w.word}</b> : <button type="button" onClick={() => onSelectWord(w.id)}>{w.word}</button>}
                    </React.Fragment>
                  ))}
                </span>
                <small>{SOURCE_NAME[r.source] ?? r.source}</small>
              </li>
            ))}
          </ul>
        </Group>
      )}

      {related.length > 0 && (
        <Group title="Related words">
          <ul className="wp-tiles flow small">
            {related.map((e) => (
              <Tile key={e.id} kind={kindOfWord(core, e.id)} word={e.word} onOpen={() => onSelectWord(e.id)} />
            ))}
          </ul>
        </Group>
      )}

      {nuance && (
        <Group title="Often confused">
          <dl className="wp-conf">
            {nuance.words.map((n) => {
              const id = n.word.toLowerCase();
              return (
                <div key={id}>
                  <dt>{id !== dossier.id && core.indexMap.has(id) ? <button type="button" onClick={() => onSelectWord(id)}>{n.word}</button> : n.word}</dt>
                  <dd>{n.note.charAt(0).toUpperCase() + n.note.slice(1)}</dd>
                </div>
              );
            })}
          </dl>
        </Group>
      )}

      {(quote || example) && (
        <Group title="In a sentence">
          <HighlightedQuote text={quote?.text ?? example!} author={quote?.author} targetWord={dossier.word} />
        </Group>
      )}

      {(dossier.ipa.us || dossier.ipa.uk) && (
        <Group title="How it sounds">
          <IpaStudio dossier={dossier} defaultAccent={ipaAccent} onAccentChange={onAccentChange} onJumpToIpaLab={onJumpToIpaLab} />
        </Group>
      )}

      <button type="button" className="wp-random" onClick={onSurpriseMe}>
        <Dices size={17} /> Random word
      </button>
    </>
  );
};
