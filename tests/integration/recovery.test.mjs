import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { createTestDatabase } from "../helpers/database.mjs";

test("a synthetic database snapshot restores intake, Storage metadata and RLS in isolation", async () => {
  const source = await createTestDatabase({ seed: false });
  let restored;
  try {
    const booking = (await source.query("insert into bookings(customer_name) values ('Synthetic recovery fixture') returning id,booking_reference")).rows[0];
    await source.query("insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)",
      ["cms-media", "fixture/restore.webp", { size: 64 }]);
    const checkpoint = await source.dumpDataDir();
    await source.query("update bookings set customer_name='Synthetic post-checkpoint change' where id=$1", [booking.id]);

    restored = new PGlite({ loadDataDir: checkpoint, extensions: { btree_gist } });
    assert.deepEqual((await restored.query("select booking_reference,customer_name from bookings where id=$1", [booking.id])).rows,
      [{ booking_reference: booking.booking_reference, customer_name: "Synthetic recovery fixture" }]);
    assert.deepEqual((await restored.query("select name from storage.objects where bucket_id='cms-media'")).rows,
      [{ name: "fixture/restore.webp" }]);
    await assert.rejects(restored.transaction(async tx => {
      await tx.exec("set local role anon");
      await tx.query("select * from bookings");
    }), { code: "42501" });
  } finally {
    await restored?.close();
    await source.close();
  }
});
