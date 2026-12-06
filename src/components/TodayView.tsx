import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Flame,
  GraduationCap,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { DailyActivity, UserWordRecord } from '../types/user';
import { getDailyWordId, loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
import { GAMES_CATALOG, type GameId } from '../lib/gamesCatalog';
import { playWordPronunciation } from '../lib/ipaData';
import { todayKey } from '../lib/userDb';
import { KinshipPuzzleCard } from './KinshipPuzzleCard';
import { WordForgeGame } from './WordForgeGame';
import { CognateDetectiveGame } from './CognateDetectiveGame';
import { DoubletMatchmakerGame } from './DoubletMatchmakerGame';
import { IpaSprintGame } from './IpaSprintGame';
import { CenturySorterGame } from './CenturySorterGame';
import { ColoredWord, WordAnatomy } from './WordAnatomy';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';

const HOME_PROMO_GAMES: GameId[] = ['kinship', 'forge', 'cognates', 'doublets', 'century', 'ipa'];

interface TodayViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
  activity: Record<string, DailyActivity>;
  streak: number;
  dueCount: number;
  dailyGoal: number;
  recentWords: string[];
  ipaAccent: 'us' | 'uk';
  onSelectWord: (wordId: string) => void;
  onOpenCollection: (trackId: string) => void;
  onOpenAllSets: () => void;
  onOpenGames: () => void;
  onStartPractice: () => void;
  onSetKnowledgeLevel: (wordId: string, level: KnowledgeLevel) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  core,
  userWords,
  activity,
  streak,
  dueCount,
  dailyGoal,
  recentWords,
  ipaAccent,
  onSelectWord,
  onOpenCollection,
  onOpenAllSets,
  onOpenGames,
  onStartPractice,
  onSetKnowledgeLevel,
}) => {
  const dailyWordId = getDailyWordId(core);
  const [dailyDossier, setDailyDossier] = useState<WordDossier | null>(null);
  const [speakingDaily, setSpeakingDaily] = useState(false);

  // Pick a random game to feature on Home each time the user lands here
  const [featuredGame] = useState<GameId>(
    () => HOME_PROMO_GAMES[Math.floor(Math.random() * HOME_PROMO_GAMES.length)]
  );
  const [gameResetSignal, setGameResetSignal] = useState(0);
  const [gameStreak, setGameStreak] = useState(0);
  const totalKinship = useMemo(() => Math.max(12, getAvailableKinshipCount(core)), [core]);
  const [kinshipIdx, setKinshipIdx] = useState(() => Math.floor(Math.random() * 500));

  useEffect(() => {
    if (!dailyWordId) return;
    loadWordDossier(core, dailyWordId).then(setDailyDossier).catch(() => {});
  }, [core, dailyWordId]);

  const activeKinship = useMemo(
    () => getKinshipPuzzle(core, kinshipIdx % totalKinship),
    [core, kinshipIdx, totalKinship]
  );

  const featuredMeta = GAMES_CATALOG.find((g) => g.id === featuredGame) || GAMES_CATALOG[0];

  const todayStats = activity[todayKey()] || { reviews: 0, wordsDiscovered: 0, puzzlesSolved: 0 };
  const goalPct = Math.min(100, Math.round((todayStats.reviews / Math.max(1, dailyGoal)) * 100));
  const masteredTotal = Object.values(userWords).filter((w) => w.status === 'mastered').length;
  const learningTotal = Object.values(userWords).filter((w) => w.status === 'learning').length;

  const handlePlayDaily = async () => {
    if (!dailyDossier || speakingDaily) return;
    setSpeakingDaily(true);
    const primaryUrl = ipaAccent === 'uk' ? dailyDossier.audio?.uk : dailyDossier.audio?.us;
    const fallbackUrl = ipaAccent === 'uk' ? dailyDossier.audio?.us : dailyDossier.audio?.uk;
    await playWordPronunciation(dailyDossier.word, primaryUrl || fallbackUrl, ipaAccent);
    setSpeakingDaily(false);
  };

  const handleResetHomeGame = () => {
    if (featuredGame === 'kinship') {
      setKinshipIdx((n) => n + 1 + Math.floor(Math.random() * 11));
    } else {
      setGameResetSignal((n) => n + 1);
    }
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '2.35rem' }}>
      {/* Hero Row: Consistent Section Heading Above Each Card */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: '2.35rem 1.35rem',
          alignItems: 'stretch',
        }}
      >
        {/* Practice Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '28px' }}>
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
              Practice
            </h2>
            {streak > 0 && (
              <div
                className="chip"
                style={{
                  background: 'var(--accent-amber-soft)',
                  borderColor: 'transparent',
                  color: 'var(--accent-amber)',
                  fontWeight: 700,
                  padding: '0.16rem 0.56rem',
                  fontSize: '0.78rem',
                }}
              >
                <Flame size={14} />
                {streak}d
              </div>
            )}
          </div>

          <div
            className="card"
            style={{
              flex: 1,
              padding: '1.5rem 1.6rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '1.2rem',
            }}
          >
            <div>
              <h3 className="ui-heading" style={{ margin: 0, fontSize: '1.58rem' }}>
                {dueCount > 0 ? (
                  <>
                    <span style={{ color: 'var(--accent)' }}>{dueCount}</span>{' '}
                    {dueCount === 1 ? 'word' : 'words'} due
                  </>
                ) : (
                  'Ready to practice'
                )}
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                <span>Today: <strong>{todayStats.reviews}</strong> / {dailyGoal}</span>
                <span>
                  <strong style={{ color: 'var(--accent-sage)' }}>{masteredTotal}</strong> mastered · {learningTotal} learning
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill-terra" style={{ width: `${goalPct}%` }} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
              <button className="btn btn-primary" onClick={onStartPractice}>
                <GraduationCap size={18} />
                Start Practice
              </button>
            </div>
          </div>
        </div>

        {/* Word of the Day Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '28px' }}>
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
              Word of the Day
            </h2>
            {dailyDossier && (
              <button
                onClick={() => onSelectWord(dailyDossier.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.24rem',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: 'var(--accent)',
                }}
              >
                Open word <ArrowUpRight size={15} />
              </button>
            )}
          </div>

          <div
            className="card"
            style={{
              flex: 1,
              padding: '1.5rem 1.6rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '1rem',
            }}
          >
            {dailyDossier ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginBottom: '0.18rem' }}>
                      <em>{dailyDossier.primaryPos}</em> · {dailyDossier.origin}
                    </div>
                    <button
                      onClick={() => onSelectWord(dailyDossier.id)}
                      style={{ textAlign: 'left', padding: 0 }}
                    >
                      <ColoredWord dossier={dailyDossier} core={core} style={{ fontSize: '2.35rem' }} />
                    </button>
                  </div>
                  <KnowledgeBadge
                    record={userWords[dailyDossier.id]}
                    onChangeLevel={(lvl) => onSetKnowledgeLevel(dailyDossier.id, lvl)}
                    size={38}
                  />
                </div>

                {(dailyDossier.ipa.us || dailyDossier.ipa.uk) && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span className="mono-ipa" style={{ fontSize: '1.08rem', color: 'var(--ipa-accent)' }}>
                      {ipaAccent === 'uk'
                        ? dailyDossier.ipa.uk || dailyDossier.ipa.us
                        : dailyDossier.ipa.us || dailyDossier.ipa.uk}
                    </span>
                    <button
                      className="bare-icon-btn"
                      onClick={handlePlayDaily}
                      aria-label={`Pronounce ${dailyDossier.word}`}
                      style={{ color: speakingDaily ? 'var(--ipa-accent)' : 'var(--ink-secondary)' }}
                    >
                      <Volume2 size={18} />
                    </button>
                  </div>
                )}

                <p style={{ margin: 0, fontSize: '0.98rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  {dailyDossier.senses[0]?.gloss}
                </p>

                <WordAnatomy dossier={dailyDossier} core={core} compact />
              </div>
            ) : (
              <div style={{ color: 'var(--ink-muted)', fontSize: '0.96rem' }}>Loading today’s word…</div>
            )}
          </div>
        </div>
      </section>

      {/* Random Featured Game Section (Consistent Heading Above Card) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
              {featuredMeta.title}
            </h2>
            {gameStreak >= 1 && (
              <span
                className="chip"
                style={{
                  background: 'var(--accent-amber-soft)',
                  color: 'var(--accent-amber)',
                  borderColor: 'transparent',
                  padding: '0.12rem 0.52rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                }}
              >
                <Flame size={12} /> {gameStreak}
              </span>
            )}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.65rem' }}>
            <button
              className="bare-icon-btn"
              onClick={handleResetHomeGame}
              aria-label={`New ${featuredMeta.title} puzzle`}
              title="New puzzle"
              style={{ padding: '0.28rem', color: 'var(--ink-muted)' }}
            >
              <RefreshCw size={16} />
            </button>
            <button
              onClick={onOpenGames}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.28rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: 'var(--accent)',
              }}
            >
              All games <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {featuredGame === 'kinship' && activeKinship && (
          <KinshipPuzzleCard
            puzzle={activeKinship}
            onNextPuzzle={() => setKinshipIdx((n) => n + 1 + Math.floor(Math.random() * 11))}
            onSelectWord={onSelectWord}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
        {featuredGame === 'forge' && (
          <WordForgeGame
            onSelectWord={onSelectWord}
            resetSignal={gameResetSignal}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
        {featuredGame === 'cognates' && (
          <CognateDetectiveGame
            onSelectWord={onSelectWord}
            resetSignal={gameResetSignal}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
        {featuredGame === 'doublets' && (
          <DoubletMatchmakerGame
            onSelectWord={onSelectWord}
            resetSignal={gameResetSignal}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
        {featuredGame === 'century' && (
          <CenturySorterGame
            core={core}
            onSelectWord={onSelectWord}
            resetSignal={gameResetSignal}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
        {featuredGame === 'ipa' && (
          <IpaSprintGame
            core={core}
            ipaAccent={ipaAccent}
            onSelectWord={onSelectWord}
            resetSignal={gameResetSignal}
            onStreakChange={setGameStreak}
            hideHeader
          />
        )}
      </section>

      {/* Featured Sets Section (Consistent Heading Above Cards, No Set Count Number) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
            Featured Sets
          </h2>
          <button
            onClick={onOpenAllSets}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.28rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: 'var(--set-accent)',
            }}
          >
            All sets <ArrowRight size={15} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {core.collections.tracks.slice(0, 3).map((track) => {
            const mastered = track.wordIds.filter((id) => userWords[id]?.status === 'mastered').length;
            const learning = track.wordIds.filter((id) => userWords[id]?.status === 'learning').length;
            const pctM = Math.round((mastered / Math.max(1, track.wordIds.length)) * 100);
            const pctL = Math.round((learning / Math.max(1, track.wordIds.length)) * 100);

            return (
              <div
                key={track.id}
                className="card-interactive"
                role="button"
                tabIndex={0}
                onClick={() => onOpenCollection(track.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenCollection(track.id);
                  }
                }}
                style={{
                  padding: '1.1rem 1.2rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className="eyebrow" style={{ color: 'var(--set-accent)' }}>{track.tag}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      {track.wordIds.length} words
                    </span>
                  </div>

                  <h3 className="ui-heading" style={{ margin: '0.35rem 0 0', fontSize: '1.08rem' }}>
                    {track.title}
                  </h3>
                </div>

                <div className="progress-track" style={{ height: '5px' }}>
                  <div className="progress-fill-sage" style={{ width: `${pctM}%` }} />
                  <div className="progress-fill-amber" style={{ width: `${pctL}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Explored Section (Consistent Heading Above Card) */}
      {recentWords.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
            Recently Explored
          </h2>
          <div className="card" style={{ padding: '1.25rem 1.4rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {recentWords.slice(0, 10).map((wid) => (
              <button
                key={wid}
                className="chip chip-clickable"
                onClick={() => onSelectWord(wid)}
              >
                <span className={`status-dot ${userWords[wid]?.status || 'undiscovered'}`} />
                <span className="word-specimen" style={{ fontSize: '1.02rem', fontWeight: 500 }}>{wid}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
