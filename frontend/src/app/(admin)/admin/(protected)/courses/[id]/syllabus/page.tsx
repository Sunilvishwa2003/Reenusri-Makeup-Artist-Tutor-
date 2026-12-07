import { notFound } from "next/navigation";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { CourseSyllabusEditor } from "@/components/admin/courses/syllabus-editor";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { selectCourseSyllabus } from "@/lib/courses/queries";
import { uuid } from "@reenusri/shared/lib/validation/cms";

export default async function AdminSyllabusPage({ params, searchParams }: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }>) {
  const { db } = await requireCmsAdmin();
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  if (!uuid.safeParse(id).success) notFound();
  const [course, syllabus] = await Promise.all([
    db.from("courses").select("title,syllabus_version,archived_at").eq("id", id).maybeSingle(), selectCourseSyllabus(db, id),
  ]);
  if (course.error || syllabus.error) return <EmptyState title="Syllabus unavailable" description="The database did not respond. Try again." />;
  if (!course.data) notFound();
  const back = `/admin/courses/${id}/edit`;
  return <>
    <CmsHeading actions={<ButtonLink href={back} variant="outline">Back to course</ButtonLink>}
      parent={{ href: back, label: course.data.title }} title="Syllabus" />
    {saved === "1" && <p className="mb-4 rounded-lg bg-surface p-3 text-sm" role="status">Syllabus saved.</p>}
    {course.data.archived_at ? <EmptyState title="Course archived" description="Restore the course to edit its syllabus." /> :
      <CourseSyllabusEditor id={id} initial={syllabus.modules} key={course.data.syllabus_version} revision={course.data.syllabus_version} />}
  </>;
}
