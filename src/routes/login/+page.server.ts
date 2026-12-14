import { fail, redirect } from "@sveltejs/kit";
import { resolveUser, persistSession } from "$lib/server/session";
import { logError } from "$lib/server/error";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.user?.isAdmin) redirect(303, "/");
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
      if (!user?.isAdmin) {
        event.locals.pb.authStore.clear();
        return fail(403, {
          error: "บัญชีนี้ไม่มีสิทธิ์จัดการประกาศ",
          identity,
        });
      }
      persistSession(event);
    } catch (cause) {
      logError("Password login failed", {
        level: "warn",
        code: "LOGIN_FAILED",
        status: 401,
        cause,
        event,
      });
      return fail(401, {
        error: "เข้าสู่ระบบไม่สำเร็จ กรุณาตรวจสอบบัญชีและการเชื่อมต่อ",
        identity,
      });
    }
    redirect(303, "/");
  },
};
