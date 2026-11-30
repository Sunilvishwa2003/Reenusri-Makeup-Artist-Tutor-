# Backup and recovery

These are proposed operating objectives pending client approval. Choose an encrypted backup destination outside the checkout and restrict restore access to named operators.

| Asset | Proposed cadence and retention |
| --- | --- |
| Database | Daily managed snapshots with the plan's retention. Record an additional checkpoint before each schema change. Review PITR and its cost if the business requires a shorter RPO. |
| Media | Daily encrypted, versioned copies of published and required draft objects. Keep an object manifest with sizes and verified checksums. Coordinate the media snapshot window with the database checkpoint. |
| Source and configuration | After approved changes, record the reviewed Git revision, migrations, nonsecret environment inventory, rollout instructions and DNS map. Keep a recoverable secret-store copy under separate access control. |

Propose a 24-hour recovery point objective, four-hour recovery time objective, and seven days of daily database recovery points. Approve separate encrypted archive retention with the client and align it with retention and deletion requirements. Measure restore time before accepting the objective. Supabase database backups contain Storage metadata. Copy object bytes through authorized Storage or the S3-compatible endpoint separately. [Supabase database backups](https://supabase.com/docs/guides/platform/backups) · [Supabase S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication)

## Database and media recovery

1. Verify access to a managed checkpoint and before-change object manifest. Record who can restore it. Prefer a supported restore into a new isolated project, using a synthetic staging backup for drills. Verify the target project, disable outbound messaging, restrict access and keep the old production project intact.
2. If an approved logical export is needed, use the verified CLI with secure output paths. Check which schemas and managed Auth records it exports. Use the platform migration guide when preserving managed Auth or Storage metadata.

```bash
npx --yes supabase@2.122.1 db dump --project-ref "$APPROVED_PROJECT_REF" --file "$SECURE_BACKUP_DIR/schema.sql"
npx --yes supabase@2.122.1 db dump --project-ref "$APPROVED_PROJECT_REF" --data-only --use-copy --file "$SECURE_BACKUP_DIR/data.sql"
```

3. Restore object bytes through the Storage API with original bucket and object paths. Review existing objects and use version history to resolve conflicts. Verify private access and signed media after restoration.
4. Check migrated schemas and policies, Auth membership, content, representative booking and enquiry records, media hashes and dry-run worker behavior. Record elapsed time, recovery point, signs of lost data and any follow-up work. Clear sensitive temporary exports from the authorized backup host after confirming durable storage and retention.

Never run a recovery drill over a live client database. See [Supabase restore and migration guidance](https://supabase.com/docs/guides/platform/migrating-within-supabase).

The local DEV-012 drill restored a synthetic booking and Storage metadata into a separate embedded PostgreSQL instance and rechecked anonymous access restrictions. A hosted drill with actual object bytes and Supabase Auth remains pending.
