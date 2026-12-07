"use server";

import { createCmsPublicClient } from "@/lib/cms/client";
import { courseEnquirySchema } from "@reenusri/shared/lib/validation/course";
import { readCommunicationPreferences } from "@/lib/notifications/consent";

export interface EnquiryResult {
  error?: string;
  fields?: Record<string, string>;
  reference?: string;
}

export async function submitCourseEnquiry(_previous: EnquiryResult, form: FormData): Promise<EnquiryResult> {
  const keys = ["request", "course", "name", "phone", "email", "batch", "mode", "experience", "message", "consent", "website"];
  const result = courseEnquirySchema.safeParse(Object.fromEntries(keys.map(key => [key, form.get(key) ?? ""])));
  if (!result.success) {
    if (form.get("website")) return { error: "The enquiry could not be sent. Refresh the page and try again." };
    const labels: Record<string, string> = {
      course: "Choose a published course that accepts enquiries.", email: "Enter a valid email address or leave it blank.",
      batch: "Choose an available batch or leave it blank.", mode: "Choose an available training mode.",
    };
    return { error: "Review the highlighted fields.", fields: Object.fromEntries(result.error.issues.map(issue => {
      const field = String(issue.path[0]);
      return [field, labels[field] ?? issue.message];
    })) };
  }
  const db = createCmsPublicClient();
  if (!db) return { error: "Course enquiries are temporarily unavailable." };
  const values = result.data;
  const response = await db.rpc("submit_notification_intake", {
    p_kind:"course",p_request:values.request,p_preferences:readCommunicationPreferences(form),
    p_values:{slug:values.course,name:values.name,phone:values.phone,email:values.email || null,batch:values.batch || null,
      mode:values.mode || null,experience:values.experience || null,message:values.message || null,consent:true},
  });
  if (response.error || !response.data) {
    if (response.error?.code === "P0429") return { error: "Please wait before sending another enquiry." };
    if (response.error?.code === "22023") {
      const selectBatch = response.error.message === "This batch is unavailable for enquiries.";
      return { error: selectBatch ? "That batch is unavailable. Choose another batch or send a general course enquiry."
        : "This course is unavailable for enquiries. Choose a different course." };
    }
    return { error: "Your enquiry could not be saved. Try again." };
  }
  return { reference: response.data };
}
