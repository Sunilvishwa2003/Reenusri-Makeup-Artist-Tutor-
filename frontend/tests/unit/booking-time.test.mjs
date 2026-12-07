import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarPeriod, localDateTimeValue, offsetDay } from "@reenusri/shared/lib/bookings/time";

test("booking dates are calculated in the studio time zone", () => {
  assert.equal(localDateTimeValue("2026-12-31T20:00:00Z", "Asia/Kolkata"), "2027-01-01T01:30:00");
  assert.equal(localDateTimeValue("2026-12-31T20:00:00Z", "UTC"), "2026-12-31T20:00:00");
});

test("calendar boundaries roll across months and leap days", () => {
  assert.equal(offsetDay("2028-02-28", 1), "2028-02-29");
  assert.deepEqual(calendarPeriod("2028-02-29", "month"), {
    from: "2028-02-01", until: "2028-03-01", previous: "2028-01-01", next: "2028-03-01",
  });
  assert.deepEqual(calendarPeriod("2028-01-02", "week"), {
    from: "2027-12-27", until: "2028-01-03", previous: "2027-12-26", next: "2028-01-09",
  });
  assert.deepEqual(calendarPeriod("2028-12-31", "day"), {
    from: "2028-12-31", until: "2029-01-01", previous: "2028-12-30", next: "2029-01-01",
  });
});
