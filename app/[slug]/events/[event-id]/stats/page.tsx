"use client";

import { useState, useEffect, use, useMemo } from "react";
import Link from "next/link";
import {
  BarChart3,
  Loader2,
  Users,
  Eye,
  CheckCheck,
  TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Event } from "@/types/company";
import { getEventById, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";

interface RegistrationStatItem {
  id: string;
  status: string;
  checked_in: boolean | null;
  created_at: string;
}

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventStatsPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const [event, setEvent] = useState<Event | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationStatItem[]>([]);
  const [stats, setStats] = useState({
    registrations: 0,
    views: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const [eventResult, statsRes, regRes] = await Promise.all([
        getEventById(eventId),
        workerFetch(`/api/events/${eventId}/stats`),
        workerFetch(`/api/events/${eventId}/registrations`),
      ]);
      if (cancelled) return;

      if (eventResult.error || !eventResult.data) {
        setError("Event not found");
        setIsLoading(false);
        return;
      }

      setEvent(eventResult.data);
      const statsData = statsRes.ok ? await statsRes.json() : { total_registrations: 0 };
      const regData: RegistrationStatItem[] = regRes.ok ? await regRes.json() : [];
      setRegistrations(regData || []);
      setStats({
        views: Number(eventResult.data.views) || 0,
        registrations: statsData.total_registrations ?? (regData?.length || 0),
      });
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, eventId]);

  const breakdown = useMemo(() => {
    const confirmed = registrations.filter((r) => r.status === "confirmed").length;
    const checkedIn = registrations.filter((r) => r.checked_in).length;
    const confirmedCheckedIn = registrations.filter(
      (r) => r.status === "confirmed" && r.checked_in
    ).length;
    const pending = registrations.filter(
      (r) => r.status === "pending_approval" || r.status === "pending_payment"
    ).length;
    const cancelled = registrations.filter((r) => r.status === "cancelled").length;
    const checkInRate =
      confirmed > 0 ? Math.round((confirmedCheckedIn / confirmed) * 100) : 0;
    const conversionRate =
      stats.views > 0 ? Math.round((stats.registrations / stats.views) * 100) : 0;

    return { confirmed, checkedIn, pending, cancelled, checkInRate, conversionRate };
  }, [registrations, stats.views, stats.registrations]);

  const dailySeries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const reg of registrations) {
      if (!reg.created_at) continue;
      const d = new Date(reg.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, count]) => ({
        date: new Date(`${key}T00:00:00`).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        registrations: count,
      }));
  }, [registrations]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">{error || "Event not found"}</p>
        <Link href={`/${slug}/events`} className="text-[#3182ce] hover:underline">
          Go back to events
        </Link>
      </div>
    );
  }

  const isPublished = event.publish_status === "published";
  const isExternal =
    event.registration_type === "external" ||
    (Boolean(event.external_link) && event.external_link !== "register");

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb
          items={[
            { label: "Events", href: `/${slug}/events` },
            { label: event.title || "Event", href: `/${slug}/events/${eventId}` },
            { label: "Statistics", href: `/${slug}/events/${eventId}/stats` },
          ]}
        />

        <EventSubNav
          slug={slug}
          eventId={eventId}
          isExternal={isExternal}
          isPublished={isPublished}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <BarChart3 className="w-6 h-6 text-indigo-600" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-gray-900">Statistics</h1>
              <p className="text-sm text-gray-500 truncate">{event.title}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Eye className="w-4 h-4" />
              <span className="text-xs">Total Views</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.views.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Users className="w-4 h-4" />
              <span className="text-xs">Registrations</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.registrations}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 text-blue-600 mb-1">
              <CheckCheck className="w-4 h-4" />
              <span className="text-xs">Check-in Rate</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{breakdown.checkInRate}%</p>
            <p className="text-xs text-gray-400 mt-0.5">{breakdown.checkedIn} checked in</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 text-indigo-600 mb-1">
              <TrendingUp className="w-4 h-4" />
              <span className="text-xs">Conversion</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{breakdown.conversionRate}%</p>
            <p className="text-xs text-gray-400 mt-0.5">Views to RSVP</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Registration Status Breakdown
              </h2>
              <p className="text-xs text-gray-500">Live counts across all attendee records</p>
            </div>
            {!isExternal && (
              <Link
                href={`/${slug}/events/${eventId}/registrations`}
                className="text-sm text-[#3182ce] hover:underline font-medium"
              >
                Manage RSVPs &rarr;
              </Link>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="p-3 bg-green-50 rounded-xl">
              <p className="text-xs text-green-700 font-medium">Confirmed</p>
              <p className="text-xl font-bold text-gray-900 mt-0.5">{breakdown.confirmed}</p>
            </div>
            <div className="p-3 bg-yellow-50 rounded-xl">
              <p className="text-xs text-yellow-700 font-medium">Pending</p>
              <p className="text-xl font-bold text-gray-900 mt-0.5">{breakdown.pending}</p>
            </div>
            <div className="p-3 bg-red-50 rounded-xl">
              <p className="text-xs text-red-700 font-medium">Cancelled</p>
              <p className="text-xl font-bold text-gray-900 mt-0.5">{breakdown.cancelled}</p>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-xl">
              No daily registration data yet
            </div>
          ) : (
            <div className="w-full h-56 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(49, 130, 206, 0.08)" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="registrations"
                    name="Registrations"
                    fill="#3182ce"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}