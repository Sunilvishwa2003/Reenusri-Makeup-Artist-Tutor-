import { AdminAuthForm } from "@/components/admin/cms/auth-form";
import { AdminAuthShell } from "@/components/admin/cms/auth-shell";
import { requireCmsAdmin } from "@/lib/cms/admin";

export default async function UpdatePasswordPage() {
  await requireCmsAdmin();
  return <AdminAuthShell title="Set a new password"><AdminAuthForm mode="update" /></AdminAuthShell>;
}
