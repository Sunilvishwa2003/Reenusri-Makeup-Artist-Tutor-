import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { batchDateLabel } from "@/lib/courses/display";
import { batchStatuses } from "@reenusri/shared/types/course";

export async function CourseBatchesPanel({ id, archived }: Readonly<{ id: string; archived: boolean }>) {
  const { db } = await requireCmsAdmin();
  const { data, error } = await db.from("course_batches").select("*").eq("course_id", id).order("start_date").order("display_order").order("id").limit(12);

  return <section aria-labelledby="course-batches" className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl text-inverse" id="course-batches">Batches</h2>
      {!archived && <ButtonLink href={`/admin/course-batches/new?course=${id}`} size="sm">Add batch</ButtonLink>}
    </div>
    <p className="text-sm text-muted">Review student enquiries to manage confirmed seats. Cancelling a batch keeps its admission history.</p>
    {error ? <p className="text-sm text-error" role="alert">Batches could not be loaded.</p> :
      data.length > 0 ? <ul className="divide-y divide-line">
        {data.map(batch => <li className="flex min-w-0 flex-wrap justify-between gap-3 py-3" key={batch.id}>
          <div className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
            <p className="font-medium">{batch.title}</p>
            <p className="text-sm text-muted">{batchDateLabel(batch)}</p>
            <div className="flex flex-wrap gap-2"><Badge>{batchStatuses[batch.admission_status]}</Badge><Badge tone="neutral"><span className="capitalize">{batch.publication_status}</span></Badge></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/admin/course-batches/${batch.id}/edit`} size="sm" variant="outline">Edit batch</ButtonLink>
            <ButtonLink href={`/admin/enquiries?course=${id}&batch=${batch.id}`} size="sm" variant="ghost">View enquiries</ButtonLink>
          </div>
        </li>)}
      </ul> : <p className="text-sm text-muted">No batches have been added.</p>}
    <div className="flex flex-wrap gap-2">
      <ButtonLink href={`/admin/course-batches?course=${id}`} size="sm" variant="outline">All batches for this course</ButtonLink>
      <ButtonLink href={`/admin/enquiries?course=${id}&status=admission_confirmed`} size="sm" variant="outline">Confirmed admissions</ButtonLink>
    </div>
  </section>;
}
