import { Event } from "@/types/company";

function formatCalendarUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function getEventWindow(event: Event): { start: Date; end: Date } | null {
  if (!event.start_date) return null;
  const start = new Date(event.start_date);
  if (Number.isNaN(start.getTime())) return null;

  let end = event.end_date ? new Date(event.end_date) : new Date(start.getTime() + 2 * 60 * 60 * 1000);
  if (Number.isNaN(end.getTime()) || end <= start) {
    end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  }
  return { start, end };
}

export function buildGoogleCalendarUrl(event: Event, registrationId?: string): string | null {
  const window = getEventWindow(event);
  if (!window) return null;

  const detailsParts = [
    event.seo_description || "",
    registrationId ? `Registration Code: reg-${registrationId}` : "",
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatCalendarUtc(window.start)}/${formatCalendarUtc(window.end)}`,
  });

  if (event.location) {
    params.set("location", event.location);
  }
  if (detailsParts.length > 0) {
    params.set("details", detailsParts.join("\n\n"));
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildIcsContent(event: Event, registrationId?: string): string | null {
  const window = getEventWindow(event);
  if (!window) return null;

  const uid = `${registrationId || event.id}@techinika.com`;
  const dtStamp = formatCalendarUtc(new Date());
  const dtStart = formatCalendarUtc(window.start);
  const dtEnd = formatCalendarUtc(window.end);
  const description = [
    event.seo_description || "",
    registrationId ? `Registration Code: reg-${registrationId}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Techinika Org CMS//Event Registration//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeIcsText(event.location)}`] : []),
    ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}
