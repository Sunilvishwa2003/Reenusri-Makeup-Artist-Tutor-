import "server-only";
import { revalidatePath } from "next/cache";

export function revalidateCms() {
  for (const path of ["/", "/about", "/services", "/portfolio", "/courses", "/testimonials", "/booking", "/contact"]) {
    revalidatePath(path);
  }
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/courses/[slug]", "page");
  revalidatePath("/admin", "layout");
}
