"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endHomeAdminSession, hasHomeAdminSession, startHomeAdminSession } from "@/lib/home-admin";
import { saveHomeContent } from "@/lib/home-content";
import { homeSections, type HomeSection } from "@/lib/home-editor-fields";
import { storedHomeContentSchema } from "@/lib/validation/home-content";
import { cmsEnabled } from "@/lib/supabase/config";

type SaveResult = {
  message: string;
  revision?: string;
  failed?: boolean;
};

export async function signIn(_previous: string, formData: FormData) {
  if (cmsEnabled()) redirect("/admin/login");
  if (!await startHomeAdminSession(formData.get("password"))) {
    return "The password was incorrect or the editor is unavailable.";
  }
  redirect("/admin/home");
}

export async function signOut() {
  await endHomeAdminSession();
  redirect("/admin/home");
}

export async function publishHome(previous: SaveResult, formData: FormData): Promise<SaveResult> {
  const failure = (message: string): SaveResult => ({ message, revision: previous?.revision, failed: true });
  if (cmsEnabled()) return failure("Use the CMS homepage editor to publish changes.");
  if (!await hasHomeAdminSession()) {
    return failure("Your session expired. Open the editor in another tab to sign in, then retry here.");
  }

  const payload = formData.get("homepage");
  if (typeof payload !== "string" || payload.length > 100_000) {
    return failure("The homepage content is missing or too large.");
  }
  let input: unknown;
  try {
    input = JSON.parse(payload);
  } catch {
    return failure("The homepage content could not be read.");
  }

  const result = storedHomeContentSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const key = issue.path[1];
    const title = key === "hero" ? "Hero banner" : homeSections[key as HomeSection]?.title;
    const item = typeof issue.path[2] === "number" ? `, item ${issue.path[2] + 1}` : "";
    return failure(title ? `${title}${item}. ${issue.message}` : issue.message);
  }

  try {
    const saved = await saveHomeContent(result.data);
    if (!saved) {
      return failure("Someone saved a newer version. Reload the editor before publishing again.");
    }
    revalidatePath("/");
    if (process.env.NODE_ENV === "development") {
      revalidatePath("/services");
      revalidatePath("/services/[slug]", "page");
    }
    return { message: "Homepage changes published.", revision: saved.revision };
  } catch {
    return failure("The homepage could not be saved. Check the content directory and try again.");
  }
}
