import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { checkAuthStatusServer } from "@/lib/auth-server";
import { handleMockWorkerRequest } from "@/lib/mock-worker";
import CompanyAccessGuard from "@/components/parts/CompanyAccessGuard";

const AUTH_URL = (process.env.NEXT_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
const WORKER_API_URL = (
  process.env.WORKER_API_URL ||
  process.env.NEXT_PUBLIC_WORKER_API_URL ||
  ""
).replace(/\/+$/, "");

type MembershipRow = {
  company_id: string;
  status: string;
};

function buildWorkerHeaders(cookieStore: Awaited<ReturnType<typeof cookies>>): Record<string, string> {
  const reqHeaders: Record<string, string> = {
    Accept: "application/json",
  };
  const cookieHeader = cookieStore.toString();
  if (cookieHeader) {
    reqHeaders.cookie = cookieHeader;
  }
  const token = cookieStore.get("sb-access-token")?.value;
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (process.env.WORKER_API_KEY) {
    reqHeaders["X-API-Key"] = process.env.WORKER_API_KEY;
  }
  return reqHeaders;
}

function extractCompanyId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.id === "string" && obj.id) return obj.id;
  if (obj.data && typeof obj.data === "object") {
    const nested = obj.data as Record<string, unknown>;
    if (typeof nested.id === "string" && nested.id) return nested.id;
  }
  if (obj.company && typeof obj.company === "object") {
    const nested = obj.company as Record<string, unknown>;
    if (typeof nested.id === "string" && nested.id) return nested.id;
  }
  return null;
}

function sharesAuthDomain(requestHost: string): boolean {
  if (!AUTH_URL || !requestHost) return true;
  try {
    const authHost = new URL(AUTH_URL).hostname;
    const reqHostname = requestHost.split(":")[0].toLowerCase();
    const authParts = authHost.split(".");
    const reqParts = reqHostname.split(".");
    const authRoot = authParts.slice(-2).join(".");
    const reqRoot = reqParts.slice(-2).join(".");
    return reqHostname === authHost || (authRoot.length > 0 && reqRoot === authRoot);
  } catch {
    return false;
  }
}

async function getMembershipsServer(
  userId: string
): Promise<{ ok: boolean; rows: MembershipRow[] }> {
  try {
    if (!WORKER_API_URL) {
      const res = await handleMockWorkerRequest(`/api/users/${userId}/companies`, { method: "GET" });
      if (!res.ok) return { ok: false, rows: [] };
      const data = (await res.json()) as MembershipRow[];
      return { ok: true, rows: Array.isArray(data) ? data : [] };
    }
    const cookieStore = await cookies();
    const res = await fetch(`${WORKER_API_URL}/api/users/${userId}/companies`, {
      method: "GET",
      headers: buildWorkerHeaders(cookieStore),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, rows: [] };
    const data = (await res.json()) as MembershipRow[];
    return { ok: true, rows: Array.isArray(data) ? data : [] };
  } catch {
    return { ok: false, rows: [] };
  }
}

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const reqHeaders = await headers();
  const reqHost = reqHeaders.get("x-forwarded-host") || reqHeaders.get("host") || "";
  const reqProto = reqHeaders.get("x-forwarded-proto") || "https";

  // On cross-origin preview domains (e.g. localhost or *.run.app), auth cookies live on AUTH_URL's
  // domain and are not present in Next.js server cookies(). Let the client pages verify auth &
  // membership via checkAuthClient() + workerFetch() with credentials: "include", matching Home.
  if (AUTH_URL && !sharesAuthDomain(reqHost)) {
    return <CompanyAccessGuard>{children}</CompanyAccessGuard>;
  }

  const auth = await checkAuthStatusServer();
  if (!auth.authenticated || !auth.user) {
    const origin = reqHost ? `${reqProto}://${reqHost}` : BASE_URL;
    redirect(AUTH_URL ? `${AUTH_URL}/status?redirect=${encodeURIComponent(`${origin}/${slug}`)}` : "/");
  }

  let companyId: string | null = null;
  let companyNotFound = false;

  try {
    if (!WORKER_API_URL) {
      const companyRes = await handleMockWorkerRequest(
        `/api/companies/by-slug/${encodeURIComponent(slug)}`,
        { method: "GET" },
      );
      if (companyRes.status === 404) {
        companyNotFound = true;
      } else if (companyRes.ok) {
        companyId = extractCompanyId(await companyRes.json());
      }
    } else {
      const cookieStore = await cookies();
      const workerHeaders = buildWorkerHeaders(cookieStore);
      let companyRes = await fetch(
        `${WORKER_API_URL}/api/companies/by-slug/${encodeURIComponent(slug)}`,
        {
          headers: workerHeaders,
          cache: "no-store",
        },
      );
      if (companyRes.status === 404) {
        // Fallback in case the route param is a company ID rather than slug
        companyRes = await fetch(
          `${WORKER_API_URL}/api/companies/${encodeURIComponent(slug)}`,
          {
            headers: workerHeaders,
            cache: "no-store",
          },
        );
      }
      if (companyRes.status === 404) {
        companyNotFound = true;
      } else if (companyRes.ok) {
        companyId = extractCompanyId(await companyRes.json());
      }
    }
  } catch {
    companyId = null;
  }

  if (companyNotFound) {
    redirect("/");
  }

  // Only enforce server-side membership redirect when we definitively resolved both
  // the company ID and the user's membership list; otherwise defer to the page's client check.
  if (!auth.isAdmin && companyId) {
    const memberships = await getMembershipsServer(auth.user.id);
    if (memberships.ok) {
      const isMember = memberships.rows.some(
        (m) => m.company_id === companyId && (m.status === "accepted" || m.status === "active"),
      );
      if (!isMember) {
        redirect("/");
      }
    }
  }

  return <CompanyAccessGuard>{children}</CompanyAccessGuard>;
}