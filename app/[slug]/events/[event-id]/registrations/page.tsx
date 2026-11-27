"use client";

import { useState, useEffect, use, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Loader2,
  Users,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  QrCode,
  Camera,
  Download,
  CheckCheck,
  LogIn,
  X,
  BarChart3,
  HelpCircle,
  Sun,
  Maximize2,
  Smartphone,
  MoveHorizontal,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Event } from "@/types/company";
import { getEventById, workerFetch } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";
import { QRCodeSVG as QRCode } from "qrcode.react";
import { Html5Qrcode } from "html5-qrcode";
import { useToast } from "@/components/ui/Toast";

function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const escaped = str.replace(/"/g, '""');
  const safe = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${safe}"`;
}

interface Registration {
  id: string;
  event_id: string;
  user_id: string;
  ticket_id: string | null;
  status: string;
  checked_in: boolean | null;
  created_at: string;
  user?: {
    name: string;
    email: string;
    avatar_url?: string;
  };
  ticket?: {
    name: string;
    price: number;
  };
}

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventRegistrationsPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const { showToast } = useToast();
  const [event, setEvent] = useState<Event | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedReg, setSelectedReg] = useState<Registration | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [isCheckingInCode, setIsCheckingInCode] = useState(false);
  const [lastCheckedInReg, setLastCheckedInReg] = useState<Registration | null>(null);
  const [showScanHelp, setShowScanHelp] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const autoOpenedRef = useRef(false);

  const handleDownloadQrPng = async (reg: Registration) => {
    const svg = document.getElementById("registration-qr-svg") as SVGSVGElement | null;
    if (!svg) {
      showToast("QR code is not ready yet", "error");
      return;
    }

    setIsDownloadingPng(true);
    try {
      const cloned = svg.cloneNode(true) as SVGSVGElement;
      cloned.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const serialized = new XMLSerializer().serializeToString(cloned);
      const svgBlob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error("Failed to render QR SVG"));
          image.src = svgUrl;
        });

        const canvasSize = 512;
        const padding = 32;
        const canvas = document.createElement("canvas");
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Canvas context unavailable");
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvasSize, canvasSize);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          img,
          padding,
          padding,
          canvasSize - padding * 2,
          canvasSize - padding * 2
        );

        const pngBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((blob) => resolve(blob), "image/png")
        );

        const a = document.createElement("a");
        a.download = `qr-${reg.id}.png`;

        if (pngBlob) {
          const pngUrl = URL.createObjectURL(pngBlob);
          a.href = pngUrl;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(pngUrl);
        } else {
          a.href = canvas.toDataURL("image/png");
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        showToast("QR code saved as PNG", "success");
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    } catch {
      showToast("Failed to export QR code as PNG", "error");
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleDownloadQrSvg = (reg: Registration) => {
    const svg = document.getElementById("registration-qr-svg") as SVGSVGElement | null;
    if (!svg) return;
    const cloned = svg.cloneNode(true) as SVGSVGElement;
    cloned.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const serialized = new XMLSerializer().serializeToString(cloned);
    const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${reg.id}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const checkAuth = async () => {
    const authResult = await checkAuthClient();
    if (!authResult.authenticated || !authResult.user) {
      window.location.replace(getAuthRedirectUrl());
      return;
    }
    fetchData();
  };

  const fetchData = async () => {
    setIsLoading(true);
    const { data: eventData } = await getEventById(eventId);
    if (eventData) setEvent(eventData);

    const regRes = await workerFetch(`/api/events/${eventId}/registrations`);
    const regData = regRes.ok ? await regRes.json() : [];
    setRegistrations(regData || []);

    setIsLoading(false);
  };

  useEffect(() => {
    checkAuth();
  }, [slug, eventId]);

  const updateStatus = async (regId: string, newStatus: string) => {
    const res = await workerFetch(`/api/events/${eventId}/registrations/${regId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) {
      showToast("Failed to update status", "error");
    } else {
      showToast("Status updated", "success");
      fetchData();
    }
  };

  const toggleCheckIn = async (reg: Registration) => {
    const res = await workerFetch(`/api/events/${eventId}/registrations/${reg.id}`, {
      method: "PATCH",
      body: JSON.stringify({ checked_in: !reg.checked_in }),
    });
    if (!res.ok) {
      showToast("Failed to update check-in", "error");
    } else {
      showToast(reg.checked_in ? "Guest checked out" : "Guest checked in", "success");
      fetchData();
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // Ignore if scanner was already stopped
      }
      try {
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const closeScannerModal = () => {
    void stopScanner();
    setShowScanner(false);
    setShowScanHelp(false);
    setScanResult(null);
    setLastCheckedInReg(null);
  };

  const extractRegistrationId = (raw: string): string => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("reg-")) {
      return trimmed.slice(4);
    }
    return trimmed;
  };

  const handleCheckInLookup = async (rawCodeOrEmail: string) => {
    const query = rawCodeOrEmail.trim();
    if (!query) return;

    const extractedId = extractRegistrationId(query);
    const matchedReg = registrations.find(
      (r) =>
        r.id === extractedId ||
        r.id === query ||
        r.user?.email?.toLowerCase() === query.toLowerCase(),
    );

    const targetId = matchedReg?.id || extractedId;
    setIsCheckingInCode(true);
    try {
      const res = await workerFetch(`/api/events/${eventId}/registrations/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify({ checked_in: true }),
      });
      if (!res.ok) {
        showToast("No matching registration found for this QR code", "error");
        return;
      }
      const updated = (await res.json().catch(() => null)) as Registration | null;
      const checkedReg = updated || matchedReg || null;
      setLastCheckedInReg(checkedReg);
      setManualCode("");
      showToast(
        checkedReg?.user?.name
          ? `Checked in ${checkedReg.user.name}`
          : "Guest checked in successfully",
        "success",
      );
      await fetchData();
    } finally {
      setIsCheckingInCode(false);
    }
  };

  const startScanner = async () => {
    setShowScanner(true);
    setShowScanHelp(false);
    setScanResult(null);
    setLastCheckedInReg(null);
    setScanning(true);

    setTimeout(() => {
      const qrRegionId = "qr-reader";
      const el = document.getElementById(qrRegionId);
      if (!el) {
        setScanning(false);
        return;
      }

      const html5Qrcode = new Html5Qrcode(qrRegionId);
      scannerRef.current = html5Qrcode;

      html5Qrcode
        .start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          async (decodedText: string) => {
            await stopScanner();
            setScanResult(decodedText);
            await handleCheckInLookup(decodedText);
          },
          () => {},
        )
        .catch(() => {
          scannerRef.current = null;
          showToast("Camera not available — use manual QR code or email check-in below", "info");
          setScanning(false);
        });
    }, 100);
  };

  useEffect(() => {
    if (!isLoading && event && !autoOpenedRef.current && typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get("checkin") === "1") {
        autoOpenedRef.current = true;
        const timer = setTimeout(() => {
          void startScanner();
        }, 0);
        return () => clearTimeout(timer);
      }
    }
  }, [isLoading, event]);

  useEffect(() => {
    if (!showScanHelp) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowScanHelp(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showScanHelp]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        const instance = scannerRef.current;
        scannerRef.current = null;
        void instance.stop().catch(() => {}).finally(() => {
          try {
            instance.clear();
          } catch {
            // Ignore cleanup errors
          }
        });
      }
    };
  }, []);

  const filteredRegs = registrations.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return r.user?.email?.toLowerCase().includes(query) || r.user?.name?.toLowerCase().includes(query);
    }
    return true;
  });

  const filteredIds = filteredRegs.map((r) => r.id);
  const selectedVisibleCount = filteredIds.filter((id) => selectedIds.includes(id)).length;
  const allVisibleSelected = filteredRegs.length > 0 && selectedVisibleCount === filteredRegs.length;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectOne = (regId: string) => {
    setSelectedIds((prev) =>
      prev.includes(regId) ? prev.filter((id) => id !== regId) : [...prev, regId]
    );
  };

  const handleBulkStatusUpdate = async (newStatus: "confirmed" | "cancelled") => {
    if (selectedIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const results = await Promise.all(
        selectedIds.map((regId) =>
          workerFetch(`/api/events/${eventId}/registrations/${regId}`, {
            method: "PATCH",
            body: JSON.stringify({ status: newStatus }),
          })
        )
      );
      const successCount = results.filter((res) => res.ok).length;
      const failCount = results.length - successCount;

      if (failCount === 0) {
        const actionLabel = newStatus === "confirmed" ? "approved" : "rejected";
        showToast(`${successCount} registration${successCount === 1 ? "" : "s"} ${actionLabel}`, "success");
      } else if (successCount > 0) {
        showToast(`Updated ${successCount} registration(s); ${failCount} failed`, "error");
      } else {
        showToast("Failed to update selected registrations", "error");
      }

      setSelectedIds([]);
      await fetchData();
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const confirmedCheckedIn = registrations.filter((r) => r.status === "confirmed" && r.checked_in).length;
  const stats = {
    total: registrations.length,
    confirmed: registrations.filter((r) => r.status === "confirmed").length,
    checkedIn: registrations.filter((r) => r.checked_in).length,
    pending: registrations.filter((r) => r.status === "pending_approval" || r.status === "pending_payment").length,
    cancelled: registrations.filter((r) => r.status === "cancelled").length,
  };
  const checkInRate = stats.confirmed > 0 ? Math.round((confirmedCheckedIn / stats.confirmed) * 100) : 0;

  const eventStartDate = event?.start_date;

  const dailyTrendData = useMemo(() => {
    const toDayKey = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    const parseLocalDay = (dateStr: string) => {
      const parsed = new Date(dateStr);
      return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    };

    const countsByDay = new Map<string, { total: number; confirmed: number; pending: number }>();
    const regDays: Date[] = [];

    for (const reg of registrations) {
      if (!reg.created_at) continue;
      const day = parseLocalDay(reg.created_at);
      if (Number.isNaN(day.getTime())) continue;
      regDays.push(day);
      const key = toDayKey(day);
      const entry = countsByDay.get(key) || { total: 0, confirmed: 0, pending: 0 };
      entry.total += 1;
      if (reg.status === "confirmed") entry.confirmed += 1;
      if (reg.status === "pending_approval" || reg.status === "pending_payment") entry.pending += 1;
      countsByDay.set(key, entry);
    }

    const eventDay = eventStartDate ? parseLocalDay(eventStartDate) : null;
    const validEventDay = eventDay && !Number.isNaN(eventDay.getTime()) ? eventDay : null;
    const eventDayKey = validEventDay ? toDayKey(validEventDay) : null;

    const today = new Date();
    const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const endDay = (() => {
      const candidates = [...regDays];
      if (validEventDay) candidates.push(validEventDay);
      if (candidates.length === 0) return todayDay;
      return new Date(Math.max(...candidates.map((d) => d.getTime())));
    })();

    const rawStartDay = (() => {
      if (regDays.length > 0) {
        return new Date(Math.min(...regDays.map((d) => d.getTime())));
      }
      const fallbackStart = new Date(endDay);
      fallbackStart.setDate(fallbackStart.getDate() - 13);
      return fallbackStart;
    })();

    // Cap continuous daily timeline to 45 days so bars remain legible
    const maxSpanStart = new Date(endDay);
    maxSpanStart.setDate(maxSpanStart.getDate() - 44);
    const startDay = rawStartDay.getTime() < maxSpanStart.getTime() ? maxSpanStart : rawStartDay;

    const result: {
      dateKey: string;
      label: string;
      registrations: number;
      confirmed: number;
      pending: number;
      isEventDate: boolean;
    }[] = [];

    const cursor = new Date(startDay);
    while (cursor.getTime() <= endDay.getTime()) {
      const key = toDayKey(cursor);
      const counts = countsByDay.get(key) || { total: 0, confirmed: 0, pending: 0 };
      result.push({
        dateKey: key,
        label: cursor.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        registrations: counts.total,
        confirmed: counts.confirmed,
        pending: counts.pending,
        isEventDate: eventDayKey === key,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    const eventDateLabel = result.find((d) => d.isEventDate)?.label || null;
    return { series: result, eventDateLabel };
  }, [registrations, eventStartDate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <p className="text-gray-500 mb-4">Event not found</p>
        <Link href={`/${slug}/events`} className="text-[#3182ce] hover:underline">Go back to events</Link>
      </div>
    );
  }

  const isPublished = event.publish_status === "published";
  const isExternal =
    event.registration_type === "external" ||
    (Boolean(event.external_link) && event.external_link !== "register");

  const handleExportCsv = () => {
    const rows = [
      ["Registration ID", "Name", "Email", "Ticket", "Status", "Checked In", "Registered At"],
      ...filteredRegs.map((reg) => [
        `reg-${reg.id}`,
        reg.user?.name || "Unknown",
        reg.user?.email || "",
        reg.ticket?.name || "",
        reg.status,
        reg.checked_in ? "Yes" : "No",
        reg.created_at ? new Date(reg.created_at).toISOString() : "",
      ]),
    ];
    const csv = rows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${event.slug || eventId}-registrations.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredRegs.length} registrations`, "success");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb items={[
          { label: "Events", href: `/${slug}/events` },
          { label: event.title, href: `/${slug}/events/${eventId}` },
          { label: "RSVPs & Check-in", href: `/${slug}/events/${eventId}/registrations` },
        ]} />

        <EventSubNav
          slug={slug}
          eventId={eventId}
          isExternal={isExternal}
          isPublished={isPublished}
        />

        <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <ClipboardList className="w-6 h-6 text-indigo-600" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-gray-900">RSVPs &amp; Check-in</h1>
                <p className="text-sm text-gray-500 truncate">{event.title}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredRegs.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium text-sm hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={startScanner}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors"
              >
                <Camera className="w-4 h-4" />
                QR Check-in
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
          <div className="bg-white rounded-xl border p-4">
            <div className="flex items-center gap-2 text-gray-500 mb-1">
              <Users className="w-4 h-4" />
              <span className="text-xs">Total</span>
            </div>
            <p className="text-2xl font-bold">{stats.total}</p>
          </div>
          <div className="bg-green-50 rounded-xl border border-green-200 p-4">
            <div className="flex items-center gap-2 text-green-600 mb-1">
              <CheckCircle className="w-4 h-4" />
              <span className="text-xs">Confirmed</span>
            </div>
            <p className="text-2xl font-bold">{stats.confirmed}</p>
          </div>
          <div className="bg-blue-50 rounded-xl border border-blue-200 p-4">
            <div className="flex items-center gap-2 text-blue-600 mb-1">
              <CheckCheck className="w-4 h-4" />
              <span className="text-xs">Checked In</span>
            </div>
            <p className="text-2xl font-bold">{stats.checkedIn}</p>
          </div>
          <div className="bg-yellow-50 rounded-xl border border-yellow-200 p-4">
            <div className="flex items-center gap-2 text-yellow-600 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-xs">Pending</span>
            </div>
            <p className="text-2xl font-bold">{stats.pending}</p>
          </div>
          <div className="bg-red-50 rounded-xl border border-red-200 p-4">
            <div className="flex items-center gap-2 text-red-600 mb-1">
              <XCircle className="w-4 h-4" />
              <span className="text-xs">Cancelled</span>
            </div>
            <p className="text-2xl font-bold">{stats.cancelled}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
              <CheckCheck className="w-4 h-4 text-[#3182ce]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">Check-in Rate</p>
              <p className="text-xs text-gray-500">
                {stats.confirmed > 0
                  ? `${confirmedCheckedIn} of ${stats.confirmed} confirmed registrations checked in`
                  : "No confirmed registrations yet"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:min-w-[220px]">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#3182ce] rounded-full transition-all duration-300"
                style={{ width: `${checkInRate}%` }}
              />
            </div>
            <span className="text-lg font-bold text-gray-900 tabular-nums">{checkInRate}%</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-[#3182ce]" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Daily Registration Trends</h2>
                <p className="text-xs text-gray-500">
                  {event.start_date
                    ? `Registrations leading up to ${new Date(event.start_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                    : "Daily registrations over time"}
                </p>
              </div>
            </div>
            {dailyTrendData.eventDateLabel && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                Event Date: {dailyTrendData.eventDateLabel}
              </span>
            )}
          </div>
          {registrations.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-sm text-gray-400">
              No registration trend data yet
            </div>
          ) : (
            <div className="w-full h-60 min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrendData.series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(49, 130, 206, 0.08)" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                      fontSize: "12px",
                    }}
                    formatter={(value) => [`${value ?? 0} registration${value === 1 ? "" : "s"}`, "Total"]}
                    labelFormatter={(label, payload) => {
                      const item = payload?.[0]?.payload as { isEventDate?: boolean } | undefined;
                      return item?.isEventDate ? `${label} (Event Date)` : String(label);
                    }}
                  />
                  {dailyTrendData.eventDateLabel && (
                    <ReferenceLine
                      x={dailyTrendData.eventDateLabel}
                      stroke="#6366f1"
                      strokeDasharray="4 4"
                      label={{ value: "Event", position: "top", fill: "#6366f1", fontSize: 11 }}
                    />
                  )}
                  <Bar
                    dataKey="registrations"
                    name="Registrations"
                    fill="#3182ce"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none transition-all bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-sm bg-white w-full sm:w-48"
          >
            <option value="all">All Status</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {!isPublished && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-4">
            <p className="text-sm text-yellow-800">Publish the event to enable check-in functionality.</p>
          </div>
        )}

        {filteredRegs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
            <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ClipboardList className="w-8 h-8 text-indigo-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">No registrations yet</h2>
            <p className="text-gray-500">Registrations will appear here when people register for your event.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-200">
            <div className="px-4 py-3 bg-gray-50/80 rounded-t-2xl flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-3 text-sm font-medium text-gray-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all visible registrations"
                  className="w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce]"
                />
                <span>
                  {selectedIds.length > 0
                    ? `${selectedIds.length} selected`
                    : `Select all (${filteredRegs.length})`}
                </span>
              </label>
              {selectedIds.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleBulkStatusUpdate("confirmed")}
                    disabled={isBulkUpdating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    {isBulkUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Bulk Approve
                  </button>
                  <button
                    onClick={() => handleBulkStatusUpdate("cancelled")}
                    disabled={isBulkUpdating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                  >
                    {isBulkUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                    Bulk Reject
                  </button>
                  <button
                    onClick={() => setSelectedIds([])}
                    disabled={isBulkUpdating}
                    className="px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200/70 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            {filteredRegs.map((reg) => {
              const isSelected = selectedIds.includes(reg.id);
              return (
              <div
                key={reg.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 transition-colors ${
                  isSelected ? "bg-blue-50/40" : ""
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelectOne(reg.id)}
                    aria-label={`Select ${reg.user?.name || reg.user?.email || "attendee"}`}
                    className="w-4 h-4 rounded border-gray-300 text-[#3182ce] focus:ring-[#3182ce] flex-shrink-0 cursor-pointer"
                  />
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{reg.user?.name || "Unknown"}</p>
                    <p className="text-sm text-gray-500 truncate">{reg.user?.email}</p>
                    {reg.ticket && (
                      <p className="text-xs text-gray-400 mt-1 truncate">
                        {reg.ticket.name} {reg.ticket.price > 0 && `• $${reg.ticket.price}`}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-7 sm:pl-0 flex-shrink-0">
                  <span
                    className={`text-xs px-2 py-1 rounded-full capitalize ${
                      reg.status === "confirmed"
                        ? "bg-green-100 text-green-700"
                        : reg.status === "cancelled"
                        ? "bg-red-100 text-red-700"
                        : "bg-yellow-100 text-yellow-700"
                    }`}
                  >
                    {reg.status.replace("_", " ")}
                  </span>
                  {isPublished && (
                    <button
                      type="button"
                      onClick={() => toggleCheckIn(reg)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        reg.checked_in
                          ? "bg-green-100 text-green-700 hover:bg-green-200"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {reg.checked_in ? (
                        <span className="flex items-center gap-1">
                          <CheckCheck className="w-3.5 h-3.5" /> Checked In
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <LogIn className="w-3.5 h-3.5" /> Check In
                        </span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedReg(reg);
                      setShowQrModal(true);
                    }}
                    className="p-2 text-gray-400 hover:text-[#3182ce] hover:bg-blue-50 rounded-xl transition-colors"
                    title="View QR Code"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <select
                    value={reg.status}
                    onChange={(e) => updateStatus(reg.id, e.target.value)}
                    className="text-xs sm:text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white"
                  >
                    <option value="pending_payment">Pending Payment</option>
                    <option value="pending_approval">Pending Approval</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {showQrModal && selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowQrModal(false)} />
          <div id="qr-modal" className="relative bg-white rounded-2xl w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Registration QR Code</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Close QR modal"
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-center">
              <p className="font-medium text-gray-900 mb-1">{selectedReg.user?.name}</p>
              <p className="text-sm text-gray-500 mb-4">{selectedReg.user?.email}</p>
              <div className="bg-white p-4 rounded-xl inline-block mb-2 border border-gray-100">
                <QRCode
                  id="registration-qr-svg"
                  value={`reg-${selectedReg.id}`}
                  size={200}
                  level="H"
                />
              </div>
              <p className="text-xs font-mono text-gray-500 mb-1">reg-{selectedReg.id}</p>
              <p className="text-xs text-gray-400 mb-4">Scan this code at check-in</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadQrPng(selectedReg)}
                  disabled={isDownloadingPng}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
                >
                  {isDownloadingPng ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Download as PNG
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadQrSvg(selectedReg)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download SVG
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showScanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={closeScannerModal} />
          <div className="relative bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
                  <QrCode className="w-5 h-5 text-[#3182ce]" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Event QR Check-in</h3>
                  <p className="text-xs text-gray-500">Scan attendee pass or enter code / email</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setShowScanHelp((prev) => !prev)}
                    aria-label="Open QR positioning help"
                    aria-expanded={showScanHelp}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      showScanHelp
                        ? "bg-[#3182ce] text-white"
                        : "bg-blue-50 text-[#3182ce] hover:bg-blue-100"
                    }`}
                  >
                    <HelpCircle className="w-4 h-4" />
                    Help
                  </button>
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute right-0 top-full mt-1.5 w-52 rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-30"
                  >
                    Visual guide for optimal QR distance, angle &amp; lighting
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeScannerModal}
                  aria-label="Close scanner"
                  className="p-1.5 hover:bg-gray-100 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="text-center">
              <div className="relative mx-auto mb-3 rounded-xl overflow-hidden bg-gray-900 min-h-[240px]">
                <div id="qr-reader" className="w-full" />
                {scanning && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3">
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-xs text-[11px] font-medium text-white">
                        <Maximize2 className="w-3 h-3 text-blue-300" />
                        Align QR inside frame • 15–25 cm away
                      </span>
                    </div>
                    <div className="mx-auto w-40 h-40 relative opacity-80">
                      <span className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-blue-400 rounded-tl-md" />
                      <span className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-blue-400 rounded-tr-md" />
                      <span className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-blue-400 rounded-bl-md" />
                      <span className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-blue-400 rounded-br-md" />
                    </div>
                    <div className="bg-black/70 backdrop-blur-xs text-white/95 rounded-lg px-3 py-1.5 text-[11px] flex items-center justify-center gap-2">
                      <Sun className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                      <span>Hold flat &amp; steady. Increase phone brightness and avoid glare.</span>
                    </div>
                  </div>
                )}
              </div>
              {scanning && (
                <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-3">
                  <Loader2 className="w-4 h-4 animate-spin text-[#3182ce]" />
                  Camera active — point at attendee QR code...
                </div>
              )}
              {scanResult && (
                <p className="text-xs text-gray-500 mb-3">Scanned: <span className="font-mono">{scanResult}</span></p>
              )}
            </div>

            {showScanHelp && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="QR Positioning Help"
                className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              >
                <div
                  className="absolute inset-0 bg-black/60"
                  onClick={() => setShowScanHelp(false)}
                />
                <div className="relative bg-white rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-200">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
                        <HelpCircle className="w-5 h-5 text-[#3182ce]" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900">QR Positioning Help</h4>
                        <p className="text-xs text-gray-500">
                          Visual alignment guide for faster, reliable check-in
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowScanHelp(false)}
                      aria-label="Close help modal"
                      className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Visual Side-View: Camera-to-Phone Distance & Parallel Angle */}
                  <div className="rounded-xl bg-slate-900 text-white p-4 mb-4">
                    <p className="text-[11px] uppercase tracking-wider text-blue-300 font-semibold mb-3 text-center">
                      Optimal Camera-to-Code Alignment
                    </p>
                    <div className="flex items-center justify-between gap-2 px-2">
                      <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center">
                          <Camera className="w-6 h-6 text-blue-400" />
                        </div>
                        <span className="text-[11px] font-medium text-slate-200 mt-1.5">
                          Scanner Camera
                        </span>
                      </div>

                      <div className="flex-1 flex flex-col items-center">
                        <div className="w-full flex items-center gap-1.5">
                          <div className="h-px flex-1 border-t border-dashed border-blue-400/70" />
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-[11px] font-semibold whitespace-nowrap">
                            <MoveHorizontal className="w-3.5 h-3.5" />
                            15–25 cm (6–10 in)
                          </span>
                          <div className="h-px flex-1 border-t border-dashed border-blue-400/70" />
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1.5">
                          Hold parallel (90° facing lens)
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-14 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center p-1.5">
                          <div className="bg-white rounded p-1">
                            <QrCode className="w-6 h-6 text-gray-900" />
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-slate-200 mt-1.5">
                          Attendee Pass
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Visual Framing Comparison: Too Close vs Optimal vs Tilted/Glare */}
                  <div className="mb-4">
                    <p className="text-xs font-semibold text-gray-700 mb-2">
                      Viewfinder Framing Examples
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-red-200 bg-red-50/50 p-2.5 flex flex-col items-center text-center">
                        <div className="w-20 h-20 rounded-lg bg-gray-900 relative overflow-hidden flex items-center justify-center mb-2">
                          <div className="bg-white p-0.5 rounded scale-125">
                            <QrCode className="w-16 h-16 text-gray-900" />
                          </div>
                          <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-red-400" />
                          <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-red-400" />
                          <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-red-400" />
                          <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-red-400" />
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                          <XCircle className="w-3.5 h-3.5" />
                          Too Close
                        </span>
                        <p className="text-[10px] text-gray-600 mt-0.5 leading-tight">
                          Edges clipped &amp; blurry focus
                        </p>
                      </div>

                      <div className="rounded-xl border-2 border-green-400 bg-green-50/60 p-2.5 flex flex-col items-center text-center">
                        <div className="w-20 h-20 rounded-lg bg-gray-900 relative flex items-center justify-center mb-2">
                          <div className="bg-white p-1.5 rounded shadow-sm">
                            <QrCode className="w-10 h-10 text-gray-900" />
                          </div>
                          <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-green-400" />
                          <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-green-400" />
                          <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-green-400" />
                          <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-green-400" />
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-700">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Optimal
                        </span>
                        <p className="text-[10px] text-gray-600 mt-0.5 leading-tight">
                          Centered with full white border
                        </p>
                      </div>

                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5 flex flex-col items-center text-center">
                        <div className="w-20 h-20 rounded-lg bg-gray-900 relative overflow-hidden flex items-center justify-center mb-2">
                          <div className="bg-white p-1 rounded -rotate-12 skew-x-6 opacity-80">
                            <QrCode className="w-10 h-10 text-gray-900" />
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/35 to-white/60 pointer-events-none" />
                          <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-amber-400" />
                          <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-amber-400" />
                          <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-amber-400" />
                          <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-amber-400" />
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                          <XCircle className="w-3.5 h-3.5" />
                          Tilted / Glare
                        </span>
                        <p className="text-[10px] text-gray-600 mt-0.5 leading-tight">
                          Angle or reflection hides pattern
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Actionable Quick Tips */}
                  <ul className="space-y-2 text-left">
                    <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                      <Maximize2 className="w-4 h-4 text-[#3182ce] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900">
                          Leave a clear white margin around the code
                        </p>
                        <p className="text-xs text-gray-500">
                          Center the QR inside the blue corner brackets at 15–25 cm so all 3 finder squares stay sharp.
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                      <Sun className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900">
                          Maximize screen brightness &amp; tilt away from glare
                        </p>
                        <p className="text-xs text-gray-500">
                          Dim screens or direct overhead lighting slow recognition; hold steady for ~1 second to lock focus.
                        </p>
                      </div>
                    </li>
                    <li className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                      <Smartphone className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold text-gray-900">
                          Manual fallback for damaged or low-contrast screens
                        </p>
                        <p className="text-xs text-gray-500">
                          If a pass still won&apos;t scan, type the attendee&apos;s <span className="font-mono">reg-</span> code or email in the field below.
                        </p>
                      </div>
                    </li>
                  </ul>

                  <button
                    type="button"
                    onClick={() => setShowScanHelp(false)}
                    className="mt-4 w-full py-2.5 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors"
                  >
                    Got it, back to scanner
                  </button>
                </div>
              </div>
            )}

            {lastCheckedInReg && (
              <div className="mb-4 p-3.5 bg-green-50 border border-green-200 rounded-xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-green-900">
                      {lastCheckedInReg.user?.name || "Attendee"} checked in
                    </p>
                    <p className="text-xs text-green-700">
                      {lastCheckedInReg.user?.email}
                      {lastCheckedInReg.ticket?.name ? ` • ${lastCheckedInReg.ticket.name}` : ""}
                    </p>
                  </div>
                </div>
                {!scanning && (
                  <button
                    type="button"
                    onClick={startScanner}
                    className="px-2.5 py-1 text-xs font-medium bg-white border border-green-300 text-green-700 rounded-lg hover:bg-green-100"
                  >
                    Scan Next
                  </button>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCheckInLookup(manualCode);
              }}
              className="pt-4 border-t border-gray-200"
            >
              <label className="block text-xs font-medium text-gray-600 mb-1.5">
                Manual / Handheld Scanner Check-in
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Enter reg-id (e.g. reg-reg-2) or attendee email"
                  className="flex-1 px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
                />
                <button
                  type="submit"
                  disabled={isCheckingInCode || !manualCode.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
                >
                  {isCheckingInCode ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                  Check In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
