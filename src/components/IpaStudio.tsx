import React, { useMemo, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import { playWordPronunciation, tokenizeIpa, type PhonemeInfo } from '../lib/ipaData';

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
  const [selectedPhoneme, setSelectedPhoneme] = useState<PhonemeInfo | null>(null);
  const [playing, setPlaying] = useState(false);

  const activeIpa = accent === 'uk' ? dossier.ipa.uk || dossier.ipa.us : dossier.ipa.us || dossier.ipa.uk;
  const activeAudio = accent === 'uk' ? dossier.audio?.uk || dossier.audio?.us : dossier.audio?.us || dossier.audio?.uk;

  const tokens = useMemo(() => (activeIpa ? tokenizeIpa(activeIpa) : []), [activeIpa]);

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          {activeIpa ? (
            <div className="ipa-tokens" aria-label={`IPA pronunciation ${activeIpa}`}>
              <span className="ipa-token-sep">/</span>
              {tokens.map((tok, idx) =>
                tok.info ? (
                  <button
                    key={`${tok.text}-${idx}`}
                    className={`ipa-token-btn ${selectedPhoneme?.symbol === tok.info.symbol ? 'selected' : ''}`}
                    onClick={() =>
                      setSelectedPhoneme((prev) =>
                        prev?.symbol === tok.info?.symbol ? null : tok.info || null
                      )
                    }
                    title={`${tok.info.name}`}
                  >
                    {tok.text}
                  </button>
                ) : (
                  <span key={`${tok.text}-${idx}`} className="ipa-token-sep">
                    {tok.text}
                  </span>
                )
              )}
              <span className="ipa-token-sep">/</span>
            </div>
          ) : (
            <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>No IPA recorded</span>
          )}

          {/* Bare speaker icon directly next to IPA (no label, no plate) */}
          <button
            className="bare-icon-btn"
            onClick={handlePlay}
            aria-label={`Listen to ${dossier.word}`}
            style={{ color: playing ? 'var(--accent)' : 'var(--ink-secondary)' }}
          >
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
        </div>

        {hasUs && hasUk && (
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-surface)',
              borderRadius: 'var(--radius-pill)',
              padding: '2px',
              fontSize: '0.78rem',
            }}
          >
            <button
              onClick={() => toggleAccent('us')}
              style={{
                padding: '0.16rem 0.58rem',
                borderRadius: 'var(--radius-pill)',
                fontWeight: 600,
                background: accent === 'us' ? 'var(--accent)' : 'transparent',
                color: accent === 'us' ? 'var(--accent-ink)' : 'var(--ink-secondary)',
              }}
            >
              US
            </button>
            <button
              onClick={() => toggleAccent('uk')}
              style={{
                padding: '0.16rem 0.58rem',
                borderRadius: 'var(--radius-pill)',
                fontWeight: 600,
                background: accent === 'uk' ? 'var(--accent)' : 'transparent',
                color: accent === 'uk' ? 'var(--accent-ink)' : 'var(--ink-secondary)',
              }}
            >
              UK
            </button>
          </div>
        )}
      </div>

      {selectedPhoneme && (
        <div
          className="view-enter"
          style={{
            marginTop: '0.75rem',
            paddingTop: '0.75rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ fontSize: '0.94rem', lineHeight: 1.55 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <span className="mono-ipa" style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '1.15rem' }}>
                /{selectedPhoneme.symbol}/
              </span>
              <strong style={{ color: 'var(--ink-primary)' }}>{selectedPhoneme.name}</strong>
            </div>
            <div style={{ color: 'var(--ink-secondary)', marginTop: '0.22rem' }}>
              {selectedPhoneme.cue}{' '}
              <span style={{ color: 'var(--ink-muted)' }}>({selectedPhoneme.articulation}.)</span>
            </div>
            {onJumpToIpaLab && (
              <button
                onClick={() => onJumpToIpaLab(selectedPhoneme.symbol)}
                style={{
                  marginTop: '0.4rem',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                Open /{selectedPhoneme.symbol}/ in IPA Chart →
              </button>
            )}
          </div>
          <button
            className="bare-icon-btn"
            onClick={() => setSelectedPhoneme(null)}
            aria-label="Close phoneme details"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
};
