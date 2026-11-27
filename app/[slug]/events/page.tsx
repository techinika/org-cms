"use client";

import { useState, useEffect, useMemo } from "react";
import { use } from "react";
import Link from "next/link";
import { FeaturedStartup, Event } from "@/types/company";
import {
  getCompanyBySlug,
  getCompanyEvents,
  workerFetch,
  isUserCompanyMember,
} from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import { EventCard, EventEmptyState } from "@/components/events/EventCard";
import { Loader2, Plus, Search, Calendar } from "lucide-react";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";

export default function CompanyEventsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { showToast } = useToast();
  const [company, setCompany] = useState<FeaturedStartup | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ open: boolean; event: Event | null }>({
    open: false,
    event: null,
  });
  const [isMember, setIsMember] = useState<boolean | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [publishFilter, setPublishFilter] = useState("all");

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
      const { data: companyData, error: companyError } = await getCompanyBySlug(slug);
      if (cancelled) return;
      if (companyError || !companyData) {
        setError("Company not found");
        setIsLoading(false);
        return;
      }
      setCompany(companyData);

      const { isMember: member } = await isUserCompanyMember(
        authResult.user.id,
        companyData.id,
        authResult.isAdmin
      );
      if (cancelled) return;
      setIsMember(member);
      if (!member) {
        setError("You are not a member of this company");
        setIsLoading(false);
        return;
      }

      const { data: eventsData } = await getCompanyEvents(companyData.id);
      if (cancelled) return;
      setEvents(eventsData || []);
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete.event) return;
    const targetId = confirmDelete.event.id;
    setDeletingId(targetId);
    const res = await workerFetch(`/api/events/${targetId}`, { method: "DELETE" });
    setDeletingId(null);
    setConfirmDelete({ open: false, event: null });
    if (res.ok) {
      setEvents((prev) => prev.filter((e) => e.id !== targetId));
      showToast("Event deleted successfully", "success");
    } else {
      showToast("Failed to delete event", "error");
    }
    setShowMenu(null);
  };

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      const pub = (evt.publish_status || "draft").toLowerCase();
      if (publishFilter !== "all" && pub !== publishFilter) {
        return false;
      }
      if (!q) return true;
      return (
        evt.title?.toLowerCase().includes(q) ||
        evt.location?.toLowerCase().includes(q) ||
        evt.format?.toLowerCase().includes(q)
      );
    });
  }, [events, searchQuery, publishFilter]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">{error || "Company not found"}</p>
        <Link href="/" className="text-[#3182ce] hover:underline">
          Go back home
        </Link>
      </div>
    );
  }

  if (isMember === false) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">You are not a member of this company</p>
        <Link href="/" className="text-[#3182ce] hover:underline">
          Go back home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb
          items={[
            { label: "Company", href: `/${slug}` },
            { label: "Events", href: `/${slug}/events` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Company Events</h1>
              <p className="text-sm text-gray-500 mt-1">Manage events for {company.name}</p>
            </div>
            <Link
              href={`/${slug}/events/new`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create Event
            </Link>
          </div>

          {events.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, format, or location..."
                  className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
              <select
                value={publishFilter}
                onChange={(e) => setPublishFilter(e.target.value)}
                className="input-sm bg-white w-full sm:w-44"
              >
                <option value="all">All Visibility</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          )}
        </div>

        {events.length === 0 ? (
          <EventEmptyState companyName={company.name} createHref={`/${slug}/events/new`} />
        ) : filteredEvents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
            <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">No matching events</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setPublishFilter("all");
              }}
              className="mt-3 text-sm text-[#3182ce] hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200">
            {filteredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                slug={slug}
                onConfirmDelete={(e) => setConfirmDelete({ open: true, event: e })}
                deletingId={deletingId}
                showMenu={showMenu}
                onToggleMenu={setShowMenu}
              />
            ))}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmDelete.open}
        title="Delete Event"
        message={`Are you sure you want to delete "${confirmDelete.event?.title}"? This action cannot be undone.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, event: null })}
      />
    </div>
  );
}