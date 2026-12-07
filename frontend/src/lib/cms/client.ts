import "server-only";
import { mongoCmsClient } from "@/lib/mongo-cms";

export function createCmsPublicClient() {
  return mongoCmsClient();
}
