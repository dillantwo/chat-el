import "server-only";
import mongoose from "mongoose";
import { currentAcademicYear } from "@/lib/academic-year";
import { Class } from "@/models/Class";
import { User } from "@/models/User";

/**
 * Which classes a teacher may share an AI 生成圖解 with: every active class at
 * the teacher's school in the current academic year, taught or not.
 *
 * Past years are left out because classes are re-formed every September, so a
 * list spanning years would offer two different "6A" cohorts side by side.
 */

export interface ShareableClass {
  id: string;
  name: string;
  academicYear: string;
}

export interface ShareableClasses {
  /** Null for a teacher with no school, who can share with nobody. */
  schoolId: mongoose.Types.ObjectId | null;
  /** The classes the teacher teaches, used to preselect a legacy record. */
  teacherClassIds: mongoose.Types.ObjectId[];
  classes: ShareableClass[];
}

export async function shareableClasses(teacherId: string): Promise<ShareableClasses> {
  const teacher = await User.findOne({ _id: teacherId, role: "teacher" })
    .select({ school: 1, classes: 1 })
    .lean<{ school: mongoose.Types.ObjectId | null; classes?: mongoose.Types.ObjectId[] } | null>();

  if (!teacher?.school) return { schoolId: null, teacherClassIds: [], classes: [] };

  const classes = await Class.find({
    school: teacher.school,
    academicYear: currentAcademicYear(),
    active: true,
  })
    .select({ name: 1, academicYear: 1 })
    .lean<{ _id: mongoose.Types.ObjectId; name: string; academicYear: string }[]>();

  // "1A" … "6D" read naturally only with numeric-aware ordering.
  classes.sort((a, b) => a.name.localeCompare(b.name, "zh-Hant", { numeric: true }));

  return {
    schoolId: teacher.school,
    teacherClassIds: teacher.classes ?? [],
    classes: classes.map((c) => ({
      id: String(c._id),
      name: c.name,
      academicYear: c.academicYear,
    })),
  };
}

/**
 * Keep only the requested ids that are in the shareable list. Anything else,
 * including a class at another school or a malformed id, is dropped rather
 * than trusted.
 */
export function pickShareableClassIds(
  requested: unknown[],
  shareable: ShareableClass[],
): mongoose.Types.ObjectId[] {
  const allowed = new Set(shareable.map((c) => c.id));
  const picked = new Set<string>();
  for (const id of requested) {
    if (typeof id === "string" && allowed.has(id)) picked.add(id);
  }
  return [...picked].map((id) => new mongoose.Types.ObjectId(id));
}
