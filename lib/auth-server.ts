import { cookies } from "next/headers";
import { AuthUser } from "@/types/company";
import { DEMO_USER } from "@/lib/mock-worker";

const AUTH_URL = (process.env.NEXT_PUBLIC_AUTH_URL || "").replace(/\/+$/, "");

export type ServerAuthResult = {
  authenticated: boolean;
  user: AuthUser | null;
  isAdmin: boolean;
  role: string | null;
  error?: string;
};

export const checkAuthStatusServer = async (): Promise<ServerAuthResult> => {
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
      role: DEMO_USER.role,
    };
  }

  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();

    const response = await fetch(`${AUTH_URL}/api/auth/status`, {
      method: "GET",
      headers: {
        cookie: cookieHeader,
        Authorization: `Bearer ${cookieStore.get("sb-access-token")?.value || ""}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Auth check failed: ${response.statusText}`);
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
      role: data.role || null,
    };
  } catch (error) {
    return {
      authenticated: false,
      user: null,
      isAdmin: false,
      role: null,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};

export const requireAuthenticated = (auth: ServerAuthResult): boolean => {
  return !!auth.authenticated;
};
