import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Earth, Link2 } from 'lucide-react';
import type { IndexEntry, LineageStep, RootEntry, WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import {
  loadCognates,
  loadDoublets,
  type CognateTuple,
  type CognatesData,
  type LexiconCore,
} from '../lib/lexiconStore';
import type { DoubletPair } from '../lib/doubletsData';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { PieNotationHelper } from './PieNotationHelper';
import { CountryFlag } from './CountryFlag';
import {
  classifyOriginVisual,
  getOriginVisualStyle,
  ORIGIN_VISUAL_STYLE,
  OriginGlyph,
  type OriginVisualKind,
} from './OriginBadge';

interface UnifiedEtymologyTimelineProps {
  core: LexiconCore;
  dossier: WordDossier;
  baseDossier?: WordDossier | null;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

const LANG_CODE_LABELS: Record<string, string> = {
  'ine-pro': 'Proto-Indo-European',
  'gem-pro': 'Proto-Germanic',
  'itc-pro': 'Proto-Italic',
  'cel-pro': 'Proto-Celtic',
  'grk-pro': 'Proto-Hellenic',
  'la': 'Latin',
  'la-lat': 'Late Latin',
  'la-med': 'Medieval Latin',
  'la-vul': 'Vulgar Latin',
  'la-new': 'New Latin',
  'grc': 'Ancient Greek',
  'el': 'Greek',
  'fro': 'Old French',
  'frm': 'Middle French',
  'fr': 'French',
  'xno': 'Anglo-Norman',
  'pro': 'Old Occitan',
  'roa-oit': 'Old Italian',
  'it': 'Italian',
  'es': 'Spanish',
  'pt': 'Portuguese',
  'enm': 'Middle English',
  'ang': 'Old English',
  'non': 'Old Norse',
  'de': 'German',
  'gmh': 'Middle High German',
  'goh': 'Old High German',
  'nl': 'Dutch',
  'dum': 'Middle Dutch',
  'ar': 'Arabic',
  'sa': 'Sanskrit',
  'fa': 'Persian',
  'he': 'Hebrew',
  'ja': 'Japanese',
  'zh': 'Chinese',
};

function friendlyLangName(lang: string, fallbackName: string): string {
  if (LANG_CODE_LABELS[lang]) return LANG_CODE_LABELS[lang];
  if (fallbackName && fallbackName !== lang) return fallbackName;
  return fallbackName || lang;
}

function foldNorm(s: string): string {
  return sanitizeHistoricalForm(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

interface TimelineRung {
  key: string;
  form: string;
  lang: string;
  langName: string;
  meaning?: string;
  visual: OriginVisualKind;
  root?: RootEntry;
  cousins: IndexEntry[];
  totalRootWords?: number;
  isCurrent?: boolean;
  isSecondary?: boolean;
}

const RAIL_LIMIT = 10;
const EXPANDED_SHORT_LIMIT = 8;

export const UnifiedEtymologyTimeline: React.FC<UnifiedEtymologyTimelineProps> = ({
  core,
  dossier,
  baseDossier = null,
  userWords,
  onSelectWord,
  onSelectRoot,
}) => {
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [cognatesDb, setCognatesDb] = useState<CognatesData | null>(null);
  const [doubletsList, setDoubletsList] = useState<DoubletPair[] | null>(null);

  useEffect(() => {
    setExpandedKeys({});
  }, [dossier.id]);

  useEffect(() => {
    let cancelled = false;
    loadCognates()
      .then((db) => {
        if (!cancelled) setCognatesDb(db);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!dossier.doublets || dossier.doublets.length === 0 || doubletsList) return;
    let cancelled = false;
    loadDoublets()
      .then((list) => {
        if (!cancelled) setDoubletsList(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dossier.doublets, doubletsList]);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const { primaryRungs, secondaryRungs, extraRelated } = useMemo(() => {
    // Prefer baseDossier's richer lineage/roots when dossier is a pure English affix derivation with no roots
    const useBaseEnrichment =
      Boolean(baseDossier) &&
      dossier.rootIds.length === 0 &&
      (baseDossier?.rootIds.length || 0) > 0;

    const effectiveRootIds = useBaseEnrichment
      ? baseDossier!.rootIds
      : dossier.rootIds;

    const attachedRoots: RootEntry[] = effectiveRootIds
      .map((rid) => core.rootMap.get(rid))
      .filter((r): r is RootEntry => Boolean(r));

    let rawSteps: LineageStep[] = useBaseEnrichment
      ? [
          ...baseDossier!.lineage,
          {
            lang: 'en',
            langName: 'English base',
            form: baseDossier!.word,
            relation: 'derived',
            meaning: baseDossier!.senses[0]?.gloss,
          },
        ]
      : [...dossier.lineage];

    // If lineage is empty but we have roots, seed with those roots
    if (rawSteps.length === 0 && attachedRoots.length > 0) {
      rawSteps = attachedRoots.map((r) => ({
        lang: r.lang,
        langName: r.langName,
        form: r.form,
        relation: 'root',
        meaning: r.meaning,
      }));
    }

    // Separate secondary parallel roots (e.g. Proto-Germanic *līką for -ly in `facially`)
    const primaryRoot = attachedRoots[0] || null;
    const secondaryRootSet = new Set<string>(attachedRoots.slice(1).map((r) => r.id));

    const matchRootForStep = (step: LineageStep): RootEntry | undefined => {
      const cleanForm = sanitizeHistoricalForm(step.form).toLowerCase();
      const normForm = foldNorm(step.form);
      // 1. Exact match in attached roots
      const fromAttached = attachedRoots.find(
        (r) =>
          r.lang === step.lang &&
          (sanitizeHistoricalForm(r.form).toLowerCase() === cleanForm ||
            (normForm.length > 0 && foldNorm(r.form) === normForm))
      );
      if (fromAttached) return fromAttached;
      // 2. Match any root in core.roots
      return core.roots.find(
        (r) =>
          r.lang === step.lang &&
          (sanitizeHistoricalForm(r.form).toLowerCase() === cleanForm ||
            (normForm.length > 0 && foldNorm(r.form) === normForm))
      );
    };

    const mainSteps: LineageStep[] = [];
    const secondarySteps: LineageStep[] = [];

    for (let i = 0; i < rawSteps.length; i++) {
      const step = rawSteps[i];
      const matchedRoot = matchRootForStep(step);

      // Push secondary parallel roots into the dashed secondary sub-track
      if (matchedRoot && secondaryRootSet.has(matchedRoot.id)) {
        secondarySteps.push(step);
        continue;
      }

      // Collapse redundant meaning-less intermediate Proto-* inflections directly beneath the same-language proto root
      // (e.g. *dʰeh₁k- and *dʰh₁kyéti right after *dʰeh₁- on `facially`)
      if (
        step.lang.endsWith('-pro') &&
        !step.meaning &&
        !matchedRoot &&
        mainSteps.some((prev) => prev.lang === step.lang)
      ) {
        continue;
      }

      // Skip blank/unrenderable script rungs (e.g. raw Cuneiform with no transliteration)
      const cleanForm = sanitizeHistoricalForm(step.form);
      if (!cleanForm) {
        continue;
      }

      // Deduplicate identical consecutive lang+form
      if (
        mainSteps.some(
          (prev) => prev.lang === step.lang && sanitizeHistoricalForm(prev.form).toLowerCase() === cleanForm.toLowerCase()
        )
      ) {
        continue;
      }

      mainSteps.push(step);
    }

    // Ensure every secondary root appears in secondarySteps even if not listed in lineage
    for (const sr of attachedRoots.slice(1)) {
      const already = secondarySteps.some(
        (st) => st.lang === sr.lang && foldNorm(st.form) === foldNorm(sr.form)
      );
      if (!already) {
        secondarySteps.push({
          lang: sr.lang,
          langName: sr.langName,
          form: sr.form,
          relation: 'root',
          meaning: sr.meaning,
        });
      }
    }

    // Helper: score and sort candidate wordIds (prefer curated/high-tier/clean words)
    const toIndexEntries = (ids: string[], exclude: Set<string>): IndexEntry[] => {
      const res: IndexEntry[] = [];
      for (const id of ids) {
        if (exclude.has(id)) continue;
        const entry = core.indexMap.get(id);
        if (!entry) continue;
        res.push(entry);
      }
      // Prefer tier 1 words and moderate-length recognizable words
      res.sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        return a.word.length - b.word.length;
      });
      return res;
    };

    const claimedWords = new Set<string>([dossier.id]);

    // Build primary rungs from bottom (closest ancestor) up to top (deepest root) so specific rungs claim closer cousins first!
    const buildRungs = (steps: LineageStep[], isSecondary: boolean): TimelineRung[] => {
      const temp: TimelineRung[] = steps.map((step, idx) => {
        const cleanForm = sanitizeHistoricalForm(step.form);
        const langLabel = friendlyLangName(step.lang, step.langName);
        const matchedRoot = matchRootForStep(step);
        const meaningfulGloss =
          step.meaning && !/\broot$/i.test(step.meaning.trim())
            ? step.meaning
            : matchedRoot?.meaning && !/\broot$/i.test(matchedRoot.meaning.trim())
              ? matchedRoot.meaning
              : undefined;

        return {
          key: `${isSecondary ? 'sec' : 'pri'}-${step.lang}-${cleanForm}-${idx}`,
          form: cleanForm,
          lang: step.lang,
          langName: langLabel,
          meaning: meaningfulGloss,
          visual: classifyOriginVisual(step.lang, langLabel),
          root: matchedRoot,
          cousins: [],
          totalRootWords: matchedRoot?.totalWords,
          isSecondary,
        };
      });

      // Populate cousins from most recent rung backwards to deepest root
      for (let i = temp.length - 1; i >= 0; i--) {
        const rung = temp[i];
        const candidateIds: string[] = [];

        // 1. Direct RootEntry match
        if (rung.root) {
          candidateIds.push(...rung.root.wordIds);
        } else if (!isSecondary && primaryRoot) {
          // 2. Match a specific branch inside primaryRoot (e.g. `Old Occitan cavalier` or `Latin faciō`)
          const rungNorm = foldNorm(rung.form);
          const matchingBranch = primaryRoot.branches.find((b) => {
            const bNorm = foldNorm(b.form);
            return rungNorm.length >= 3 && bNorm.includes(rungNorm);
          });
          if (matchingBranch) {
            candidateIds.push(...matchingBranch.wordIds);
          } else if (rungNorm.length >= 4 && (rung.lang === 'la' || rung.lang.startsWith('la-') || rung.lang === 'fro' || rung.lang === 'frm')) {
            // 3. Closer stem-sharing cousins inside primaryRoot (e.g. `faciēs` -> `face`, `facial`, `facade`, `facet`, `surface`)
            const stem = rungNorm.replace(/(?:es|is|us|um|alis|are|ere|ire|io|er|ier|en)$/, '');
            if (stem.length >= 3) {
              const stemMatches = primaryRoot.wordIds.filter((wid) => {
                if (claimedWords.has(wid)) return false;
                return wid.startsWith(stem) || (stem.length >= 4 && wid.includes(stem));
              });
              if (stemMatches.length >= 2) {
                candidateIds.push(...stemMatches);
              }
            }
          }
        }

        // For English base step (e.g. `satisfy` under `satisfying`), include base word itself + derived/related
        if (rung.lang === 'en' && baseDossier) {
          candidateIds.unshift(baseDossier.id, ...(baseDossier.derived || []), ...(baseDossier.related || []));
        }

        const entries = toIndexEntries(Array.from(new Set(candidateIds)), claimedWords);
        if (entries.length > 0) {
          rung.cousins = entries;
          // Claim only the cousins displayed on intermediate rungs so the deepest root still has rich broad cousins
          const claimCap = rung.root ? entries.length : Math.min(entries.length, RAIL_LIMIT);
          for (let k = 0; k < claimCap; k++) {
            claimedWords.add(entries[k].id);
          }
        }
      }

      return temp;
    };

    const pRungs = buildRungs(mainSteps, false);
    const sRungs = buildRungs(secondarySteps, true);

    // Collect unclaimed derived/related words (especially helpful for rootless words like `laconic`, `homosexual`)
    const relatedPool = Array.from(
      new Set([...(dossier.derived || []), ...(dossier.related || [])])
    ).filter((w) => !claimedWords.has(w) && core.indexMap.has(w));
    const extraRel = toIndexEntries(relatedPool, claimedWords);

    return { primaryRungs: pRungs, secondaryRungs: sRungs, extraRelated: extraRel };
  }, [core, dossier, baseDossier]);

  const doublets = useMemo(
    () => (dossier.doublets || []).filter((d) => d !== dossier.id && (core.indexMap.has(d) || !core.isFullLoaded)),
    [dossier, core]
  );

  const doubletNote = useMemo<string | null>(() => {
    if (!doubletsList || doublets.length === 0) return null;
    const wid = dossier.id.toLowerCase();
    const matches = doubletsList.filter(
      (p) => p.left.toLowerCase() === wid || p.right.toLowerCase() === wid
    );
    if (matches.length === 0) return null;
    const doubletSet = new Set(doublets.map((d) => d.toLowerCase()));
    const preferred =
      matches.find((p) => {
        const other = p.left.toLowerCase() === wid ? p.right.toLowerCase() : p.left.toLowerCase();
        return doubletSet.has(other) && p.note && !p.note.startsWith('Both descend from ');
      }) ||
      matches.find((p) => {
        const other = p.left.toLowerCase() === wid ? p.right.toLowerCase() : p.left.toLowerCase();
        return doubletSet.has(other) && Boolean(p.note);
      }) ||
      matches[0];
    return preferred?.note || null;
  }, [doubletsList, doublets, dossier.id]);

  const livingCognates = useMemo<{ items: CognateTuple[]; viaRoot?: string; viaRootColor?: string }>(() => {
    if (!cognatesDb) return { items: [] };
    const direct = cognatesDb.byWord[dossier.id] || (baseDossier ? cognatesDb.byWord[baseDossier.id] : undefined);
    if (direct && direct.length >= 2) {
      return { items: direct };
    }
    const candidateRoots = [
      ...dossier.rootIds,
      ...(baseDossier?.rootIds || []),
    ];
    for (const rid of candidateRoots) {
      const fromRoot = cognatesDb.byRoot[rid];
      if (fromRoot && fromRoot.length >= 2) {
        const rootObj = core.rootMap.get(rid);
        return {
          items: fromRoot,
          viaRoot: rootObj ? sanitizeHistoricalForm(rootObj.form) : undefined,
          viaRootColor: rootObj ? getOriginVisualStyle(rootObj.lang, rootObj.langName).color : undefined,
        };
      }
    }
    if (direct && direct.length > 0) {
      return { items: direct };
    }
    return { items: [] };
  }, [cognatesDb, dossier, baseDossier, core]);

  const renderRung = (rung: TimelineRung, isLastInTrack: boolean) => {
    const isExpanded = Boolean(expandedKeys[rung.key]);
    const hasCousins = rung.cousins.length > 0;
    const styleMeta = ORIGIN_VISUAL_STYLE[rung.visual];
    const shownExpanded = rung.cousins.slice(0, EXPANDED_SHORT_LIMIT);
    const totalAvailable = rung.totalRootWords && rung.totalRootWords > rung.cousins.length
      ? rung.totalRootWords
      : rung.cousins.length;
    const showViewAll = Boolean(rung.root && totalAvailable > shownExpanded.length);

    return (
      <li
        key={rung.key}
        className="uet-rung"
        style={{ paddingBottom: isLastInTrack ? 0 : '1.05rem' }}
      >
        {/* Vertical track line connecting circles */}
        {!isLastInTrack && <span className="uet-line" aria-hidden="true" />}

        {/* Solid white-on-dark borderless origin icon circle */}
        <span
          className="uet-circle"
          style={{
            background: styleMeta.fill,
            color: styleMeta.circleInk,
          }}
          title={rung.langName}
        >
          <OriginGlyph kind={rung.visual} />
        </span>

        {/* Right column: centered 32px header row + consistent gloss line + seamless in-place pill rail */}
        <div style={{ flex: '1 1 0', minWidth: 0, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.45rem',
              minHeight: '24px',
              minWidth: 0,
            }}
          >
            {/* Left: Form (ALWAYS colored by its origin family!) + PIE Helper */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', flexWrap: 'wrap', minWidth: 0, flex: '1 1 auto' }}>
              {rung.root ? (
                <button
                  type="button"
                  onClick={() => onSelectRoot(rung.root!.id)}
                  className="word-specimen"
                  style={{
                    fontSize: '1.16rem',
                    fontWeight: 500,
                    fontStyle: 'italic',
                    color: styleMeta.color,
                    lineHeight: 1.25,
                    padding: 0,
                    textAlign: 'left',
                    textDecoration: 'underline',
                    textDecorationStyle: 'dotted',
                    textUnderlineOffset: '3px',
                  }}
                  title={`Open full ${rung.form} root family`}
                >
                  {rung.form}
                </button>
              ) : (
                <span
                  className="word-specimen"
                  style={{
                    fontSize: '1.14rem',
                    fontWeight: rung.lang === 'en' ? 600 : 500,
                    fontStyle: rung.lang === 'en' ? 'normal' : 'italic',
                    color: styleMeta.color,
                    lineHeight: 1.25,
                  }}
                >
                  {rung.form}
                </span>
              )}

              <PieNotationHelper form={rung.form} lang={rung.lang} />
            </div>

            {/* Right: Language label aligned to a single vertical column + consistent 36px chevron slot */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem', flexShrink: 0, marginRight: '-0.35rem' }}>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: 'var(--ink-muted)',
                  textAlign: 'right',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.2,
                }}
              >
                {rung.langName}
              </span>
              {hasCousins ? (
                <button
                  type="button"
                  className="bare-icon-btn touch-icon-btn"
                  onClick={() => toggleExpand(rung.key)}
                  aria-expanded={isExpanded}
                  aria-label={isExpanded ? `Collapse ${rung.form} related words` : `Expand ${rung.form} related words`}
                  style={{
                    color: isExpanded ? styleMeta.color : 'var(--ink-muted)',
                  }}
                >
                  <ChevronDown
                    size={20}
                    className={`chevron-rot ${isExpanded ? 'open' : ''}`}
                  />
                </button>
              ) : (
                <span style={{ width: '36px', height: '32px', flexShrink: 0 }} aria-hidden="true" />
              )}
            </div>
          </div>

          {/* Meaning ALWAYS rendered cleanly underneath the form for consistent vertical rhythm */}
          {rung.meaning && (
            <div style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.4, marginTop: '-0.12rem' }}>
              “{rung.meaning.length > 64 ? `${rung.meaning.slice(0, 62)}…` : rung.meaning}”
            </div>
          )}

          {/* Seamless In-Place Pill Rail: collapses to horizontal rail, expands cleanly to multi-line wrap with ZERO box shift */}
          {hasCousins && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: 0 }}>
              <div
                className={isExpanded ? 'pill-rail-expanded' : 'pill-rail'}
                role="list"
                aria-label={`Words from ${rung.form}`}
              >
                {(isExpanded ? shownExpanded : rung.cousins.slice(0, RAIL_LIMIT)).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    role="listitem"
                    className="chip chip-clickable"
                    onClick={() => onSelectWord(entry.id)}
                    style={{
                      padding: '0.24rem 0.68rem',
                      fontSize: '0.86rem',
                      flexShrink: 0,
                    }}
                  >
                    <span className={`status-dot ${userWords[entry.id]?.status || 'undiscovered'}`} />
                    <span className="word-specimen" style={{ fontSize: '0.96rem', fontWeight: 500 }}>
                      {entry.word}
                    </span>
                  </button>
                ))}
              </div>

              {isExpanded && showViewAll && rung.root && (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  <button
                    type="button"
                    onClick={() => onSelectRoot(rung.root!.id)}
                    style={{
                      fontSize: '0.86rem',
                      fontWeight: 600,
                      color: styleMeta.color,
                      padding: '0.15rem 0.1rem',
                    }}
                  >
                    View all {totalAvailable} →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </li>
    );
  };

  const hasTimeline = primaryRungs.length > 0 || secondaryRungs.length > 0;
  const currentStyle = ORIGIN_VISUAL_STYLE.english;
  const relatedExpanded = Boolean(expandedKeys['__related__']);

  return (
    <section
      className="card dossier-card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.1rem',
      }}
    >
      <div className="eyebrow" style={{ color: 'var(--root-accent)' }}>
        Etymology &amp; Word Family
      </div>

      {/* PRIMARY DESCENT TIMELINE */}
      {hasTimeline ? (
        <ol className="uet-list">
          {primaryRungs.map((rung) => renderRung(rung, false))}

          {/* Modern English Terminal Rung (vertically centered with 32px circle & aligned right column) */}
          <li className="uet-rung" style={{ paddingBottom: 0 }}>
            <span
              className="uet-circle"
              style={{
                background: currentStyle.fill,
                color: currentStyle.circleInk,
              }}
              title="Modern English"
            >
              <OriginGlyph kind="english" />
            </span>

            <div
              style={{
                flex: '1 1 0',
                minWidth: 0,
                minHeight: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span
                className="word-specimen"
                style={{
                  fontSize: '1.22rem',
                  fontWeight: 700,
                  color: 'var(--ink-primary)',
                  lineHeight: 1,
                  paddingTop: '0.16em',
                  overflowWrap: 'anywhere',
                }}
              >
                {dossier.word}
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.15rem', flexShrink: 0, marginRight: '-0.35rem' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent)', whiteSpace: 'nowrap', lineHeight: 1 }}>
                  Modern English
                </span>
                <span style={{ width: '36px', height: '32px', flexShrink: 0 }} aria-hidden="true" />
              </div>
            </div>
          </li>
        </ol>
      ) : (
        <div style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
          No mapped ancient lineage steps for <span className="word-specimen" style={{ fontWeight: 600 }}>{dossier.word}</span> yet.
        </div>
      )}

      {/* SECONDARY PARALLEL AFFIX / COMPOUND ROOT SUB-TRACK */}
      {secondaryRungs.length > 0 && (
        <div
          style={{
            paddingTop: '0.95rem',
            borderTop: '1px dashed var(--border-strong)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            minWidth: 0,
          }}
        >
          <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
            Additional Root / Affix Origin
          </div>
          <ol className="uet-list">
            {secondaryRungs.map((rung, idx) => renderRung(rung, idx === secondaryRungs.length - 1))}
          </ol>
        </div>
      )}

      {/* DOUBLETS CALLOUT (e.g. cavalier / chevalier) */}
      {doublets.length > 0 && (
        <div
          style={{
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.35rem 0.5rem',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'var(--accent)',
              }}
            >
              <Link2 size={14} /> Etymological Doublets
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Same source, different path</span>
          </div>
          <div className="pill-rail">
            {doublets.map((d) => (
              <button
                key={d}
                type="button"
                className="chip chip-clickable"
                onClick={() => onSelectWord(d)}
                style={{ padding: '0.24rem 0.7rem', flexShrink: 0, fontWeight: 500 }}
              >
                <span className={`status-dot ${userWords[d]?.status || 'undiscovered'}`} />
                <span className="word-specimen" style={{ fontSize: '1rem', fontWeight: 500 }}>{d}</span>
              </button>
            ))}
          </div>
          {doubletNote && (
            <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
              {doubletNote}
            </div>
          )}
        </div>
      )}

      {/* DERIVED & RELATED RAIL (seamless in-place expansion without grey wrapper box) */}
      {extraRelated.length > 0 && (
        <div
          style={{
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            minWidth: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
              Derived &amp; Related
            </span>
            <button
              type="button"
              className="bare-icon-btn touch-icon-btn"
              onClick={() => toggleExpand('__related__')}
              aria-expanded={relatedExpanded}
              aria-label={relatedExpanded ? 'Collapse derived words' : 'Expand derived words'}
              style={{
                marginRight: '-0.35rem',
                color: relatedExpanded ? 'var(--accent)' : 'var(--ink-muted)',
              }}
            >
              <ChevronDown
                size={20}
                className={`chevron-rot ${relatedExpanded ? 'open' : ''}`}
              />
            </button>
          </div>

          <div className={relatedExpanded ? 'pill-rail-expanded' : 'pill-rail'}>
            {extraRelated.slice(0, relatedExpanded ? 16 : RAIL_LIMIT).map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="chip chip-clickable"
                onClick={() => onSelectWord(entry.id)}
                style={{ padding: '0.24rem 0.68rem', flexShrink: 0 }}
              >
                <span className={`status-dot ${userWords[entry.id]?.status || 'undiscovered'}`} />
                <span className="word-specimen" style={{ fontSize: '0.96rem', fontWeight: 500 }}>
                  {entry.word}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* LIVING COGNATES ACROSS LANGUAGES (Earth Icon + Custom Crisp SVG Flags) */}
      {livingCognates.items.length > 0 && (
        <div
          style={{
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.55rem',
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.35rem 0.5rem',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                letterSpacing: '0.07em',
                textTransform: 'uppercase',
                color: 'var(--root-accent)',
              }}
            >
              <Earth size={15} /> Living Cognates
            </span>
            {livingCognates.viaRoot && (
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                via{' '}
                <span
                  className="word-specimen"
                  style={{ fontStyle: 'italic', fontWeight: 500, color: livingCognates.viaRootColor || 'var(--root-accent)' }}
                >
                  {livingCognates.viaRoot}
                </span>
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
            {livingCognates.items.map(([code, langName, form, gloss], i) => (
              <div
                key={`${code}-${form}-${i}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.42rem',
                  padding: '0.3rem 0.68rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  maxWidth: '100%',
                }}
                title={`${langName}: ${form}${gloss ? ` (“${gloss}”)` : ''}`}
              >
                <CountryFlag code={code} title={langName} />
                <span
                  className="word-specimen"
                  style={{
                    fontSize: '0.98rem',
                    fontWeight: 600,
                    color: 'var(--ink-primary)',
                    lineHeight: 1.15,
                  }}
                >
                  {form}
                </span>
                {gloss && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', lineHeight: 1.15 }}>
                    “{gloss}”
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FORMATTED HISTORICAL NOTE (sentence-safe cleanup + styled roots & glosses) */}
      {dossier.etymologyText && <FormattedEtymologyNote raw={dossier.etymologyText} />}
    </section>
  );
};

/**
 * Cleans legacy mid-word/mid-bracket 900-char Wiktionary truncations, splits dense
 * multi-sentence blocks into scannable paragraphs, and highlights quoted glosses
 * and reconstructed Proto-* roots inline.
 */
function sanitizeAndSplitEtymology(raw: string): string[] {
  let text = raw
    // Clean Cuneiform/Egyptian Hieroglyphs/Phoenician glyphs that render as tofu boxes, keeping transliteration
    .replace(/[\u{12000}-\u{1467F}\u{10800}-\u{109FF}]+\s*\(([^,)]+),\s*([^)]+)\)/gu, '$1 ($2)')
    .replace(/[\u{12000}-\u{1467F}\u{10800}-\u{109FF}]+/gu, '')
    .normalize('NFD')
    .replace(/\u0306/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/\bCognates\s+Cognate with\b/gi, 'Cognate with')
    .replace(/\bfurther possible etymology and cognates\s+/gi, '\n')
    .replace(/\s+\*\s+(?=[A-Z])/g, '; ')
    .trim();

  // Detect abrupt truncation (missing terminal punctuation or unclosed bracket/paren/quote)
  const hasUnclosedBracket = (text.match(/\[/g) || []).length > (text.match(/\]/g) || []).length;
  const hasUnclosedParen = (text.match(/\(/g) || []).length > (text.match(/\)/g) || []).length;
  const hasUnclosedQuote = (text.match(/“/g) || []).length > (text.match(/”/g) || []).length;
  const endsCleanly = /[.!?”\])]$/.test(text);

  if (!endsCleanly || hasUnclosedBracket || hasUnclosedParen || hasUnclosedQuote) {
    // Snap back to the last complete sentence ending outside parentheses
    let depth = 0;
    let lastSentenceEnd = -1;
    let lastClauseEnd = -1;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0) {
        if ((ch === '.' || ch === '!' || ch === '?') && (i === text.length - 1 || text[i + 1] === ' ')) {
          // Avoid splitting after "c." (circa)
          const before = text.slice(Math.max(0, i - 3), i + 1);
          if (!/\bc\.$|\be\.g\.$|\bi\.e\.$/i.test(before)) {
            lastSentenceEnd = i;
          }
        } else if ((ch === ';' || ch === ',') && text[i + 1] === ' ') {
          lastClauseEnd = i;
        }
      }
    }

    if (lastSentenceEnd >= Math.floor(text.length * 0.35)) {
      text = text.slice(0, lastSentenceEnd + 1).trim();
    } else if (lastClauseEnd >= Math.floor(text.length * 0.35)) {
      text = `${text.slice(0, lastClauseEnd).trim()}…`;
    } else {
      text = text.replace(/\s+\[[^\]]*$/, '').replace(/\s+\S*$/, '').trim();
      if (text && !/[.!?…]$/.test(text)) text += '…';
    }
  }

  // Split into clean sentences (preserving parens and "c. 1562")
  const rawChunks = text.split('\n').flatMap((chunk) => {
    const sentences: string[] = [];
    let start = 0;
    let depth = 0;
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (depth === 0 && (ch === '.' || ch === '!' || ch === '?') && chunk[i + 1] === ' ') {
        const before = chunk.slice(Math.max(0, i - 4), i + 1);
        const after = chunk.slice(i + 2, i + 6);
        if (!/\bc\.$|\bed\.$|\bvol\.$|\bno\.$/i.test(before) && /^[A-Z]/.test(after)) {
          sentences.push(chunk.slice(start, i + 1).trim());
          start = i + 2;
        }
      }
    }
    const tail = chunk.slice(start).trim();
    if (tail) sentences.push(tail);
    return sentences;
  });

  // Group into breathable paragraphs: break before new topics or whenever a paragraph is already substantial
  const paragraphs: string[] = [];
  let current = '';
  const TOPIC_STARTERS = /^(?:The noun|The verb|The adjective|Spelling|Cognate|Doublet|Compare|Equivalent|By surface|Previous|First appears|Coined|In the|Later|Originally)/i;

  for (const s of rawChunks) {
    if (!current) {
      current = s;
    } else if (current.length > 220 || s.length > 220 || TOPIC_STARTERS.test(s)) {
      paragraphs.push(current);
      current = s;
    } else {
      current = `${current} ${s}`;
    }
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}

function renderFormattedSentence(paragraph: string): React.ReactNode {
  // Highlight reconstructed Proto-* roots (*dwóh₁, *gʰeh₁bʰ-) and quoted glosses (“...”)
  const tokenRx = /(\*[a-zA-Z\u00C0-\u024F\u02B0-\u02FF\u1D00-\u1EFF\u2080-\u2089-]+|“[^”]{1,120}”)/g;
  const parts = paragraph.split(tokenRx);
  return parts.map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith('*') && seg.length >= 2) {
      return (
        <span
          key={i}
          className="word-specimen"
          style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--root-accent)' }}
        >
          {seg}
        </span>
      );
    }
    if (seg.startsWith('“') && seg.endsWith('”')) {
      return (
        <span
          key={i}
          className="word-specimen"
          style={{ fontStyle: 'italic', color: 'var(--ink-secondary)' }}
        >
          {seg}
        </span>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

const FormattedEtymologyNote: React.FC<{ raw: string }> = ({ raw }) => {
  const paragraphs = useMemo(() => sanitizeAndSplitEtymology(raw), [raw]);
  if (paragraphs.length === 0) return null;

  return (
    <div
      style={{
        paddingTop: '0.95rem',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.6rem',
      }}
    >
      <div className="eyebrow" style={{ fontSize: '0.74rem' }}>
        Historical Note
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {paragraphs.map((p, idx) => (
          <p
            key={idx}
            style={{
              margin: 0,
              fontSize: '0.97rem',
              color: 'var(--ink-primary)',
              lineHeight: 1.66,
              overflowWrap: 'break-word',
            }}
          >
            {renderFormattedSentence(p)}
          </p>
        ))}
      </div>
    </div>
  );
};

