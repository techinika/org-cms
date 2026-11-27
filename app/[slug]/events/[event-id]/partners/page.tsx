"use client";

import { useState, useEffect, use, useRef, useCallback } from "react";
import Link from "next/link";
import { Building2, Loader2, Plus, Trash2, Pencil, Upload } from "lucide-react";
import { Event, FeaturedStartup } from "@/types/company";
import {
  getEventById,
  getAllCompanies,
  getAssetById,
  workerFetch,
} from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { useToast } from "@/components/ui/Toast";
import CompanyLogo from "@/components/ui/CompanyLogo";

interface EventCompany {
  id: number;
  event_id: string;
  company_id: string;
  relationship: string;
  note: string | null;
  company?: FeaturedStartup;
}

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventPartnersPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const { showToast } = useToast();
  const [event, setEvent] = useState<Event | null>(null);
  const [partners, setPartners] = useState<EventCompany[]>([]);
  const [companies, setCompanies] = useState<FeaturedStartup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [relationship, setRelationship] = useState<string>("partner");
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateNew, setShowCreateNew] = useState(false);
  const [newCompany, setNewCompany] = useState({
    name: "",
    description: "",
    logo_url: "",
    image_ref: "",
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPartner, setEditingPartner] = useState<EventCompany | null>(null);
  const [editRelationship, setEditRelationship] = useState("partner");
  const [confirmRemove, setConfirmRemove] = useState<{
    open: boolean;
    partner: EventCompany | null;
  }>({ open: false, partner: null });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    const [eventResult, partnersRes, allCompaniesResult] = await Promise.all([
      getEventById(eventId),
      workerFetch(`/api/events/${eventId}/partners`),
      getAllCompanies(),
    ]);

    if (eventResult.error || !eventResult.data) {
      setError("Event not found");
      setIsLoading(false);
      return;
    }

    setEvent(eventResult.data);

    let partnersData: EventCompany[] = partnersRes.ok ? await partnersRes.json() : [];
    if (partnersData.length > 0) {
      partnersData = await Promise.all(
        partnersData.map(async (p) => {
          if (p.company?.image_ref && !p.company.logo_url) {
            const { data: asset } = await getAssetById(p.company.image_ref);
            if (asset) {
              return { ...p, company: { ...p.company, logo_url: asset.url } };
            }
          }
          return p;
        })
      );
    }
    setPartners(partnersData);

    let allCompanies = allCompaniesResult.data || [];
    if (allCompanies.length > 0) {
      allCompanies = await Promise.all(
        allCompanies.map(async (company) => {
          if (company.image_ref && !company.logo_url) {
            const { data: asset } = await getAssetById(company.image_ref);
            if (asset) {
              return { ...company, logo_url: asset.url };
            }
          }
          return company;
        })
      );
    }
    setCompanies(allCompanies);
    setIsLoading(false);
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.replace(getAuthRedirectUrl());
        return;
      }
      await fetchData();
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, fetchData]);

  useEffect(() => {
    if (!logoPreview || !logoPreview.startsWith("blob:")) return;
    return () => {
      URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  useEffect(() => {
    if (!showAddModal && !showEditModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAddModal(false);
        setShowCreateNew(false);
        setLogoPreview(null);
        setShowEditModal(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showAddModal, showEditModal]);

  const handleAddPartner = async () => {
    if (!selectedCompany) return;
    setSaving(true);

    const res = await workerFetch(`/api/events/${eventId}/partners`, {
      method: "POST",
      body: JSON.stringify({
        company_id: selectedCompany,
        relationship,
      }),
    });

    setSaving(false);
    if (!res.ok) {
      showToast("Failed to add partner", "error");
    } else {
      showToast("Partner added", "success");
      setShowAddModal(false);
      setSelectedCompany(null);
      setRelationship("partner");
      fetchData();
    }
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLogoPreview(URL.createObjectURL(file));
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "companies");
      const res = await fetch("/api/upload-image", {
        method: "POST",
        body: fd,
      });
      const result = await res.json().catch(() => ({}));

      if (!res.ok || !result.asset_id) {
        throw new Error(result.error || "Upload failed");
      }

      setNewCompany((prev) => ({
        ...prev,
        logo_url: result.url,
        image_ref: result.asset_id,
      }));
    } catch (err) {
      setLogoPreview(null);
      showToast(err instanceof Error ? err.message : "Failed to upload logo", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateCompany = async () => {
    if (!newCompany.name.trim()) return;
    setSaving(true);

    const createRes = await workerFetch("/api/companies", {
      method: "POST",
      body: JSON.stringify({
        name: newCompany.name.trim(),
        description: newCompany.description || "Partner for event",
        logo_url: newCompany.logo_url || null,
        image_ref: newCompany.image_ref || null,
        slug:
          newCompany.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
          "-" +
          Date.now().toString(36),
        claimed: false,
      }),
    });

    if (!createRes.ok) {
      showToast("Failed to create company", "error");
    } else {
      const created = await createRes.json();
      const linkRes = await workerFetch(`/api/events/${eventId}/partners`, {
        method: "POST",
        body: JSON.stringify({
          company_id: created.id,
          relationship,
        }),
      });
      if (!linkRes.ok) {
        showToast("Company created, but failed to link as partner", "error");
      } else {
        showToast("Company created and added", "success");
      }
      setShowAddModal(false);
      setNewCompany({ name: "", description: "", logo_url: "", image_ref: "" });
      setLogoPreview(null);
      setShowCreateNew(false);
      fetchData();
    }
    setSaving(false);
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove.partner) return;
    const id = confirmRemove.partner.id;
    setSaving(true);
    const res = await workerFetch(`/api/events/${eventId}/partners/${id}`, {
      method: "DELETE",
    });
    setSaving(false);
    setConfirmRemove({ open: false, partner: null });
    if (!res.ok) {
      showToast("Failed to remove partner", "error");
    } else {
      showToast("Partner removed", "success");
      fetchData();
    }
  };

  const openEdit = (p: EventCompany) => {
    setEditingPartner(p);
    setEditRelationship(p.relationship || "partner");
    setShowEditModal(true);
  };

  const handleEditPartner = async () => {
    if (!editingPartner) return;
    setSaving(true);
    const res = await workerFetch(`/api/events/${eventId}/partners/${editingPartner.id}`, {
      method: "PATCH",
      body: JSON.stringify({ relationship: editRelationship }),
    });
    setSaving(false);
    if (!res.ok) {
      showToast("Failed to update partner", "error");
    } else {
      showToast("Partner updated", "success");
      setShowEditModal(false);
      setEditingPartner(null);
      fetchData();
    }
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
            { label: "Partners", href: `/${slug}/events/${eventId}/partners` },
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
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <Building2 className="w-6 h-6 text-orange-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">Partners &amp; Sponsors</h1>
                <p className="text-sm text-gray-500 truncate">{event.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Partner
            </button>
          </div>
        </div>

        {partners.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 bg-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-orange-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No partners added</h2>
            <p className="text-gray-500">
              Add partners and sponsors to showcase them on the event page.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200">
            {partners.map((p) => (
              <div
                key={p.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                    {p.company && <CompanyLogo company={p.company} size="md" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{p.company?.name}</p>
                    <span
                      className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full capitalize ${
                        p.relationship === "sponsor"
                          ? "bg-purple-100 text-purple-700"
                          : p.relationship === "organizer"
                          ? "bg-blue-100 text-blue-700"
                          : p.relationship === "supporter"
                          ? "bg-teal-100 text-teal-700"
                          : "bg-orange-100 text-orange-700"
                      }`}
                    >
                      {p.relationship}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    aria-label={`Edit ${p.company?.name}`}
                    className="p-2 text-gray-400 hover:text-[#3182ce] hover:bg-blue-50 rounded-xl transition-colors"
                  >
                    <Pencil className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove({ open: true, partner: p })}
                    disabled={saving}
                    aria-label={`Remove ${p.company?.name}`}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => {
              setShowAddModal(false);
              setShowCreateNew(false);
              setLogoPreview(null);
            }}
          />
          <div className="relative bg-white rounded-2xl w-full max-w-lg p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              {showCreateNew ? "Create Company" : "Add Partner"}
            </h2>

            {!showCreateNew ? (
              <>
                <div className="mb-4">
                  <input
                    type="text"
                    placeholder="Search companies..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="input-base"
                  />
                </div>
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateNew(true)}
                    className="w-full p-3 rounded-xl border-2 border-dashed border-gray-300 text-gray-500 hover:border-[#3182ce] hover:text-[#3182ce] flex items-center justify-center gap-2"
                  >
                    <Plus className="w-5 h-5" />
                    Create New Company
                  </button>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Relationship Type</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["partner", "sponsor", "organizer", "supporter"] as const).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setRelationship(type)}
                          className={`px-3 py-2 rounded-xl text-sm font-medium capitalize border ${
                            relationship === type
                              ? "bg-[#3182ce]/5 text-[#3182ce] border-[#3182ce]"
                              : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          {type}
                        </button>
                      )
                    )}
                  </div>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {companies
                    .filter((c) => !partners.some((p) => p.company_id === c.id))
                    .filter((c) => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((company) => (
                      <button
                        type="button"
                        key={company.id}
                        onClick={() => setSelectedCompany(company.id)}
                        className={`w-full p-3 rounded-xl text-left flex items-center gap-3 border ${
                          selectedCompany === company.id
                            ? "border-[#3182ce] bg-[#3182ce]/5"
                            : "border-gray-200"
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                          <CompanyLogo company={company} size="sm" />
                        </div>
                        <span className="font-medium truncate">{company.name}</span>
                      </button>
                    ))}
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Company Name *</label>
                  <input
                    value={newCompany.name}
                    onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                    className="input-base"
                    placeholder="Company name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Relationship Type</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(["partner", "sponsor", "organizer", "supporter"] as const).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setRelationship(type)}
                          className={`px-3 py-2 rounded-xl text-sm font-medium capitalize border ${
                            relationship === type
                              ? "bg-[#3182ce]/5 text-[#3182ce] border-[#3182ce]"
                              : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          {type}
                        </button>
                      )
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Logo</label>
                  <div className="flex items-center gap-4">
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#3182ce] hover:bg-blue-50 transition-all cursor-pointer flex items-center justify-center overflow-hidden bg-gray-50 flex-shrink-0"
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
                      Upload a logo for the company
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Description</label>
                  <textarea
                    value={newCompany.description}
                    onChange={(e) =>
                      setNewCompany({ ...newCompany, description: e.target.value })
                    }
                    className="input-base resize-none"
                    rows={3}
                    placeholder="Short description..."
                  />
                </div>
              </div>
            )}
            <div className="flex gap-3 mt-6">
              {showCreateNew && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateNew(false);
                    setLogoPreview(null);
                    setNewCompany({ name: "", description: "", logo_url: "", image_ref: "" });
                  }}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setLogoPreview(null);
                }}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={showCreateNew ? handleCreateCompany : handleAddPartner}
                disabled={
                  saving || (showCreateNew ? !newCompany.name.trim() : !selectedCompany)
                }
                className="flex-1 px-4 py-2 bg-[#3182ce] text-white rounded-xl hover:bg-[#2c5cb8] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                ) : showCreateNew ? (
                  "Create & Add"
                ) : (
                  "Add"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && editingPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowEditModal(false)} />
          <div className="relative bg-white rounded-2xl w-full max-w-lg p-5 sm:p-6">
            <h2 className="text-lg font-semibold mb-4">Edit Partner</h2>
            <p className="text-sm text-gray-500 mb-4">{editingPartner.company?.name}</p>

            <label className="block text-sm font-medium mb-2">Relationship Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
              {(["partner", "sponsor", "organizer", "supporter"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setEditRelationship(type)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium capitalize border ${
                    editRelationship === type
                      ? "bg-[#3182ce]/5 text-[#3182ce] border-[#3182ce]"
                      : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEditPartner}
                disabled={saving}
                className="flex-1 px-4 py-2 bg-[#3182ce] text-white rounded-xl hover:bg-[#2c5cb8] disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmRemove.open}
        title="Remove Partner"
        message={`Are you sure you want to remove "${confirmRemove.partner?.company?.name}" from this event?`}
        confirmLabel="Remove"
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmRemove({ open: false, partner: null })}
      />
    </div>
  );
}