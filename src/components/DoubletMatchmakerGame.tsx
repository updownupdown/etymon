import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Flame, Link2, RefreshCw } from 'lucide-react';
import { getOriginVisualStyle } from './OriginBadge';

interface DoubletPair {
  left: string;
  right: string;
  source: string;
  lang: string;
  langName: string;
  story: string;
}

const DOUBLET_BANK: DoubletPair[] = [
  { left: 'cavalier', right: 'chevalier', source: 'caballārius', lang: 'la-lat', langName: 'Late Latin', story: 'Both stem from Late Latin caballārius (“horseman”) — cavalier via Italian/Occitan, chevalier via French.' },
  { left: 'fragile', right: 'frail', source: 'fragilis', lang: 'la', langName: 'Latin', story: 'Latin fragilis (“breakable”) gave French frail early on and was later re-borrowed directly as fragile.' },
  { left: 'regal', right: 'royal', source: 'rēgālis', lang: 'la', langName: 'Latin', story: 'Latin rēgālis (“kingly”) became royal through Old French and regal straight from Latin.' },
  { left: 'warden', right: 'guardian', source: '*wardōną', lang: 'gem-pro', langName: 'Proto-Germanic', story: 'Norman French kept Germanic w- (warden), while Central French turned it into gu- (guardian).' },
  { left: 'shirt', right: 'skirt', source: '*skurtijō', lang: 'gem-pro', langName: 'Proto-Germanic', story: 'Old English softened sk- to sh- (shirt); Old Norse kept hard sk- (skirt) for the very same tunic!' },
  { left: 'cardiac', right: 'heart', source: '*ḱḗr', lang: 'ine-pro', langName: 'Proto-Indo-European', story: 'PIE *ḱḗr (“heart”) became Greek kardía (cardiac) and, via Grimm’s Law, English heart.' },
  { left: 'potion', right: 'poison', source: 'pōtiō', lang: 'la', langName: 'Latin', story: 'Latin pōtiō (“a drink”) entered via Old French as poison and later directly from Latin as potion.' },
  { left: 'hostel', right: 'hospital', source: 'hospitālis', lang: 'la', langName: 'Latin', story: 'Latin hospitālis (“guest-house”) eroded into Old French hostel and stayed intact as hospital.' },
  { left: 'legal', right: 'loyal', source: 'lēgālis', lang: 'la', langName: 'Latin', story: 'Latin lēgālis (“of the law”) softened through French into loyal and entered directly as legal.' },
  { left: 'secure', right: 'sure', source: 'sēcūrus', lang: 'la', langName: 'Latin', story: 'Latin sēcūrus (“without care”) compressed via Old French into sure and re-entered as secure.' },
  { left: 'pauper', right: 'poor', source: 'pauper', lang: 'la', langName: 'Latin', story: 'Latin pauper became Old French povre (poor) and was later borrowed unchanged in legal Latin as pauper.' },
  { left: 'compute', right: 'count', source: 'computāre', lang: 'la', langName: 'Latin', story: 'Latin computāre (“reckon together”) shortened via French to count and was re-borrowed as compute.' },
  { left: 'camera', right: 'chamber', source: 'camara', lang: 'la', langName: 'Latin', story: 'Latin camara (“vaulted room”) yielded French chamber and kept its Latin shape in camera obscura.' },
  { left: 'mint', right: 'money', source: 'Monēta', lang: 'la', langName: 'Latin', story: 'Both trace to Juno Monēta’s Roman temple where coins were struck — Old English mynet (mint) vs. French money.' },
  { left: 'fact', right: 'feat', source: 'factum', lang: 'la', langName: 'Latin', story: 'Latin factum (“something done”) gave Old French fait (feat) and direct scholarly borrowing fact.' },
  { left: 'cadence', right: 'chance', source: 'cadentia', lang: 'la', langName: 'Latin', story: 'Latin cadentia (“falling”, like dice) gave French chance and Italian/Latin cadence.' },
  { left: 'guarantee', right: 'warranty', source: '*warand-', lang: 'gem-pro', langName: 'Proto-Germanic', story: 'Norman French kept w- (warranty), while Parisian French shifted it to gu- (guarantee).' },
  { left: 'dominion', right: 'dungeon', source: 'dominiō', lang: 'la', langName: 'Latin', story: 'Medieval Latin dominiō (“lord’s keep”) became Old French donjon (dungeon) alongside Latin dominion.' },
  { left: 'blaspheme', right: 'blame', source: 'blasphēmāre', lang: 'grc', langName: 'Ancient Greek', story: 'Greek blasphēmía (“evil speech”) compressed in French to blame and re-entered intact as blaspheme.' },
  { left: 'gentile', right: 'gentle', source: 'gentīlis', lang: 'la', langName: 'Latin', story: 'Latin gentīlis (“of a clan or noble birth”) split into gentle (via French) and gentile (direct Latin).' },
];

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface DoubletMatchmakerGameProps {
  onSelectWord: (wordId: string) => void;
  onOpenGames?: () => void;
}

