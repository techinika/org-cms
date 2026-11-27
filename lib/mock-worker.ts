import type {
  FeaturedStartup,
  UserCompany,
  Event,
  Opportunity,
  Application,
  ApplicationFeedback,
  EventRegistration,
  EventInvoice,
  EventTicket,
  EventSchedule,
  EventMetaDetails,
  Asset,
  Industry,
  Speaker,
} from "@/types/company";

export const DEMO_USER = {
  id: "demo-user-1",
  email: "admin@techinika.com",
  name: "Alex Kigali",
  isAdmin: true,
  role: "creator",
  profilePicture: null as string | null,
};

interface MockEventSpeakerRow {
  id: string;
  event_id: string;
  speaker_id: string;
  role: string | null;
  speaking_order: number | null;
  note: string | null;
}

interface MockEventPartnerRow {
  id: number;
  event_id: string;
  company_id: string;
  relationship: string;
  note: string | null;
  created_at: string;
}

export interface MockStore {
  companies: FeaturedStartup[];
  userCompanies: UserCompany[];
  industries: Industry[];
  companyIndustries: Record<string, string[]>;
  assets: Asset[];
  events: Event[];
  speakers: Speaker[];
  eventSpeakers: MockEventSpeakerRow[];
  eventSchedules: EventSchedule[];
  eventPartners: MockEventPartnerRow[];
  eventTickets: EventTicket[];
  eventMeta: EventMetaDetails[];
  eventRegistrations: (EventRegistration & {
    user?: { name: string; email: string; avatar_url?: string };
    ticket?: { name: string; price: number };
  })[];
  eventInvoices: EventInvoice[];
  opportunities: Opportunity[];
  applications: Application[];
  nextPartnerId: number;
}

