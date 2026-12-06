import React, { useMemo, useState } from 'react';
import { ArrowRight, Dices } from 'lucide-react';
import type { LexiconCore } from '../lib/lexiconStore';
import { getAvailableKinshipCount, getKinshipPuzzle } from '../lib/kinshipGenerator';
import { GAMES_CATALOG, type GameId, type GameMeta } from '../lib/gamesCatalog';
import { KinshipPuzzleCard } from './KinshipPuzzleCard';
import { WordForgeGame } from './WordForgeGame';
import { IpaSprintGame } from './IpaSprintGame';
import { CognateDetectiveGame } from './CognateDetectiveGame';
import { CenturySorterGame } from './CenturySorterGame';
import { RootConnectionsGame } from './RootConnectionsGame';
import { DoubletMatchmakerGame } from './DoubletMatchmakerGame';

export { GAMES_CATALOG, type GameId, type GameMeta };

interface GamesViewProps {
  core: LexiconCore;
  activeGameId: GameId | null;
  ipaAccent: 'us' | 'uk';
  onSelectGame: (gameId: GameId | null) => void;
  onSelectWord: (wordId: string) => void;
  onSelectRoot: (rootId: string) => void;
}

export const GamesView: React.FC<GamesViewProps> = ({
  core,
  activeGameId,
  ipaAccent,
  onSelectGame,
  onSelectWord,
  onSelectRoot,
}) => {
  const totalKinship = useMemo(() => Math.max(12, getAvailableKinshipCount(core)), [core]);
  // Always pick a fresh random Kinship puzzle when landing on the game!
  const [kinshipIndex, setKinshipIndex] = useState(() => Math.floor(Math.random() * 500));

  const kinshipPuzzle = useMemo(
    () => getKinshipPuzzle(core, kinshipIndex % totalKinship),
    [core, kinshipIndex, totalKinship]
  );

  const nextRandomKinship = () => {
    setKinshipIndex((cur) => {
      let next = Math.floor(Math.random() * totalKinship);
      if (next === cur) next = (cur + 1) % totalKinship;
      return next;
    });
  };

  const openRandomGame = () => {
    const pick = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
    onSelectGame(pick.id);
  };

  // Dedicated Active Game Stage (#games/<gameId>)
  if (activeGameId) {
    return (
      <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '760px', margin: '0 auto', width: '100%' }}>
        {/* Clean wrapping quick-switch rail for jumping between all 7 games */}
        <div
          role="tablist"
          aria-label="Switch game"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.4rem',
          }}
        >
          {GAMES_CATALOG.map((g) => {
            const Icon = g.icon;
            const active = g.id === activeGameId;
            return (
              <button
                key={g.id}
                role="tab"
                aria-selected={active}
                className="chip chip-clickable"
                onClick={() => onSelectGame(g.id)}
                style={
                  active
                    ? {
                        background: g.soft,
                        color: g.accent,
                        borderColor: g.accent,
                      }
                    : undefined
                }
              >
                <Icon size={14} />
                <span>{g.title}</span>
              </button>
            );
          })}
        </div>

        {activeGameId === 'kinship' &&
          (kinshipPuzzle ? (
            <KinshipPuzzleCard
              puzzle={kinshipPuzzle}
              onNextPuzzle={nextRandomKinship}
              onSelectWord={onSelectWord}
            />
          ) : (
            <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
              Loading root puzzle…
            </div>
          ))}

        {activeGameId === 'forge' && <WordForgeGame onSelectWord={onSelectWord} />}

        {activeGameId === 'connections' && (
          <RootConnectionsGame
            core={core}
            onSelectWord={onSelectWord}
            onSelectRoot={onSelectRoot}
          />
        )}

        {activeGameId === 'cognates' && <CognateDetectiveGame onSelectWord={onSelectWord} />}

        {activeGameId === 'century' && <CenturySorterGame core={core} onSelectWord={onSelectWord} />}

        {activeGameId === 'doublets' && <DoubletMatchmakerGame onSelectWord={onSelectWord} />}

        {activeGameId === 'ipa' && (
          <IpaSprintGame core={core} ipaAccent={ipaAccent} onSelectWord={onSelectWord} />
        )}
      </div>
    );
  }

  // Games Lobby Grid (#games)
  return (
    <div className="view-enter" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 className="ui-heading" style={{ margin: 0, fontSize: '1.75rem' }}>
            Word Games
          </h1>
          <p style={{ margin: '0.22rem 0 0', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
            Seven quick etymology &amp; phonetics puzzles powered by Etyma’s lexicon.
          </p>
        </div>

        <button
          type="button"
          onClick={openRandomGame}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.4rem',
            fontSize: '0.88rem',
            fontWeight: 500,
            color: 'var(--ink-muted)',
          }}
        >
          <Dices size={16} />
          <span>Play a random game</span>
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))',
          gap: '0.95rem',
        }}
      >
        {GAMES_CATALOG.map((g) => {
          const Icon = g.icon;
          return (
            <button
              key={g.id}
              type="button"
              className="card-interactive"
              onClick={() => onSelectGame(g.id)}
              style={{
                padding: '1.25rem 1.35rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.85rem',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: g.soft,
                      color: g.accent,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={18} />
                  </span>
                  <h2 className="ui-heading" style={{ margin: 0, fontSize: '1.14rem', color: 'var(--ink-primary)' }}>
                    {g.title}
                  </h2>
                </div>
                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                  {g.tagline}
                </p>
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.86rem', fontWeight: 600, color: g.accent }}>
                Play <ArrowRight size={14} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
