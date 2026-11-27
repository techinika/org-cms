"use client";

import { useState, useEffect, useMemo } from "react";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Loader2,
  Trash2,
  ExternalLink,
  MousePointerClick,
  Users,
  Pencil,
  ArrowRight,
  Copy,
  TrendingUp,
  UserCheck,
  Eye,
} from "lucide-react";
import { Opportunity, Application } from "@/types/company";
import {
  getOpportunityById,
  getOpportunityApplications,
  workerFetch,
  ApplicationStatusCounts,
} from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";
import { getLatestApplicationFeedback } from "@/components/opportunities/shared";

interface ApplicationSummary {
  total: number;
  pending: number;
  inReview: number;
  interview: number;
  hired: number;
  loaded: boolean;
}

function summarizeApplications(
  apps: Application[],
  total: number,
  statusCounts?: ApplicationStatusCounts
): ApplicationSummary {
  if (statusCounts) {
    return {
      total: statusCounts.total,
      pending: statusCounts.pending,
      inReview: statusCounts.in_review,
      interview: statusCounts.interview_pending,
      hired: statusCounts.hired,
      loaded: true,
    };
  }

  let pending = 0;
  let inReview = 0;
  let interview = 0;
  let hired = 0;

  for (const app of apps) {
    const status = getLatestApplicationFeedback(app.feedback)?.status || "pending";
    if (status === "pending") pending += 1;
    else if (status === "in_review") inReview += 1;
    else if (status === "interview_pending") interview += 1;
    else if (["hired", "started_job", "started_internship"].includes(status)) hired += 1;
  }

  return {
    total: Math.max(total, apps.length),
    pending,
    inReview,
    interview,
    hired,
    loaded: true,
  };
}

