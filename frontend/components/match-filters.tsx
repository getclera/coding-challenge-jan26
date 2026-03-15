"use client";

import { useState, useEffect, useRef } from "react";

interface MatchFiltersProps {
  nameFilter: string;
  onNameFilterChange: (value: string) => void;
  selectedDecisions: string[];
  onDecisionsChange: (decisions: string[]) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
}

const DECISION_OPTIONS = [
  { value: "STRONG_RECOMMEND", label: "⭐⭐⭐⭐⭐ Strong" },
  { value: "RECOMMEND", label: "⭐⭐⭐⭐ Recommend" },
  { value: "CAUTIOUS_RECOMMEND", label: "⭐⭐⭐ Cautious" },
  { value: "MODERATE_MATCH", label: "⭐⭐⭐ Moderate" },
  { value: "TENTATIVE", label: "⭐⭐ Tentative" },
  { value: "SOFT_REJECT", label: "⭐ Soft Reject" },
  { value: "HOLD", label: "⏸️ Hold" },
  { value: "REJECT", label: "⛔ Reject" },
  { value: "UNKNOWN", label: "❓ Unknown" },
];

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest First" },
  { value: "date-asc", label: "Oldest First" },
  { value: "score-desc", label: "Highest Score" },
  { value: "score-asc", label: "Lowest Score" },
  { value: "completeness-desc", label: "Most Complete" },
  { value: "completeness-asc", label: "Least Complete" },
];

export function MatchFilters({
  nameFilter,
  onNameFilterChange,
  selectedDecisions,
  onDecisionsChange,
  sortBy,
  onSortChange,
}: MatchFiltersProps) {
  const [showDecisionFilter, setShowDecisionFilter] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const allDecisionValues = DECISION_OPTIONS.map((d) => d.value);
  const allSelected = selectedDecisions.length === allDecisionValues.length;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDecisionFilter(false);
      }
    };

    if (showDecisionFilter) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showDecisionFilter]);

  const toggleSelectAll = () => {
    if (allSelected) {
      onDecisionsChange([]);
    } else {
      onDecisionsChange(allDecisionValues);
    }
  };

  const toggleDecision = (value: string) => {
    if (selectedDecisions.includes(value)) {
      onDecisionsChange(selectedDecisions.filter((d) => d !== value));
    } else {
      onDecisionsChange([...selectedDecisions, value]);
    }
  };

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800">
      {/* Compact horizontal layout */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Name Filter */}
        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            placeholder="🔍 Search by name or ID..."
            value={nameFilter}
            onChange={(e) => onNameFilterChange(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
          />
        </div>

        {/* Decision Filter Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setShowDecisionFilter(!showDecisionFilter)}
            className="flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            <span>Decision Types</span>
            <span className="text-xs text-muted">({selectedDecisions.length}/{allDecisionValues.length})</span>
            <span className="text-xs">{showDecisionFilter ? "▲" : "▼"}</span>
          </button>

          {showDecisionFilter && (
            <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-zinc-300 bg-white p-3 shadow-lg dark:border-zinc-600 dark:bg-zinc-800">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium">Filter Decisions</span>
                <button
                  onClick={toggleSelectAll}
                  className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400"
                >
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              </div>
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {DECISION_OPTIONS.map((decision) => (
                  <label
                    key={decision.value}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDecisions.includes(decision.value)}
                      onChange={() => toggleDecision(decision.value)}
                      className="rounded"
                    />
                    <span>{decision.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sort By */}
        <div>
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-900"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
