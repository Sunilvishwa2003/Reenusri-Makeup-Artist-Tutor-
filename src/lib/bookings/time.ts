export function localDateTimeValue(value: string | Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return fields.year + "-" + fields.month + "-" + fields.day + "T" + fields.hour + ":" + fields.minute + ":" + fields.second;
}

export const bookingToday = (timezone: string) => localDateTimeValue(new Date(), timezone).slice(0, 10);

export function bookingDay(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z"));
}

export function bookingTimestamp(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(value));
}

export function offsetDay(value: string, days: number) {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function calendarPeriod(date: string, view: "month" | "week" | "day") {
  if (view === "day") return { from: date, until: offsetDay(date, 1), previous: offsetDay(date, -1), next: offsetDay(date, 1) };
  const base = new Date(date + "T00:00:00Z");
  if (view === "week") {
    const monday = offsetDay(date, -(base.getUTCDay() + 6) % 7);
    return { from: monday, until: offsetDay(monday, 7), previous: offsetDay(date, -7), next: offsetDay(date, 7) };
  }
  base.setUTCDate(1);
  const from = base.toISOString().slice(0, 10);
  base.setUTCMonth(base.getUTCMonth() + 1);
  const until = base.toISOString().slice(0, 10);
  base.setUTCMonth(base.getUTCMonth() - 2);
  return { from, until, previous: base.toISOString().slice(0, 10), next: until };
}
