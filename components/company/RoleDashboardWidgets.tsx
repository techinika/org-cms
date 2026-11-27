"use client";

import Link from "next/link";
import {
  Calendar,
  Briefcase,
  Users,
  CheckCircle2,
  Clock,
  TrendingUp,
  ArrowRight,
  Eye,
  UserCheck,
  Sparkles,
  MapPin,
} from "lucide-react";
import { Event, Opportunity } from "@/types/company";

export type DashboardRole = "admin" | "events_manager" | "hiring_manager" | "member";

export interface EventMetricSummary {
  event: Event;
  totalRegistrations: number;
  confirmed: number;
  checkedIn: number;
  pendingApproval: number;
}

export interface OpportunityPipelineSummary {
  opportunity: Opportunity;
  total: number;
  pending: number;
  inReview: number;
  interview: number;
  hired: number;
  rejected: number;
}

export function resolveDashboardRole(
  companyRole: string | null | undefined,
  isGlobalAdmin?: boolean
): DashboardRole {
  const normalized = (companyRole || "").trim().toLowerCase().replace(/\s+/g, "_");
  if (normalized === "events_manager") {
    return "events_manager";
  }
  if (normalized === "opportunities_manager" || normalized === "hiring_manager") {
    return "hiring_manager";
  }
  if (normalized === "creator" || normalized === "manager" || normalized === "admin") {
    return "admin";
  }
  if (isGlobalAdmin) {
    return "admin";
  }
  return "member";
}

export function getDashboardRoleMeta(
  dashboardRole: DashboardRole,
  rawRole?: string | null
): {
  label: string;
  description: string;
  badgeClasses: string;
} {
  const normalized = (rawRole || "").trim().toLowerCase().replace(/\s+/g, "_");
  switch (dashboardRole) {
    case "events_manager":
      return {
        label: "Events Manager",
        description: "Focused view of event attendance, registrations, and upcoming schedule.",
        badgeClasses: "bg-blue-50 text-[#3182ce] border-blue-200",
      };
    case "hiring_manager":
      return {
        label: "Hiring Manager",
        description: "Focused view of active opportunity pipelines and candidate progression.",
        badgeClasses: "bg-purple-50 text-purple-700 border-purple-200",
      };
    case "admin":
      return {
        label: normalized === "creator" ? "Admin · Creator" : "Admin",
        description: "Combined summary across events, hiring pipelines, and team management.",
        badgeClasses: "bg-indigo-50 text-indigo-700 border-indigo-200",
      };
    default:
      return {
        label: "Team Member",
        description: "Workspace overview of upcoming company events and open opportunities.",
        badgeClasses: "bg-gray-100 text-gray-700 border-gray-200",
      };
  }
}

function formatPct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

export function AdminCombinedSummaryStrip({
  slug,
  events,
  eventSummaries,
  opportunities,
  pipelineSummaries,
  activeUsersCount,
  pendingUsersCount,
}: {
  slug: string;
  events: Event[];
  eventSummaries: EventMetricSummary[];
  opportunities: Opportunity[];
  pipelineSummaries: OpportunityPipelineSummary[];
  activeUsersCount: number;
  pendingUsersCount: number;
}) {
  const publishedEvents = events.filter((e) => e.publish_status === "published").length;
  const upcomingEvents = events.filter(
    (e) => e.status === "Upcoming" || e.status === "Happening"
  ).length;
  const totalRegistrations = eventSummaries.reduce((sum, s) => sum + s.totalRegistrations, 0);
  const totalCheckedIn = eventSummaries.reduce((sum, s) => sum + s.checkedIn, 0);

  const openOpps = opportunities.filter((o) => (o.status || "").toLowerCase() === "open").length;
  const totalApplicants = pipelineSummaries.reduce((sum, p) => sum + p.total, 0);
  const activeStageCandidates = pipelineSummaries.reduce(
    (sum, p) => sum + p.inReview + p.interview,
    0
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-gray-900">Executive Summary</h2>
            <p className="text-xs text-gray-500">Combined performance across events, hiring, and team</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href={`/${slug}/events`}
          className="rounded-xl border border-gray-200 bg-gray-50/60 hover:bg-blue-50/40 hover:border-[#3182ce]/30 transition-colors p-4"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-gray-500">Published Events</span>
            <Calendar className="w-4 h-4 text-[#3182ce]" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{publishedEvents}</p>
          <p className="text-xs text-gray-500 mt-1">
            {upcomingEvents} upcoming · {events.length} total
          </p>
        </Link>

        <Link
          href={`/${slug}/events`}
          className="rounded-xl border border-gray-200 bg-gray-50/60 hover:bg-blue-50/40 hover:border-[#3182ce]/30 transition-colors p-4"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-gray-500">Event Registrations</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{totalRegistrations}</p>
          <p className="text-xs text-gray-500 mt-1">
            {totalCheckedIn} checked in across active events
          </p>
        </Link>

        <Link
          href={`/${slug}/opportunities`}
          className="rounded-xl border border-gray-200 bg-gray-50/60 hover:bg-purple-50/40 hover:border-purple-300 transition-colors p-4"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-gray-500">Active Pipelines</span>
            <Briefcase className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{openOpps}</p>
          <p className="text-xs text-gray-500 mt-1">
            {totalApplicants} applicants · {activeStageCandidates} in review/interview
          </p>
        </Link>

        <Link
          href={`/${slug}/users`}
          className="rounded-xl border border-gray-200 bg-gray-50/60 hover:bg-gray-100/70 hover:border-gray-300 transition-colors p-4"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-gray-500">Team Members</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{activeUsersCount}</p>
          <p
            className={`text-xs mt-1 ${
              pendingUsersCount > 0 ? "text-amber-600 font-medium" : "text-gray-500"
            }`}
          >
            {pendingUsersCount > 0
              ? `${pendingUsersCount} pending request${pendingUsersCount === 1 ? "" : "s"}`
              : "No pending join requests"}
          </p>
        </Link>
      </div>
    </div>
  );
}

