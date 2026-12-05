# Cloudinary staging migration report

Migrated 50 version-tagged demonstration images in `reenusri_staging`. MongoDB IDs, paths and content references were preserved. All 50 were uploaded as authenticated WebP assets to `reenusri/staging/{home,services,academy,gallery,packages,artists}`. Upload metadata and signed download SHA-256 were checked before each MongoDB record switched to Cloudinary.

Original GridFS files remain in `cms_files`. `npm run media:migrate:verify` confirmed all 50 assets and downloads; `npm run media:migrate:rollback` switches only seeded provider metadata back to GridFS.

Set `MEDIA_STORAGE_PROVIDER=cloudinary` and `CLOUDINARY_UPLOADS_ENABLED=true` in the staging Express process, with credentials in the staging secret store. These settings were used for the migration process; deployment configuration was not changed. No production records were targeted.

The existing authenticated proxy validates original byte length, so automatic transformation and format negotiation are not enabled. Uploaded sources are optimized WebP at 960×1200. Cloudinary `f_auto`/`q_auto` needs compatible authenticated transformations or eager variants and remains unconfigured.
