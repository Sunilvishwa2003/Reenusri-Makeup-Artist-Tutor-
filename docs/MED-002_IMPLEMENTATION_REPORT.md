# MED-002 — media integrity, deletion, and recovery

Status: **PARTIAL**

## Implemented safeguards

- Centralized direct media-reference registry for public delivery and deletion protection.
- Media lifecycle states: active, deletion pending, deletion failed, and deleted.
- Atomic reservation before provider deletion; new references to pending/failed/deleted assets are rejected.
- GridFS and Cloudinary deletion confirmation before final tombstoning.
- Retryable failed deletion state and idempotent repeated delete requests.
- Detach versus permanently delete is explicit in the CMS.
- Media Library shows provider, dimensions, size, lifecycle state, usage count, search/filter controls, single deletion, and bulk deletion with confirmation/per-item results.
- Expired upload cleanup preserves Cloudinary jobs until the provider confirms deletion.

## Verified

The isolated suite verifies shared GridFS assets cannot be deleted, stale deletion reservations can be retried, one-use upload grants work, private draft access is blocked, published access is revoked after reference removal, and generated Cloudinary assets are removed only after references are detached.

## Remaining evidence gap

No automatic production orphan cleaner exists. A dry-run orphan inventory, injected provider deletion failure, MongoDB failure after provider deletion, Express restart mid-operation, and concurrent delete/reference-creation tests remain outstanding. Bulk deletion uses the proven single-item lifecycle sequentially but lacks a dedicated browser test. These gaps prevent a COMPLETE result.
