import { fail, redirect, isRedirect } from "@sveltejs/kit";
import { resolveUser, persistSession } from "#lib/server/session";
import { sourceIp } from "#lib/server/pocketbase-admin";
import { logError } from "#lib/server/error";
import type { Actions, PageServerLoad } from "./$types";

const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_LOGIN_ATTEMPTS = 10;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.user?.isAdmin || locals.user?.hasInvalidRole) redirect(303, "/");
  let oidc = false;
  try {
    const methods = await locals.pb.collection("users").listAuthMethods();
    oidc = !!methods.oauth2?.providers.some(
      (provider) => provider.name === "oidc",
    );
  } catch (cause) {
    /* Password sign-in still available. */
    logError("Failed to list OAuth methods on login page", {
      level: "warn",
      code: "AUTH_METHODS_UNAVAILABLE",
      requestId: locals.requestId,
      cause,
    });
  }
  return { oidc };
};
export const actions: Actions = {
  default: async (event) => {
    const ip = sourceIp(event);
    const now = Date.now();
    const state = loginAttempts.get(ip);
    if (state && state.lockedUntil > now) {
      return fail(429, {
        error: "พยายามเข้าสู่ระบบผิดพลาดหลายครั้ง กรุณารอสักครู่แล้วลองใหม่",
        identity: "",
      });
    }

    const form = await event.request.formData();
    const identity = String(form.get("identity") || "").trim(),
      password = String(form.get("password") || "");
    if (!identity || !password)
      return fail(400, {
        error: "กรอกชื่อผู้ใช้หรืออีเมล และรหัสผ่าน",
        identity,
      });
    try {
      await event.locals.pb
        .collection("users")
        .authWithPassword(identity, password);
      const user = await resolveUser(event.locals.pb);
      if (user?.hasInvalidRole) {
        loginAttempts.delete(ip);
        persistSession(event);
        redirect(303, "/");
      }
      if (!user?.isAdmin) {
        event.locals.pb.authStore.clear();
        const nextCount = (state && state.lockedUntil <= now ? 0 : state?.count || 0) + 1;
        loginAttempts.set(ip, {
          count: nextCount,
          lockedUntil: nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCK_WINDOW_MS : 0,
        });
        // Uniform status & message to prevent password-verification oracle on non-admin accounts
        return fail(401, {
          error: "เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบบัญชีหรือสิทธิ์การใช้งาน",
          identity,
        });
      }
      loginAttempts.delete(ip);
      persistSession(event);
    } catch (cause) {
      if (isRedirect(cause)) throw cause;
      const nextCount = (state && state.lockedUntil <= now ? 0 : state?.count || 0) + 1;
      if (loginAttempts.size > 2000) {
        for (const [k, v] of loginAttempts) {
          if (v.lockedUntil <= now && v.count < MAX_LOGIN_ATTEMPTS) {
            loginAttempts.delete(k);
          }
        }
      }
      loginAttempts.set(ip, {
        count: nextCount,
        lockedUntil: nextCount >= MAX_LOGIN_ATTEMPTS ? now + LOCK_WINDOW_MS : 0,
      });
      logError("Password login failed", {
        level: "warn",
        code: "LOGIN_FAILED",
        status: 401,
        cause,
        event,
      });
      return fail(401, {
        error: "เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบบัญชีหรือสิทธิ์การใช้งาน",
        identity,
      });
    }
    redirect(303, "/");
  },
};
