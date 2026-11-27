"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Edit2,
  Users,
  CalendarDays,
  Building2,
  Ticket,
  HelpCircle,
  ClipboardList,
  DollarSign,
  BarChart3,
  Send,
} from "lucide-react";

interface EventSubNavProps {
  slug: string;
  eventId: string;
  isExternal?: boolean;
  isPublished?: boolean;
}

export default function EventSubNav({
  slug,
  eventId,
  isExternal = false,
  isPublished = false,
}: EventSubNavProps) {
  const pathname = usePathname();
  const base = `/${slug}/events/${eventId}`;

  const tabs = [
    { label: "Overview", href: base, icon: LayoutGrid, exact: true },
    { label: "Edit", href: `${base}/edit`, icon: Edit2 },
    { label: "Speakers", href: `${base}/speakers`, icon: Users },
    { label: "Agenda", href: `${base}/agenda`, icon: CalendarDays },
    { label: "Partners", href: `${base}/partners`, icon: Building2 },
    { label: "Tickets", href: `${base}/tickets`, icon: Ticket },
    { label: "FAQs", href: `${base}/faqs`, icon: HelpCircle },
    ...(!isExternal
      ? [
          { label: "RSVPs & Check-in", href: `${base}/registrations`, icon: ClipboardList },
          { label: "Financials", href: `${base}/financials`, icon: DollarSign },
        ]
      : []),
    { label: "Stats", href: `${base}/stats`, icon: BarChart3 },
    {
      label: isPublished ? "Review" : "Review & Publish",
      href: `${base}/review`,
      icon: Send,
    },
  ];

  return (
    <div className="mb-6 -mx-1 px-1 overflow-x-auto">
      <div className="inline-flex min-w-full sm:min-w-0 items-center gap-1.5 bg-white border border-gray-200 rounded-xl p-1.5">
        {tabs.map((tab) => {
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-[#3182ce] text-white shadow-xs"
                  : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5 flex-shrink-0" />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
