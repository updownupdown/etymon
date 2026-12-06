import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Flame,
  GraduationCap,
  Volume2,
} from 'lucide-react';
import type { WordDossier } from '../types/lexicon';
import type { DailyActivity, UserWordRecord } from '../types/user';
import { getDailyWordId, loadWordDossier, type LexiconCore } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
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

const HOME_PROMO_GAMES = ['kinship', 'forge', 'cognates', 'doublets', 'century', 'ipa'] as const;
type HomePromoGame = (typeof HOME_PROMO_GAMES)[number];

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
  const [featuredGame] = useState<HomePromoGame>(
    () => HOME_PROMO_GAMES[Math.floor(Math.random() * HOME_PROMO_GAMES.length)]
  );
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

  const todayStats = activity[todayKey()] || { reviews: 0, wordsDiscovered: 0, puzzlesSolved: 0 };
  const goalPct = Math.min(100, Math.round((todayStats.reviews / Math.max(1, dailyGoal)) * 100));
  const masteredTotal = Object.values(userWords).filter((w) => w.status === 'mastered').length;
  const learningTotal = Object.values(userWords).filter((w) => w.status === 'learning').length;

  const handlePlayDaily = async () => {
    if (!dailyDossier || speakingDaily) return;
    setSpeakingDaily(true);
    const audioUrl = ipaAccent === 'uk' ? dailyDossier.audio?.uk : dailyDossier.audio?.us;
    await playWordPronunciation(dailyDossier.word, audioUrl, ipaAccent);
    setSpeakingDaily(false);
  };

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.65rem' }}>
      {/* Hero Row */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: '1.2rem',
        }}
      >
        {/* Daily Practice Card */}
        <div
          className="card"
          style={{
            padding: '1.6rem 1.65rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '1.2rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
            <div>
              <div className="eyebrow">Daily Practice</div>
              <h2 className="ui-heading" style={{ margin: '0.32rem 0 0', fontSize: '1.65rem' }}>
                {dueCount > 0 ? (
                  <>
                    <span style={{ color: 'var(--accent)' }}>{dueCount}</span>{' '}
                    {dueCount === 1 ? 'word' : 'words'} due
                  </>
                ) : (
                  'Ready to practice'
                )}
              </h2>
            </div>

            {streak > 0 && (
              <div
                className="chip"
                style={{
                  background: 'var(--accent-amber-soft)',
                  borderColor: 'transparent',
                  color: 'var(--accent-amber)',
                  fontWeight: 700,
                }}
              >
                <Flame size={15} />
                {streak}d
              </div>
            )}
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

        {/* Word of the Day */}
        <div
          className="card"
          style={{
            padding: '1.6rem 1.65rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="eyebrow" style={{ color: 'var(--accent)' }}>
              Word of the Day
            </span>
            {dailyDossier && (
              <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                {dailyDossier.origin} · <em>{dailyDossier.primaryPos}</em>
              </span>
            )}
          </div>

          {dailyDossier ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.58rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <button
                    onClick={() => onSelectWord(dailyDossier.id)}
                    style={{ textAlign: 'left', padding: 0 }}
                  >
                    <ColoredWord dossier={dailyDossier} core={core} style={{ fontSize: '2.35rem' }} />
                  </button>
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

              <div>
                <button className="btn btn-secondary" onClick={() => onSelectWord(dailyDossier.id)}>
                  <ArrowUpRight size={18} />
                  Open Word
                </button>
              </div>
            </>
          ) : (
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.96rem' }}>Loading today’s word…</div>
          )}
        </div>
      </section>

      {/* Random Featured Game Promotion (fresh random game on each landing + link to all games) */}
      {featuredGame === 'kinship' && activeKinship && (
        <KinshipPuzzleCard
          puzzle={activeKinship}
          onNextPuzzle={() => setKinshipIdx((n) => n + 1 + Math.floor(Math.random() * 11))}
          onSelectWord={onSelectWord}
          onOpenGames={onOpenGames}
        />
      )}
      {featuredGame === 'forge' && (
        <WordForgeGame onSelectWord={onSelectWord} onOpenGames={onOpenGames} />
      )}
      {featuredGame === 'cognates' && (
        <CognateDetectiveGame onSelectWord={onSelectWord} onOpenGames={onOpenGames} />
      )}
      {featuredGame === 'doublets' && (
        <DoubletMatchmakerGame onSelectWord={onSelectWord} onOpenGames={onOpenGames} />
      )}
      {featuredGame === 'century' && (
        <CenturySorterGame core={core} onSelectWord={onSelectWord} onOpenGames={onOpenGames} />
      )}
      {featuredGame === 'ipa' && (
        <IpaSprintGame core={core} ipaAccent={ipaAccent} onSelectWord={onSelectWord} onOpenGames={onOpenGames} />
      )}

      {/* Compact Featured Sets Promotion */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.28rem' }}>
            Featured Sets
          </h2>
          <button
            onClick={onOpenAllSets}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              color: 'var(--set-accent)',
            }}
          >
            All {core.collections.tracks.length} sets <ArrowRight size={15} />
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

      {/* Recently Explored */}
      {recentWords.length > 0 && (
        <section className="card" style={{ padding: '1.25rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <div className="eyebrow">Recently Explored</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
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
