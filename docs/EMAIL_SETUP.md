# Resend email setup

1. Add the approved sending domain to Resend and complete its DNS verification. Configure the actual approved sender address and display name. The template footer uses approved website contact details. [Resend domains](https://resend.com/docs/dashboard/domains/introduction)
2. Set the server environment values in the deployment secret manager. Keep the public Supabase variables separate from the notification worker’s private values.

| Setting | Purpose |
| --- | --- |
| RESEND_API_KEY | Server-side key for the outbound email API |
| EMAIL_FROM_ADDRESS | Approved address on the verified sender domain |
| EMAIL_FROM_NAME | Approved sender display name |
| RESEND_WEBHOOK_SECRET | Signing secret from the configured Resend webhook |

3. Register the app’s HTTPS /api/webhooks/resend endpoint and subscribe to sent, delivered, failed, bounced, and suppressed email events where available. The endpoint verifies the signature over the original request bytes and checks the signed timestamp before parsing. [Resend webhook verification](https://resend.com/changelog/managing-webhooks-via-api)
4. In **Notification settings**, use **Verify email** to check that Resend reports the configured domain as verified. The read check needs access to list domains. An API key restricted to sending may require an account permission change for the check. Provider status reflects this read check.
5. Review the templates and choose which events and active administrators should receive email. Enable email only when the approved domain, sender and templates are ready. Use an authorized staging test recipient for acceptance.

Email contains a branded HTML version and a plain-text alternative. Templates use escaped whitelisted variables and system fonts. Resend requests include a job-specific idempotency key. The worker records provider acceptance, then uses signed callbacks to update delivery. [Resend idempotency](https://resend.com/changelog/idempotency-keys)

Use a client-owned Resend account and verify its sender domain using only the records shown for that account. Preserve existing mail records. Configure Supabase Auth's custom SMTP separately for password recovery, even when the same approved provider is used. Keep external notification delivery off until the approved sender, template, webhook and test recipient produce recorded evidence. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
