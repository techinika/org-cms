import { NextRequest, NextResponse } from "next/server";
import { checkAuthStatusServer } from "@/lib/auth-server";

const COMMS_WORKER_URL = (
  process.env.COMMS_WORKER_URL ||
  process.env.NEXT_PUBLIC_COMMS_WORKER_URL ||
  ""
).replace(/\/+$/, "");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const auth = await checkAuthStatusServer();
    if (!auth.authenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const toEmail = typeof body.toEmail === "string" ? body.toEmail.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const html = typeof body.html === "string" ? body.html.trim() : "";

    if (!toEmail || !EMAIL_RE.test(toEmail)) {
      return NextResponse.json({ error: "Valid toEmail is required" }, { status: 400 });
    }
    if (!subject) {
      return NextResponse.json({ error: "Email subject is required" }, { status: 400 });
    }
    if (!message && !html) {
      return NextResponse.json({ error: "Email message or html content is required" }, { status: 400 });
    }

    if (!COMMS_WORKER_URL) {
      return NextResponse.json({
        success: true,
        mocked: true,
        messageId: `mock-email-${Date.now()}`,
        to: toEmail,
      });
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "Techinika-OrgCMS/1.0",
    };
    if (process.env.WORKER_API_KEY) {
      headers["X-API-Key"] = process.env.WORKER_API_KEY;
    }

    const res = await fetch(`${COMMS_WORKER_URL}/api/send-email`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...body,
        toEmail,
        subject,
        message: message || undefined,
        html: html || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const rawText = await res.text();
    const contentType = res.headers.get("content-type") || "";
    const isHtmlResponse =
      contentType.includes("text/html") ||
      rawText.trimStart().startsWith("<!DOCTYPE") ||
      rawText.trimStart().startsWith("<html");

    if (isHtmlResponse) {
      const isCloudflareChallenge =
        rawText.includes("cf_chl_opt") ||
        rawText.includes("challenges.cloudflare.com") ||
        rawText.includes("Just a moment...");
      return NextResponse.json(
        {
          error: isCloudflareChallenge
            ? "Email request blocked by Cloudflare challenge on comms worker. Add a WAF Skip rule for X-API-Key or set COMMS_WORKER_URL to the workers.dev URL."
            : `Comms worker returned an unexpected HTML error (${res.status})`,
        },
        { status: res.ok ? 502 : res.status }
      );
    }

    let data: Record<string, unknown> = {};
    try {
      data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      data = { error: rawText };
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: (typeof data.error === "string" && data.error) || `Email send failed (${res.status})` },
        { status: res.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Send email proxy error:", error);
    return NextResponse.json({ error: "Failed to queue email" }, { status: 500 });
  }
}
