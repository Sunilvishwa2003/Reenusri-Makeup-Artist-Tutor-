import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createTestDatabase } from "../helpers/database.mjs";

let db;
const memberId = "00000000-0000-4000-8000-000000001101";
const visitorId = "00000000-0000-4000-8000-000000001102";
before(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users(id,email) values ($1,'admin@example.invalid'),($2,'member@example.invalid')", [memberId, visitorId]);
  await db.query("insert into admin_profiles(id,display_name) values ($1,'QA Admin')", [memberId]);
  await db.exec("insert into bookings(customer_name) values ('Synthetic booking'); insert into enquiries(customer_name) values ('Synthetic enquiry');");
});
after(async () => { await db?.close(); });

function asIdentity(id, run) {
  return db.transaction(async tx => {
    await tx.exec(id ? "set local role authenticated" : "set local role anon");
    if (id) await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    await run(tx);
  });
}

for (const [name, identity] of [["anonymous", null], ["non-admin Auth member", visitorId]]) {
  test(name + " cannot view private customer records or manage content", async () => {
    for (const table of ["bookings", "enquiries", "admin_profiles", "notification_outbox", "booking_status_history"]) {
      try {
        await asIdentity(identity, async tx => {
          assert.deepEqual((await tx.query("select * from public." + table)).rows, [], table);
        });
      } catch (error) {
        if (error.code !== "42501") throw error;
      }
    }
    await assert.rejects(asIdentity(identity, tx => tx.exec("insert into public.services(title,slug) values ('Private fixture','private-fixture')")), { code: "42501" });
  });
}

test("authorized administrator can read the seeded booking and enquiry", () => asIdentity(memberId, async tx => {
  assert.equal((await tx.query("select customer_name from bookings")).rows[0].customer_name, "Synthetic booking");
  assert.equal((await tx.query("select customer_name from enquiries")).rows[0].customer_name, "Synthetic enquiry");
}));

test("application SECURITY DEFINER functions pin their search path", async () => {
  const result = await db.query(`
    select nspname, proname from pg_proc join pg_namespace on pg_namespace.oid = pronamespace
    where nspname in ('public','private') and prosecdef
      and not exists(select 1 from unnest(proconfig) setting where setting like 'search_path=%')
  `);
  assert.deepEqual(result.rows, []);
});
