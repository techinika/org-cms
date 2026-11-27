"use client";

import { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Loader2,
  Plus,
  Trash2,
  GripVertical,
  Search,
  Users,
} from "lucide-react";
import { Event, EventSchedule } from "@/types/company";
import {
  getEventById,
  getEventSchedules,
  getAllSpeakers,
  workerFetch,
} from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";

interface EventSpeaker {
  id: string;
  speaker_id: string;
  speaker?: {
    id: string;
    name: string;
    title: string | null;
    asset?: {
      url: string;
    };
  };
}

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

function getDayLabel(event: Event, dayIndex: number): string {
  if (!event.start_date) return `Day ${dayIndex}`;
  const start = new Date(event.start_date);
  const dayDate = new Date(start);
  dayDate.setDate(dayDate.getDate() + dayIndex - 1);
  return dayDate.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function getEventDays(event: Event): number {
  if (!event.start_date) return 1;
  if (!event.end_date) return 1;
  const start = new Date(event.start_date);
  const end = new Date(event.end_date);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
}

function formatEventDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatSessionTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function toDatetimeLocal(dateStr: string): string {
  const d = new Date(dateStr);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function EventAgendaPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const { showToast } = useToast();
  const [event, setEvent] = useState<Event | null>(null);
  const [schedules, setSchedules] = useState<EventSchedule[]>([]);
  const [eventSpeakers, setEventSpeakers] = useState<EventSpeaker[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<EventSchedule | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    open: boolean;
    schedule: EventSchedule | null;
  }>({ open: false, schedule: null });
  const [form, setForm] = useState({
    day_index: 1,
    session_title: "",
    session_description: "",
    session_start: "",
    session_end: "",
    location: "",
    speaker_id: "",
    speaker_relation: "",
    order_index: 0,
  });
  const [speakerSearch, setSpeakerSearch] = useState("");
  const [showSpeakerDropdown, setShowSpeakerDropdown] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [eventResult, schedulesResult, allSpeakersResult, esRes] = await Promise.all([
        getEventById(eventId),
        getEventSchedules(eventId),
        getAllSpeakers(),
        workerFetch(`/api/events/${eventId}/speakers`),
      ]);

      if (eventResult.data) setEvent(eventResult.data);
      setSchedules(schedulesResult.data || []);

      const allSpeakersList = (allSpeakersResult.data || []) as Array<{
        id: string;
        name: string;
        title: string | null;
        asset?: { url: string } | null;
      }>;
      type SpeakerMapped = {
        id: string;
        name: string;
        title: string | null;
        asset: { url: string } | null;
      };
      const speakerMap = new Map<string, SpeakerMapped>(
        allSpeakersList.map((s) => [
          s.id,
          {
            id: s.id,
            name: s.name,
            title: s.title,
            asset: Array.isArray(s.asset) ? s.asset[0] : s.asset || null,
          },
        ])
      );

      if (esRes.ok) {
        const eventSpeakersRaw = await esRes.json();
        setEventSpeakers(
          ((eventSpeakersRaw || []) as { id: string; speaker_id: string }[]).map((es) => ({
            id: es.id,
            speaker_id: es.speaker_id,
            speaker: speakerMap.get(es.speaker_id),
          })) as EventSpeaker[]
        );
      } else {
        setEventSpeakers([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load agenda data");
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.assign(getAuthRedirectUrl());
        return;
      }
      await fetchData();
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, fetchData]);

  const resetForm = useCallback(() => {
    setShowForm(false);
    setEditingSchedule(null);
    setFormError(null);
    const defaultStart = event?.start_date ? toDatetimeLocal(event.start_date) : "";
    setForm({
      day_index: 1,
      session_title: "",
      session_description: "",
      session_start: defaultStart,
      session_end: "",
      location: "",
      speaker_id: "",
      speaker_relation: "",
      order_index: 0,
    });
    setSpeakerSearch("");
  }, [event]);

  useEffect(() => {
    if (!showForm) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") resetForm();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showForm, resetForm]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.session_start && form.session_end && form.session_end < form.session_start) {
      setFormError("Session end time cannot be before start time.");
      return;
    }

    setSaving(true);
    const sessionStart = form.session_start
      ? new Date(form.session_start).toISOString()
      : undefined;
    const sessionEnd = form.session_end
      ? new Date(form.session_end).toISOString()
      : undefined;

    const data = {
      event_id: eventId,
      day_index: form.day_index,
      session_title: form.session_title.trim(),
      session_description: form.session_description.trim() || undefined,
      session_start: sessionStart,
      session_end: sessionEnd,
      location: form.location.trim() || undefined,
      speakers: form.speaker_id ? [form.speaker_id] : undefined,
      speaker_relation: form.speaker_relation.trim() || undefined,
      order_index: form.order_index || 0,
    };

    const res = editingSchedule
      ? await workerFetch(`/api/events/${eventId}/schedules/${editingSchedule.id}`, {
          method: "PATCH",
          body: JSON.stringify(data),
        })
      : await workerFetch(`/api/events/${eventId}/schedules`, {
          method: "POST",
          body: JSON.stringify(data),
        });

    setSaving(false);
    if (!res.ok) {
      showToast("Failed to save session", "error");
    } else {
      showToast(editingSchedule ? "Session updated" : "Session created", "success");
      resetForm();
      fetchData();
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.schedule) return;
    const id = confirmDelete.schedule.id;
    setSaving(true);
    const res = await workerFetch(`/api/events/${eventId}/schedules/${id}`, {
      method: "DELETE",
    });
    setSaving(false);
    setConfirmDelete({ open: false, schedule: null });
    if (!res.ok) {
      showToast("Failed to delete session", "error");
    } else {
      showToast("Session deleted", "success");
      fetchData();
    }
  };

  const openEdit = (s: EventSchedule) => {
    setEditingSchedule(s);
    setFormError(null);
    const startVal = s.session_start ? toDatetimeLocal(s.session_start) : "";
    const endVal = s.session_end ? toDatetimeLocal(s.session_end) : "";
    setForm({
      day_index: s.day_index || 1,
      session_title: s.session_title,
      session_description: s.session_description || "",
      session_start: startVal,
      session_end: endVal,
      location: s.location || "",
      speaker_id: s.speakers?.[0] || "",
      speaker_relation: s.speaker_relation || "",
      order_index: s.order_index || 0,
    });
    const selectedSpeaker = eventSpeakers.find((es) => es.speaker_id === s.speakers?.[0]);
    setSpeakerSearch(selectedSpeaker?.speaker?.name || "");
    setShowForm(true);
  };

  const eventDays = event ? getEventDays(event) : 1;
  const isSingleDay = eventDays <= 1;

  const groupedSchedules = schedules.reduce((acc, s) => {
    const day = s.day_index || 1;
    if (!acc[day]) acc[day] = [];
    acc[day].push(s);
    return acc;
  }, {} as Record<number, EventSchedule[]>);

  const eventMinDatetime = event?.start_date ? toDatetimeLocal(event.start_date) : "";
  const eventMaxDatetime = event?.end_date ? toDatetimeLocal(event.end_date) : "";

  const filteredSpeakers = eventSpeakers.filter((es) =>
    es.speaker?.name?.toLowerCase().includes(speakerSearch.toLowerCase())
  );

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
            { label: "Agenda", href: `/${slug}/events/${eventId}/agenda` },
          ]}
        />

        <EventSubNav
          slug={slug}
          eventId={eventId}
          isExternal={isExternal}
          isPublished={isPublished}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <CalendarDays className="w-6 h-6 text-green-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">Agenda</h1>
                <p className="text-sm text-gray-500 truncate">{event.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Session
            </button>
          </div>
        </div>

        {Object.keys(groupedSchedules).length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CalendarDays className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No sessions added</h2>
            <p className="text-gray-500">Add sessions to build your event agenda.</p>
            {event.start_date && (
              <p className="text-sm text-gray-400 mt-1">
                Event runs {formatEventDate(event.start_date)}
                {event.end_date && ` – ${formatEventDate(event.end_date)}`}
              </p>
            )}
          </div>
        ) : (
          Object.entries(groupedSchedules).map(([day, sessions]) => (
            <div key={day} className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">
                {isSingleDay ? "Sessions" : getDayLabel(event, parseInt(day, 10))}
              </h3>
              <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200">
                {sessions.map((s) => {
                  const matchedSpeaker = s.speakers?.[0]
                    ? eventSpeakers.find((es) => es.speaker_id === s.speakers![0])
                    : undefined;
                  return (
                    <div
                      key={s.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
                    >
                      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                        <GripVertical className="w-5 h-5 text-gray-300 flex-shrink-0 hidden sm:block" />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{s.session_title}</p>
                          <p className="text-sm text-gray-500 truncate">
                            {s.session_start && formatSessionTime(s.session_start)}
                            {s.session_end && ` – ${formatSessionTime(s.session_end)}`}
                            {s.location && ` • ${s.location}`}
                          </p>
                          {matchedSpeaker && (
                            <p className="text-xs text-gray-400 mt-0.5 truncate">
                              {matchedSpeaker.speaker?.name}
                              {s.speaker_relation && ` (${s.speaker_relation})`}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="text-[#3182ce] hover:underline text-sm px-2 py-1"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ open: true, schedule: s })}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-xl"
                          aria-label={`Delete ${s.session_title}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" onClick={resetForm} />
            <div className="relative bg-white rounded-2xl w-full max-w-lg p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
              <h2 className="text-lg font-semibold mb-4">
                {editingSchedule ? "Edit Session" : "Add Session"}
              </h2>
              {formError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
                  {formError}
                </div>
              )}
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Day</label>
                    <select
                      value={form.day_index}
                      onChange={(e) =>
                        setForm({ ...form, day_index: parseInt(e.target.value, 10) })
                      }
                      className="input-base bg-white"
                    >
                      {Array.from({ length: eventDays }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          {isSingleDay ? `Day ${d}` : getDayLabel(event, d)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Order</label>
                    <input
                      type="number"
                      value={form.order_index}
                      onChange={(e) =>
                        setForm({ ...form, order_index: parseInt(e.target.value, 10) || 0 })
                      }
                      className="input-base"
                      placeholder="0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Session Title *</label>
                  <input
                    value={form.session_title}
                    onChange={(e) => setForm({ ...form, session_title: e.target.value })}
                    className="input-base"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Session Description</label>
                  <textarea
                    value={form.session_description}
                    onChange={(e) =>
                      setForm({ ...form, session_description: e.target.value })
                    }
                    className="input-base resize-none"
                    rows={2}
                    placeholder="Brief description..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Start Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={form.session_start}
                      onChange={(e) => setForm({ ...form, session_start: e.target.value })}
                      min={eventMinDatetime}
                      max={eventMaxDatetime}
                      className="input-base"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      End Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={form.session_end}
                      onChange={(e) => setForm({ ...form, session_end: e.target.value })}
                      min={eventMinDatetime}
                      max={eventMaxDatetime}
                      className="input-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Location / Room</label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="input-base"
                    placeholder="e.g. Main Hall"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Speaker</label>
                  <div className="relative">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search event speakers..."
                        value={speakerSearch}
                        onChange={(e) => {
                          setSpeakerSearch(e.target.value);
                          setForm({ ...form, speaker_id: "" });
                          setShowSpeakerDropdown(true);
                        }}
                        onFocus={() => setShowSpeakerDropdown(true)}
                        className="input-base pl-10"
                      />
                    </div>
                    {showSpeakerDropdown && (
                      <>
                        <div className="absolute z-10 top-full mt-1 left-0 right-0 bg-white border rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {filteredSpeakers.length === 0 ? (
                            <p className="text-sm text-gray-400 text-center py-3">
                              No speakers found
                            </p>
                          ) : (
                            filteredSpeakers.map((es) => (
                              <button
                                key={es.id}
                                type="button"
                                onClick={() => {
                                  setForm({ ...form, speaker_id: es.speaker_id });
                                  setSpeakerSearch(es.speaker?.name || "");
                                  setShowSpeakerDropdown(false);
                                }}
                                className={`w-full px-3 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3 ${
                                  form.speaker_id === es.speaker_id ? "bg-[#3182ce]/5" : ""
                                }`}
                              >
                                <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                                  {es.speaker?.asset?.url ? (
                                    <img
                                      src={es.speaker.asset.url}
                                      alt=""
                                      className="w-8 h-8 object-cover"
                                    />
                                  ) : (
                                    <Users className="w-4 h-4 text-gray-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium truncate">{es.speaker?.name}</p>
                                  {es.speaker?.title && (
                                    <p className="text-xs text-gray-500 truncate">
                                      {es.speaker.title}
                                    </p>
                                  )}
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                        <div
                          className="fixed inset-0 z-[-1]"
                          onClick={() => setShowSpeakerDropdown(false)}
                        />
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Speaker Relation</label>
                  <input
                    value={form.speaker_relation}
                    onChange={(e) => setForm({ ...form, speaker_relation: e.target.value })}
                    className="input-base"
                    placeholder="e.g. Keynote Speaker"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 px-4 py-2 bg-gray-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 px-4 py-2 bg-[#3182ce] text-white rounded-xl disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Save"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmDelete.open}
        title="Delete Session"
        message={`Are you sure you want to delete "${confirmDelete.schedule?.session_title}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, schedule: null })}
      />
    </div>
  );
}
