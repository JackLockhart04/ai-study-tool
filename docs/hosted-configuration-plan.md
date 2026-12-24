# Hosted Configuration and Packaging Plan

This plan records the completed decisions, implementation, and deployment
evidence for backlog item 28. The reproducible Render packaging and first
commit-pinned deployment are complete without adding the migration automation
tracked by item 29 or the deployment automation tracked by item 30.

## Approved Decisions

- Define both Render services in a repository-root `render.yaml` Blueprint so
  the hosted topology, builds, routes, health check, and non-secret settings
  are reviewable and reproducible.
- Name the frontend static site `ai-study-tool` and the backend web service
  `ai-study-tool-api`. Render assigned provider URLs
  `https://ai-study-tool-8u71.onrender.com` and
  `https://ai-study-tool-api-hvwr.onrender.com`.
- Build the backend with Render's Git-backed Docker runtime using the existing
  `apps/server/Dockerfile` and the repository root as its Docker build context.
  Do not add a container registry or a separately published image.
- Deploy a specific full Git commit SHA for the item 28 release. Keep Render
  automatic deployment disabled. Backlog item 30 subsequently added the
  manually dispatched, CI-gated release workflow documented in the
  [production deployment plan](production-deployment-plan.md).
- Keep browser API traffic same-origin. The frontend calls `/api`, and the
  static site rewrites `/api/*` to the public backend while removing the
  `/api` prefix. The API rewrite must appear before the React single-page
  application fallback.
- Keep all provider credentials and application secrets in Render's protected
  environment settings. Secret values must not be committed, placed in the
  Blueprint, included in frontend variables, passed to Docker build
  instructions, or copied into deployment documentation.
- The repository implementation, local verification, and deployment
  documentation are agent-owned. The project owner will connect Render to
  GitHub, enter hosted values in the Render Dashboard, and perform the
  documented dashboard steps. No repository changes will be pushed without a
  separate instruction from the owner.

Render added unique suffixes to both service hostnames during provisioning.
Keep the exact assigned URLs synchronized across the frontend API rewrite,
Clerk authorized-party configuration, and deployment documentation. If either
hostname changes later, update all three together before redeploying.

## Render Blueprint Shape

The Blueprint will define two services from the same Git repository:

### Frontend static site

- Name: `ai-study-tool`
- Runtime: Render static site
- Build command: install the locked workspace dependencies and build the web
  package with the pinned pnpm version
- Publish directory: `apps/web/dist`
- API route: rewrite `/api/*` to
  `https://ai-study-tool-api-hvwr.onrender.com/*`
- SPA route: rewrite `/*` to `/index.html` after the API route
- Automatic deployment: off for item 28

### Backend web service

- Name: `ai-study-tool-api`
- Runtime: Docker
- Region: Virginia
- Plan: free
- Dockerfile: `apps/server/Dockerfile`
- Docker build context: repository root
- Health check: `/health`
- Start command: the Dockerfile's existing command
- Port: the `PORT` value supplied by Render, bound on `0.0.0.0`
- Automatic deployment: off for item 28

The Docker image will record Render's source commit as an OCI revision label so
the running artifact can be traced back to the full Git SHA without copying
runtime secrets into image layers.

## Configuration Inventory

Only variables prefixed with `VITE_` are exposed to the frontend build. They
are public configuration, never secrets, and changing one requires rebuilding
the static site.

| Frontend build variable      | Hosted value or source                  | Classification                         |
| ---------------------------- | --------------------------------------- | -------------------------------------- |
| `VITE_API_URL`               | `/api`                                  | Non-secret, fixed in Blueprint         |
| `VITE_AUTH_MODE`             | `clerk`                                 | Non-secret, fixed in Blueprint         |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk development instance (`pk_test_`) | Public but instance-specific Dashboard |
| `VITE_DEVELOPMENT_USER_ID`   | Must be absent                          | Development-only, forbidden in build   |
| `VITE_PROXY_TARGET`          | Must be absent                          | Local-development only                 |

The backend receives the following values only at runtime. Render may make
service environment variables available as Docker build arguments, so the
Dockerfile must not declare or consume build arguments with these secret
names.

| Backend runtime variable      | Hosted value or source                      | Classification                 |
| ----------------------------- | ------------------------------------------- | ------------------------------ |
| `NODE_ENV`                    | `production` from the image                 | Non-secret                     |
| `AUTH_MODE`                   | `clerk`                                     | Non-secret, fixed in Blueprint |
| `HOST`                        | `0.0.0.0` from the image                    | Non-secret                     |
| `PORT`                        | Supplied by Render                          | Platform-managed               |
| `DATABASE_URL`                | Pooled Neon `app_runtime` connection string | Secret                         |
| `ATTACHMENT_STORAGE_PROVIDER` | `s3`                                        | Non-secret, fixed in Blueprint |
| `ATTACHMENT_STORAGE_BUCKET`   | `attachments`                               | Non-secret, fixed in Blueprint |
| `ATTACHMENT_MAX_SIZE_BYTES`   | `26214400`                                  | Non-secret, fixed in Blueprint |
| `AWS_ENDPOINT_URL_S3`         | Neon production branch storage endpoint     | Non-secret hosted setting      |
| `AWS_REGION`                  | `us-east-1`                                 | Non-secret, fixed in Blueprint |
| `AWS_ACCESS_KEY_ID`           | Neon Object Storage credential ID           | Secret                         |
| `AWS_SECRET_ACCESS_KEY`       | Neon Object Storage credential secret       | Secret                         |
| `CLERK_PUBLISHABLE_KEY`       | Clerk development instance (`pk_test_`)     | Public but runtime-only        |
| `CLERK_SECRET_KEY`            | Clerk development instance (`sk_test_`)     | Secret                         |
| `CLERK_AUTHORIZED_PARTIES`    | `https://ai-study-tool-8u71.onrender.com`   | Non-secret, fixed in Blueprint |
| `ATTACHMENT_STORAGE_PATH`     | Must be absent                              | Local-development only         |