function formatPercentage(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function getStatusBadgeClasses(status?: string | null): string {
  const normalized = (status || "draft").toLowerCase();
  if (normalized === "open" || normalized === "published") {
    return "bg-green-100 text-green-700";
  }
  if (normalized === "closed") {
    return "bg-red-100 text-red-700";
  }
  return "bg-gray-100 text-gray-600";
}

export default function OpportunityPage({
  params,
}: {
  params: Promise<{ slug: string; "opp-id": string }>;
}) {
  const { slug, "opp-id": oppId } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [appSummary, setAppSummary] = useState<ApplicationSummary>({
    total: 0,
    pending: 0,
    inReview: 0,
    interview: 0,
    hired: 0,
    loaded: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.replace(getAuthRedirectUrl());
        return;
      }
      setIsLoading(true);
      const [oppRes, appsRes] = await Promise.all([
        getOpportunityById(oppId),
        getOpportunityApplications(oppId, 1, 200),
      ]);
      if (cancelled) return;
      if (oppRes.error || !oppRes.data) {
        setError("Opportunity not found");
      } else {
        setOpportunity(oppRes.data);
        if (!appsRes.error) {
          setAppSummary(
            summarizeApplications(appsRes.data, appsRes.total, appsRes.statusCounts)
          );
        }
      }
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, oppId]);

  const metrics = useMemo(() => {
    const views = opportunity?.views || 0;
    const clicks = opportunity?.external_link_clicks || 0;
    const isExternal = Boolean(
      opportunity?.application_link && opportunity.application_link !== "apply"
    );
    const totalApps = appSummary.total;
    const reviewAndInterviewCount = appSummary.inReview + appSummary.interview;
    const reviewInterviewRate =
      totalApps > 0 ? (reviewAndInterviewCount / totalApps) * 100 : 0;

    let conversionRate = 0;
    let conversionDetail = "No views recorded yet";

    if (views > 0) {
      if (isExternal && totalApps === 0 && clicks > 0) {
        conversionRate = (clicks / views) * 100;
        conversionDetail = `${clicks} of ${views.toLocaleString()} views clicked`;
      } else {
        conversionRate = (totalApps / views) * 100;
        conversionDetail = `${totalApps} of ${views.toLocaleString()} views applied`;
      }
    } else if (totalApps > 0) {
      conversionDetail = `${totalApps} applied (0 views tracked)`;
    }

    return {
      views,
      totalApps,
      pending: appSummary.pending,
      hired: appSummary.hired,
      inReview: appSummary.inReview,
      interview: appSummary.interview,
      reviewAndInterviewCount,
      reviewInterviewRate,
      conversionRate,
      conversionDetail,
    };
  }, [opportunity, appSummary]);

  const handleApplicationLinkClick = async () => {
    if (opportunity?.application_link && opportunity.application_link !== "apply") {
      const res = await workerFetch(`/api/opportunities/${oppId}/click`, { method: "POST" });
      if (res.ok) {
        setOpportunity((prev) =>
          prev
            ? {
                ...prev,
                external_link_clicks: (prev.external_link_clicks || 0) + 1,
              }
            : null
        );
      }
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    const res = await workerFetch(`/api/opportunities/${oppId}`, { method: "DELETE" });
    setIsDeleting(false);
    setShowDeleteModal(false);
    if (!res.ok) {
      showToast("Failed to delete opportunity", "error");
      return;
    }
    showToast("Opportunity deleted successfully", "success");
    router.push(`/${slug}/opportunities`);
  };

  const handleDuplicate = async () => {
    if (!opportunity || isDuplicating) return;
    setIsDuplicating(true);
    try {
      const duplicateTitle = `${opportunity.title} (Copy)`;
      const baseSlug = duplicateTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const duplicateSlug = `${baseSlug || "opportunity"}-${Date.now().toString(36)}`;

      const res = await workerFetch("/api/opportunities", {
        method: "POST",
        body: JSON.stringify({
          title: duplicateTitle,
          slug: duplicateSlug,
          description: opportunity.description,
          full_description: opportunity.full_description,
          requirements: opportunity.requirements,
          benefits: opportunity.benefits,
          type: opportunity.type,
          organization: opportunity.organization,
          company_id: opportunity.company_id,
          location: opportunity.location,
          salary: opportunity.salary,
          application_link: opportunity.application_link,
          application_method: opportunity.application_method || "dashboard",
          contact_email: opportunity.contact_email,
          tags: opportunity.tags,
          seo_description: opportunity.seo_description,
          lang: opportunity.lang,
          hints: opportunity.hints,
          work_mode: opportunity.work_mode,
          employment_type: opportunity.employment_type,
          country: opportunity.country,
          application_type: opportunity.application_type,
          status: "Draft",
          featured: false,
          expires_at: null,
          views: 0,
          external_link_clicks: 0,
        }),
      });

      if (!res.ok) {
        showToast("Failed to duplicate opportunity", "error");
        setIsDuplicating(false);
        return;
      }

      const created = (await res.json().catch(() => null)) as Opportunity | null;
      showToast("Draft copy created — set a new deadline when ready", "success");
      if (created?.id) {
        router.push(`/${slug}/opportunities/${created.id}/edit`);
      } else {
        router.push(`/${slug}/opportunities`);
      }
    } catch {
      showToast("Failed to duplicate opportunity", "error");
      setIsDuplicating(false);
    }
  };

  if (isLoading && !opportunity) {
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

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Breadcrumb
          items={[
            { label: "Opportunities", href: `/${slug}/opportunities` },
            {
              label: opportunity.title || "Opportunity",
              href: `/${slug}/opportunities/${oppId}`,
            },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden mb-6">
          <div className="px-5 sm:px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 flex-shrink-0">
              <span
                className={`px-3 py-1.5 rounded-full text-sm font-medium ${getStatusBadgeClasses(
                  opportunity.status
                )}`}
              >
                {opportunity.status || "Draft"}
              </span>
              <button
                type="button"
                onClick={() => void handleDuplicate()}
                disabled={isDuplicating || isDeleting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors disabled:opacity-50"
              >
                {isDuplicating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {isDuplicating ? "Duplicating..." : "Duplicate"}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                disabled={isDeleting || isDuplicating}
                aria-label="Delete opportunity"
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors disabled:opacity-50"
              >
                {isDeleting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Trash2 className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {opportunity.application_link && opportunity.application_link !== "apply" && (
              <div className="mb-6 p-4 bg-purple-50 rounded-xl border border-purple-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <MousePointerClick className="w-5 h-5 text-purple-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-purple-900">
                        Application Link Clicks
                      </p>
                      <p className="text-xs text-purple-600">
                        Track how many people clicked the application link
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right pl-8 sm:pl-0">
                    <p className="text-2xl font-bold text-purple-900">
                      {opportunity.external_link_clicks || 0}
                    </p>
                    <p className="text-xs text-purple-600">total clicks</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 min-w-0">
                  <ExternalLink className="w-4 h-4 text-purple-600 flex-shrink-0" />
                  <a
                    href={opportunity.application_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleApplicationLinkClick}
                    className="text-sm text-purple-700 hover:text-purple-900 hover:underline break-all"
                  >
                    {opportunity.application_link}
                  </a>
                </div>
              </div>
            )}

            <div className="mb-6 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-gray-900">Pipeline Summary</h2>
                <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                  <Eye className="w-3.5 h-3.5 text-gray-400" />
                  {metrics.views.toLocaleString()} total views
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white rounded-xl border border-gray-200 p-3.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-gray-500">Total Applications</span>
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
                      <Users className="w-3.5 h-3.5 text-[#3182ce]" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums">
                    {appSummary.loaded ? metrics.totalApps.toLocaleString() : "—"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {!appSummary.loaded
                      ? "Application stats unavailable"
                      : metrics.totalApps > 0
                        ? `${metrics.pending} pending · ${metrics.hired} hired`
                        : "Awaiting first applicant"}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-3.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-gray-500">Conversion Rate</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 tabular-nums">
                    {appSummary.loaded ? formatPercentage(metrics.conversionRate) : "—"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1 truncate" title={metrics.conversionDetail}>
                    {appSummary.loaded ? metrics.conversionDetail : "Unable to calculate"}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-3.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-gray-500">
                      In Review / Interview
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-purple-50 flex items-center justify-center">
                      <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-2xl font-bold text-gray-900 tabular-nums">
                      {appSummary.loaded ? formatPercentage(metrics.reviewInterviewRate) : "—"}
                    </p>
                    {appSummary.loaded && metrics.totalApps > 0 && (
                      <span className="text-xs text-gray-400 tabular-nums">
                        ({metrics.reviewAndInterviewCount}/{metrics.totalApps})
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-600 rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, metrics.reviewInterviewRate))}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1.5">
                    {appSummary.loaded
                      ? `${metrics.inReview} in review · ${metrics.interview} interview`
                      : "Stage breakdown unavailable"}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Link
                href={`/${slug}/opportunities/${oppId}/applications`}
                className="p-5 rounded-xl border border-gray-200 hover:border-[#3182ce] hover:bg-[#3182ce]/5 transition-colors group"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 group-hover:text-[#3182ce] transition-colors">
                      Applications
                    </p>
                    <p className="text-sm text-gray-500">
                      Manage incoming applications, update statuses, send feedback
                    </p>
                  </div>
                </div>
                <div className="flex items-center text-sm text-[#3182ce] font-medium">
                  View Applications
                  <ArrowRight className="w-4 h-4 ml-1" />
                </div>
              </Link>

              <Link
                href={`/${slug}/opportunities/${oppId}/edit`}
                className="p-5 rounded-xl border border-gray-200 hover:border-[#3182ce] hover:bg-[#3182ce]/5 transition-colors group"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Pencil className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 group-hover:text-[#3182ce] transition-colors">
                      Edit Opportunity
                    </p>
                    <p className="text-sm text-gray-500">
                      Update details, description, requirements, and settings
                    </p>
                  </div>
                </div>
                <div className="flex items-center text-sm text-[#3182ce] font-medium">
                  Edit Details
                  <ArrowRight className="w-4 h-4 ml-1" />
                </div>
              </Link>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Opportunity Details</h2>
          <dl className="grid sm:grid-cols-2 gap-4">
            <div>
              <dt className="text-sm text-gray-500">Type</dt>
              <dd className="text-sm font-medium text-gray-900">{opportunity.type}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Location</dt>
              <dd className="text-sm font-medium text-gray-900">
                {opportunity.location || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Work Mode</dt>
              <dd className="text-sm font-medium text-gray-900">
                {opportunity.work_mode || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-gray-500">Employment Type</dt>
              <dd className="text-sm font-medium text-gray-900">
                {opportunity.employment_type || "—"}
              </dd>
            </div>
            {opportunity.salary && (
              <div>
                <dt className="text-sm text-gray-500">Salary</dt>
                <dd className="text-sm font-medium text-gray-900">{opportunity.salary}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-gray-500">Status</dt>
              <dd className="text-sm font-medium">
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClasses(
                    opportunity.status
                  )}`}
                >
                  {opportunity.status || "Draft"}
                </span>
              </dd>
            </div>
            {opportunity.expires_at && (
              <div>
                <dt className="text-sm text-gray-500">Deadline</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {new Date(opportunity.expires_at).toLocaleDateString()}
                </dd>
              </div>
            )}
            {opportunity.application_link && (
              <div className="min-w-0">
                <dt className="text-sm text-gray-500">Application Link</dt>
                <dd className="text-sm font-medium text-[#3182ce] break-all">
                  {opportunity.application_link === "apply"
                    ? "Internal Form"
                    : opportunity.application_link}
                </dd>
              </div>
            )}
            {opportunity.application_method && (
              <div>
                <dt className="text-sm text-gray-500">Applications</dt>
                <dd className="text-sm font-medium text-gray-900">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      opportunity.application_method === "email"
                        ? "bg-purple-100 text-purple-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {opportunity.application_method === "email" ? "Via Email" : "Dashboard"}
                  </span>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {showDeleteModal && (
        <ConfirmationModal
          isOpen={showDeleteModal}
          title="Delete Opportunity"
          message={`Are you sure you want to delete "${opportunity.title}"? This action cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}
    </div>
  );
}
