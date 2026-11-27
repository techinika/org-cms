import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { checkAuthStatusServer } from "@/lib/auth-server";
import { handleMockWorkerRequest } from "@/lib/mock-worker";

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
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  const cookieHeader = cookieStore.toString();
  if (cookieHeader) {
    headers.cookie = cookieHeader;
  }
  const token = cookieStore.get("sb-access-token")?.value;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (process.env.WORKER_API_KEY) {
    headers["X-API-Key"] = process.env.WORKER_API_KEY;
  }
  return headers;
}

async function getMemberships(userId: string): Promise<MembershipRow[]> {
  try {
    if (!WORKER_API_URL) {
      const res = await handleMockWorkerRequest(`/api/users/${userId}/companies`, { method: "GET" });
      if (!res.ok) return [];
      const data = (await res.json()) as MembershipRow[];
      return Array.isArray(data) ? data : [];
    }
    const cookieStore = await cookies();
    const res = await fetch(`${WORKER_API_URL}/api/users/${userId}/companies`, {
      method: "GET",
      headers: buildWorkerHeaders(cookieStore),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as MembershipRow[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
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

  const auth = await checkAuthStatusServer();
  if (!auth.authenticated || !auth.user) {
    redirect(AUTH_URL ? `${AUTH_URL}/status?redirect=${encodeURIComponent(`${BASE_URL}/${slug}`)}` : "/");
  }

  let company: { id: string } | null = null;
  try {
    if (!WORKER_API_URL) {
      const companyRes = await handleMockWorkerRequest(
        `/api/companies/by-slug/${encodeURIComponent(slug)}`,
        { method: "GET" },
      );
      if (companyRes.ok) {
        company = (await companyRes.json()) as { id: string } | null;
      }
    } else {
      const cookieStore = await cookies();
      const companyRes = await fetch(
        `${WORKER_API_URL}/api/companies/by-slug/${encodeURIComponent(slug)}`,
        {
          headers: buildWorkerHeaders(cookieStore),
          cache: "no-store",
        },
      );
      if (companyRes.ok) {
        company = (await companyRes.json()) as { id: string } | null;
      }
    }
  } catch {
    company = null;
  }

  if (!company) {
    redirect("/");
  }

  // Platform admins can access any company.
  if (!auth.isAdmin) {
    const memberships = await getMemberships(auth.user.id);
    const isMember = memberships.some(
      (m) => m.company_id === company.id && (m.status === "accepted" || m.status === "active"),
    );
    if (!isMember) {
      redirect("/");
    }
  }

  return <>{children}</>;
}