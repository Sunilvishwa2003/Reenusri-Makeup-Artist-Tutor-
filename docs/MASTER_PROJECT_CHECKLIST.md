# Master project checklist — AUDIT-002

| Area | Status | Acceptance condition |
| --- | --- | --- |
| Public website | IMPLEMENTED | approved content and completed browser UAT |
| CMS/content APIs | IMPLEMENTED | complete browser matrix |
| Booking/enquiries | VERIFIED (integration) | browser/admin UAT |
| Media/GridFS | VERIFIED (isolated E2E) | current visual media-library regression remains required |
| Cloudinary | IMPLEMENTED | remain disabled until approved staged cutover |
| Authentication/recovery | VERIFIED (integration) | recovery delivery only after approved provider |
| Notifications/outbox | PARTIAL | worker retries, reminders, provider adapters |
| Deployment | NOT STARTED | staging, HTTPS, backup/restore, monitoring |

Independent Playwright infrastructure smoke, CMS request-level E2E and GridFS request-level E2E are VERIFIED. The application CMS responsive editor matrix and guarded Cloudinary provider journey remain blocked pending their dedicated fixtures and authorization.

Homepage editing and public synchronization are now VERIFIED in the isolated visual fixture. Other module lifecycle and responsive matrix work remains separate.
