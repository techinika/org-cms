import { NextRequest, NextResponse } from "next/server";
import { checkAuthStatusServer } from "@/lib/auth-server";

const AI_WORKER_URL = (
  process.env.AI_WORKER_URL ||
  process.env.NEXT_PUBLIC_AI_WORKER_URL ||
  ""
).replace(/\/+$/, "");

interface CompareApplicationInput {
  id: string;
  name: string | null;
  email: string | null;
  tender_email: string | null;
  cover_letter: string | null;
  resume_url: string | null;
  company_name?: string | null;
  location?: string | null;
  proposal_url?: string | null;
}

function sanitizeApplications(raw: unknown): CompareApplicationInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && "id" in item))
    .map((app) => ({
      id: String(app.id),
      name: typeof app.name === "string" ? app.name.slice(0, 200) : null,
      email: typeof app.email === "string" ? app.email.slice(0, 200) : null,
      tender_email: typeof app.tender_email === "string" ? app.tender_email.slice(0, 200) : null,
      cover_letter: typeof app.cover_letter === "string" ? app.cover_letter.slice(0, 6000) : null,
      resume_url: typeof app.resume_url === "string" ? app.resume_url.slice(0, 500) : null,
      company_name: typeof app.company_name === "string" ? app.company_name.slice(0, 200) : null,
      location: typeof app.location === "string" ? app.location.slice(0, 200) : null,
      proposal_url: typeof app.proposal_url === "string" ? app.proposal_url.slice(0, 500) : null,
    }));
}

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

    if (!Array.isArray(body.applications)) {
      return NextResponse.json({ error: "applications array is required" }, { status: 400 });
    }

    const applications = sanitizeApplications(body.applications);
    if (applications.length === 0) {
      return NextResponse.json({ scores: [] });
    }

    const opportunityTitle = typeof body.opportunityTitle === "string" ? body.opportunityTitle.slice(0, 300) : "";
    const opportunityDescription = typeof body.opportunityDescription === "string" ? body.opportunityDescription.slice(0, 8000) : "";
    const requirements = typeof body.requirements === "string" ? body.requirements.slice(0, 6000) : null;

    if (!AI_WORKER_URL) {
      const requirementsText = String(requirements || "").toLowerCase();
      const keywords = requirementsText.split(/\W+/).filter((w) => w.length > 3);

      const scores = applications
        .map((app) => {
          const letter = (app.cover_letter || "").toLowerCase();
          let score = 45;
          if (app.resume_url || app.proposal_url) score += 15;
          if (letter.length > 80) score += 15;
          const matches = keywords.filter((kw) => letter.includes(kw));
          score += Math.min(25, matches.length * 6);
          score = Math.min(98, Math.max(20, score));
          const reasoning = [
            app.resume_url || app.proposal_url ? "Supporting document provided" : "No resume or proposal attached",
            matches.length > 0 ? `Matches ${matches.length} role requirement keyword(s)` : "General profile match",
          ].join("; ");
          return { ...app, score, reasoning };
        })
        .sort((a, b) => b.score - a.score);

      return NextResponse.json({ scores });
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "Techinika-OrgCMS/1.0",
    };
    if (process.env.WORKER_API_KEY) {
      headers["X-API-Key"] = process.env.WORKER_API_KEY;
    }

    const res = await fetch(`${AI_WORKER_URL}/api/ai/compare`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        opportunityTitle,
        opportunityDescription,
        requirements,
        applications,
      }),
      signal: AbortSignal.timeout(45000),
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
            ? "AI request blocked by Cloudflare challenge on AI worker. Add a WAF Skip rule for X-API-Key or set AI_WORKER_URL to the workers.dev URL."
            : `AI worker returned an unexpected HTML error (${res.status})`,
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
        { error: (typeof data.error === "string" && data.error) || `AI compare failed (${res.status})` },
        { status: res.status }
      );
    }

    const rawScores = Array.isArray(data.scores)
      ? data.scores
      : Array.isArray(data)
      ? data
      : [];

    const appById = new Map(applications.map((a) => [a.id, a]));
    const normalizedScores = rawScores
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => {
        const id = String(item.id || "");
        const fallbackApp = appById.get(id);
        const numericScore = Number(item.score);
        const clampedScore = Number.isFinite(numericScore)
          ? Math.max(0, Math.min(100, Math.round(numericScore)))
          : 0;
        return {
          ...(fallbackApp || {}),
          ...item,
          id,
          score: clampedScore,
          reasoning: typeof item.reasoning === "string" ? item.reasoning : "",
        };
      })
      .sort((a, b) => b.score - a.score);

    return NextResponse.json({ scores: normalizedScores });
  } catch (error) {
    console.error("AI compare proxy error:", error);
    return NextResponse.json({ error: "Failed to run AI compare" }, { status: 500 });
  }
}
