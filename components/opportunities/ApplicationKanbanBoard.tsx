"use client";

import { useState, useMemo } from "react";
import {
  GripVertical,
  FileText,
  Mail,
  MapPin,
  Loader2,
  Users,
  Calendar,
  Search,
  X,
  Building2,
  Zap,
  Play,
  SlidersHorizontal,
  AlertTriangle,
} from "lucide-react";
import { Application } from "@/types/company";
import { ApplicantScore } from "@/lib/ai";
import {
  getLatestApplicationFeedback,
  getProgressLabel,
  getProgressColor,
} from "./shared";

export interface KanbanStageColumn {
  key: string;
  label: string;
  headerBg: string;
  dotColor: string;
  borderAccent: string;
  matchStatuses: string[];
}

export const KANBAN_COLUMNS: KanbanStageColumn[] = [
  {
    key: "pending",
    label: "Pending",
    headerBg: "bg-yellow-50/80",
    dotColor: "bg-yellow-500",
    borderAccent: "border-yellow-200",
    matchStatuses: ["pending"],
  },
  {
    key: "in_review",
    label: "In Review",
    headerBg: "bg-blue-50/80",
    dotColor: "bg-blue-500",
    borderAccent: "border-blue-200",
    matchStatuses: ["in_review"],
  },
  {
    key: "interview_pending",
    label: "Interview",
    headerBg: "bg-purple-50/80",
    dotColor: "bg-purple-500",
    borderAccent: "border-purple-200",
    matchStatuses: ["interview_pending"],
  },
  {
    key: "technical_exam_pending",
    label: "Technical Exam",
    headerBg: "bg-indigo-50/80",
    dotColor: "bg-indigo-500",
    borderAccent: "border-indigo-200",
    matchStatuses: ["technical_exam_pending"],
  },
  {
    key: "contract_signing_pending",
    label: "Offer / Contract",
    headerBg: "bg-orange-50/80",
    dotColor: "bg-orange-500",
    borderAccent: "border-orange-200",
    matchStatuses: ["contract_signing_pending"],
  },
  {
    key: "hired",
    label: "Hired",
    headerBg: "bg-green-50/80",
    dotColor: "bg-green-500",
    borderAccent: "border-green-200",
    matchStatuses: ["hired", "started_job", "started_internship"],
  },
  {
    key: "rejected",
    label: "Rejected",
    headerBg: "bg-red-50/80",
    dotColor: "bg-red-500",
    borderAccent: "border-red-200",
    matchStatuses: ["rejected", "not_proceeding", "quit"],
  },
];

function getColumnKeyForStatus(status: string | null | undefined): string {
  const normalized = status || "pending";
  const found = KANBAN_COLUMNS.find((col) =>
    col.matchStatuses.includes(normalized)
  );
  return found ? found.key : "pending";
}

export type KanbanWipLimits = Record<string, number | null>;

interface ApplicationKanbanBoardProps {
  applications: Application[];
  totalApps?: number;
  isLoading: boolean;
  updatingAppId: string | null;
  showAIScoreModal: boolean;
  applicantScores: ApplicantScore[];
  notifyOnDrop?: boolean;
  onToggleNotifyOnDrop?: (checked: boolean) => void;
  activeTriggerCount?: number;
  pendingTriggerMatchesCount?: number;
  isRunningTriggers?: boolean;
  onOpenTriggersModal?: () => void;
  onRunTriggersNow?: () => void;
  wipLimits?: KanbanWipLimits;
  onSaveWipLimits?: (limits: KanbanWipLimits) => void;
  onSelectApp: (app: Application) => void;
  onMoveStage: (app: Application, targetStage: string) => void;
  onOpenFeedback: (app: Application, status: string) => void;
}

