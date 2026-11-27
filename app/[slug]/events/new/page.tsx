"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, MapPin, Globe, Save } from "lucide-react";
import { EVENT_FORMATS } from "@/types/company";
import { getCompanyBySlug, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import RichTextEditor from "@/components/parts/RichTextEditor";
import { useToast } from "@/components/ui/Toast";

interface Props {
  params: Promise<{ slug: string }>;
}

function validateEventDates(
  startDate: string,
  startTime: string,
  endDate: string,
  endTime: string
): string | null {
  if (!startDate || !endDate) return null;
  const start = new Date(startDate + (startTime ? `T${startTime}` : "T00:00"));
  const end = new Date(endDate + (endTime ? `T${endTime}` : "T00:00"));
  if (end < start) {
    return "End date/time cannot be before start date/time";
  }
  return null;
}

export default function NewEventPage({ params }: Props) {
  const { slug } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    location: "",
    format: "Conference",
    status: "Upcoming",
    start_date: "",
    start_time: "",
    end_date: "",
    end_time: "",
    seo_description: "",
    full_description: "",
    tags: "",
    external_link: "",
    registration_type: "platform" as "platform" | "external",
  });
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.replace(getAuthRedirectUrl());
        return;
      }
      const { data } = await getCompanyBySlug(slug);
      if (cancelled) return;
      if (data) {
        setCompanyId(data.id);
      } else {
        setError("Company not found");
      }
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    const dErr = validateEventDates(
      formData.start_date,
      formData.start_time,
      formData.end_date,
      formData.end_time
    );
    setDateError(dErr);
    if (dErr) return;

    if (!companyId || !formData.title.trim()) {
      setError("Please enter an event title.");
      return;
    }

    if (formData.registration_type === "external") {
      try {
        new URL(formData.external_link.trim());
      } catch {
        setError("Please enter a valid external registration URL (including https://).");
        return;
      }
    }

    setIsSaving(true);
    const eventSlug =
      formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      Date.now().toString(36);

    const startDateTime = formData.start_date
      ? new Date(
          formData.start_date + (formData.start_time ? `T${formData.start_time}` : "T00:00")
        ).toISOString()
      : null;
    const endDateTime = formData.end_date
      ? new Date(
          formData.end_date + (formData.end_time ? `T${formData.end_time}` : "T00:00")
        ).toISOString()
      : null;

    const res = await workerFetch("/api/events", {
      method: "POST",
      body: JSON.stringify({
        title: formData.title.trim(),
        slug: eventSlug,
        location: formData.location.trim() || null,
        format: formData.format,
        status: formData.status,
        publish_status: "draft",
        start_date: startDateTime,
        end_date: endDateTime,
        seo_description: formData.seo_description.trim() || null,
        full_description: formData.full_description || null,
        tags: formData.tags.trim() || null,
        external_link:
          formData.registration_type === "external"
            ? formData.external_link.trim() || null
            : "register",
        registration_type: formData.registration_type,
        organizer_id: companyId,
        is_featured: false,
        views: 0,
        lang: "english",
      }),
    });

    if (!res.ok) {
      setError("Failed to create event");
      showToast("Failed to create event", "error");
      setIsSaving(false);
      return;
    }

    const data = await res.json();
    showToast("Event draft created", "success");
    router.push(`/${slug}/events/${data.id}/review`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Breadcrumb
          items={[
            { label: "Events", href: `/${slug}/events` },
            { label: "Create Event", href: `/${slug}/events/new` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center gap-4 mb-6 sm:mb-8">
            <div className="w-12 h-12 bg-[#3182ce]/10 rounded-xl flex items-center justify-center flex-shrink-0">
              <Calendar className="w-6 h-6 text-[#3182ce]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Create New Event</h1>
              <p className="text-sm text-gray-500">Add a new event to your company</p>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Event Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Tech Conference 2026"
                className="input-base"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Format</label>
                <select
                  value={formData.format}
                  onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                  className="input-base bg-white"
                >
                  {EVENT_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="input-base bg-white"
                >
                  <option value="Upcoming">Upcoming</option>
                  <option value="Featured">Featured</option>
                  <option value="Happening">Happening</option>
                  <option value="Past">Past</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                <MapPin className="w-4 h-4 inline mr-1" /> Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g. Kigali Convention Center"
                className="input-base"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Start Date &amp; Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDateError(
                        validateEventDates(next, formData.start_time, formData.end_date, formData.end_time)
                      );
                      setFormData({ ...formData, start_date: next });
                    }}
                    className="input-base"
                  />
                  <input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDateError(
                        validateEventDates(formData.start_date, next, formData.end_date, formData.end_time)
                      );
                      setFormData({ ...formData, start_time: next });
                    }}
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  End Date &amp; Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDateError(
                        validateEventDates(formData.start_date, formData.start_time, next, formData.end_time)
                      );
                      setFormData({ ...formData, end_date: next });
                    }}
                    className="input-base"
                  />
                  <input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDateError(
                        validateEventDates(formData.start_date, formData.start_time, formData.end_date, next)
                      );
                      setFormData({ ...formData, end_time: next });
                    }}
                    className="input-base"
                  />
                </div>
                {dateError && <p className="text-sm text-red-600 mt-1">{dateError}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                <Globe className="w-4 h-4 inline mr-1" /> Registration Type
              </label>
              <select
                value={formData.registration_type}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    registration_type: e.target.value as "platform" | "external",
                  })
                }
                className="input-base bg-white"
              >
                <option value="platform">Platform Registration</option>
                <option value="external">External Link</option>
              </select>
            </div>

            {formData.registration_type === "external" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Globe className="w-4 h-4 inline mr-1" /> External Link <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={formData.external_link}
                  onChange={(e) => setFormData({ ...formData, external_link: e.target.value })}
                  placeholder="https://..."
                  className="input-base"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Tags</label>
              <input
                type="text"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                placeholder="Comma-separated tags"
                className="input-base"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                SEO Description
              </label>
              <textarea
                value={formData.seo_description}
                onChange={(e) =>
                  setFormData({ ...formData, seo_description: e.target.value })
                }
                rows={3}
                placeholder="Description for search engines..."
                className="input-base resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Full Description
              </label>
              <RichTextEditor
                content={formData.full_description}
                onChange={(html) => setFormData({ ...formData, full_description: html })}
                placeholder="Detailed event description..."
              />
            </div>

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <Link
                href={`/${slug}/events`}
                className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#3182ce] text-white rounded-xl font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Save className="w-5 h-5" />
                )}
                Create Event
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
