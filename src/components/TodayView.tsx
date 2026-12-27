import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Eye,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { UserWordRecord } from '../types/user';
import { getDailyWordId, loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
import { GAMES_CATALOG, PLAYABLE_GAMES, type GameId } from '../lib/gamesCatalog';
import type { GameStageStatus } from '../lib/gameControls';
import { ColoredWord, WordAnatomy } from './WordAnatomy';
import { KnowledgeBadge, type KnowledgeLevel } from './KnowledgeBadge';
import { LoadingSpinner } from './LoadingSpinner';

const KinshipPuzzleCard = lazy(() =>
  import('./KinshipPuzzleCard').then((m) => ({ default: m.KinshipPuzzleCard }))
);
const WordForgeGame = lazy(() =>
  import('./WordForgeGame').then((m) => ({ default: m.WordForgeGame }))
);
const CognateDetectiveGame = lazy(() =>
  import('./CognateDetectiveGame').then((m) => ({ default: m.CognateDetectiveGame }))
);
const DoubletMatchmakerGame = lazy(() =>
  import('./DoubletMatchmakerGame').then((m) => ({ default: m.DoubletMatchmakerGame }))
);
const IpaSprintGame = lazy(() =>
  import('./IpaSprintGame').then((m) => ({ default: m.IpaSprintGame }))
);
const CenturySorterGame = lazy(() =>
  import('./CenturySorterGame').then((m) => ({ default: m.CenturySorterGame }))
);
const RegisterLadderGame = lazy(() =>
  import('./RegisterLadderGame').then((m) => ({ default: m.RegisterLadderGame }))
);
const LiteralMatchGame = lazy(() =>
  import('./LiteralMatchGame').then((m) => ({ default: m.LiteralMatchGame }))
);

const HOME_PROMO_GAMES: GameId[] = (['kinship', 'forge', 'cognates', 'doublets', 'century', 'ipa', 'registers', 'literal'] as GameId[]).filter(
  (id) => PLAYABLE_GAMES.some((g) => g.id === id)
);

interface TodayViewProps {
  core: LexiconCore;
  userWords: Record<string, UserWordRecord>;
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
  const coreRef = React.useRef(core);
  coreRef.current = core;

  // Pick a random game to feature on Home each time the user lands here
  const [featuredGame] = useState<GameId>(
    () => HOME_PROMO_GAMES[Math.floor(Math.random() * HOME_PROMO_GAMES.length)]
  );
  const [gameResetSignal, setGameResetSignal] = useState(0);
  const [gameRevealSignal, setGameRevealSignal] = useState(0);
  const [gameClearSignal, setGameClearSignal] = useState(0);
  const [gameCanClear, setGameCanClear] = useState(false);
  const [gameCanReveal, setGameCanReveal] = useState(false);
  const totalKinship = useMemo(() => Math.max(12, getAvailableKinshipCount(core)), [core]);
  // Initialize inside bootCore's static kinshipPuzzles range (0..95) when !isFullLoaded so
  // `kinshipIdx % totalKinship` is 100% invariant when fullCore arrives in the background.
  const [kinshipIdx, setKinshipIdx] = useState(() => {
    const initialCap = core.isFullLoaded
      ? Math.max(12, getAvailableKinshipCount(core))
      : Math.max(1, core.collections.kinshipPuzzles.length);
    return Math.floor(Math.random() * initialCap);
  });

  useEffect(() => {
    if (!dailyWordId) return;
    let cancelled = false;
    const activeCore = coreRef.current;
    loadWordDossier(activeCore, dailyWordId)
      .then((res) => {
        if (!cancelled) setDailyDossier(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dailyWordId]);

  const activeKinship = useMemo(
    () => getKinshipPuzzle(core, kinshipIdx % totalKinship),
    [core, kinshipIdx, totalKinship]
  );

  const featuredMeta = GAMES_CATALOG.find((g) => g.id === featuredGame) || GAMES_CATALOG[0];

  const masteredTotal = Object.values(userWords).filter((w) => w.status === 'mastered').length;
  const learningTotal = Object.values(userWords).filter((w) => w.status === 'learning').length;

  const handlePlayDaily = async () => {
    if (!dailyDossier || speakingDaily) return;
    setSpeakingDaily(true);
    try {
      const { playWordPronunciation } = await import('../lib/ipaData');
      const primaryUrl = ipaAccent === 'uk' ? dailyDossier.audio?.uk : dailyDossier.audio?.us;
      const fallbackUrl = ipaAccent === 'uk' ? dailyDossier.audio?.us : dailyDossier.audio?.uk;
      await playWordPronunciation(dailyDossier.word, primaryUrl || fallbackUrl, ipaAccent);
    } finally {
      setSpeakingDaily(false);
    }
  };

  const advanceKinship = useCallback(() => {
    setKinshipIdx((n) => (n + 1 + Math.floor(Math.random() * Math.max(11, totalKinship - 1))) % totalKinship);
  }, [totalKinship]);

  const handleResetHomeGame = () => {
    if (featuredGame === 'kinship') {
      advanceKinship();
    } else {
      setGameResetSignal((n) => n + 1);
    }
  };

  const handleGameStatus = useCallback((status: GameStageStatus) => {
    setGameCanClear(Boolean(status.canClear));
    setGameCanReveal(status.canReveal);
  }, []);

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
        {/* Practice Section — relaxed, playful, no daily target or due-count pressure */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', minHeight: '28px' }}>
            <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
              Practice
            </h2>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <h3 className="ui-heading" style={{ margin: 0, fontSize: '1.5rem' }}>
                Play with words anytime
              </h3>
              <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                Explore meanings, ancient roots, literary context, and IPA pronunciation at your own pace.
              </p>
            </div>

            {(masteredTotal > 0 || learningTotal > 0) && (
              <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                <strong style={{ color: 'var(--accent-sage)' }}>{masteredTotal}</strong> mastered · {learningTotal} learning
              </div>
            )}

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
                      <em>{dailyDossier.primaryPos}</em>
                      {dailyDossier.origin !== 'Other' && <> · {dailyDossier.origin}</>}
                    </div>
                    <button
                      onClick={() => onSelectWord(dailyDossier.id)}
                      style={{ textAlign: 'left', padding: 0 }}
                    >
                      <ColoredWord dossier={dailyDossier} style={{ fontSize: '2.35rem' }} />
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

                <WordAnatomy origin={dailyDossier} core={core} compact />
              </div>
            ) : (
              <LoadingSpinner size={28} minHeight="140px" label="Loading word of the day" />
            )}
          </div>
        </div>
      </section>

      {/* Random Featured Game Section (Standardized Top-Right Clear · Reveal · Refresh Icons) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
            {featuredMeta.title}
          </h2>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
            {gameCanClear && (
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setGameClearSignal((n) => n + 1)}
                aria-label="Clear selection"
                title="Clear selection"
                style={{ padding: '0.36rem', color: 'var(--ink-secondary)' }}
              >
                <RotateCcw size={20} />
              </button>
            )}
            {gameCanReveal && (
              <button
                type="button"
                className="bare-icon-btn"
                onClick={() => setGameRevealSignal((n) => n + 1)}
                aria-label="Reveal answer"
                title="Reveal answer"
                style={{ padding: '0.36rem', color: 'var(--ink-secondary)' }}
              >
                <Eye size={20} />
              </button>
            )}
            <button
              className="bare-icon-btn"
              onClick={handleResetHomeGame}
              aria-label={`New ${featuredMeta.title} puzzle`}
              title="New puzzle"
              style={{ padding: '0.36rem', color: 'var(--ink-secondary)' }}
            >
              <RefreshCw size={20} />
            </button>
            <button
              onClick={onOpenGames}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.28rem',
                marginLeft: '0.35rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                color: 'var(--accent)',
              }}
            >
              All games <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="card" style={{ padding: '1.6rem' }}>
              <LoadingSpinner size={28} minHeight="180px" label="Loading puzzle" />
            </div>
          }
        >
          {featuredGame === 'kinship' && activeKinship && (
            <KinshipPuzzleCard
              puzzle={activeKinship}
              onNextPuzzle={advanceKinship}
              onSelectWord={onSelectWord}
              clearSignal={gameClearSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'forge' && (
            <WordForgeGame
              core={core}
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              clearSignal={gameClearSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'cognates' && (
            <CognateDetectiveGame
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'doublets' && (
            <DoubletMatchmakerGame
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              clearSignal={gameClearSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'century' && (
            <CenturySorterGame
              core={core}
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'registers' && (
            <RegisterLadderGame
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              clearSignal={gameClearSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'literal' && (
            <LiteralMatchGame
              core={core}
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              clearSignal={gameClearSignal}
              revealSignal={gameRevealSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
          {featuredGame === 'ipa' && (
            <IpaSprintGame
              core={core}
              ipaAccent={ipaAccent}
              onSelectWord={onSelectWord}
              resetSignal={gameResetSignal}
              onStatusChange={handleGameStatus}
              hideHeader
            />
          )}
        </Suspense>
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