function createInitialStore(): MockStore {
  const now = new Date().toISOString();
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString();
  const nextWeekEnd = new Date(Date.now() + 8 * 86400000).toISOString();
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString();

  const industries: Industry[] = [
    { id: "ind-1", name: "FinTech", slug: "fintech", description: "Financial technology", icon: "wallet", created_at: now, updated_at: now },
    { id: "ind-2", name: "AgriTech", slug: "agritech", description: "Agricultural innovation", icon: "sprout", created_at: now, updated_at: now },
    { id: "ind-3", name: "HealthTech", slug: "healthtech", description: "Digital health solutions", icon: "heart", created_at: now, updated_at: now },
    { id: "ind-4", name: "EdTech", slug: "edtech", description: "Education technology", icon: "book", created_at: now, updated_at: now },
    { id: "ind-5", name: "AI & Data", slug: "ai-data", description: "Artificial intelligence and analytics", icon: "cpu", created_at: now, updated_at: now },
  ];

  const companies: FeaturedStartup[] = [
    {
      id: "comp-1",
      created_at: now,
      updated_at: now,
      lang: "english",
      name: "Techinika Labs",
      logo_url: null,
      image_ref: null,
      description: "Building digital infrastructure, community programs, and developer tooling across East Africa.",
      learn_more_links: null,
      email: "hello@techinika.com",
      country: "Rwanda",
      website: "https://techinika.com",
      location: "Kigali, Rwanda",
      industry: "AI & Data",
      status: "published",
      tags: "tech, community, startups",
      seo_title: "Techinika Labs",
      seo_description: "East African technology ecosystem builder",
      reviews_count: 12,
      avg_rating: 4.9,
      roles: ["Hiring", "Partner"],
      is_featured: true,
      slug: "techinika-labs",
      claimed: true,
      is_published: true,
      opportunity_tier: "advanced",
    },
    {
      id: "comp-2",
      created_at: now,
      updated_at: now,
      lang: "english",
      name: "Kigali Innovation Hub",
      logo_url: null,
      image_ref: null,
      description: "Co-working campus, startup incubator, and venture studio supporting early-stage founders.",
      learn_more_links: null,
      email: "contact@kigalihub.rw",
      country: "Rwanda",
      website: "https://kigalihub.rw",
      location: "Nyarugenge, Kigali",
      industry: "FinTech",
      status: "published",
      tags: "incubator, coworking, venture",
      seo_title: "Kigali Innovation Hub",
      seo_description: "Startup incubator in Kigali",
      reviews_count: 8,
      avg_rating: 4.7,
      roles: ["Partner"],
      is_featured: true,
      slug: "kigali-innovation-hub",
      claimed: true,
      is_published: true,
      opportunity_tier: "basic",
    },
    {
      id: "comp-3",
      created_at: now,
      updated_at: now,
      lang: "english",
      name: "Nile Pay Systems",
      logo_url: null,
      image_ref: null,
      description: "Cross-border merchant settlement and mobile money orchestration APIs.",
      learn_more_links: null,
      email: "team@nilepay.io",
      country: "Uganda",
      website: "https://nilepay.io",
      location: "Kampala, Uganda",
      industry: "FinTech",
      status: "published",
      tags: "payments, fintech, api",
      seo_title: "Nile Pay Systems",
      seo_description: "Cross-border payments infrastructure",
      reviews_count: 4,
      avg_rating: 4.5,
      roles: ["Hiring"],
      is_featured: false,
      slug: "nile-pay-systems",
      claimed: false,
      is_published: true,
      opportunity_tier: "free",
    },
  ];

  const userCompanies: UserCompany[] = [
    {
      id: "uc-1",
      user_id: DEMO_USER.id,
      company_id: "comp-1",
      role: "creator",
      note: null,
      created_at: now,
      status: "accepted",
      added_by: DEMO_USER.id,
      author: { id: DEMO_USER.id, name: DEMO_USER.name },
    },
    {
      id: "uc-2",
      user_id: DEMO_USER.id,
      company_id: "comp-2",
      role: "manager",
      note: null,
      created_at: now,
      status: "accepted",
      added_by: DEMO_USER.id,
      author: { id: DEMO_USER.id, name: DEMO_USER.name },
    },
  ];

  const events: Event[] = [
    {
      id: "evt-1",
      created_at: now,
      updated_at: now,
      title: "East Africa AI & Builders Summit 2026",
      slug: "east-africa-ai-builders-summit-2026",
      lang: "english",
      location: "Kigali Convention Centre",
      format: "Conference",
      seo_description: "Annual gathering of engineers, founders, and researchers building applied AI products.",
      full_description: "<p>Join 500+ software engineers, product leaders, and startup founders for two days of technical keynotes, hands-on workshops, and ecosystem networking.</p>",
      status: "Upcoming",
      publish_status: "published",
      start_date: nextWeek,
      end_date: nextWeekEnd,
      organizer_id: "comp-1",
      contact_person_id: DEMO_USER.id,
      faqs: [
        { question: "Is lunch included with conference tickets?", answer: "Yes, lunch and coffee breaks are provided on both days." },
        { question: "Are student discounts available?", answer: "Yes, use the Early Bird / Community pass or contact our team." },
      ],
      tags: "ai, engineering, kigali",
      is_featured: true,
      views: 428,
      registration_type: "platform",
      external_link: "register",
      external_link_clicks: "0",
    },
    {
      id: "evt-2",
      created_at: now,
      updated_at: now,
      title: "Founders Fundraising Workshop",
      slug: "founders-fundraising-workshop",
      lang: "english",
      location: "Online (Zoom)",
      format: "Workshop",
      seo_description: "Practical pitch deck and unit economics clinic for pre-seed founders.",
      full_description: "<p>Interactive session covering investor pipeline management and term sheet basics.</p>",
      status: "Upcoming",
      publish_status: "draft",
      start_date: nextMonth,
      end_date: nextMonth,
      organizer_id: "comp-1",
      contact_person_id: DEMO_USER.id,
      faqs: [],
      tags: "founders, fundraising",
      is_featured: false,
      views: 94,
      registration_type: "platform",
      external_link: "register",
      external_link_clicks: "0",
    },
  ];

  const speakers: Speaker[] = [
    {
      id: "spk-1",
      name: "Dr. Amina Uwase",
      title: "VP of Engineering",
      bio: "Distributed systems architect and mentor for African AI startups.",
      company_id: "comp-1",
      org_name: null,
      image_ref: null,
      created_at: now,
      updated_at: now,
    },
    {
      id: "spk-2",
      name: "Jean-Paul Habimana",
      title: "Principal Product Designer",
      bio: "Design systems lead focused on mobile-first financial products.",
      company_id: "comp-2",
      org_name: null,
      image_ref: null,
      created_at: now,
      updated_at: now,
    },
  ];

  const eventSpeakers: MockEventSpeakerRow[] = [
    { id: "es-1", event_id: "evt-1", speaker_id: "spk-1", role: "Keynote", speaking_order: 1, note: null },
    { id: "es-2", event_id: "evt-1", speaker_id: "spk-2", role: "Panelist", speaking_order: 2, note: null },
  ];

  const eventSchedules: EventSchedule[] = [
    {
      id: "sch-1",
      event_id: "evt-1",
      day_index: 1,
      session_title: "Opening Keynote: Practical AI Infrastructure",
      session_description: "How regional teams deploy low-latency AI workflows.",
      session_start: nextWeek,
      session_end: new Date(new Date(nextWeek).getTime() + 3600000).toISOString(),
      location: "Main Auditorium",
      speakers: ["spk-1"],
      speaker_relation: "Keynote Speaker",
      order_index: 1,
      created_at: now,
      updated_at: now,
    },
  ];

  const eventPartners: MockEventPartnerRow[] = [
    { id: 1, event_id: "evt-1", company_id: "comp-2", relationship: "partner", note: null, created_at: now },
  ];

  const eventTickets: EventTicket[] = [
    {
      id: "tkt-1",
      event_id: "evt-1",
      name: "General Admission",
      description: "Full access to all keynotes and workshops",
      price: 25,
      currency: "USD",
      quantity: 200,
      sales_start_at: now,
      sales_end_at: nextWeek,
      is_active: true,
      created_at: now,
    },
    {
      id: "tkt-2",
      event_id: "evt-1",
      name: "Community Pass",
      description: "Free community ticket for students & open-source contributors",
      price: 0,
      currency: "USD",
      quantity: 100,
      sales_start_at: now,
      sales_end_at: nextWeek,
      is_active: true,
      created_at: now,
    },
  ];

  const eventMeta: EventMetaDetails[] = [
    {
      id: "meta-1",
      event_id: "evt-1",
      is_free: false,
      requires_approval: false,
      capacity: 300,
      registration_open: true,
      created_at: now,
    },
  ];

  const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

  const eventRegistrations = [
    {
      id: "reg-1",
      event_id: "evt-1",
      user_id: "attendee-1",
      ticket_id: "tkt-1",
      status: "confirmed",
      checked_in: true,
      checked_in_at: now,
      answers: { name: "Grace Mugisha", email: "grace@example.com", phone: "+250788000111" },
      created_at: daysAgo(5),
      user: { name: "Grace Mugisha", email: "grace@example.com" },
      ticket: { name: "General Admission", price: 25 },
    },
    {
      id: "reg-2",
      event_id: "evt-1",
      user_id: "attendee-2",
      ticket_id: "tkt-2",
      status: "confirmed",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Eric Ndayisaba", email: "eric@example.com", phone: "+250788000222" },
      created_at: daysAgo(4),
      user: { name: "Eric Ndayisaba", email: "eric@example.com" },
      ticket: { name: "Community Pass", price: 0 },
    },
    {
      id: "reg-3",
      event_id: "evt-1",
      user_id: "attendee-3",
      ticket_id: "tkt-1",
      status: "confirmed",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Nadia Uwimana", email: "nadia@example.com", phone: "+250788000333" },
      created_at: daysAgo(4),
      user: { name: "Nadia Uwimana", email: "nadia@example.com" },
      ticket: { name: "General Admission", price: 25 },
    },
    {
      id: "reg-4",
      event_id: "evt-1",
      user_id: "attendee-4",
      ticket_id: "tkt-2",
      status: "pending_approval",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Kevin Kayitare", email: "kevin@example.com", phone: "+250788000444" },
      created_at: daysAgo(2),
      user: { name: "Kevin Kayitare", email: "kevin@example.com" },
      ticket: { name: "Community Pass", price: 0 },
    },
    {
      id: "reg-5",
      event_id: "evt-1",
      user_id: "attendee-5",
      ticket_id: "tkt-1",
      status: "pending_approval",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Claire Ingabire", email: "claire@example.com", phone: "+250788000555" },
      created_at: daysAgo(1),
      user: { name: "Claire Ingabire", email: "claire@example.com" },
      ticket: { name: "General Admission", price: 25 },
    },
    {
      id: "reg-6",
      event_id: "evt-1",
      user_id: "attendee-6",
      ticket_id: "tkt-1",
      status: "confirmed",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Patrick Habimana", email: "patrick@example.com", phone: "+250788000666" },
      created_at: daysAgo(1),
      user: { name: "Patrick Habimana", email: "patrick@example.com" },
      ticket: { name: "General Admission", price: 25 },
    },
    {
      id: "reg-7",
      event_id: "evt-1",
      user_id: "attendee-7",
      ticket_id: "tkt-2",
      status: "pending_payment",
      checked_in: false,
      checked_in_at: null,
      answers: { name: "Alice Mutoni", email: "alice@example.com", phone: "+250788000777" },
      created_at: now,
      user: { name: "Alice Mutoni", email: "alice@example.com" },
      ticket: { name: "Community Pass", price: 0 },
    },
  ];

  const eventInvoices: EventInvoice[] = [
    {
      id: "inv-1",
      registration_id: "reg-1",
      amount: 25,
      currency: "USD",
      status: "paid",
      payment_link: null,
      created_at: now,
    },
  ];

  const opportunities: Opportunity[] = [
    {
      id: "opp-1",
      created_at: now,
      updated_at: now,
      title: "Senior Full-Stack Engineer",
      slug: "senior-full-stack-engineer",
      type: "Job",
      organization: "Techinika Labs",
      company_id: "comp-1",
      location: "Kigali, Rwanda",
      salary: "$3,500 - $5,000 / mo",
      application_link: "apply",
      application_method: "dashboard",
      contact_email: "careers@techinika.com",
      tags: "typescript, react, nextjs, nodejs",
      description: "Lead core product engineering for our ecosystem CMS and developer platform.",
      full_description: "<p>We are looking for an experienced full-stack engineer comfortable with TypeScript, React, Next.js, and distributed APIs.</p>",
      requirements: "4+ years building production TypeScript/React applications, strong SQL and API design skills.",
      benefits: "Health insurance, flexible hybrid work, learning stipend.",
      status: "Open",
      featured: true,
      views: 315,
      external_link_clicks: 18,
      expires_at: nextMonth,
      seo_description: "Senior Full-Stack Engineer at Techinika Labs",
      lang: "english",
      hints: null,
      work_mode: "Hybrid",
      employment_type: "Full-Time",
      country: "Rwanda",
      application_type: "platform",
    },
    {
      id: "opp-2",
      created_at: now,
      updated_at: now,
      title: "Product Design Intern",
      slug: "product-design-intern",
      type: "Internship",
      organization: "Techinika Labs",
      company_id: "comp-1",
      location: "Remote",
      salary: "$600 / mo",
      application_link: "https://techinika.com/apply/design-intern",
      application_method: "dashboard",
      contact_email: "careers@techinika.com",
      tags: "figma, ui, ux",
      description: "6-month paid internship working alongside our product design team.",
      full_description: "<p>Collaborate with engineers and designers on accessible web interfaces.</p>",
      requirements: "Portfolio of web or mobile UI work in Figma.",
      benefits: "Mentorship, stipend, full-time conversion opportunity.",
      status: "Open",
      featured: false,
      views: 180,
      external_link_clicks: 42,
      expires_at: nextMonth,
      seo_description: "Product Design Intern",
      lang: "english",
      hints: null,
      work_mode: "Remote",
      employment_type: "Internship",
      country: "Rwanda",
      application_type: "external",
    },
  ];

  const applications: Application[] = [
    {
      id: "app-1",
      opportunity_id: "opp-1",
      name: "Diane Mukamana",
      email: "diane.m@example.com",
      phone: "+250788123456",
      location: "Kigali, Rwanda",
      resume_url: "https://example.com/resumes/diane-mukamana.pdf",
      supporting_docs: null,
      portfolio_links: ["https://github.com/dianem", "https://dianem.dev"],
      cover_letter: "I have 5 years of production experience building Next.js, TypeScript, and PostgreSQL applications across fintech and media platforms. I recently led a migration to server-driven UI components reducing latency by 40%.",
      company_name: null,
      tender_email: null,
      proposal_url: null,
      created_at: now,
      feedback: [
        {
          id: "fb-1",
          application_id: "app-1",
          reviewer_id: DEMO_USER.id,
          status: "in_review",
          feedback_message: "Strong TypeScript and Next.js background.",
          created_at: now,
        },
      ],
    },
    {
      id: "app-2",
      opportunity_id: "opp-1",
      name: "Samuel Ochieng",
      email: "samuel.o@example.com",
      phone: "+254712345678",
      location: "Nairobi, Kenya",
      resume_url: "https://example.com/resumes/samuel-ochieng.pdf",
      supporting_docs: null,
      portfolio_links: ["https://github.com/sochieng"],
      cover_letter: "Full-stack developer specializing in React, Node.js, and cloud workers with experience scaling APIs to 100k+ monthly active users.",
      company_name: null,
      tender_email: null,
      proposal_url: null,
      created_at: now,
      feedback: [],
    },
  ];

  return {
    companies,
    userCompanies,
    industries,
    companyIndustries: { "comp-1": ["ind-1", "ind-5"], "comp-2": ["ind-1"] },
    assets: [],
    events,
    speakers,
    eventSpeakers,
    eventSchedules,
    eventPartners,
    eventTickets,
    eventMeta,
    eventRegistrations,
    eventInvoices,
    opportunities,
    applications,
    nextPartnerId: 2,
  };
}

