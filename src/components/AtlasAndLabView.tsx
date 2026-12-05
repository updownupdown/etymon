import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDriveDownload,
  Moon,
  RefreshCw,
  Sun,
  Monitor,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { OriginBucket } from '../types/lexicon';
import type { DailyActivity, UserPreferences, UserWordRecord } from '../types/user';
import {
  downloadFullOfflinePack,
  getCachedShardCount,
  type LexiconCore,
} from '../lib/lexiconStore';
import { IPA_PHONEMES, lookupPhoneme, playWordPronunciation, type PhonemeInfo } from '../lib/ipaData';
import { exportUserBackup, importUserBackup, todayKey } from '../lib/userDb';

interface AtlasAndLabViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  activity: Record<string, DailyActivity>;
  solvedPuzzlesCount: number;
  preferences: UserPreferences;
  initialSubTab?: 'atlas' | 'ipa' | 'settings';
  initialIpaSymbol?: string | null;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
  onImportComplete: () => void;
  onToast: (msg: string) => void;
}

const ORIGIN_COLORS: Record<OriginBucket, string> = {
  Latin: 'var(--origin-latin)',
  Greek: 'var(--origin-greek)',
  Germanic: 'var(--origin-germanic)',
  French: 'var(--origin-french)',
  Norse: 'var(--origin-norse)',
  Arabic: 'var(--origin-arabic)',
  Sanskrit: 'var(--origin-sanskrit)',
  Other: 'var(--origin-other)',
};

