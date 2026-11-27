"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getCompanyBySlug, isUserCompanyMember } from "@/lib/worker";

type AccessOutcome = "allowed" | "denied" | "not_found";

export default function CompanyAccessGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ slug?: string }>();
  const pathname = usePathname();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const isRegisterRoute = Boolean(pathname && /\/events\/[^/]+\/register\/?$/.test(pathname));

  const { user, isLoading: authLoading, isAdmin } = useAuth();
  const effectiveIsAdmin = Boolean(isAdmin || user?.isAdmin);
  const checkKey = !isRegisterRoute && !authLoading && user && slug
    ? `${user.id}:${slug}:${effectiveIsAdmin ? "1" : "0"}`
    : "";

  const [accessState, setAccessState] = useState<{
    key: string;
    outcome: AccessOutcome;
  } | null>(null);

  useEffect(() => {
    if (!checkKey || !user || !slug) {
      return;
    }

    let cancelled = false;
    const currentUser = user;
    const currentKey = checkKey;

    async function verifyMembership() {
      const { data: company, error } = await getCompanyBySlug(slug);
      if (cancelled) return;
      if (error || !company) {
        setAccessState({ key: currentKey, outcome: "not_found" });
        return;
      }

      const { isMember } = await isUserCompanyMember(
        currentUser.id,
        company.id,
        effectiveIsAdmin
      );
      if (cancelled) return;
      setAccessState({ key: currentKey, outcome: isMember ? "allowed" : "denied" });
    }

    void verifyMembership();
    return () => {
      cancelled = true;
    };
  }, [checkKey, user, slug, effectiveIsAdmin]);

  if (isRegisterRoute) {
    return <>{children}</>;
  }

  const isChecking =
    authLoading || !checkKey || !accessState || accessState.key !== checkKey;

  if (isChecking) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3182ce] animate-spin" />
      </div>
    );
  }

  if (accessState.outcome === "not_found") {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
        <p className="text-gray-600 mb-4 font-medium">Company not found</p>
        <Link href="/" className="text-[#3182ce] hover:underline text-sm font-medium">
          Go back home
        </Link>
      </div>
    );
  }

  if (accessState.outcome === "denied") {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mb-3">
          <ShieldAlert className="w-6 h-6 text-red-600" />
        </div>
        <p className="text-gray-800 font-semibold mb-1">Access denied</p>
        <p className="text-sm text-gray-500 mb-4">
          You are not an active member of this company.
        </p>
        <Link href="/" className="text-[#3182ce] hover:underline text-sm font-medium">
          Go back home
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
