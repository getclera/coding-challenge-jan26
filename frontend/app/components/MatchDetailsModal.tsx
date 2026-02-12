"use client";

import { useEffect, useState } from "react";

interface MatchDetailsModalProps {
  match: {
    id: string;
    newFruitId: string;
    newFruitType: string;
    matchedFruitId: string;
    matchedFruitType: string;
    mutualScore: number;
    newToMatchedScore?: number;
    matchedToNewScore?: number;
  };
  onClose: () => void;
}

interface FruitDetails {
  id: string;
  type: string;
  attributes: {
    size?: number;
    weight?: number;
    shineFactor?: string;
    hasStem?: boolean;
    hasLeaf?: boolean;
    hasWorm?: boolean;
    hasChemicals?: boolean;
  };
  preferences: {
    size?: { min?: number; max?: number };
    weight?: { min?: number; max?: number };
    shineFactor?: string[];
    hasStem?: boolean;
    hasLeaf?: boolean;
    hasWorm?: boolean;
    hasChemicals?: boolean;
  };
}

function ScoreBadge({ score }: { score: number }) {
  const cls = score >= 90
    ? "score-badge score-excellent"
    : score >= 70
    ? "score-badge score-good"
    : score >= 50
    ? "score-badge score-fair"
    : "score-badge score-poor";
  return <span className={cls}>{score}%</span>;
}

