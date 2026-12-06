import React, { useMemo, useState } from 'react';
import { Hammer, Sparkles } from 'lucide-react';
import type { LexiconCore } from '../lib/lexiconStore';
import { getDayIndex } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
import { KinshipPuzzleCard } from './KinshipPuzzleCard';
import { WordForgeGame } from './WordForgeGame';

type GameTab = 'kinship' | 'forge';

interface GamesViewProps {
  core: LexiconCore;
  solvedPuzzles: string[];
  onPuzzleSolved: (puzzleId: string) => void;
  onSelectWord: (wordId: string) => void;
}

export const GamesView: React.FC<GamesViewProps> = ({
  core,
  solvedPuzzles,
  onPuzzleSolved,
  onSelectWord,
}) => {
  const [activeGame, setActiveGame] = useState<GameTab>('kinship');
  const [puzzleOffset, setPuzzleOffset] = useState(0);
  const [forgedCount, setForgedCount] = useState(0);

  const dayIdx = getDayIndex();
  const totalKinship = useMemo(() => getAvailableKinshipCount(core), [core]);

  const activePuzzle = useMemo(() => {
    const step = puzzleOffset === 0 ? dayIdx % Math.max(1, core.collections.kinshipPuzzles.length) : core.collections.kinshipPuzzles.length + ((dayIdx + puzzleOffset - 1) % Math.max(1, totalKinship));
    return getKinshipPuzzle(core, step);
  }, [core, dayIdx, puzzleOffset, totalKinship]);

  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', maxWidth: '780px', margin: '0 auto', width: '100%' }}>
      {/* Top Bar: Segmented Game Switcher + Compact Progress */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="segmented-bar" role="tablist" aria-label="Word games">
          <button
            role="tab"
            aria-selected={activeGame === 'kinship'}
            className={`segmented-btn ${activeGame === 'kinship' ? 'active' : ''}`}
            style={activeGame === 'kinship' ? { color: 'var(--root-accent)' } : undefined}
            onClick={() => setActiveGame('kinship')}
          >
            <Sparkles size={15} />
            Root Kinship
          </button>
          <button
            role="tab"
            aria-selected={activeGame === 'forge'}
            className={`segmented-btn ${activeGame === 'forge' ? 'active' : ''}`}
            style={activeGame === 'forge' ? { color: 'var(--accent)' } : undefined}
            onClick={() => setActiveGame('forge')}
          >
            <Hammer size={15} />
            Word Forge
          </button>
        </div>

        <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
          {activeGame === 'kinship' ? (
            <>
              <strong style={{ color: 'var(--root-accent)' }}>{solvedPuzzles.length}</strong> solved ·{' '}
              {totalKinship.toLocaleString()}+ challenges
            </>
          ) : (
            <>
              <strong style={{ color: 'var(--accent)' }}>{forgedCount}</strong> forged this session
            </>
          )}
        </span>
      </div>

      {activeGame === 'kinship' ? (
        activePuzzle ? (
          <KinshipPuzzleCard
            puzzle={activePuzzle}
            solved={solvedPuzzles.includes(activePuzzle.id)}
            onSolved={onPuzzleSolved}
            onNextPuzzle={() => setPuzzleOffset((n) => n + 1)}
            onSelectWord={onSelectWord}
            isDaily={puzzleOffset === 0}
          />
        ) : (
          <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
            Loading root family puzzles…
          </div>
        )
      ) : (
        <WordForgeGame
          onSelectWord={onSelectWord}
          onWordForged={() => setForgedCount((c) => c + 1)}
        />
      )}
    </div>
  );
};
