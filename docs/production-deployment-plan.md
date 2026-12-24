# Production Deployment Automation Plan

This plan records the approved design and repository implementation for
backlog item 30. The hosted configuration and first automated release were
verified as described below.

## Approved Decisions

- Start production releases only through a manually dispatched GitHub Actions
  workflow. Do not deploy automatically on every push to `main`.
- Accept a full release commit SHA, require an explicit production confirmation,
  prove that the commit belongs to `main`, and require its latest `checks` run
  to have completed successfully.
- Apply the selected commit's production migrations and deploy that same commit
  in one serialized release workflow.
- Use a workspace-scoped Render API key with only `Deploys: Run` permission.
  Store the key in the protected GitHub `production` environment and store the
  two Render service IDs there as non-secret variables.
- Deploy the backend first, verify its direct health endpoint, then deploy the
  frontend and verify the frontend `/api/health` rewrite.
- Stop on every migration, deployment, or smoke-check failure. Do not
  automatically roll back either application service or the database.
- Keep item 30 smoke checks unauthenticated and non-mutating. Authenticated
  workflows and user-isolation checks are covered by the completed
  [production verification](backlog.md#31-verify-the-production-deployment).

## Release Workflow

The `.github/workflows/release-production.yml` workflow is the only supported
production release path. It accepts `release_commit` and a confirmation of
`RELEASE PRODUCTION`, then performs these phases:

1. Check out `main` without making production secrets available.
2. Validate the confirmation and full lowercase commit SHA.
3. Prove that the commit is an ancestor of `origin/main`.
4. Query the commit's GitHub check runs and require the latest run named
   `checks` to have conclusion `success`.
5. Enter the protected `production` environment and check out the selected
   commit.
6. Install the repository's pinned Node.js and pnpm versions and locked
   dependencies.
7. Run `pnpm db:migrate:hosted` with only `MIGRATION_DATABASE_URL`.
8. Trigger a commit-pinned backend deploy through the Render API, poll that
   deploy until it is live, and check the direct backend `/health` endpoint.
9. Trigger and poll the frontend deploy for the same commit, then check
   `/api/health` through the frontend rewrite.
10. Write a sanitized success or failure summary without printing credentials
    or application data.

The workflow uses `contents: read` and `checks: read` permissions. A single
`production-release` concurrency group queues overlapping dispatches and never
cancels a release already in progress. Render automatic deployment remains off
in the Blueprint and in both live services.

## Protected Configuration

Configure these values in the existing GitHub environment named `production`:

| Name                         | Type                 | Purpose                                  |
| ---------------------------- | -------------------- | ---------------------------------------- |
| `MIGRATION_DATABASE_URL`     | Environment secret   | Direct TLS Neon owner connection         |
| `RENDER_API_KEY`             | Environment secret   | Workspace-scoped key with `Deploys: Run` |
| `RENDER_BACKEND_SERVICE_ID`  | Environment variable | Render ID for `ai-study-tool-api`        |
| `RENDER_FRONTEND_SERVICE_ID` | Environment variable | Render ID for `ai-study-tool`            |

Start from no Render API permissions and grant only `Deploys: Run`. That level
can trigger deployments and read their status without allowing service
configuration changes or access to Render environment values. Do not use a
classic account-wide key, place the key in repository secrets, or record it in
workflow output.

## Failure and Retry Rules

- A failed validation or CI gate never enters the production environment.
- A failed migration stops before Render receives a deployment request.
- A failed Render build or update stops before the next service is deployed.
- A failed direct backend health check prevents the frontend deployment.
- A failed frontend deploy or rewrite health check leaves the workflow failed
  and requires operator review.
- Rerun only after identifying the failed phase. Drizzle safely leaves already
  applied migrations recorded, but application compatibility must still be
  reviewed before retrying or rolling back.

Render normally keeps the prior successful service live when a new deploy
fails. If a new deploy becomes live but its smoke check fails, do not assume an
automatic rollback is safe. A Render rollback changes application artifacts
but does not reverse a Neon migration. Roll back only when the prior application
is compatible with the migrated schema; otherwise prefer a forward fix.

## Initial Hosted Setup and Verification

The project owner must complete these external steps after the workflow is on
`main`:

1. Create the scoped Render deployment key and add the protected values listed
   above without sharing their contents.
2. Confirm automatic deployment remains disabled for both Render services.
3. Wait for the merged release commit's `checks` job to succeed.
4. Dispatch **Release production** with that full commit SHA and the exact
   confirmation.
5. Confirm the migration step, both commit-pinned Render deployments, the
   direct backend health check, and the frontend rewrite health check succeed.
6. Record only the commit SHA, workflow run URL, date, deploy results, and
   health results.

## Implementation and Verification Status

Repository implementation was merged to `main` on December 23, 2026, at
commit
`b72db087ee5d875fd77025c7637f804f51e7a874592f0abdac8b5e92f4dc8a51`.
The commit's required `checks` job succeeded before the manually dispatched
[production release](https://github.com/JackLockhart04/ai-study-tool/actions/runs/51263265776).

The release workflow verified the complete automated path:

- release confirmation, `main` ancestry, and the required CI gate passed;
- the protected production migration completed successfully;
- the commit-pinned backend deployment became live and direct health passed;
- the commit-pinned frontend deployment became live and the `/api/health`
  rewrite passed; and
- the sanitized success summary completed while the failure-reporting step was
  correctly skipped.

Both jobs and every required step completed successfully without exposing a
secret in the recorded workflow results. This completes backlog item 30.
