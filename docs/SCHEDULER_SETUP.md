# Notification scheduler

The app exposes a protected POST at /api/cron/notifications. Use Supabase Cron with pg_net to call the deployed HTTPS application once per minute. The repository does not install a hosted job. Configure the scheduled task on the approved project. [Supabase Cron](https://supabase.com/modules/cron) · [Supabase pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)

1. Apply the notification migrations to the target project and verify the tested policies on staging.
2. Set `SUPABASE_SECRET_KEY` and a randomly generated `CRON_SECRET` of at least 32 characters in the server secret manager. Use `SUPABASE_SERVICE_ROLE_KEY` only for legacy project configuration. Use different credentials in each environment.
3. In Supabase Vault, store the approved full HTTPS worker URL as notification_endpoint and the shared bearer secret as notification_cron_secret. Enable Cron and pg_net on the selected Supabase project. Run the following scheduling statement after the values exist.

```sql
select cron.schedule('reenusri-notifications', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='notification_endpoint'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='notification_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$job$);
```

4. Check the Cron run history and HTTP result. An authenticated run returns aggregate claimed, finalized and error counts. Monitoring details stay in the admin delivery history.

## Modes

| NOTIFICATIONS_MODE | Behaviour |
| --- | --- |
| off | In-app and worker bookkeeping can run while provider sends remain disabled. This is the default. |
| mock | Local simulation only. Set an exact NOTIFICATION_TEST_EMAIL or international NOTIFICATION_TEST_WHATSAPP. Use NOTIFICATION_MOCK_RESULT for a temporary, permanent, or ambiguous response using transient, permanent, or unknown. |
| test | Dedicated staging or provider test account. Requires NOTIFICATIONS_ALLOW_TEST_SENDS=1 and an exact approved test destination. Create a fixture request for that address or number with consent. |
| live | Requires `DEPLOYMENT_ENV=production`, a production runtime and the matching Supabase project. Each external channel also requires the relevant settings, credentials, and customer consent. |

Each run claims up to five jobs with PostgreSQL row locks and a three-minute lease. Safe transient errors back off exponentially from one minute. The default attempt limit is three. Expired claims recover automatically if no attempt started. A started attempt with an uncertain outcome moves to **Unknown** for review. Jobs older than 24 hours are skipped, and reminders have a one-hour lateness window. Retention runs in bounded batches and applies to notification metadata.

Treat provider acceptance and delivery as distinct milestones when reviewing the staging results. Use a test environment and confirm that two independent worker requests do not claim the same job.

Supabase Cron is the proposed scheduler because the worker accepts POST. Use one scheduler per approved database. Check the scheduled run against the selected plan and the app's 60-second function limit. Cron polls in UTC each minute and the app computes reminders in the configured business timezone. Keep the job paused while provider approval is pending. Follow the [monitoring guide](MONITORING_GUIDE.md) for alert ownership.
