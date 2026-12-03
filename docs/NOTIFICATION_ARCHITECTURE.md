# Notification architecture

In-app notifications remain in `notifications`. New booking/enquiry/course-enquiry intake also writes a transactionally consistent, idempotent `notification_outbox` document containing only event metadata, reference, recipient audience, state, and lease metadata. It contains no raw customer message, password, reset link, or provider secret.

Indexes enforce idempotency and efficient due/lease lookups. The current provider state is disabled; business records never roll back because a notification is unavailable.
