"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { Calendar, Loader2, ArrowLeft, MapPin, Globe, Save } from "lucide-react";
import { Event, EVENT_FORMATS } from "@/types/company";
import { getEventById, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";
import { useToast } from "@/components/ui/Toast";
import RichTextEditor from "@/components/parts/RichTextEditor";

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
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

export default function EditEventPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const { showToast } = useToast();
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    location: "",
    format: "Conference",
    status: "Upcoming",
    publish_status: "draft",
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

      setIsLoading(true);
      const { data, error: eventError } = await getEventById(eventId);
      if (cancelled) return;
      if (eventError || !data) {
        setError("Event not found");
        setIsLoading(false);
        return;
      }

      const isExt =
        data.registration_type === "external" ||
        (Boolean(data.external_link) && data.external_link !== "register");

      setEvent(data);
      setFormData({
        title: data.title || "",
        location: data.location || "",
        format: data.format || "Conference",
        status: data.status || "Upcoming",
        publish_status: data.publish_status || "draft",
        start_date: data.start_date ? data.start_date.split("T")[0] : "",
        start_time: data.start_date ? data.start_date.split("T")[1]?.slice(0, 5) || "" : "",
        end_date: data.end_date ? data.end_date.split("T")[0] : "",
        end_time: data.end_date ? data.end_date.split("T")[1]?.slice(0, 5) || "" : "",
        seo_description: data.seo_description || "",
        full_description: data.full_description || "",
        tags: data.tags || "",
        external_link: isExt ? data.external_link || "" : "",
        registration_type: isExt ? "external" : "platform",
      });
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, eventId]);

  const handleSave = async () => {
    if (!event) return;
    setFormError(null);

    if (!formData.title.trim()) {
      setFormError("Event title is required.");
      showToast("Event title is required", "error");
      return;
    }

    const dErr = validateEventDates(
      formData.start_date,
      formData.start_time,
      formData.end_date,
      formData.end_time
    );
    setDateError(dErr);
    if (dErr) return;

    if (formData.registration_type === "external") {
      try {
        new URL(formData.external_link.trim());
      } catch {
        setFormError("Please enter a valid external registration URL (including https://).");
        showToast("Please enter a valid external link", "error");
        return;
      }
    }

    setIsSaving(true);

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

    const res = await workerFetch(`/api/events/${eventId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: formData.title.trim(),
        location: formData.location.trim() || null,
        format: formData.format as Event["format"],
        status: formData.status as Event["status"],
        publish_status: formData.publish_status,
        start_date: startDateTime,
        end_date: endDateTime,
        seo_description: formData.seo_description.trim() || null,
        full_description: formData.full_description || null,
        tags: formData.tags.trim() || null,
        registration_type: formData.registration_type,
        external_link:
          formData.registration_type === "external"
            ? formData.external_link.trim() || null
            : "register",
      }),
    });
    if (!res.ok) {
      setFormError("Failed to save changes. Please try again.");
      showToast("Failed to save changes", "error");
    } else {
      const data = await res.json();
      setEvent(data);
      showToast("Changes saved successfully", "success");
    }
    setIsSaving(false);
  };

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

  const isExternalEvent = formData.registration_type === "external";
  const isPublished = event.publish_status === "published";

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Breadcrumb
          items={[
            { label: "Events", href: `/${slug}/events` },
            { label: event.title || "Event", href: `/${slug}/events/${eventId}` },
            { label: "Edit Event", href: `/${slug}/events/${eventId}/edit` },
          ]}
        />

        <EventSubNav
          slug={slug}
          eventId={eventId}
          isExternal={isExternalEvent}
          isPublished={isPublished}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-[#3182ce]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                <Calendar className="w-6 h-6 text-[#3182ce]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">Edit Event</h1>
                <p className="text-sm text-gray-500 truncate">{event.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Link
                href={`/${slug}/events/${eventId}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl font-medium text-sm hover:bg-gray-200 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Link>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          </div>

          {formError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              {formError}
            </div>
          )}

          <div className="grid gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Event Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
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
                <MapPin className="w-4 h-4 inline mr-1" /> Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="input-base"
              />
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
                <option value="platform">Platform Registration (register on-site)</option>
                <option value="external">External Link (opens in new tab)</option>
              </select>
            </div>

            {formData.registration_type === "external" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Globe className="w-4 h-4 inline mr-1" /> External Link{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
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
              />
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#3182ce] text-white rounded-xl font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Save className="w-5 h-5" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}