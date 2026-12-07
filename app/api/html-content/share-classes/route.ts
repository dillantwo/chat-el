import { connectDB } from "@/lib/mongodb";
import { getSession } from "@/lib/session";
import { requireTopicApi } from "@/lib/subject-access";
import { shareableClasses } from "@/lib/diagram-sharing";
import { HtmlContent } from "@/models/HtmlContent";

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * GET /api/html-content/share-classes?toolKey=...
 *
 * Feeds the 分享 dialog of an AI 生成圖解: the classes the teacher may pick
 * (lib/diagram-sharing.ts) and which of them are ticked now.
 *
 * Ticked now is the saved choice when there is one. A record without a choice
 * (never shared, or shared before classes could be chosen) starts from the
 * classes the teacher teaches, which is who a legacy share already reaches.
 */
export async function GET(req: Request) {
  try {
    const denied = await requireTopicApi("math", "ai-diagram");
    if (denied) return denied;

    const session = await getSession();
    if (!session) return jsonError("未登錄", 401);
    if (session.role !== "teacher") return jsonError("僅教師可分享工具", 403);

    const toolKey = new URL(req.url).searchParams.get("toolKey")?.trim();
    if (!toolKey) return jsonError("toolKey is required", 400);

    await connectDB();

    const doc = await HtmlContent.findOne({ userId: session.userId, toolKey })
      .select({ sharedWithStudents: 1, sharedClassIds: 1 })
      .lean();
    if (!doc) return jsonError("Not found", 404);

    const { classes, teacherClassIds } = await shareableClasses(session.userId);
    const listed = new Set(classes.map((c) => c.id));
    const source = doc.sharedClassIds ?? teacherClassIds;
    const selectedClassIds = source.map(String).filter((id) => listed.has(id));

    return Response.json({
      classes,
      selectedClassIds,
      sharedWithStudents: !!doc.sharedWithStudents,
    });
  } catch (error) {
    console.error("[html-content/share-classes] Error:", error);
    return jsonError(error instanceof Error ? error.message : "Unknown error", 500);
  }
}