The development PostgreSQL username, password, database URL, seeded user IDs,
and seed entry point must not be present in the frontend artifact or production
image. The server can retain its compiled local-storage implementation for
development portability, but production configuration rejects that provider
and must not supply a local attachment path.

## Implementation and Verification Sequence

1. Harden frontend production configuration so Clerk and the same-origin API
   path are required and development identity configuration cannot enter the
   production bundle.
2. Exclude the development seed entry point and its fixed users from the
   production backend artifact while preserving the local seed command.
3. Add focused configuration tests for production authentication, S3 storage,
   authorized parties, and frontend build settings.
4. Add the Render Blueprint and make the Docker image traceable to the source
   commit.
5. Build the frontend in production mode and scan its output for development
   IDs, local endpoints, and secret canaries.
6. Build the backend image with a known commit SHA, verify its revision label,
   and inspect its filesystem for the seed module, development identities,
   local database credentials, and secret canaries.
7. Run `pnpm verify` and a clean Docker build.
8. Commit the verified packaging. Do not push until the owner requests it.
9. After the changes are reviewed, merged to `main`, and available on GitHub,
   the owner connects Render to the repository, creates or syncs the Blueprint,
   and enters each Dashboard value without sharing secret values in chat or
   committing them.
10. Deploy the same full commit SHA to both services and record that SHA in the
    verification notes.
11. Confirm that the frontend publishes, the backend binds to Render's port,
    and `https://ai-study-tool-api-hvwr.onrender.com/health` returns a successful
    health response through Render's public routing layer.
12. Mark item 28 complete only after the local artifact checks and hosted
    commit-pinned health check pass.

## Deployment Verification

The first commit-pinned Render deployment was verified on December 20, 2026:

- frontend: `https://ai-study-tool-8u71.onrender.com`;
- backend: `https://ai-study-tool-api-hvwr.onrender.com`;
- shared deployed commit:
  `ef4fb70a31f586fd00a112c7e14b7a525ad1a7fe61c9443cb12828b134eb9e87`;
- the frontend returned `200 OK`;
- the direct backend `/health` request returned `200 OK` with
  `{"status":"ok"}`;
- the frontend `/api/health` rewrite returned the same successful response; and
- automatic deployment remained disabled for both services.

The project owner subsequently completed the manual production checks in
[backlog item 31](backlog.md#31-verify-the-production-deployment), including
authenticated rewrites, hosted Clerk flows, attachment workflows, cross-user
isolation, and persistence across a backend restart or replacement.

## Render Dashboard Procedure

The project owner used the following procedure for the first deployment. Repeat
it when recreating the services or validating later packaging changes:

1. Confirm the Render account has no payment method and connect the GitHub
   repository with only the required repository access.
2. Create a Blueprint from the repository's root `render.yaml` on `main` and
   note the full commit SHA that `main` points to.
3. Confirm that Render proposes exactly the `ai-study-tool` static site and
   `ai-study-tool-api` free Virginia web service. Stop if either name is
   unavailable or Render proposes additional resources.
4. Enter every Dashboard-managed frontend and backend value from the inventory
   above. Use the existing Clerk development-instance values for production and
   the already provisioned Neon production branch and Object Storage
   credential. The application runtime remains production even though
   the Clerk keys begin with `pk_test_` and `sk_test_`.
5. Review the static routes in order: the API rewrite first and the SPA
   fallback second.
6. Keep automatic deployment off. Confirm the initial Blueprint deployment
   uses the recorded commit. If it does not, use **Manual Deploy > Deploy a
   specific commit** for both services and select the same full SHA.
7. Confirm the backend deployment log identifies the expected commit, the
   service becomes healthy, and the public `/health` request succeeds.
8. Record only service URLs, the deployed commit SHA, dates, and pass/fail
   results. Never record secret values.

## Secret Rotation and Recovery Rules

- Create a replacement credential before revoking the active credential when
  the provider supports overlap.
- Update the affected Render environment value, rebuild or redeploy as needed,
  verify health and the relevant workflow, and only then revoke the old value.
- Rotating `VITE_CLERK_PUBLISHABLE_KEY` requires rebuilding the static site.
  Rotating backend-only values requires redeploying the backend.
- For Neon Object Storage, create a replacement branch-scoped credential with
  only `storage:read` and `storage:write`, update both AWS credential values,
  verify an authorized attachment operation, and revoke the old credential.
- For the Neon database, create or reset the scoped `app_runtime` credential,
  replace `DATABASE_URL`, redeploy, verify `/health`, and revoke the old
  application credential. Keep the direct owner connection only in the
  protected GitHub migration environment described by the
  [database migration plan](database-migration-release-plan.md).
- For Clerk, replace the secret key in the backend and redeploy before revoking
  the old key. If the publishable key changes, update both frontend and backend
  values and rebuild both services.
- If a controlled domain with manageable DNS becomes available, a Clerk
  production instance may replace the development instance. Configure the
  domain first, then replace both services' Clerk values with the production
  instance's `pk_live_` and `sk_live_` keys, update
  `CLERK_AUTHORIZED_PARTIES`, and repeat the hosted authentication checks.
  Production-instance users are separate and must be invited or migrated.
- Lost secret values are not recovered from Git, documentation, logs, or image
  layers. Generate a replacement at the provider and follow the corresponding
  rotation procedure.
