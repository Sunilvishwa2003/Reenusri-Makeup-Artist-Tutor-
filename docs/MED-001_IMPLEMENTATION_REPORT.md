# MED-001 — Cloudinary upload workflow

Status: **PARTIAL**

## Verified end-to-end workflow

The isolated test-only Cloudinary mode performs: administrator authorization, upload intent creation, signed authenticated Cloudinary request, direct browser upload, server-side provider metadata verification, MongoDB media record creation, private preview, content attachment, public delivery only after publication, reference removal, and provider deletion.

The browser test exercised generated JPEG, PNG, and WebP files, three-file queueing, per-file state, cancellation, retry, unsupported-type rejection, empty-file rejection, oversized-file rejection, authenticated delivery, and Cloudinary asset cleanup. Provider identifiers are application-owned, authenticated, and non-overwriting. The browser receives no API secret or private provider URL.

## Native API compatibility

The native `MongoCmsClient` supports media status, upload intent, signed uploads, claims, finalization, cancellation, expired-job cleanup, protected previews, and provider-aware delivery. CSP permits only `https://api.cloudinary.com` plus the configured CMS origin for upload connections.

## Remaining evidence gap

Corrupted/renamed binary input, progress timing under a slow network, simultaneous duplicate-finalization races, and intentional provider/database failure injection have not yet been executed through the actual Cloudinary dashboard flow. These prevent a COMPLETE result.
