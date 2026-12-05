import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Link2 } from 'lucide-react';
import type { IndexEntry, LineageStep, RootEntry, WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import type { LexiconCore } from '../lib/lexiconStore';
import { sanitizeHistoricalForm } from './LinguisticPrimitives';
import { PieNotationHelper } from './PieNotationHelper';

interface UnifiedEtymologyTimelineProps {
  core: LexiconCore;
  dossier: WordDossier;
  baseDossier?: WordDossier | null;
  userWords: Record<string, UserWordRecord>;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

type OriginVisualKind = 'pie' | 'latin' | 'greek' | 'french' | 'germanic' | 'global' | 'english';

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

function classifyOriginVisual(lang: string, langName: string): OriginVisualKind {
  const l = lang.toLowerCase();
  const n = langName.toLowerCase();
  if (l === 'en') return 'english';
  if (l === 'ine-pro' || l.endsWith('-pro')) {
    if (l === 'gem-pro' || n.includes('germanic')) return 'germanic';
    return 'pie';
  }
  if (l === 'grc' || l === 'el' || n.includes('greek') || n.includes('hellenic')) return 'greek';
  if (l === 'fro' || l === 'frm' || l === 'fr' || l === 'xno' || n.includes('french') || n.includes('norman')) return 'french';
  if (
    l === 'la' ||
    l.startsWith('la-') ||
    l.startsWith('roa-') ||
    l === 'it' ||
    l === 'pro' ||
    l === 'es' ||
    l === 'pt' ||
    n.includes('latin') ||
    n.includes('italian') ||
    n.includes('occitan') ||
    n.includes('spanish')
  ) {
    return 'latin';
  }
  if (
    l === 'ang' ||
    l === 'enm' ||
    l === 'non' ||
    l === 'de' ||
    l === 'nl' ||
    l === 'gmh' ||
    l === 'goh' ||
    l === 'dum' ||
    n.includes('english') ||
    n.includes('german') ||
    n.includes('norse') ||
    n.includes('dutch')
  ) {
    return 'germanic';
  }
  return 'global';
}

const ORIGIN_VISUAL_STYLE: Record<OriginVisualKind, { bg: string; color: string; border: string }> = {
  pie: { bg: 'var(--root-soft)', color: 'var(--root-accent)', border: 'var(--root-accent)' },
  latin: { bg: 'var(--accent-soft)', color: 'var(--origin-latin)', border: 'var(--origin-latin)' },
  greek: { bg: 'var(--root-soft)', color: 'var(--origin-greek)', border: 'var(--origin-greek)' },
  french: { bg: 'var(--ipa-soft)', color: 'var(--origin-french)', border: 'var(--origin-french)' },
  germanic: { bg: 'var(--accent-sage-soft)', color: 'var(--origin-germanic)', border: 'var(--origin-germanic)' },
  global: { bg: 'var(--set-soft)', color: 'var(--origin-arabic)', border: 'var(--origin-arabic)' },
  english: { bg: 'var(--accent)', color: 'var(--accent-ink)', border: 'var(--accent)' },
};

const OriginGlyph: React.FC<{ kind: OriginVisualKind }> = ({ kind }) => {
  switch (kind) {
    case 'pie':
      // 8-ray ancient proto-root burst
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M8 2.2v11.6M2.2 8h11.6M3.9 3.9l8.2 8.2M12.1 3.9l-8.2 8.2" />
        </svg>
      );
    case 'latin':
      // Classical Roman column
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 3.5h9M4.5 12.5h7M6 3.5v9M8 3.5v9M10 3.5v9" />
        </svg>
      );
    case 'greek':
      // Crisp Omega
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.2 12.2h3.1c-1.3-1-2.1-2.5-2.1-4.3a3.8 3.8 0 1 1 7.6 0c0 1.8-.8 3.3-2.1 4.3h3.1" />
        </svg>
      );
    case 'french':
      // Minimal fleur-de-lis motif
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2.5v10.5M4.5 9.8h7M8 5.2c-1.8-1-3.5.3-3 2.3.3 1.1 1.4 1.8 3 2.3M8 5.2c1.8-1 3.5.3 3 2.3-.3 1.1-1.4 1.8-3 2.3" />
        </svg>
      );
    case 'germanic':
      // Runic / northern twig
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2.5v11M8 7.5L4.5 4M8 7.5L11.5 4" />
        </svg>
      );
    case 'global':
      // Four-point compass star
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 1.8l1.6 4.6L14.2 8l-4.6 1.6L8 14.2l-1.6-4.6L1.8 8l4.6-1.6L8 1.8z" />
        </svg>
      );
    case 'english':
      // Crisp diamond mark for Modern English
      return (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M8 2.2L13.8 8 8 13.8 2.2 8 8 2.2z" />
        </svg>
      );
  }
};

