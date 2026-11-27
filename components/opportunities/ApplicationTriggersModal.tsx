"use client";

import { useState, useEffect, useMemo } from "react";
import {
  X,
  Zap,
  Plus,
  Trash2,
  Play,
  Sparkles,
  Loader2,
  ArrowRight,
  Power,
} from "lucide-react";
import { Application } from "@/types/company";
import { ApplicantScore } from "@/lib/ai";
import { getLatestApplicationFeedback, getProgressLabel } from "./shared";
import { KANBAN_COLUMNS } from "./ApplicationKanbanBoard";

export type TriggerConditionType =
  | "ai_score_gt"
  | "ai_score_lt"
  | "has_resume"
  | "missing_resume"
  | "keyword_match";

export interface AutomationTrigger {
  id: string;
  name: string;
  enabled: boolean;
  sourceStage: string; // "any" or a column key
  conditionType: TriggerConditionType;
  threshold?: number;
  keywords?: string;
  targetStage: string;
}

const CONDITION_LABELS: Record<TriggerConditionType, string> = {
  ai_score_gt: "AI score exceeds (>)",
  ai_score_lt: "AI score is below (<)",
  has_resume: "Has resume or proposal attached",
  missing_resume: "Missing resume and proposal",
  keyword_match: "Cover letter / location contains keywords",
};

const TARGET_STAGE_OPTIONS = KANBAN_COLUMNS.filter((c) => c.key !== "pending");
const SOURCE_STAGE_OPTIONS = [
  { key: "any", label: "Any active stage (not Hired/Rejected)" },
  ...KANBAN_COLUMNS.map((c) => ({ key: c.key, label: c.label })),
];

export function evaluateTriggerForCandidate(
  app: Application,
  rule: AutomationTrigger,
  scoresMap: Map<string, ApplicantScore>
): boolean {
  if (!rule.enabled) return false;

  const latest = getLatestApplicationFeedback(app.feedback);
  const currentStage = latest?.status || "pending";

  // Never trigger if already in target stage
  if (currentStage === rule.targetStage) return false;

  // Check source stage constraint
  if (rule.sourceStage === "any") {
    if (
      [
        "hired",
        "started_job",
        "started_internship",
        "rejected",
        "not_proceeding",
        "quit",
      ].includes(currentStage)
    ) {
      return false;
    }
  } else {
    const col = KANBAN_COLUMNS.find((c) => c.key === rule.sourceStage);
    const allowed = col ? col.matchStatuses : [rule.sourceStage];
    if (!allowed.includes(currentStage)) return false;
  }

  switch (rule.conditionType) {
    case "ai_score_gt": {
      const score = scoresMap.get(app.id);
      if (!score) return false;
      return score.score > (rule.threshold ?? 70);
    }
    case "ai_score_lt": {
      const score = scoresMap.get(app.id);
      if (!score) return false;
      return score.score < (rule.threshold ?? 40);
    }
    case "has_resume":
      return Boolean(app.resume_url || app.proposal_url);
    case "missing_resume":
      return !app.resume_url && !app.proposal_url;
    case "keyword_match": {
      const raw = (rule.keywords || "").trim();
      if (!raw) return false;
      const terms = raw
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      if (terms.length === 0) return false;
      const haystack = `${app.cover_letter || ""} ${app.location || ""} ${
        app.company_name || ""
      }`.toLowerCase();
      return terms.some((term) => haystack.includes(term));
    }
    default:
      return false;
  }
}

export function findTriggeredMoves(
  applications: Application[],
  rules: AutomationTrigger[],
  scores: ApplicantScore[]
): Array<{ app: Application; rule: AutomationTrigger }> {
  const scoresMap = new Map(scores.map((s) => [s.id, s]));
  const enabledRules = rules.filter((r) => r.enabled);
  if (enabledRules.length === 0) return [];

  const moves: Array<{ app: Application; rule: AutomationTrigger }> = [];
  for (const app of applications) {
    const matchedRule = enabledRules.find((rule) =>
      evaluateTriggerForCandidate(app, rule, scoresMap)
    );
    if (matchedRule) {
      moves.push({ app, rule: matchedRule });
    }
  }
  return moves;
}

