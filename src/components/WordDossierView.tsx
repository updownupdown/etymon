import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, Check, Home, Plus, Search, Volume2, X } from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { CustomSet, UserWordRecord } from '../types/user';
import {
  loadAttestations,
  loadCognates,
  loadDoublets,
  loadNuances,
  loadQuotes,
  loadWordDossier,
  type CognatesData,
  type FormKind,
  type LexiconCore,
} from '../lib/lexiconStore';
import type { DoubletPair } from '../lib/doubletsData';
import { playWordPronunciation } from '../lib/ipaData';
import { pickBestQuote } from '../lib/literaryQuotes';
import { getNuanceGroupForWord } from '../lib/nuancePairs';
import { abroadHint, familyHint, hasOrigin, insightFor, originHint, relatives, type WordTab } from '../lib/wordStory';
import { LoadingSpinner } from './LoadingSpinner';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';
import { everydayForm, readAddress } from '../lib/everydayForms';
import { findWord, FORM_KIND_TEXT, suggestWords, type FoundWord } from '../lib/findWord';
import { WordPager, type PagerTab } from './word/WordPager';
import { WordTabMain } from './word/WordTabMain';
import { OriginTab } from './word/OriginTab';
import { FamilyTab } from './word/FamilyTab';
import { AbroadTab, LettersTab, MeaningsTab } from './word/MoreTabs';
import '../styles/word-page.css';

interface WordDossierViewProps {
  core: LexiconCore;
  wordId: string;
  userWords: Record<string, UserWordRecord>;
  customSets: CustomSet[];
  ipaAccent: 'us' | 'uk';
  onAccentChange: (accent: 'us' | 'uk') => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onSetKnowledgeLevel: (wordId: string, level: KnowledgeLevel) => void;
  onToggleWordInSet: (setId: string, wordId: string) => void;
  onCreateCustomSet: (title: string, initialWordId?: string) => void;
  onSurpriseMe: () => void;
  onJumpToIpaLab: (symbol: string) => void;
  onOpenSearch: () => void;
  onGoHome: () => void;
}

/** Everything the page shows about one word, fetched together so that its tabs don't pop in one by one. */
interface Loaded {
  dossier: WordDossier;
  /** The words this one was built from, nearest first: "facially" comes from "facial", then "face". */
  bases: WordDossier[];
  /** Set when the address held another form of this word, such as "cajoled". */
  found: FoundWord | null;
  date: string | null;
  cognates: CognatesData;
  doubletPairs: DoubletPair[] | null;
}

async function loadBases(core: LexiconCore, dossier: WordDossier): Promise<WordDossier[]> {
  const list: WordDossier[] = [];
  let next = dossier.base;
  while (next && list.length < 4 && next !== dossier.id && !list.some((b) => b.id === next)) {
    const b = await loadWordDossier(core, next).catch(() => null);
    if (!b) break;
    list.push(b);
    next = b.base;
  }
  return list;
}

/** Bars of a sound recording: the header's button plays the word, as the sound card further down does. */
const HearButton: React.FC<{ dossier: WordDossier; accent: 'us' | 'uk' }> = ({ dossier, accent }) => {
  const [playing, setPlaying] = useState(false);
  const ipa = (accent === 'uk' ? dossier.ipa.uk || dossier.ipa.us : dossier.ipa.us || dossier.ipa.uk)?.replace(/[\u0361\u035c]/g, '');
  const audio = accent === 'uk' ? dossier.audio?.uk || dossier.audio?.us : dossier.audio?.us || dossier.audio?.uk;
  return (
    <button
      type="button"
      className="wp-hear"
      aria-label={`Listen to ${dossier.word}`}
      onClick={async () => {
        if (playing) return;
        setPlaying(true);
        await playWordPronunciation(dossier.word, audio, accent);
        setPlaying(false);
      }}
    >
      {ipa && <span className="mono-ipa">{ipa}</span>}
      {playing ? (
        <span className="soundwave" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      ) : (
        <Volume2 size={19} />
      )}
    </button>
  );
};

