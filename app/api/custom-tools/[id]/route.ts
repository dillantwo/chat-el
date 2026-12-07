import {
  customToolsAccess,
  jsonError,
  parseToolFields,
  parseToolId,
  readScope,
  toItem,
} from "@/lib/custom-tools-server";
import { CustomTool } from "@/models/CustomTool";

type Context = { params: Promise<{ id: string }> };

/** GET /api/custom-tools/[id]: one tool with its HTML, within the caller's scope. */
export async function GET(_req: Request, { params }: Context) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;

    const id = parseToolId((await params).id);
    if (!id) return jsonError("Not found", 404);

    const scope = await readScope(access.role, access.userId);
    const doc = await CustomTool.findOne({ ...scope, _id: id }).lean();
    if (!doc) return jsonError("Not found", 404);

    return Response.json({ item: toItem(doc) });
  } catch (error) {
    console.error("[custom-tools/id] GET error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}

/**
 * PATCH /api/custom-tools/[id]: edit name, 簡介, group, icon, colour or HTML.
 * Scoped to the author, so a teacher can only change their own tools. Sharing
 * has its own endpoint (./share) because it needs the class list.
 */
export async function PATCH(req: Request, { params }: Context) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;
    if (access.role !== "teacher") return jsonError("僅教師可修改工具", 403);

    const id = parseToolId((await params).id);
    if (!id) return jsonError("Not found", 404);

    const parsed = parseToolFields(await req.json().catch(() => null), true);
    if (!parsed.ok) return jsonError(parsed.error, 400);

    const doc = await CustomTool.findOneAndUpdate(
      { _id: id, userId: access.userId },
      { $set: parsed.value },
      { returnDocument: "after" },
    ).lean();
    if (!doc) return jsonError("Not found", 404);

    return Response.json({ item: toItem(doc) });
  } catch (error) {
    console.error("[custom-tools/id] PATCH error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}

/**
 * DELETE /api/custom-tools/[id]. Author only. Deleting a shared tool also
 * withdraws it from pupils: their next load returns 404.
 */
export async function DELETE(_req: Request, { params }: Context) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;
    if (access.role !== "teacher") return jsonError("僅教師可刪除工具", 403);

    const id = parseToolId((await params).id);
    if (!id) return jsonError("Not found", 404);

    const doc = await CustomTool.findOneAndDelete({ _id: id, userId: access.userId });
    if (!doc) return jsonError("Not found", 404);

    return Response.json({ id: String(doc._id), deleted: true });
  } catch (error) {
    console.error("[custom-tools/id] DELETE error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}
