"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Loader2,
  MapPin,
  Globe,
  Mail,
  Clock,
  Save,
  DollarSign,
} from "lucide-react";
import {
  OPPORTUNITY_TYPES,
  WORK_MODES,
  EMPLOYMENT_TYPES,
} from "@/types/company";
import { getCompanyBySlug, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import RichTextEditor from "@/components/parts/RichTextEditor";
import { useToast } from "@/components/ui/Toast";

interface Props {
  params: Promise<{ slug: string }>;
}

export default function NewOpportunityPage({ params }: Props) {
  const { slug } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [applicationIntake, setApplicationIntake] = useState<"apply" | "external">("apply");
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    full_description: "",
    requirements: "",
    benefits: "",
    type: "Job",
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
    let cancelled = false;
    async function load() {
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.replace(getAuthRedirectUrl());
        return;
      }
      const { data, error } = await getCompanyBySlug(slug);
      if (cancelled) return;
      if (error || !data) {
        setLoadError("Company not found");
      } else {
        setCompanyId(data.id);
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
    setFormError(null);

    if (!companyId || !formData.title.trim() || !formData.description.trim()) {
      setFormError("Please fill in the required Title and Short Description fields.");
      return;
    }

    if (applicationIntake === "external") {
      try {
        new URL(formData.application_link.trim());
      } catch {
        setFormError("Please enter a valid external application URL (including https://).");
        return;
      }
    }

    setIsSaving(true);
    const oppSlug =
      formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      Date.now().toString(36);

    const insertRes = await workerFetch("/api/opportunities", {
      method: "POST",
      body: JSON.stringify({
        title: formData.title.trim(),
        slug: oppSlug,
        description: formData.description.trim(),
        full_description: formData.full_description || formData.description.trim(),
        requirements: formData.requirements,
        benefits: formData.benefits,
        type: formData.type,
        location: formData.location.trim(),
        salary: formData.salary.trim() || null,
        application_link:
          applicationIntake === "apply" ? "apply" : formData.application_link.trim(),
        contact_email: formData.contact_email.trim() || null,
        application_method: formData.application_method,
        work_mode: formData.work_mode,
        employment_type: formData.employment_type,
        country: formData.country.trim() || null,
        status: formData.status,
        company_id: companyId,
        expires_at: formData.expires_at
          ? new Date(formData.expires_at).toISOString()
          : null,
        views: 0,
      }),
    });

    if (!insertRes.ok) {
      setFormError("Failed to create opportunity. Please try again.");
      showToast("Failed to create opportunity", "error");
      setIsSaving(false);
      return;
    }

    showToast("Opportunity created successfully", "success");
    router.push(`/${slug}/opportunities`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
        <p className="text-gray-500 mb-4">{loadError}</p>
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
            { label: "Create Opportunity", href: `/${slug}/opportunities/new` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
          <div className="flex items-center gap-4 mb-6 sm:mb-8">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Briefcase className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Create New Opportunity</h1>
              <p className="text-sm text-gray-500">
                Add a new job, internship, grant, or tender
              </p>
            </div>
          </div>

          {formError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Senior Software Engineer"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Short Description <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                placeholder="Brief description..."
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none resize-none"
              />
            </div>

            <div className="prose max-w-none">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Full Description
              </label>
              <RichTextEditor
                content={formData.full_description}
                onChange={(html) => setFormData({ ...formData, full_description: html })}
                placeholder="Detailed description about the role..."
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="prose max-w-none">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Requirements
                </label>
                <RichTextEditor
                  content={formData.requirements}
                  onChange={(html) => setFormData({ ...formData, requirements: html })}
                  placeholder="List requirements..."
                />
              </div>
              <div className="prose max-w-none">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Benefits
                </label>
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
                  {OPPORTUNITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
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
                  placeholder="e.g. Kigali, Rwanda"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Country</label>
                <input
                  type="text"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="e.g. Rwanda"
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
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Work Mode
                </label>
                <select
                  value={formData.work_mode}
                  onChange={(e) => setFormData({ ...formData, work_mode: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  {WORK_MODES.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Employment Type
                </label>
                <select
                  value={formData.employment_type}
                  onChange={(e) => setFormData({ ...formData, employment_type: e.target.value })}
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none bg-white"
                >
                  {EMPLOYMENT_TYPES.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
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
                    required
                    value={formData.application_link}
                    onChange={(e) =>
                      setFormData({ ...formData, application_link: e.target.value })
                    }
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
                  placeholder="careers@company.com"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
            </div>

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <Link
                href={`/${slug}/opportunities`}
                className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 text-gray-700 bg-gray-100 rounded-xl font-medium hover:bg-gray-200 transition-colors"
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
                Create Opportunity
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