export function describeTriggerRule(rule: AutomationTrigger): string {
  const targetLabel =
    KANBAN_COLUMNS.find((c) => c.key === rule.targetStage)?.label ||
    getProgressLabel(rule.targetStage);

  let conditionText = CONDITION_LABELS[rule.conditionType];
  if (rule.conditionType === "ai_score_gt") {
    conditionText = `AI score > ${rule.threshold ?? 70}%`;
  } else if (rule.conditionType === "ai_score_lt") {
    conditionText = `AI score < ${rule.threshold ?? 40}%`;
  } else if (rule.conditionType === "keyword_match") {
    conditionText = `Keywords match "${rule.keywords || ""}"`;
  }

  return `${conditionText} → ${targetLabel}`;
}

interface ApplicationTriggersModalProps {
  rules: AutomationTrigger[];
  applications: Application[];
  applicantScores: ApplicantScore[];
  isRunningTriggers: boolean;
  isAIScoreLoading: boolean;
  onSaveRules: (nextRules: AutomationTrigger[]) => void;
  onRunTriggers: (rulesOverride?: AutomationTrigger[]) => Promise<void>;
  onRunAICompareAndTriggers: (rulesOverride?: AutomationTrigger[]) => Promise<void>;
  onClose: () => void;
}

export default function ApplicationTriggersModal({
  rules,
  applications,
  applicantScores,
  isRunningTriggers,
  isAIScoreLoading,
  onSaveRules,
  onRunTriggers,
  onRunAICompareAndTriggers,
  onClose,
}: ApplicationTriggersModalProps) {
  const [sourceStage, setSourceStage] = useState("any");
  const [conditionType, setConditionType] =
    useState<TriggerConditionType>("ai_score_gt");
  const [threshold, setThreshold] = useState("70");
  const [keywords, setKeywords] = useState("");
  const [targetStage, setTargetStage] = useState("interview_pending");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isRunningTriggers && !isAIScoreLoading) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleEsc);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, isRunningTriggers, isAIScoreLoading]);

  const pendingMatches = useMemo(
    () => findTriggeredMoves(applications, rules, applicantScores),
    [applications, rules, applicantScores]
  );

  const hasEnabledAIRule = rules.some(
    (r) =>
      r.enabled &&
      (r.conditionType === "ai_score_gt" || r.conditionType === "ai_score_lt")
  );

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (conditionType === "ai_score_gt" || conditionType === "ai_score_lt") {
      const parsed = Number(threshold);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        setFormError("Please enter an AI score threshold between 0 and 100.");
        return;
      }
    }

    if (conditionType === "keyword_match" && !keywords.trim()) {
      setFormError("Please enter at least one keyword (comma-separated).");
      return;
    }

    if (sourceStage === targetStage) {
      setFormError("Source and target stages cannot be the same.");
      return;
    }

    const newRule: AutomationTrigger = {
      id: `trigger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      enabled: true,
      sourceStage,
      conditionType,
      threshold:
        conditionType === "ai_score_gt" || conditionType === "ai_score_lt"
          ? Number(threshold)
          : undefined,
      keywords: conditionType === "keyword_match" ? keywords.trim() : undefined,
      targetStage,
    };
    newRule.name = describeTriggerRule(newRule);

    onSaveRules([...rules, newRule]);
    setKeywords("");
  };

  const handleAddPreset = (
    preset: Omit<AutomationTrigger, "id" | "name" | "enabled">
  ) => {
    const newRule: AutomationTrigger = {
      ...preset,
      id: `trigger-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      enabled: true,
    };
    newRule.name = describeTriggerRule(newRule);
    onSaveRules([...rules, newRule]);
  };

  const handleToggleRule = (id: string) => {
    onSaveRules(
      rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleDeleteRule = (id: string) => {
    onSaveRules(rules.filter((r) => r.id !== id));
  };

  const busy = isRunningTriggers || isAIScoreLoading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center flex-shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-gray-900">
                Kanban Automated Triggers
              </h3>
              <p className="text-xs text-gray-500">
                Define rules to automatically move candidates between hiring stages
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
            aria-label="Close triggers modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Presets */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
              Quick Templates
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleAddPreset({
                    sourceStage: "any",
                    conditionType: "ai_score_gt",
                    threshold: 70,
                    targetStage: "interview_pending",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 rounded-xl hover:bg-purple-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                AI Score &gt; 70% → Interview
              </button>
              <button
                type="button"
                onClick={() =>
                  handleAddPreset({
                    sourceStage: "any",
                    conditionType: "ai_score_lt",
                    threshold: 35,
                    targetStage: "rejected",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-xl hover:bg-red-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                AI Score &lt; 35% → Rejected
              </button>
              <button
                type="button"
                onClick={() =>
                  handleAddPreset({
                    sourceStage: "pending",
                    conditionType: "has_resume",
                    targetStage: "in_review",
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Has Resume → In Review
              </button>
            </div>
          </div>

          {/* Create Custom Trigger Form */}
          <form
            onSubmit={handleAddRule}
            className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-4"
          >
            <h4 className="text-sm font-semibold text-gray-900">
              Add Trigger Rule
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  When candidate is in
                </label>
                <select
                  value={sourceStage}
                  onChange={(e) => setSourceStage(e.target.value)}
                  className="input-base bg-white text-sm"
                >
                  {SOURCE_STAGE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  And condition matches
                </label>
                <select
                  value={conditionType}
                  onChange={(e) =>
                    setConditionType(e.target.value as TriggerConditionType)
                  }
                  className="input-base bg-white text-sm"
                >
                  {Object.entries(CONDITION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {(conditionType === "ai_score_gt" ||
                conditionType === "ai_score_lt") && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    AI Score Threshold (0–100%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="input-base bg-white text-sm"
                    placeholder="70"
                  />
                </div>
              )}

              {conditionType === "keyword_match" && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Keywords (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={keywords}
                    onChange={(e) => setKeywords(e.target.value)}
                    className="input-base bg-white text-sm"
                    placeholder="e.g. typescript, senior, kigali"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Move automatically to
                </label>
                <select
                  value={targetStage}
                  onChange={(e) => setTargetStage(e.target.value)}
                  className="input-base bg-white text-sm"
                >
                  {TARGET_STAGE_OPTIONS.map((col) => (
                    <option key={col.key} value={col.key}>
                      {col.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formError && <p className="text-xs text-red-600">{formError}</p>}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3182ce] text-white text-xs font-medium rounded-xl hover:bg-[#2c5cb8] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Rule
              </button>
            </div>
          </form>

          {/* Active Rules List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold text-gray-900">
                Configured Rules ({rules.length})
              </h4>
              {rules.length > 0 && (
                <span className="text-xs text-gray-500">
                  {pendingMatches.length} candidate
                  {pendingMatches.length === 1 ? "" : "s"} currently match
                </span>
              )}
            </div>

            {rules.length === 0 ? (
              <div className="p-6 text-center bg-gray-50 border border-dashed border-gray-200 rounded-xl text-sm text-gray-500">
                No automated triggers configured yet. Add a template above or create a custom rule.
              </div>
            ) : (
              <div className="space-y-2.5">
                {rules.map((rule) => {
                  const sourceLabel =
                    SOURCE_STAGE_OPTIONS.find((o) => o.key === rule.sourceStage)
                      ?.label || rule.sourceStage;
                  const targetCol = KANBAN_COLUMNS.find(
                    (c) => c.key === rule.targetStage
                  );

                  return (
                    <div
                      key={rule.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        rule.enabled
                          ? "bg-white border-gray-200"
                          : "bg-gray-50 border-gray-200 opacity-65"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-900">
                          <span>{describeTriggerRule(rule)}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5 flex flex-wrap items-center gap-1">
                          <span>Scope: {sourceLabel}</span>
                          <ArrowRight className="w-3 h-3" />
                          <span>Target: {targetCol?.label || rule.targetStage}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleRule(rule.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            rule.enabled
                              ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                              : "bg-white text-gray-500 border-gray-200 hover:bg-gray-100"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {rule.enabled ? "Enabled" : "Disabled"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          aria-label={`Delete rule ${rule.name}`}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {hasEnabledAIRule && applicantScores.length === 0 && (
            <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-purple-800">
                You have AI score rules enabled, but candidates haven&apos;t been scored yet in this session.
              </p>
              <button
                type="button"
                disabled={busy || applications.length === 0}
                onClick={() => void onRunAICompareAndTriggers(rules)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white text-xs font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 flex-shrink-0"
              >
                {isAIScoreLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Score &amp; Apply Rules
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            Close
          </button>
          <div className="flex flex-wrap items-center gap-2 justify-end">
            {hasEnabledAIRule && applicantScores.length === 0 && (
              <button
                type="button"
                onClick={() => void onRunAICompareAndTriggers(rules)}
                disabled={busy || applications.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 rounded-xl transition-colors disabled:opacity-50"
              >
                {isAIScoreLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Score with AI &amp; Run
              </button>
            )}
            <button
              type="button"
              onClick={() => void onRunTriggers(rules)}
              disabled={busy || pendingMatches.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors disabled:opacity-50"
            >
              {isRunningTriggers ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              Run Triggers ({pendingMatches.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
