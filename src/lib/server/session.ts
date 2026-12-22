import PocketBase from "pocketbase";
import { env } from "node:process";
import type { RequestEvent } from "@sveltejs/kit";
import {
  getUserRoles,
  hasInvalidRoleConfiguration,
  isAnnouncementsAdmin,
} from "#lib/roles";
import { logError } from "#lib/server/error";

export const AUTH_COOKIE = "announcements_auth";

export function createPb(event: RequestEvent) {
  const pb = new PocketBase(env.POCKETBASE_URL || "http://127.0.0.1:8090");
  pb.autoCancellation(false);
  try {
    pb.authStore.loadFromCookie(
      event.request.headers.get("cookie") || "",
      AUTH_COOKIE,
    );
  } catch (cause) {
    logError("Failed to parse auth cookie; clearing auth store", {
      level: "warn",
      code: "AUTH_COOKIE_INVALID",
      cause,
      event,
    });
    pb.authStore.clear();
  }
  return pb;
}

export function persistSession(event: RequestEvent) {
  event.cookies.set(
    AUTH_COOKIE,
    JSON.stringify({
      token: event.locals.pb.authStore.token,
      record: event.locals.pb.authStore.record,
    }),
    {
      path: "/",
      httpOnly: true,
      secure: event.url.protocol === "https:",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    },
  );
}

export async function resolveUser(pb: PocketBase) {
  if (!pb.authStore.isValid) return null;
  await pb.collection("users").authRefresh();
  const id = pb.authStore.record?.id;
  if (!id) return null;
  const user = await pb.collection("users").getOne(id, { expand: "user_type" });
  const userRoles = getUserRoles(user);
  const hasInvalidRole = hasInvalidRoleConfiguration(user);
  const isAdmin = !hasInvalidRole && isAnnouncementsAdmin(user);

  return {
    id,
    email: String(user.email || user.username || ""),
    name: String(user.name || user.username || user.email || "ผู้ดูแล"),
    username: user.username,
    role: isAdmin ? ("admin" as const) : ("user" as const),
    roles: userRoles,
    isAdmin,
    hasInvalidRole,
  };
}