export function MatchDetailsModal({ match, onClose }: MatchDetailsModalProps) {
  const [newFruit, setNewFruit] = useState<FruitDetails | null>(null);
  const [matchedFruit, setMatchedFruit] = useState<FruitDetails | null>(null);
  const [loading, setLoading] = useState(true);

  // Lock body scroll when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  useEffect(() => {
    async function fetchFruitDetails() {
      try {
        setLoading(true);
        const [newFruitRes, matchedFruitRes] = await Promise.all([
          fetch(`http://127.0.0.1:54321/functions/v1/get-fruit?id=${match.newFruitId}`),
          fetch(`http://127.0.0.1:54321/functions/v1/get-fruit?id=${match.matchedFruitId}`),
        ]);

        if (newFruitRes.ok && matchedFruitRes.ok) {
          setNewFruit(await newFruitRes.json());
          setMatchedFruit(await matchedFruitRes.json());
        }
      } catch (error) {
        console.error("Error fetching fruit details:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchFruitDetails();
  }, [match.newFruitId, match.matchedFruitId]);

  const newFruitEmoji = match.newFruitType === 'apple' ? '🍎' : '🍊';
  const matchedFruitEmoji = match.matchedFruitType === 'apple' ? '🍎' : '🍊';

  const checkMatch = (attrValue: any, prefValue: any, type: string): boolean => {
    if (prefValue === null || prefValue === undefined) return true;

    if (type === 'range' && typeof attrValue === 'number') {
      const min = prefValue.min ?? -Infinity;
      const max = prefValue.max ?? Infinity;
      return attrValue >= min && attrValue <= max;
    }

    if (type === 'array' && Array.isArray(prefValue)) {
      return prefValue.includes(attrValue);
    }

    return attrValue === prefValue;
  };

  const calculatePreferenceMatches = (preferences: any, attributes: any) => {
    let total = 0;
    let matched = 0;

    if (preferences.size) {
      total++;
      if (checkMatch(attributes.size, preferences.size, 'range')) matched++;
    }
    if (preferences.weight) {
      total++;
      if (checkMatch(attributes.weight, preferences.weight, 'range')) matched++;
    }
    if (preferences.shineFactor) {
      total++;
      if (checkMatch(attributes.shineFactor, preferences.shineFactor, 'array')) matched++;
    }
    if (preferences.hasStem !== undefined && preferences.hasStem !== null) {
      total++;
      if (attributes.hasStem === preferences.hasStem) matched++;
    }
    if (preferences.hasLeaf !== undefined && preferences.hasLeaf !== null) {
      total++;
      if (attributes.hasLeaf === preferences.hasLeaf) matched++;
    }
    if (preferences.hasWorm !== undefined && preferences.hasWorm !== null) {
      total++;
      if (attributes.hasWorm === preferences.hasWorm) matched++;
    }
    if (preferences.hasChemicals !== undefined && preferences.hasChemicals !== null) {
      total++;
      if (attributes.hasChemicals === preferences.hasChemicals) matched++;
    }

    return { total, matched, percentage: total > 0 ? Math.round((matched / total) * 100) : 100 };
  };

  const newToMatched = newFruit && matchedFruit ? calculatePreferenceMatches(newFruit.preferences, matchedFruit.attributes) : null;
  const matchedToNew = newFruit && matchedFruit ? calculatePreferenceMatches(matchedFruit.preferences, newFruit.attributes) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      style={{ background: "rgba(0, 0, 0, 0.65)" }}
      onClick={onClose}
    >
      <div
        className="rounded-[var(--radius-lg)] max-w-4xl w-full max-h-[90vh] overflow-y-auto border-2 border-[var(--color-border)] animate-pop-in"
        style={{
          background: "var(--color-background)",
          boxShadow: "var(--shadow-xl)"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 border-b-2 border-[var(--color-border)] p-6 flex items-center justify-between"
          style={{ background: "var(--color-card)" }}
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-8 rounded-full bg-[var(--color-pear)]" />
              <h2 className="text-2xl font-extrabold tracking-tight">Match Details</h2>
            </div>
            <ScoreBadge score={match.mutualScore} />
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full text-2xl transition-all duration-200 hover:bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-foreground)]"
          >
            ×
          </button>
        </div>

        {loading ? (
          <div className="p-16 text-center">
            <div className="text-5xl mb-4 animate-pulse-subtle">🍐</div>
            <p className="text-[var(--color-muted)] font-medium">Loading fruit details...</p>
          </div>
        ) : !newFruit || !matchedFruit ? (
          <div className="p-16 text-center text-red-600 font-bold">Failed to load fruit details</div>
        ) : (
          <div className="p-6 space-y-8">
            {/* Fruit Headers */}
            <div className="grid grid-cols-2 gap-6">
              <div className="card border-l-[var(--color-apple)] text-center">
                <div className="text-6xl mb-3">{newFruitEmoji}</div>
                <h3 className="text-xl font-extrabold capitalize tracking-tight">{match.newFruitType}</h3>
                <code className="text-xs text-[var(--color-muted)] font-mono tracking-wider">
                  {match.newFruitId.split(':')[1]?.substring(0, 8)}
                </code>
              </div>
              <div className="card border-l-[var(--color-orange)] text-center">
                <div className="text-6xl mb-3">{matchedFruitEmoji}</div>
                <h3 className="text-xl font-extrabold capitalize tracking-tight">{match.matchedFruitType}</h3>
                <code className="text-xs text-[var(--color-muted)] font-mono tracking-wider">
                  {match.matchedFruitId.split(':')[1]?.substring(0, 8)}
                </code>
              </div>
            </div>

            {/* Attributes */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-1.5 h-5 rounded-full bg-[var(--color-primary)]" />
                <h3 className="text-lg font-bold tracking-tight">Attributes</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="card border-l-[var(--color-apple)]">
                  <h4 className="font-extrabold text-xs uppercase tracking-widest text-[var(--color-muted)] mb-4 capitalize">
                    {match.newFruitType}
                  </h4>
                  <div className="space-y-2.5 text-sm">
                    {[
                      { label: "Size", value: newFruit.attributes.size },
                      { label: "Weight", value: newFruit.attributes.weight },
                      { label: "Shine", value: newFruit.attributes.shineFactor },
                      { label: "Stem", value: newFruit.attributes.hasStem ? '✓' : '✗' },
                      { label: "Leaf", value: newFruit.attributes.hasLeaf ? '✓' : '✗' },
                    ].map((attr) => (
                      <div key={attr.label} className="flex justify-between items-center p-2 rounded-[var(--radius-sm)]" style={{ background: "var(--color-background)" }}>
                        <span className="text-[var(--color-muted)] font-bold text-xs uppercase tracking-wider">{attr.label}:</span>
                        <span className="font-bold">{attr.value ?? 'N/A'}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card border-l-[var(--color-orange)]">
                  <h4 className="font-extrabold text-xs uppercase tracking-widest text-[var(--color-muted)] mb-4 capitalize">
                    {match.matchedFruitType}
                  </h4>
                  <div className="space-y-2.5 text-sm">
                    {[
                      { label: "Size", value: matchedFruit.attributes.size },
                      { label: "Weight", value: matchedFruit.attributes.weight },
                      { label: "Shine", value: matchedFruit.attributes.shineFactor },
                      { label: "Stem", value: matchedFruit.attributes.hasStem ? '✓' : '✗' },
                      { label: "Leaf", value: matchedFruit.attributes.hasLeaf ? '✓' : '✗' },
                    ].map((attr) => (
                      <div key={attr.label} className="flex justify-between items-center p-2 rounded-[var(--radius-sm)]" style={{ background: "var(--color-background)" }}>
                        <span className="text-[var(--color-muted)] font-bold text-xs uppercase tracking-wider">{attr.label}:</span>
                        <span className="font-bold">{attr.value ?? 'N/A'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Score Explanation */}
            <div className="card border-l-[var(--color-primary)]" style={{ background: "rgba(184, 134, 11, 0.05)" }}>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">📊</span>
                <h3 className="text-base font-bold tracking-tight">
                  How the {match.mutualScore}% Score is Calculated
                </h3>
              </div>
              <div className="space-y-4 text-sm">
                <div className="p-3 rounded-[var(--radius-md)]" style={{ background: "var(--color-card)" }}>
                  <h4 className="font-bold text-xs uppercase tracking-widest text-[var(--color-muted)] mb-2">Step 1: Individual Scores</h4>
                  <p className="text-[var(--color-muted)] mb-3 leading-relaxed">Each fruit rates how well the other matches their preferences:</p>
                  <div className="font-mono text-xs space-y-1 text-[var(--color-muted)]">
                    <div>{match.newFruitType} → {match.matchedFruitType}: <strong className="text-[var(--color-foreground)]">(matched / total) × 100</strong></div>
                    <div>{match.matchedFruitType} → {match.newFruitType}: <strong className="text-[var(--color-foreground)]">(matched / total) × 100</strong></div>
                  </div>
                </div>
                <div className="p-3 rounded-[var(--radius-md)]" style={{ background: "var(--color-card)" }}>
                  <h4 className="font-bold text-xs uppercase tracking-widest text-[var(--color-muted)] mb-2">Step 2: Harmonic Mean</h4>
                  <p className="text-[var(--color-muted)] mb-3 leading-relaxed">Combines both scores to ensure mutual compatibility:</p>
                  <div className="font-mono text-xs text-[var(--color-foreground)]">
                    Mutual = <strong>2 × Score_A × Score_B / (Score_A + Score_B)</strong>
                  </div>
                  <p className="text-[var(--color-muted)] mt-3 text-xs italic leading-relaxed">
                    The harmonic mean ensures both fruits must be compatible. If one score is low, the mutual score stays low.
                  </p>
                </div>
              </div>
            </div>

            {/* Compatibility Breakdown */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-1.5 h-5 rounded-full bg-[var(--color-pear)]" />
                <h3 className="text-lg font-bold tracking-tight">Compatibility Breakdown</h3>
              </div>

              {/* New Fruit Preferences vs Matched Attributes */}
              <div className="card mb-4 border-l-[var(--color-apple)]">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-sm flex items-center gap-2">
                    <span className="text-2xl">{newFruitEmoji}</span>
                    <span>What <span className="capitalize">{match.newFruitType}</span> wants vs what <span className="capitalize">{match.matchedFruitType}</span> has</span>
                  </h4>
                  {newToMatched && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[var(--color-muted)]">{newToMatched.matched}/{newToMatched.total}</span>
                      <ScoreBadge score={newToMatched.percentage} />
                    </div>
                  )}
                </div>
                <div className="space-y-2 text-sm">
                  {newFruit.preferences.size && (
                    <PreferenceRow
                      label={`Size: ${newFruit.preferences.size.min ?? '?'} - ${newFruit.preferences.size.max ?? '?'}`}
                      value={matchedFruit.attributes.size ?? 'N/A'}
                      isMatch={checkMatch(matchedFruit.attributes.size, newFruit.preferences.size, 'range')}
                    />
                  )}
                  {newFruit.preferences.weight && (
                    <PreferenceRow
                      label={`Weight: ${newFruit.preferences.weight.min ?? '?'} - ${newFruit.preferences.weight.max ?? '?'}`}
                      value={matchedFruit.attributes.weight ?? 'N/A'}
                      isMatch={checkMatch(matchedFruit.attributes.weight, newFruit.preferences.weight, 'range')}
                    />
                  )}
                  {newFruit.preferences.shineFactor && (
                    <PreferenceRow
                      label={`Shine: ${Array.isArray(newFruit.preferences.shineFactor) ? newFruit.preferences.shineFactor.join(', ') : newFruit.preferences.shineFactor}`}
                      value={matchedFruit.attributes.shineFactor ?? 'N/A'}
                      isMatch={checkMatch(matchedFruit.attributes.shineFactor, newFruit.preferences.shineFactor, 'array')}
                    />
                  )}
                  {newFruit.preferences.hasStem !== undefined && newFruit.preferences.hasStem !== null && (
                    <PreferenceRow
                      label={`Stem: ${newFruit.preferences.hasStem ? 'Yes' : 'No'}`}
                      value={matchedFruit.attributes.hasStem !== undefined ? (matchedFruit.attributes.hasStem ? 'Yes' : 'No') : 'N/A'}
                      isMatch={matchedFruit.attributes.hasStem === newFruit.preferences.hasStem}
                    />
                  )}
                  {newFruit.preferences.hasLeaf !== undefined && newFruit.preferences.hasLeaf !== null && (
                    <PreferenceRow
                      label={`Leaf: ${newFruit.preferences.hasLeaf ? 'Yes' : 'No'}`}
                      value={matchedFruit.attributes.hasLeaf !== undefined ? (matchedFruit.attributes.hasLeaf ? 'Yes' : 'No') : 'N/A'}
                      isMatch={matchedFruit.attributes.hasLeaf === newFruit.preferences.hasLeaf}
                    />
                  )}
                  {newFruit.preferences.hasWorm !== undefined && newFruit.preferences.hasWorm !== null && (
                    <PreferenceRow
                      label={`Worm: ${newFruit.preferences.hasWorm ? 'Yes' : 'No'}`}
                      value={matchedFruit.attributes.hasWorm !== undefined ? (matchedFruit.attributes.hasWorm ? 'Yes' : 'No') : 'N/A'}
                      isMatch={matchedFruit.attributes.hasWorm === newFruit.preferences.hasWorm}
                    />
                  )}
                  {newFruit.preferences.hasChemicals !== undefined && newFruit.preferences.hasChemicals !== null && (
                    <PreferenceRow
                      label={`Chemicals: ${newFruit.preferences.hasChemicals ? 'Yes' : 'No'}`}
                      value={matchedFruit.attributes.hasChemicals !== undefined ? (matchedFruit.attributes.hasChemicals ? 'Yes' : 'No') : 'N/A'}
                      isMatch={matchedFruit.attributes.hasChemicals === newFruit.preferences.hasChemicals}
                    />
                  )}
                </div>
              </div>

              {/* Matched Fruit Preferences vs New Attributes */}
              <div className="card border-l-[var(--color-orange)]">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-sm flex items-center gap-2">
                    <span className="text-2xl">{matchedFruitEmoji}</span>
                    <span>What <span className="capitalize">{match.matchedFruitType}</span> wants vs what <span className="capitalize">{match.newFruitType}</span> has</span>
                  </h4>
                  {matchedToNew && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[var(--color-muted)]">{matchedToNew.matched}/{matchedToNew.total}</span>
                      <ScoreBadge score={matchedToNew.percentage} />
                    </div>
                  )}
                </div>
                <div className="space-y-2 text-sm">
                  {matchedFruit.preferences.size && (
                    <PreferenceRow
                      label={`Size: ${matchedFruit.preferences.size.min ?? '?'} - ${matchedFruit.preferences.size.max ?? '?'}`}
                      value={newFruit.attributes.size ?? 'N/A'}
                      isMatch={checkMatch(newFruit.attributes.size, matchedFruit.preferences.size, 'range')}
                    />
                  )}
                  {matchedFruit.preferences.weight && (
                    <PreferenceRow
                      label={`Weight: ${matchedFruit.preferences.weight.min ?? '?'} - ${matchedFruit.preferences.weight.max ?? '?'}`}
                      value={newFruit.attributes.weight ?? 'N/A'}
                      isMatch={checkMatch(newFruit.attributes.weight, matchedFruit.preferences.weight, 'range')}
                    />
                  )}
                  {matchedFruit.preferences.shineFactor && (
                    <PreferenceRow
                      label={`Shine: ${Array.isArray(matchedFruit.preferences.shineFactor) ? matchedFruit.preferences.shineFactor.join(', ') : matchedFruit.preferences.shineFactor}`}
                      value={newFruit.attributes.shineFactor ?? 'N/A'}
                      isMatch={checkMatch(newFruit.attributes.shineFactor, matchedFruit.preferences.shineFactor, 'array')}
                    />
                  )}
                  {matchedFruit.preferences.hasStem !== undefined && matchedFruit.preferences.hasStem !== null && (
                    <PreferenceRow
                      label={`Stem: ${matchedFruit.preferences.hasStem ? 'Yes' : 'No'}`}
                      value={newFruit.attributes.hasStem !== undefined ? (newFruit.attributes.hasStem ? 'Yes' : 'No') : 'N/A'}
                      isMatch={newFruit.attributes.hasStem === matchedFruit.preferences.hasStem}
                    />
                  )}
                  {matchedFruit.preferences.hasLeaf !== undefined && matchedFruit.preferences.hasLeaf !== null && (
                    <PreferenceRow
                      label={`Leaf: ${matchedFruit.preferences.hasLeaf ? 'Yes' : 'No'}`}
                      value={newFruit.attributes.hasLeaf !== undefined ? (newFruit.attributes.hasLeaf ? 'Yes' : 'No') : 'N/A'}
                      isMatch={newFruit.attributes.hasLeaf === matchedFruit.preferences.hasLeaf}
                    />
                  )}
                  {matchedFruit.preferences.hasWorm !== undefined && matchedFruit.preferences.hasWorm !== null && (
                    <PreferenceRow
                      label={`Worm: ${matchedFruit.preferences.hasWorm ? 'Yes' : 'No'}`}
                      value={newFruit.attributes.hasWorm !== undefined ? (newFruit.attributes.hasWorm ? 'Yes' : 'No') : 'N/A'}
                      isMatch={newFruit.attributes.hasWorm === matchedFruit.preferences.hasWorm}
                    />
                  )}
                  {matchedFruit.preferences.hasChemicals !== undefined && matchedFruit.preferences.hasChemicals !== null && (
                    <PreferenceRow
                      label={`Chemicals: ${matchedFruit.preferences.hasChemicals ? 'Yes' : 'No'}`}
                      value={newFruit.attributes.hasChemicals !== undefined ? (newFruit.attributes.hasChemicals ? 'Yes' : 'No') : 'N/A'}
                      isMatch={newFruit.attributes.hasChemicals === matchedFruit.preferences.hasChemicals}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PreferenceRow({ label, value, isMatch }: { label: string; value: any; isMatch: boolean }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-[var(--radius-sm)]" style={{ background: "var(--color-background)" }}>
      <span className="text-[var(--color-muted)] font-medium">{label}</span>
      <span className={`font-bold flex items-center gap-1.5 ${isMatch ? 'text-green-600' : 'text-red-600'}`}>
        {value} <span className="text-lg">{isMatch ? '✓' : '✗'}</span>
      </span>
    </div>
  );
}
