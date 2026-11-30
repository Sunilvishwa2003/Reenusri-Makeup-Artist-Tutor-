# Vercel setup

Use a client-owned Vercel Pro team or another approved commercial plan. For predominantly Chennai-area traffic, start with Mumbai `bom1` near the proposed Supabase region and verify the staging latency. Set the Next.js preset, repository root, Node.js 24, install `npm ci` and build `npm run build`. Leave the framework output directory at its default. Confirm execution limits cover the notification route's 60-second budget and the gallery validation workflow. Watch function duration, image optimization, bandwidth and spend from staging. [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Vercel regions](https://vercel.com/docs/regions)

1. Reconcile the Git histories and confirm repository access and the production branch with the owners. Connect the GitHub app only to the approved repository and scope. Leave automatic deployments disabled. Avoid any project-import action that immediately deploys until the target has approval.
2. Create the approved targets and set **Preview**, a custom **staging** environment and **Production** variables independently. Use separate database projects. Require Vercel authentication for preview and staging domains. Confirm an anonymous client receives access protection and an invited reviewer can open staging. Verify whether reviewer access requires an additional paid option before enabling it. [Deployment protection](https://vercel.com/docs/deployment-protection)
3. Link a clean, reviewed checkout to the approved team and project. Inspect the displayed team, project and target before using the deployment commands. On protected staging, verify login, uploads, UAT and `/api/health` against the staging project.

```bash
npx --yes vercel@68.0.0 login
npx --yes vercel@68.0.0 link
npx --yes vercel@68.0.0 deploy
npx --yes vercel@68.0.0 deploy --target staging
```

The deployment commands above require approval for the associated protected scope. Record the URLs emitted by Vercel and link test evidence in the release record.

After authorization to create a protected production candidate, configure matching production environment variables and turn off automatic domain assignment. Build from the approved production commit. Assign the public domain only after the final launch sign-off using the approved production candidate URL.

```bash
npx --yes vercel@68.0.0 deploy --prod --skip-domain
npx --yes vercel@68.0.0 promote APPROVED_PRODUCTION_CANDIDATE_URL
```

Use the candidate built with the production target variables. Verify the protected generated URL before aliasing. See [Vercel deploy](https://vercel.com/docs/cli/deploy) and [promotion](https://vercel.com/docs/deployments/promoting-a-deployment).
