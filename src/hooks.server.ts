import {
  createPb,
  resolveUser,
  persistSession,
  AUTH_COOKIE,
} from "#lib/server/session";
import {
  createHandleError,
  generateRequestId,
  logError,
} from "#lib/server/error";
import type { Handle } from "@sveltejs/kit/hooks";

export const handle: Handle = async ({ event, resolve }) => {
  const incomingRequestId = event.request.headers.get("x-request-id")?.trim();
  const requestId =
    incomingRequestId && /^[a-zA-Z0-9_-]{8,64}$/.test(incomingRequestId)
      ? incomingRequestId
      : generateRequestId();
  event.locals.requestId = requestId;
  event.locals.pb = createPb(event);
  event.locals.user = null;
  if (event.locals.pb.authStore.isValid) {
    try {
      event.locals.user = await resolveUser(event.locals.pb);
      persistSession(event);
    } catch (cause) {
      logError("Failed to resolve user session; clearing auth cookie", {
        level: "warn",
        code: "SESSION_RESOLVE_FAILED",
        requestId,
        cause,
        event,
      });
      event.locals.pb.authStore.clear();
      event.cookies.delete(AUTH_COOKIE, { path: "/" });
    }
  }
  if (
    event.locals.user?.hasInvalidRole &&
    event.url.pathname !== "/logout" &&
    event.url.pathname !== "/auth/callback" &&
    (event.url.pathname.startsWith("/api/") || event.request.method !== "GET")
  ) {
    return new Response(
      JSON.stringify({
        error: {
          code: "INVALID_ROLE_CONFIGURATION",
          message:
            "Role ของบัญชีไม่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบเพื่อเพิ่มบทบาทหลักให้บัญชี",
          requestId,
        },
      }),
      {
        status: 403,
        headers: {
          "content-type": "application/json",
          "x-request-id": requestId,
        },
      },
    );
  }

  const response = await resolve(event);
  response.headers.set("x-request-id", requestId);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  return response;
};

export const handleError = createHandleError("announcements");
