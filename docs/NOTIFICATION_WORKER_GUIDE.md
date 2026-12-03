# Notification worker guide

`backend/notification-outbox.ts` provides atomic due-job claiming and lease recovery primitives. `npm run start:notifications` starts the worker only when `NOTIFICATION_WORKER_ENABLED=true`. With providers disabled, jobs are durably marked `skipped` rather than sent.

An approved provider worker must resolve current record eligibility and consent at dispatch time, record a sanitized result, and use bounded retries. Do not enable external delivery until an approved adapter, templates, deployment process, and staged tests exist.
