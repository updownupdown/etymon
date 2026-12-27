import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Earth, Link2 } from 'lucide-react';
import type { IndexEntry, RootEntry, WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { loadCognates, loadDoublets, type CognateTuple, type CognatesData, type LexiconCore } from '../lib/lexiconStore';
import type { DoubletPair } from '../lib/doubletsData';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { CountryFlag } from './CountryFlag';
import { getOriginVisualStyle } from './OriginBadge';

const RAIL_LIMIT = 10;
const EXPANDED_LIMIT = 16;

interface WordFamilyCardProps {
  core: LexiconCore;
  dossier: WordDossier;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

const WordChip: React.FC<{ id: string; word: string; status?: string; onSelect: (id: string) => void }> = ({
  id,
  word,
  status,
  onSelect,
}) => (
  <button
    type="button"
    className="chip chip-clickable"
    onClick={() => onSelect(id)}
    style={{ padding: '0.24rem 0.68rem', fontSize: '0.86rem', flexShrink: 0 }}
  >
    <span className={`status-dot ${status || 'undiscovered'}`} />
    <span className="word-specimen" style={{ fontSize: '0.96rem', fontWeight: 500 }}>
      {word}
    </span>
  </button>
);

/** Words that share a source with this one, each group backed by the origin notes. */
export const WordFamilyCard: React.FC<WordFamilyCardProps> = ({ core, dossier, userWords, onSelectWord, onSelectRoot }) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [cognates, setCognates] = useState<CognatesData | null>(null);
  const [doubletPairs, setDoubletPairs] = useState<DoubletPair[] | null>(null);

  useEffect(() => setExpanded({}), [dossier.id]);
  useEffect(() => {
    let cancelled = false;
    loadCognates().then((db) => !cancelled && setCognates(db));
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!dossier.doublets?.length || doubletPairs) return;
    let cancelled = false;
    loadDoublets().then((list) => !cancelled && setDoubletPairs(list));
    return () => {
      cancelled = true;
    };
  }, [dossier.doublets, doubletPairs]);

  const { roots, related } = useMemo(() => {
    const seen = new Set<string>([dossier.id]);
    const pick = (ids: string[]): IndexEntry[] =>
      Array.from(new Set(ids))
        .filter((id) => !seen.has(id))
        .map((id) => core.indexMap.get(id))
        .filter((e): e is IndexEntry => Boolean(e))
        .sort((a, b) => a.tier - b.tier || a.word.length - b.word.length);
    const groups: Array<{ root: RootEntry; words: IndexEntry[] }> = [];
    for (const rid of dossier.rootIds) {
      const root = core.rootMap.get(rid);
      if (!root) continue;
      const words = pick(root.wordIds);
      if (!words.length) continue;
      groups.push({ root, words });
      for (const w of words) seen.add(w.id);
    }
    return { roots: groups, related: pick([...(dossier.derived || []), ...(dossier.related || [])]) };
  }, [core, dossier]);

  const doublets = useMemo(
    () => (dossier.doublets || []).filter((d) => d !== dossier.id && (core.indexMap.has(d) || !core.isFullLoaded)),
    [dossier, core]
  );
  const doubletNote = useMemo(() => {
    const twins = new Set(doublets);
    return (
      doubletPairs?.find(
        (p) => p.note && ((p.left === dossier.id && twins.has(p.right)) || (p.right === dossier.id && twins.has(p.left)))
      )?.note || null
    );
  }, [doubletPairs, doublets, dossier.id]);

  const relatives = useMemo<{ items: CognateTuple[]; via?: RootEntry }>(() => {
    if (!cognates) return { items: [] };
    const own = cognates.byWord[dossier.id];
    if (own?.length) return { items: own };
    for (const rid of dossier.rootIds) {
      const shared = cognates.byRoot[rid];
      if (shared?.length) return { items: shared, via: core.rootMap.get(rid) };
    }
    return { items: [] };
  }, [cognates, dossier, core]);

  if (!roots.length && !related.length && !doublets.length && !relatives.items.length) return null;

  const rail = (key: string, words: IndexEntry[]) => (
    <div className={expanded[key] ? 'pill-rail-expanded' : 'pill-rail'} role="list">
      {words.slice(0, expanded[key] ? EXPANDED_LIMIT : RAIL_LIMIT).map((e) => (
        <WordChip key={e.id} id={e.id} word={e.word} status={userWords[e.id]?.status} onSelect={onSelectWord} />
      ))}
    </div>
  );
  const chevron = (key: string, label: string) => (
    <button
      type="button"
      className="bare-icon-btn touch-icon-btn"
      onClick={() => setExpanded((p) => ({ ...p, [key]: !p[key] }))}
      aria-expanded={Boolean(expanded[key])}
      aria-label={`${expanded[key] ? 'Collapse' : 'Expand'} ${label}`}
      style={{ marginRight: '-0.35rem', color: expanded[key] ? 'var(--accent)' : 'var(--ink-muted)' }}
    >
      <ChevronDown size={20} className={`chevron-rot ${expanded[key] ? 'open' : ''}`} />
    </button>
  );

  return (
    <section className="card dossier-card family-card" aria-label="Word family">
      <h2 className="eyebrow" style={{ margin: 0, color: 'var(--root-accent)' }}>
        Word family
      </h2>

      {roots.map(({ root, words }) => (
        <div key={root.id} className="family-group">
          <div className="family-head">
            <span style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', minWidth: 0 }}>
              Also from {root.langName}{' '}
              <button
                type="button"
                className="word-specimen origin-form-link"
                style={{ fontStyle: 'italic', fontSize: '1.06rem', color: getOriginVisualStyle(root.lang, root.langName).color, padding: 0 }}
                onClick={() => onSelectRoot(root.id)}
              >
                {sanitizeHistoricalForm(root.form) || root.translit}
              </button>
              {root.meaning && <> “{root.meaning}”</>}
            </span>
            {words.length > 3 && chevron(root.id, `words from ${root.form}`)}
          </div>
          {rail(root.id, words)}
          {expanded[root.id] && words.length > EXPANDED_LIMIT && (
            <button type="button" className="family-more" onClick={() => onSelectRoot(root.id)}>
              All {root.totalWords} words →
            </button>
          )}
        </div>
      ))}

      {doublets.length > 0 && (
        <div className="family-group">
          <div className="family-head">
            <span className="family-label" style={{ color: 'var(--accent)' }}>
              <Link2 size={14} /> Doublets
            </span>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>Same source, different path</span>
          </div>
          <div className="pill-rail">
            {doublets.map((d) => (
              <WordChip key={d} id={d} word={core.indexMap.get(d)?.word || d} status={userWords[d]?.status} onSelect={onSelectWord} />
            ))}
          </div>
          {doubletNote && <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>{doubletNote}</div>}
        </div>
      )}

      {related.length > 0 && (
        <div className="family-group">
          <div className="family-head">
            <span className="family-label">Related words</span>
            {related.length > 3 && chevron('related', 'related words')}
          </div>
          {rail('related', related)}
        </div>
      )}

      {relatives.items.length > 0 && (
        <div className="family-group">
          <div className="family-head">
            <span className="family-label" style={{ color: 'var(--root-accent)' }}>
              <Earth size={15} /> In other languages
            </span>
            {relatives.via && (
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                also from <em className="word-specimen">{sanitizeHistoricalForm(relatives.via.form)}</em>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
            {relatives.items.map(([code, langName, form, gloss], i) => (
              <div key={`${code}-${form}-${i}`} className="relative-chip" title={langName}>
                <CountryFlag code={code} title={langName} />
                <span className="word-specimen" style={{ fontSize: '0.98rem', fontWeight: 600, lineHeight: 1.15 }}>
                  {form}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.15 }}>
                  {langName}
                  {gloss ? ` “${gloss}”` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
