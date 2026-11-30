import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createCmsServerClient } from "@/lib/supabase/server";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoAdministrator } from "@/lib/mongo-cms";

export const getCmsAdmin = cache(async () => {
  await connection();
  if (mongoSelected()) return mongoAdministrator();
  const db = await createCmsServerClient();
  if (!db) return null;
  const { data: { user }, error } = await db.auth.getUser();
  if (!user || error) return null;

  const { data: profile } = await db.from("admin_profiles").select("*").eq("id", user.id).eq("is_active", true).maybeSingle();
  return profile ? { db, profile, user } : null;
});

export async function requireCmsAdmin() {
  const admin = await getCmsAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
