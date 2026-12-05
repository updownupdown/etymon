import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  HardDriveDownload,
  Keyboard,
  Monitor,
  Moon,
  Smartphone,
  Sun,
  Upload,
} from 'lucide-react';
import type { UserPreferences } from '../types/user';
import {
  downloadFullOfflinePack,
  getCachedShardCount,
  type LexiconCore,
} from '../lib/lexiconStore';
import { exportUserBackup, importUserBackup, todayKey } from '../lib/userDb';

interface SettingsViewProps {
  core: LexiconCore;
  preferences: UserPreferences;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onImportComplete: () => void;
  onToast: (msg: string) => void;
}

const SHORTCUTS = [
  { keys: '/  or  ⌘K / Ctrl+K', action: 'Open search for words, roots, and IPA' },
  { keys: '↑  /  ↓  /  Enter', action: 'Navigate and open search results' },
  { keys: 'Esc', action: 'Close search' },
  { keys: 'Space  or  Enter', action: 'Reveal answer, then advance to Next card in Practice' },
  { keys: '1', action: 'Mark card as struggled (review soon)' },
  { keys: '2', action: 'Mark card as uncertain' },
  { keys: '3', action: 'Mark card as confident' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  core,
  preferences,
  canInstallPwa,
  onInstallPwa,
  onUpdatePreferences,
  onImportComplete,
  onToast,
}) => {
  const [cachedShards, setCachedShards] = useState<number>(0);
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [packProgress, setPackProgress] = useState({ loaded: 0, total: core.manifest.shardCount });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getCachedShardCount(core.manifest).then(setCachedShards);
  }, [core.manifest]);

  const handleDownloadOfflinePack = async () => {
    if (downloadingPack) return;
    setDownloadingPack(true);
    try {
      const result = await downloadFullOfflinePack(core.manifest, (loaded, total) => {
        setPackProgress({ loaded, total });
      });
      const actualCached = await getCachedShardCount(core.manifest);
      setCachedShards(Math.max(actualCached, result.succeeded));
      if (result.succeeded === result.total) {
        onToast(`Full offline lexicon cached (${core.manifest.wordCount.toLocaleString()} words ready offline!)`);
      } else {
        onToast(`Cached ${result.succeeded} of ${result.total} shards — retry when online to finish.`);
      }
    } catch {
      onToast('Offline download interrupted — please retry when online.');
    } finally {
      setDownloadingPack(false);
    }
  };

  const handleExport = async () => {
    const payload = await exportUserBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etyma-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported your Etyma backup JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importUserBackup(JSON.parse(text));
      onImportComplete();
      onToast('Backup restored successfully!');
    } catch {
      onToast('Could not import file — make sure it is a valid Etyma JSON backup.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="view-enter" style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.85rem' }}>
          Settings
        </h1>
      </div>

      {/* Appearance & Study Preferences */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
        <div className="eyebrow">Preferences</div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '1rem' }}>Appearance</div>
            <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>Light, Dark, or match your device</div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {(
              [
                ['light', 'Light', Sun],
                ['dark', 'Dark', Moon],
                ['system', 'System', Monitor],
              ] as const
            ).map(([val, label, Icon]) => (
              <button
                key={val}
                className={`chip ${preferences.theme === val ? 'chip-active' : 'chip-clickable'}`}
                onClick={() => onUpdatePreferences({ theme: val })}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '1rem' }}>Default IPA &amp; Audio Accent</div>
            <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>General American (US) or Received Pronunciation (UK)</div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              className={`chip ${preferences.ipaAccent === 'us' ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => onUpdatePreferences({ ipaAccent: 'us' })}
            >
              US (GA)
            </button>
            <button
              className={`chip ${preferences.ipaAccent === 'uk' ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => onUpdatePreferences({ ipaAccent: 'uk' })}
            >
              UK (RP)
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '1rem' }}>Daily Practice Goal</div>
            <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>Target spaced-repetition reviews per day</div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {[8, 12, 20, 30].map((n) => (
              <button
                key={n}
                className={`chip ${preferences.dailyGoal === n ? 'chip-active' : 'chip-clickable'}`}
                onClick={() => onUpdatePreferences({ dailyGoal: n })}
              >
                {n} / day
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Install as App (PWA) */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ maxWidth: '490px' }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Install App</div>
          <div style={{ fontWeight: 600, fontSize: '1.05rem', marginTop: '0.2rem' }}>
            Install Etyma on your device
          </div>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            {canInstallPwa
              ? 'Launch Etyma full-screen from your home screen or desktop dock with offline support.'
              : 'Use your browser’s “Install App” or “Add to Home Screen” menu to install Etyma as a standalone PWA.'}
          </p>
        </div>
        {canInstallPwa && (
          <button className="btn btn-primary btn-sm" onClick={onInstallPwa}>
            <Smartphone size={15} /> Install Etyma
          </button>
        )}
      </div>

      {/* Keyboard Shortcuts Reference */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Keyboard size={16} style={{ color: 'var(--accent)' }} />
          <span className="eyebrow">Keyboard Shortcuts</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                padding: '0.52rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-subtle)',
                fontSize: '0.92rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ color: 'var(--ink-secondary)' }}>{s.action}</span>
              <code
                className="mono-ipa"
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  padding: '0.18rem 0.55rem',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {s.keys}
              </code>
            </div>
          ))}
        </div>
      </div>

      {/* Offline Lexicon Pack */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ maxWidth: '470px' }}>
            <div className="eyebrow" style={{ color: 'var(--accent-teal)' }}>Offline PWA Pack</div>
            <h3 className="ui-heading" style={{ margin: '0.2rem 0 0', fontSize: '1.22rem' }}>
              Full Offline Dictionary &amp; Etymology Graph
            </h3>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
              Words are cached automatically as you explore. Download all {core.manifest.shardCount} shards (~{Math.round((core.manifest.totalBytes * 0.28) / 1e6)} MB) to browse all {core.manifest.wordCount.toLocaleString()} words completely offline.
            </p>
          </div>
          <button
            className="btn btn-primary btn-sm"
            disabled={downloadingPack}
            onClick={handleDownloadOfflinePack}
          >
            <HardDriveDownload size={16} />
            {downloadingPack
              ? `Caching ${packProgress.loaded}/${packProgress.total}…`
              : cachedShards >= core.manifest.shardCount
                ? 'Refresh Offline Pack'
                : 'Download Offline Pack'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            Cached locally: <strong>{downloadingPack ? packProgress.loaded : cachedShards}</strong> / {core.manifest.shardCount} shards
          </div>
          <div className="progress-track">
            <div
              className="progress-fill-sage"
              style={{
                width: `${Math.round(((downloadingPack ? packProgress.loaded : cachedShards) / Math.max(1, core.manifest.shardCount)) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Local Backup / Restore */}
      <div className="card" style={{ padding: '1.45rem 1.55rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div className="eyebrow">Your Data &amp; Backup</div>
        <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
          All review schedules and mastered words stay private in your browser’s local storage. Export a JSON snapshot anytime to move between devices.
        </p>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={handleExport}>
            <Download size={15} /> Export JSON Backup
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Restore Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {/* Attribution */}
      <div className="card-subtle" style={{ padding: '1.1rem 1.25rem', fontSize: '0.88rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
        <strong style={{ color: 'var(--ink-secondary)' }}>Lexicon Attribution:</strong> Built from{' '}
        {core.manifest.source} ({core.manifest.license}) · Snapshot{' '}
        {core.manifest.builtAt.slice(0, 10)} · {core.manifest.wordCount.toLocaleString()} English lemmas &amp;{' '}
        {core.manifest.rootCount.toLocaleString()} root families.
      </div>
    </div>
  );
};
