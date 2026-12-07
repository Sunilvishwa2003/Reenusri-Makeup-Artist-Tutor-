import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-field";
import type { CourseFilters as Filters } from "@reenusri/shared/lib/validation/course";
import { courseLevels, trainingModes } from "@reenusri/shared/types/course";

export function CourseFilters({ filters }: Readonly<{ filters: Filters }>) {
  return <form action="/courses" className="mb-6 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,0.65fr)_auto]" role="search">
    <Input defaultValue={filters.q ?? ""} label="Search courses" maxLength={80} name="q" placeholder="Course title" type="search" />
    <Select defaultValue={filters.level ?? ""} label="Course level" name="level">
      <option value="">Any level</option>
      {Object.entries(courseLevels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </Select>
    <Select defaultValue={filters.mode ?? ""} label="Training mode" name="mode">
      <option value="">All modes</option>
      {Object.entries(trainingModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </Select>
    <div className="flex flex-wrap gap-2">
      <Button size="sm" type="submit"><Search aria-hidden="true" size={18} /> Search</Button>
      {(filters.q || filters.level || filters.mode || filters.page > 1) && <ButtonLink href="/courses" size="sm" variant="ghost">Reset filters</ButtonLink>}
    </div>
  </form>;
}
