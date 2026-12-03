# MED-003 — Cloudinary activation readiness

Status: **NOT READY FOR CLOUDINARY ACTIVATION**

## Isolated cutover evidence

The guarded test mode requires a generated `reenusri_test_*` MongoDB database on loopback and Node's test context. It enabled Cloudinary only for that fixture, uploaded generated image assets, persisted verified metadata, previewed drafts as an administrator, published media, checked seven viewport widths, detached and deleted assets, and confirmed Cloudinary cleanup.

A fresh Express instance using the normal GridFS configuration was then started against the same disposable database. It verified that:

- the reported provider was GridFS;
- newly begun uploads were GridFS jobs;
- existing authenticated Cloudinary media remained available when published;
- existing GridFS media remained accessible to an administrator.

The test process restored its environment and removed temporary files. No `.env.local` value was modified.

## Why activation remains blocked

Production activation needs approved deployment secrets, MongoDB/GridFS backup-and-restore evidence, monitoring, a staging run with real hosting origins, remaining failure-recovery tests, and release-owner approval. Keep:

```dotenv
MEDIA_STORAGE_PROVIDER=gridfs
CLOUDINARY_UPLOADS_ENABLED=false
```

until those gates are complete.
