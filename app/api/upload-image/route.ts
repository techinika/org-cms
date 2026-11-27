import { NextRequest, NextResponse } from "next/server";
import { checkAuthStatusServer } from "@/lib/auth-server";
import { getMockStore } from "@/lib/mock-worker";

const UPLOADS_WORKER_URL = (
  process.env.UPLOADS_WORKER_URL ||
  process.env.NEXT_PUBLIC_UPLOADS_WORKER_URL ||
  ""
).replace(/\/+$/, "");

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "image/avif",
]);

export async function POST(request: NextRequest) {
  try {
    const auth = await checkAuthStatusServer();
    if (!auth.authenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "No valid file provided" }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Image must be 10 MB or smaller" },
        { status: 413 }
      );
    }

    if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image format. Use PNG, JPG, WebP, GIF, AVIF, or SVG." },
        { status: 400 }
      );
    }

    if (!UPLOADS_WORKER_URL) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const mimeType = file.type || "image/png";
      const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
      const assetId = `asset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const store = getMockStore();
      store.assets.push({
        id: assetId,
        url: dataUrl,
        name: file.name,
        type: mimeType,
        views: 0,
        author_id: auth.user?.id || null,
        created_at: new Date().toISOString(),
      });
      return NextResponse.json({
        url: dataUrl,
        asset_id: assetId,
        name: file.name,
      });
    }

    formData.set("record", "true");
    if (!formData.get("authorId") && auth.user?.id) {
      formData.set("authorId", auth.user.id);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "Techinika-OrgCMS/1.0",
    };
    if (process.env.WORKER_API_KEY) {
      headers["X-API-Key"] = process.env.WORKER_API_KEY;
    }

    const res = await fetch(`${UPLOADS_WORKER_URL}/api/upload`, {
      method: "POST",
      headers,
      body: formData,
      signal: AbortSignal.timeout(30000),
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
            ? "Upload blocked by Cloudflare challenge on uploads worker. Add a Cloudflare WAF Skip rule for X-API-Key / /api/upload, or set UPLOADS_WORKER_URL to the workers.dev URL."
            : `Uploads worker returned an unexpected HTML error (${res.status})`,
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
        { error: (typeof data.error === "string" && data.error) || `Upload failed (${res.status})` },
        { status: res.status }
      );
    }

    const nestedAsset =
      data.asset && typeof data.asset === "object"
        ? (data.asset as Record<string, unknown>)
        : null;
    const url = (data.url as string | undefined) || (nestedAsset?.url as string | undefined);
    const assetId =
      (data.asset_id as string | undefined) ||
      (data.id as string | undefined) ||
      (nestedAsset?.id as string | undefined);
    const name =
      (data.name as string | undefined) ||
      (nestedAsset?.name as string | undefined) ||
      file.name;

    if (!url || !assetId) {
      return NextResponse.json(
        { error: "Uploads worker returned an incomplete asset payload" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      url,
      asset_id: assetId,
      name,
    });
  } catch (error) {
    console.error("Upload proxy error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
