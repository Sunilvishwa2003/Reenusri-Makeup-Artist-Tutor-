import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

export async function createTestDatabase({ seed = true } = {}) {
  const db = new PGlite({ extensions: { btree_gist }, parsers: { 1184: value => value, 1700: Number } });
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
      create table auth.users (id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
      grant usage on schema auth, storage to anon, authenticated;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb);
      grant select, insert, delete on storage.objects to anon, authenticated;
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as 'select string_to_array(name, ''/'')';
    `);
    for (const name of (await readdir("supabase/migrations")).filter(name => name.endsWith(".sql")).sort()) {
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    }
    if (seed) await db.exec(await readFile("supabase/seed.sql", "utf8"));
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
