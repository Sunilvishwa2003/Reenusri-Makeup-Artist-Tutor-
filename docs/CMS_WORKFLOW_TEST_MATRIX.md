# CMS workflow test matrix

| Module | Route | API / persistence | Current evidence |
| --- | --- | --- | --- |
| Services, categories, artists, packages, testimonials, FAQs | `/admin/{module}` | `cms_save`, `cms_transition` | service publish/optimistic concurrency PASS; complete module browser matrix pending |
| Courses, batches, syllabus | `/admin/courses`, `/admin/course-batches` | `cms_save`, `cms_save_course_syllabus` | course enquiry/admission validation PASS |
| Gallery and media | `/admin/gallery`, `/admin/media` | upload/finalize/update/delete/reconcile | GridFS lifecycle regression PASS |
| Homepage | `/admin/homepage` | `cms_save` | public revalidation coverage present |
| Bookings | `/admin/bookings`, `/admin/bookings/[id]` | create/convert/update | overlap and conversion regression PASS |
| Availability/calendar | `/admin/availability`, `/admin/calendar` | availability/calendar operations | backend availability regression PASS |
| Enquiries/admissions | `/admin/enquiries` | intake, admission update, convert | privacy/admission/conversion/notification PASS |
| Notifications | `/admin/notifications` | `cms_notification_read` | read-state regression PASS |
| Site settings/profile | `/admin/settings`, `/admin/profile` | `cms_save`, `cms_update_profile` | singleton settings persistence PASS |

Existing list pages retain their supported search, filters, sorting and pagination. Archival remains preferred where the current module supports it.

SPRINT-005 note: the complete generated-record browser editor matrix remains pending; API/integration evidence is not represented as browser completion.
# FIX-003A-01R — Homepage editor synchronization (verified 2026-12-03)

| Operation | Evidence |
| --- | --- |
| Browser sign-in and hero editor | `npm run test:e2e:visual-smoke` — passed |
| Save heading, description, CTA and generated GridFS image | actual rendered `/admin/homepage/[id]/edit` workflow — passed |
| MongoDB persistence and editor reload | isolated fixture assertions — passed |
| Published public homepage synchronization | public `/` browser assertions — passed |
| Fixture correction | Generated administrator identity is read from `admin_credentials`, not `admin_profiles` (which has no email field). |

