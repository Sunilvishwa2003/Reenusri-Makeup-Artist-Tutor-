import { randomUUID } from "node:crypto";
import { expect, test } from "playwright/test";
import { headers, signIn, startMongoCmsFixture, type MongoCmsFixture } from "./fixtures/mongo-cms";

let fixture: MongoCmsFixture; let token: string;
test.beforeAll(async () => { fixture = await startMongoCmsFixture(); token = await signIn(fixture); });
test.afterAll(async () => { await fixture?.close(); });
test("CMS authentication, draft privacy, publication, archive and persistence", async ({ request }) => {
  expect((await request.get(fixture.origin + "/cms/auth/session", { headers: headers(fixture) })).status()).toBe(401);
  expect((await request.get(fixture.origin + "/cms/auth/session", { headers: headers(fixture, token) })).status()).toBe(200);
  const slug = `e2e-service-${randomUUID()}`;
  const create = await request.post(fixture.origin + "/rest/v1/rpc/cms_save", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_table: "services", p_values: { title: "E2E bridal service", slug, price_type: "enquire", publication_status: "draft" } } }); expect(create.status()).toBe(200);
  const id = await create.json() as string; expect(await (await request.get(fixture.origin + `/rest/v1/services?id=eq.${id}`, { headers: headers(fixture) })).json()).toEqual([]);
  const draft = await fixture.db.collection("services").findOne({ id }); expect(draft?.publication_status).toBe("draft");
  const publish = await request.post(fixture.origin + "/rest/v1/rpc/cms_save", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_table: "services", p_id: id, p_expected: draft?.updated_at, p_values: { title: "E2E published bridal service", slug, price_type: "enquire", publication_status: "published" } } }); expect(publish.status()).toBe(200);
  const publicRead = await request.get(fixture.origin + `/rest/v1/services?id=eq.${id}`, { headers: headers(fixture) }); expect((await publicRead.json()) as Array<{ title: string }>).toEqual([expect.objectContaining({ title: "E2E published bridal service" })]);
  const published = await fixture.db.collection("services").findOne({ id });
  const archive = await request.post(fixture.origin + "/rest/v1/rpc/cms_transition", { headers: { ...headers(fixture, token), "content-type": "application/json" }, data: { p_table: "services", p_id: id, p_expected: published?.updated_at, p_action: "archive" } }); expect(archive.status()).toBe(200);
  expect(await fixture.db.collection("services").findOne({ id, archived_at: { $ne: null } })).not.toBeNull();
});
