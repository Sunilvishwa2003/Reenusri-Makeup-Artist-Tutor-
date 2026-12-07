import { CmsRecordEditor } from "@/components/admin/cms/record-editor";
import { uuid } from "@reenusri/shared/lib/validation/cms";

export default async function NewRecordPage({ params, searchParams }: {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ service?: string; artist?: string; course?: string }>;
}) {
  const [{ module }, query] = await Promise.all([params, searchParams]);
  return <CmsRecordEditor galleryAssociation={{ service: uuid.safeParse(query.service).data, artist: uuid.safeParse(query.artist).data, course: uuid.safeParse(query.course).data }} moduleKey={module} />;
}
