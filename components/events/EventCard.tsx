"use client";

import { useEffect, useRef } from "react";
import { Event } from "@/types/company";
import {
  Calendar,
  Loader2,
  MoreVertical,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Pencil,
  ClipboardList,
  Settings,
} from "lucide-react";
import Link from "next/link";

interface EventCardProps {
  event: Event;
  slug: string;
  onConfirmDelete: (event: Event) => void;
  deletingId: string | null;
  showMenu: string | null;
  onToggleMenu: (eventId: string | null) => void;
}

export function EventCard({
  event,
  slug,
  onConfirmDelete,
  deletingId,
  showMenu,
  onToggleMenu,
}: EventCardProps) {
  const isExternal = event.registration_type === "external";
  const manageUrl = `/${slug}/events/${event.id}`;
  const isMenuOpen = showMenu === event.id;
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onToggleMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onToggleMenu(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isMenuOpen, onToggleMenu]);

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-gray-50 transition-colors">
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        <Link
          href={manageUrl}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-[#3182ce]/10 rounded-xl flex items-center justify-center flex-shrink-0"
        >
          <Calendar className="w-6 h-6 sm:w-7 sm:h-7 text-[#3182ce]" />
        </Link>
        <div className="flex-1 min-w-0">
          <Link
            href={manageUrl}
            className="font-medium text-gray-900 hover:text-[#3182ce] transition-colors block truncate"
          >
            {event.title}
          </Link>
          <p className="text-sm text-gray-500 truncate">{event.location || "No location"}</p>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-3 pl-15 sm:pl-0">
        <div className="sm:text-right flex-shrink-0">
          <p className="text-sm text-gray-500">
            {event.start_date ? new Date(event.start_date).toLocaleDateString() : "TBA"}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end mt-0.5">
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${
                event.publish_status === "published"
                  ? "bg-green-100 text-green-700"
                  : "bg-yellow-100 text-yellow-700"
              }`}
            >
              {event.publish_status === "published" ? "Published" : "Draft"}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
              {event.status || "Upcoming"}
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                isExternal ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700"
              }`}
            >
              {isExternal ? (
                <ExternalLink className="w-3 h-3" />
              ) : (
                <CheckCircle2 className="w-3 h-3" />
              )}
              {isExternal ? "External" : "Platform"}
            </span>
          </div>
        </div>

        <div className="relative flex-shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => onToggleMenu(isMenuOpen ? null : event.id)}
            aria-label={`Actions for ${event.title}`}
            aria-expanded={isMenuOpen}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <MoreVertical className="w-5 h-5 text-gray-400" />
          </button>
          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-1 z-20">
              <Link
                href={manageUrl}
                onClick={() => onToggleMenu(null)}
                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Settings className="w-4 h-4 text-gray-400" />
                Manage Event
              </Link>
              <Link
                href={`${manageUrl}/edit`}
                onClick={() => onToggleMenu(null)}
                className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Pencil className="w-4 h-4 text-gray-400" />
                Edit Details
              </Link>
              {!isExternal ? (
                <Link
                  href={`${manageUrl}/registrations`}
                  onClick={() => onToggleMenu(null)}
                  className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                >
                  <ClipboardList className="w-4 h-4 text-gray-400" />
                  RSVPs &amp; Check-in
                </Link>
              ) : (
                event.external_link && (
                  <a
                    href={event.external_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onToggleMenu(null)}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-400" />
                    Open External Link
                  </a>
                )
              )}
              <div className="border-t border-gray-100 my-1" />
              <button
                type="button"
                onClick={() => onConfirmDelete(event)}
                disabled={deletingId === event.id}
                className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
              >
                {deletingId === event.id ? (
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
  );
}

interface EventEmptyStateProps {
  companyName: string;
  createHref: string;
}

export function EventEmptyState({ companyName, createHref }: EventEmptyStateProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-8 sm:p-12">
      <div className="flex flex-col items-center text-center">
        <div className="w-16 h-16 bg-[#3182ce]/10 rounded-2xl flex items-center justify-center mb-4">
          <Calendar className="w-8 h-8 text-[#3182ce]" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">No events yet</h2>
        <p className="text-gray-500 max-w-sm mb-6">Create your first event for {companyName}</p>
        <Link
          href={createHref}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#3182ce] text-white rounded-xl font-medium text-sm hover:bg-[#2c5cb8] transition-colors"
        >
          Create Event
        </Link>
      </div>
    </div>
  );
}