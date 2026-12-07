// Shared rules for 數學科「老師自訂工具」(math topic `custom-tools`).
//
// Client-safe: the editor uses these to build its pickers and to check sizes
// before uploading, and the API uses the same values to validate what it is
// sent. Do NOT import mongoose or anything server-only here.

/** Icons a teacher can pick, by key into `toolIconMap` (contexts/ToolboxContext). */
export const CUSTOM_TOOL_ICONS = [
  "Variable",
  "Plus",
  "Minus",
  "X",
  "Divide",
  "Layers",
  "Grid3x3",
  "Box",
  "Clock",
  "Timer",
  "ArrowLeftRight",
  "ArrowUpDown",
  "Repeat",
] as const;

/**
 * Icon colours, as the Tailwind class the sidebar puts on the icon chip. They
 * are spelt out in full so Tailwind's source scan generates every one.
 */
export const CUSTOM_TOOL_COLORS = [
  "bg-blue-500",
  "bg-sky-500",
  "bg-teal-500",
  "bg-green-500",
  "bg-amber-500",
  "bg-orange-500",
  "bg-red-500",
  "bg-pink-500",
  "bg-purple-500",
  "bg-slate-500",
] as const;

export const CUSTOM_TOOL_DEFAULT_ICON = CUSTOM_TOOL_ICONS[0];
export const CUSTOM_TOOL_DEFAULT_COLOR = CUSTOM_TOOL_COLORS[0];

export const CUSTOM_TOOL_TITLE_MAX = 80;
export const CUSTOM_TOOL_SUB_MAX = 120;
export const CUSTOM_TOOL_GROUP_MAX = 40;

/**
 * Largest HTML document a tool may hold, in UTF-8 bytes. Well under MongoDB's
 * 16MB document limit and nginx's 32M body limit, while leaving room for a tool
 * that embeds a few pictures as data URLs.
 */
export const CUSTOM_TOOL_HTML_MAX_BYTES = 5 * 1024 * 1024;
export const CUSTOM_TOOL_HTML_MAX_LABEL = "5MB";

/** What the list endpoint returns per tool: everything except the HTML. */
export interface CustomToolSummary {
  id: string;
  title: string;
  sub: string;
  /** Teacher-defined group name; empty means 未分類. */
  group: string;
  icon: string;
  iconBg: string;
  sharedWithStudents: boolean;
  updatedAt: string;
}

/** One tool with its HTML, from GET /api/custom-tools/[id]. */
export interface CustomToolItem extends CustomToolSummary {
  html: string;
}

/** Size of a string once encoded as UTF-8, which is what is stored and sent. */
export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
