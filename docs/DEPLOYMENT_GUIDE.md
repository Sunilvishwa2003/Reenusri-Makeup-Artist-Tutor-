# DEV-012 deployment guide

For the Express and MongoDB release, follow the separate frontend and API instructions and check the updated launch approvals. The remainder of this guide records the earlier Supabase release plan. [MongoDB CMS deployment](MONGODB_CMS.md) · [Go-live checklist](GO_LIVE_CHECKLIST.md)

**Release decision pending.** The repository contains local deployment controls and runbooks. Use client-owned accounts and record the named approvers at each gate. Start with [production readiness](PRODUCTION_READINESS.md).

| Stage | Work and evidence |
| --- | --- |
| A · Repository | Verify the remote and reconcile divergent history through a reviewed change. See [CI and repository setup](CI_CD_GUIDE.md). |
| B · Configuration | Set distinct application and database targets. Check the [environment inventory](PRODUCTION_ENVIRONMENT.md). |
| C · Database | Validate the seven migrations and the draft-only production catalogue in an isolated environment. See [Supabase Cloud setup](SUPABASE_CLOUD_SETUP.md). |
| D–E · Hosting and domain | Prepare protected preview and staging deployments, hold production alias assignment, and configure the approved canonical domain and Auth callback. See [Vercel setup](VERCEL_SETUP.md) and [domain setup](DOMAIN_SETUP.md). |
| F · Communications | Publish with delivery off until the approved provider configuration is verified. See [email](EMAIL_SETUP.md), [WhatsApp](WHATSAPP_SETUP.md) and [scheduler](SCHEDULER_SETUP.md). |
| G · Operations | Verify [monitoring](MONITORING_GUIDE.md), [backups](BACKUP_RECOVERY.md) and [rollback](ROLLBACK_GUIDE.md). |
| H–J · Acceptance and release | Run [staging UAT](UAT_CHECKLIST.md), record the approvals and run the post-promotion checks in the [go-live checklist](GO_LIVE_CHECKLIST.md). |

## Planning estimate

Estimates in USD as reviewed on 28 November 2026. Confirm current billing in the client dashboards before approval.

| Item | Published starting price or estimate |
| --- | --- |
| Vercel Pro | $20/month base. Allow for usage, additional developer seats and any protection add-on needed for external reviewers. [Vercel pricing](https://vercel.com/pricing) |
| Supabase Pro | $25/month organization base with compute credit equivalent to one Micro project. Budget approximately $10/month per additional Micro project. [Supabase pricing](https://supabase.com/pricing) |
| Production hosting and database subtotal | Approximately $45/month for one Vercel Pro seat and one Supabase Pro Micro project. Approximately $65/month if two additional Micro databases are retained in the same paid organization for preview and staging. |
| Domain, email, WhatsApp and backups | Registrar quote and renewals, approved SMTP or Resend tier, Meta template rates and actual usage, storage copies and any backup add-ons are separate. [Resend pricing](https://resend.com/pricing?product=transactional) · [Meta platform pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) |

Record the approved plan, spend limits and applicable taxes. The estimates exclude one-time setup and metered overages.
# Cloudinary deployment requirement

Before enabling Cloudinary uploads, add `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` as environment secrets on both the Next.js and Express services. Rebuild and restart both services. Keep API credentials out of the public frontend environment. See [Cloudinary setup](CLOUDINARY_SETUP.md).