export const DoubletMatchmakerGame: React.FC<DoubletMatchmakerGameProps> = ({
  onSelectWord,
  onOpenGames,
}) => {
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 10000));
  const [pickedLeft, setPickedLeft] = useState<string | null>(null);
  const [pickedRight, setPickedRight] = useState<string | null>(null);
  const [matchedLefts, setMatchedLefts] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [streak, setStreak] = useState(0);

  const pairs = useMemo(() => seededShuffle(DOUBLET_BANK, seed).slice(0, 4), [seed]);
  const rightOrder = useMemo(() => seededShuffle(pairs, seed + 73), [pairs, seed]);

  const evaluatePair = (l: string, r: string) => {
    const found = pairs.find((p) => p.left === l && p.right === r);
    if (found) {
      setMatchedLefts((prev) => [...prev, l]);
      setPickedLeft(null);
      setPickedRight(null);
      setWrongPair(null);
      setStreak((s) => s + 1);
    } else {
      setWrongPair([l, r]);
      setStreak(0);
    }
  };

  const handleSelectLeft = (w: string) => {
    if (matchedLefts.includes(w)) {
      onSelectWord(w);
      return;
    }
    if (wrongPair) {
      setWrongPair(null);
      setPickedLeft(w);
      setPickedRight(null);
      return;
    }
    if (pickedLeft === w) {
      setPickedLeft(null);
      return;
    }
    setPickedLeft(w);
    if (pickedRight) evaluatePair(w, pickedRight);
  };

  const handleSelectRight = (w: string) => {
    const matched = pairs.find((p) => p.right === w && matchedLefts.includes(p.left));
    if (matched) {
      onSelectWord(w);
      return;
    }
    if (wrongPair) {
      setWrongPair(null);
      setPickedRight(w);
      setPickedLeft(null);
      return;
    }
    if (pickedRight === w) {
      setPickedRight(null);
      return;
    }
    setPickedRight(w);
    if (pickedLeft) evaluatePair(pickedLeft, w);
  };

  const handleNext = () => {
    setSeed((s) => s + 1 + Math.floor(Math.random() * 19));
    setPickedLeft(null);
    setPickedRight(null);
    setMatchedLefts([]);
    setWrongPair(null);
  };

  const allMatched = matchedLefts.length === pairs.length;
  const lastMatchedPair = matchedLefts.length > 0 ? pairs.find((p) => p.left === matchedLefts[matchedLefts.length - 1]) : null;

  return (
    <div
      className={`card ${allMatched ? 'celebrate' : ''}`}
      style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <Link2 size={15} style={{ color: 'var(--accent)' }} />
          <span className="eyebrow" style={{ color: 'var(--accent)' }}>Doublet Matchmaker</span>
          {streak >= 1 && (
            <span
              className="chip"
              style={{
                background: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
                borderColor: 'transparent',
                padding: '0.1rem 0.5rem',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              <Flame size={12} /> {streak}
            </span>
          )}
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          {onOpenGames && (
            <button
              onClick={onOpenGames}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent)' }}
            >
              All games <ArrowRight size={14} />
            </button>
          )}
          <button className="bare-icon-btn" onClick={handleNext} aria-label="New doublets" title="New random pairs">
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      <div style={{ fontSize: '0.96rem', color: 'var(--ink-secondary)' }}>
        Pair each word on the left with its etymological twin on the right — same ancestor, different path.
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {pairs.map((p) => {
            const isMatched = matchedLefts.includes(p.left);
            const isWrong = wrongPair?.[0] === p.left;
            const isSelected = pickedLeft === p.left;
            return (
              <button
                key={p.left}
                type="button"
                onClick={() => handleSelectLeft(p.left)}
                className="word-specimen"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  padding: '0.78rem 0.6rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1.16rem',
                  fontWeight: 600,
                  background: isMatched
                    ? 'var(--accent-sage-soft)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSelected
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    isMatched
                      ? 'var(--accent-sage)'
                      : isWrong
                        ? 'var(--accent-amber)'
                        : isSelected
                          ? 'var(--accent)'
                          : 'var(--border-subtle)'
                  }`,
                  color: isMatched
                    ? 'var(--accent-sage)'
                    : isWrong
                      ? 'var(--accent-amber)'
                      : isSelected
                        ? 'var(--accent)'
                        : 'var(--ink-primary)',
                  transition: 'all 140ms ease',
                }}
              >
                {isMatched && <Check size={15} />}
                {p.left}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {rightOrder.map((p) => {
            const isMatched = matchedLefts.includes(p.left);
            const isWrong = wrongPair?.[1] === p.right;
            const isSelected = pickedRight === p.right;
            return (
              <button
                key={p.right}
                type="button"
                onClick={() => handleSelectRight(p.right)}
                className="word-specimen"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  padding: '0.78rem 0.6rem',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '1.16rem',
                  fontWeight: 600,
                  background: isMatched
                    ? 'var(--accent-sage-soft)'
                    : isWrong
                      ? 'var(--accent-amber-soft)'
                      : isSelected
                        ? 'var(--accent-soft)'
                        : 'var(--bg-subtle)',
                  border: `1.5px solid ${
                    isMatched
                      ? 'var(--accent-sage)'
                      : isWrong
                        ? 'var(--accent-amber)'
                        : isSelected
                          ? 'var(--accent)'
                          : 'var(--border-subtle)'
                  }`,
                  color: isMatched
                    ? 'var(--accent-sage)'
                    : isWrong
                      ? 'var(--accent-amber)'
                      : isSelected
                        ? 'var(--accent)'
                        : 'var(--ink-primary)',
                  transition: 'all 140ms ease',
                }}
              >
                {isMatched && <Check size={15} />}
                {p.right}
              </button>
            );
          })}
        </div>
      </div>

      {wrongPair && (
        <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--accent-amber)' }}>
          Those two come from different sources — tap another pair to try again.
        </div>
      )}

      {lastMatchedPair && (
        <div className="view-enter card-subtle" style={{ padding: '0.88rem 1.05rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="word-specimen" style={{ fontWeight: 700, fontSize: '1.04rem', color: 'var(--ink-primary)' }}>
              {lastMatchedPair.left} ↔ {lastMatchedPair.right}
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>from</span>
            <span
              className="word-specimen"
              style={{
                fontStyle: 'italic',
                fontWeight: 700,
                color: getOriginVisualStyle(lastMatchedPair.lang, lastMatchedPair.langName).color,
              }}
            >
              {lastMatchedPair.source}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{lastMatchedPair.langName}</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)', lineHeight: 1.52 }}>
            {lastMatchedPair.story}
          </p>
        </div>
      )}

      {allMatched && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
          <span style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            Tap any matched word above to open its dossier
          </span>
          <button className="btn btn-primary btn-sm" onClick={handleNext}>
            Next 4 Doublets →
          </button>
        </div>
      )}
    </div>
  );
};