export function EventsDashboardWidget({
  slug,
  events,
  eventSummaries,
}: {
  slug: string;
  events: Event[];
  eventSummaries: EventMetricSummary[];
}) {
  const publishedCount = events.filter((e) => e.publish_status === "published").length;
  const draftCount = events.length - publishedCount;
  const upcomingEvents = events.filter(
    (e) => e.status === "Upcoming" || e.status === "Happening"
  );
  const totalViews = events.reduce((sum, e) => sum + (e.views || 0), 0);

  const summaryByEventId = new Map(eventSummaries.map((s) => [s.event.id, s]));
  const totalRegistrations = eventSummaries.reduce((sum, s) => sum + s.totalRegistrations, 0);
  const totalConfirmed = eventSummaries.reduce((sum, s) => sum + s.confirmed, 0);
  const totalCheckedIn = eventSummaries.reduce((sum, s) => sum + s.checkedIn, 0);
  const totalPendingApproval = eventSummaries.reduce((sum, s) => sum + s.pendingApproval, 0);
  const checkInRate = formatPct(totalCheckedIn, totalConfirmed);

  const nextEventWithDate = [...upcomingEvents]
    .filter((e) => Boolean(e.start_date))
    .sort((a, b) => new Date(a.start_date!).getTime() - new Date(b.start_date!).getTime())[0];

  const featuredEvents = [...events]
    .sort((a, b) => {
      const aUpcoming = a.status === "Upcoming" || a.status === "Happening" ? 1 : 0;
      const bUpcoming = b.status === "Upcoming" || b.status === "Happening" ? 1 : 0;
      if (aUpcoming !== bUpcoming) return bUpcoming - aUpcoming;
      const aPub = a.publish_status === "published" ? 1 : 0;
      const bPub = b.publish_status === "published" ? 1 : 0;
      if (aPub !== bPub) return bPub - aPub;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, 4);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
            <Calendar className="w-5 h-5 text-[#3182ce]" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Events Performance</h2>
            <p className="text-xs sm:text-sm text-gray-500">
              Registrations, check-in progress, and upcoming schedule
            </p>
          </div>
        </div>
        <Link
          href={`/${slug}/events`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3182ce] hover:underline"
        >
          Manage Events
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Published Events</span>
            <Calendar className="w-3.5 h-3.5 text-[#3182ce]" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{publishedCount}</p>
          <p className="text-xs text-gray-500 mt-1">{draftCount} draft{draftCount === 1 ? "" : "s"}</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Upcoming Events</span>
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{upcomingEvents.length}</p>
          <p className="text-xs text-gray-500 mt-1 truncate">
            {nextEventWithDate?.start_date
              ? `Next: ${new Date(nextEventWithDate.start_date).toLocaleDateString()}`
              : "No dated events"}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Registrations</span>
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{totalRegistrations}</p>
          <p className="text-xs text-gray-500 mt-1">
            {totalConfirmed > 0
              ? `${checkInRate}% checked in (${totalCheckedIn}/${totalConfirmed})`
              : "No confirmed attendees"}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Total Views</span>
            <Eye className="w-3.5 h-3.5 text-gray-500" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">
            {totalViews.toLocaleString()}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {totalPendingApproval > 0
              ? `${totalPendingApproval} awaiting approval`
              : "All registrations reviewed"}
          </p>
        </div>
      </div>

      {featuredEvents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center">
          <p className="text-sm text-gray-500 mb-3">No events created yet.</p>
          <Link
            href={`/${slug}/events`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2b6cb0] rounded-xl transition-colors"
          >
            Create First Event
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 overflow-hidden">
          {featuredEvents.map((event) => {
            const metric = summaryByEventId.get(event.id);
            const isPublished = event.publish_status === "published";
            const targetHref = isPublished
              ? `/${slug}/events/${event.id}/registrations`
              : `/${slug}/events/${event.id}/review`;
            const eventCheckInPct = metric
              ? formatPct(metric.checkedIn, metric.confirmed)
              : 0;

            return (
              <Link
                key={event.id}
                href={targetHref}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-medium text-gray-900 truncate">{event.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        isPublished
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {isPublished ? "Published" : "Draft"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-[#3182ce]">
                      {event.format}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    {event.start_date && (
                      <span>{new Date(event.start_date).toLocaleDateString()}</span>
                    )}
                    {event.location && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3" />
                        {event.location}
                      </span>
                    )}
                    <span>{(event.views || 0).toLocaleString()} views</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 flex-shrink-0">
                  {metric ? (
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold text-gray-900 tabular-nums">
                        {metric.totalRegistrations} registration
                        {metric.totalRegistrations === 1 ? "" : "s"}
                      </p>
                      <p className="text-xs text-gray-500 tabular-nums">
                        {metric.confirmed > 0
                          ? `${eventCheckInPct}% checked in`
                          : `${metric.pendingApproval} pending`}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">Open event</span>
                  )}
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function HiringPipelineWidget({
  slug,
  opportunities,
  pipelineSummaries,
}: {
  slug: string;
  opportunities: Opportunity[];
  pipelineSummaries: OpportunityPipelineSummary[];
}) {
  const openCount = opportunities.filter((o) => (o.status || "").toLowerCase() === "open").length;
  const draftCount = opportunities.filter(
    (o) => (o.status || "draft").toLowerCase() === "draft"
  ).length;
  const closedCount = opportunities.length - openCount - draftCount;
  const totalViews = opportunities.reduce((sum, o) => sum + (o.views || 0), 0);

  const summaryByOppId = new Map(pipelineSummaries.map((p) => [p.opportunity.id, p]));
  const totalApplicants = pipelineSummaries.reduce((sum, p) => sum + p.total, 0);
  const totalPending = pipelineSummaries.reduce((sum, p) => sum + p.pending, 0);
  const totalInReview = pipelineSummaries.reduce((sum, p) => sum + p.inReview, 0);
  const totalInterview = pipelineSummaries.reduce((sum, p) => sum + p.interview, 0);
  const totalHired = pipelineSummaries.reduce((sum, p) => sum + p.hired, 0);
  const reviewInterviewCount = totalInReview + totalInterview;
  const reviewInterviewPct = formatPct(reviewInterviewCount, totalApplicants);

  const prioritizedOpps = [...opportunities]
    .sort((a, b) => {
      const aOpen = (a.status || "").toLowerCase() === "open" ? 1 : 0;
      const bOpen = (b.status || "").toLowerCase() === "open" ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, 4);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
            <Briefcase className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Active Opportunity Pipelines</h2>
            <p className="text-xs sm:text-sm text-gray-500">
              Candidate progression across open jobs, tenders, and grants
            </p>
          </div>
        </div>
        <Link
          href={`/${slug}/opportunities`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-600 hover:underline"
        >
          Manage Opportunities
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Active Listings</span>
            <Briefcase className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{openCount}</p>
          <p className="text-xs text-gray-500 mt-1">
            {draftCount} draft · {closedCount} closed
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Total Applicants</span>
            <Users className="w-3.5 h-3.5 text-[#3182ce]" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{totalApplicants}</p>
          <p className="text-xs text-gray-500 mt-1">{totalPending} pending initial review</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">In Review / Interview</span>
            <TrendingUp className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">
            {reviewInterviewCount}
            <span className="ml-1.5 text-xs font-medium text-gray-500">
              ({reviewInterviewPct}%)
            </span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {totalInReview} review · {totalInterview} interview
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Hired</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums">{totalHired}</p>
          <p className="text-xs text-gray-500 mt-1">
            {totalViews.toLocaleString()} total listing views
          </p>
        </div>
      </div>

      {prioritizedOpps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center">
          <p className="text-sm text-gray-500 mb-3">No opportunities posted yet.</p>
          <Link
            href={`/${slug}/opportunities`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-colors"
          >
            Post First Opportunity
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 overflow-hidden">
          {prioritizedOpps.map((opp) => {
            const pipeline = summaryByOppId.get(opp.id);
            const normalizedStatus = (opp.status || "draft").toLowerCase();
            const statusClasses =
              normalizedStatus === "open"
                ? "bg-green-100 text-green-700"
                : normalizedStatus === "closed"
                  ? "bg-red-100 text-red-700"
                  : "bg-gray-100 text-gray-600";
            const total = pipeline?.total || 0;
            const pendingPct = total > 0 ? ((pipeline?.pending || 0) / total) * 100 : 0;
            const reviewPct = total > 0 ? ((pipeline?.inReview || 0) / total) * 100 : 0;
            const interviewPct = total > 0 ? ((pipeline?.interview || 0) / total) * 100 : 0;
            const hiredPct = total > 0 ? ((pipeline?.hired || 0) / total) * 100 : 0;

            return (
              <Link
                key={opp.id}
                href={`/${slug}/opportunities/${opp.id}/applications`}
                className="block p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-gray-900 truncate">{opp.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusClasses}`}>
                        {opp.status || "Draft"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700">
                        {opp.type}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {opp.location || "Remote"} · {(opp.views || 0).toLocaleString()} views
                      {opp.expires_at
                        ? ` · Closes ${new Date(opp.expires_at).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 flex-shrink-0 tabular-nums">
                    <span>
                      {total} applicant{total === 1 ? "" : "s"}
                    </span>
                    <ArrowRight className="w-4 h-4 text-gray-400" />
                  </div>
                </div>

                {pipeline && (
                  <div>
                    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden flex">
                      {pendingPct > 0 && (
                        <div className="bg-yellow-400 h-full" style={{ width: `${pendingPct}%` }} />
                      )}
                      {reviewPct > 0 && (
                        <div className="bg-blue-500 h-full" style={{ width: `${reviewPct}%` }} />
                      )}
                      {interviewPct > 0 && (
                        <div
                          className="bg-purple-500 h-full"
                          style={{ width: `${interviewPct}%` }}
                        />
                      )}
                      {hiredPct > 0 && (
                        <div className="bg-emerald-500 h-full" style={{ width: `${hiredPct}%` }} />
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-gray-500 tabular-nums">
                      <span>Pending: {pipeline.pending}</span>
                      <span>In Review: {pipeline.inReview}</span>
                      <span>Interview: {pipeline.interview}</span>
                      <span>Hired: {pipeline.hired}</span>
                    </div>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MemberOverviewWidget({
  slug,
  events,
  opportunities,
}: {
  slug: string;
  events: Event[];
  opportunities: Opportunity[];
}) {
  const upcomingEvents = events.filter(
    (e) => e.publish_status === "published" && (e.status === "Upcoming" || e.status === "Happening")
  );
  const openOpps = opportunities.filter((o) => (o.status || "").toLowerCase() === "open");

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
      <h2 className="text-base font-semibold text-gray-900 mb-3">Workspace Activity</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href={`/${slug}/events`}
          className="rounded-xl border border-gray-200 p-4 hover:border-[#3182ce]/40 hover:bg-blue-50/30 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-xs font-medium text-gray-500">Upcoming Published Events</p>
            <p className="text-2xl font-bold text-gray-900 tabular-nums mt-0.5">
              {upcomingEvents.length}
            </p>
          </div>
          <Calendar className="w-6 h-6 text-[#3182ce]" />
        </Link>
        <Link
          href={`/${slug}/opportunities`}
          className="rounded-xl border border-gray-200 p-4 hover:border-purple-300 hover:bg-purple-50/30 transition-colors flex items-center justify-between"
        >
          <div>
            <p className="text-xs font-medium text-gray-500">Open Opportunities</p>
            <p className="text-2xl font-bold text-gray-900 tabular-nums mt-0.5">
              {openOpps.length}
            </p>
          </div>
          <Briefcase className="w-6 h-6 text-purple-600" />
        </Link>
      </div>
    </div>
  );
}
