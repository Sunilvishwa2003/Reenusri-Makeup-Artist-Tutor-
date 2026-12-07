# Administrator dashboard

The protected dashboard starts at `/admin/login`. Its sidebar provides CMS content, media, bookings, calendar, availability, enquiries, notifications, settings and profile management. Customer records are private; public records must satisfy publication rules.

See `CMS_WORKFLOW_TEST_MATRIX.md` and `MASTER_PROJECT_DOCUMENTATION.md` for the current verification boundary and test results.

Administrator recovery is requested from `/admin/forgot-password`. A recovery request is generic by design and email delivery is not enabled until a provider is approved; use the trusted reset CLI when delivery is unavailable.
