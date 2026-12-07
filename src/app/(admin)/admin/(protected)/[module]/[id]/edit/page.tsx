import { CmsRecordEditor } from "@/components/admin/cms/record-editor";
import { redirect } from "next/navigation";

export default async function EditRecordPage({ params, searchParams }: {
  params: Promise<{ module: string; id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const [{ module, id }, search] = await Promise.all([params, searchParams]);
  if (module === "bookings") redirect("/admin/bookings/" + encodeURIComponent(id));
  return <CmsRecordEditor id={id} moduleKey={module} saved={search.saved === "1"} />;
}
