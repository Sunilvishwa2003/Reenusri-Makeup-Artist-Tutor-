import { getInboxSummary } from "@/lib/notifications/inbox";

export async function GET() {
  const data = await getInboxSummary();
  const headers = { "Cache-Control": "private, no-store" };
  return data ? Response.json(data, { headers }) : Response.json({ error: "Sign in as an administrator." }, { status: 401, headers });
}
