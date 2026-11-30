# Admin dashboard

Select **Admin Dashboard** in the website footer and sign in with a provisioned Supabase administrator account. You can also open `/admin` directly. The overview shows database counts and recent administrative activity. The sidebar collapses on desktop and opens from **CMS menu** on mobile. **Admin profile** edits the administrator’s display name and links to password change. The profile menu also signs out.

| Route | Management |
| --- | --- |
| `/admin/services` | Offerings, original source titles, SEO, bookable and featured controls, artists and linked gallery |
| `/admin/categories` | Service or gallery group names, image, description, order, status and archive |
| `/admin/artists` | Profile, image, qualifications, links, service and course assignments |
| `/admin/courses` | Course search, level and publication filters, pricing, instructors, ordered syllabus, media and SEO |
| `/admin/course-batches` | Batch schedules, capacity, publication and admission status, with links to the relevant enquiry queue |
| `/admin/gallery` | Direct multi-file uploads, progress, image previews, media type filters, thumbnails, linked records and safe removal |
| `/admin/packages` | Service packages, inclusions, approved prices and optional duration |
| `/admin/testimonials`, `/admin/faqs` | Approved quotes and course, academy, service, category or general content |
| `/admin/homepage` | Section copy, call-to-action labels, hero image, featured picks, visibility and order |
| `/admin/settings` | Business identity, contact details, social profiles and SEO defaults |
| `/admin/bookings`, `/admin/bookings/[id]` | Booking counters, search and filters, customer details, schedules, status history, manual requests and private notes |
| `/admin/calendar` | Month, week and day views for scheduled appointments, blocked periods, and a separate list of requests awaiting confirmation |
| `/admin/availability` | Artist working rules, effective dates, blocked periods, business timezone, and booking and contact form settings |
| `/admin/enquiries` | Private queue with course, service, batch and type filters, status changes, notes and conversion to a booking |
| `/admin/notifications` | Personal inbox, unread filters, record links, masked delivery history and eligible retries |
| `/admin/settings/notifications` | Provider health, channels, recipients, templates, language, retries and reminder times |

Content modules use `/new` and `/[id]/edit` below their list route. Homepage sections and settings are initialized by the migration. The course editor links to the syllabus editor and batch list. Public course enquiries and general enquiries share **Enquiries**, and appointment requests appear in **Bookings**. The booking detail page opens directly at `/admin/bookings/[id]`.

Draft content can be edited without appearing on the public site. Set **Publication** to **Published** and save to release it. Set it to **Draft** to unpublish. Archive keeps references and takes the record out of normal lists. Filter by **Archived** to restore as a draft or permanently remove an eligible record. Seeded catalogue entries retain their source record and can be archived. Explicit featured picks take precedence over each item's featured setting. Only published picks appear on the homepage.

For gallery uploads, publication, video thumbnails and cleanup, see the [gallery module](GALLERY_MODULE.md).

For course publication, batch capacity and admissions, see the [courses module](COURSES_MODULE.md).

For appointment management, see the [booking guide](BOOKING_MODULE.md), [enquiry guide](ENQUIRY_MODULE.md), and [availability and calendar guide](AVAILABILITY_MANAGEMENT.md).

Open the header bell for current unread activity. Use **Notifications** for the inbox and delivery history. The related setup and template workflow is in the [notifications module](NOTIFICATION_MODULE.md).
# Administrator dashboard

## Media Library

Use **Media Library** to upload approved images and videos, edit title and alternative text, preview assets, and permanently delete unused assets. Upload a file first, then choose it in the relevant editor. See [Media management](MEDIA_MANAGEMENT.md).

