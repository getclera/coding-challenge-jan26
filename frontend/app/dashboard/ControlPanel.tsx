"use client";

import { useState, useEffect } from "react";
import { useMatchmakingStore } from "../../lib/store";
import { type AdminConfig, DEFAULT_ADMIN_CONFIG, LLM_MODELS } from "@shared/config";
import { fetchGroqModels, type ModelOption } from "./actions";

// =============================================================================
// CONFIG DEFINITIONS
// =============================================================================

interface ConfigField {
  key: keyof AdminConfig;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const CONFIG_FIELDS: ConfigField[] = [
  {
    key: "limit",
    label: "Max Matches",
    description: "Maximum number of matches returned per conversation",
    min: 1,
    max: 20,
    step: 1,
    unit: "",
  },
  {
    key: "minScore",
    label: "Min Mutual Score",
    description: "Minimum mutual compatibility score to qualify as a match",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
  },
  {
    key: "minConfidence",
    label: "Min Confidence",
    description: "Minimum confidence level (based on data completeness) to include a match",
    min: 0,
    max: 100,
    step: 5,
    unit: "%",
  },
  {
    key: "llmTemperature",
    label: "LLM Temperature",
    description: "Controls LLM creativity — 0 is precise and deterministic, 1 is creative and varied",
    min: 0,
    max: 1,
    step: 0.1,
    unit: "",
  },
];

// =============================================================================
// SLIDER COMPONENT
// =============================================================================

function ConfigSlider({ field }: { field: ConfigField }) {
  const value = useMatchmakingStore((s) => s.matchConfig[field.key]);
  const setMatchConfig = useMatchmakingStore((s) => s.setMatchConfig);
  const defaultValue = DEFAULT_ADMIN_CONFIG[field.key];
  const isModified = value !== defaultValue;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">
          {field.label}
          {isModified && (
            <span className="ml-2 text-xs text-blue-500 dark:text-blue-400">
              (modified)
            </span>
          )}
        </label>
        <div className="flex items-center gap-2">
          <span className="text-sm font-mono font-semibold tabular-nums w-12 text-right">
            {field.key === "llmTemperature"
              ? (value as number).toFixed(1)
              : value}
            {field.unit}
          </span>
          {isModified && (
            <button
              onClick={() => setMatchConfig({ [field.key]: defaultValue })}
              className="text-xs text-muted hover:text-foreground transition-colors"
              title={`Reset to default (${defaultValue}${field.unit})`}
            >
              ↺
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted w-6 text-right">
          {field.min}{field.unit}
        </span>
        <input
          type="range"
          min={field.min}
          max={field.max}
          step={field.step}
          value={value}
          onChange={(e) =>
            setMatchConfig({ [field.key]: parseFloat(e.target.value) })
          }
          className="flex-1 h-2 rounded-full appearance-none bg-zinc-200 dark:bg-zinc-700 accent-blue-500 cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-4
            [&::-webkit-slider-thumb]:h-4
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-blue-500
            [&::-webkit-slider-thumb]:shadow-md
            [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:hover:bg-blue-600
            [&::-moz-range-thumb]:w-4
            [&::-moz-range-thumb]:h-4
            [&::-moz-range-thumb]:rounded-full
            [&::-moz-range-thumb]:bg-blue-500
            [&::-moz-range-thumb]:border-0
            [&::-moz-range-thumb]:shadow-md
            [&::-moz-range-thumb]:cursor-pointer"
        />
        <span className="text-xs text-muted w-8">
          {field.max}{field.unit}
        </span>
      </div>
      <p className="text-xs text-muted">{field.description}</p>
    </div>
  );
}

// =============================================================================
// MODEL SELECT COMPONENT
// =============================================================================

function ModelSelect({
  models,
  isLoadingModels,
}: {
  models: ModelOption[];
  isLoadingModels: boolean;
}) {
  const llmModel = useMatchmakingStore((s) => s.matchConfig.llmModel);
  const setMatchConfig = useMatchmakingStore((s) => s.setMatchConfig);
  const isModified = llmModel !== DEFAULT_ADMIN_CONFIG.llmModel;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">
          LLM Model
          {isModified && (
            <span className="ml-2 text-xs text-blue-500 dark:text-blue-400">
              (modified)
            </span>
          )}
          {isLoadingModels && (
            <span className="ml-2 text-xs text-muted animate-pulse">
              loading...
            </span>
          )}
        </label>
        {isModified && (
          <button
            onClick={() => setMatchConfig({ llmModel: DEFAULT_ADMIN_CONFIG.llmModel })}
            className="text-xs text-muted hover:text-foreground transition-colors"
            title={`Reset to default (${DEFAULT_ADMIN_CONFIG.llmModel})`}
          >
            ↺
          </button>
        )}
      </div>
      <select
        value={llmModel}
        onChange={(e) => setMatchConfig({ llmModel: e.target.value })}
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm transition-colors
          hover:border-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500
          dark:border-zinc-600 dark:bg-zinc-800 dark:hover:border-zinc-500 dark:focus:border-blue-400 dark:focus:ring-blue-400
          cursor-pointer"
      >
        {models.map((model) => (
          <option key={model.id} value={model.id}>
            {model.label} ({model.provider})
          </option>
        ))}
      </select>
      <p className="text-xs text-muted">
        Fetched from Groq API — {models.length} models available
      </p>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ControlPanel() {
  const matchConfig = useMatchmakingStore((s) => s.matchConfig);
  const resetMatchConfig = useMatchmakingStore((s) => s.resetMatchConfig);

  // Fetch models from Groq API on mount, fall back to hardcoded list
  const fallbackModels: ModelOption[] = LLM_MODELS.map((m) => ({
    id: m.id,
    label: m.label,
    provider: m.provider,
  }));
  const [models, setModels] = useState<ModelOption[]>(fallbackModels);
  const [isLoadingModels, setIsLoadingModels] = useState(true);

  useEffect(() => {
    fetchGroqModels()
      .then(setModels)
      .finally(() => setIsLoadingModels(false));
  }, []);

  const hasChanges = Object.keys(DEFAULT_ADMIN_CONFIG).some(
    (key) =>
      matchConfig[key as keyof AdminConfig] !==
      DEFAULT_ADMIN_CONFIG[key as keyof AdminConfig]
  );

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-medium">Matching Parameters</h3>
          <p className="text-xs text-muted mt-1">
            Adjust these settings to control how the matchmaking algorithm behaves for new conversations.
          </p>
        </div>
        {hasChanges && (
          <button
            onClick={resetMatchConfig}
            className="text-sm px-3 py-1.5 rounded-lg border border-zinc-300 hover:bg-zinc-50 dark:border-zinc-600 dark:hover:bg-zinc-800 transition-colors"
          >
            Reset All
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {CONFIG_FIELDS.map((field) => (
          <ConfigSlider key={field.key} field={field} />
        ))}
        <ModelSelect models={models} isLoadingModels={isLoadingModels} />
      </div>

      {/* Active config summary */}
      <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-700">
        <p className="text-xs text-muted">
          <span className="font-medium">Active config:</span>{" "}
          Return up to <strong>{matchConfig.limit}</strong> matches
          with ≥<strong>{matchConfig.minScore}%</strong> mutual score
          {matchConfig.minConfidence > 0 && (
            <> and ≥<strong>{matchConfig.minConfidence}%</strong> confidence</>
          )}
          . LLM: <strong>{models.find(m => m.id === matchConfig.llmModel)?.label ?? matchConfig.llmModel}</strong> at temperature <strong>{matchConfig.llmTemperature.toFixed(1)}</strong>.
        </p>
      </div>
    </div>
  );
}
