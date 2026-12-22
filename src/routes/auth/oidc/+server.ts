import { error, redirect } from "@sveltejs/kit";
import { logError } from "#lib/server/error";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  const { locals, cookies, url } = event;
  const requestId = locals.requestId;
  let provider;
  try {
    provider = (
      await locals.pb.collection("users").listAuthMethods()
    ).oauth2?.providers.find((item) => item.name === "oidc");
  } catch (cause) {
    logError("Failed to connect to PocketBase auth methods for OIDC", {
      code: "OIDC_DISCOVERY_FAILED",
      status: 503,
      cause,
      event,
    });
    error(503, {
      message: "เชื่อมต่อระบบเข้าสู่ระบบไม่ได้",
      code: "OIDC_DISCOVERY_FAILED",
      requestId,
    });
  }
  if (!provider) {
    logError("OIDC provider not configured in PocketBase", {
      level: "warn",
      code: "OIDC_NOT_CONFIGURED",
      status: 503,
      event,
    });
    error(503, {
      message: "ยังไม่ได้ตั้งค่า OIDC ใน PocketBase",
      code: "OIDC_NOT_CONFIGURED",
      requestId,
    });
  }
  const redirectUrl = `${url.origin}/auth/callback`;
  cookies.set(
    "announcements_oauth",
    JSON.stringify({
      provider: provider.name,
      state: provider.state,
      verifier: provider.codeVerifier,
      redirectUrl,
    }),
    {
      path: "/auth",
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "lax",
      maxAge: 600,
    },
  );
  const targetUrl = new URL(provider.authURL + encodeURIComponent(redirectUrl));
  if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
    error(502, {
      message: "ที่อยู่ระบบเข้าสู่ระบบ OIDC ไม่ถูกต้อง",
      code: "OIDC_INVALID_URL",
      requestId,
    });
  }
  redirect(303, targetUrl.toString(), { external: [targetUrl.origin] });
};