const globalForStore = globalThis as unknown as { __orgCmsMockStore?: MockStore };

export function getMockStore(): MockStore {
  if (!globalForStore.__orgCmsMockStore) {
    globalForStore.__orgCmsMockStore = createInitialStore();
  }
  return globalForStore.__orgCmsMockStore;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function hydrateCompany(store: MockStore, company: FeaturedStartup): FeaturedStartup {
  if (company.image_ref) {
    const asset = store.assets.find((a) => a.id === company.image_ref);
    if (asset) {
      return { ...company, logo_url: asset.url };
    }
  }
  return company;
}

function hydrateSpeaker(store: MockStore, speaker: Speaker) {
  const company = speaker.company_id
    ? store.companies.find((c) => c.id === speaker.company_id) || null
    : null;
  const asset = speaker.image_ref
    ? store.assets.find((a) => a.id === speaker.image_ref) || null
    : null;
  return {
    ...speaker,
    company: company ? { id: company.id, name: company.name, logo_url: company.logo_url } : null,
    asset: asset ? { url: asset.url } : null,
  };
}

export async function handleMockWorkerRequest(
  pathWithQuery: string,
  options: RequestInit = {},
): Promise<Response> {
  const store = getMockStore();
  const method = (options.method || "GET").toUpperCase();
  const url = new URL(pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`, "http://localhost");
  const pathname = url.pathname;

  let body: Record<string, unknown> = {};
  if (options.body && typeof options.body === "string") {
    try {
      body = JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  // ── Companies ──
  if (pathname === "/api/companies" && method === "GET") {
    return jsonResponse(store.companies.map((c) => hydrateCompany(store, c)));
  }

  if (pathname === "/api/companies" && method === "POST") {
    const now = new Date().toISOString();
    const company: FeaturedStartup = {
      id: uid("comp"),
      created_at: now,
      updated_at: now,
      lang: (body.lang as string) || "english",
      name: (body.name as string) || "Untitled Company",
      logo_url: (body.logo_url as string | null) ?? null,
      image_ref: (body.image_ref as string | null) ?? null,
      description: (body.description as string) || "",
      learn_more_links: null,
      email: (body.email as string | null) ?? null,
      country: (body.country as string | null) ?? null,
      website: (body.website as string | null) ?? null,
      location: (body.location as string | null) ?? null,
      industry: (body.industry as string | null) ?? null,
      status: (body.status as string | null) ?? "published",
      tags: (body.tags as string | null) ?? null,
      seo_title: (body.seo_title as string | null) ?? null,
      seo_description: (body.seo_description as string | null) ?? null,
      reviews_count: 0,
      avg_rating: null,
      roles: (body.roles as string[] | null) ?? null,
      is_featured: Boolean(body.is_featured),
      slug: (body.slug as string | null) ?? uid("company"),
      claimed: body.claimed !== undefined ? Boolean(body.claimed) : false,
      is_published: true,
      opportunity_tier: "free",
      opportunity_listings_purchased: 0,
      opportunity_listings_used: 0,
      subscription_started_at: null,
      subscription_expires_at: null,
    };
    store.companies.unshift(company);
    return jsonResponse(hydrateCompany(store, company), 201);
  }

  if (pathname === "/api/companies/search" && method === "GET") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    const results = store.companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        (c.location || "").toLowerCase().includes(q),
    );
    return jsonResponse(results.map((c) => hydrateCompany(store, c)));
  }

  if (pathname === "/api/companies/claim" && method === "POST") {
    const userId = typeof body.user_id === "string" ? body.user_id.trim() : "";
    const companyId = typeof body.company_id === "string" ? body.company_id.trim() : "";
    const addedBy = (typeof body.added_by === "string" && body.added_by.trim()) || userId;
    if (!userId || !companyId) {
      return jsonResponse({ error: "user_id and company_id are required" }, 400);
    }
    const comp = store.companies.find((c) => c.id === companyId);
    if (!comp) return jsonResponse({ error: "Company not found" }, 404);

    const existing = store.userCompanies.find(
      (uc) => uc.user_id === userId && uc.company_id === companyId,
    );
    if (existing) {
      if (existing.status === "accepted" || existing.status === "active") {
        return jsonResponse({ error: "You are already a member of this company" }, 409);
      }
      if (existing.status === "confirmation_pending") {
        return jsonResponse({ error: "Your request to join this company is already pending approval" }, 409);
      }
      existing.status = "confirmation_pending";
      existing.added_by = addedBy;
      existing.created_at = new Date().toISOString();
      comp.claimed = true;
      return jsonResponse({ ...existing, company: hydrateCompany(store, comp) });
    }

    comp.claimed = true;
    const uc: UserCompany = {
      id: uid("uc"),
      user_id: userId,
      company_id: companyId,
      role: "manager",
      note: null,
      created_at: new Date().toISOString(),
      status: "confirmation_pending",
      added_by: addedBy,
      author: { id: userId, name: DEMO_USER.name },
    };
    store.userCompanies.push(uc);
    return jsonResponse({ ...uc, company: hydrateCompany(store, comp) }, 201);
  }

  const bySlugMatch = pathname.match(/^\/api\/companies\/by-slug\/([^/]+)$/);
  if (bySlugMatch && method === "GET") {
    const slug = decodeURIComponent(bySlugMatch[1]);
    const comp = store.companies.find((c) => c.slug === slug || c.id === slug);
    if (!comp) return jsonResponse({ error: "Company not found" }, 404);
    return jsonResponse(hydrateCompany(store, comp));
  }

  const companyUserPatchMatch = pathname.match(/^\/api\/companies\/_user\/([^/]+)$/);
  if (companyUserPatchMatch && method === "PATCH") {
    const ucId = decodeURIComponent(companyUserPatchMatch[1]);
    const uc = store.userCompanies.find((item) => item.id === ucId);
    if (!uc) return jsonResponse({ error: "User company record not found" }, 404);
    if (body.role !== undefined) uc.role = body.role as UserCompany["role"];
    if (body.status !== undefined) uc.status = body.status as UserCompany["status"];

    if (uc.company_id) {
      const comp = store.companies.find((c) => c.id === uc.company_id);
      if (comp) {
        if (uc.status === "accepted" || uc.status === "active" || uc.status === "confirmation_pending") {
          comp.claimed = true;
        } else if (uc.status === "rejected") {
          const hasActiveOrPending = store.userCompanies.some(
            (item) =>
              item.company_id === uc.company_id &&
              (item.status === "accepted" ||
                item.status === "active" ||
                item.status === "confirmation_pending"),
          );
          if (!hasActiveOrPending) {
            comp.claimed = false;
          }
        }
      }
    }
    return jsonResponse(uc);
  }

  const companyEventsMatch = pathname.match(/^\/api\/companies\/([^/]+)\/events$/);
  if (companyEventsMatch && method === "GET") {
    const companyId = decodeURIComponent(companyEventsMatch[1]);
    return jsonResponse(store.events.filter((e) => e.organizer_id === companyId));
  }

  const companyOppsMatch = pathname.match(/^\/api\/companies\/([^/]+)\/opportunities$/);
  if (companyOppsMatch && method === "GET") {
    const companyId = decodeURIComponent(companyOppsMatch[1]);
    return jsonResponse(store.opportunities.filter((o) => o.company_id === companyId));
  }

  const companyUsersMatch = pathname.match(/^\/api\/companies\/([^/]+)\/users$/);
  if (companyUsersMatch) {
    const companyId = decodeURIComponent(companyUsersMatch[1]);
    if (method === "GET") {
      return jsonResponse(store.userCompanies.filter((uc) => uc.company_id === companyId));
    }
    if (method === "POST") {
      const targetUserId = (body.user_id as string) || DEMO_USER.id;
      const nextRole = (body.role as UserCompany["role"]) || "creator";
      const nextStatus = (body.status as UserCompany["status"]) || "accepted";
      const comp = store.companies.find((c) => c.id === companyId);
      if (!comp) return jsonResponse({ error: "Company not found" }, 404);

      const existing = store.userCompanies.find(
        (uc) => uc.user_id === targetUserId && uc.company_id === companyId,
      );
      if (existing) {
        existing.role = nextRole;
        existing.status = nextStatus;
        if (nextStatus === "accepted" || nextStatus === "active") {
          comp.claimed = true;
        }
        return jsonResponse(existing, 200);
      }

      const uc: UserCompany = {
        id: uid("uc"),
        user_id: targetUserId,
        company_id: companyId,
        role: nextRole,
        note: null,
        created_at: new Date().toISOString(),
        status: nextStatus,
        added_by: (body.added_by as string) || DEMO_USER.id,
        author: { id: targetUserId, name: DEMO_USER.name },
      };
      store.userCompanies.push(uc);
      if (nextStatus === "accepted" || nextStatus === "active") {
        comp.claimed = true;
      }
      return jsonResponse(uc, 201);
    }
  }

  const companyIndMatch = pathname.match(/^\/api\/companies\/([^/]+)\/industries$/);
  if (companyIndMatch) {
    const companyId = decodeURIComponent(companyIndMatch[1]);
    if (method === "GET") {
      return jsonResponse(store.companyIndustries[companyId] || []);
    }
    if (method === "PUT") {
      store.companyIndustries[companyId] = Array.isArray(body.industry_ids)
        ? (body.industry_ids as string[])
        : [];
      return jsonResponse({ ok: true });
    }
  }

  const companyIdMatch = pathname.match(/^\/api\/companies\/([^/]+)$/);
  if (companyIdMatch) {
    const companyId = decodeURIComponent(companyIdMatch[1]);
    if (method === "PATCH") {
      const comp = store.companies.find((c) => c.id === companyId);
      if (!comp) return jsonResponse({ error: "Company not found" }, 404);
      Object.assign(comp, body, { updated_at: new Date().toISOString() });
      return jsonResponse(hydrateCompany(store, comp));
    }
    if (method === "DELETE") {
      const exists = store.companies.some((c) => c.id === companyId);
      if (!exists) return jsonResponse({ error: "Company not found" }, 404);
      store.companies = store.companies.filter((c) => c.id !== companyId);
      store.userCompanies = store.userCompanies.filter((uc) => uc.company_id !== companyId);
      delete store.companyIndustries[companyId];
      return jsonResponse({ ok: true });
    }
  }

  // ── User Companies ──
  const userCompaniesMatch = pathname.match(/^\/api\/users\/([^/]+)\/companies$/);
  if (userCompaniesMatch && method === "GET") {
    const userId = decodeURIComponent(userCompaniesMatch[1]);
    const list = store.userCompanies
      .filter((uc) => uc.user_id === userId)
      .map((uc) => {
        const comp = store.companies.find((c) => c.id === uc.company_id);
        return { ...uc, company: comp ? hydrateCompany(store, comp) : undefined };
      });
    return jsonResponse(list);
  }

  const userPendingMatch = pathname.match(/^\/api\/users\/([^/]+)\/pending-requests$/);
  if (userPendingMatch && method === "GET") {
    const userId = decodeURIComponent(userPendingMatch[1]);
    const list = store.userCompanies
      .filter((uc) => uc.user_id === userId && uc.status === "confirmation_pending")
      .map((uc) => {
        const comp = store.companies.find((c) => c.id === uc.company_id);
        return { ...uc, company: comp ? hydrateCompany(store, comp) : undefined };
      });
    return jsonResponse(list);
  }

  const userPendingCompanyMatch = pathname.match(/^\/api\/users\/([^/]+)\/pending-request\/([^/]+)$/);
  if (userPendingCompanyMatch && method === "GET") {
    const userId = decodeURIComponent(userPendingCompanyMatch[1]);
    const companyId = decodeURIComponent(userPendingCompanyMatch[2]);
    const uc = store.userCompanies.find(
      (item) =>
        item.user_id === userId &&
        item.company_id === companyId &&
        item.status === "confirmation_pending",
    );
    if (!uc) return jsonResponse({ error: "Not found" }, 404);
    return jsonResponse(uc);
  }

  const userCompanyDeleteMatch = pathname.match(/^\/api\/users\/([^/]+)\/companies\/([^/]+)$/);
  if (userCompanyDeleteMatch && method === "DELETE") {
    const userId = decodeURIComponent(userCompanyDeleteMatch[1]);
    const companyId = decodeURIComponent(userCompanyDeleteMatch[2]);
    store.userCompanies = store.userCompanies.filter(
      (uc) => !(uc.user_id === userId && uc.company_id === companyId),
    );
    const comp = store.companies.find((c) => c.id === companyId);
    if (comp) {
      const hasActiveOrPending = store.userCompanies.some(
        (uc) =>
          uc.company_id === companyId &&
          (uc.status === "accepted" ||
            uc.status === "active" ||
            uc.status === "confirmation_pending"),
      );
      if (!hasActiveOrPending) {
        comp.claimed = false;
      }
    }
    return jsonResponse({ ok: true });
  }

  // ── Industries & Assets & Speakers ──
  if (pathname === "/api/industries" && method === "GET") {
    return jsonResponse(store.industries);
  }

  const assetMatch = pathname.match(/^\/api\/assets\/([^/]+)$/);
  if (assetMatch && method === "GET") {
    const assetId = decodeURIComponent(assetMatch[1]);
    const asset = store.assets.find((a) => a.id === assetId);
    if (!asset) return jsonResponse({ error: "Asset not found" }, 404);
    return jsonResponse(asset);
  }

  if (pathname === "/api/speakers" && method === "GET") {
    return jsonResponse(store.speakers.map((s) => hydrateSpeaker(store, s)));
  }

  if (pathname === "/api/speakers" && method === "POST") {
    const now = new Date().toISOString();
    const speaker: Speaker = {
      id: uid("spk"),
      name: (body.name as string) || "Speaker",
      title: (body.title as string | null) ?? null,
      bio: (body.bio as string | null) ?? null,
      company_id: (body.company_id as string | null) ?? null,
      org_name: (body.org_name as string | null) ?? null,
      image_ref: (body.image_ref as string | null) ?? null,
      created_at: now,
      updated_at: now,
    };
    store.speakers.push(speaker);
    return jsonResponse(hydrateSpeaker(store, speaker), 201);
  }

  const speakerIdMatch = pathname.match(/^\/api\/speakers\/([^/]+)$/);
  if (speakerIdMatch && method === "PATCH") {
    const speakerId = decodeURIComponent(speakerIdMatch[1]);
    const speaker = store.speakers.find((s) => s.id === speakerId);
    if (!speaker) return jsonResponse({ error: "Speaker not found" }, 404);
    Object.assign(speaker, body, { updated_at: new Date().toISOString() });
    return jsonResponse(hydrateSpeaker(store, speaker));
  }

  // ── Events ──
  if (pathname === "/api/events" && method === "POST") {
    const now = new Date().toISOString();
    const event: Event = {
      id: uid("evt"),
      created_at: now,
      updated_at: now,
      title: (body.title as string) || "Untitled Event",
      slug: (body.slug as string) || uid("event"),
      lang: (body.lang as string) || "english",
      location: (body.location as string | null) ?? null,
      format: (body.format as Event["format"]) || "Conference",
      seo_description: (body.seo_description as string | null) ?? null,
      full_description: (body.full_description as string | null) ?? null,
      status: (body.status as Event["status"]) || "Upcoming",
      publish_status: (body.publish_status as string) || "draft",
      start_date: (body.start_date as string | null) ?? null,
      end_date: (body.end_date as string | null) ?? null,
      organizer_id: (body.organizer_id as string | null) ?? null,
      contact_person_id: (body.contact_person_id as string | null) ?? null,
      faqs: (body.faqs as Event["faqs"]) ?? [],
      tags: (body.tags as string | null) ?? null,
      is_featured: Boolean(body.is_featured),
      views: Number(body.views) || 0,
      registration_type: body.external_link && body.external_link !== "register" ? "external" : "platform",
      external_link: (body.external_link as string | null) ?? "register",
      external_link_clicks: "0",
    };
    store.events.unshift(event);
    return jsonResponse(event, 201);
  }

  const eventSpeakersItemMatch = pathname.match(/^\/api\/events\/([^/]+)\/speakers\/([^/]+)$/);
  if (eventSpeakersItemMatch && method === "DELETE") {
    const eventId = decodeURIComponent(eventSpeakersItemMatch[1]);
    const targetId = decodeURIComponent(eventSpeakersItemMatch[2]);
    store.eventSpeakers = store.eventSpeakers.filter(
      (es) => !(es.event_id === eventId && (es.speaker_id === targetId || es.id === targetId)),
    );
    return jsonResponse({ ok: true });
  }

  const eventSpeakersMatch = pathname.match(/^\/api\/events\/([^/]+)\/speakers$/);
  if (eventSpeakersMatch) {
    const eventId = decodeURIComponent(eventSpeakersMatch[1]);
    if (method === "GET") {
      const list = store.eventSpeakers
        .filter((es) => es.event_id === eventId)
        .map((es) => {
          const spk = store.speakers.find((s) => s.id === es.speaker_id);
          return { ...es, speaker: spk ? hydrateSpeaker(store, spk) : undefined };
        });
      return jsonResponse(list);
    }
    if (method === "POST") {
      const es: MockEventSpeakerRow = {
        id: uid("es"),
        event_id: eventId,
        speaker_id: body.speaker_id as string,
        role: (body.role as string | null) ?? null,
        speaking_order: (body.speaking_order as number | null) ?? store.eventSpeakers.length + 1,
        note: (body.note as string | null) ?? null,
      };
      store.eventSpeakers.push(es);
      return jsonResponse(es, 201);
    }
  }

  const eventSchedulesItemMatch = pathname.match(/^\/api\/events\/([^/]+)\/schedules\/([^/]+)$/);
  if (eventSchedulesItemMatch) {
    const eventId = decodeURIComponent(eventSchedulesItemMatch[1]);
    const scheduleId = decodeURIComponent(eventSchedulesItemMatch[2]);
    if (method === "PATCH") {
      const sch = store.eventSchedules.find((s) => s.id === scheduleId && s.event_id === eventId);
      if (!sch) return jsonResponse({ error: "Schedule not found" }, 404);
      Object.assign(sch, body, { updated_at: new Date().toISOString() });
      return jsonResponse(sch);
    }
    if (method === "DELETE") {
      store.eventSchedules = store.eventSchedules.filter(
        (s) => !(s.id === scheduleId && s.event_id === eventId),
      );
      return jsonResponse({ ok: true });
    }
  }

  const eventSchedulesMatch = pathname.match(/^\/api\/events\/([^/]+)\/schedules$/);
  if (eventSchedulesMatch) {
    const eventId = decodeURIComponent(eventSchedulesMatch[1]);
    if (method === "GET") {
      return jsonResponse(store.eventSchedules.filter((s) => s.event_id === eventId));
    }
    if (method === "POST") {
      const now = new Date().toISOString();
      const sch: EventSchedule = {
        id: uid("sch"),
        event_id: eventId,
        day_index: Number(body.day_index) || 1,
        session_title: (body.session_title as string) || "Session",
        session_description: (body.session_description as string | null) ?? null,
        session_start: (body.session_start as string) || now,
        session_end: (body.session_end as string | null) ?? null,
        location: (body.location as string | null) ?? null,
        speakers: Array.isArray(body.speakers) ? (body.speakers as string[]) : null,
        speaker_relation: (body.speaker_relation as string | null) ?? null,
        order_index: Number(body.order_index) || 0,
        created_at: now,
        updated_at: now,
      };
      store.eventSchedules.push(sch);
      return jsonResponse(sch, 201);
    }
  }

  const eventPartnersItemMatch = pathname.match(/^\/api\/events\/([^/]+)\/partners\/([^/]+)$/);
  if (eventPartnersItemMatch) {
    const eventId = decodeURIComponent(eventPartnersItemMatch[1]);
    const partnerId = Number(eventPartnersItemMatch[2]);
    if (method === "PATCH") {
      const partner = store.eventPartners.find((p) => p.id === partnerId && p.event_id === eventId);
      if (!partner) return jsonResponse({ error: "Partner not found" }, 404);
      if (body.relationship !== undefined) partner.relationship = body.relationship as string;
      return jsonResponse(partner);
    }
    if (method === "DELETE") {
      store.eventPartners = store.eventPartners.filter(
        (p) => !(p.id === partnerId && p.event_id === eventId),
      );
      return jsonResponse({ ok: true });
    }
  }

  const eventPartnersMatch = pathname.match(/^\/api\/events\/([^/]+)\/partners$/);
  if (eventPartnersMatch) {
    const eventId = decodeURIComponent(eventPartnersMatch[1]);
    if (method === "GET") {
      const list = store.eventPartners
        .filter((p) => p.event_id === eventId)
        .map((p) => {
          const comp = store.companies.find((c) => c.id === p.company_id);
          return { ...p, company: comp ? hydrateCompany(store, comp) : undefined };
        });
      return jsonResponse(list);
    }
    if (method === "POST") {
      const partner: MockEventPartnerRow = {
        id: store.nextPartnerId++,
        event_id: eventId,
        company_id: body.company_id as string,
        relationship: (body.relationship as string) || "partner",
        note: (body.note as string | null) ?? null,
        created_at: new Date().toISOString(),
      };
      store.eventPartners.push(partner);
      return jsonResponse(partner, 201);
    }
  }

  const eventTicketsItemMatch = pathname.match(/^\/api\/events\/([^/]+)\/tickets\/([^/]+)$/);
  if (eventTicketsItemMatch) {
    const eventId = decodeURIComponent(eventTicketsItemMatch[1]);
    const ticketId = decodeURIComponent(eventTicketsItemMatch[2]);
    if (method === "PATCH") {
      const ticket = store.eventTickets.find((t) => t.id === ticketId && t.event_id === eventId);
      if (!ticket) return jsonResponse({ error: "Ticket not found" }, 404);
      Object.assign(ticket, body, { updated_at: new Date().toISOString() });
      return jsonResponse(ticket);
    }
    if (method === "DELETE") {
      store.eventTickets = store.eventTickets.filter(
        (t) => !(t.id === ticketId && t.event_id === eventId),
      );
      return jsonResponse({ ok: true });
    }
  }

  const eventTicketsMatch = pathname.match(/^\/api\/events\/([^/]+)\/tickets$/);
  if (eventTicketsMatch) {
    const eventId = decodeURIComponent(eventTicketsMatch[1]);
    if (method === "GET") {
      return jsonResponse(store.eventTickets.filter((t) => t.event_id === eventId));
    }
    if (method === "POST") {
      const now = new Date().toISOString();
      const ticket: EventTicket = {
        id: uid("tkt"),
        event_id: eventId,
        name: (body.name as string) || "Ticket",
        description: (body.description as string | null) ?? null,
        price: Number(body.price) || 0,
        currency: (body.currency as string) || "USD",
        quantity: body.quantity !== undefined ? (body.quantity as number | null) : null,
        sales_start_at: (body.sales_start_at as string | null) ?? null,
        sales_end_at: (body.sales_end_at as string | null) ?? null,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
        created_at: now,
        updated_at: now,
      };
      store.eventTickets.push(ticket);
      return jsonResponse(ticket, 201);
    }
  }

  const eventMetaMatch = pathname.match(/^\/api\/events\/([^/]+)\/meta$/);
  if (eventMetaMatch && method === "GET") {
    const eventId = decodeURIComponent(eventMetaMatch[1]);
    const meta = store.eventMeta.find((m) => m.event_id === eventId);
    if (!meta) {
      return jsonResponse({
        id: uid("meta"),
        event_id: eventId,
        is_free: true,
        requires_approval: false,
        capacity: null,
        registration_open: true,
        created_at: new Date().toISOString(),
      });
    }
    return jsonResponse(meta);
  }

  const eventRegItemMatch = pathname.match(/^\/api\/events\/([^/]+)\/registrations\/([^/]+)$/);
  if (eventRegItemMatch && method === "PATCH") {
    const eventId = decodeURIComponent(eventRegItemMatch[1]);
    const regId = decodeURIComponent(eventRegItemMatch[2]);
    const reg = store.eventRegistrations.find((r) => r.id === regId && r.event_id === eventId);
    if (!reg) return jsonResponse({ error: "Registration not found" }, 404);
    if (body.status !== undefined) reg.status = body.status as string;
    if (body.checked_in !== undefined) {
      reg.checked_in = Boolean(body.checked_in);
      reg.checked_in_at = reg.checked_in ? new Date().toISOString() : null;
    }
    return jsonResponse(reg);
  }

  const eventRegMatch = pathname.match(/^\/api\/events\/([^/]+)\/registrations$/);
  if (eventRegMatch) {
    const eventId = decodeURIComponent(eventRegMatch[1]);
    if (method === "GET") {
      return jsonResponse(store.eventRegistrations.filter((r) => r.event_id === eventId));
    }
    if (method === "POST") {
      const answers = (body.answers as Record<string, string>) || {};
      const ticket = body.ticket_id
        ? store.eventTickets.find((t) => t.id === body.ticket_id)
        : undefined;
      const reg = {
        id: uid("reg"),
        event_id: eventId,
        user_id: (body.user_id as string) || DEMO_USER.id,
        ticket_id: (body.ticket_id as string | null) ?? null,
        status: (body.status as string) || "confirmed",
        checked_in: false,
        checked_in_at: null,
        answers,
        created_at: new Date().toISOString(),
        user: {
          name: answers.name || DEMO_USER.name,
          email: answers.email || DEMO_USER.email,
        },
        ticket: ticket ? { name: ticket.name, price: ticket.price } : undefined,
      };
      store.eventRegistrations.push(reg);
      return jsonResponse(reg, 201);
    }
  }

  const eventInvoicesMatch = pathname.match(/^\/api\/events\/([^/]+)\/invoices$/);
  if (eventInvoicesMatch && method === "GET") {
    const eventId = decodeURIComponent(eventInvoicesMatch[1]);
    const regIds = new Set(store.eventRegistrations.filter((r) => r.event_id === eventId).map((r) => r.id));
    const list = store.eventInvoices
      .filter((inv) => regIds.has(inv.registration_id))
      .map((inv) => ({
        ...inv,
        registration: store.eventRegistrations.find((r) => r.id === inv.registration_id) || null,
      }));
    return jsonResponse(list);
  }

  const eventFinancialsMatch = pathname.match(/^\/api\/events\/([^/]+)\/financials$/);
  if (eventFinancialsMatch && method === "GET") {
    const eventId = decodeURIComponent(eventFinancialsMatch[1]);
    const regIds = new Set(store.eventRegistrations.filter((r) => r.event_id === eventId).map((r) => r.id));
    const invs = store.eventInvoices.filter((inv) => regIds.has(inv.registration_id));
    const paid = invs.filter((i) => i.status === "paid").reduce((s, i) => s + Number(i.amount), 0);
    const pending = invs.filter((i) => i.status === "pending").reduce((s, i) => s + Number(i.amount), 0);
    const refunded = invs.filter((i) => i.status === "refunded").reduce((s, i) => s + Number(i.amount), 0);
    return jsonResponse({
      total_revenue: paid,
      pending,
      paid,
      refunded,
      invoice_count: invs.length,
    });
  }

  const eventStatsMatch = pathname.match(/^\/api\/events\/([^/]+)\/stats$/);
  if (eventStatsMatch && method === "GET") {
    const eventId = decodeURIComponent(eventStatsMatch[1]);
    const count = store.eventRegistrations.filter((r) => r.event_id === eventId).length;
    return jsonResponse({ total_registrations: count });
  }

  const eventIdMatch = pathname.match(/^\/api\/events\/([^/]+)$/);
  if (eventIdMatch) {
    const eventId = decodeURIComponent(eventIdMatch[1]);
    if (method === "GET") {
      const evt = store.events.find((e) => e.id === eventId);
      if (!evt) return jsonResponse({ error: "Event not found" }, 404);
      return jsonResponse(evt);
    }
    if (method === "PATCH") {
      const evt = store.events.find((e) => e.id === eventId);
      if (!evt) return jsonResponse({ error: "Event not found" }, 404);
      Object.assign(evt, body, { updated_at: new Date().toISOString() });
      if (body.external_link !== undefined) {
        evt.registration_type = body.external_link && body.external_link !== "register" ? "external" : "platform";
      }
      return jsonResponse(evt);
    }
    if (method === "DELETE") {
      store.events = store.events.filter((e) => e.id !== eventId);
      return jsonResponse({ ok: true });
    }
  }

  // ── Opportunities & Applications ──
  if (pathname === "/api/opportunities" && method === "POST") {
    const now = new Date().toISOString();
    const company = store.companies.find((c) => c.id === body.company_id);
    const opp: Opportunity = {
      id: uid("opp"),
      created_at: now,
      updated_at: now,
      title: (body.title as string) || "Untitled Opportunity",
      slug: (body.slug as string) || uid("opp"),
      type: (body.type as Opportunity["type"]) || "Job",
      organization: company?.name || null,
      company_id: (body.company_id as string | null) ?? null,
      location: (body.location as string) || "",
      salary: (body.salary as string | null) ?? null,
      application_link: (body.application_link as string | null) ?? null,
      application_method: (body.application_method as Opportunity["application_method"]) ?? "dashboard",
      contact_email: (body.contact_email as string | null) ?? null,
      tags: (body.tags as string | null) ?? null,
      description: (body.description as string) || "",
      full_description: (body.full_description as string) || "",
      requirements: (body.requirements as string | null) ?? null,
      benefits: (body.benefits as string | null) ?? null,
      status: (body.status as Opportunity["status"]) || "Draft",
      featured: false,
      views: Number(body.views) || 0,
      external_link_clicks: 0,
      expires_at: (body.expires_at as string | null) ?? null,
      seo_description: (body.seo_description as string | null) ?? null,
      lang: (body.lang as string) || "english",
      hints: (body.hints as Record<string, unknown> | null) ?? null,
      work_mode: (body.work_mode as Opportunity["work_mode"]) || "Hybrid",
      employment_type: (body.employment_type as Opportunity["employment_type"]) || "Full-Time",
      country: (body.country as string | null) ?? null,
      application_type: body.application_link && body.application_link !== "apply" ? "external" : "platform",
    };
    store.opportunities.unshift(opp);
    return jsonResponse(opp, 201);
  }

  const oppClickMatch = pathname.match(/^\/api\/opportunities\/([^/]+)\/click$/);
  if (oppClickMatch && method === "POST") {
    const oppId = decodeURIComponent(oppClickMatch[1]);
    const opp = store.opportunities.find((o) => o.id === oppId);
    if (!opp) return jsonResponse({ error: "Opportunity not found" }, 404);
    opp.external_link_clicks = (opp.external_link_clicks || 0) + 1;
    return jsonResponse({ external_link_clicks: opp.external_link_clicks });
  }

  const oppAppsMatch = pathname.match(/^\/api\/opportunities\/([^/]+)\/applications$/);
  if (oppAppsMatch && method === "GET") {
    const oppId = decodeURIComponent(oppAppsMatch[1]);
    const page = Math.max(1, Number(url.searchParams.get("page") || "1"));
    const limit = Math.max(1, Number(url.searchParams.get("limit") || "50"));
    const status = url.searchParams.get("status") || "";
    const search = (url.searchParams.get("search") || "").toLowerCase();

    const allOppApps = store.applications.filter((a) => a.opportunity_id === oppId);
    const getLatestStatus = (a: Application) => a.feedback?.[0]?.status || "pending";

    const statusCounts = {
      total: allOppApps.length,
      pending: allOppApps.filter((a) => getLatestStatus(a) === "pending").length,
      in_review: allOppApps.filter((a) => getLatestStatus(a) === "in_review").length,
      interview_pending: allOppApps.filter((a) => getLatestStatus(a) === "interview_pending").length,
      technical_exam_pending: allOppApps.filter((a) => getLatestStatus(a) === "technical_exam_pending").length,
      contract_signing_pending: allOppApps.filter((a) => getLatestStatus(a) === "contract_signing_pending").length,
      hired: allOppApps.filter((a) =>
        ["hired", "started_job", "started_internship"].includes(getLatestStatus(a)),
      ).length,
      rejected: allOppApps.filter((a) =>
        ["rejected", "not_proceeding", "quit"].includes(getLatestStatus(a)),
      ).length,
    };

    let list = allOppApps;
    if (status) {
      list = list.filter((a) => getLatestStatus(a) === status);
    }
    if (search) {
      list = list.filter(
        (a) =>
          (a.name || "").toLowerCase().includes(search) ||
          (a.email || "").toLowerCase().includes(search) ||
          (a.location || "").toLowerCase().includes(search) ||
          (a.company_name || "").toLowerCase().includes(search),
      );
    }

    const total = list.length;
    const start = (page - 1) * limit;
    return jsonResponse({ data: list.slice(start, start + limit), total, status_counts: statusCounts });
  }

  const appFeedbackMatch = pathname.match(/^\/api\/applications\/([^/]+)\/feedback$/);
  if (appFeedbackMatch && method === "POST") {
    const appId = decodeURIComponent(appFeedbackMatch[1]);
    const app = store.applications.find((a) => a.id === appId);
    if (!app) return jsonResponse({ error: "Application not found" }, 404);
    const fb: ApplicationFeedback = {
      id: uid("fb"),
      application_id: appId,
      reviewer_id: (body.reviewer_id as string) || DEMO_USER.id,
      status: body.status as ApplicationFeedback["status"],
      feedback_message: (body.feedback_message as string | null) ?? null,
      created_at: new Date().toISOString(),
    };
    app.feedback = [fb, ...(app.feedback || [])];
    return jsonResponse(fb, 201);
  }

  const oppIdMatch = pathname.match(/^\/api\/opportunities\/([^/]+)$/);
  if (oppIdMatch) {
    const oppId = decodeURIComponent(oppIdMatch[1]);
    if (method === "GET") {
      const opp = store.opportunities.find((o) => o.id === oppId);
      if (!opp) return jsonResponse({ error: "Opportunity not found" }, 404);
      return jsonResponse(opp);
    }
    if (method === "PATCH") {
      const opp = store.opportunities.find((o) => o.id === oppId);
      if (!opp) return jsonResponse({ error: "Opportunity not found" }, 404);
      Object.assign(opp, body, { updated_at: new Date().toISOString() });
      if (body.application_link !== undefined) {
        opp.application_type =
          body.application_link && body.application_link !== "apply" ? "external" : "platform";
      }
      return jsonResponse(opp);
    }
    if (method === "DELETE") {
      store.opportunities = store.opportunities.filter((o) => o.id !== oppId);
      return jsonResponse({ ok: true });
    }
  }

  return jsonResponse({ error: `Mock endpoint not implemented: ${method} ${pathname}` }, 404);
}
