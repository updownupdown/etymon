import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Compass,
  Flame,
  GraduationCap,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CuratedTrack, KinshipPuzzle, WordDossier } from '../types/lexicon';
import type { DailyActivity, MasteryStatus, UserWordRecord } from '../types/user';
import { getDailyPuzzle, getDailyWordId, loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { playWordPronunciation } from '../lib/ipaData';
import { todayKey } from '../lib/userDb';
import { KinshipPuzzleCard } from './KinshipPuzzleCard';

interface TodayViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  activity: Record<string, DailyActivity>;
  streak: number;
  dueCount: number;
  dailyGoal: number;
  solvedPuzzles: string[];
  recentWords: string[];
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
  onStartPractice: () => void;
  onSetStatus: (wordId: string, status: MasteryStatus) => void;
  onAddTrackToDeck: (track: CuratedTrack) => void;
  onPuzzleSolved: (puzzleId: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  core,
  userWords,
  activity,
  streak,
  dueCount,
  dailyGoal,
  solvedPuzzles,
  recentWords,
  ipaAccent,
  onSelectWord,
  onStartPractice,
  onSetStatus,
  onAddTrackToDeck,
  onPuzzleSolved,
}) => {
  const dailyWordId = getDailyWordId(core);
  const [dailyDossier, setDailyDossier] = useState<WordDossier | null>(null);
  const [puzzleOffset, setPuzzleOffset] = useState(0);
  const [speakingDaily, setSpeakingDaily] = useState(false);

  useEffect(() => {
    if (!dailyWordId) return;
    loadWordDossier(core, dailyWordId).then(setDailyDossier);
  }, [core, dailyWordId]);

  const activePuzzle: KinshipPuzzle | null = React.useMemo(() => {
    const list = core.collections.kinshipPuzzles;
    if (!list.length) return null;
    if (puzzleOffset === 0) return getDailyPuzzle(core);
    const daily = getDailyPuzzle(core);
    const baseIdx = daily ? list.findIndex((p) => p.id === daily.id) : 0;
    return list[(Math.max(0, baseIdx) + puzzleOffset) % list.length];
  }, [core, puzzleOffset]);

  const todayStats = activity[todayKey()] || { reviews: 0, wordsDiscovered: 0, puzzlesSolved: 0 };
  const goalPct = Math.min(100, Math.round((todayStats.reviews / Math.max(1, dailyGoal)) * 100));
  const masteredTotal = Object.values(userWords).filter((w) => w.status === 'mastered').length;
  const learningTotal = Object.values(userWords).filter((w) => w.status === 'learning').length;
  const dailyStatus = userWords[dailyWordId]?.status || 'undiscovered';

  const handlePlayDaily = async () => {
    if (!dailyDossier || speakingDaily) return;
    setSpeakingDaily(true);
    const audioUrl =
      ipaAccent === 'uk'
        ? dailyDossier.audio?.uk || dailyDossier.audio?.us
        : dailyDossier.audio?.us || dailyDossier.audio?.uk;
    await playWordPronunciation(dailyDossier.word, audioUrl, ipaAccent);
    setSpeakingDaily(false);
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Hero Momentum Row */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '1.15rem',
        }}
      >
        {/* Daily Review & Momentum Card */}
        <div
          className="card"
          style={{
            padding: '1.45rem 1.55rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '1.1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
            <div>
              <div className="eyebrow">Daily Practice</div>
              <h2 className="serif" style={{ margin: '0.28rem 0 0', fontSize: '1.65rem', fontWeight: 600, lineHeight: 1.2 }}>
                {dueCount > 0 ? (
                  <>
                    <span style={{ color: 'var(--accent-terra)' }}>{dueCount}</span>{' '}
                    {dueCount === 1 ? 'card' : 'cards'} ready for recall
                  </>
                ) : learningTotal > 0 ? (
                  'All caught up for today'
                ) : (
                  'Start your living lexicon'
                )}
              </h2>
            </div>

            <div
              className="chip"
              style={{
                background: streak > 0 ? 'var(--accent-amber-soft)' : 'var(--bg-subtle)',
                color: streak > 0 ? 'var(--accent-amber)' : 'var(--ink-muted)',
                borderColor: 'transparent',
                fontWeight: 700,
              }}
            >
              <Flame size={14} />
              {streak}d rhythm
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              <span>Today’s reviews: <strong>{todayStats.reviews}</strong> / {dailyGoal}</span>
              <span>
                <strong style={{ color: 'var(--accent-sage)' }}>{masteredTotal}</strong> mastered · {learningTotal} learning
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill-terra" style={{ width: `${goalPct}%` }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={onStartPractice}>
              <GraduationCap size={17} />
              {dueCount > 0 ? 'Start Review Session' : learningTotal > 0 ? 'Practice Ahead' : 'Build Starter Deck'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => onSelectWord(dailyWordId)}
            >
              <Compass size={16} />
              Explore Free
            </button>
          </div>
        </div>

        {/* Etymon of the Day Spotlight */}
        <div
          className="card"
          style={{
            padding: '1.45rem 1.55rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.9rem',
            background: 'linear-gradient(155deg, var(--bg-surface) 0%, var(--bg-subtle) 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="eyebrow" style={{ color: 'var(--accent-teal)' }}>
              Etymon of the Day
            </span>
            {dailyDossier && (
              <span className="chip" style={{ fontSize: '0.72rem' }}>
                {dailyDossier.origin} · {dailyDossier.primaryPos}
              </span>
            )}
          </div>

          {dailyDossier ? (
            <>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => onSelectWord(dailyDossier.id)}
                    className="display-word"
                    style={{ fontSize: '2.15rem', textAlign: 'left', color: 'var(--ink-primary)' }}
                  >
                    {dailyDossier.word}
                  </button>
                  <button
                    className="icon-btn"
                    onClick={handlePlayDaily}
                    aria-label={`Pronounce ${dailyDossier.word}`}
                    style={{ width: 32, height: 32, color: 'var(--accent-teal)' }}
                  >
                    <Volume2 size={16} />
                  </button>
                </div>

                {(dailyDossier.ipa.us || dailyDossier.ipa.uk) && (
                  <div className="mono-ipa" style={{ fontSize: '0.88rem', color: 'var(--accent-teal)', marginTop: '0.2rem' }}>
                    {dailyDossier.ipa.us || dailyDossier.ipa.uk}
                  </div>
                )}

                <p style={{ margin: '0.55rem 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  {dailyDossier.senses[0]?.gloss}
                </p>

                {dailyDossier.lineage.length > 0 && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    From {dailyDossier.lineage[0].langName}{' '}
                    <span className="serif" style={{ fontStyle: 'italic', color: 'var(--accent-terra)', fontWeight: 600 }}>
                      {dailyDossier.lineage[0].form}
                    </span>
                    {dailyDossier.lineage[0].meaning ? ` (“${dailyDossier.lineage[0].meaning}”)` : ''}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => onSelectWord(dailyDossier.id)}>
                  Explore Constellation <ArrowRight size={14} />
                </button>
                {dailyStatus === 'undiscovered' ? (
                  <button
                    className="btn btn-teal btn-sm"
                    onClick={() => onSetStatus(dailyDossier.id, 'learning')}
                  >
                    <BookmarkPlus size={14} /> Add to Deck
                  </button>
                ) : (
                  <span className="chip" style={{ color: 'var(--accent-sage)', fontWeight: 600 }}>
                    {dailyStatus === 'mastered' ? 'Mastered ✓' : 'In Study Deck'}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>Loading today’s etymon…</div>
          )}
        </div>
      </section>

      {/* Daily Root Kinship Mini-Puzzle */}
      {activePuzzle && (
        <KinshipPuzzleCard
          puzzle={activePuzzle}
          solved={solvedPuzzles.includes(activePuzzle.id)}
          onSolved={onPuzzleSolved}
          onNextPuzzle={() => setPuzzleOffset((n) => n + 1)}
          onSelectWord={onSelectWord}
          isDaily={puzzleOffset === 0}
        />
      )}

      {/* Curated Vocabulary Tracks */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <div className="eyebrow">Curated Tracks</div>
            <h2 className="serif" style={{ margin: '0.15rem 0 0', fontSize: '1.45rem', fontWeight: 600 }}>
              Guided Voyages Through English
            </h2>
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {core.manifest.wordCount.toLocaleString()} words · {core.manifest.rootCount.toLocaleString()} root constellations
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: '1rem',
          }}
        >
          {core.collections.tracks.map((track) => {
            const mastered = track.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
            const learning = track.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
            const pctM = Math.round((mastered / Math.max(1, track.wordIds.length)) * 100);
            const pctL = Math.round((learning / Math.max(1, track.wordIds.length)) * 100);

            return (
              <div
                key={track.id}
                className="card-interactive"
                style={{
                  padding: '1.2rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.85rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className="chip" style={{ fontSize: '0.7rem', color: 'var(--accent-terra)', background: 'var(--accent-terra-soft)', borderColor: 'transparent', fontWeight: 600 }}>
                      {track.tag}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      {mastered + learning}/{track.wordIds.length} illuminated
                    </span>
                  </div>

                  <h3 className="serif" style={{ margin: '0.55rem 0 0.25rem', fontSize: '1.2rem', fontWeight: 600 }}>
                    {track.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)', lineHeight: 1.48 }}>
                    {track.subtitle}
                  </p>
                </div>

                {/* Preview words */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
                  {track.wordIds.slice(0, 5).map((wid) => (
                    <button
                      key={wid}
                      className="chip chip-clickable"
                      style={{ fontSize: '0.74rem', padding: '0.16rem 0.55rem' }}
                      onClick={() => onSelectWord(wid)}
                    >
                      <span className={`status-dot ${userWords[wid]?.status || 'undiscovered'}`} />
                      {wid}
                    </button>
                  ))}
                  {track.wordIds.length > 5 && (
                    <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', alignSelf: 'center', marginLeft: '0.15rem' }}>
                      +{track.wordIds.length - 5}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div className="progress-track" style={{ height: '6px' }}>
                    <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                    <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSelectWord(track.wordIds[0])}
                    >
                      <BookOpen size={13} /> Browse
                    </button>
                    <button
                      className="btn btn-teal btn-sm"
                      onClick={() => onAddTrackToDeck(track)}
                    >
                      <Sparkles size={13} /> + Add 5 to Deck
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Explored Shelf */}
      {recentWords.length > 0 && (
        <section className="card" style={{ padding: '1.15rem 1.3rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div className="eyebrow">Recently Explored</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {recentWords.slice(0, 14).map((wid) => (
              <button
                key={wid}
                className="chip chip-clickable"
                onClick={() => onSelectWord(wid)}
              >
                <span className={`status-dot ${userWords[wid]?.status || 'undiscovered'}`} />
                <span className="serif" style={{ fontSize: '0.92rem', fontWeight: 500 }}>{wid}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
