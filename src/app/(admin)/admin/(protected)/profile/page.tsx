import { CmsHeading } from "@/components/admin/cms/page-heading";
import { AdminProfileForm } from "@/components/admin/cms/profile-form";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { ButtonLink } from "@/components/ui/button";

export default async function AdminProfilePage() {
  const { profile, user } = await requireCmsAdmin();
  return (
    <>
      <CmsHeading title="Admin profile" />
      <div className="max-w-xl rounded-xl border border-line bg-surface p-4 sm:p-6">
        <p className="mb-5 break-all text-sm text-muted">{user.email}</p>
        <AdminProfileForm name={profile.display_name} />
        <ButtonLink className="mt-4" href="/admin/reset-password/update" size="sm" variant="outline">Change password</ButtonLink>
      </div>
    </>
  );
}
