"use client";

import { useState, useEffect } from "react";
import { use } from "react";
import Link from "next/link";
import {
  Building2,
  Globe,
  MapPin,
  Mail,
  Briefcase,
  ExternalLink,
  Loader2,
  Save,
  Tags,
  FileText,
  Eye,
  EyeOff,
} from "lucide-react";
import { FeaturedStartup, Industry } from "@/types/company";
import { getCompanyBySlug, updateCompany, removeUserCompany, getAllIndustries, getCompanyIndustries, setCompanyIndustries, isUserCompanyMember } from "@/lib/worker";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";
import CompanyLogo from "@/components/ui/CompanyLogo";

export default function CompanyProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { user, isLoading: authLoading, isAdmin } = useAuth();
  const { showToast } = useToast();
  const [company, setCompany] = useState<FeaturedStartup | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    website: "",
    email: "",
    country: "",
    location: "",
    tags: "",
    seo_title: "",
    seo_description: "",
  });
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [selectedIndustryIds, setSelectedIndustryIds] = useState<string[]>([]);
  const [isMember, setIsMember] = useState<boolean | null>(null);
  const [isDirectMember, setIsDirectMember] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    const currentUser = user;

    async function loadProfile() {
      const [{ data, error: compErr }, { data: industriesData }] = await Promise.all([
        getCompanyBySlug(slug),
        getAllIndustries(),
      ]);

      if (cancelled) return;
      if (compErr || !data) {
        setError("Company not found");
        setIsLoading(false);
        return;
      }
      setCompany(data);

      const effectiveIsAdmin = Boolean(isAdmin || currentUser.isAdmin);
      const { isMember: member, isDirectMember: direct } = await isUserCompanyMember(
        currentUser.id,
        data.id,
        effectiveIsAdmin
      );
      if (cancelled) return;
      setIsMember(member);
      setIsDirectMember(direct);
      if (!member) {
        setError("You are not a member of this company");
        setIsLoading(false);
        return;
      }

      setFormData({
        name: data.name || "",
        description: data.description || "",
        website: data.website || "",
        email: data.email || "",
        country: data.country || "",
        location: data.location || "",
        tags: data.tags || "",
        seo_title: data.seo_title || "",
        seo_description: data.seo_description || "",
      });
      setIndustries(industriesData || []);

      if (data.id) {
        const { data: ids } = await getCompanyIndustries(data.id);
        if (!cancelled) setSelectedIndustryIds(ids || []);
      }
      if (!cancelled) setIsLoading(false);
    }

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isAdmin, slug]);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "companies");
      if (user?.id) fd.append("authorId", user.id);

      const res = await fetch("/api/upload-image", {
        method: "POST",
        body: fd,
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.asset_id) {
        throw new Error(result.error || "Upload failed");
      }

      const { data: updated, error: updateErr } = await updateCompany(company.id, {
        logo_url: result.url,
        image_ref: result.asset_id,
      });
      if (updateErr || !updated) {
        throw new Error(updateErr?.message || "Failed to save uploaded logo");
      }
      setCompany(updated);
      showToast("Logo updated successfully", "success");
    } catch (err) {
      console.error("Failed to upload logo:", err);
      showToast(err instanceof Error ? err.message : "Failed to upload logo", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const saveCompany = async (updates: Partial<FeaturedStartup>) => {
    if (!company) return;
    if (!formData.name.trim()) {
      showToast("Company name is required", "error");
      return;
    }
    setIsSaving(true);
    const { data, error } = await updateCompany(company.id, {
      ...formData,
      name: formData.name.trim(),
      ...updates,
    });

    if (!error && company.id) {
      await setCompanyIndustries(company.id, selectedIndustryIds);
    }

    if (error) {
      setError("Failed to save");
      showToast("Failed to save changes", "error");
    } else if (data) {
      setCompany(data);
      showToast("Changes saved successfully", "success");
    }
    setIsSaving(false);
  };

  const handleSave = () => saveCompany({});

  const isCompanyPublished =
    company?.is_published === true || company?.status === "published";

  const handleTogglePublish = async () => {
    if (!company) return;
    const nextPublished = !isCompanyPublished;
    await saveCompany({
      is_published: nextPublished,
      status: nextPublished ? "published" : "draft",
    });
    setShowPublishModal(false);
  };

  const handleLeaveCompany = async () => {
    if (!company || !user) return;
    const { error } = await removeUserCompany(user.id, company.id);
    setShowDeleteModal(false);
    if (error) {
      setError("Failed to leave company");
      showToast("Failed to leave company", "error");
    } else {
      showToast("You have left the company", "success");
      window.location.href = "/";
    }
  };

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
        <Link href="/" className="text-[#3182ce] hover:underline">Go back home</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb items={[
          { label: "Company", href: `/${slug}` },
          { label: "Edit Profile", href: `/${slug}/profile` },
        ]} />

        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="h-20"></div>

          <div className="px-8 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 -mt-12 mb-6">
              <div className="flex items-end gap-4">
                <div className="relative group">
                  <div className="w-24 h-24 rounded-2xl bg-white border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                    {isUploading ? (
                      <Loader2 className="w-8 h-8 text-gray-300 animate-spin" />
                    ) : company.logo_url || company.image_ref ? (
                      <CompanyLogo company={company} size="lg" className="w-full h-full rounded-xl" />
                    ) : (
                      <Building2 className="w-10 h-10 text-gray-300" />
                    )}
                  </div>
                  <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoChange}
                      disabled={isUploading}
                    />
                    {isUploading ? (
                      <Loader2 className="w-5 h-5 text-white animate-spin" />
                    ) : (
                      <span className="text-xs text-white font-medium">
                        Change
                      </span>
                    )}
                  </label>
                </div>
                <div className="pb-2">
                  <h1 className="text-2xl font-bold text-gray-900">
                    {company.name}
                  </h1>
                  {selectedIndustryIds.length > 0 && (
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Briefcase className="w-4 h-4" />
                      {industries.filter(i => selectedIndustryIds.includes(i.id)).map(i => i.name).join(", ")}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(true)}
                  disabled={isSaving}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-colors border disabled:opacity-50 ${
                    isCompanyPublished
                      ? "text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200"
                      : "text-green-700 bg-green-50 hover:bg-green-100 border-green-200"
                  }`}
                >
                  {isCompanyPublished ? (
                    <>
                      <EyeOff className="w-4 h-4" />
                      Unpublish
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      Publish
                    </>
                  )}
                </button>
                {isDirectMember && (
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    className="px-4 py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors border border-red-200"
                  >
                    Leave Company
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-6">
              {company.description && (
                <div>
                  <h2 className="text-sm font-semibold text-gray-900 mb-2">About</h2>
                  <p className="text-gray-600 leading-relaxed">{company.description}</p>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {company.location && (
                  <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-lg bg-[#3182ce]/10 flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-[#3182ce]" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Location</p>
                      <p className="text-sm font-medium text-gray-900">{company.location}</p>
                    </div>
                  </div>
                )}

                {company.country && (
                  <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-lg bg-[#3182ce]/10 flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-[#3182ce]" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Country</p>
                      <p className="text-sm font-medium text-gray-900">{company.country}</p>
                    </div>
                  </div>
                )}

                {company.website && (
                  <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-lg bg-[#3182ce]/10 flex items-center justify-center">
                      <Globe className="w-5 h-5 text-[#3182ce]" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Website</p>
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-[#3182ce] hover:underline flex items-center gap-1"
                      >
                        Visit Website
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                {company.email && (
                  <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                    <div className="w-10 h-10 rounded-lg bg-[#3182ce]/10 flex items-center justify-center">
                      <Mail className="w-5 h-5 text-[#3182ce]" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Email</p>
                      <p className="text-sm font-medium text-gray-900">{company.email}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-gray-900">Edit Company Profile</h2>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>

          <div className="grid gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Company Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Description / Bio</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={4}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all resize-none"
                placeholder="Tell people about your company..."
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Globe className="w-4 h-4 inline mr-1" /> Website
                </label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Mail className="w-4 h-4 inline mr-1" /> Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="contact@company.com"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <MapPin className="w-4 h-4 inline mr-1" /> Country
                </label>
                <input
                  type="text"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="e.g. Rwanda"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <MapPin className="w-4 h-4 inline mr-1" /> Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g. Kigali, Rwanda"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Industry</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto border border-gray-200 rounded-xl p-3">
                {industries.map((ind) => (
                  <label key={ind.id} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded-lg">
                    <input
                      type="checkbox"
                      checked={selectedIndustryIds.includes(ind.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIndustryIds([...selectedIndustryIds, ind.id]);
                        } else {
                          setSelectedIndustryIds(selectedIndustryIds.filter(id => id !== ind.id));
                        }
                      }}
                      className="w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce]"
                    />
                    <span className="text-sm text-gray-700">{ind.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <h3 className="text-md font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5" />
                SEO Settings
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    SEO Title
                  </label>
                  <input
                    type="text"
                    value={formData.seo_title}
                    onChange={(e) => setFormData({ ...formData, seo_title: e.target.value })}
                    placeholder="Custom search engine title"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    SEO Description
                  </label>
                  <textarea
                    value={formData.seo_description}
                    onChange={(e) => setFormData({ ...formData, seo_description: e.target.value })}
                    rows={3}
                    placeholder="Brief meta description for search results..."
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    <Tags className="w-4 h-4 inline mr-1" /> Tags
                  </label>
                  <input
                    type="text"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    placeholder="Comma-separated tags"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showDeleteModal && (
        <ConfirmationModal
          isOpen={showDeleteModal}
          title="Leave Company"
          message={`Are you sure you want to leave "${company.name}"? You will lose access to manage this company and its events and opportunities.`}
          confirmLabel="Leave Company"
          onConfirm={handleLeaveCompany}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}

      {showPublishModal && (
        <ConfirmationModal
          isOpen={showPublishModal}
          title={isCompanyPublished ? "Unpublish Company" : "Publish Company"}
          message={
            isCompanyPublished
              ? `Hide "${company.name}" from public listings and set it to draft?`
              : `Make "${company.name}" visible in public company listings?`
          }
          confirmLabel={isCompanyPublished ? "Unpublish" : "Publish"}
          variant={isCompanyPublished ? "warning" : "info"}
          onConfirm={handleTogglePublish}
          onCancel={() => setShowPublishModal(false)}
        />
      )}
    </div>
  );
}
