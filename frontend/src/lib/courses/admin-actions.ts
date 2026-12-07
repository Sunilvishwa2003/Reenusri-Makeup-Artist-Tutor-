"use server";

import { redirect } from "next/navigation";
import { requireCmsAdmin } from "@/lib/cms/admin";
import type { CmsFormResult } from "@/lib/cms/actions";
import { revalidateCms } from "@/lib/cms/revalidate";
import { uuid } from "@reenusri/shared/lib/validation/cms";
import { syllabusSchema } from "@reenusri/shared/lib/validation/course";

export async function saveCourseSyllabus(course: string, revision: string, _previous: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const payload = form.get("syllabus");
  if (!uuid.safeParse(course).success || !uuid.safeParse(revision).success || typeof payload !== "string" || payload.length > 2_500_000) {
    return { error: "The syllabus could not be checked." };
  }
  let parsed: unknown;
  try { parsed = JSON.parse(payload); } catch { return { error: "The syllabus could not be read." }; }
  const result = syllabusSchema.safeParse(parsed);
  if (!result.success) return { error: "Every module and topic requires a title. Review the text and size limits." };

  const { data, error } = await db.rpc("cms_save_course_syllabus", { p_course: course, p_expected: revision, p_modules: result.data });
  if (error || !data) {
    return { error: error?.code === "40001" ? "The syllabus changed in another session. Reload it before saving."
      : "The syllabus could not be saved. Your changes are still in the editor." };
  }

  revalidateCms();
  redirect(`/admin/courses/${course}/syllabus?saved=1`);
}
