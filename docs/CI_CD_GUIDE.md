# Git and continuous integration

## Repository inspection

On 28 November 2026 the local branch was `main` at `c983c1d`, with earlier DEV changes in an uncommitted working tree. The configured GitHub origin was `Sunilvishwa2003/Reenusri-Makeup-Artist-Tutor-`. A read-only remote query confirmed `origin/main` at `cb76e42`. The known histories were two commits ahead locally and one commit ahead remotely, and local `main` lacked an upstream. Confirm that the client intends this repository and review both histories before publishing a branch.

Preserve the local work and the remote commit. Have an authorized contributor save the approved source on a review branch, compare both trees and reconcile them through a reviewed integration. Record the agreed commit and branch before connecting Vercel. Enable repository security controls and limit repository administration to named owners.

## Checks

[The CI workflow](../.github/workflows/ci.yml) runs for pull requests, pushes to `main` and explicit dispatch. The quality job uses Node 24, a locked install, lint, route types, unit and database checks and a production build. The browser job installs Chromium, Firefox and WebKit on Ubuntu and builds a disposable local app with synthetic PostgreSQL, Auth and Storage fixtures. Both jobs use read-only repository permission and receive no deployment or production database credentials.

Once the approved workflow is on GitHub, make **Quality and database** and **Production browser fixtures** required checks on the approved production branch. Require review, including review of workflow and migration changes. Restrict direct pushes and disallow force pushes. If the production branch name changes, update the workflow and Vercel branch tracking together. [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

[Vercel Git configuration](../vercel.json) leaves deployments manually gated even after the GitHub app is connected. CI records build and test results only. External launch approvals remain in the [go-live checklist](GO_LIVE_CHECKLIST.md).
