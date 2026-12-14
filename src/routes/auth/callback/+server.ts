import { error, redirect } from "@sveltejs/kit";
import { resolveUser, persistSession } from "$lib/server/session";
import { logError } from "$lib/server/error";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  const requestId = event.locals.requestId;
  const raw = event.cookies.get("announcements_oauth");
  event.cookies.delete("announcements_oauth", { path: "/auth" });
  let flow: {
    provider: string;
    state: string;
    verifier: string;
    redirectUrl: string;
  };
  try {
    flow = JSON.parse(raw || "");
  } catch (cause) {
    logError("Invalid or missing OAuth state cookie", {
      level: "warn",
      code: "OAUTH_STATE_MISSING",
      status: 400,
      cause,
      event,
    });
    error(400, {
      message: "กรุณาเริ่มเข้าสู่ระบบใหม่",
      code: "OAUTH_STATE_MISSING",
      requestId,
    });
  }
  const code = event.url.searchParams.get("code"),
    state = event.url.searchParams.get("state");
  if (
    !code ||
    !state ||
    state !== flow.state ||
    flow.redirectUrl !== `${event.url.origin}/auth/callback`
  ) {
    logError("OAuth callback parameter mismatch", {
      level: "warn",
      code: "OAUTH_STATE_MISMATCH",
      status: 400,
      event,
    });
    error(400, {
      message: "ข้อมูลยืนยันการเข้าสู่ระบบไม่ถูกต้อง",
      code: "OAUTH_STATE_MISMATCH",
      requestId,
    });
  }
  try {
    await event.locals.pb
      .collection("users")
      .authWithOAuth2Code(flow.provider, code, flow.verifier, flow.redirectUrl);
  } catch (cause) {
    logError("OAuth2 code exchange failed", {
      level: "warn",
      code: "OAUTH_EXCHANGE_FAILED",
      status: 401,
      cause,
      event,
    });
    error(401, {
      message: "เข้าสู่ระบบผ่าน SSO ไม่สำเร็จ",
      code: "OAUTH_EXCHANGE_FAILED",
      requestId,
    });
  }
  const user = await resolveUser(event.locals.pb).catch((cause) => {
    logError("Failed to resolve user after OAuth login", {
      level: "warn",
      code: "OAUTH_USER_RESOLVE_FAILED",
      cause,
      event,
    });
    return null;
  });
  if (!user?.isAdmin) {
    event.locals.pb.authStore.clear();
    error(403, {
      message: "บัญชีนี้ไม่มีสิทธิ์จัดการประกาศ",
      code: "FORBIDDEN",
      requestId,
    });
  }
  persistSession(event);
  redirect(303, "/");
};
