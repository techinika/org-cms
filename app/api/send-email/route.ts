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
