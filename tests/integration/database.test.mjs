import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { after, before, test } from "node:test";
import { createTestDatabase } from "../helpers/database.mjs";

let db;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

for (const suite of (await readdir("supabase/tests")).filter(name => /^DEV\d+\.sql$/.test(name)).sort()) {
  test(suite + " rollback regression", async () => {
    try {
      await db.exec(await readFile("supabase/tests/" + suite, "utf8"));
    } finally {
      await db.exec("rollback");
    }
  });
}

test("every application table enables RLS", async () => {
  const result = await db.query(`
    select tablename from pg_tables where schemaname = 'public' and not rowsecurity
  `);
  assert.deepEqual(result.rows, []);
});

test("original titles, review flags and screenshot positions match the catalogue transcription", async () => {
  const catalogue = await readFile("docs/CLIENT_SERVICE_CATALOGUE.md", "utf8");
  const documented = catalogue.split("\n").flatMap(line => {
    const match = /^\| (\d+) \| (\d+) \/ (\d+) \| (.+?) \| (.+?) \| `([a-z0-9-]+)` \| (.+?) \|/.exec(line);
    if (!match) return [];
    const [, number, screenshot, position, title, display, slug, review] = match;
    return [{ catalogue_key: "whatsapp-" + number, screenshot_number: Number(screenshot), screenshot_position: Number(position),
      source_title: title, title: display, slug, needs_title_review: review === "Confirm title" }];
  });
  const result = await db.query(`
    select catalogue_key,screenshot_number,screenshot_position,source_title,title,slug,needs_title_review
    from service_catalogue_sources join services on service_id = services.id order by display_order
  `);
  assert.equal(documented.length, 31);
  assert.deepEqual(result.rows, documented);
});

test("catalogue replay preserves the 31 unique drafts and an editor's title", async () => {
  const before = await db.query(`
    select id,title,slug,publication_status,price_inr,cover_path from services order by slug
  `);
  assert.equal(before.rows.length, 31);
  assert.equal(new Set(before.rows.map(item => item.slug)).size, 31);
  assert.ok(before.rows.every(item => item.publication_status === "draft" && item.price_inr === null && item.cover_path === null));
  const first = before.rows[0];
  await db.query("update services set title = $1 where id = $2", ["QA edited title", first.id]);
  await db.exec(await readFile("supabase/seed.sql", "utf8"));
  const after = await db.query("select id, title, slug, publication_status, price_inr, cover_path from services order by slug");
  assert.deepEqual(after.rows, [{ ...first, title: "QA edited title" }, ...before.rows.slice(1)]);
});

test("the reviewed production catalogue adds only drafts and preserves existing edits", async () => {
  const isolated = await createTestDatabase({ seed: false });
  try {
    const wrapper = await readFile("supabase/production/catalogue.sql", "utf8");
    const seed = await readFile("supabase/seed.sql", "utf8");
    // PGlite runs SQL directly. Resolve the fixed psql include for this fixture.
    const initialization = wrapper.replace(/^\\set ON_ERROR_STOP on\r?$/m, "").replace("\\ir ../seed.sql", () => seed);
    await isolated.exec(initialization);
    assert.equal((await isolated.query("select count(*)::int as n from services where publication_status='draft' and price_inr is null and cover_path is null")).rows[0].n, 31);
    assert.equal((await isolated.query("select count(*)::int as n from categories where kind='service' and publication_status='draft'")).rows[0].n, 10);
    assert.equal((await isolated.query("select count(*)::int as n from artists where slug='reenusri' and publication_status='draft'")).rows[0].n, 1);
    for (const table of ["bookings", "enquiries", "testimonials", "courses", "gallery"]) {
      assert.equal((await isolated.query("select count(*)::int as n from public." + table)).rows[0].n, 0, table);
    }
    await isolated.exec("update categories set title='QA administrator title', publication_status='published' where slug='bridal'");
    await isolated.exec(initialization);
    assert.equal((await isolated.query("select count(*)::int as n from service_catalogue_sources")).rows[0].n, 31);
    assert.deepEqual((await isolated.query("select title, publication_status from categories where slug='bridal'")).rows,
      [{ title: "QA administrator title", publication_status: "published" }]);
  } finally {
    await isolated.close();
  }
});

test("two submitted confirmations for the same artist time commit exactly one booking", async () => {
  const admin = "00000000-0000-4000-8000-000000011090";
  await db.query("insert into auth.users(id,email) values ($1,'booking-admin@example.invalid')", [admin]);
  await db.query("insert into admin_profiles(id,display_name) values ($1,'QA Booking Admin')", [admin]);
  const artist = (await db.query("insert into artists(title,slug,publication_status) values ('QA Artist','qa-overlap-artist','published') returning id")).rows[0].id;
  const service = (await db.query("insert into services(title,slug,publication_status,is_bookable,duration_minutes) values ('QA Service','qa-overlap-service','published',true,60) returning id")).rows[0].id;
  await db.query("insert into artist_services(artist_id,service_id) values ($1,$2)", [artist, service]);
  const day = (await db.query("select (current_date+30)::text as day")).rows[0].day;
  await db.query("insert into artist_availability(artist_id,day_of_week,start_time,end_time) values ($1,extract(dow from $2::date),'09:00','18:00')", [artist, day]);
  const intake = { event_type: "Wedding", event_date: day, event_location: "Synthetic area", number_of_people: 1, service_ids: [service], consent: true };
  for (const [customer_name, customer_phone] of [["QA Overlap A", "2025550118"], ["QA Overlap B", "2025550119"]]) {
    await db.query("select public.submit_booking_request(gen_random_uuid(),$1::jsonb)", [{ ...intake, customer_name, customer_phone }]);
  }
  const pending = (await db.query("select id,updated_at from bookings where customer_name like 'QA Overlap %' and status='pending'")).rows;
  assert.equal(pending.length, 2);
  const appointment = { status: "confirmed", assigned_artist_id: artist, event_date: day, start_local: day + "T10:00", end_local: day + "T11:00" };
  const outcomes = await Promise.allSettled(pending.map(({ id, updated_at }) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [admin]);
    await tx.query("select public.cms_update_booking($1,$2,$3::jsonb)", [id, updated_at, appointment]);
  })));
  assert.equal(outcomes.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(outcomes.find(result => result.status === "rejected")?.reason.code, "23P01");
  assert.deepEqual((await db.query("select status from bookings where customer_name like 'QA Overlap %' order by status")).rows,
    [{ status: "confirmed" }, { status: "pending" }]);
});
