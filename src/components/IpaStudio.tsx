import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Volume2 } from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import { playWordPronunciation, tokenizeIpa, type PhonemeInfo } from '../lib/ipaData';

function stripTieBars(s: string): string {
  return s.replace(/[\u0361\u035c]/g, '');
}

/**
 * Computes prefix/middle/suffix diff spans between normalized US and UK IPA transcriptions
 * using phoneme tokens so only genuinely diverging sounds (e.g. /oʊ/ vs /əʊ/) are highlighted.
 */
function computeIpaDiff(
  usRaw: string,
  ukRaw: string
): { usParts: { text: string; diff: boolean }[]; ukParts: { text: string; diff: boolean }[] } | null {
  const usClean = stripTieBars(usRaw).trim();
  const ukClean = stripTieBars(ukRaw).trim();
  if (!usClean || !ukClean || usClean === ukClean) return null;

  const a = tokenizeIpa(usClean.replace(/^[/[]|[/\]]$/g, '')).map((t) => t.text);
  const b = tokenizeIpa(ukClean.replace(/^[/[]|[/\]]$/g, '')).map((t) => t.text);
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let sA = a.length;
  let sB = b.length;
  while (sA > p && sB > p && a[sA - 1] === b[sB - 1]) {
    sA--;
    sB--;
  }
  if (p === a.length && p === b.length) return null;

  const pack = (arr: string[], start: number, end: number) => {
    const out: { text: string; diff: boolean }[] = [];
    if (start > 0) out.push({ text: arr.slice(0, start).join(''), diff: false });
    if (end > start) out.push({ text: arr.slice(start, end).join(''), diff: true });
    if (end < arr.length) out.push({ text: arr.slice(end).join(''), diff: false });
    return out;
  };
  return { usParts: pack(a, p, sA), ukParts: pack(b, p, sB) };
}

interface IpaStudioProps {
  dossier: WordDossier;
  defaultAccent: 'us' | 'uk';
  onAccentChange?: (accent: 'us' | 'uk') => void;
  onJumpToIpaLab?: (symbol: string) => void;
}

