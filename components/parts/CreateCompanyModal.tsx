"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Upload,
  Building2,
  Loader2,
  Search,
  CheckCircle,
  Plus,
} from "lucide-react";
import { FeaturedStartup } from "@/types/company";
import {
  searchCompanies,
  claimCompany,
  removeUserCompany,
  createCompany,
  deleteCompany,
  workerFetch,
} from "@/lib/worker";
import CompanyLogo from "../ui/CompanyLogo";
import { useToast } from "../ui/Toast";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (company: FeaturedStartup) => void;
  userId?: string;
  userCompanyIds?: string[];
  userPendingCompanyIds?: string[];
  userRejectedCompanyIds?: string[];
}

function parseErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // Plain text error
  }
  return raw;
}

export default function CreateCompanyModal({
  isOpen,
  onClose,
  onCreated,
  userId,
  userCompanyIds = [],
  userPendingCompanyIds = [],
  userRejectedCompanyIds = [],
}: Props) {
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FeaturedStartup[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    logo_url: "",
    image_ref: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedCompany, setSelectedCompany] = useState<FeaturedStartup | null>(null);
  const [claiming, setClaiming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleClose = useCallback(() => {
    setFormData({ name: "", description: "", logo_url: "", image_ref: "" });
    setLogoPreview(null);
    setSearchQuery("");
    setSearchResults([]);
    setSelectedCompany(null);
    setShowCreateForm(false);
    setErrors({});
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!logoPreview || !logoPreview.startsWith("blob:")) return;
    return () => {
      URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      let cancelled = false;
      searchTimeoutRef.current = setTimeout(async () => {
        setIsSearching(true);
        try {
          const { data } = await searchCompanies(trimmed);
          if (!cancelled) setSearchResults(data || []);
        } catch (error) {
          console.error("Search failed:", error);
        } finally {
          if (!cancelled) setIsSearching(false);
        }
      }, 300);

      return () => {
        cancelled = true;
        if (searchTimeoutRef.current) {
          clearTimeout(searchTimeoutRef.current);
        }
      };
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrors((prev) => ({ ...prev, logo: "" }));
    const previewUrl = URL.createObjectURL(file);
    setLogoPreview(previewUrl);

    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "companies");
      if (userId) fd.append("authorId", userId);

      const res = await fetch("/api/upload-image", {
        method: "POST",
        body: fd,
      });
      const result = await res.json().catch(() => ({}));

      if (!res.ok || !result.asset_id) {
        throw new Error(result.error || "Upload failed");
      }

      setFormData((prev) => ({
        ...prev,
        logo_url: result.url,
        image_ref: result.asset_id,
      }));
    } catch (error) {
      console.error("Failed to upload logo:", error);
      setLogoPreview(null);
      const message = error instanceof Error ? error.message : "Failed to upload logo";
      setErrors((prev) => ({ ...prev, logo: message }));
      showToast(message, "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleClaimCompany = async () => {
    if (!selectedCompany || !userId) return;

    setClaiming(true);
    setErrors((prev) => ({ ...prev, submit: "" }));
    try {
      const { error: claimError } = await claimCompany(userId, selectedCompany.id, userId);

      if (claimError) throw claimError;

      showToast(
        selectedCompany.claimed
          ? `Join request sent for ${selectedCompany.name}`
          : `Claim request submitted for ${selectedCompany.name}`,
        "success"
      );
      onCreated(selectedCompany);
      handleClose();
    } catch (error) {
      console.error("Failed to request to join company:", error);
      const message = parseErrorMessage(error, "Failed to submit request. Please try again.");
      setErrors((prev) => ({
        ...prev,
        submit: message,
      }));
      showToast(message, "error");
    } finally {
      setClaiming(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!selectedCompany || !userId) return;

    setClaiming(true);
    setErrors((prev) => ({ ...prev, submit: "" }));
    try {
      const { error: cancelError } = await removeUserCompany(userId, selectedCompany.id);

      if (cancelError) throw cancelError;

      showToast("Request cancelled", "success");
      onCreated(selectedCompany);
      handleClose();
    } catch (error) {
      console.error("Failed to cancel request:", error);
      const message = parseErrorMessage(error, "Failed to cancel request. Please try again.");
      setErrors((prev) => ({
        ...prev,
        submit: message,
      }));
      showToast(message, "error");
    } finally {
      setClaiming(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) {
      newErrors.name = "Company name is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const generateSlug = (name: string) => {
    const timestamp = Date.now().toString(36);
    const base = slugify(name) || "company";
    return `${base}-${timestamp}`;
  };

  const handleCreateNewCompany = async () => {
    if (!validateForm() || !userId) return;

    setIsLoading(true);
    setErrors((prev) => ({ ...prev, submit: "" }));
    let createdCompanyId: string | null = null;
    try {
      const tempSlug = generateSlug(formData.name);
      const { data, error } = await createCompany({
        name: formData.name.trim(),
        description: formData.description.trim() || "",
        slug: tempSlug,
        logo_url: formData.logo_url || null,
        image_ref: formData.image_ref || null,
        lang: "english",
        is_featured: true,
        status: "published",
        claimed: true,
        roles: ["Hiring", "Partner"],
      });

      if (error) throw error;
      if (!data) throw new Error("Failed to create company");
      createdCompanyId = data.id;

      const userRes = await workerFetch(`/api/companies/${data.id}/users`, {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          role: "creator",
          status: "accepted",
          added_by: userId,
        }),
      });

      if (!userRes.ok && userRes.status !== 409) {
        const assocError = await userRes.text();
        await deleteCompany(data.id).catch(() => {});
        throw new Error(assocError || "Failed to link creator to company");
      }

      showToast(`${data.name} created successfully`, "success");
      onCreated(data);
      handleClose();
    } catch (error) {
      console.error("Failed to create company:", error);
      const message = parseErrorMessage(
        error,
        createdCompanyId
          ? "Failed to complete company setup. Please try again."
          : "Failed to create company"
      );
      setErrors((prev) => ({ ...prev, submit: message }));
      showToast(message, "error");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const canShowCreateSection =
    !selectedCompany &&
    searchQuery.trim().length >= 2 &&
    !isSearching &&
    (searchResults.length === 0 || showCreateForm);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#3182ce] rounded-xl flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-lg text-gray-900">
                Add Company
              </h3>
              <p className="text-xs text-gray-500">Create or claim a company</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Company Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                autoFocus
                className={`w-full pl-12 pr-4 py-2.5 border rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all ${
                  errors.name ? "border-red-500" : "border-gray-200"
                }`}
                placeholder="Search or enter company name..."
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  setSelectedCompany(null);
                  setShowCreateForm(false);
                  if (val.trim().length < 2) {
                    setSearchResults([]);
                  }
                  setFormData((prev) => ({ ...prev, name: val }));
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
              />
              {isSearching && (
                <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 animate-spin" />
              )}
            </div>
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name}</p>
            )}

            {searchResults.length > 0 && !selectedCompany && !showCreateForm && (
              <div className="mt-2 space-y-2">
                <div className="border border-gray-200 rounded-xl max-h-48 overflow-y-auto">
                  {searchResults.map((company) => {
                    const isMember = userCompanyIds.includes(company.id);
                    const isPending = userPendingCompanyIds.includes(company.id);
                    const isRejected = userRejectedCompanyIds.includes(company.id);
                    return (
                      <button
                        key={company.id}
                        type="button"
                        onClick={() => {
                          setSelectedCompany(company);
                          setSearchQuery(company.name);
                          setShowCreateForm(false);
                        }}
                        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 border-b border-gray-100 last:border-0"
                      >
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                          <CompanyLogo company={company} size="sm" />
                        </div>
                        <div className="text-left min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {company.name}
                          </p>
                          {company.description && (
                            <p className="text-xs text-gray-500 truncate max-w-[200px]">
                              {company.description}
                            </p>
                          )}
                        </div>
                        {isMember ? (
                          <span className="ml-auto text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full flex-shrink-0">
                            Member
                          </span>
                        ) : isPending ? (
                          <span className="ml-auto text-xs text-orange-600 bg-orange-50 px-2 py-1 rounded-full flex-shrink-0">
                            Pending Request
                          </span>
                        ) : isRejected ? (
                          <span className="ml-auto text-xs text-red-600 bg-red-50 px-2 py-1 rounded-full flex-shrink-0">
                            Rejected
                          </span>
                        ) : company.claimed ? (
                          <span className="ml-auto text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-full flex-shrink-0">
                            Claimed
                          </span>
                        ) : (
                          <span className="ml-auto text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full flex-shrink-0">
                            Unclaimed
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormData((prev) => ({ ...prev, name: searchQuery.trim() }));
                    setShowCreateForm(true);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium text-[#3182ce] bg-blue-50/70 hover:bg-blue-50 border border-blue-200/70 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Not listed? Create &ldquo;{searchQuery.trim()}&rdquo; as a new company
                </button>
              </div>
            )}
          </div>

          {selectedCompany && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden">
                  <CompanyLogo company={selectedCompany} size="md" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">
                    {selectedCompany.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {userCompanyIds.includes(selectedCompany.id)
                      ? "You are a member"
                      : userPendingCompanyIds.includes(selectedCompany.id)
                      ? "Request awaiting approval"
                      : userRejectedCompanyIds.includes(selectedCompany.id)
                      ? "Previous request was rejected"
                      : selectedCompany.claimed
                      ? "Claimed"
                      : "Available to claim"}
                  </p>
                </div>
              </div>
              {selectedCompany.description && (
                <p className="text-sm text-gray-600 mb-3">
                  {selectedCompany.description}
                </p>
              )}
              {userCompanyIds.includes(selectedCompany.id) ? (
                <div className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-200 text-gray-600 font-medium rounded-lg">
                  <CheckCircle className="w-4 h-4" />
                  Already Part of Company
                </div>
              ) : userPendingCompanyIds.includes(selectedCompany.id) ? (
                <button
                  type="button"
                  onClick={handleCancelRequest}
                  disabled={claiming}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {claiming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Cancel Request
                    </>
                  )}
                </button>
              ) : selectedCompany.claimed ? (
                <button
                  type="button"
                  onClick={handleClaimCompany}
                  disabled={claiming}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {claiming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      {userRejectedCompanyIds.includes(selectedCompany.id)
                        ? "Request to Join Again"
                        : "Request to Join"}
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClaimCompany}
                  disabled={claiming}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {claiming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Claim This Company
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {canShowCreateSection && (
            <div className="py-4 bg-gray-50 rounded-xl">
              <div className="flex items-center justify-between px-4 mb-3">
                <p className="text-sm text-gray-600 font-medium">
                  {searchResults.length === 0
                    ? "No companies found with this name"
                    : "Create a new company profile"}
                </p>
                {searchResults.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="text-xs text-[#3182ce] hover:underline"
                  >
                    Back to search results
                  </button>
                )}
              </div>

              <div className="space-y-4 px-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Description
                  </label>
                  <textarea
                    className={`input-base resize-none${errors.description ? " border-red-500" : ""}`}
                    placeholder="Brief description of your company (optional)..."
                    rows={3}
                    value={formData.description}
                    onChange={(e) => {
                      setFormData({ ...formData, description: e.target.value });
                      if (errors.description)
                        setErrors({ ...errors, description: "" });
                    }}
                  />
                  {errors.description && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.description}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Logo
                  </label>
                  <div className="flex items-center gap-4">
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#3182ce] hover:bg-blue-50 transition-all cursor-pointer flex items-center justify-center overflow-hidden bg-gray-50"
                    >
                      {logoPreview ? (
                        <img
                          src={logoPreview}
                          alt="Logo preview"
                          className="w-full h-full object-cover"
                        />
                      ) : isUploading ? (
                        <Loader2 className="w-6 h-6 text-[#3182ce] animate-spin" />
                      ) : (
                        <Upload className="w-6 h-6 text-gray-400" />
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoChange}
                    />
                    <span className="text-xs text-gray-500">
                      Optional: Upload a logo
                    </span>
                  </div>
                  {errors.logo && (
                    <p className="text-xs text-red-500 mt-1.5">{errors.logo}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCreateNewCompany}
                  disabled={isLoading || isUploading || !userId}
                  className="w-full px-5 py-2.5 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5cb8] rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create New Company
                </button>
              </div>
            </div>
          )}

          {errors.submit && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-sm text-red-600">{errors.submit}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}