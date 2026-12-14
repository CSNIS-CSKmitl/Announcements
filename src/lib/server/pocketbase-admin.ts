import PocketBase from "pocketbase";
import { env } from "$env/dynamic/private";
import type { RequestEvent } from "@sveltejs/kit";
import { resolveClientIp } from "./client-ip.mjs";
import { logError } from "$lib/server/error";

let admin: PocketBase | null = null;
let authenticatedAt = 0;
const AUTH_TTL_MS = 5 * 60 * 1000;

export function sourceIp(event: RequestEvent): string {
  let remoteAddress = "";
  try {
    remoteAddress = event.getClientAddress();
  } catch {
    /* unavailable in some adapters */
  }
  return resolveClientIp({
    headers: Object.fromEntries(event.request.headers.entries()),
    remoteAddress,
    trustProxy: env.TRUST_PROXY === "true",
  });
}

/** Records who approved (published) / archived an announcement in the central admin_actions collection. Never throws. */
export async function writeAdminAction(input: {
  actorId: string;
  action: "approve" | "archive" | "delete";
  targetId: string;
  targetLabel?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const pb = await getAdmin();
    if (!pb) return;
    await pb.collection("admin_actions").create({
      service: "ow2zg8jqdqai2t9", // Announcements relation in services
      action: input.action,
      actor: input.actorId,
      target_collection: "announcements",
      target_id: input.targetId,
      target_label: input.targetLabel?.slice(0, 256),
      metadata: input.metadata ?? {},
    });
  } catch (error) {
    logError("Unable to store admin action", {
      level: "warn",
      code: "ADMIN_ACTION_LOG_FAILED",
      cause: error,
    });
  }
}

export async function getAdmin(): Promise<PocketBase | null> {
  const url = env.POCKETBASE_URL || "http://192.168.15.14:8080";
  const email = env.PB_ADMIN_EMAIL || "log@cskmitl.com";
  const password = env.PB_ADMIN_PASSWORD || "log@cskmitl.com";
  if (!email || !password) return null;
  if (admin?.authStore.isValid && Date.now() - authenticatedAt < AUTH_TTL_MS)
    return admin;
  const client = new PocketBase(url);
  client.autoCancellation(false);
  try {
    try {
      await client.collection("_superusers").authWithPassword(email, password);
    } catch {
      await client.admins.authWithPassword(email, password);
    }
    admin = client;
    authenticatedAt = Date.now();
    return client;
  } catch (error) {
    logError("PocketBase admin auth failed", {
      level: "warn",
      code: "PB_ADMIN_AUTH_FAILED",
      cause: error,
    });
    admin = null;
    return null;
  }
}
