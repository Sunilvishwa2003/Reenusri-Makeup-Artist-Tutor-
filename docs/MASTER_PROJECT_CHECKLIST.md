# Master project checklist — AUDIT-002

## RELEASE-005 acceptance update

- **Production-mode authentication:** VERIFIED once — isolated `next start` + Express + disposable MongoDB browser test passed 1/1 in 11.7 seconds. Login, invalid rejection, reload persistence, protected access, logout, and post-logout rejection were exercised through the UI.
- **Production authentication stability:** VERIFIED — the same journey passed 3/3 in 25.1 seconds with one worker and zero retries.
- **Booking and academy enquiry browser workflows:** VERIFIED — generated public submissions persisted in MongoDB and appeared in administrator booking/enquiry lists; 1/1 passed in 10.4 seconds.
- **Core server workflows:** VERIFIED (integration) — `npm.cmd run test:mongo` passed 22/22; one legacy browser case skipped. Booking/enquiry persistence and management rules, CMS publication, GridFS protection, and Express restart were covered.
- **Public/mobile acceptance:** INCOMPLETE — the attempted multi-viewport browser pass did not produce a conclusive Windows Playwright result. Do not mark it passing.
- **Release decision:** NO-GO pending final public-browser UAT, production infrastructure/HTTPS/Atlas readiness, approved client content, and closure or documented containment of FIX-AUTH-001.
- **RELEASE-007 public browser acceptance:** VERIFIED (reported 6/6 production-browser regression). Application is ready for staging deployment; public launch remains pending owner-controlled infrastructure and client approval.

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
