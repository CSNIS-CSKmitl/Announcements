import { json } from "@sveltejs/kit";
import { createHash } from "node:crypto";
import { getAdmin, sourceIp } from "#lib/server/pocketbase-admin";
import { jsonErrorResponse, logError } from "#lib/server/error";
import type { RequestHandler } from "./$types";

const SITE_ID_MAP: Record<string, string> = {
  booking: "utmqt5k92gmsodh",
  borrowly: "3kzy4o7ckfcrsm9",
  loan: "3kzy4o7ckfcrsm9",
  "borrow-item": "3kzy4o7ckfcrsm9",
  announcements: "ow2zg8jqdqai2t9",
  announcement: "ow2zg8jqdqai2t9",
  printer: "ytan4m3hbzj53zt",
  "printer-server": "ytan4m3hbzj53zt",
  initd: "r2e4nkzzi6mae93",
  "init.d": "r2e4nkzzi6mae93",
  "init-d": "r2e4nkzzi6mae93",
  csnis: "i1xjo94dysy434b",
  "csnis-portal": "i1xjo94dysy434b",
  android: "2cfqpyms90uk8pf",
  jupyterhub: "nmeunbwtz11fxde",
  aipass: "pdvl438335wuv5h",
  "ai-passport": "pdvl438335wuv5h",
};

export const GET: RequestHandler = async (event) => {
  const { locals } = event;
  if (!locals.user || !locals.user.isAdmin) {
    return jsonErrorResponse({
      status: 403,
      code: "FORBIDDEN",
      message: "บัญชีนี้ไม่มีสิทธิ์เข้าถึงสถิติการอ่าน",
      event,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const client = (await getAdmin()) ?? locals.pb;
  try {
    const reads = await client.collection("announcement_reads").getFullList({
      sort: "-created",
      fields: "id,announcement,revision,site,user,viewer_hash,created",
    });
    return json(
      { reads, configured: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    const status = (cause as { status?: number })?.status;
    if (status === 404 || status === 403) {
      logError("announcement_reads collection unavailable or restricted", {
        level: "warn",
        code: status === 404 ? "READS_COLLECTION_MISSING" : "READS_ACCESS_DENIED",
        status,
        cause,
        event,
      });
      return json(
        { reads: [], configured: false },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return jsonErrorResponse({
      status: 500,
      code: "READS_FETCH_FAILED",
      message: "ไม่สามารถโหลดสถิติการอ่านได้",
      cause,
      event,
      headers: { "Cache-Control": "no-store" },
    });
  }
};

const readRateLimit = new Map<string, { count: number; resetAt: number }>();
function checkReadRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = readRateLimit.get(key);
  if (!entry || now > entry.resetAt) {
    if (readRateLimit.size > 5000) {
      for (const [k, v] of readRateLimit) {
        if (now > v.resetAt) readRateLimit.delete(k);
      }
    }
    readRateLimit.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count += 1;
  return true;
}

export const POST: RequestHandler = async (event) => {
  const ip = sourceIp(event);
  if (!checkReadRateLimit(event.locals.user?.id || ip)) {
    return json({ ok: false, recorded: false }, { status: 429 });
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = (await event.request.json()) as Record<string, unknown>;
  } catch (cause) {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_JSON",
      message: "ข้อมูล JSON ไม่ถูกต้อง",
      cause,
      event,
    });
  }

  const announcement = String(payload.announcement || payload.id || "").trim();
  const revision = String(payload.revision || "v1")
    .trim()
    .slice(0, 100);
  const rawSite = String(payload.site || "initd")
    .trim()
    .toLowerCase();
  const site = SITE_ID_MAP[rawSite] || SITE_ID_MAP["initd"];
  // Never trust client-supplied user IDs; bind strictly to verified session user
  const user = event.locals.user?.id || undefined;

  if (!announcement || !/^[a-zA-Z0-9_-]{1,32}$/.test(announcement)) {
    return jsonErrorResponse({
      status: 400,
      code: "INVALID_ANNOUNCEMENT_ID",
      message: "รหัสประกาศไม่ถูกต้อง",
      event,
    });
  }

  // Always compute viewer_hash server-side from verified user or client IP + UA
  const rawViewer = `${user || ip}:${event.request.headers.get("user-agent") || "unknown"}`;
  const viewer_hash = createHash("sha256")
    .update(rawViewer)
    .digest("hex")
    .slice(0, 64);

  const client = (await getAdmin()) ?? event.locals.pb;
  try {
    await client.collection("announcement_reads").create({
      announcement,
      revision: revision || "default",
      site,
      ...(user ? { user } : {}),
      viewer_hash,
    });
    return json({ ok: true });
  } catch (cause) {
    const status = (cause as { status?: number })?.status;
    if (status === 404 || status === 400) {
      logError("announcement_reads create skipped", {
        level: "warn",
        code: status === 404 ? "READS_COLLECTION_MISSING" : "READ_SKIPPED",
        status,
        cause,
        event,
      });
      // Uniform response to prevent relation ID oracle probing
      return json({ ok: true });
    }
    return jsonErrorResponse({
      status: 500,
      code: "READ_RECORD_FAILED",
      message: "ไม่สามารถบันทึกสถิติการอ่านได้",
      cause,
      event,
    });
  }
};
