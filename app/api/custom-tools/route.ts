import {
  customToolsAccess,
  jsonError,
  parseToolFields,
  readScope,
  SUMMARY_FIELDS,
  toItem,
  toSummary,
} from "@/lib/custom-tools-server";
import { CUSTOM_TOOL_DEFAULT_COLOR, CUSTOM_TOOL_DEFAULT_ICON } from "@/lib/custom-tools";
import { CustomTool } from "@/models/CustomTool";

/**
 * GET /api/custom-tools
 *
 * The sidebar list for 老師自訂工具: a teacher's own tools, or the tools shared
 * with a pupil's classes (see readScope). The HTML is left out; the workspace
 * fetches it per tool from /api/custom-tools/[id].
 */
export async function GET() {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;

    const scope = await readScope(access.role, access.userId);
    const docs = await CustomTool.find(scope)
      .sort({ group: 1, title: 1 })
      .select(SUMMARY_FIELDS)
      .lean();

    return Response.json({ items: docs.map(toSummary) });
  } catch (error) {
    console.error("[custom-tools] GET error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}

/** POST /api/custom-tools: create a tool. Teachers only; starts unshared. */
export async function POST(req: Request) {
  try {
    const access = await customToolsAccess();
    if (!access.ok) return access.response;
    if (access.role !== "teacher") return jsonError("僅教師可建立工具", 403);

    const parsed = parseToolFields(await req.json().catch(() => null), false);
    if (!parsed.ok) return jsonError(parsed.error, 400);

    const doc = await CustomTool.create({
      icon: CUSTOM_TOOL_DEFAULT_ICON,
      iconBg: CUSTOM_TOOL_DEFAULT_COLOR,
      ...parsed.value,
      userId: access.userId,
      sharedWithStudents: false,
      sharedClassIds: [],
    });

    return Response.json({ item: toItem(doc.toObject()) }, { status: 201 });
  } catch (error) {
    console.error("[custom-tools] POST error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}
