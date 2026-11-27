"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  Calendar,
  Loader2,
  MapPin,
  Ticket,
  CheckCircle,
  AlertCircle,
  Mail,
  CalendarPlus,
  Download,
} from "lucide-react";
import { QRCodeSVG as QRCode } from "qrcode.react";
import { Event, EventTicket, EventMetaDetails } from "@/types/company";
import { getEventById, getEventTickets, getEventMetaDetails, workerFetch } from "@/lib/worker";
import { buildGoogleCalendarUrl, buildIcsContent } from "@/lib/calendar";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventRegisterPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const [event, setEvent] = useState<Event | null>(null);
  const [tickets, setTickets] = useState<EventTicket[]>([]);
  const [meta, setMeta] = useState<EventMetaDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    notes: "",
    ticket_id: "",
  });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [registrationId, setRegistrationId] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [registrationCount, setRegistrationCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const { checkAuthClient, getAuthRedirectUrl } = await import("@/lib/auth-client");
      const authResult = await checkAuthClient();
      if (cancelled) return;
      if (!authResult.authenticated || !authResult.user) {
        window.location.replace(getAuthRedirectUrl());
        return;
      }
      setUserId(authResult.user.id);

      const { data: eventData, error: eventError } = await getEventById(eventId);
      if (cancelled) return;
      if (eventError || !eventData) {
        setError("Event not found");
        setIsLoading(false);
        return;
      }
      setEvent(eventData);

      const [{ data: ticketsData }, { data: metaData }, regsRes] = await Promise.all([
        getEventTickets(eventId),
        getEventMetaDetails(eventId),
        workerFetch(`/api/events/${eventId}/registrations`),
      ]);
      if (!cancelled) {
        setTickets(ticketsData || []);
        setMeta(metaData);
        if (regsRes.ok) {
          const regs = (await regsRes.json().catch(() => [])) as Array<{ status?: string }>;
          const activeCount = Array.isArray(regs)
            ? regs.filter((r) => r.status !== "cancelled").length
            : 0;
          setRegistrationCount(activeCount);
        }
        setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, eventId]);

  const isFree = (): boolean => {
    if (tickets.length > 0) {
      return tickets.every(t => t.price === 0);
    }
    return meta?.is_free ?? true;
  };

  const isRegistrationClosed = meta?.registration_open === false;
  const isAtCapacity =
    typeof meta?.capacity === "number" &&
    meta.capacity > 0 &&
    registrationCount >= meta.capacity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegistrationClosed) {
      setSubmitError("Registration for this event is currently closed.");
      return;
    }
    if (isAtCapacity) {
      setSubmitError("This event has reached full capacity.");
      return;
    }
    if (!formData.name || !formData.email) {
      setSubmitError("Name and email are required");
      return;
    }

    setRegistering(true);
    setSubmitError(null);

    try {
      const res = await workerFetch(`/api/events/${eventId}/registrations`, {
        method: "POST",
        body: JSON.stringify({
          event_id: eventId,
          user_id: userId || null,
          ticket_id: formData.ticket_id || null,
          status: meta?.requires_approval ? "pending_approval" : "confirmed",
          answers: {
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            notes: formData.notes,
          },
        }),
      });

      if (!res.ok) throw new Error(await res.text());
      const createdReg = await res.json().catch(() => null) as { id?: string } | null;
      const newRegId = createdReg?.id || null;
      setRegistrationId(newRegId);

      if (event) {
        const selectedTicket = tickets.find((t) => t.id === formData.ticket_id);
        const calendarUrl = buildGoogleCalendarUrl(event, newRegId || undefined);
        const statusText = meta?.requires_approval ? "Pending Approval" : "Confirmed";
        const dateLine = event.start_date
          ? `${new Date(event.start_date).toLocaleString()}${event.end_date ? ` - ${new Date(event.end_date).toLocaleString()}` : ""}`
          : "TBA";

        const emailLines = [
          `Hi ${formData.name},`,
          "",
          `Thank you for registering for ${event.title}! Your registration status is: ${statusText}.`,
          "",
          "Event Details:",
          `- Event: ${event.title}`,
          `- Format: ${event.format}`,
          `- Date & Time: ${dateLine}`,
          `- Location: ${event.location || "TBA"}`,
          ...(selectedTicket
            ? [`- Ticket: ${selectedTicket.name} (${selectedTicket.price === 0 ? "Free" : `${selectedTicket.currency} ${selectedTicket.price}`})`]
            : []),
          ...(newRegId ? [`- Check-in Code: reg-${newRegId}`] : []),
          ...(calendarUrl ? ["", `Add to Calendar: ${calendarUrl}`] : []),
          "",
          "We look forward to seeing you there!",
        ];

        try {
          const emailRes = await fetch("/api/send-email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              toEmail: formData.email,
              subject: `${meta?.requires_approval ? "Registration Received" : "Registration Confirmed"}: ${event.title}`,
              message: emailLines.join("\n"),
              attendeeName: formData.name,
              eventTitle: event.title,
              calendarUrl,
              registrationId: newRegId,
            }),
          });
          setEmailSent(emailRes.ok);
        } catch {
          setEmailSent(false);
        }
      }

      setSubmitted(true);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setRegistering(false);
    }
  };

  const handleDownloadIcs = () => {
    if (!event) return;
    const ics = buildIcsContent(event, registrationId || undefined);
    if (!ics) return;
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${event.slug || "event"}-invite.ics`;
    a.click();
    URL.revokeObjectURL(url);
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
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
        <p className="text-gray-500 mb-4">{error || "Event not found"}</p>
        <Link href={`/${slug}/events`} className="text-[#3182ce] hover:underline">Go back to events</Link>
      </div>
    );
  }

  if (submitted) {
    const googleCalendarUrl = buildGoogleCalendarUrl(event, registrationId || undefined);
    const hasIcs = Boolean(buildIcsContent(event, registrationId || undefined));

    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-10 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Registration Successful!</h1>
            <p className="text-gray-600 mb-4">You have successfully registered for {event.title}.</p>

            {emailSent && (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-[#3182ce] rounded-xl text-sm font-medium mb-6">
                <Mail className="w-4 h-4" />
                Confirmation email &amp; calendar invite sent to {formData.email}
              </div>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-left mb-6 space-y-2">
              <p className="text-sm font-semibold text-gray-900">{event.title}</p>
              {event.start_date && (
                <p className="text-xs text-gray-600 flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  {new Date(event.start_date).toLocaleString()}
                  {event.end_date && ` - ${new Date(event.end_date).toLocaleString()}`}
                </p>
              )}
              {event.location && (
                <p className="text-xs text-gray-600 flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  {event.location} • {event.format}
                </p>
              )}
            </div>

            {registrationId && (
              <div className="mb-6">
                <div className="bg-white border border-gray-200 p-4 rounded-xl inline-block mb-2">
                  <QRCode value={`reg-${registrationId}`} size={160} level="H" />
                </div>
                <p className="text-xs text-gray-500">Show this QR code at event check-in (reg-{registrationId})</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              {googleCalendarUrl && (
                <a
                  href={googleCalendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700 transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  Add to Google Calendar
                </a>
              )}
              {hasIcs && (
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download .ics Invite
                </button>
              )}
              <Link
                href={`/${slug}/events/${eventId}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors"
              >
                Back to Event
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isExternal = event.external_link && event.external_link !== "register";

  if (isExternal && event.external_link) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Breadcrumb
            items={[
              { label: "Events", href: `/${slug}/events` },
              { label: event.title, href: `/${slug}/events/${eventId}` },
              { label: "Register", href: `/${slug}/events/${eventId}/register` },
            ]}
          />
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-[#3182ce]" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">
              Register for {event.title}
            </h1>
            <p className="text-sm text-gray-600 mb-6">
              Registration for this event is hosted externally.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href={event.external_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors"
              >
                Continue to External Registration
              </a>
              <Link
                href={`/${slug}/events/${eventId}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition-colors"
              >
                Back to Event
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isRegistrationClosed || isAtCapacity) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Breadcrumb
            items={[
              { label: "Events", href: `/${slug}/events` },
              { label: event.title, href: `/${slug}/events/${eventId}` },
              { label: "Register", href: `/${slug}/events/${eventId}/register` },
            ]}
          />
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-amber-600" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 mb-2">
              {isRegistrationClosed ? "Registration Closed" : "Event at Full Capacity"}
            </h1>
            <p className="text-sm text-gray-600 mb-6">
              {isRegistrationClosed
                ? `Registrations for ${event.title} are currently closed.`
                : `All ${meta?.capacity} spots for ${event.title} have been filled.`}
            </p>
            <Link
              href={`/${slug}/events/${eventId}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3182ce] text-white rounded-xl text-sm font-medium hover:bg-[#2c5cb8] transition-colors"
            >
              Back to Event
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb items={[
          { label: "Events", href: `/${slug}/events` },
          { label: event.title, href: `/${slug}/events/${eventId}` },
          { label: "Register", href: `/${slug}/events/${eventId}/register` },
        ]} />

        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-[#3182ce]/10 rounded-xl flex items-center justify-center">
              <Calendar className="w-6 h-6 text-[#3182ce]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Register for {event.title}</h1>
              <p className="text-sm text-gray-500">
                {event.location} • {event.format}
              </p>
            </div>
          </div>

          {event.start_date && (
            <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
              <Calendar className="w-4 h-4" />
              {new Date(event.start_date).toLocaleDateString()} 
              {event.end_date && ` - ${new Date(event.end_date).toLocaleDateString()}`}
            </div>
          )}

          {isFree() && (
            <div className="flex items-center gap-2 text-sm text-green-600 mb-4">
              <Ticket className="w-4 h-4" />
              This is a free event
            </div>
          )}
        </div>

        {submitError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-start gap-2">
            <AlertCircle className="w-5 h-5 mt-0.5" />
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">Registration Form</h2>

          {tickets.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Select Ticket</label>
              <div className="space-y-3">
                {tickets.filter(t => t.is_active).map((ticket) => (
                  <label
                    key={ticket.id}
                    className={`block p-4 border rounded-xl cursor-pointer transition-colors ${
                      formData.ticket_id === ticket.id
                        ? "border-[#3182ce] bg-[#3182ce]/5"
                        : "border-gray-200 hover:border-[#3182ce]/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="ticket"
                      value={ticket.id}
                      checked={formData.ticket_id === ticket.id}
                      onChange={() => setFormData({ ...formData, ticket_id: ticket.id })}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{ticket.name}</p>
                        {ticket.description && (
                          <p className="text-sm text-gray-500">{ticket.description}</p>
                        )}
                      </div>
                      <div className="text-right">
                        {ticket.price === 0 ? (
                          <span className="text-lg font-bold text-green-600">Free</span>
                        ) : (
                          <span className="text-lg font-bold text-gray-900">
                            {ticket.currency} {ticket.price}
                          </span>
                        )}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
              placeholder="John Doe"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
              placeholder="john@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone (Optional)</label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none"
              placeholder="+1234567890"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Notes (Optional)</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182ce]/20 focus:border-[#3182ce] outline-none resize-none"
              placeholder="Any additional information..."
            />
          </div>

          <button
            type="submit"
            disabled={registering}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#3182ce] text-white rounded-xl font-medium hover:bg-[#2c5cb8] transition-colors disabled:opacity-50"
          >
            {registering ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <Ticket className="w-5 h-5" />
                Register Now
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
