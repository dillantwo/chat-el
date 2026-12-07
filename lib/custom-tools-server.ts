import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getSubjectAccess, requireTopicApi } from "@/lib/subject-access";
import {
  CUSTOM_TOOL_COLORS,
  CUSTOM_TOOL_GROUP_MAX,
  CUSTOM_TOOL_HTML_MAX_BYTES,
  CUSTOM_TOOL_HTML_MAX_LABEL,
  CUSTOM_TOOL_ICONS,
  CUSTOM_TOOL_SUB_MAX,
  CUSTOM_TOOL_TITLE_MAX,
  utf8ByteLength,
  type CustomToolItem,
  type CustomToolSummary,
} from "@/lib/custom-tools";
import type { ICustomTool } from "@/models/CustomTool";
import { User } from "@/models/User";
import type { UserRole } from "@/models/User";

export const CUSTOM_TOOLS_TOPIC = "custom-tools";

export function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * The topic gate plus the caller's identity, for every /api/custom-tools
 * handler. Role and id come from getSubjectAccess, which reads the database, so
 * a role change in 用戶管理 applies at once instead of when the cookie expires.
 */
export async function customToolsAccess(): Promise<
  { ok: true; userId: string; role: UserRole } | { ok: false; response: Response }
> {
  const denied = await requireTopicApi("math", CUSTOM_TOOLS_TOPIC);
  if (denied) return { ok: false, response: denied };
  const access = await getSubjectAccess();
  if (!access.ok) return { ok: false, response: jsonError(access.message, access.status) };
  await connectDB();
  return { ok: true, userId: access.userId, role: access.role };
}

/**
 * What a pupil may open: a shared tool aimed at one of their classes, written
 * by a teacher who is at the pupil's school *now*. The school check stops a
 * teacher who moved school from keeping an audience at the old one; the chosen
 * classes were checked against the author's school when the tool was shared.
 *
 * `$in: []` matches nothing, which is the safe answer for a pupil with no
 * school or no class.
 */
async function studentToolScope(studentId: string): Promise<Record<string, unknown>> {
  const nothing = { sharedWithStudents: true, userId: { $in: [] } };
  const student = await User.findById(studentId)
    .select({ school: 1, classes: 1 })
    .lean<{ school: mongoose.Types.ObjectId | null; classes?: mongoose.Types.ObjectId[] } | null>();
  const classIds = student?.classes ?? [];
  if (!student?.school || classIds.length === 0) return nothing;

  const teachers = await User.find({ role: "teacher", school: student.school })
    .select({ _id: 1 })
    .lean<{ _id: mongoose.Types.ObjectId }[]>();

  return {
    sharedWithStudents: true,
    sharedClassIds: { $in: classIds },
    userId: { $in: teachers.map((t) => String(t._id)) },
  };
}

/**
 * Which tools the caller may read:
 *  - teacher → only their own (other teachers at the school never see them)
 *  - student → see studentToolScope()
 *  - admin   → every shared one; admins hold no class, so the pupil rule would
 *              show them nothing
 */
export async function readScope(role: UserRole, userId: string): Promise<Record<string, unknown>> {
  if (role === "teacher") return { userId };
  if (role === "admin") return { sharedWithStudents: true };
  return studentToolScope(userId);
}

export function parseToolId(id: string): mongoose.Types.ObjectId | null {
  return mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : null;
}

type LeanTool = Pick<
  ICustomTool,
  "title" | "sub" | "group" | "icon" | "iconBg" | "sharedWithStudents" | "updatedAt"
> & { _id: mongoose.Types.ObjectId; html?: string };

export function toSummary(doc: LeanTool): CustomToolSummary {
  return {
    id: String(doc._id),
    title: doc.title,
    sub: doc.sub ?? "",
    group: doc.group ?? "",
    icon: doc.icon,
    iconBg: doc.iconBg,
    sharedWithStudents: !!doc.sharedWithStudents,
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

export function toItem(doc: LeanTool): CustomToolItem {
  return { ...toSummary(doc), html: doc.html ?? "" };
}

export const SUMMARY_FIELDS = {
  title: 1,
  sub: 1,
  group: 1,
  icon: 1,
  iconBg: 1,
  sharedWithStudents: 1,
  updatedAt: 1,
} as const;

export interface ToolFields {
  title: string;
  sub: string;
  group: string;
  icon: string;
  iconBg: string;
  html: string;
}

/**
 * Validate the editable fields of a tool. With `partial`, absent fields are
 * left out of the result (for PATCH); otherwise title and html are required.
 * Icon and colour must come from the fixed lists, because both end up in the
 * sidebar's markup.
 */
export function parseToolFields(
  body: unknown,
  partial: boolean,
): { ok: true; value: Partial<ToolFields> } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "請求格式錯誤" };
  const input = body as Record<string, unknown>;
  const value: Partial<ToolFields> = {};

  const text = (key: keyof ToolFields, max: number, required: boolean): string | null => {
    const raw = input[key];
    if (raw === undefined) {
      if (required && !partial) return "missing";
      return null;
    }
    if (typeof raw !== "string") return "invalid";
    const trimmed = raw.trim();
    if (required && !trimmed) return "missing";
    if (trimmed.length > max) return "tooLong";
    value[key] = trimmed;
    return null;
  };

  const titleError = text("title", CUSTOM_TOOL_TITLE_MAX, true);
  if (titleError === "missing" || titleError === "invalid") return { ok: false, error: "請輸入工具名稱" };
  if (titleError === "tooLong") return { ok: false, error: `工具名稱最多 ${CUSTOM_TOOL_TITLE_MAX} 字` };
  if (text("sub", CUSTOM_TOOL_SUB_MAX, false)) {
    return { ok: false, error: `簡介最多 ${CUSTOM_TOOL_SUB_MAX} 字` };
  }
  if (text("group", CUSTOM_TOOL_GROUP_MAX, false)) {
    return { ok: false, error: `分組名稱最多 ${CUSTOM_TOOL_GROUP_MAX} 字` };
  }

  if (input.icon !== undefined) {
    if (typeof input.icon !== "string" || !(CUSTOM_TOOL_ICONS as readonly string[]).includes(input.icon)) {
      return { ok: false, error: "圖示無效" };
    }
    value.icon = input.icon;
  }
  if (input.iconBg !== undefined) {
    if (typeof input.iconBg !== "string" || !(CUSTOM_TOOL_COLORS as readonly string[]).includes(input.iconBg)) {
      return { ok: false, error: "顏色無效" };
    }
    value.iconBg = input.iconBg;
  }

  if (input.html !== undefined || !partial) {
    // The HTML is stored exactly as the teacher wrote it, so it is not trimmed.
    if (typeof input.html !== "string" || !input.html.trim()) {
      return { ok: false, error: "請上傳或輸入工具的 HTML" };
    }
    if (utf8ByteLength(input.html) > CUSTOM_TOOL_HTML_MAX_BYTES) {
      return { ok: false, error: `HTML 不可大於 ${CUSTOM_TOOL_HTML_MAX_LABEL}` };
    }
    value.html = input.html;
  }

  return { ok: true, value };
}
