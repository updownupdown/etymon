import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  HardDriveDownload,
  Keyboard,
  Smartphone,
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
  { keys: '/  or  ⌘K', action: 'Open search' },
  { keys: '↑ / ↓ / Enter', action: 'Navigate & open search results' },
  { keys: 'Esc', action: 'Close modal' },
  { keys: 'Space / Enter', action: 'Reveal answer, then Next in Practice' },
  { keys: '1 / 2 / 3', action: 'Set knowledge ring in Practice' },
];

interface RadioOption<T extends string | number> {
  value: T;
  label: string;
}

function RadioGroupRow<T extends string | number>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T;
  options: RadioOption<T>[];
  onChange: (val: T) => void;
}) {
  return (
    <div className="radio-group" role="radiogroup" aria-label={name}>
      {options.map((opt) => {
        const checked = opt.value === value;
        return (
          <label
            key={String(opt.value)}
            className={`radio-option ${checked ? 'checked' : ''}`}
          >
            <input
              type="radio"
              name={name}
              checked={checked}
              onChange={() => onChange(opt.value)}
              className="radio-input"
            />
            <span className="radio-dot" aria-hidden="true" />
            <span>{opt.label}</span>
          </label>
        );
      })}
    </div>
  );
}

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
    a.download = `etymon-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported your Etymon backup JSON.');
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
      onToast('Could not import file — make sure it is a valid Etymon JSON backup.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', maxWidth: '860px', margin: '0 auto' }}>
      {/* Appearance & Study Preferences (Radio Button Toggles) */}
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
        <div className="eyebrow">Preferences</div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>Appearance</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>Light, Dark, or match your device</div>
          </div>
          <RadioGroupRow
            name="Appearance"
            value={preferences.theme}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
            onChange={(val) => onUpdatePreferences({ theme: val })}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>Default IPA &amp; Audio Accent</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>General American (US) or Received Pronunciation (UK)</div>
          </div>
          <RadioGroupRow
            name="Default IPA accent"
            value={preferences.ipaAccent}
            options={[
              { value: 'us', label: 'US (GA)' },
              { value: 'uk', label: 'UK (RP)' },
            ]}
            onChange={(val) => onUpdatePreferences({ ipaAccent: val })}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.95rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>Daily Practice Goal</div>
            <div style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>Target spaced-repetition reviews per day</div>
          </div>
          <RadioGroupRow
            name="Daily Practice Goal"
            value={preferences.dailyGoal}
            options={[
              { value: 8, label: '8' },
              { value: 12, label: '12' },
              { value: 20, label: '20' },
              { value: 30, label: '30' },
            ]}
            onChange={(val) => onUpdatePreferences({ dailyGoal: val })}
          />
        </div>
      </div>

      {/* Install as App (PWA) */}
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ maxWidth: '500px' }}>
          <div className="eyebrow" style={{ color: 'var(--accent)' }}>Install App</div>
          <div style={{ fontWeight: 600, fontSize: '1.02rem', marginTop: '0.2rem' }}>
            Install Etymon on your device
          </div>
          <p style={{ margin: '0.22rem 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            {canInstallPwa
              ? 'Launch Etymon full-screen from your home screen or desktop dock with offline support.'
              : 'Use your browser’s “Install App” or “Add to Home Screen” menu to install Etymon as a standalone PWA.'}
          </p>
        </div>
        {canInstallPwa && (
          <button className="btn btn-primary btn-sm" onClick={onInstallPwa}>
            <Smartphone size={15} /> Install Etymon
          </button>
        )}
      </div>

      {/* Keyboard Shortcuts Reference — Always single-line, right-aligned */}
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Keyboard size={16} style={{ color: 'var(--accent)' }} />
          <span className="eyebrow">Keyboard Shortcuts</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'nowrap',
                gap: '0.85rem',
                padding: '0.5rem 0.72rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-subtle)',
                fontSize: '0.9rem',
              }}
            >
              <span style={{ color: 'var(--ink-secondary)', minWidth: 0 }}>{s.action}</span>
              <code
                className="mono-ipa"
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  padding: '0.18rem 0.52rem',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-primary)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  marginLeft: 'auto',
                }}
              >
                {s.keys}
              </code>
            </div>
          ))}
        </div>
      </div>

      {/* Offline Lexicon Pack */}
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ maxWidth: '470px' }}>
            <div className="eyebrow" style={{ color: 'var(--accent-teal)' }}>Offline PWA Pack</div>
            <h3 className="ui-heading" style={{ margin: '0.2rem 0 0', fontSize: '1.16rem' }}>
              Full Offline Dictionary &amp; Etymology Graph
            </h3>
            <p style={{ margin: '0.32rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
          <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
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
      <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="eyebrow">Your Data &amp; Backup</div>
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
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
      <div className="card-subtle" style={{ padding: '1rem 1.2rem', fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
        <strong style={{ color: 'var(--ink-secondary)' }}>Lexicon Attribution:</strong> Built from{' '}
        {core.manifest.source} ({core.manifest.license}) · Snapshot{' '}
        {core.manifest.builtAt.slice(0, 10)} · {core.manifest.wordCount.toLocaleString()} English lemmas &amp;{' '}
        {core.manifest.rootCount.toLocaleString()} root families.
      </div>
    </div>
  );
};
