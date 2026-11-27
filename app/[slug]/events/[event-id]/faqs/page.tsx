"use client";

import { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";
import {
  HelpCircle,
  Loader2,
  Plus,
  Trash2,
  GripVertical,
  Pencil,
} from "lucide-react";
import { Event } from "@/types/company";
import { getEventById, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventFaqsPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const { showToast } = useToast();
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [form, setForm] = useState({ question: "", answer: "" });
  const [confirmDelete, setConfirmDelete] = useState<{
    open: boolean;
    index: number | null;
    question: string;
  }>({ open: false, index: null, question: "" });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data: eventData } = await getEventById(eventId);
      if (eventData) {
        setEvent(eventData);
        if (eventData.faqs && Array.isArray(eventData.faqs)) {
          setFaqs(eventData.faqs as { question: string; answer: string }[]);
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load FAQs", "error");
    } finally {
      setIsLoading(false);
    }
  }, [eventId, showToast]);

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

  const resetForm = () => {
    setShowForm(false);
    setEditingIndex(null);
    setForm({ question: "", answer: "" });
  };

  useEffect(() => {
    if (!showForm) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") resetForm();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showForm]);

  const saveFaqs = async (updatedFaqs: { question: string; answer: string }[]) => {
    setSaving(true);
    const res = await workerFetch(`/api/events/${eventId}`, {
      method: "PATCH",
      body: JSON.stringify({ faqs: updatedFaqs }),
    });
    setSaving(false);

    if (!res.ok) {
      showToast("Failed to save FAQs", "error");
    } else {
      showToast("FAQs updated", "success");
      setFaqs(updatedFaqs);
    }
  };

  const handleSave = () => {
    if (!form.question.trim() || !form.answer.trim()) return;

    const cleanFaq = { question: form.question.trim(), answer: form.answer.trim() };
    let updatedFaqs;
    if (editingIndex !== null) {
      updatedFaqs = [...faqs];
      updatedFaqs[editingIndex] = cleanFaq;
    } else {
      updatedFaqs = [...faqs, cleanFaq];
    }

    void saveFaqs(updatedFaqs);
    resetForm();
  };

  const handleConfirmDelete = async () => {
    if (confirmDelete.index === null) return;
    const updatedFaqs = faqs.filter((_, i) => i !== confirmDelete.index);
    setConfirmDelete({ open: false, index: null, question: "" });
    await saveFaqs(updatedFaqs);
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setForm(faqs[index]);
    setShowForm(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">Event not found</p>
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
            { label: event.title, href: `/${slug}/events/${eventId}` },
            { label: "FAQs", href: `/${slug}/events/${eventId}/faqs` },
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
              <div className="w-12 h-12 bg-teal-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <HelpCircle className="w-6 h-6 text-teal-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">FAQs</h1>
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
              Add FAQ
            </button>
          </div>
        </div>

        {faqs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 bg-teal-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <HelpCircle className="w-8 h-8 text-teal-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No FAQs added</h2>
            <p className="text-gray-500 max-w-sm mx-auto">
              Add frequently asked questions to help attendees understand your event.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="p-4 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <GripVertical className="w-5 h-5 text-gray-300 mt-1 flex-shrink-0 hidden sm:block" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900">{faq.question}</p>
                    <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{faq.answer}</p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(index)}
                    aria-label={`Edit FAQ ${faq.question}`}
                    className="p-2 text-gray-400 hover:text-[#3182ce] hover:bg-blue-50 rounded-xl transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({ open: true, index, question: faq.question })
                    }
                    disabled={saving}
                    aria-label={`Delete FAQ ${faq.question}`}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={resetForm} />
          <div className="relative bg-white rounded-2xl w-full max-w-lg p-5 sm:p-6">
            <h2 className="text-lg font-semibold mb-4">
              {editingIndex !== null ? "Edit FAQ" : "Add FAQ"}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Question *</label>
                <input
                  value={form.question}
                  onChange={(e) => setForm({ ...form, question: e.target.value })}
                  className="input-base"
                  placeholder="e.g. What is the dress code?"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Answer *</label>
                <textarea
                  value={form.answer}
                  onChange={(e) => setForm({ ...form, answer: e.target.value })}
                  rows={4}
                  className="input-base resize-none"
                  placeholder="Provide a clear answer..."
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !form.question.trim() || !form.answer.trim()}
                className="flex-1 px-4 py-2 bg-[#3182ce] text-white rounded-xl hover:bg-[#2c5cb8] disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmDelete.open}
        title="Delete FAQ"
        message={`Are you sure you want to delete "${confirmDelete.question}"?`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, index: null, question: "" })}
      />
    </div>
  );
}
