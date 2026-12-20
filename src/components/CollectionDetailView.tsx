import React, { useEffect, useState } from 'react';
import { GraduationCap, Volume2, X } from 'lucide-react';
import type { CuratedTrack } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import {
  getCachedUkIpa,
  getEntryIpa,
  loadUkIpa,
  loadWordDossier,
  type LexiconCore,
} from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';

interface CollectionDetailViewProps {
  core: LexiconCore;
  track: CuratedTrack;
  userWords: Record<string, UserWordRecord>;
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
  onPracticeCollection: (track: CuratedTrack) => void;
  onRemoveWord?: (wordId: string) => void;
}

export const CollectionDetailView: React.FC<CollectionDetailViewProps> = ({
  core,
  track,
  userWords,
  ipaAccent,
  onSelectWord,
  onPracticeCollection,
  onRemoveWord,
}) => {
  const [ukIpaMap, setUkIpaMap] = useState<Record<string, string> | null>(() => getCachedUkIpa());

  useEffect(() => {
    if (ipaAccent !== 'uk' || ukIpaMap) return;
    let cancelled = false;
    loadUkIpa().then((m) => {
      if (!cancelled) setUkIpaMap(m);
    });
    return () => {
      cancelled = true;
    };
  }, [ipaAccent, ukIpaMap]);

  const mastered = track.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
  const learning = track.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
  const pctM = Math.round((mastered / Math.max(1, track.wordIds.length)) * 100);
  const pctL = Math.round((learning / Math.max(1, track.wordIds.length)) * 100);

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button
          className="btn btn-primary btn-sm"
          disabled={track.wordIds.length === 0}
          style={{ opacity: track.wordIds.length === 0 ? 0.45 : 1 }}
          onClick={() => track.wordIds.length > 0 && onPracticeCollection(track)}
        >
          <GraduationCap size={16} /> Practice this set
        </button>
      </div>

      <div className="card" style={{ padding: '1.55rem 1.65rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>{track.tag}</span>
          <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            {mastered} mastered · {learning} learning · {track.wordIds.length} words
          </span>
        </div>
        <h1 className="ui-heading" style={{ margin: 0, fontSize: 'clamp(1.65rem, 3.5vw, 2.15rem)' }}>
          {track.title}
        </h1>
        <p style={{ margin: 0, fontSize: '0.98rem', color: 'var(--ink-secondary)' }}>
          {track.subtitle}
        </p>
        <div className="progress-track">
          <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
          <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
        </div>
      </div>

      {track.wordIds.length === 0 ? (
        <div className="card" style={{ padding: '2.2rem 1.5rem', textAlign: 'center', color: 'var(--ink-secondary)' }}>
          No words in this set yet. Tap the bookmark icon on any word dossier to add it here.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
            gap: '0.85rem',
          }}
        >
          {track.wordIds.map((wid) => {
            const entry = core.indexMap.get(wid);
            const st = userWords[wid]?.status || 'undiscovered';
            const displayIpa = entry ? getEntryIpa(entry, ipaAccent, ukIpaMap) : '';

            return (
              <div
                key={wid}
                className="card-interactive"
                onClick={() => onSelectWord(wid)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectWord(wid);
                  }
                }}
                style={{
                  padding: '1.05rem 1.15rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className={`status-dot ${st}`} />
                    <span className="word-specimen" style={{ fontSize: '1.3rem', fontWeight: 600 }}>
                      {entry ? entry.word : wid}
                    </span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.1rem' }}>
                    <button
                      className="bare-icon-btn touch-icon-btn"
                      onClick={async (e) => {
                        e.stopPropagation();
                        const wordText = entry ? entry.word : wid;
                        try {
                          const d = await loadWordDossier(core, wid);
                          const primaryUrl = ipaAccent === 'uk' ? d?.audio?.uk : d?.audio?.us;
                          const fallbackUrl = ipaAccent === 'uk' ? d?.audio?.us : d?.audio?.uk;
                          await playWordPronunciation(wordText, primaryUrl || fallbackUrl, ipaAccent);
                        } catch {
                          await playWordPronunciation(wordText, undefined, ipaAccent);
                        }
                      }}
                      aria-label={`Pronounce ${entry ? entry.word : wid}`}
                    >
                      <Volume2 size={18} />
                    </button>
                    {onRemoveWord && (
                      <button
                        className="bare-icon-btn touch-icon-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveWord(wid);
                        }}
                        title="Remove from set"
                        aria-label={`Remove ${wid} from set`}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>
                {displayIpa && (
                  <div className="mono-ipa" style={{ fontSize: '0.9rem', color: 'var(--ipa-accent)' }}>
                    {displayIpa}
                  </div>
                )}
                {entry?.shortGloss && (
                  <div style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                    {entry.shortGloss}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
