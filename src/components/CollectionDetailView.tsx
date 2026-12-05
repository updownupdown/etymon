import React from 'react';
import { ArrowLeft, GraduationCap, Volume2 } from 'lucide-react';
import type { CuratedTrack } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import type { LexiconCore } from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';

interface CollectionDetailViewProps {
  core: LexiconCore;
  track: CuratedTrack;
  userWords: Record<string, UserWordRecord>;
  ipaAccent: 'us' | 'uk';
  onBack: () => void;
  onSelectWord: (wordId: string) => void;
  onPracticeCollection: (track: CuratedTrack) => void;
}

export const CollectionDetailView: React.FC<CollectionDetailViewProps> = ({
  core,
  track,
  userWords,
  ipaAccent,
  onBack,
  onSelectWord,
  onPracticeCollection,
}) => {
  const mastered = track.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
  const learning = track.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
  const pctM = Math.round((mastered / Math.max(1, track.wordIds.length)) * 100);
  const pctL = Math.round((learning / Math.max(1, track.wordIds.length)) * 100);

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> Back
        </button>

        <button className="btn btn-primary btn-sm" onClick={() => onPracticeCollection(track)}>
          <GraduationCap size={16} /> Practice this collection
        </button>
      </div>

      <div className="card" style={{ padding: '1.55rem 1.65rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="eyebrow" style={{ color: 'var(--accent)' }}>{track.tag}</span>
          <span style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            {mastered} mastered · {learning} studying · {track.wordIds.length} words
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
          gap: '0.85rem',
        }}
      >
        {track.wordIds.map((wid) => {
          const entry = core.indexMap.get(wid);
          if (!entry) return null;
          const st = userWords[wid]?.status || 'undiscovered';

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
                    {entry.word}
                  </span>
                </div>
                <button
                  className="bare-icon-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    playWordPronunciation(entry.word, undefined, ipaAccent);
                  }}
                  aria-label={`Pronounce ${entry.word}`}
                >
                  <Volume2 size={16} />
                </button>
              </div>
              {entry.ipa && (
                <div className="mono-ipa" style={{ fontSize: '0.9rem', color: 'var(--accent)' }}>
                  {entry.ipa}
                </div>
              )}
              <div style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                {entry.shortGloss}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
