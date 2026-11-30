# Makeup academy

Visitors can browse published training at `/courses`, filter by level and training mode, and open an individual course at `/courses/[slug]`. Course and batch links open the shared contact page with their selections filled in. The homepage reads published featured courses in display order, or explicit picks from the **Homepage** editor when present. Optional sections appear when approved content is available.

## Publish a course

1. Open **Courses** and select **Add course**. Enter the approved title and descriptive slug. Add the description, level, training mode and duration when confirmed. Upload and select an approved cover image with descriptive alt text.
2. Under **Fees and requirements**, enter the approved fee and choose its pricing type. Leave unavailable information blank. Fees without a published amount show **Enquire for course fees**. Enter approved eligibility, prerequisites, learning outcomes and certification details where applicable.
3. Under **Instructors**, assign one or more profiles from **Artists** and choose a primary instructor if needed. Publish each approved artist profile separately. Profile updates appear on assigned courses.
4. Set the optional search title and description, choose **Feature on the homepage** and **Accept admission enquiries** where applicable, and publish when the client approves the course. Check **View public page**. Switching to **Draft** takes it offline. Archive removes it from the active catalogue, and restoring creates a draft. Courses with dependent records must retain their history.
5. Set the academy heading and introduction in **Website Settings**. Associate approved training photos in **Gallery**, published and approved student quotes in **Testimonials**, and course answers in **FAQs**. Select **Show on the academy page** on an FAQ without a selected course to place it on the directory.

## Update the syllabus

Open the saved course and choose **Manage syllabus**. Add modules and topics, edit their descriptions, and use the move buttons to order them. Set each approved module to **Published**. Saving commits the full set of changes as one transaction, with a revision check for competing edits. The public accordion follows the saved order and omits drafts. Removing a saved module also removes its topics. Reload before reapplying changes if another administrator saved first.

## Schedule and fill batches

Open **Batches** on the saved course and choose **Add batch**. Enter the name, start and end dates, schedule, mode, location and capacity when known. An end date earlier than the start is rejected. Publish approved batches and use **Admissions open** when enquiries are accepted. Upcoming public dates use India Standard Time. A blank capacity hides the seat count. Use **Admissions closed** or **Cancelled** to stop accepting new enquiries for a batch. Cancellation retains the batch and its admission history.

The course enquiry form accepts an optional open batch and optional training preference. It requires a name, phone and privacy consent. After the database commits, the form displays the student's `COURSE-` reference. The form uses a hidden spam field, retry deduplication and rate limits of five new enquiries per normalized phone and 120 overall per hour. Contact or admissions staff can find enquiries by name or reference and filter by course, batch and status in **Enquiries**.

To allocate a seat, open a course enquiry, select the applicable batch and save **Admission confirmed**. The database checks capacity while locking the batch and records confirmation separately. Enquiries leave the seat count unchanged. Moving a confirmed enquiry to another status releases the seat and preserves the history. Closing or cancelling a batch retains earlier confirmations so administrators can follow up through **Enquiries**. Keep student details and internal notes within the authorized dashboard.

## Data and release checks

Apply `20261127000400_course_academy.sql` after the portfolio migration. It extends the existing course and enquiry records, preserves legacy course fields, and carries eligible saved schedules and syllabus entries into their new tables. Existing course content remains subject to its publication status. See the [database schema](DATABASE_SCHEMA.md) and [test instructions](TESTING.md).

Release depends on the approved course list, fees, dates, locations, syllabus, instructor profiles, training photos, student reviews and consent, certification wording, academy introduction, contact details and approved privacy wording. Demo fixtures are isolated in the development tests. Complete the staging Supabase checks with the approved business WhatsApp number before publishing.
