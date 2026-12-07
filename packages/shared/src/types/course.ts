export const courseLevels = {
  beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", professional: "Professional", "all levels": "All Levels",
} as const;
export const trainingModes = { online: "Online", offline: "Offline", hybrid: "Hybrid" } as const;
export const durationUnits = { minutes: "Minutes", hours: "Hours", days: "Days", weeks: "Weeks", months: "Months" } as const;
export const batchStatuses = {
  upcoming: "Upcoming", open: "Admissions Open", closed: "Admissions Closed",
  in_progress: "In Progress", completed: "Completed", cancelled: "Cancelled",
} as const;
export const courseEnquiryStatuses = {
  new: "New", contacted: "Contacted", interested: "Interested", admission_confirmed: "Admission Confirmed",
  not_interested: "Not Interested", closed: "Closed", in_progress: "In Progress", resolved: "Resolved",
} as const;

export type CourseLevel = keyof typeof courseLevels;
export type TrainingMode = keyof typeof trainingModes;

export interface PublicBatch {
  id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  title: string;
  start_date: string;
  end_date: string | null;
  schedule: string | null;
  training_mode: TrainingMode | null;
  training_location: string | null;
  admission_status: keyof typeof batchStatuses;
  available_seats: number | null;
  can_enquire: boolean;
}

export interface CourseTopic {
  id?: string;
  title: string;
  description: string;
}
export interface CourseModule {
  id?: string;
  title: string;
  description: string;
  publication_status: "draft" | "published";
  topics: CourseTopic[];
}