function foldNorm(s: string): string {
  return sanitizeHistoricalForm(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, '')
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

  useEffect(() => {
    setExpandedKeys({});
  }, [dossier.id]);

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
          (sanitizeHistoricalForm(r.form).toLowerCase() === cleanForm || foldNorm(r.form) === normForm)
      );
      if (fromAttached) return fromAttached;
      // 2. Match any root in core.roots
      return core.roots.find(
        (r) =>
          r.lang === step.lang &&
          (sanitizeHistoricalForm(r.form).toLowerCase() === cleanForm || foldNorm(r.form) === normForm)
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

      // Deduplicate identical consecutive lang+form
      const cleanForm = sanitizeHistoricalForm(step.form);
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
    () => (dossier.doublets || []).filter((d) => d !== dossier.id && core.indexMap.has(d)),
    [dossier, core]
  );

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

        {/* Origin-specific circular icon */}
        <span
          className="uet-circle"
          style={{
            background: styleMeta.bg,
            color: styleMeta.color,
            borderColor: styleMeta.border,
          }}
          title={rung.langName}
        >
          <OriginGlyph kind={rung.visual} />
        </span>

        {/* Right column: header row + inline pill rail or expanded glossed list */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: '0.55rem',
            }}
          >
            {/* Left: Form + PIE Helper + Meaning */}
            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.38rem', flexWrap: 'wrap', minWidth: 0 }}>
              {rung.root ? (
                <button
                  type="button"
                  onClick={() => onSelectRoot(rung.root!.id)}
                  className="word-specimen"
                  style={{
                    fontSize: '1.16rem',
                    fontWeight: 700,
                    fontStyle: 'italic',
                    color: styleMeta.color,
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
                    fontWeight: 600,
                    fontStyle: rung.lang === 'en' ? 'normal' : 'italic',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {rung.form}
                </span>
              )}

              <PieNotationHelper form={rung.form} lang={rung.lang} />

              {rung.meaning && (
                <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.35 }}>
                  “{rung.meaning.length > 52 ? `${rung.meaning.slice(0, 50)}…` : rung.meaning}”
                </span>
              )}
            </div>

            {/* Right: Language label + bare chevron (NO count next to chevron!) */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: 'var(--ink-muted)',
                  textAlign: 'right',
                  whiteSpace: 'nowrap',
                }}
              >
                {rung.langName}
              </span>
              {hasCousins && (
                <button
                  type="button"
                  className="bare-icon-btn"
                  onClick={() => toggleExpand(rung.key)}
                  aria-expanded={isExpanded}
                  aria-label={isExpanded ? `Collapse ${rung.form} related words` : `Expand ${rung.form} related words`}
                  style={{ padding: '0.2rem', color: isExpanded ? styleMeta.color : 'var(--ink-muted)' }}
                >
                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              )}
            </div>
          </div>

          {/* Default Collapsed State: Horizontal Scrollable Pill Rail */}
          {hasCousins && !isExpanded && (
            <div className="pill-rail" role="list" aria-label={`Words from ${rung.form}`}>
              {rung.cousins.slice(0, RAIL_LIMIT).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  role="listitem"
                  className="chip chip-clickable"
                  onClick={() => onSelectWord(entry.id)}
                  style={{
                    padding: '0.22rem 0.65rem',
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
          )}

          {/* Expanded State: Stacked 2-Column Glossed List + "View all N →" at bottom */}
          {hasCousins && isExpanded && (
            <div
              className="view-enter"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                padding: '0.55rem 0.65rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                  gap: '0.35rem 0.65rem',
                }}
              >
                {shownExpanded.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectWord(entry.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.35rem 0.45rem',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.08rem',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      minWidth: 0,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.34rem', minWidth: 0 }}>
                      <span className={`status-dot ${userWords[entry.id]?.status || 'undiscovered'}`} />
                      <span className="word-specimen" style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                        {entry.word}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--ink-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.shortGloss}
                    </span>
                  </button>
                ))}
              </div>

              {showViewAll && rung.root && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', paddingTop: '0.15rem' }}>
                  <button
                    type="button"
                    onClick={() => onSelectRoot(rung.root!.id)}
                    style={{
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--root-accent)',
                      padding: '0.2rem 0.1rem',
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
      className="card"
      style={{
        padding: '1.35rem 1.45rem',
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

          {/* Modern English Terminal Rung */}
          <li className="uet-rung" style={{ paddingBottom: 0 }}>
            <span
              className="uet-circle"
              style={{
                background: currentStyle.bg,
                color: currentStyle.color,
                borderColor: currentStyle.border,
              }}
              title="Modern English"
            >
              <OriginGlyph kind="english" />
            </span>

            <div
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="word-specimen" style={{ fontSize: '1.22rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                {dossier.word}
              </span>
              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                Modern English
              </span>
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
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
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
                style={{ padding: '0.24rem 0.7rem', flexShrink: 0, fontWeight: 600 }}
              >
                <span className={`status-dot ${userWords[d]?.status || 'undiscovered'}`} />
                <span className="word-specimen" style={{ fontSize: '1rem' }}>{d}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* DERIVED & RELATED RAIL (for unclaimed derived words & rootless words like laconic / homosexual) */}
      {extraRelated.length > 0 && (
        <div
          style={{
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
              Derived &amp; Related
            </span>
            <button
              type="button"
              className="bare-icon-btn"
              onClick={() => toggleExpand('__related__')}
              aria-expanded={relatedExpanded}
              aria-label={relatedExpanded ? 'Collapse derived words' : 'Expand derived words'}
              style={{ padding: '0.2rem', color: relatedExpanded ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              {relatedExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>

          {!relatedExpanded ? (
            <div className="pill-rail">
              {extraRelated.slice(0, RAIL_LIMIT).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="chip chip-clickable"
                  onClick={() => onSelectWord(entry.id)}
                  style={{ padding: '0.22rem 0.65rem', flexShrink: 0 }}
                >
                  <span className={`status-dot ${userWords[entry.id]?.status || 'undiscovered'}`} />
                  <span className="word-specimen" style={{ fontSize: '0.96rem', fontWeight: 500 }}>
                    {entry.word}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div
              className="view-enter"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                gap: '0.35rem 0.65rem',
                padding: '0.55rem 0.65rem',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              {extraRelated.slice(0, 14).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectWord(entry.id)}
                  style={{
                    textAlign: 'left',
                    padding: '0.35rem 0.45rem',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.08rem',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    minWidth: 0,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.34rem' }}>
                    <span className={`status-dot ${userWords[entry.id]?.status || 'undiscovered'}`} />
                    <span className="word-specimen" style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {entry.word}
                    </span>
                  </span>
                  <span
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--ink-secondary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {entry.shortGloss}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONCISE HISTORICAL NOTE (Wiktionary Prose Reference) */}
      {dossier.etymologyText && (
        <p
          style={{
            margin: 0,
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '0.88rem',
            color: 'var(--ink-secondary)',
            lineHeight: 1.6,
          }}
        >
          {dossier.etymologyText}
        </p>
      )}
    </section>
  );
};