export default function ApplicationKanbanBoard({
  applications,
  totalApps,
  isLoading,
  updatingAppId,
  showAIScoreModal,
  applicantScores,
  notifyOnDrop = false,
  onToggleNotifyOnDrop,
  activeTriggerCount = 0,
  pendingTriggerMatchesCount = 0,
  isRunningTriggers = false,
  onOpenTriggersModal,
  onRunTriggersNow,
  wipLimits = {},
  onSaveWipLimits,
  onSelectApp,
  onMoveStage,
  onOpenFeedback,
}: ApplicationKanbanBoardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [showWipModal, setShowWipModal] = useState(false);
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return applications;

    return applications.filter((app) => {
      const name = (app.name || "").toLowerCase();
      const email = (app.email || "").toLowerCase();
      const tenderEmail = (app.tender_email || "").toLowerCase();
      const companyName = (app.company_name || "").toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        tenderEmail.includes(q) ||
        companyName.includes(q)
      );
    });
  }, [applications, searchQuery]);

  const groupedByColumn = useMemo(() => {
    const grouped = KANBAN_COLUMNS.reduce<Record<string, Application[]>>(
      (acc, col) => {
        acc[col.key] = [];
        return acc;
      },
      {}
    );

    for (const app of filteredApplications) {
      const latest = getLatestApplicationFeedback(app.feedback);
      const colKey = getColumnKeyForStatus(latest?.status);
      grouped[colKey].push(app);
    }

    return grouped;
  }, [filteredApplications]);

  const totalCountsByColumn = useMemo(() => {
    const counts = KANBAN_COLUMNS.reduce<Record<string, number>>((acc, col) => {
      acc[col.key] = 0;
      return acc;
    }, {});

    for (const app of applications) {
      const latest = getLatestApplicationFeedback(app.feedback);
      const colKey = getColumnKeyForStatus(latest?.status);
      counts[colKey] = (counts[colKey] || 0) + 1;
    }

    return counts;
  }, [applications]);

  const configuredLimitsCount = useMemo(
    () =>
      KANBAN_COLUMNS.filter((col) => {
        const limit = wipLimits[col.key];
        return typeof limit === "number" && limit > 0;
      }).length,
    [wipLimits]
  );

  const exceededColumnsCount = useMemo(
    () =>
      KANBAN_COLUMNS.filter((col) => {
        const limit = wipLimits[col.key];
        return typeof limit === "number" && limit > 0 && (totalCountsByColumn[col.key] || 0) > limit;
      }).length,
    [wipLimits, totalCountsByColumn]
  );

  const openWipSettingsModal = () => {
    const initial: Record<string, string> = {};
    for (const col of KANBAN_COLUMNS) {
      const val = wipLimits[col.key];
      initial[col.key] = typeof val === "number" && val > 0 ? String(val) : "";
    }
    setDraftLimits(initial);
    setShowWipModal(true);
  };

  const handleSaveWipModal = (e: React.FormEvent) => {
    e.preventDefault();
    const nextLimits: KanbanWipLimits = {};
    for (const col of KANBAN_COLUMNS) {
      const raw = (draftLimits[col.key] || "").trim();
      if (!raw) {
        nextLimits[col.key] = null;
        continue;
      }
      const parsed = Math.floor(Number(raw));
      nextLimits[col.key] = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }
    onSaveWipLimits?.(nextLimits);
    setShowWipModal(false);
  };

  const handleApplySuggestedLimits = () => {
    setDraftLimits((prev) => ({
      ...prev,
      in_review: "10",
      interview_pending: "5",
      technical_exam_pending: "5",
      contract_signing_pending: "3",
    }));
  };

  const handleClearDraftLimits = () => {
    const cleared: Record<string, string> = {};
    for (const col of KANBAN_COLUMNS) {
      cleared[col.key] = "";
    }
    setDraftLimits(cleared);
  };

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin mx-auto" />
      </div>
    );
  }

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, appId: string) => {
    setDraggedAppId(appId);
    e.dataTransfer.setData("text/plain", appId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggedAppId(null);
    setDragOverColumn(null);
  };

  const handleDragOverColumn = (
    e: React.DragEvent<HTMLDivElement>,
    columnKey: string
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== columnKey) {
      setDragOverColumn(columnKey);
    }
  };

  const handleDragLeaveColumn = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverColumn(null);
    }
  };

  const handleDropOnColumn = (
    e: React.DragEvent<HTMLDivElement>,
    targetStage: string
  ) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggedAppId;
    setDraggedAppId(null);
    setDragOverColumn(null);

    if (!droppedId) return;
    const app = applications.find((a) => a.id === droppedId);
    if (!app) return;

    const latest = getLatestApplicationFeedback(app.feedback);
    const currentColKey = getColumnKeyForStatus(latest?.status);
    if (currentColKey === targetStage) return;

    onMoveStage(app, targetStage);
  };

  const trimmedQuery = searchQuery.trim();

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label="Filter candidates on Kanban board"
            placeholder="Search candidates by name, email, or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-9 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all bg-white"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear candidate search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 rounded-md"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {trimmedQuery ? (
            <span className="text-xs font-medium text-gray-600">
              Showing {filteredApplications.length} of {applications.length} candidates
            </span>
          ) : (
            typeof totalApps === "number" &&
            totalApps > applications.length && (
              <span className="text-xs text-gray-500">
                Showing {applications.length} of {totalApps} candidates
              </span>
            )
          )}

          {onSaveWipLimits && (
            <button
              type="button"
              onClick={openWipSettingsModal}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                exceededColumnsCount > 0
                  ? "bg-red-50 text-red-700 border-red-300 hover:bg-red-100"
                  : configuredLimitsCount > 0
                    ? "bg-blue-50 text-[#3182ce] border-blue-200 hover:bg-blue-100"
                    : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {exceededColumnsCount > 0 ? (
                <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
              )}
              WIP Limits
              {exceededColumnsCount > 0 ? (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-red-600 text-white rounded-full">
                  {exceededColumnsCount} over
                </span>
              ) : (
                configuredLimitsCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-200/80 text-blue-900 rounded-full">
                    {configuredLimitsCount}
                  </span>
                )
              )}
            </button>
          )}

          {onOpenTriggersModal && (
            <button
              type="button"
              onClick={onOpenTriggersModal}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                activeTriggerCount > 0
                  ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                  : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-600" />
              Triggers
              {activeTriggerCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-200/80 text-amber-900 rounded-full">
                  {activeTriggerCount}
                </span>
              )}
            </button>
          )}

          {pendingTriggerMatchesCount > 0 && onRunTriggersNow && (
            <button
              type="button"
              onClick={onRunTriggersNow}
              disabled={isRunningTriggers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-600 text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
            >
              {isRunningTriggers ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              Apply Rules ({pendingTriggerMatchesCount})
            </button>
          )}

          {onToggleNotifyOnDrop && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={notifyOnDrop}
                onChange={(e) => onToggleNotifyOnDrop(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce]"
              />
              Open email composer on drop
            </label>
          )}
        </div>
      </div>

      {applications.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-xl">
          <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No applications found</p>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-xl border border-gray-200">
          <Search className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-600 font-medium mb-1">
            No candidates match &ldquo;{trimmedQuery}&rdquo;
          </p>
          <p className="text-xs text-gray-400 mb-4">
            Try searching by a different name, email address, or company name.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#3182ce] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Clear search
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-max items-start">
            {KANBAN_COLUMNS.map((col) => {
              const columnApps = groupedByColumn[col.key] || [];
              const columnTotal = totalCountsByColumn[col.key] || 0;
              const rawLimit = wipLimits[col.key];
              const wipLimit =
                typeof rawLimit === "number" && rawLimit > 0 ? rawLimit : null;
              const isOverLimit = wipLimit !== null && columnTotal > wipLimit;
              const isAtLimit = wipLimit !== null && columnTotal === wipLimit;
              const isDropTarget = dragOverColumn === col.key;

              return (
                <div
                  key={col.key}
                  onDragOver={(e) => handleDragOverColumn(e, col.key)}
                  onDragLeave={handleDragLeaveColumn}
                  onDrop={(e) => handleDropOnColumn(e, col.key)}
                  data-wip-exceeded={isOverLimit ? "true" : undefined}
                  className={`w-72 sm:w-80 flex-shrink-0 rounded-2xl border transition-all flex flex-col max-h-[70vh] ${
                    isOverLimit
                      ? isDropTarget
                        ? "bg-red-100/80 border-red-500 ring-2 ring-red-300"
                        : "bg-red-50/80 border-red-400 ring-2 ring-red-200"
                      : isDropTarget
                        ? "bg-blue-50/70 border-[#3182ce] ring-2 ring-[#3182ce]/20"
                        : "bg-gray-50/80 border-gray-200"
                  }`}
                >
                  <div
                    className={`px-4 py-3 rounded-t-2xl border-b flex items-center justify-between gap-2 ${
                      isOverLimit
                        ? "bg-red-100/90 border-red-300"
                        : `${col.borderAccent} ${col.headerBg}`
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                          isOverLimit ? "bg-red-600" : col.dotColor
                        }`}
                      />
                      <h3
                        className={`text-sm font-semibold truncate ${
                          isOverLimit ? "text-red-950" : "text-gray-900"
                        }`}
                      >
                        {col.label}
                      </h3>
                    </div>
                    <span
                      title={
                        wipLimit !== null
                          ? `WIP limit: ${wipLimit} (${columnTotal} in stage)`
                          : `${columnTotal} in stage`
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full border tabular-nums flex-shrink-0 ${
                        isOverLimit
                          ? "bg-red-600 text-white border-red-700"
                          : isAtLimit
                            ? "bg-amber-100 text-amber-800 border-amber-300"
                            : "bg-white/90 text-gray-700 border-gray-200/70"
                      }`}
                    >
                      {isOverLimit && <AlertTriangle className="w-3 h-3" />}
                      {wipLimit !== null
                        ? `${trimmedQuery ? `${columnApps.length} (${columnTotal})` : columnTotal} / ${wipLimit}`
                        : columnApps.length}
                    </span>
                  </div>

                  {isOverLimit && wipLimit !== null && (
                    <div className="mx-3 mt-3 px-2.5 py-1.5 rounded-lg bg-red-100 border border-red-300 text-red-800 text-[11px] font-medium flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-600 flex-shrink-0" />
                      <span>
                        WIP limit exceeded ({columnTotal}/{wipLimit})
                      </span>
                    </div>
                  )}

                  <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-[140px]">
                    {columnApps.length === 0 ? (
                      <div
                        className={`h-24 rounded-xl border-2 border-dashed flex items-center justify-center text-xs px-4 text-center transition-colors ${
                          isDropTarget
                            ? "border-[#3182ce] text-[#3182ce] bg-white/70"
                            : "border-gray-200 text-gray-400"
                        }`}
                      >
                        {isDropTarget
                          ? `Drop to move to ${col.label}`
                          : "Drag candidates here"}
                      </div>
                    ) : (
                      columnApps.map((app) => {
                        const latest = getLatestApplicationFeedback(app.feedback);
                        const rawStatus = latest?.status || "pending";
                        const score = applicantScores.find((s) => s.id === app.id);
                        const isDragging = draggedAppId === app.id;
                        const isUpdating = updatingAppId === app.id;
                        const showSubBadge =
                          rawStatus !== col.key &&
                          col.matchStatuses.includes(rawStatus);

                        return (
                          <div
                            key={app.id}
                            draggable={!isUpdating}
                            onDragStart={(e) => handleDragStart(e, app.id)}
                            onDragEnd={handleDragEnd}
                            onClick={() => onSelectApp(app)}
                            className={`group bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs hover:shadow-md hover:border-[#3182ce]/40 transition-all cursor-grab active:cursor-grabbing ${
                              isDragging ? "opacity-50 ring-2 ring-[#3182ce]" : ""
                            } ${isUpdating ? "opacity-60 pointer-events-none" : ""}`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div className="flex items-start gap-2 min-w-0 flex-1">
                                <GripVertical className="w-4 h-4 text-gray-300 group-hover:text-gray-400 flex-shrink-0 mt-0.5" />
                                <div className="min-w-0 flex-1">
                                  <h4 className="font-medium text-sm text-gray-900 truncate">
                                    {app.name || app.company_name || "Anonymous"}
                                  </h4>
                                  <p className="text-xs text-gray-500 truncate">
                                    {app.email || app.tender_email || "No email"}
                                  </p>
                                </div>
                              </div>
                              {isUpdating ? (
                                <Loader2 className="w-4 h-4 text-[#3182ce] animate-spin flex-shrink-0" />
                              ) : (
                                (showAIScoreModal || applicantScores.length > 0) &&
                                score && (
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                                      score.score >= 80
                                        ? "bg-green-100 text-green-700"
                                        : score.score >= 60
                                        ? "bg-blue-100 text-blue-700"
                                        : score.score >= 40
                                        ? "bg-yellow-100 text-yellow-700"
                                        : "bg-red-100 text-red-700"
                                    }`}
                                  >
                                    {score.score}%
                                  </span>
                                )
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-400 pl-6 mb-2.5">
                              {app.company_name && app.name && (
                                <span className="inline-flex items-center gap-1 truncate max-w-[160px] text-gray-500">
                                  <Building2 className="w-3 h-3 flex-shrink-0" />
                                  {app.company_name}
                                </span>
                              )}
                              {app.location && (
                                <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                                  <MapPin className="w-3 h-3 flex-shrink-0" />
                                  {app.location}
                                </span>
                              )}
                              {app.created_at && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3 flex-shrink-0" />
                                  {new Date(app.created_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>

                            {(showSubBadge || app.resume_url) && (
                              <div className="flex flex-wrap items-center gap-2 pl-6 mb-2.5">
                                {showSubBadge && (
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-full ${getProgressColor(
                                      rawStatus
                                    )}`}
                                  >
                                    {getProgressLabel(rawStatus)}
                                  </span>
                                )}
                                {app.resume_url && (
                                  <a
                                    href={app.resume_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-[#3182ce] hover:underline"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Resume
                                  </a>
                                )}
                              </div>
                            )}

                            <div
                              className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2 pl-6"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                aria-label={`Change stage for ${
                                  app.name || app.company_name || "applicant"
                                }`}
                                value={col.key}
                                disabled={isUpdating}
                                onChange={(e) => {
                                  const nextStage = e.target.value;
                                  if (nextStage !== col.key) {
                                    onMoveStage(app, nextStage);
                                  }
                                }}
                                className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:border-[#3182ce] max-w-[145px]"
                              >
                                {KANBAN_COLUMNS.map((stage) => (
                                  <option key={stage.key} value={stage.key}>
                                    {stage.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => onOpenFeedback(app, rawStatus)}
                                title="Send email or feedback"
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-gray-600 hover:text-[#3182ce] hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                Email
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {showWipModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configure Kanban WIP Limits"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowWipModal(false)}
          />
          <form
            onSubmit={handleSaveWipModal}
            className="relative bg-white rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto shadow-xl border border-gray-200"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5 text-[#3182ce]" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Stage WIP Limits</h3>
                  <p className="text-xs text-gray-500">
                    Set maximum active candidates per column before highlighting red
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWipModal(false)}
                aria-label="Close WIP limits modal"
                className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 mb-4">
              <button
                type="button"
                onClick={handleApplySuggestedLimits}
                className="text-xs font-medium text-[#3182ce] hover:underline"
              >
                Apply suggested limits
              </button>
              <button
                type="button"
                onClick={handleClearDraftLimits}
                className="text-xs font-medium text-gray-500 hover:text-gray-700 hover:underline"
              >
                Clear all limits
              </button>
            </div>

            <div className="space-y-2.5 mb-6">
              {KANBAN_COLUMNS.map((col) => {
                const rawVal = (draftLimits[col.key] || "").trim();
                const parsed = rawVal ? Math.floor(Number(rawVal)) : null;
                const currentCount = totalCountsByColumn[col.key] || 0;
                const wouldExceed =
                  parsed !== null && Number.isFinite(parsed) && parsed > 0 && currentCount > parsed;

                return (
                  <div
                    key={col.key}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                      wouldExceed
                        ? "border-red-300 bg-red-50/70"
                        : "border-gray-200 bg-gray-50/60"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                        <span className="text-sm font-medium text-gray-900">{col.label}</span>
                      </div>
                      <p
                        className={`text-xs mt-0.5 pl-4.5 ${
                          wouldExceed ? "text-red-600 font-medium" : "text-gray-500"
                        }`}
                      >
                        Currently: {currentCount}
                        {wouldExceed ? " (over limit)" : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label={`WIP limit for ${col.label}`}
                        placeholder="No limit"
                        value={draftLimits[col.key] ?? ""}
                        onChange={(e) =>
                          setDraftLimits((prev) => ({
                            ...prev,
                            [col.key]: e.target.value,
                          }))
                        }
                        className="w-24 px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg bg-white text-right tabular-nums focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                      />
                      {draftLimits[col.key] && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLimits((prev) => ({ ...prev, [col.key]: "" }))
                          }
                          aria-label={`Clear WIP limit for ${col.label}`}
                          className="p-1 text-gray-400 hover:text-gray-600 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowWipModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5cb8] rounded-xl transition-colors"
              >
                Save Limits
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
