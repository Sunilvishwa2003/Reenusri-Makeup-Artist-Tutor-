# Production deployment checklist — AUDIT-002

- [ ] Complete CMS browser matrix and current GridFS/guarded Cloudinary browser runs.
- [ ] Separate staging and production MongoDB replica sets; verify backup and restore.
- [ ] Configure HTTPS, custom domain, secret manager, exact CORS origins and CSP.
- [ ] Deploy reviewed Next.js and Express versions together; verify `/api/health` and Express `/health`.
- [ ] Enable monitoring, alerting, log redaction and rollback process.
- [ ] Obtain client approval for all public copy, imagery, services, courses and testimonials.
- [ ] Keep Cloudinary/external notifications disabled unless separately approved and verified.
