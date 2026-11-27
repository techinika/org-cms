"use client";

import React, { useState, useEffect, use, type ComponentType } from "react";
import Link from "next/link";
import {
  Calendar,
  Loader2,
  ArrowLeft,
  CalendarDays,
  Users,
  Building2,
  ClipboardList,
  BarChart3,
  Edit2,
  CheckCircle2,
  Send,
  HelpCircle,
  Ticket as TicketIcon,
  ExternalLink,
  DollarSign,
  QrCode,
  UserPlus,
} from "lucide-react";
import { Event } from "@/types/company";
import { getEventById } from "@/lib/worker";
import { checkAuthClient, getAuthRedirectUrl } from "@/lib/auth-client";
import Navbar from "@/components/parts/Navbar";
import Breadcrumb from "@/components/parts/Breadcrumb";
import EventSubNav from "@/components/events/EventSubNav";

interface Props {
  params: Promise<{ slug: string; "event-id": string }>;
}

export default function EventDetailPage({ params }: Props) {
  const { slug, "event-id": eventId } = use(params);
  const [event, setEvent] = useState<Event | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const { data, error: eventError } = await getEventById(eventId);
      if (cancelled) return;
      if (eventError || !data) {
        setError("Event not found");
      } else {
        setEvent(data);
      }
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, eventId]);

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

  interface MenuItem {
    title: string;
    description: string;
    href: string;
    icon: ComponentType<{ className?: string }>;
    color: string;
    target?: string;
  }

  const menuItems: MenuItem[] = [
    {
      title: "Review & Publish",
      description: isPublished
        ? "Event is live - view summary"
        : "Review all sections and publish",
      href: `/${slug}/events/${eventId}/review`,
      icon: isPublished ? CheckCircle2 : Send,
      color: isPublished ? "bg-green-50 text-green-600" : "bg-blue-50 text-blue-600",
    },
    {
      title: "Edit Event",
      description: "Update event details, dates, location and description",
      href: `/${slug}/events/${eventId}/edit`,
      icon: Edit2,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "FAQs",
      description: "Manage frequently asked questions",
      href: `/${slug}/events/${eventId}/faqs`,
      icon: HelpCircle,
      color: "bg-teal-50 text-teal-600",
    },
    {
      title: "Speakers",
      description: "Manage event speakers and their sessions",
      href: `/${slug}/events/${eventId}/speakers`,
      icon: Users,
      color: "bg-purple-50 text-purple-600",
    },
    {
      title: "Agenda",
      description: "Manage event schedule and sessions",
      href: `/${slug}/events/${eventId}/agenda`,
      icon: CalendarDays,
      color: "bg-green-50 text-green-600",
    },
    {
      title: "Partners & Sponsors",
      description: "Manage partners and sponsors",
      href: `/${slug}/events/${eventId}/partners`,
      icon: Building2,
      color: "bg-orange-50 text-orange-600",
    },
    {
      title: "Tickets",
      description: "Manage event tickets and pricing",
      href: `/${slug}/events/${eventId}/tickets`,
      icon: TicketIcon,
      color: "bg-pink-50 text-pink-600",
    },
    {
      title: "Financials",
      description: "View event earnings and invoices",
      href: `/${slug}/events/${eventId}/financials`,
      icon: DollarSign,
      color: "bg-green-50 text-green-600",
    },
    {
      title: "Event Statistics",
      description: "View page views, registration conversion, and daily trends",
      href: `/${slug}/events/${eventId}/stats`,
      icon: BarChart3,
      color: "bg-indigo-50 text-indigo-600",
    },
    ...(isPublished && !isExternal
      ? [
          {
            title: "RSVPs & Check-in",
            description: "Manage registrations and check in guests",
            href: `/${slug}/events/${eventId}/registrations`,
            icon: ClipboardList,
            color: "bg-indigo-50 text-indigo-600",
          },
          {
            title: "QR Check-in",
            description: "Scan attendee QR codes or check in by code/email",
            href: `/${slug}/events/${eventId}/registrations?checkin=1`,
            icon: QrCode,
            color: "bg-blue-50 text-[#3182ce]",
          },
          {
            title: "Registration Form",
            description: "Preview attendee registration and calendar invite flow",
            href: `/${slug}/events/${eventId}/register`,
            icon: UserPlus,
            color: "bg-emerald-50 text-emerald-600",
          },
        ]
      : []),
    ...(isPublished && isExternal
      ? [
          {
            title: "External Registration",
            description: `Registration via external link${
              event.external_link ? ": " + event.external_link : ""
            }`,
            href: event.external_link || "#",
            icon: ExternalLink,
            color: "bg-blue-50 text-blue-600",
            target: "_blank",
          },
        ]
      : []),
    ...(!isPublished
      ? [
          {
            title: "Registrations (Preview)",
            description: isExternal
              ? "External registration - view after publishing"
              : "Manage registrations after publishing",
            href: `/${slug}/events/${eventId}/registrations`,
            icon: ClipboardList,
            color: "bg-gray-50 text-gray-500",
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumb
          items={[
            { label: "Events", href: `/${slug}/events` },
            { label: event.title || "Event", href: `/${slug}/events/${eventId}` },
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
              <div className="w-14 h-14 bg-[#3182ce]/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                <Calendar className="w-7 h-7 text-[#3182ce]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                  {event.title}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1">
                  <span>
                    {event.format} • {event.location || "No location"}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full flex items-center gap-1 ${
                      isExternal
                        ? "bg-blue-100 text-blue-700"
                        : "bg-purple-100 text-purple-700"
                    }`}
                  >
                    {isExternal ? (
                      <ExternalLink className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {isExternal ? "External Registration" : "Platform Registration"}
                  </span>
                </div>
              </div>
            </div>
            <span
              className={`self-start sm:self-center text-xs px-3 py-1 rounded-full font-medium capitalize flex-shrink-0 ${
                isPublished
                  ? "bg-green-100 text-green-700"
                  : "bg-yellow-100 text-yellow-700"
              }`}
            >
              {isPublished ? "Published" : "Draft"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {menuItems.map((item) => {
            const linkProps: React.ComponentPropsWithoutRef<"a"> & { href: string } = {
              href: item.href,
              className:
                "bg-white rounded-2xl border border-gray-200 p-5 hover:border-[#3182ce]/30 hover:shadow-md transition-all group",
            };
            if (item.target) {
              linkProps.target = item.target;
              linkProps.rel = "noopener noreferrer";
            }
            const LinkComponent = item.target ? "a" : Link;

            return (
              <LinkComponent key={item.title} {...linkProps}>
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}
                  >
                    <item.icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-base font-semibold text-gray-900 group-hover:text-[#3182ce] transition-colors">
                      {item.title}
                    </h2>
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                  <ArrowLeft className="w-5 h-5 text-gray-300 group-hover:text-[#3182ce] rotate-180 transition-colors flex-shrink-0 mt-1" />
                </div>
              </LinkComponent>
            );
          })}
        </div>
      </div>
    </div>
  );
}