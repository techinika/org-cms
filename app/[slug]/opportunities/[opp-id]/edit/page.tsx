"use client";

import { useState, useEffect } from "react";
import { use } from "react";
import Link from "next/link";
import {
  Briefcase,
  Loader2,
  ArrowLeft,
  MapPin,
  Globe,
  Mail,
  Clock,
  Save,
  DollarSign,
} from "lucide-react";
import {
  Opportunity,
  OPPORTUNITY_TYPES,
  WORK_MODES,
  EMPLOYMENT_TYPES,
} from "@/types/company";
import { getOpportunityById, workerFetch } from "@/lib/worker";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import RichTextEditor from "@/components/parts/RichTextEditor";
import { useToast } from "@/components/ui/Toast";

function normalizeStatusForSelect(status?: string | null): string {
  if (!status) return "Draft";
  const lower = status.toLowerCase();
  if (lower === "published" || lower === "open") return "Open";
  if (lower === "closed") return "Closed";
  return "Draft";
}

export default function EditOpportunityPage({
  params,
}: {
  params: Promise<{ slug: string; "opp-id": string }>;
}) {
  const { slug, "opp-id": oppId } = use(params);
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [applicationIntake, setApplicationIntake] = useState<"apply" | "external">("apply");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    full_description: "",
    requirements: "",
    benefits: "",
    type: "",
    location: "",
    salary: "",
    application_link: "",
    contact_email: "",
    application_method: "dashboard",
    work_mode: "Hybrid",
    employment_type: "Full-Time",
    country: "",
    status: "Draft",
    expires_at: "",
  });

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;

    async function loadOpportunity() {
      const { data, error: fetchErr } = await getOpportunityById(oppId);
      if (cancelled) return;
      if (fetchErr || !data) {
        setError("Opportunity not found");
        setIsLoading(false);
        return;
      }

      const isExternal = Boolean(data.application_link && data.application_link !== "apply");
      setApplicationIntake(isExternal ? "external" : "apply");
      setOpportunity(data);
      setFormData({
        title: data.title || "",
        description: data.description || "",
        full_description: data.full_description || "",
        requirements: data.requirements || "",
        benefits: data.benefits || "",
        type: data.type || "",
        location: data.location || "",
        salary: data.salary || "",
        application_link: isExternal ? data.application_link || "" : "",
        contact_email: data.contact_email || "",
        application_method: data.application_method || "dashboard",
        work_mode: data.work_mode || "Hybrid",
        employment_type: data.employment_type || "Full-Time",
        country: data.country || "",
        status: normalizeStatusForSelect(data.status),
        expires_at: data.expires_at ? data.expires_at.split("T")[0] : "",
      });
      setIsLoading(false);
    }

    loadOpportunity();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, oppId]);

  const saveOpportunity = async () => {
    if (!opportunity) return;
    setFormError(null);

    if (!formData.title.trim() || !formData.description.trim()) {
      setFormError("Title and Short Description are required.");
      showToast("Title and Short Description are required", "error");
      return;
    }

    if (applicationIntake === "external") {
      try {
        new URL(formData.application_link.trim());
      } catch {
        setFormError("Please enter a valid external application URL (including https://).");
        showToast("Please enter a valid external URL", "error");
        return;
      }
    }

    setIsSaving(true);
    const res = await workerFetch(`/api/opportunities/${oppId}`, {
      method: "PATCH",
      body: JSON.stringify({
        ...formData,
        title: formData.title.trim(),
        description: formData.description.trim(),
        application_link:
          applicationIntake === "apply" ? "apply" : formData.application_link.trim(),
        expires_at: formData.expires_at
          ? new Date(formData.expires_at).toISOString()
          : null,
      }),
    });
    if (!res.ok) {
      showToast("Failed to save changes", "error");
    } else {
      const data = await res.json();
      setOpportunity(data);
      showToast("Changes saved successfully", "success");
    }
    setIsSaving(false);
  };

  if (authLoading || isLoading) {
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
            { label: opportunity.title || "Opportunity", href: `/${slug}/opportunities/${oppId}` },
            { label: "Edit", href: `/${slug}/opportunities/${oppId}/edit` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <Briefcase className="w-6 h-6 text-purple-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">Edit Opportunity</h1>
                <p className="text-sm text-gray-500 truncate">{opportunity.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Link
                href={`/${slug}/opportunities/${oppId}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl font-medium text-sm hover:bg-gray-200 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Link>
              <button
                type="button"
                onClick={saveOpportunity}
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
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Short Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none resize-none"
                placeholder="Brief summary for listings..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Description</label>
              <RichTextEditor
                content={formData.full_description}
                onChange={(html) => setFormData({ ...formData, full_description: html })}
                placeholder="Detailed description with requirements, responsibilities..."
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Requirements</label>
                <RichTextEditor
                  content={formData.requirements}
                  onChange={(html) => setFormData({ ...formData, requirements: html })}
                  placeholder="List requirements..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Benefits</label>
                <RichTextEditor
                  content={formData.benefits}
                  onChange={(html) => setFormData({ ...formData, benefits: html })}
                  placeholder="List benefits..."
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  <option value="">Select type</option>
                  {OPPORTUNITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  <option value="Draft">Draft</option>
                  <option value="Open">Open (Published)</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <MapPin className="w-4 h-4 inline mr-1" /> Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Country</label>
                <input
                  type="text"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <DollarSign className="w-4 h-4 inline mr-1" /> Salary
                </label>
                <input
                  type="text"
                  value={formData.salary}
                  onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                  placeholder="e.g. $50,000 - $80,000"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Clock className="w-4 h-4 inline mr-1" /> Deadline
                </label>
                <input
                  type="date"
                  value={formData.expires_at}
                  onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Work Mode</label>
                <select
                  value={formData.work_mode}
                  onChange={(e) => setFormData({ ...formData, work_mode: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  {WORK_MODES.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Employment Type</label>
                <select
                  value={formData.employment_type}
                  onChange={(e) => setFormData({ ...formData, employment_type: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  {EMPLOYMENT_TYPES.map((e) => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                <Mail className="w-4 h-4 inline mr-1" /> Receive Applications
              </label>
              <select
                value={formData.application_method}
                onChange={(e) => setFormData({ ...formData, application_method: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
              >
                <option value="dashboard">Dashboard</option>
                <option value="email">Email</option>
              </select>
              <p className="text-xs text-gray-500 mt-1.5">
                {formData.application_method === "email"
                  ? "Applications are emailed to the Contact Email below (or the company profile email if none is set)."
                  : "Applications appear in your dashboard for review."}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Globe className="w-4 h-4 inline mr-1" /> Application Type
                </label>
                <select
                  value={applicationIntake}
                  onChange={(e) => setApplicationIntake(e.target.value as "apply" | "external")}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white mb-2"
                >
                  <option value="apply">Internal Application Form</option>
                  <option value="external">External Application URL</option>
                </select>
                {applicationIntake === "external" && (
                  <input
                    type="url"
                    value={formData.application_link}
                    onChange={(e) => setFormData({ ...formData, application_link: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                  />
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Mail className="w-4 h-4 inline mr-1" /> Contact Email
                </label>
                <input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={saveOpportunity}
                disabled={isSaving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
