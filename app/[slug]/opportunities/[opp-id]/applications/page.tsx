"use client";

import { useState, useEffect, useMemo, useDeferredValue, useCallback, useRef } from "react";
import { use } from "react";
import Link from "next/link";
import {
  Loader2,
  Users,
  Clock,
  MessageSquare,
  ArrowRight,
  Sparkles,
  CheckCircle,
  XCircle,
  Briefcase,
  Download,
  RefreshCw,
  List,
  Columns3,
} from "lucide-react";
import { Opportunity, Application, ApplicationFeedback } from "@/types/company";
import {
  getOpportunityById,
  getOpportunityApplications,
  workerFetch,
  ApplicationStatusCounts,
} from "@/lib/worker";
import { compareApplicants, ApplicantScore } from "@/lib/ai";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import ApplicationList from "@/components/opportunities/ApplicationList";
import ApplicationKanbanBoard, {
  KanbanWipLimits,
} from "@/components/opportunities/ApplicationKanbanBoard";
import ApplicationTriggersModal, {
  AutomationTrigger,
  findTriggeredMoves,
} from "@/components/opportunities/ApplicationTriggersModal";
import ApplicationDetailModal from "@/components/opportunities/ApplicationDetailModal";
import FeedbackModal from "@/components/opportunities/FeedbackModal";
import AIScoreModal from "@/components/opportunities/AIScoreModal";
import {
  getDefaultEmailMessage,
  getProgressLabel,
  getLatestApplicationFeedback,
} from "@/components/opportunities/shared";
import { useToast } from "@/components/ui/Toast";

const PAGE_SIZE = 50;
const BOARD_PAGE_SIZE = 200;
const POLL_INTERVAL_MS = 30_000;
const VISIBILITY_REFETCH_MIN_GAP_MS = 15_000;

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = str.replace(/"/g, '""');
  const safe = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${safe}"`;
}