export const IpaStudio: React.FC<IpaStudioProps> = ({
  dossier,
  defaultAccent,
  onAccentChange,
  onJumpToIpaLab,
}) => {
  const hasUs = Boolean(dossier.ipa.us);
  const hasUk = Boolean(dossier.ipa.uk);
  const [accent, setAccent] = useState<'us' | 'uk'>(
    defaultAccent === 'uk' && hasUk ? 'uk' : hasUs ? 'us' : hasUk ? 'uk' : 'us'
  );
  const [expanded, setExpanded] = useState(false);
  const [selectedPhoneme, setSelectedPhoneme] = useState<PhonemeInfo | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setExpanded(false);
    setSelectedPhoneme(null);
    setAccent(defaultAccent === 'uk' && hasUk ? 'uk' : hasUs ? 'us' : hasUk ? 'uk' : 'us');
  }, [dossier.id, defaultAccent, hasUs, hasUk]);

  const rawIpa = accent === 'uk' ? dossier.ipa.uk || dossier.ipa.us : dossier.ipa.us || dossier.ipa.uk;
  // Defense-in-depth strip of combining tie-bars (U+0361 / U+035C) that render as tofu on some mobile fonts
  const activeIpa = rawIpa ? stripTieBars(rawIpa) : undefined;
  const ipaDiff = useMemo(
    () => (dossier.ipa.us && dossier.ipa.uk ? computeIpaDiff(dossier.ipa.us, dossier.ipa.uk) : null),
    [dossier.ipa.us, dossier.ipa.uk]
  );
  const exactAudio = accent === 'uk' ? dossier.audio?.uk : dossier.audio?.us;
  const fallbackAccent: 'us' | 'uk' = accent === 'uk' ? 'us' : 'uk';
  const fallbackHumanAudio = accent === 'uk' ? dossier.audio?.us : dossier.audio?.uk;
  const activeAudio = exactAudio || fallbackHumanAudio;
  const usingCrossAccentHuman = !exactAudio && Boolean(fallbackHumanAudio);

  const tokens = useMemo(() => (activeIpa ? tokenizeIpa(activeIpa) : []), [activeIpa]);
  const clickablePhonemes = useMemo(() => {
    const seen = new Set<string>();
    const list: PhonemeInfo[] = [];
    for (const t of tokens) {
      if (t.info && !seen.has(t.info.symbol)) {
        seen.add(t.info.symbol);
        list.push(t.info);
      }
    }
    return list;
  }, [tokens]);

  const handlePlay = async () => {
    if (playing) return;
    setPlaying(true);
    await playWordPronunciation(dossier.word, activeAudio, accent);
    setPlaying(false);
  };

  const toggleAccent = (next: 'us' | 'uk') => {
    setAccent(next);
    setSelectedPhoneme(null);
    onAccentChange?.(next);
  };

  const toggleExpand = () => {
    setExpanded((prev) => {
      const next = !prev;
      if (next && !selectedPhoneme && clickablePhonemes.length > 0) {
        setSelectedPhoneme(clickablePhonemes[0]);
      }
      return next;
    });
  };

  const speakerLabel = usingCrossAccentHuman
    ? `Listen to ${dossier.word} (${fallbackAccent.toUpperCase()} human recording)`
    : `Listen to ${dossier.word} (${accent.toUpperCase()})`;
  const speakerTitle = usingCrossAccentHuman
    ? `Listen (${fallbackAccent.toUpperCase()} human recording)`
    : `Listen (${accent.toUpperCase()})`;

  const renderDiffParts = (parts: { text: string; diff: boolean }[]) => (
    <>
      /
      {parts.map((seg, i) =>
        seg.diff ? (
          <span
            key={i}
            style={{
              background: 'color-mix(in srgb, var(--ipa-accent) 18%, transparent)',
              color: 'var(--ipa-accent)',
              borderRadius: '4px',
              padding: '0 2px',
            }}
          >
            {seg.text}
          </span>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
      /
    </>
  );

  return (
    <div className="ipa-studio">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.65rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', minWidth: 0, flex: '1 1 auto' }}>
          {/* Clean, naturally spaced IPA text (highlights exact diff when US/UK diverge) */}
          {activeIpa ? (
            <span
              className="mono-ipa"
              style={{
                fontSize: '1.22rem',
                fontWeight: 500,
                color: 'var(--ipa-accent)',
                letterSpacing: '0.01em',
                lineHeight: 1.4,
                overflowWrap: 'anywhere',
              }}
              aria-label={`IPA pronunciation ${activeIpa}`}
            >
              {activeIpa}
            </span>
          ) : (
            <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>No IPA recorded</span>
          )}

          {/* Bare speaker icon directly next to IPA */}
          <button
            className="bare-icon-btn touch-icon-btn"
            onClick={handlePlay}
            aria-label={speakerLabel}
            title={speakerTitle}
            style={{ color: playing ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
          >
            {playing ? (
              <span className="soundwave" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            ) : (
              <Volume2 size={20} />
            )}
          </button>
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
          {hasUs && hasUk && (
            <div className="segmented-bar" role="tablist" aria-label="IPA accent">
              <button
                role="tab"
                aria-selected={accent === 'us'}
                className={`segmented-btn ${accent === 'us' ? 'active' : ''}`}
                onClick={() => toggleAccent('us')}
              >
                US
              </button>
              <button
                role="tab"
                aria-selected={accent === 'uk'}
                className={`segmented-btn ${accent === 'uk' ? 'active' : ''}`}
                onClick={() => toggleAccent('uk')}
              >
                UK
              </button>
            </div>
          )}

          {clickablePhonemes.length > 0 && (
            <button
              className="bare-icon-btn touch-icon-btn"
              onClick={toggleExpand}
              aria-expanded={expanded}
              aria-label={expanded ? 'Collapse IPA breakdown' : 'Expand IPA sound breakdown'}
              title={expanded ? 'Hide sound breakdown' : 'Inspect IPA sounds'}
              style={{
                color: expanded ? 'var(--ipa-accent)' : 'var(--ink-secondary)',
              }}
            >
              <ChevronDown
                size={22}
                className={`chevron-rot ${expanded ? 'open' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Compact US vs. UK Diff Strip (only shown when both exist and genuinely diverge) */}
      {ipaDiff && (
        <div
          style={{
            marginTop: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem 0.9rem',
            flexWrap: 'wrap',
            fontSize: '0.84rem',
            color: 'var(--ink-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.05em' }}>
              {accent === 'us' ? 'UK' : 'US'}
            </span>
            <span className="mono-ipa" style={{ fontSize: '0.96rem', fontWeight: 500, color: 'var(--ink-secondary)' }}>
              {renderDiffParts(accent === 'us' ? ipaDiff.ukParts : ipaDiff.usParts)}
            </span>
          </span>
          <span style={{ fontSize: '0.76rem', opacity: 0.78 }}>
            (diff highlighted)
          </span>
        </div>
      )}

      {/* Expandable Sound-by-Sound Breakdown Drawer */}
      {expanded && clickablePhonemes.length > 0 && (
        <div
          className="view-enter"
          style={{
            marginTop: '0.85rem',
            paddingTop: '0.85rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
            {clickablePhonemes.map((info) => {
              const active = selectedPhoneme?.symbol === info.symbol;
              return (
                <button
                  key={info.symbol}
                  onClick={() => setSelectedPhoneme(info)}
                  className="mono-ipa"
                  style={{
                    minWidth: '38px',
                    padding: '0.32rem 0.62rem',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '1.05rem',
                    fontWeight: 500,
                    background: active ? 'var(--ipa-accent)' : 'var(--bg-surface)',
                    color: active ? 'var(--ipa-ink)' : 'var(--ipa-accent)',
                    border: `1px solid ${active ? 'var(--ipa-accent)' : 'var(--border-subtle)'}`,
                    transition: 'all 130ms ease',
                  }}
                  title={info.name}
                >
                  /{info.symbol}/
                </button>
              );
            })}
          </div>

          {selectedPhoneme && (
            <div style={{ fontSize: '0.92rem', lineHeight: 1.52 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="mono-ipa" style={{ fontWeight: 500, color: 'var(--ipa-accent)', fontSize: '1.1rem' }}>
                  /{selectedPhoneme.symbol}/
                </span>
                <strong style={{ color: 'var(--ink-primary)' }}>{selectedPhoneme.name}</strong>
              </div>
              <div style={{ color: 'var(--ink-secondary)', marginTop: '0.2rem' }}>
                {selectedPhoneme.cue}{' '}
                <span style={{ color: 'var(--ink-muted)' }}>({selectedPhoneme.articulation}.)</span>
              </div>
              {onJumpToIpaLab && (
                <button
                  onClick={() => onJumpToIpaLab(selectedPhoneme.symbol)}
                  style={{
                    marginTop: '0.4rem',
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    color: 'var(--ipa-accent)',
                  }}
                >
                  Open /{selectedPhoneme.symbol}/ in IPA Guide →
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
