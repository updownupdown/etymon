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
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <span className="eyebrow" style={{ color: 'var(--accent-teal)' }}>
            IPA
          </span>

          {hasUs && hasUk && (
            <div
              style={{
                display: 'inline-flex',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-pill)',
                padding: '2px',
                fontSize: '0.72rem',
              }}
            >
              <button
                onClick={() => toggleAccent('us')}
                style={{
                  padding: '0.12rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  fontWeight: 600,
                  background: accent === 'us' ? 'var(--accent-teal)' : 'transparent',
                  color: accent === 'us' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                US
              </button>
              <button
                onClick={() => toggleAccent('uk')}
                style={{
                  padding: '0.12rem 0.5rem',
                  borderRadius: 'var(--radius-pill)',
                  fontWeight: 600,
                  background: accent === 'uk' ? 'var(--accent-teal)' : 'transparent',
                  color: accent === 'uk' ? '#fff' : 'var(--ink-secondary)',
                }}
              >
                UK
              </button>
            </div>
          )}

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
                    title={`${tok.info.name} — click for articulation`}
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
            <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>No IPA recorded</span>
          )}
        </div>

        <button
          className="btn btn-teal btn-sm"
          onClick={handlePlay}
          aria-label={`Listen to pronunciation of ${dossier.word}`}
        >
          {playing ? (
            <span className="soundwave" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          ) : (
            <Volume2 size={15} />
          )}
          {playing ? 'Playing' : 'Listen'}
        </button>
      </div>

      {selectedPhoneme ? (
        <div
          className="view-enter"
          style={{
            marginTop: '0.7rem',
            paddingTop: '0.7rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
          }}
        >
          <div style={{ fontSize: '0.94rem', lineHeight: 1.55 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <span className="mono-ipa" style={{ fontWeight: 700, color: 'var(--accent-teal)', fontSize: '1.12rem' }}>
                /{selectedPhoneme.symbol}/
              </span>
              <strong style={{ color: 'var(--ink-primary)' }}>{selectedPhoneme.name}</strong>
              <span className="chip" style={{ fontSize: '0.78rem', padding: '0.12rem 0.52rem' }}>
                {selectedPhoneme.category}
              </span>
            </div>
            <div style={{ color: 'var(--ink-secondary)', marginTop: '0.25rem' }}>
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
                  color: 'var(--accent-teal)',
                }}
              >
                See aligned words for /{selectedPhoneme.symbol}/ in IPA Chart →
              </button>
            )}
          </div>
          <button
            onClick={() => setSelectedPhoneme(null)}
            aria-label="Close phoneme details"
            style={{ color: 'var(--ink-muted)', padding: '0.2rem' }}
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        activeIpa && (
          <div style={{ marginTop: '0.5rem', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Tap any IPA symbol to inspect how it is pronounced.
          </div>
        )
      )}
    </div>
  );
};
