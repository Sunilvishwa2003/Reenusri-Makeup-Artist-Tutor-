import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { mongoAdministrator } from "@/lib/mongo-cms";

export const getCmsAdmin = cache(async () => {
  await connection();
  return mongoAdministrator();
});

export async function requireCmsAdmin() {
  const admin = await getCmsAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
