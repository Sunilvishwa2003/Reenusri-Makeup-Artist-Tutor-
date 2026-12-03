# Password recovery

`/admin/forgot-password` accepts an administrator email and always returns a generic response. The Express API rate-limits requests, stores only a SHA-256 token hash in `password_reset_tokens`, expires the token after 30 minutes, invalidates earlier tokens for that administrator, and consumes it atomically. A successful reset changes the password and revokes all sessions.

Recovery email delivery is not active until a reviewed provider adapter is configured. Until then, use `npm run admin:reset-password` from a trusted terminal. Never log, store, or manually share raw recovery tokens.
