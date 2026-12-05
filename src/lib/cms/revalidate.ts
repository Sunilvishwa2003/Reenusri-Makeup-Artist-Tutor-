import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

export function revalidateCms() {
  revalidateTag("cms-public", { expire: 0 });
  for (const path of ["/", "/about", "/services", "/portfolio", "/courses", "/testimonials", "/booking", "/contact"]) {
    revalidatePath(path);
  }
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/courses/[slug]", "page");
  revalidatePath("/admin", "layout");
}
