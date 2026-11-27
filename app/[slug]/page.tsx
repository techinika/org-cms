"use client";

import { useState, useEffect } from "react";
import { use } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  Briefcase,
  Loader2,
  Eye,
  Users,
  ShieldCheck,
} from "lucide-react";
import {
  FeaturedStartup,
  Event,
  Opportunity,
  EventRegistration,
  UserCompany,
} from "@/types/company";
import {
  getCompanyBySlug,
  isUserCompanyMember,
  getCompanyEvents,
  getCompanyOpportunities,
  getCompanyUsers,
  getOpportunityApplications,
  workerFetch,
} from "@/lib/worker";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import CompanyLogo from "@/components/ui/CompanyLogo";
import { getLatestApplicationFeedback } from "@/components/opportunities/shared";
import {
  DashboardRole,
  EventMetricSummary,
  OpportunityPipelineSummary,
  resolveDashboardRole,
  getDashboardRoleMeta,
  AdminCombinedSummaryStrip,
  EventsDashboardWidget,
  HiringPipelineWidget,
  MemberOverviewWidget,
} from "@/components/company/RoleDashboardWidgets";

async function loadEventSummaries(events: Event[]): Promise<EventMetricSummary[]> {
  const prioritized = [...events]
    .sort((a, b) => {
      const aPub = a.publish_status === "published" ? 1 : 0;
      const bPub = b.publish_status === "published" ? 1 : 0;
      if (aPub !== bPub) return bPub - aPub;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, 6);

  return Promise.all(
    prioritized.map(async (event) => {
      try {
        const res = await workerFetch(`/api/events/${event.id}/registrations`);
        if (!res.ok) {
          return {
            event,
            totalRegistrations: 0,
            confirmed: 0,
            checkedIn: 0,
            pendingApproval: 0,
          };
        }
        const regs = ((await res.json()) || []) as EventRegistration[];
        return {
          event,
          totalRegistrations: regs.length,
          confirmed: regs.filter((r) => r.status === "confirmed").length,
          checkedIn: regs.filter((r) => Boolean(r.checked_in)).length,
          pendingApproval: regs.filter(
            (r) => r.status === "pending_approval" || r.status === "pending_payment"
          ).length,
        };
      } catch {
        return {
          event,
          totalRegistrations: 0,
          confirmed: 0,
          checkedIn: 0,
          pendingApproval: 0,
        };
      }
    })
  );
}

async function loadPipelineSummaries(
  opportunities: Opportunity[]
): Promise<OpportunityPipelineSummary[]> {
  const prioritized = [...opportunities]
    .sort((a, b) => {
      const aOpen = (a.status || "").toLowerCase() === "open" ? 1 : 0;
      const bOpen = (b.status || "").toLowerCase() === "open" ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, 6);

  return Promise.all(
    prioritized.map(async (opportunity) => {
      const res = await getOpportunityApplications(opportunity.id, 1, 200);
      if (res.statusCounts) {
        return {
          opportunity,
          total: res.statusCounts.total,
          pending: res.statusCounts.pending,
          inReview: res.statusCounts.in_review,
          interview: res.statusCounts.interview_pending,
          hired: res.statusCounts.hired,
          rejected: res.statusCounts.rejected,
        };
      }

      let pending = 0;
      let inReview = 0;
      let interview = 0;
      let hired = 0;
      let rejected = 0;

      for (const app of res.data) {
        const status = getLatestApplicationFeedback(app.feedback)?.status || "pending";
        if (status === "pending") pending += 1;
        else if (status === "in_review") inReview += 1;
        else if (status === "interview_pending") interview += 1;
        else if (["hired", "started_job", "started_internship"].includes(status)) hired += 1;
        else if (["rejected", "not_proceeding", "quit"].includes(status)) rejected += 1;
      }

      return {
        opportunity,
        total: Math.max(res.total, res.data.length),
        pending,
        inReview,
        interview,
        hired,
        rejected,
      };
    })
  );
}

export default function CompanyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { user, isLoading: authLoading, isAdmin } = useAuth();
  const [company, setCompany] = useState<FeaturedStartup | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isMember, setIsMember] = useState<boolean | null>(null);
  const [rawRole, setRawRole] = useState<string | null>(null);
  const [dashboardRole, setDashboardRole] = useState<DashboardRole>("member");
  const [events, setEvents] = useState<Event[]>([]);
  const [eventSummaries, setEventSummaries] = useState<EventMetricSummary[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [pipelineSummaries, setPipelineSummaries] = useState<OpportunityPipelineSummary[]>([]);
  const [companyUsers, setCompanyUsers] = useState<UserCompany[]>([]);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    const currentUser = user;

    async function loadCompany() {
      const { data, error: companyErr } = await getCompanyBySlug(slug);
      if (cancelled) return;
      if (companyErr || !data) {
        setError("Company not found");
        setIsLoading(false);
        return;
      }
      setCompany(data);

      const effectiveIsAdmin = Boolean(isAdmin || currentUser.isAdmin);
      const { isMember: member, role } = await isUserCompanyMember(
        currentUser.id,
        data.id,
        effectiveIsAdmin
      );
      if (cancelled) return;
      setIsMember(member);
      if (!member) {
        setError("You are not a member of this company");
        setIsLoading(false);
        return;
      }

      const resolvedRole = resolveDashboardRole(role, effectiveIsAdmin);
      setRawRole(role);
      setDashboardRole(resolvedRole);

      if (resolvedRole === "events_manager") {
        const eventsRes = await getCompanyEvents(data.id);
        if (cancelled) return;
        setEvents(eventsRes.data);
        const summaries = await loadEventSummaries(eventsRes.data);
        if (cancelled) return;
        setEventSummaries(summaries);
      } else if (resolvedRole === "hiring_manager") {
        const oppsRes = await getCompanyOpportunities(data.id);
        if (cancelled) return;
        setOpportunities(oppsRes.data);
        const pipelines = await loadPipelineSummaries(oppsRes.data);
        if (cancelled) return;
        setPipelineSummaries(pipelines);
      } else if (resolvedRole === "admin") {
        const [eventsRes, oppsRes, usersRes] = await Promise.all([
          getCompanyEvents(data.id),
          getCompanyOpportunities(data.id),
          getCompanyUsers(data.id),
        ]);
        if (cancelled) return;
        setEvents(eventsRes.data);
        setOpportunities(oppsRes.data);
        setCompanyUsers(usersRes.data);

        const [evSummaries, oppPipelines] = await Promise.all([
          loadEventSummaries(eventsRes.data),
          loadPipelineSummaries(oppsRes.data),
        ]);
        if (cancelled) return;
        setEventSummaries(evSummaries);
        setPipelineSummaries(oppPipelines);
      } else {
        const [eventsRes, oppsRes] = await Promise.all([
          getCompanyEvents(data.id),
          getCompanyOpportunities(data.id),
        ]);
        if (cancelled) return;
        setEvents(eventsRes.data);
        setOpportunities(oppsRes.data);
      }

      setIsLoading(false);
    }

    loadCompany();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isAdmin, slug]);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <p className="text-gray-500 mb-4">{error || "Company not found"}</p>
        <Link href="/" className="text-[#3182ce] hover:underline">
          Go back home
        </Link>
      </div>
    );
  }

  if (isMember === false) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <p className="text-gray-500 mb-4">You are not a member of this company</p>
        <Link href="/" className="text-[#3182ce] hover:underline">
          Go back home
        </Link>
      </div>
    );
  }

  const roleMeta = getDashboardRoleMeta(dashboardRole, rawRole);
  const activeUsersCount = companyUsers.filter(
    (u) => u.status === "accepted" || u.status === "active"
  ).length;
  const pendingUsersCount = companyUsers.filter(
    (u) => u.status === "confirmation_pending"
  ).length;
  const openOppsCount = opportunities.filter(
    (o) => (o.status || "").toLowerCase() === "open"
  ).length;
  const publishedEventsCount = events.filter(
    (e) => e.publish_status === "published"
  ).length;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Breadcrumb items={[{ label: company?.name || "Company", href: `/${slug}` }]} />

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="h-16 md:h-20"></div>

          <div className="px-4 sm:px-6 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 -mt-8 sm:-mt-10 mb-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                <CompanyLogo company={company} size="lg" />
              </div>

              <div className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="pt-2 sm:pt-0">
                  <div className="flex flex-wrap items-center gap-2.5 mb-1">
                    <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                      {company.name}
                    </h1>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${roleMeta.badgeClasses}`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {roleMeta.label}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 line-clamp-5">{company.description}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-gray-500 mb-2">
              <div className="flex flex-wrap items-center gap-4">
                <span>Created: {new Date(company.created_at).toLocaleDateString()}</span>
                {company.updated_at && (
                  <span>Updated: {new Date(company.updated_at).toLocaleDateString()}</span>
                )}
              </div>
              {company.status === "published" && (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-xl font-medium text-sm bg-green-100 text-green-700">
                    <Eye className="w-4 h-4" />
                    Published
                  </span>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400">{roleMeta.description}</p>
          </div>
        </div>

        {/* Role-Based Dashboard Widgets */}
        <div className="mt-6 space-y-6">
          {dashboardRole === "admin" && (
            <>
              <AdminCombinedSummaryStrip
                slug={slug}
                events={events}
                eventSummaries={eventSummaries}
                opportunities={opportunities}
                pipelineSummaries={pipelineSummaries}
                activeUsersCount={activeUsersCount}
                pendingUsersCount={pendingUsersCount}
              />
              <EventsDashboardWidget
                slug={slug}
                events={events}
                eventSummaries={eventSummaries}
              />
              <HiringPipelineWidget
                slug={slug}
                opportunities={opportunities}
                pipelineSummaries={pipelineSummaries}
              />
            </>
          )}

          {dashboardRole === "events_manager" && (
            <EventsDashboardWidget
              slug={slug}
              events={events}
              eventSummaries={eventSummaries}
            />
          )}

          {dashboardRole === "hiring_manager" && (
            <HiringPipelineWidget
              slug={slug}
              opportunities={opportunities}
              pipelineSummaries={pipelineSummaries}
            />
          )}

          {dashboardRole === "member" && (
            <MemberOverviewWidget
              slug={slug}
              events={events}
              opportunities={opportunities}
            />
          )}
        </div>

        {/* Quick Navigation */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href={`/${slug}/profile`}
            className="bg-white rounded-2xl border border-gray-200 p-6 hover:border-[#3182ce]/30 hover:shadow-lg transition-all flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-[#3182ce]/10 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-6 h-6 text-[#3182ce]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Company Profile</h2>
              <p className="text-sm text-gray-500">Manage your company details</p>
            </div>
          </Link>

          <Link
            href={`/${slug}/users`}
            className="bg-white rounded-2xl border border-gray-200 p-6 hover:border-[#3182ce]/30 hover:shadow-lg transition-all flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-xl bg-[#3182ce]/10 flex items-center justify-center flex-shrink-0">
              <Users className="w-6 h-6 text-[#3182ce]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">Company Users</h2>
                {dashboardRole === "admin" && pendingUsersCount > 0 && (
                  <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-700">
                    {pendingUsersCount}
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">Manage team members</p>
            </div>
          </Link>

          <Link
            href={`/${slug}/events`}
            className={`bg-white rounded-2xl border p-6 hover:border-[#3182ce]/30 hover:shadow-lg transition-all flex items-center gap-4 ${
              dashboardRole === "events_manager" ? "border-blue-300 ring-1 ring-blue-100" : "border-gray-200"
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-[#3182ce]/10 flex items-center justify-center flex-shrink-0">
              <Calendar className="w-6 h-6 text-[#3182ce]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">Company Events</h2>
                {(dashboardRole === "events_manager" || dashboardRole === "admin" || dashboardRole === "member") && (
                  <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-blue-50 text-[#3182ce]">
                    {publishedEventsCount} live
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">Create and manage events</p>
            </div>
          </Link>

          <Link
            href={`/${slug}/opportunities`}
            className={`bg-white rounded-2xl border p-6 hover:border-[#3182ce]/30 hover:shadow-lg transition-all flex items-center gap-4 ${
              dashboardRole === "hiring_manager" ? "border-purple-300 ring-1 ring-purple-100" : "border-gray-200"
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-6 h-6 text-purple-600" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-gray-900">Company Opportunities</h2>
                {(dashboardRole === "hiring_manager" || dashboardRole === "admin" || dashboardRole === "member") && (
                  <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-purple-50 text-purple-700">
                    {openOppsCount} open
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500">Post jobs, tenders, grants</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

