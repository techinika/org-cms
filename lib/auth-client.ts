"use client";

import { AuthUser } from "@/types/company";
import { DEMO_USER } from "@/lib/mock-worker";

const AUTH_URL = (process.env.NEXT_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");

export async function checkAuthClient(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
  isAdmin: boolean;
  profilePicture: string | null;
  name: string | null;
}> {
  if (!AUTH_URL) {
    return {
      authenticated: true,
      user: {
        id: DEMO_USER.id,
        email: DEMO_USER.email,
        name: DEMO_USER.name,
        isAdmin: DEMO_USER.isAdmin,
      },
      isAdmin: DEMO_USER.isAdmin,
      profilePicture: DEMO_USER.profilePicture,
      name: DEMO_USER.name,
    };
  }

  try {
    const response = await fetch(`${AUTH_URL}/api/auth/status`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      return { authenticated: false, user: null, isAdmin: false, profilePicture: null, name: null };
    }

    const data = await response.json();
    const resolvedIsAdmin = Boolean(
      data.isAdmin || data.user?.isAdmin || data.role === "admin"
    );
    const resolvedUser = data.user
      ? { ...data.user, isAdmin: resolvedIsAdmin }
      : null;

    return {
      authenticated: Boolean(data.authenticated),
      user: resolvedUser,
      isAdmin: resolvedIsAdmin,
      profilePicture: data.profilePicture || null,
      name: data.name || null,
    };
  } catch {
    return { authenticated: false, user: null, isAdmin: false, profilePicture: null, name: null };
  }
}

export function getAuthRedirectUrl(path?: string): string {
  const currentPath =
    path ??
    (typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/");

  if (!AUTH_URL) {
    return currentPath;
  }
  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  return `${AUTH_URL}/status?redirect=${encodeURIComponent(`${baseUrl}${currentPath}`)}`;
}
