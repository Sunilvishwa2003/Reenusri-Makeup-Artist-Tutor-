# Independent E2E testing

Run the infrastructure smoke test:

```powershell
npm run test:e2e:smoke
```

Reports persist under `.artifacts/e2e/`: `results.json`, HTML report, lifecycle artifacts, failure screenshots and traces. The test is independent of application servers and credentials.

The old combined browser test now accepts `MONGO_TEST_FRONTEND_PORT` in addition to its MongoDB/backend port settings. Do not report its browser coverage as passing until it produces a final Playwright result.

`test:e2e:cms`, `test:e2e:gridfs`, and `test:e2e:cloudinary` currently report explicit skipped placeholders, not passes. They are visible reminders that the application fixtures still need migration; they no longer fail as an empty test selection.
