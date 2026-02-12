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

export function MatchDetailsModal({ match, onClose }: MatchDetailsModalProps) {
  const [newFruit, setNewFruit] = useState<FruitDetails | null>(null);
  const [matchedFruit, setMatchedFruit] = useState<FruitDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFruitDetails() {
      try {
        setLoading(true);
        // Fetch both fruits' details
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

  // Helper to check if a preference matches an attribute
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

  // Calculate preference match counts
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-zinc-900 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 p-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold">Match Details</h2>
            <div className={`px-4 py-1.5 rounded-full font-bold ${
              match.mutualScore >= 90
                ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                : match.mutualScore >= 70
                ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300'
                : 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300'
            }`}>
              {match.mutualScore}% Match
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-2xl text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ×
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-muted">Loading fruit details...</div>
        ) : !newFruit || !matchedFruit ? (
          <div className="p-12 text-center text-red-500">Failed to load fruit details</div>
        ) : (
          <div className="p-6 space-y-6">
            {/* Fruit Headers */}
            <div className="grid grid-cols-2 gap-6">
              <div className="card text-center">
                <div className="text-5xl mb-2">{newFruitEmoji}</div>
                <h3 className="text-lg font-bold capitalize">{match.newFruitType}</h3>
                <code className="text-xs text-muted">{match.newFruitId.split(':')[1]?.substring(0, 8)}</code>
              </div>
              <div className="card text-center">
                <div className="text-5xl mb-2">{matchedFruitEmoji}</div>
                <h3 className="text-lg font-bold capitalize">{match.matchedFruitType}</h3>
                <code className="text-xs text-muted">{match.matchedFruitId.split(':')[1]?.substring(0, 8)}</code>
              </div>
            </div>

            {/* Attributes */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Attributes</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="card">
                  <h4 className="font-medium mb-3 text-sm text-muted capitalize">{match.newFruitType}</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted">Size:</span>
                      <span className="font-medium">{newFruit.attributes.size ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Weight:</span>
                      <span className="font-medium">{newFruit.attributes.weight ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Shine:</span>
                      <span className="font-medium">{newFruit.attributes.shineFactor ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Has Stem:</span>
                      <span className="font-medium">{newFruit.attributes.hasStem ? '✓' : '✗'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Has Leaf:</span>
                      <span className="font-medium">{newFruit.attributes.hasLeaf ? '✓' : '✗'}</span>
                    </div>
                  </div>
                </div>
                <div className="card">
                  <h4 className="font-medium mb-3 text-sm text-muted capitalize">{match.matchedFruitType}</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted">Size:</span>
                      <span className="font-medium">{matchedFruit.attributes.size ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Weight:</span>
                      <span className="font-medium">{matchedFruit.attributes.weight ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Shine:</span>
                      <span className="font-medium">{matchedFruit.attributes.shineFactor ?? 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Has Stem:</span>
                      <span className="font-medium">{matchedFruit.attributes.hasStem ? '✓' : '✗'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted">Has Leaf:</span>
                      <span className="font-medium">{matchedFruit.attributes.hasLeaf ? '✓' : '✗'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Score Calculation Explanation */}
            <div className="card bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <span>📊</span>
                How the {match.mutualScore}% Score is Calculated
              </h3>
              <div className="space-y-3 text-sm">
                <div>
                  <h4 className="font-medium mb-2">Step 1: Individual Compatibility Scores</h4>
                  <p className="text-muted mb-2">Each fruit rates how well the other matches their preferences:</p>
                  <div className="bg-white dark:bg-gray-900 rounded p-3 space-y-1">
                    <div className="font-mono text-xs">
                      {match.newFruitType} → {match.matchedFruitType}: <span className="font-bold">(matched preferences / total preferences) × 100</span>
                    </div>
                    <div className="font-mono text-xs">
                      {match.matchedFruitType} → {match.newFruitType}: <span className="font-bold">(matched preferences / total preferences) × 100</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Step 2: Mutual Score (Harmonic Mean)</h4>
                  <p className="text-muted mb-2">Combines both scores to ensure mutual compatibility:</p>
                  <div className="bg-white dark:bg-gray-900 rounded p-3">
                    <div className="font-mono text-xs">
                      Mutual Score = <span className="font-bold">2 × Score_A × Score_B / (Score_A + Score_B)</span>
                    </div>
                  </div>
                  <p className="text-muted mt-2 text-xs italic">
                    The harmonic mean ensures that both fruits must be compatible with each other.
                    If one score is very low, the mutual score will also be low.
                  </p>
                </div>
              </div>
            </div>

            {/* Compatibility Breakdown */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Compatibility Breakdown</h3>

              {/* New Fruit's Preferences vs Matched Fruit's Attributes */}
              <div className="card mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <span className="text-xl">{newFruitEmoji}</span>
                    What {match.newFruitType} wants vs what {match.matchedFruitType} has
                  </h4>
                  {newToMatched && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">{newToMatched.matched}/{newToMatched.total} matched</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        newToMatched.percentage >= 80
                          ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                          : newToMatched.percentage >= 60
                          ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300'
                          : 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300'
                      }`}>
                        {newToMatched.percentage}%
                      </span>
                    </div>
                  )}
                </div>
                <div className="space-y-2 text-sm">
                  {newFruit.preferences.size && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Size preference: {newFruit.preferences.size.min ?? '?'} - {newFruit.preferences.size.max ?? '?'}</span>
                      <span className={`font-medium ${checkMatch(matchedFruit.attributes.size, newFruit.preferences.size, 'range') ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.size ?? 'N/A'} {checkMatch(matchedFruit.attributes.size, newFruit.preferences.size, 'range') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.weight && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Weight preference: {newFruit.preferences.weight.min ?? '?'} - {newFruit.preferences.weight.max ?? '?'}</span>
                      <span className={`font-medium ${checkMatch(matchedFruit.attributes.weight, newFruit.preferences.weight, 'range') ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.weight ?? 'N/A'} {checkMatch(matchedFruit.attributes.weight, newFruit.preferences.weight, 'range') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.shineFactor && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Shine preference: {Array.isArray(newFruit.preferences.shineFactor) ? newFruit.preferences.shineFactor.join(', ') : newFruit.preferences.shineFactor}</span>
                      <span className={`font-medium ${checkMatch(matchedFruit.attributes.shineFactor, newFruit.preferences.shineFactor, 'array') ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.shineFactor ?? 'N/A'} {checkMatch(matchedFruit.attributes.shineFactor, newFruit.preferences.shineFactor, 'array') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.hasStem !== undefined && newFruit.preferences.hasStem !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Stem preference: {newFruit.preferences.hasStem ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${matchedFruit.attributes.hasStem === newFruit.preferences.hasStem ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.hasStem ? 'Yes' : 'No'} {matchedFruit.attributes.hasStem === newFruit.preferences.hasStem ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.hasLeaf !== undefined && newFruit.preferences.hasLeaf !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Leaf preference: {newFruit.preferences.hasLeaf ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${matchedFruit.attributes.hasLeaf === newFruit.preferences.hasLeaf ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.hasLeaf ? 'Yes' : 'No'} {matchedFruit.attributes.hasLeaf === newFruit.preferences.hasLeaf ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.hasWorm !== undefined && newFruit.preferences.hasWorm !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Worm preference: {newFruit.preferences.hasWorm ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${matchedFruit.attributes.hasWorm === newFruit.preferences.hasWorm ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.hasWorm ? 'Yes' : 'No'} {matchedFruit.attributes.hasWorm === newFruit.preferences.hasWorm ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {newFruit.preferences.hasChemicals !== undefined && newFruit.preferences.hasChemicals !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Chemicals preference: {newFruit.preferences.hasChemicals ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${matchedFruit.attributes.hasChemicals === newFruit.preferences.hasChemicals ? 'text-green-600' : 'text-red-600'}`}>
                        {matchedFruit.attributes.hasChemicals ? 'Yes' : 'No'} {matchedFruit.attributes.hasChemicals === newFruit.preferences.hasChemicals ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Matched Fruit's Preferences vs New Fruit's Attributes */}
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm flex items-center gap-2">
                    <span className="text-xl">{matchedFruitEmoji}</span>
                    What {match.matchedFruitType} wants vs what {match.newFruitType} has
                  </h4>
                  {matchedToNew && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">{matchedToNew.matched}/{matchedToNew.total} matched</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                        matchedToNew.percentage >= 80
                          ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                          : matchedToNew.percentage >= 60
                          ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300'
                          : 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300'
                      }`}>
                        {matchedToNew.percentage}%
                      </span>
                    </div>
                  )}
                </div>
                <div className="space-y-2 text-sm">
                  {matchedFruit.preferences.size && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Size preference: {matchedFruit.preferences.size.min ?? '?'} - {matchedFruit.preferences.size.max ?? '?'}</span>
                      <span className={`font-medium ${checkMatch(newFruit.attributes.size, matchedFruit.preferences.size, 'range') ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.size ?? 'N/A'} {checkMatch(newFruit.attributes.size, matchedFruit.preferences.size, 'range') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.weight && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Weight preference: {matchedFruit.preferences.weight.min ?? '?'} - {matchedFruit.preferences.weight.max ?? '?'}</span>
                      <span className={`font-medium ${checkMatch(newFruit.attributes.weight, matchedFruit.preferences.weight, 'range') ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.weight ?? 'N/A'} {checkMatch(newFruit.attributes.weight, matchedFruit.preferences.weight, 'range') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.shineFactor && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Shine preference: {Array.isArray(matchedFruit.preferences.shineFactor) ? matchedFruit.preferences.shineFactor.join(', ') : matchedFruit.preferences.shineFactor}</span>
                      <span className={`font-medium ${checkMatch(newFruit.attributes.shineFactor, matchedFruit.preferences.shineFactor, 'array') ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.shineFactor ?? 'N/A'} {checkMatch(newFruit.attributes.shineFactor, matchedFruit.preferences.shineFactor, 'array') ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.hasStem !== undefined && matchedFruit.preferences.hasStem !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Stem preference: {matchedFruit.preferences.hasStem ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${newFruit.attributes.hasStem === matchedFruit.preferences.hasStem ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.hasStem ? 'Yes' : 'No'} {newFruit.attributes.hasStem === matchedFruit.preferences.hasStem ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.hasLeaf !== undefined && matchedFruit.preferences.hasLeaf !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Leaf preference: {matchedFruit.preferences.hasLeaf ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${newFruit.attributes.hasLeaf === matchedFruit.preferences.hasLeaf ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.hasLeaf ? 'Yes' : 'No'} {newFruit.attributes.hasLeaf === matchedFruit.preferences.hasLeaf ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.hasWorm !== undefined && matchedFruit.preferences.hasWorm !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Worm preference: {matchedFruit.preferences.hasWorm ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${newFruit.attributes.hasWorm === matchedFruit.preferences.hasWorm ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.hasWorm ? 'Yes' : 'No'} {newFruit.attributes.hasWorm === matchedFruit.preferences.hasWorm ? '✓' : '✗'}
                      </span>
                    </div>
                  )}
                  {matchedFruit.preferences.hasChemicals !== undefined && matchedFruit.preferences.hasChemicals !== null && (
                    <div className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-800">
                      <span className="text-muted">Chemicals preference: {matchedFruit.preferences.hasChemicals ? 'Yes' : 'No'}</span>
                      <span className={`font-medium ${newFruit.attributes.hasChemicals === matchedFruit.preferences.hasChemicals ? 'text-green-600' : 'text-red-600'}`}>
                        {newFruit.attributes.hasChemicals ? 'Yes' : 'No'} {newFruit.attributes.hasChemicals === matchedFruit.preferences.hasChemicals ? '✓' : '✗'}
                      </span>
                    </div>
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
