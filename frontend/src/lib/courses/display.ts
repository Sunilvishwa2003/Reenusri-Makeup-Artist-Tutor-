import { courseLevels, durationUnits, trainingModes, type PublicBatch } from "@reenusri/shared/types/course";
import type { Rows } from "@reenusri/shared/types/database";
import { formatServicePrice } from "@/lib/service-catalog";

function label(values: Record<string, string>, value: string | null) {
  return value && Object.hasOwn(values, value) ? values[value] : value ?? undefined;
}

export const courseLevelLabel = (level: string | null) => label(courseLevels, level);
export const modeLabel = (mode: string | null) => label(trainingModes, mode);
export const courseFeeLabel = (course: Pick<Rows["courses"], "price_inr" | "price_type">) => course.price_type === "enquire" || !course.price_inr
  ? "Enquire for course fees" : formatServicePrice({ priceInr: course.price_inr, priceType: course.price_type }, true);

export function courseDurationLabel(course: Pick<Rows["courses"], "duration_value" | "duration_unit" | "duration_minutes">) {
  const value = course.duration_value ?? course.duration_minutes;
  const unit = course.duration_unit ?? "minutes";
  if (!value || !Object.hasOwn(durationUnits, unit)) return undefined;
  return `${value} ${value === 1 ? unit.slice(0, -1) : unit}`;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
export const formatCourseDate = (day: string) => dateFormat.format(new Date(day + "T00:00:00Z"));
export const batchDateLabel = (batch: Pick<PublicBatch, "start_date" | "end_date">) => batch.end_date && batch.end_date !== batch.start_date
  ? `${formatCourseDate(batch.start_date)} – ${formatCourseDate(batch.end_date)}` : formatCourseDate(batch.start_date);
