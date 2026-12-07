import { pickShareableClassIds, shareableClasses } from "@/lib/diagram-sharing";
import { customToolsAccess, jsonError, parseToolId } from "@/lib/custom-tools-server";
import { CustomTool } from "@/models/CustomTool";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/custom-tools/[id]/share
 *
 * Feeds the 分享 dialog: the classes the teacher may pick (any active class at
 * their school this academic year, see lib/diagram-sharing.ts) and which are
 * ticked now. A tool that was never shared starts from the classes the teacher
 * teaches.
 */
export async function GET(_req: Request, { params }: Context) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;
    if (access.role !== "teacher") return jsonError("僅教師可分享工具", 403);

    const id = parseToolId((await params).id);
    if (!id) return jsonError("Not found", 404);

    const doc = await CustomTool.findOne({ _id: id, userId: access.userId })
      .select({ sharedWithStudents: 1, sharedClassIds: 1 })
      .lean();
    if (!doc) return jsonError("Not found", 404);

    const { classes, teacherClassIds } = await shareableClasses(access.userId);
    const listed = new Set(classes.map((c) => c.id));
    const source = doc.sharedClassIds?.length ? doc.sharedClassIds : teacherClassIds;

    return Response.json({
      classes,
      selectedClassIds: source.map(String).filter((cid) => listed.has(cid)),
      sharedWithStudents: !!doc.sharedWithStudents,
    });
  } catch (error) {
    console.error("[custom-tools/share] GET error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}

/**
 * PATCH /api/custom-tools/[id]/share  { sharedWithStudents, classIds? }
 *
 * Turning sharing on needs at least one class from the teacher's school; ids
 * outside that list are dropped rather than trusted. Turning it off keeps the
 * saved classes, so sharing again starts from the last choice.
 */
export async function PATCH(req: Request, { params }: Context) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;
    if (access.role !== "teacher") return jsonError("僅教師可分享工具", 403);

    const id = parseToolId((await params).id);
    if (!id) return jsonError("Not found", 404);

    const body = (await req.json().catch(() => null)) as {
      sharedWithStudents?: unknown;
      classIds?: unknown;
    } | null;
    if (typeof body?.sharedWithStudents !== "boolean") {
      return jsonError("sharedWithStudents is required", 400);
    }

    const update: Record<string, unknown> = { sharedWithStudents: body.sharedWithStudents };
    if (body.sharedWithStudents) {
      if (!Array.isArray(body.classIds)) return jsonError("請選擇要分享的班別", 400);
      const { classes } = await shareableClasses(access.userId);
      const chosen = pickShareableClassIds(body.classIds, classes);
      if (chosen.length === 0) return jsonError("請選擇最少一個本校班別", 400);
      update.sharedClassIds = chosen;
    }

    const doc = await CustomTool.findOneAndUpdate(
      { _id: id, userId: access.userId },
      { $set: update },
      { returnDocument: "after" },
    ).lean();
    if (!doc) return jsonError("Not found", 404);

    return Response.json({
      id: String(doc._id),
      sharedWithStudents: !!doc.sharedWithStudents,
      sharedClassIds: (doc.sharedClassIds ?? []).map(String),
    });
  } catch (error) {
    console.error("[custom-tools/share] PATCH error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}
