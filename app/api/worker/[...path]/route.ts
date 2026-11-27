import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { handleMockWorkerRequest } from "@/lib/mock-worker";
import { checkAuthStatusServer } from "@/lib/auth-server";

const WORKER_API_URL = (
  process.env.WORKER_API_URL ||
  process.env.NEXT_PUBLIC_WORKER_API_URL ||
  ""
).replace(/\/+$/, "");

async function dispatch(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const search = request.nextUrl.search || "";
  const targetPath = `/api/${path.join("/")}${search}`;
  const method = request.method;
  const body =
    method === "GET" || method === "HEAD" ? undefined : await request.text();

  if (!WORKER_API_URL) {
    return handleMockWorkerRequest(targetPath, {
      method,
      body,
    });
  }

  const auth = await checkAuthStatusServer();
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const cookieStore = await cookies();
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "Techinika-OrgCMS/1.0",
    };

    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers["Content-Type"] = contentType;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const cookieHeader = request.headers.get("cookie") || cookieStore.toString();
    if (cookieHeader) {
      headers.cookie = cookieHeader;
    }

    const authHeader =
      request.headers.get("authorization") ||
      (cookieStore.get("sb-access-token")?.value
        ? `Bearer ${cookieStore.get("sb-access-token")?.value}`
        : "");
    if (authHeader) {
      headers.Authorization = authHeader;
    }

    if (process.env.WORKER_API_KEY) {
      headers["X-API-Key"] = process.env.WORKER_API_KEY;
    }

    const upstream = await fetch(`${WORKER_API_URL}${targetPath}`, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    const responseBody = await upstream.text();
    const upstreamContentType =
      upstream.headers.get("content-type") || "application/json";

    if (
      upstreamContentType.includes("text/html") ||
      responseBody.trimStart().startsWith("<!DOCTYPE") ||
      responseBody.trimStart().startsWith("<html")
    ) {
      const isCloudflareChallenge =
        responseBody.includes("cf_chl_opt") ||
        responseBody.includes("challenges.cloudflare.com") ||
        responseBody.includes("Just a moment...");
      return NextResponse.json(
        {
          error: isCloudflareChallenge
            ? "Request blocked by Cloudflare challenge on API worker. Add a WAF Skip rule for X-API-Key or set WORKER_API_URL to the workers.dev URL."
            : `API worker returned an unexpected HTML error (${upstream.status})`,
        },
        { status: upstream.ok ? 502 : upstream.status },
      );
    }

    return new NextResponse(responseBody, {
      status: upstream.status,
      headers: {
        "Content-Type": upstreamContentType,
      },
    });
  } catch (error) {
    console.error("Worker proxy error:", error);
    return NextResponse.json(
      { error: "Failed to communicate with API worker" },
      { status: 502 },
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return dispatch(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return dispatch(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return dispatch(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return dispatch(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  return dispatch(request, context);
}