export const AtlasAndLabView: React.FC<AtlasAndLabViewProps> = ({
  core,
  userWords,
  activity,
  solvedPuzzlesCount,
  preferences,
  initialSubTab = 'atlas',
  initialIpaSymbol = null,
  onUpdatePreferences,
  onSelectWord,
  onSelectRoot,
  onImportComplete,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'atlas' | 'ipa' | 'settings'>(initialSubTab);
  const [selectedPhoneme, setSelectedPhoneme] = useState<PhonemeInfo>(
    (initialIpaSymbol && lookupPhoneme(initialIpaSymbol)) || IPA_PHONEMES.find((p) => p.symbol === 'ə') || IPA_PHONEMES[0]
  );

  // IPA Mini-Quiz state
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);

  // Offline Pack state
  const [cachedShards, setCachedShards] = useState<number>(0);
  const [downloadingPack, setDownloadingPack] = useState(false);
  const [packProgress, setPackProgress] = useState({ loaded: 0, total: core.manifest.shardCount });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (initialIpaSymbol) {
      const found = lookupPhoneme(initialIpaSymbol);
      if (found) setSelectedPhoneme(found);
      setSubTab('ipa');
    }
  }, [initialIpaSymbol]);

  useEffect(() => {
    getCachedShardCount(core.manifest).then(setCachedShards);
  }, [core.manifest]);

  // Atlas Analytics
  const stats = useMemo(() => {
    const records = Object.values(userWords).filter((r) => r.status !== 'undiscovered');
    const mastered = records.filter((r) => r.status === 'mastered');
    const learning = records.filter((r) => r.status === 'learning');

    const originCounts = new Map<OriginBucket, number>();
    for (const r of records) {
      const idx = core.indexMap.get(r.wordId);
      if (!idx) continue;
      originCounts.set(idx.origin, (originCounts.get(idx.origin) || 0) + 1);
    }

    const originBreakdown = Array.from(originCounts.entries()).sort((a, b) => b[1] - a[1]);

    // Illuminated Root Families
    const rootProgress = core.roots
      .map((root) => {
        const m = root.wordIds.filter((w) => userWords[w]?.status === 'mastered').length;
        const l = root.wordIds.filter((w) => userWords[w]?.status === 'learning').length;
        return { root, mastered: m, learning: l, touched: m + l };
      })
      .filter((x) => x.touched > 0)
      .sort((a, b) => b.touched - a.touched || b.root.totalWords - a.root.totalWords)
      .slice(0, 12);

    // 10-week (70-day) activity heatmap
    const days: { date: string; score: number }[] = [];
    const cursor = new Date();
    cursor.setDate(cursor.getDate() - 69);
    for (let i = 0; i < 70; i++) {
      const key = todayKey(cursor);
      const a = activity[key];
      const score = a ? a.reviews + a.wordsDiscovered + a.puzzlesSolved * 2 : 0;
      days.push({ date: key, score });
      cursor.setDate(cursor.getDate() + 1);
    }

    return {
      totalTouched: records.length,
      masteredCount: mastered.length,
      learningCount: learning.length,
      originBreakdown,
      rootProgress,
      heatmap: days,
    };
  }, [userWords, core, activity]);

  // Words from lexicon containing selected IPA symbol
  const matchingIpaWords = useMemo(() => {
    const sym = selectedPhoneme.symbol;
    const out = [];
    for (const e of core.index) {
      if (e.ipa && e.ipa.includes(sym)) {
        out.push(e);
        if (out.length >= 12) break;
      }
    }
    return out;
  }, [core.index, selectedPhoneme]);

  // IPA Quiz question (pick 1 target word with IPA + 3 distractors)
  const ipaQuiz = useMemo(() => {
    const pool = core.collections.dailyPool
      .map((id) => core.indexMap.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e && e.ipa));
    if (pool.length < 4) return null;
    const targetIdx = (quizSeed * 17 + 5) % pool.length;
    const target = pool[targetIdx];
    const distractors = [
      pool[(targetIdx + 11) % pool.length],
      pool[(targetIdx + 29) % pool.length],
      pool[(targetIdx + 47) % pool.length],
    ];
    const options = [target, ...distractors].sort((a, b) =>
      ((a.id.charCodeAt(0) + quizSeed) % 13) - ((b.id.charCodeAt(0) + quizSeed) % 13)
    );
    return { target, options };
  }, [core, quizSeed]);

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
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Sub-tab Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {(
            [
              ['atlas', 'Lexicon Atlas'],
              ['ipa', 'IPA Phoneme Lab'],
              ['settings', 'Offline & Settings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              className={`chip ${subTab === id ? 'chip-active' : 'chip-clickable'}`}
              onClick={() => setSubTab(id)}
              style={{ padding: '0.38rem 0.9rem', fontSize: '0.84rem' }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBTAB 1: LEXICON ATLAS */}
      {subTab === 'atlas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
              gap: '0.9rem',
            }}
          >
            <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
              <div className="eyebrow">Mastered</div>
              <div className="serif" style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent-sage)', marginTop: '0.2rem' }}>
                {stats.masteredCount}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Illuminated in constellations</div>
            </div>
            <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
              <div className="eyebrow">Active Study Deck</div>
              <div className="serif" style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent-amber)', marginTop: '0.2rem' }}>
                {stats.learningCount}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Scheduled by FSRS</div>
            </div>
            <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
              <div className="eyebrow">Root Families Touched</div>
              <div className="serif" style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent-terra)', marginTop: '0.2rem' }}>
                {stats.rootProgress.length}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>of {core.manifest.rootCount.toLocaleString()} mapped roots</div>
            </div>
            <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
              <div className="eyebrow">Kinship Puzzles Solved</div>
              <div className="serif" style={{ fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent-teal)', marginTop: '0.2rem' }}>
                {solvedPuzzlesCount}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>of {core.manifest.puzzleCount} available</div>
            </div>
          </div>

          {/* Language of Origin Composition */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
                Historical Origin Mix of Your Lexicon
              </h2>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {stats.totalTouched} illuminated words
              </span>
            </div>

            {stats.totalTouched === 0 ? (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                Mark words as “Learning” or “Mastered” to watch the historical DNA of your personal English vocabulary take shape (Latin, Ancient Greek, Germanic, Old French, Old Norse…).
              </p>
            ) : (
              <>
                <div className="progress-track" style={{ height: '16px' }}>
                  {stats.originBreakdown.map(([origin, count]) => {
                    const pct = (count / stats.totalTouched) * 100;
                    return (
                      <div
                        key={origin}
                        style={{ width: `${pct}%`, background: ORIGIN_COLORS[origin] }}
                        title={`${origin}: ${count} (${Math.round(pct)}%)`}
                      />
                    );
                  })}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  {stats.originBreakdown.map(([origin, count]) => (
                    <span key={origin} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: ORIGIN_COLORS[origin] }} />
                      <strong>{origin}</strong> {Math.round((count / stats.totalTouched) * 100)}% ({count})
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 10-Week Study Rhythm Heatmap */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
                10-Week Study Rhythm
              </h2>
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>Reviews, discoveries &amp; puzzles</span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(14, minmax(0, 1fr))',
                gap: '5px',
                maxWidth: '520px',
              }}
            >
              {stats.heatmap.map((d) => {
                const bg =
                  d.score === 0
                    ? 'var(--bg-inset)'
                    : d.score <= 3
                      ? 'var(--accent-sage-soft)'
                      : d.score <= 10
                        ? 'var(--accent-sage)'
                        : 'var(--accent-terra)';
                return (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.score} activity points`}
                    style={{
                      aspectRatio: '1 / 1',
                      borderRadius: '4px',
                      background: bg,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Illuminated Root Families */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
              Illuminated Root Families
            </h2>
            {stats.rootProgress.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
                Start adding words to your deck or marking known words to illuminate root constellations here.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                {stats.rootProgress.map(({ root, mastered, learning }) => {
                  const pctM = Math.round((mastered / Math.max(1, root.wordIds.length)) * 100);
                  const pctL = Math.round((learning / Math.max(1, root.wordIds.length)) * 100);
                  return (
                    <div
                      key={root.id}
                      className="card-subtle"
                      style={{ padding: '0.8rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <div>
                          <span className="serif" style={{ fontWeight: 700, fontSize: '1.08rem', color: 'var(--accent-terra)' }}>
                            {root.form}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginLeft: '0.5rem' }}>
                            {root.langName} — “{root.meaning}”
                          </span>
                        </div>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectRoot(root.id)}
                        >
                          {mastered + learning}/{root.wordIds.length} · Open →
                        </button>
                      </div>
                      <div className="progress-track" style={{ height: '6px' }}>
                        <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                        <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: IPA PHONEME LAB */}
      {subTab === 'ipa' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div className="explore-grid">
            {/* Phoneme Chart */}
            <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div>
                <div className="eyebrow" style={{ color: 'var(--accent-teal)' }}>Interactive Reference</div>
                <h2 className="serif" style={{ margin: '0.2rem 0 0', fontSize: '1.45rem', fontWeight: 600 }}>
                  English IPA Phoneme Chart
                </h2>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  Tap any symbol to see articulation, hear an example, and browse lexicon words featuring that sound.
                </p>
              </div>

              {(
                [
                  ['vowel', 'Monophthong Vowels'],
                  ['diphthong', 'Diphthongs (Glides)'],
                  ['consonant', 'Key Consonants'],
                  ['prosody', 'Stress & Length'],
                ] as const
              ).map(([cat, title]) => (
                <div key={cat} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div className="eyebrow">{title}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
                    {IPA_PHONEMES.filter((p) => p.category === cat).map((p) => {
                      const active = selectedPhoneme.symbol === p.symbol;
                      return (
                        <button
                          key={p.symbol}
                          onClick={() => setSelectedPhoneme(p)}
                          className="mono-ipa"
                          style={{
                            minWidth: '46px',
                            padding: '0.45rem 0.65rem',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '1rem',
                            fontWeight: 600,
                            background: active ? 'var(--accent-teal)' : 'var(--bg-subtle)',
                            color: active ? '#fff' : 'var(--ink-primary)',
                            border: `1.5px solid ${active ? 'var(--accent-teal)' : 'var(--border-subtle)'}`,
                            transition: 'all 140ms ease',
                          }}
                        >
                          {p.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Right Inspector + Live IPA Quick Quiz */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span className="mono-ipa" style={{ fontSize: '2.4rem', fontWeight: 700, color: 'var(--accent-teal)' }}>
                    /{selectedPhoneme.symbol}/
                  </span>
                  <span className="chip">{selectedPhoneme.category}</span>
                </div>
                <h3 className="serif" style={{ margin: 0, fontSize: '1.28rem', fontWeight: 600 }}>
                  {selectedPhoneme.name}
                </h3>
                <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  <strong>Articulation:</strong> {selectedPhoneme.articulation}
                  <br />
                  <strong>How it sounds:</strong> {selectedPhoneme.cue}
                </div>

                <div style={{ paddingTop: '0.65rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div className="eyebrow">Words Containing /{selectedPhoneme.symbol}/</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {matchingIpaWords.map((w) => (
                      <button
                        key={w.id}
                        className="chip chip-clickable"
                        onClick={() => onSelectWord(w.id)}
                      >
                        <span className="serif" style={{ fontWeight: 600 }}>{w.word}</span>
                        <span className="mono-ipa" style={{ fontSize: '0.7rem', color: 'var(--accent-teal)' }}>{w.ipa}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* IPA Quick Drill */}
              {ipaQuiz && (
                <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="eyebrow" style={{ color: 'var(--accent-terra)' }}>IPA Quick Drill</span>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setQuizSeed((s) => s + 1);
                        setQuizAnswer(null);
                      }}
                    >
                      <RefreshCw size={13} /> Next
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Which word matches this IPA?</div>
                      <div className="mono-ipa" style={{ fontSize: '1.45rem', fontWeight: 600, color: 'var(--accent-teal)', marginTop: '0.2rem' }}>
                        {ipaQuiz.target.ipa}
                      </div>
                    </div>
                    <button
                      className="btn btn-teal btn-sm"
                      onClick={() => playWordPronunciation(ipaQuiz.target.word, undefined, preferences.ipaAccent)}
                    >
                      <Volume2 size={14} /> Hear Hint
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    {ipaQuiz.options.map((opt) => {
                      const picked = quizAnswer === opt.id;
                      const isTarget = opt.id === ipaQuiz.target.id;
                      let bg = 'var(--bg-subtle)';
                      let border = 'var(--border-subtle)';
                      let color = 'var(--ink-primary)';

                      if (quizAnswer) {
                        if (isTarget) {
                          bg = 'var(--accent-sage-soft)';
                          border = 'var(--accent-sage)';
                          color = 'var(--accent-sage)';
                        } else if (picked) {
                          bg = 'var(--accent-crimson-soft)';
                          border = 'var(--accent-crimson)';
                          color = 'var(--accent-crimson)';
                        }
                      }

                      return (
                        <button
                          key={opt.id}
                          onClick={() => {
                            if (!quizAnswer) setQuizAnswer(opt.id);
                            else onSelectWord(opt.id);
                          }}
                          style={{
                            padding: '0.68rem 0.8rem',
                            borderRadius: 'var(--radius-md)',
                            background: bg,
                            border: `1.5px solid ${border}`,
                            color,
                            fontFamily: 'var(--font-serif)',
                            fontSize: '1.05rem',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.4rem',
                          }}
                        >
                          {quizAnswer && isTarget && <Check size={14} />}
                          {quizAnswer && picked && !isTarget && <X size={14} />}
                          {opt.word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: OFFLINE PACK, PREFERENCES & BACKUP */}
      {subTab === 'settings' && (
        <div style={{ maxWidth: '760px', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {/* Offline Lexicon Pack */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <div className="eyebrow" style={{ color: 'var(--accent-teal)' }}>Offline PWA Pack</div>
                <h3 className="serif" style={{ margin: '0.2rem 0 0', fontSize: '1.25rem' }}>
                  Full Offline Dictionary &amp; Etymology Graph
                </h3>
                <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  Word dossiers are cached automatically as you browse. Download all {core.manifest.shardCount} shards (~{Math.round((core.manifest.totalBytes * 0.28) / 1e6)} MB transfer) to use all {core.manifest.wordCount.toLocaleString()} words offline on flights or commutes.
                </p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                disabled={downloadingPack}
                onClick={handleDownloadOfflinePack}
              >
                <HardDriveDownload size={15} />
                {downloadingPack
                  ? `Caching ${packProgress.loaded}/${packProgress.total}…`
                  : cachedShards >= core.manifest.shardCount
                    ? 'Refresh Offline Pack'
                    : 'Download Full Offline Pack'}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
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

          {/* Appearance & Study Preferences */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="eyebrow">Preferences</div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Appearance</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Archival Ivory or Midnight Folio dark mode</div>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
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
                    <Icon size={13} /> {label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.8rem', borderTop: '1px solid var(--border-subtle)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Default IPA &amp; Audio Accent</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>General American (US) or Received Pronunciation (UK)</div>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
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

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.8rem', borderTop: '1px solid var(--border-subtle)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Daily Review Goal</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>Target FSRS reviews per day</div>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem' }}>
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

          {/* Local Backup / Restore */}
          <div className="card" style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="eyebrow">Your Data &amp; Backup</div>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              All FSRS review schedules, mastered constellations, and personal notes are stored privately on your device in IndexedDB. Export a JSON snapshot anytime to move between devices.
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary btn-sm" onClick={handleExport}>
                <Download size={14} /> Export JSON Backup
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} /> Restore Backup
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
          <div className="card-subtle" style={{ padding: '1rem 1.2rem', fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            <strong style={{ color: 'var(--ink-secondary)' }}>Lexicon Attribution:</strong> Built from{' '}
            {core.manifest.source} ({core.manifest.license}) · Snapshot{' '}
            {core.manifest.builtAt.slice(0, 10)} · {core.manifest.wordCount.toLocaleString()} English lemmas &amp;{' '}
            {core.manifest.rootCount.toLocaleString()} root constellations. Audio streams from Wikimedia Commons with browser Web Speech fallback.
          </div>
        </div>
      )}
    </div>
  );
};
