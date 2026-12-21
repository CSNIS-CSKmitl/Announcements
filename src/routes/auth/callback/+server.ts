import { error, redirect } from "@sveltejs/kit";
import {
  isAdminOrSuperadmin,
  syncMissingStaffNames,
} from "#lib/server/iam-staff-sync";
import { env } from "node:process";
import { getAdmin } from "#lib/server/pocketbase-admin";
import { resolveUser, persistSession } from "#lib/server/session";
import { logError } from "#lib/server/error";
import type { RequestHandler } from "./$types";

const DEFAULT_USER_TYPE_ID = "000000000000001";
const DEFAULT_OIDC_USERINFO_URL =
  "https://api.science.kmitl.ac.th/iam/oidc2/userinfo";
const ROLE_MAP: Record<string, string> = {
  admin: "000000000000000",
  student: "000000000000001",
  students: "000000000000001",
  teacher: "000000000000002",
  teachers: "000000000000002",
  guest: "000000000000003",
  guests: "000000000000003",
  staff: "000000000000004",
  head: "000000000000005",
  super_admin: "000000000000009",
  superadmin: "000000000000009",
  reporter: "000000000000010",
  csnis_member: "000000000000011",
  head_csnis: "000000000000012",
};

async function ensureOidcRole(record: any, meta?: Record<string, any>) {
  if (!record?.id) return;
  try {
    const admin = await getAdmin();
    if (!admin) return;
    const current = await admin
      .collection("users")
      .getOne(record.id)
      .catch(() => record);
    const hasNoRole =
      !current?.user_type ||
      (Array.isArray(current.user_type) && current.user_type.length === 0);
    if (!hasNoRole) return;

    let identity: Record<string, any> | null =
      meta?.rawUser && typeof meta.rawUser === "object" ? meta.rawUser : null;
    if (meta?.accessToken) {
      const res = await fetch(
        env.OIDC_USERINFO_URL || DEFAULT_OIDC_USERINFO_URL,
        { headers: { Authorization: `Bearer ${meta.accessToken}` } },
      ).catch(() => null);
      if (res?.ok) {
        identity = (await res.json().catch(() => identity)) as Record<string, any>;
      }
    }
    if (identity && identity.email_verified === false) return;
    const claimed = String(
      identity?.profile?.role ?? identity?.role ?? current?.iam_role ?? "",
    )
      .trim()
      .toLowerCase();
    const userTypeId = ROLE_MAP[claimed] || DEFAULT_USER_TYPE_ID;
    const patch: Record<string, any> = { user_type: [userTypeId] };
    if (!current?.name && identity?.name) patch.name = String(identity.name);
    if (current?.verified === false) patch.verified = true;
    await admin.collection("users").update(record.id, patch);
  } catch (err) {
    logError("Failed to assign OIDC role", {
      level: "warn",
      code: "OIDC_ROLE_SYNC_FAILED",
      cause: err,
    });
  }
}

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
  let authData: any = null;
  try {
    authData = await event.locals.pb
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
  await ensureOidcRole(authData?.record, authData?.meta);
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
  if (isAdminOrSuperadmin(authData.record as Record<string, any>)) {
    void syncMissingStaffNames(getAdmin);
  }
  persistSession(event);
  redirect(303, "/");
};
