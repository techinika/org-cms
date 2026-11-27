"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { use } from "react";
import Link from "next/link";
import {
  Briefcase,
  Loader2,
  MoreVertical,
  Trash2,
  Plus,
  MapPin,
  Search,
  Users,
  Pencil,
  Eye,
} from "lucide-react";
import { FeaturedStartup, Opportunity } from "@/types/company";
import {
  getCompanyBySlug,
  getCompanyOpportunities,
  workerFetch,
  isUserCompanyMember,
} from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";

function getOpportunityStatusBadge(status?: string | null): string {
  const normalized = (status || "draft").toLowerCase();
  if (normalized === "open" || normalized === "published") {
    return "bg-green-100 text-green-700";
  }
  if (normalized === "closed") {
    return "bg-red-100 text-red-700";
  }
  return "bg-gray-100 text-gray-600";
}

export default function CompanyOpportunitiesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { showToast } = useToast();
  const [company, setCompany] = useState<FeaturedStartup | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ open: boolean; opp: Opportunity | null }>({
    open: false,
    opp: null,
  });
  const [isMember, setIsMember] = useState<boolean | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const menuContainerRef = useRef<HTMLDivElement>(null);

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

      const { data: oppData } = await getCompanyOpportunities(companyData.id);
      if (cancelled) return;
      setOpportunities(oppData || []);
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!showMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setShowMenu(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowMenu(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showMenu]);

  const handleConfirmDelete = async () => {
    if (!confirmDelete.opp) return;
    const targetId = confirmDelete.opp.id;
    setDeletingId(targetId);
    const res = await workerFetch(`/api/opportunities/${targetId}`, { method: "DELETE" });
    setDeletingId(null);
    setConfirmDelete({ open: false, opp: null });
    if (res.ok) {
      setOpportunities((prev) => prev.filter((o) => o.id !== targetId));
      showToast("Opportunity deleted successfully", "success");
    } else {
      showToast("Failed to delete opportunity", "error");
    }
    setShowMenu(null);
  };

  const filteredOpportunities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opportunities.filter((opp) => {
      const normalizedStatus = (opp.status || "draft").toLowerCase();
      if (statusFilter !== "all") {
        if (statusFilter === "open" && normalizedStatus !== "open" && normalizedStatus !== "published") {
          return false;
        }
        if (statusFilter === "draft" && normalizedStatus !== "draft") {
          return false;
        }
        if (statusFilter === "closed" && normalizedStatus !== "closed") {
          return false;
        }
      }
      if (!q) return true;
      return (
        opp.title?.toLowerCase().includes(q) ||
        opp.type?.toLowerCase().includes(q) ||
        opp.location?.toLowerCase().includes(q)
      );
    });
  }, [opportunities, searchQuery, statusFilter]);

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
            { label: "Opportunities", href: `/${slug}/opportunities` },
          ]}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Company Opportunities</h1>
              <p className="text-sm text-gray-500 mt-1">
                Manage opportunities for {company.name}
              </p>
            </div>
            <Link
              href={`/${slug}/opportunities/new`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create Opportunity
            </Link>
          </div>

          {opportunities.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, type, or location..."
                  className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-sm bg-white w-full sm:w-44"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open / Published</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          )}
        </div>

        {opportunities.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-2xl flex items-center justify-center mb-4">
                <Briefcase className="w-8 h-8 text-purple-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No opportunities yet</h2>
              <p className="text-gray-500 max-w-sm mb-6">
                Create job openings, internships, or grants for {company.name}
              </p>
              <Link
                href={`/${slug}/opportunities/new`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Opportunity
              </Link>
            </div>
          </div>
        ) : filteredOpportunities.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
            <Briefcase className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">No matching opportunities</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
              className="mt-3 text-sm text-[#3182ce] hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div
            ref={menuContainerRef}
            className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200"
          >
            {filteredOpportunities.map((opp) => (
              <div
                key={opp.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                  <Link
                    href={`/${slug}/opportunities/${opp.id}`}
                    className="w-12 h-12 sm:w-14 sm:h-14 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0"
                  >
                    <Briefcase className="w-6 h-6 sm:w-7 sm:h-7 text-purple-600" />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/${slug}/opportunities/${opp.id}`}
                      className="font-medium text-gray-900 hover:text-[#3182ce] transition-colors block truncate"
                    >
                      {opp.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500 mt-0.5">
                      <span>{opp.type}</span>
                      {opp.location && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {opp.location}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-15 sm:pl-0 flex-shrink-0">
                  <div className="sm:text-right flex flex-wrap sm:flex-col items-center sm:items-end gap-2 sm:gap-0.5">
                    {opp.expires_at && (
                      <p className="text-xs sm:text-sm text-gray-500">
                        Due: {new Date(opp.expires_at).toLocaleDateString()}
                      </p>
                    )}
                    {opp.application_link && opp.application_link !== "apply" && (
                      <p className="text-xs text-purple-600">
                        {opp.external_link_clicks || 0} clicks
                      </p>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${getOpportunityStatusBadge(
                        opp.status
                      )}`}
                    >
                      {opp.status || "Draft"}
                    </span>
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMenu(showMenu === opp.id ? null : opp.id)}
                      aria-label={`Actions for ${opp.title}`}
                      className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
                    >
                      <MoreVertical className="w-5 h-5 text-gray-400" />
                    </button>
                    {showMenu === opp.id && (
                      <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-lg border border-gray-200 py-1 z-20">
                        <Link
                          href={`/${slug}/opportunities/${opp.id}`}
                          onClick={() => setShowMenu(null)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <Eye className="w-4 h-4" />
                          Overview
                        </Link>
                        <Link
                          href={`/${slug}/opportunities/${opp.id}/applications`}
                          onClick={() => setShowMenu(null)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <Users className="w-4 h-4" />
                          Applications
                        </Link>
                        <Link
                          href={`/${slug}/opportunities/${opp.id}/edit`}
                          onClick={() => setShowMenu(null)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                        >
                          <Pencil className="w-4 h-4" />
                          Edit Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setShowMenu(null);
                            setConfirmDelete({ open: true, opp });
                          }}
                          disabled={deletingId === opp.id}
                          className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                        >
                          {deletingId === opp.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmDelete.open}
        title="Delete Opportunity"
        message={`Are you sure you want to delete "${confirmDelete.opp?.title}"? This action cannot be undone.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, opp: null })}
      />
    </div>
  );
}