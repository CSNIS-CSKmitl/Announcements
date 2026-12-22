import { error, fail, redirect } from "@sveltejs/kit";
import { randomUUID } from "node:crypto";
import { validateAnnouncement } from "#lib/validation.mjs";
import { getAdmin, writeAdminAction } from "#lib/server/pocketbase-admin";
import { logError } from "#lib/server/error";
import type { Announcement, AnnouncementRead } from "#lib/types";
import type { Actions, PageServerLoad } from "./$types";

function requireAdmin(user: App.Locals["user"], requestId?: string) {
  if (!user) redirect(303, "/login");
  if (user.hasInvalidRole) {
    error(403, {
      message:
        "Role ของบัญชีไม่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบเพื่อเพิ่มบทบาทหลักให้บัญชี",
      code: "INVALID_ROLE_CONFIGURATION",
      requestId,
    });
  }
  if (!user.isAdmin) {
    error(403, {
      message: "บัญชีนี้ไม่มีสิทธิ์จัดการประกาศ",
      code: "FORBIDDEN",
      requestId,
    });
  }
}

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.user?.hasInvalidRole) {
    return {
      items: [] as Announcement[],
      reads: [] as AnnouncementRead[],
      readsConfigured: false,
      loadedAt: new Date().toISOString(),
      setupRequired: false,
      loadError: "",
      services: [] as { id: string; name: string }[],
    };
  }
  requireAdmin(locals.user, locals.requestId);
  const loadedAt = new Date().toISOString();
  let items: Announcement[] = [];
  try {
    items = await locals.pb
      .collection("announcements")
      .getFullList<Announcement>({
        sort: "-updated",
        expand: "created_by,updated_by,approved_by",
      });
  } catch (cause) {
    const status = (cause as { status?: number }).status;
    logError("Failed to load announcements", {
      level: status === 404 ? "warn" : "error",
      code:
        status === 404
          ? "ANNOUNCEMENTS_COLLECTION_MISSING"
          : "ANNOUNCEMENTS_LOAD_FAILED",
      status,
      requestId: locals.requestId,
      cause,
    });
    return {
      items: [] as Announcement[],
      reads: [] as AnnouncementRead[],
      readsConfigured: false,
      loadedAt,
      setupRequired: status === 404,
      loadError:
        status === 404
          ? ""
          : "โหลดประกาศไม่ได้ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์ของ collection announcements",
    };
  }

  let reads: AnnouncementRead[] = [];
  let readsConfigured = false;
  try {
    const readClient = (await getAdmin()) ?? locals.pb;
    reads = await readClient
      .collection("announcement_reads")
      .getFullList<AnnouncementRead>({
        sort: "-created",
        fields: "id,announcement,revision,site,user,viewer_hash,created",
      });
    readsConfigured = true;
  } catch (cause) {
    // Gracefully handle missing announcement_reads collection or restricted access
    logError("Unable to load announcement_reads statistics", {
      level: "warn",
      code: "READS_LOAD_FAILED",
      requestId: locals.requestId,
      cause,
    });
    reads = [];
    readsConfigured = false;
  }

  let services: { id: string; name: string }[] = [];
  try {
    services = await locals.pb
      .collection("services")
      .getFullList<{ id: string; name: string }>({
        sort: "name",
        fields: "id,name",
      });
  } catch (cause) {
    logError("Failed to load services list", {
      level: "warn",
      code: "SERVICES_LOAD_FAILED",
      requestId: locals.requestId,
      cause,
    });
  }

  return {
    items,
    reads,
    readsConfigured,
    loadedAt,
    setupRequired: false,
    loadError: "",
    services,
  };
};
export const actions: Actions = {
  save: async ({ request, locals }) => {
    requireAdmin(locals.user, locals.requestId);
    const form = await request.formData();
    const id = String(form.get("id") || ""),
      revision = String(form.get("revision") || "");
    const values = Object.fromEntries(
      [
        "title",
        "body",
        "priority",
        "start_at",
        "end_at",
        "link_label",
        "link_url",
        "source_url",
      ].map((key) => [key, String(form.get(key) || "")]),
    );
    const intent = String(form.get("intent") || "draft");
    const raw = {
      ...values,
      status: intent,
      targets: form.getAll("targets").map(String),
    };
    const result = validateAnnouncement(raw);
    if (Object.keys(result.errors).length)
      return fail(400, {
        ok: false,
        id,
        values: raw,
        errors: result.errors,
        message: "กรุณาตรวจสอบข้อมูลประกาศ",
      });
    if (id && !/^[a-z0-9]{15}$/.test(id))
      return fail(400, {
        ok: false,
        id,
        values: raw,
        errors: {},
        message: "รหัสประกาศไม่ถูกต้อง",
      });
    try {
      let targetServices: string[] = [];
      try {
        const allServices = await locals.pb
          .collection("services")
          .getFullList<{ id: string; name: string }>({ fields: "id,name" });
        if (result.data.targets.includes("all")) {
          targetServices = allServices.map((s) => s.id);
        } else {
          const slugMap: Record<string, string> = {
            booking: "Booking",
            borrowly: "Borrow Item",
            initd: "init.d",
            printer: "Printer Server",
            csnis: "CSNIS",
            android: "Android App",
            aipass: "AI-Passport",
            jupyter: "JupyterHub",
          };
          for (const t of result.data.targets) {
            const match = allServices.find(
              (s) =>
                s.id === t ||
                s.name === slugMap[t] ||
                s.name.toLowerCase().includes(t),
            );
            if (match && !targetServices.includes(match.id)) {
              targetServices.push(match.id);
            }
          }
        }
      } catch (cause) {
        logError("Failed to resolve target_services relation", {
          level: "warn",
          code: "TARGET_SERVICES_RESOLVE_FAILED",
          requestId: locals.requestId,
          cause,
        });
      }

      if (id) {
        const current = await locals.pb
          .collection("announcements")
          .getOne<Announcement>(id);
        if (!revision || current.revision !== revision)
          return fail(409, {
            ok: false,
            id,
            values: raw,
            errors: {},
            message: "ประกาศนี้ถูกแก้ไขแล้ว กรุณาปิดหน้าต่างและเปิดแก้ไขใหม่",
          });
        const wasPublished = current.status === "published";
        const isPublished = result.data.status === "published";
        const next = {
          ...result.data,
          target_services: targetServices,
          revision: randomUUID(),
          updated_by: locals.user!.id,
          ...(isPublished && !wasPublished
            ? {
                approved_by: locals.user!.id,
                approved_at: new Date().toISOString(),
              }
            : {}),
        };
        await locals.pb.collection("announcements").update(id, next);
        if (isPublished && !wasPublished)
          await writeAdminAction({
            actorId: locals.user!.id,
            action: "approve",
            targetId: id,
            targetLabel: result.data.title,
          });
      } else {
        const created = await locals.pb
          .collection("announcements")
          .create<Announcement>({
            ...result.data,
            target_services: targetServices,
            revision: randomUUID(),
            created_by: locals.user!.id,
            updated_by: locals.user!.id,
            ...(result.data.status === "published"
              ? {
                  approved_by: locals.user!.id,
                  approved_at: new Date().toISOString(),
                }
              : {}),
          });
        if (result.data.status === "published")
          await writeAdminAction({
            actorId: locals.user!.id,
            action: "approve",
            targetId: created.id,
            targetLabel: result.data.title,
          });
      }
    } catch (cause) {
      logError("Failed to save announcement", {
        code: "ANNOUNCEMENT_SAVE_FAILED",
        requestId: locals.requestId,
        cause,
      });
      return fail(502, {
        ok: false,
        id,
        values: raw,
        errors: {},
        message: "บันทึกประกาศไม่ได้ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์",
      });
    }
    return {
      ok: true,
      message:
        intent === "published"
          ? "เผยแพร่ประกาศแล้ว เว็บปลายทางจะตรวจพบในการโหลดหน้าหรือรอบตรวจถัดไป"
          : "บันทึกประกาศแล้ว",
    };
  },
  archive: async ({ request, locals }) => {
    requireAdmin(locals.user, locals.requestId);
    const form = await request.formData();
    const id = String(form.get("id") || ""),
      revision = String(form.get("revision") || "");
    if (!/^[a-z0-9]{15}$/.test(id))
      return fail(400, { ok: false, message: "รหัสประกาศไม่ถูกต้อง" });
    try {
      const item = await locals.pb
        .collection("announcements")
        .getOne<Announcement>(id);
      if (!revision || item.revision !== revision)
        return fail(409, {
          ok: false,
          message: "ประกาศถูกแก้ไขแล้ว กรุณาโหลดหน้าใหม่",
        });
      const next = {
        status: "archived",
        revision: randomUUID(),
        updated_by: locals.user!.id,
      };
      await locals.pb.collection("announcements").update(id, next);
      await writeAdminAction({
        actorId: locals.user!.id,
        action: "archive",
        targetId: id,
        targetLabel: item.title,
      });
    } catch (cause) {
      logError("Failed to archive announcement", {
        code: "ANNOUNCEMENT_ARCHIVE_FAILED",
        requestId: locals.requestId,
        cause,
      });
      return fail(502, {
        ok: false,
        message: "ปิดประกาศไม่ได้ กรุณาลองอีกครั้ง",
      });
    }
    return {
      ok: true,
      message: "ปิดประกาศแล้ว เว็บปลายทางจะหยุดแสดงในรอบตรวจถัดไป",
    };
  },
};