export default function OpportunityApplicationsPage({
  params,
}: {
  params: Promise<{ slug: string; "opp-id": string }>;
}) {
  const { slug, "opp-id": oppId } = use(params);
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [totalApps, setTotalApps] = useState(0);
  const [statusCounts, setStatusCounts] = useState<ApplicationStatusCounts | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAutoRefreshEnabled, setIsAutoRefreshEnabled] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [newAppsNoticeCount, setNewAppsNoticeCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState("in_review");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [isAIScoreLoading, setIsAIScoreLoading] = useState(false);
  const [applicantScores, setApplicantScores] = useState<ApplicantScore[]>([]);
  const [showAIScoreModal, setShowAIScoreModal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [notifyOnDrop, setNotifyOnDrop] = useState(false);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [triggerRules, setTriggerRules] = useState<AutomationTrigger[]>([]);
  const [wipLimits, setWipLimits] = useState<KanbanWipLimits>({});
  const [showTriggersModal, setShowTriggersModal] = useState(false);
  const [isRunningTriggers, setIsRunningTriggers] = useState(false);

  const isPollingInFlightRef = useRef(false);
  const isRunningTriggersRef = useRef(false);
  const lastFetchedAtRef = useRef<number>(0);
  const lastAllTotalRef = useRef<number | null>(null);
  const latestAppIdsRef = useRef<Set<string>>(new Set());

  const activePageSize = viewMode === "board" ? BOARD_PAGE_SIZE : PAGE_SIZE;
  const totalPages = Math.ceil(totalApps / activePageSize);
  const deferredSearch = useDeferredValue(searchQuery);
  const deferredStatus = useDeferredValue(statusFilter);
  const activeStatusParam =
    viewMode === "board" || deferredStatus === "all" ? undefined : deferredStatus;
  const activeSearchParam =
    viewMode === "board" ? undefined : deferredSearch || undefined;

  const fetchApplications = useCallback(
    async (page: number) => {
      setIsLoading(true);
      try {
        const result = await getOpportunityApplications(oppId, page, activePageSize, {
          status: activeStatusParam,
          search: activeSearchParam,
        });
        const nextApps = result.data || [];
        setApplications(nextApps);
        setTotalApps(result.total);
        setStatusCounts(result.statusCounts || null);
        setCurrentPage(page);
        setSelectedIds([]);
        if (page === 1) {
          setNewAppsNoticeCount(0);
          latestAppIdsRef.current = new Set(nextApps.map((a) => a.id));
        }
        if (result.statusCounts) {
          lastAllTotalRef.current = result.statusCounts.total;
        } else if (!activeStatusParam && !activeSearchParam) {
          lastAllTotalRef.current = result.total;
        }
        lastFetchedAtRef.current = Date.now();
        setLastUpdatedAt(new Date());
      } finally {
        setIsLoading(false);
      }
    },
    [oppId, activePageSize, activeStatusParam, activeSearchParam]
  );

  const saveTriggerRules = useCallback(
    (nextRules: AutomationTrigger[]) => {
      setTriggerRules(nextRules);
      try {
        window.localStorage.setItem(
          `opp-kanban-triggers-${oppId}`,
          JSON.stringify(nextRules)
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    [oppId]
  );

  const saveWipLimits = useCallback(
    (nextLimits: KanbanWipLimits) => {
      setWipLimits(nextLimits);
      try {
        window.localStorage.setItem(
          `opp-kanban-wip-limits-${oppId}`,
          JSON.stringify(nextLimits)
        );
      } catch {
        // Ignore storage quota errors
      }
      const activeCount = Object.values(nextLimits).filter(
        (v) => typeof v === "number" && v > 0
      ).length;
      showToast(
        activeCount > 0
          ? `Saved WIP limits for ${activeCount} stage${activeCount === 1 ? "" : "s"}`
          : "Cleared all Kanban WIP limits",
        "success"
      );
    },
    [oppId, showToast]
  );

  const runAutomationRules = useCallback(
    async (
      targetApps: Application[],
      rulesToRun: AutomationTrigger[],
      scoresToUse: ApplicantScore[],
      options?: { silentIfNone?: boolean }
    ) => {
      if (isRunningTriggersRef.current) return 0;
      const moves = findTriggeredMoves(targetApps, rulesToRun, scoresToUse);
      if (moves.length === 0) {
        if (!options?.silentIfNone) {
          showToast("No candidates currently match enabled trigger rules", "info");
        }
        return 0;
      }

      isRunningTriggersRef.current = true;
      setIsRunningTriggers(true);
      try {
        const results = await Promise.all(
          moves.map(({ app, rule }) =>
            workerFetch(`/api/applications/${app.id}/feedback`, {
              method: "POST",
              body: JSON.stringify({
                status: rule.targetStage,
                reviewer_id: user?.id,
              }),
            })
          )
        );
        const successCount = results.filter((r) => r.ok).length;
        const failCount = results.length - successCount;

        if (successCount > 0) {
          const result = await getOpportunityApplications(
            oppId,
            currentPage,
            activePageSize,
            {
              status: activeStatusParam,
              search: activeSearchParam,
            }
          );
          const refreshedApps = result.data || [];
          setApplications(refreshedApps);
          setTotalApps(result.total);
          setStatusCounts(result.statusCounts || null);
          lastFetchedAtRef.current = Date.now();
          setLastUpdatedAt(new Date());
          setSelectedApp((prev) =>
            prev ? refreshedApps.find((a) => a.id === prev.id) || prev : null
          );
        }

        if (failCount === 0) {
          showToast(
            `Automated trigger moved ${successCount} candidate${
              successCount === 1 ? "" : "s"
            }`,
            "success"
          );
        } else {
          showToast(
            `Automated trigger moved ${successCount} candidate(s); ${failCount} failed`,
            successCount > 0 ? "info" : "error"
          );
        }
        return successCount;
      } catch {
        showToast("Failed to run automated triggers", "error");
        return 0;
      } finally {
        isRunningTriggersRef.current = false;
        setIsRunningTriggers(false);
      }
    },
    [
      user?.id,
      oppId,
      currentPage,
      activePageSize,
      activeStatusParam,
      activeSearchParam,
      showToast,
    ]
  );

  const refreshApplications = useCallback(
    async (options?: { silent?: boolean; pageOverride?: number }) => {
      if (!opportunity || isPollingInFlightRef.current) return;
      const silent = options?.silent ?? false;
      const targetPage = options?.pageOverride ?? currentPage;

      isPollingInFlightRef.current = true;
      if (!silent) {
        setIsRefreshing(true);
      }

      try {
        const result = await getOpportunityApplications(oppId, targetPage, activePageSize, {
          status: activeStatusParam,
          search: activeSearchParam,
        });
        const nextApps = result.data || [];
        const nextOverallTotal =
          result.statusCounts?.total ??
          (!activeStatusParam && !activeSearchParam ? result.total : null);
        const prevOverallTotal = lastAllTotalRef.current;

        let addedCount = 0;
        if (nextOverallTotal !== null && prevOverallTotal !== null && nextOverallTotal > prevOverallTotal) {
          addedCount = nextOverallTotal - prevOverallTotal;
        } else if (
          targetPage === 1 &&
          latestAppIdsRef.current.size > 0 &&
          nextApps.length > 0
        ) {
          const unseen = nextApps.filter((a) => !latestAppIdsRef.current.has(a.id));
          if (unseen.length > 0 && result.total >= totalApps) {
            addedCount = unseen.length;
          }
        }

        setApplications(nextApps);
        setTotalApps(result.total);
        setStatusCounts(result.statusCounts || null);
        if (targetPage !== currentPage) {
          setCurrentPage(targetPage);
          setSelectedIds([]);
        } else {
          setSelectedIds((prev) => prev.filter((id) => nextApps.some((a) => a.id === id)));
        }
        setSelectedApp((prev) =>
          prev ? nextApps.find((a) => a.id === prev.id) || prev : null
        );

        if (targetPage === 1) {
          setNewAppsNoticeCount(0);
          latestAppIdsRef.current = new Set(nextApps.map((a) => a.id));
        } else if (addedCount > 0) {
          setNewAppsNoticeCount((prev) => prev + addedCount);
        }

        if (nextOverallTotal !== null) {
          lastAllTotalRef.current = nextOverallTotal;
        }

        lastFetchedAtRef.current = Date.now();
        setLastUpdatedAt(new Date());

        if (addedCount > 0) {
          showToast(
            `${addedCount} new application${addedCount === 1 ? "" : "s"} received`,
            "info"
          );
          if (triggerRules.some((r) => r.enabled)) {
            await runAutomationRules(nextApps, triggerRules, applicantScores, {
              silentIfNone: true,
            });
          }
        } else if (!silent) {
          showToast("Applications list is up to date", "success");
        }
      } catch {
        if (!silent) {
          showToast("Failed to refresh applications", "error");
        }
      } finally {
        isPollingInFlightRef.current = false;
        if (!silent) {
          setIsRefreshing(false);
        }
      }
    },
    [
      opportunity,
      currentPage,
      oppId,
      activePageSize,
      activeStatusParam,
      activeSearchParam,
      totalApps,
      showToast,
      triggerRules,
      applicantScores,
      runAutomationRules,
    ]
  );

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;

    async function loadOpportunity() {
      const { data, error: oppErr } = await getOpportunityById(oppId);
      if (cancelled) return;
      if (oppErr || !data) {
        setError("Opportunity not found");
        setIsLoading(false);
        return;
      }
      try {
        const stored = window.localStorage.getItem(`opp-kanban-triggers-${oppId}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setTriggerRules(parsed);
          }
        }
        const storedWip = window.localStorage.getItem(`opp-kanban-wip-limits-${oppId}`);
        if (storedWip) {
          const parsedWip = JSON.parse(storedWip);
          if (parsedWip && typeof parsedWip === "object" && !Array.isArray(parsedWip)) {
            setWipLimits(parsedWip as KanbanWipLimits);
          }
        }
      } catch {
        // Ignore malformed saved rules
      }
      setOpportunity(data);
    }

    loadOpportunity();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, oppId]);

  useEffect(() => {
    if (!opportunity) return;
    let cancelled = false;

    async function loadFilteredApplications() {
      const result = await getOpportunityApplications(oppId, 1, activePageSize, {
        status: activeStatusParam,
        search: activeSearchParam,
      });
      if (cancelled) return;
      const nextApps = result.data || [];
      setApplications(nextApps);
      setTotalApps(result.total);
      setStatusCounts(result.statusCounts || null);
      setCurrentPage(1);
      setSelectedIds([]);
      setNewAppsNoticeCount(0);
      latestAppIdsRef.current = new Set(nextApps.map((a) => a.id));
      if (result.statusCounts) {
        lastAllTotalRef.current = result.statusCounts.total;
      } else if (!activeStatusParam && !activeSearchParam) {
        lastAllTotalRef.current = result.total;
      }
      lastFetchedAtRef.current = Date.now();
      setLastUpdatedAt(new Date());
      setIsLoading(false);
    }

    loadFilteredApplications();
    return () => {
      cancelled = true;
    };
  }, [oppId, activePageSize, activeStatusParam, activeSearchParam, opportunity]);

  useEffect(() => {
    if (!opportunity || !isAutoRefreshEnabled) return;

    const intervalId = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      if (isSendingFeedback || isBulkUpdating || isLoading) return;
      void refreshApplications({ silent: true });
    }, POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (isSendingFeedback || isBulkUpdating || isLoading) return;
      if (Date.now() - lastFetchedAtRef.current >= VISIBILITY_REFETCH_MIN_GAP_MS) {
        void refreshApplications({ silent: true });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [
    opportunity,
    isAutoRefreshEnabled,
    isSendingFeedback,
    isBulkUpdating,
    isLoading,
    refreshApplications,
  ]);

  const openFeedbackModal = (app: Application, status: string) => {
    setSelectedApp(app);
    setFeedbackStatus(status);
    setFeedbackMessage(
      getDefaultEmailMessage(status, app.name || app.company_name || "Applicant")
    );
    setShowFeedbackModal(true);
  };

  const handleStatusUpdate = async (appId: string, newStatus: string, message?: string) => {
    setIsSendingFeedback(true);
    try {
      const res = await workerFetch(`/api/applications/${appId}/feedback`, {
        method: "POST",
        body: JSON.stringify({
          status: newStatus,
          feedback_message: message,
          reviewer_id: user?.id,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || "Failed to update application status", "error");
        setIsSendingFeedback(false);
        return;
      }

      const app = applications.find((a) => a.id === appId);
      const recipientEmail = app?.email || app?.tender_email;
      let emailWarning = false;
      if (recipientEmail && message) {
        try {
          const emailRes = await fetch("/api/send-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              toEmail: recipientEmail,
              subject: getProgressLabel(newStatus),
              message,
              applicantName: app?.name || app?.company_name,
              opportunityTitle: opportunity?.title,
            }),
          });
          if (!emailRes.ok) {
            emailWarning = true;
          }
        } catch {
          emailWarning = true;
        }
      }

      const result = await getOpportunityApplications(oppId, currentPage, activePageSize, {
        status: activeStatusParam,
        search: activeSearchParam,
      });
      setApplications(result.data || []);
      setTotalApps(result.total);
      setStatusCounts(result.statusCounts || null);
      lastFetchedAtRef.current = Date.now();
      setLastUpdatedAt(new Date());
      if (selectedApp?.id === appId) {
        const updated = result.data?.find((a) => a.id === appId) || null;
        setSelectedApp(updated);
      }

      showToast(
        emailWarning
          ? `Status updated to ${getProgressLabel(newStatus)}, but email notification failed`
          : `Application updated to ${getProgressLabel(newStatus)}`,
        emailWarning ? "info" : "success"
      );
      setShowFeedbackModal(false);
      setFeedbackMessage("");
    } catch {
      showToast("Failed to update application status", "error");
    } finally {
      setIsSendingFeedback(false);
    }
  };

  const handleKanbanMoveStage = async (app: Application, targetStage: string) => {
    if (notifyOnDrop) {
      openFeedbackModal(app, targetStage);
      return;
    }

    setUpdatingAppId(app.id);
    const previousApps = applications;
    const optimisticFeedback: ApplicationFeedback = {
      id: `temp-${Date.now()}`,
      application_id: app.id,
      reviewer_id: user?.id || "",
      status: targetStage as ApplicationFeedback["status"],
      feedback_message: null,
      created_at: new Date().toISOString(),
    };

    setApplications((prev) =>
      prev.map((item) =>
        item.id === app.id
          ? { ...item, feedback: [optimisticFeedback, ...(item.feedback || [])] }
          : item
      )
    );

    try {
      const res = await workerFetch(`/api/applications/${app.id}/feedback`, {
        method: "POST",
        body: JSON.stringify({
          status: targetStage,
          reviewer_id: user?.id,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to update stage");
      }

      const result = await getOpportunityApplications(oppId, currentPage, activePageSize, {
        status: activeStatusParam,
        search: activeSearchParam,
      });
      setApplications(result.data || []);
      setTotalApps(result.total);
      setStatusCounts(result.statusCounts || null);
      lastFetchedAtRef.current = Date.now();
      setLastUpdatedAt(new Date());
      showToast(
        `Moved ${app.name || app.company_name || "candidate"} to ${getProgressLabel(targetStage)}`,
        "success"
      );
    } catch {
      setApplications(previousApps);
      showToast("Failed to update stage — reverted", "error");
    } finally {
      setUpdatingAppId(null);
    }
  };

  const filteredApps = useMemo(() => {
    if (showAIScoreModal) {
      return applications.filter((app) => {
        const scored = applicantScores.find((s) => s.id === app.id);
        if (scored && deferredStatus !== "all") {
          if (deferredStatus === "pending") return scored.score < 50;
          if (deferredStatus === "in_review") return scored.score >= 50 && scored.score < 70;
          if (deferredStatus === "interview_pending") return scored.score >= 70;
          if (deferredStatus === "rejected") return scored.score < 30;
        }
        const q = deferredSearch.toLowerCase();
        return (
          app.name?.toLowerCase().includes(q) ||
          app.email?.toLowerCase().includes(q) ||
          app.location?.toLowerCase().includes(q) ||
          app.company_name?.toLowerCase().includes(q)
        );
      });
    }
    return applications;
  }, [applications, showAIScoreModal, applicantScores, deferredStatus, deferredSearch]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = filteredApps.map((a) => a.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkAction = async (newStatus: string) => {
    if (selectedIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const results = await Promise.all(
        selectedIds.map((appId) =>
          workerFetch(`/api/applications/${appId}/feedback`, {
            method: "POST",
            body: JSON.stringify({
              status: newStatus,
              reviewer_id: user?.id,
            }),
          })
        )
      );
      const successCount = results.filter((r) => r.ok).length;
      const failCount = results.length - successCount;
      await fetchApplications(currentPage);
      setSelectedIds([]);
      if (failCount === 0) {
        showToast(
          `Updated ${successCount} application${successCount === 1 ? "" : "s"} to ${getProgressLabel(newStatus)}`,
          "success"
        );
      } else {
        showToast(
          `Updated ${successCount} applications; ${failCount} failed`,
          successCount > 0 ? "info" : "error"
        );
      }
    } catch {
      showToast("Bulk update failed", "error");
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Name", "Email", "Phone", "Location", "Status", "Applied At", "Resume URL"],
      ...filteredApps.map((app) => {
        const latest = getLatestApplicationFeedback(app.feedback);
        return [
          app.name || app.company_name || "Anonymous",
          app.email || app.tender_email || "",
          app.phone || "",
          app.location || "",
          getProgressLabel(latest?.status),
          app.created_at ? new Date(app.created_at).toISOString() : "",
          app.resume_url || "",
        ];
      }),
    ];
    const csv = rows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${opportunity?.slug || oppId}-applications-page-${currentPage}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredApps.length} applications`, "success");
  };

  const computedStats = useMemo(() => {
    if (statusCounts) {
      return statusCounts;
    }
    return {
      total: totalApps,
      pending: applications.filter((a) => !getLatestApplicationFeedback(a.feedback)).length,
      in_review: applications.filter(
        (a) => getLatestApplicationFeedback(a.feedback)?.status === "in_review"
      ).length,
      interview_pending: applications.filter(
        (a) => getLatestApplicationFeedback(a.feedback)?.status === "interview_pending"
      ).length,
      hired: applications.filter((a) =>
        ["hired", "started_job", "started_internship"].includes(
          getLatestApplicationFeedback(a.feedback)?.status || ""
        )
      ).length,
      rejected: applications.filter((a) =>
        ["rejected", "not_proceeding", "quit"].includes(
          getLatestApplicationFeedback(a.feedback)?.status || ""
        )
      ).length,
    };
  }, [statusCounts, totalApps, applications]);

  if (authLoading || (isLoading && !opportunity)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">{error || "Opportunity not found"}</p>
        <Link href={`/${slug}/opportunities`} className="text-[#3182ce] hover:underline">
          Go back
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Breadcrumb
          items={[
            { label: "Opportunities", href: `/${slug}/opportunities` },
            { label: opportunity.title || "Opportunity", href: `/${slug}/opportunities/${oppId}` },
            { label: "Applications", href: `/${slug}/opportunities/${oppId}/applications` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <Briefcase className="w-6 h-6 text-purple-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900 truncate">{opportunity.title}</h1>
                <p className="text-sm text-gray-500 truncate">
                  {opportunity.type} {opportunity.location ? `• ${opportunity.location}` : ""}
                </p>
              </div>
            </div>
            <Link
              href={`/${slug}/opportunities/${oppId}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors flex-shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
              Back to Overview
            </Link>
          </div>

          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 mb-8">
              <div className="p-3 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-2 text-gray-500 mb-1">
                  <Users className="w-4 h-4" />
                  <span className="text-xs">Total</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.total}</p>
              </div>
              <div className="p-3 bg-yellow-50 rounded-xl">
                <div className="flex items-center gap-2 text-yellow-600 mb-1">
                  <Clock className="w-4 h-4" />
                  <span className="text-xs">Pending</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.pending}</p>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl">
                <div className="flex items-center gap-2 text-blue-600 mb-1">
                  <MessageSquare className="w-4 h-4" />
                  <span className="text-xs">In Review</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.in_review}</p>
              </div>
              <div className="p-3 bg-purple-50 rounded-xl">
                <div className="flex items-center gap-2 text-purple-600 mb-1">
                  <ArrowRight className="w-4 h-4" />
                  <span className="text-xs">Interview</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.interview_pending}</p>
              </div>
              <div className="p-3 bg-green-50 rounded-xl">
                <div className="flex items-center gap-2 text-green-600 mb-1">
                  <CheckCircle className="w-4 h-4" />
                  <span className="text-xs">Hired</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.hired}</p>
              </div>
              <div className="p-3 bg-red-50 rounded-xl">
                <div className="flex items-center gap-2 text-red-600 mb-1">
                  <XCircle className="w-4 h-4" />
                  <span className="text-xs">Rejected</span>
                </div>
                <p className="text-xl font-bold text-gray-900">{computedStats.rejected}</p>
              </div>
            </div>

            <div className="mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Applications</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isAutoRefreshEnabled ? "bg-green-500 animate-pulse" : "bg-gray-300"
                        }`}
                      />
                      {isAutoRefreshEnabled ? "Auto-polling every 30s" : "Auto-polling paused"}
                    </span>
                    {lastUpdatedAt && (
                      <span>
                        • Updated{" "}
                        {lastUpdatedAt.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl bg-gray-100 p-1 border border-gray-200/80">
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMode !== "list") {
                          setIsLoading(true);
                          setViewMode("list");
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        viewMode === "list"
                          ? "bg-white text-gray-900 shadow-xs"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMode !== "board") {
                          setIsLoading(true);
                          setViewMode("board");
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        viewMode === "board"
                          ? "bg-white text-gray-900 shadow-xs"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      <Columns3 className="w-3.5 h-3.5" />
                      Kanban
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAutoRefreshEnabled((prev) => !prev)}
                    aria-pressed={isAutoRefreshEnabled}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium text-sm border transition-colors ${
                      isAutoRefreshEnabled
                        ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    {isAutoRefreshEnabled ? "Auto: On" : "Auto: Off"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshApplications({ silent: false })}
                    disabled={isRefreshing || isLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl font-medium text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    {isRefreshing ? "Refreshing..." : "Refresh"}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredApps.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium text-sm hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!opportunity) return;
                      setIsAIScoreLoading(true);
                      try {
                        const scores = await compareApplicants(
                          opportunity.title,
                          opportunity.description,
                          opportunity.requirements,
                          applications
                        );
                        setApplicantScores(scores);
                        setShowAIScoreModal(true);
                        if (triggerRules.some((r) => r.enabled)) {
                          await runAutomationRules(
                            applications,
                            triggerRules,
                            scores,
                            { silentIfNone: true }
                          );
                        }
                      } catch {
                        showToast("Failed to compare applicants with AI", "error");
                      } finally {
                        setIsAIScoreLoading(false);
                      }
                    }}
                    disabled={isAIScoreLoading || applications.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-medium text-sm hover:from-purple-700 hover:to-indigo-700 transition-colors disabled:opacity-50"
                  >
                    {isAIScoreLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    AI Compare
                  </button>
                </div>
              </div>

              {viewMode === "list" ? (
                <ApplicationList
                  filteredApps={filteredApps}
                  statusFilter={statusFilter}
                  setStatusFilter={setStatusFilter}
                  setSearchQuery={setSearchQuery}
                  initialSearch={searchQuery}
                  currentPage={currentPage}
                  totalApps={totalApps}
                  totalPages={totalPages}
                  showAIScoreModal={showAIScoreModal}
                  applicantScores={applicantScores}
                  onSelectApp={setSelectedApp}
                  onPageChange={fetchApplications}
                  isLoading={isLoading}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAll={handleToggleSelectAll}
                  onBulkAction={handleBulkAction}
                  onClearSelection={() => setSelectedIds([])}
                  isBulkUpdating={isBulkUpdating}
                  newAppsNoticeCount={newAppsNoticeCount}
                  onJumpToLatest={() => void fetchApplications(1)}
                />
              ) : (
                <ApplicationKanbanBoard
                  applications={filteredApps}
                  totalApps={totalApps}
                  isLoading={isLoading}
                  updatingAppId={updatingAppId}
                  showAIScoreModal={showAIScoreModal}
                  applicantScores={applicantScores}
                  notifyOnDrop={notifyOnDrop}
                  onToggleNotifyOnDrop={setNotifyOnDrop}
                  activeTriggerCount={triggerRules.filter((r) => r.enabled).length}
                  pendingTriggerMatchesCount={
                    findTriggeredMoves(applications, triggerRules, applicantScores).length
                  }
                  isRunningTriggers={isRunningTriggers}
                  onOpenTriggersModal={() => setShowTriggersModal(true)}
                  onRunTriggersNow={() =>
                    void runAutomationRules(applications, triggerRules, applicantScores)
                  }
                  wipLimits={wipLimits}
                  onSaveWipLimits={saveWipLimits}
                  onSelectApp={setSelectedApp}
                  onMoveStage={handleKanbanMoveStage}
                  onOpenFeedback={openFeedbackModal}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {selectedApp && !showFeedbackModal && (
        <ApplicationDetailModal
          app={selectedApp}
          onClose={() => setSelectedApp(null)}
          onUpdateStatus={(status) => openFeedbackModal(selectedApp, status)}
          isSending={isSendingFeedback}
        />
      )}

      {showFeedbackModal && selectedApp && (
        <FeedbackModal
          app={selectedApp}
          initialStatus={feedbackStatus}
          initialMessage={feedbackMessage}
          onSend={(status, message) => handleStatusUpdate(selectedApp.id, status, message)}
          onClose={() => {
            setShowFeedbackModal(false);
            setFeedbackMessage("");
          }}
          isSending={isSendingFeedback}
        />
      )}

      {showAIScoreModal && (
        <AIScoreModal
          scores={applicantScores}
          onClose={() => setShowAIScoreModal(false)}
        />
      )}

      {showTriggersModal && (
        <ApplicationTriggersModal
          rules={triggerRules}
          applications={applications}
          applicantScores={applicantScores}
          isRunningTriggers={isRunningTriggers}
          isAIScoreLoading={isAIScoreLoading}
          onSaveRules={saveTriggerRules}
          onRunTriggers={async (rulesOverride) => {
            await runAutomationRules(
              applications,
              rulesOverride || triggerRules,
              applicantScores
            );
          }}
          onRunAICompareAndTriggers={async (rulesOverride) => {
            if (!opportunity) return;
            setIsAIScoreLoading(true);
            try {
              const scores = await compareApplicants(
                opportunity.title,
                opportunity.description,
                opportunity.requirements,
                applications
              );
              setApplicantScores(scores);
              await runAutomationRules(
                applications,
                rulesOverride || triggerRules,
                scores
              );
            } catch {
              showToast("Failed to score applicants with AI", "error");
            } finally {
              setIsAIScoreLoading(false);
            }
          }}
          onClose={() => setShowTriggersModal(false)}
        />
      )}
    </div>
  );
}
