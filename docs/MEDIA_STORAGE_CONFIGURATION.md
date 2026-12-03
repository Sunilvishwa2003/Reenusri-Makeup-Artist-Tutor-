# Media storage configuration

## Current release setting

The supported default is GridFS:

```dotenv
MEDIA_STORAGE_PROVIDER=gridfs
CLOUDINARY_UPLOADS_ENABLED=false
```

Cloudinary credentials alone never change the active storage provider. This prevents a deployed secret from silently changing where new client media is stored. These values are read when the Express process starts, so restart that service after any configuration change.

## Provider controls

| `MEDIA_STORAGE_PROVIDER` | `CLOUDINARY_UPLOADS_ENABLED` | Result |
| --- | --- | --- |
| `gridfs` | either value | New uploads use GridFS. Cloudinary credentials are ignored for upload selection. |
| `cloudinary` | `false` | New uploads are rejected with a safe administrator-facing message. Existing media stays available through its stored provider metadata. |
| `cloudinary` | `true` | New uploads use the authenticated Cloudinary path only when all three Cloudinary credentials pass format validation. |

Only the literal values `gridfs` and `cloudinary`, and the literal flags `true` and `false`, are accepted. Selecting enabled Cloudinary without valid credentials prevents the Express service from starting; it does not fall back implicitly to another provider.

## Controlled Cloudinary enablement

Cloudinary remains disabled for the current client release. A release owner may enable it only after the release gate is approved:

1. Store the Cloudinary cloud name, API key and API secret in the Express deployment secret manager. Never put the API secret in a `NEXT_PUBLIC_` variable, source file, ticket or screenshot.
2. Set `MEDIA_STORAGE_PROVIDER=cloudinary` and `CLOUDINARY_UPLOADS_ENABLED=true` in the same server-only deployment scope.
3. Restart Express, sign in to the CMS and confirm **Media storage** reports `Cloudinary` and `Uploads are available`.
4. Upload only a generated, non-client test image. Confirm metadata, private admin preview, published delivery, replacement/removal and provider deletion. Remove that test image.
5. Record the result, then obtain release-owner approval before accepting client uploads.

To roll back, set `MEDIA_STORAGE_PROVIDER=gridfs` and `CLOUDINARY_UPLOADS_ENABLED=false`, then restart Express. Existing GridFS and Cloudinary assets retain their recorded provider and use the existing controlled delivery route; no migration, deletion or automatic URL rewrite occurs.

## Interrupted uploads and rollback

Turning Cloudinary uploads off blocks both new intents and finalization of a previously issued Cloudinary intent. The job remains visible and is not falsely marked complete. After its expiry, use **Clear expired uploads** in the Gallery area (or the approved maintenance workflow) to reconcile it.

Cloudinary-backed jobs are only marked cancelled after Cloudinary confirms deletion (a missing generated asset is also safe). If credentials are unavailable or provider deletion fails, the job remains retriable rather than being marked clean and orphaning the provider asset. Restore the server-only credentials temporarily and retry reconciliation; do not delete client images manually to work around an unconfirmed cleanup.

## Administrator visibility

The CMS Overview displays the active provider and whether uploads are available. The Media Library, Gallery and record-editor upload panels repeat the status and disable file selection whenever the status cannot be verified or uploads are disabled. The endpoint is authenticated and reports configuration state only; it never returns a key, secret, signature or Cloudinary URL.

## Sprint 002 isolated verification

The guarded test fixture enabled Cloudinary without modifying `.env.local`, uploaded generated JPEG, PNG, and WebP images through the administrator UI, checked cancellation/retry and multi-file queueing, and cleaned the resulting assets. It then started a new GridFS-configured Express instance against the same disposable database. Published Cloudinary delivery and existing GridFS delivery remained available, while a newly created intent selected GridFS. This is isolated test evidence only, not approval to enable Cloudinary in a client environment.