export const WordDossierView: React.FC<WordDossierViewProps> = ({
  core,
  wordId: address,
  userWords,
  customSets,
  ipaAccent,
  onAccentChange,
  onSelectWord,
  onSelectRoot,
  onSetKnowledgeLevel,
  onToggleWordInSet,
  onCreateCustomSet,
  onSurpriseMe,
  onJumpToIpaLab,
  onOpenSearch,
  onGoHome,
}) => {
  const { id: wordId, own } = readAddress(address);
  const [page, setPage] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [, setEnrichTick] = useState(0);
  const goRef = useRef<((id: string) => void) | null>(null);
  const dossier = page?.dossier ?? null;

  // Bookmark / Save-to-Set Popover
  const [bookmarkOpen, setBookmarkOpen] = useState(false);
  const [newSetName, setNewSetName] = useState('');
  const bookmarkBtnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  const pageId = dossier?.id ?? wordId;
  const record = userWords[pageId];
  const isBookmarked = customSets.some((s) => s.wordIds.includes(pageId));

  useEffect(() => {
    setBookmarkOpen(false);
    setNewSetName('');
  }, [wordId]);

  useEffect(() => {
    let active = true;
    Promise.all([loadNuances(), loadQuotes()])
      .then(() => {
        if (active) setEnrichTick((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!bookmarkOpen) return;
    const updatePos = () => {
      const btn = bookmarkBtnRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth;
      const width = Math.min(280, vw - 24);
      const left = Math.max(12, Math.min(rect.right - width, vw - width - 12));
      const top = Math.min(rect.bottom + 8, window.innerHeight - 280);
      setPopoverCoords({ top: Math.max(12, top), left, width });
    };
    updatePos();
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (bookmarkBtnRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setBookmarkOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBookmarkOpen(false);
    };
    window.addEventListener('resize', updatePos);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', updatePos);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [bookmarkOpen]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    (async () => {
      // A spelling that is nearly always a form of another word leads to that word.
      let word = !own && everydayForm(wordId) ? null : await loadWordDossier(core, wordId);
      let found: FoundWord | null = null;
      if (!word) {
        found = await findWord(wordId);
        if (found) word = await loadWordDossier(core, found.entry.id);
      }
      if (cancelled) return;
      if (!word) {
        setPage(null);
        setLoading(false);
        return;
      }
      const [bases, dates, cognates, pairs] = await Promise.all([
        loadBases(core, word),
        loadAttestations(),
        loadCognates(),
        word.doublets?.length ? loadDoublets() : null,
      ]);
      if (cancelled) return;
      setPage({ dossier: word, bases, found, date: dates[word.id] || null, cognates, doubletPairs: pairs });
      setLoading(false);
    })().catch(() => {
      if (cancelled) return;
      setPage(null);
      setLoadErr('Could not load this word. If you are offline, download the Offline Pack in Settings.');
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [core, wordId, own, retryNonce]);

  // The tab a reader was on comes back with the phone's Back button; a word opened afresh starts on its first tab.
  const rememberTab = useCallback((id: string) => {
    window.history.replaceState({ ...window.history.state, wordTab: id }, '');
  }, []);

  const buildTabs = (): PagerTab[] => {
    if (!page) return [];
    const { dossier: d, bases, found, date, cognates, doubletPairs } = page;
    const insight = insightFor(d.id);
    const list: Array<{ id: Exclude<WordTab, 'Word'>; hint: string; node: React.ReactNode }> = [];
    if (hasOrigin(d)) {
      list.push({
        id: 'Origin',
        hint: originHint(d, bases),
        node: <OriginTab core={core} dossier={d} bases={bases} date={date} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />,
      });
    }
    if (insight?.letters) list.push({ id: 'Letters', hint: insight.letters.hint, node: <LettersTab story={insight.letters} sources={insight.sources} /> });
    if (insight?.meanings) list.push({ id: 'Meanings', hint: insight.meanings.hint, node: <MeaningsTab story={insight.meanings} sources={insight.sources} /> });
    const doublets = (d.doublets ?? []).filter((x) => x !== d.id && (core.indexMap.has(x) || !core.isFullLoaded));
    if (d.rootIds.length || doublets.length) {
      list.push({
        id: 'Family',
        hint: familyHint(core, d) ?? 'Words from the same source.',
        node: <FamilyTab core={core} dossier={d} doublets={doublets} doubletPairs={doubletPairs} onSelectWord={onSelectWord} onSelectRoot={onSelectRoot} />,
      });
    }
    const rel = relatives(d, cognates);
    if (insight?.abroad || rel.items.length > 1) {
      list.push({
        id: 'Abroad',
        hint: insight?.abroad?.hint ?? abroadHint(rel.items),
        node: <AbroadTab core={core} dossier={d} groups={insight?.abroad?.groups} sources={insight?.sources} items={rel.items} via={rel.via} />,
      });
    }
    const everyday = everydayForm(d.id);
    const formTold: [string, string] | undefined = everyday ? [everyday.of, everyday.kind] : d.formOf;
    const formOf = !found?.from && formTold && core.indexMap.has(formTold[0]) ? formTold : null;
    // "made" led here: say what else it is, and where that is.
    const other = found?.from && core.indexMap.has(found.from) ? everydayForm(found.from) : null;
    const notice =
      found?.from || formOf ? (
        <p className="wp-notice" role={found?.from ? 'status' : undefined}>
          {found?.from ? (
            <>
              “{found.from}” is {FORM_KIND_TEXT[found.kind ?? 'form']} <strong>{d.word}</strong>.
              {other && (
                <>
                  {' '}
                  It also has a page of its own:{' '}
                  <button type="button" onClick={() => onSelectWord(found.from!)}>
                    {found.from}
                  </button>
                  {other.also && `, “${other.also}”`}.
                </>
              )}
            </>
          ) : (
            <>
              Also {FORM_KIND_TEXT[(formOf![1] in FORM_KIND_TEXT ? formOf![1] : 'form') as FormKind]}{' '}
              <button type="button" onClick={() => onSelectWord(formOf![0])}>
                {core.indexMap.get(formOf![0])?.word}
              </button>
              .
            </>
          )}
        </p>
      ) : null;
    const main = (
      <WordTabMain
        core={core}
        dossier={d}
        bases={bases}
        tabs={list}
        notice={notice}
        quote={pickBestQuote(d.word)}
        nuance={getNuanceGroupForWord(d.id)}
        ipaAccent={ipaAccent}
        onAccentChange={onAccentChange}
        onJumpToIpaLab={onJumpToIpaLab}
        onOpenTab={(id) => goRef.current?.(id)}
        onSelectWord={onSelectWord}
        onSurpriseMe={onSurpriseMe}
      />
    );
    return [{ id: 'Word', node: main }, ...list.map(({ id, node }) => ({ id, node }))];
  };
  const tabs = buildTabs();

  const handleBookmarkClick = () => {
    if (!dossier) return;
    if (!isBookmarked) {
      // 1-tap instant bookmark into Saved Words, while opening popover to organize further
      onToggleWordInSet('saved', dossier.id);
    }
    setBookmarkOpen((v) => !v);
  };

  const handleAddCustomSet = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSetName.trim();
    if (!title || !dossier) return;
    onCreateCustomSet(title, dossier.id);
    setNewSetName('');
  };

  // Ensure Saved Words always appears as the first option in the popover
  const setsForMenu: CustomSet[] = customSets.some((s) => s.id === 'saved')
    ? customSets
    : [{ id: 'saved', title: 'Saved Words', wordIds: [], createdAt: 0 }, ...customSets];

  const homeButton = (
    <button type="button" className="wp-ic wp-home" onClick={onGoHome} aria-label="Home">
      <Home size={22} />
    </button>
  );
  const searchButton = (
    <button type="button" className="wp-ic wp-search" onClick={onOpenSearch} aria-label="Search words, roots, or IPA">
      <Search size={23} />
    </button>
  );

  if (!dossier || loadErr) {
    return (
      <div className="wp wp-plain">
        <div className="wp-bar">
          {homeButton}
          <span className="wp-gap" />
          {searchButton}
        </div>
        <div className="wp-plain-in">
          {loading ? (
            <LoadingSpinner label={`Loading ${wordId}`} minHeight="42vh" />
          ) : loadErr ? (
            <div className="wp-group wp-err">
              <p>{loadErr}</p>
              <button className="btn btn-primary btn-sm" onClick={() => setRetryNonce((n) => n + 1)}>
                Retry “{wordId}”
              </button>
            </div>
          ) : (
            <MissingWord core={core} word={wordId} onSelectWord={onSelectWord} onOpenSearch={onOpenSearch} />
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <WordPager
        key={dossier.id}
        word={dossier.word}
        goRef={goRef}
        startTab={window.history.state?.wordTab}
        onTab={rememberTab}
        tabs={tabs}
        bar={
          <>
            {homeButton}
            <span className="wp-gap" />
            {searchButton}
            <button
              ref={bookmarkBtnRef}
              type="button"
              className={`wp-ic ${isBookmarked ? 'saved' : ''}`}
              onClick={handleBookmarkClick}
              aria-label={isBookmarked ? 'Manage saved sets for this word' : 'Save this word'}
            >
              <Bookmark size={22} fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
            <KnowledgeBadge record={record} onChangeLevel={(lvl) => onSetKnowledgeLevel(dossier.id, lvl)} size={42} />
          </>
        }
        sub={
          <>
            <HearButton dossier={dossier} accent={ipaAccent} />
            <span>
              {dossier.pos.slice(0, 2).join(', ')}
              {page!.date && ` · ${page!.date}`}
            </span>
          </>
        }
      />
      {/* Save-to-Set Portaled Popover */}
      {bookmarkOpen && dossier && popoverCoords &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Save word to sets"
            style={{
              position: 'fixed',
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
              width: `${popoverCoords.width}px`,
              zIndex: 95,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
              padding: '0.85rem 0.95rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>Save to My Sets</span>
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setBookmarkOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem', maxHeight: '190px', overflowY: 'auto' }}>
              {setsForMenu.map((s) => {
                const included = s.wordIds.includes(dossier.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onToggleWordInSet(s.id, dossier.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.48rem 0.6rem',
                      borderRadius: 'var(--radius-sm)',
                      background: included ? 'var(--set-soft)' : 'var(--bg-subtle)',
                      color: included ? 'var(--set-accent)' : 'var(--ink-primary)',
                      fontSize: '0.9rem',
                      fontWeight: 500,
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <span style={{ fontSize: '0.76rem', opacity: 0.78 }}>{s.wordIds.length}</span>
                      {included && <Check size={15} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddCustomSet} style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                value={newSetName}
                onChange={(e) => setNewSetName(e.target.value)}
                placeholder="New set name…"
                maxLength={40}
                style={{
                  flex: '1 1 0',
                  minWidth: 0,
                  padding: '0.42rem 0.65rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-canvas)',
                  fontSize: '0.86rem',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!newSetName.trim()}
                style={{ padding: '0.42rem 0.65rem', opacity: newSetName.trim() ? 1 : 0.45 }}
                aria-label="Create set"
              >
                <Plus size={15} />
              </button>
            </form>
          </div>,
          document.body
        )}
    </>
  );
};

/** Shown when an address or link holds a word that has no page, with the nearest words to try. */
const MissingWord: React.FC<{
  core: LexiconCore;
  word: string;
  onSelectWord: (wordId: string) => void;
  onOpenSearch: () => void;
}> = ({ core, word, onSelectWord, onOpenSearch }) => {
  const near = useMemo(() => suggestWords(core, word), [core, word]);
  return (
    <div className="card dossier-card missing-word">
      <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.4rem', overflowWrap: 'anywhere' }}>
        No page for “{word}” yet
      </h1>
      {near.length > 0 && (
        <>
          <div style={{ color: 'var(--ink-secondary)' }}>Did you mean one of these?</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {near.map((e) => (
              <button key={e.id} type="button" className="chip chip-clickable" style={{ minHeight: '40px' }} onClick={() => onSelectWord(e.id)}>
                <span className="word-specimen" style={{ fontSize: '1.05rem', fontWeight: 500 }}>
                  {e.word}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      <div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onOpenSearch}>
          <Search size={16} /> Search
        </button>
      </div>
    </div>
  );
};
