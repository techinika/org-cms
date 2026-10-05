import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { checkAuthStatusServer } from "@/lib/auth-server";

const AUTH_URL = process.env.NEXT_PUBLIC_AUTH_URL || "";
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3001";
const WORKER_API_URL = (process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787").replace(/\/+$/, "");

type MembershipRow = {
  company_id: string;
  status: string;
};

async function getMemberships(userId: string): Promise<MembershipRow[]> {
  try {
    const cookieStore = await cookies();
    const res = await fetch(`${WORKER_API_URL}/api/users/${userId}/companies`, {
      method: "GET",
      headers: {
        cookie: cookieStore.toString(),
        Authorization: `Bearer ${cookieStore.get("sb-access-token")?.value || ""}`,
        Accept: "application/json",
      },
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
    redirect(`${AUTH_URL}/status?redirect=${encodeURIComponent(`${BASE_URL}/${slug}`)}`);
  }

  const companyRes = await fetch(`${WORKER_API_URL}/api/companies/by-slug/${encodeURIComponent(slug)}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const company = companyRes.ok ? ((await companyRes.json()) as { id: string } | null) : null;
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