import { Schema, type Document, type Types } from "mongoose";
import { defineModel } from "@/lib/mongoose-model";

/**
 * An HTML tool a teacher uploaded or wrote for 數學科「老師自訂工具」.
 *
 * Kept apart from HtmlContent (AI 生成圖解) on purpose: that model belongs to a
 * different topic gate, carries an AI chat transcript, and is keyed by
 * `{ userId, toolKey }`. Sharing these tools with it would also have them show
 * up in 圖解生成記錄.
 *
 * Only the author ever reads or edits a tool as a teacher. Pupils reach it
 * through `sharedClassIds` (see studentToolScope in lib/custom-tools-server.ts).
 */
export interface ICustomTool extends Document {
  userId: string;
  title: string;
  sub: string;
  /** Teacher-defined group shown in the sidebar; empty means 未分類. */
  group: string;
  icon: string;
  iconBg: string;
  html: string;
  sharedWithStudents: boolean;
  /**
   * Classes the tool is shown to, chosen from the author's school. Kept when
   * sharing is turned off, so sharing again starts from the last choice.
   */
  sharedClassIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const CustomToolSchema = new Schema<ICustomTool>(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    sub: { type: String, default: "" },
    group: { type: String, default: "" },
    icon: { type: String, required: true },
    iconBg: { type: String, required: true },
    html: { type: String, required: true },
    sharedWithStudents: { type: Boolean, default: false },
    sharedClassIds: { type: [Schema.Types.ObjectId], ref: "Class", default: [] },
  },
  { timestamps: true }
);

// The pupil query filters on both of these.
CustomToolSchema.index({ sharedWithStudents: 1, sharedClassIds: 1 });

export const CustomTool = defineModel<ICustomTool>("CustomTool", CustomToolSchema);
