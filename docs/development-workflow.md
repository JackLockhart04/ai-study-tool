# Development Workflow

## Approach

The project will be developed locally using a cloud-ready architecture. Local development will remain the primary workflow because it provides fast feedback, direct access to logs and data, and does not depend on internet access or free-tier service availability.

The cloud will be treated as a deployment target rather than the main development environment. A small cloud deployment will be created early and updated regularly to verify that the application remains portable.

## Local Development

The local environment will include:

- The React frontend running through Vite.
- The backend running in its Docker container.
- PostgreSQL running through Docker Compose.
- Persistent local storage for application data and attachments.
- Seeded development users and data where useful.
- Unit, integration, and end-to-end tests running locally.

The goal is for the required services to be started together with a small number of commands while preserving data between restarts.

The current notes workflow supports editable manual notes and read-only attachment notes. Each uploaded file is a standalone note rather than a child of a manual note. Uploaded contents use configurable local storage or a Docker volume, while note and file metadata are stored in PostgreSQL. File contents must survive backend container rebuilds and restarts.

Manual-note bodies store directional links as `[[note:<id>]]` plain-text tokens. The note picker may target any manual or attachment note owned by the current user, including notes in another collection. The backend rejects references to another user's existing notes. Display rendering resolves each current target title at read time, so renames do not rewrite source notes, and shows `Deleted note` when the target no longer exists. Backlinks and rich-text link objects are not part of the current workflow.

### Prerequisites

- Git.
- Node.js `24.20.0`, as recorded in `.node-version`.
- pnpm `9.4.0`, as recorded in `package.json`.
- Docker Desktop or another Docker installation with Docker Compose v2.

Confirm that `node --version`, `pnpm --version`, `docker --version`, and
`docker compose version` are available before continuing. On a new machine,
Corepack can install the pinned pnpm version:

```text
corepack enable
corepack prepare pnpm@9.4.0 --activate
```

### First-time setup

From a new checkout at the repository root, install exactly the dependencies in
the lockfile:

```text
pnpm install --frozen-lockfile
```

The local commands create `.env` from `.env.example` if it does not exist. They
never overwrite an existing file and load it for every child process, so no
shell-specific environment import is required. The example contains no secrets.
Change `SERVER_PORT` or `POSTGRES_PORT` if a default port is occupied; dependent
URLs use those values automatically. Do not commit `.env`.

### Agent workflow

The supported agent path is intentionally short and idempotent. Prepare the
database and backend, then start the frontend in a long-running terminal:

```text
pnpm local:up
pnpm web:dev
```

`pnpm local:up` performs these steps in order:

1. Verifies the pinned Node.js and pnpm versions and that Docker Compose works.
2. Creates `.env` if it is missing.
3. Starts PostgreSQL and waits for it to be healthy.
4. Applies all migrations and repeatably seeds the development users.
5. Builds and starts the backend, then waits for its health check.

Rerunning the command is safe. Agents should inspect the current state with:

```text
pnpm local:status
```

The status command returns JSON containing the PostgreSQL and backend states,
the backend health result, and the health URL.

### Start the application

The normal startup commands are:

```text
pnpm local:up
pnpm web:dev
```

The web application is available at `http://127.0.0.1:5173`, and the backend
health endpoint is at `http://127.0.0.1:3000/health`. The frontend uses the first
seeded development user by default. `pnpm db:seed` is repeatable and can be run
again without duplicating users.

#### Local Clerk integration mode

The seeded development identity remains the default and does not require Clerk.
To exercise hosted authentication locally, first configure a Clerk development
instance, then set these values in the uncommitted root `.env`:

```text
AUTH_MODE=clerk
CLERK_PUBLISHABLE_KEY=<development publishable key>
CLERK_SECRET_KEY=<development secret key>
CLERK_AUTHORIZED_PARTIES=http://127.0.0.1:5173
VITE_AUTH_MODE=clerk
VITE_CLERK_PUBLISHABLE_KEY=<development publishable key>
```

Configure Clerk for Invite-only access with email one-time-code sign-in. Create
and revoke invitations in the Clerk Dashboard; the application does not
maintain a second email allowlist or invitation store. Restart both
`pnpm local:up` and `pnpm web:dev` after changing modes. Clerk secrets belong
only in backend runtime configuration; never prefix the secret key with `VITE_`
or commit it.

Stop the frontend with Ctrl+C. Stop the containers without deleting application
data or uploaded files:

```text
pnpm local:down
```

Running `pnpm local:up` again reuses the named PostgreSQL and attachment volumes.
Use `pnpm local:reset` only when you intentionally want to delete all local
application data and uploaded files. The reset command is destructive and does
not run as part of setup, startup, testing, or verification.

### Migrations and seeding

After pulling a change that adds a migration, run `pnpm local:setup`. It starts
PostgreSQL, applies migrations, and ensures the development identities exist.
Create new migrations with `pnpm db:generate` only after changing the Drizzle
schema, and review generated SQL before committing it.

Migration `0005_lame_blackheart.sql` replaces the earlier child-attachment
model with first-class manual and attachment notes and adds collections. It is
intended for a clean local database and does not backfill existing development
notes. If a local database contains data from the earlier model, run
`pnpm local:reset` and then `pnpm local:up`; the reset permanently removes the
local database and uploaded files. A fresh checkout needs only `pnpm local:up`.

### Checks and tests

With the local database prepared by `pnpm local:setup`, run the same workspace
checks used by CI:

```text
pnpm verify
```

This runs formatting, linting, type checking, unit and integration tests, and
the build in order. It loads `.env` automatically. The test suite uses a
temporary attachment directory and cleans it up. It uses the configured
PostgreSQL database, while individual integration cases isolate their records.

### End-to-End Testing

Run the browser workflow from the repository root:

```text
pnpm exec playwright install chromium
pnpm test:e2e
```

Docker must be running. Playwright starts the Vite frontend and creates an
isolated Docker Compose project for the backend, PostgreSQL, and attachment
storage. Its project name and ports are derived from the checkout path, allowing
agents in different worktrees to run E2E tests concurrently. The test applies
migrations, seeds development users, and removes its containers and volumes when
the run finishes. It does not use or delete the normal development Compose
project's data. The workflow explicitly uses development authentication and
local attachment storage even when the root `.env` selects Clerk or S3.
`E2E_RUN_ID`, `E2E_WEB_PORT`, `E2E_SERVER_PORT`, and `E2E_POSTGRES_PORT` can
override the derived values when needed.

The initial Chromium workflow verifies backend health, manual-note creation, standalone attachment-note upload, and authorized download. CI installs Chromium and runs the same command after the unit, integration, and build checks.

### Foundation workflow verification

Backlog item 17 was verified from a clean detached checkout on December 14,
2026. The checkout used Node.js `24.20.0`, pnpm `9.4.0`, Docker `29.8.0`, and
Docker Compose `5.5.1`. Configuration began by copying `.env.example`; only the
isolated verification ports were changed.

The verification used Compose project `ai-study-tool-item17`, backend port
`3200`, PostgreSQL port `56432`, and project-scoped PostgreSQL and attachment
volumes. Migrations completed, and the repeatable seed command reported two
development users on both runs. The health endpoint returned `{"status":"ok"}`.

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`
all passed; Vitest reported 9 passing files and 78 passing tests. The Playwright
workflow also passed and removed its separate test containers and volumes.

For persistence verification, a note and PDF attachment were created through
the API. The note and attachment metadata remained after restarting both
services. The backend image was then rebuilt and its container force-recreated;
the downloaded attachment's SHA-256 remained
`A580A4A92EF8D5C28BA07D43410BD8BDD0EA470461593DC7E5FBB354174098B9`.
Only the isolated verification containers, network, and volumes were removed
afterward.

### MCP Development

MCP tools will be developed and tested against the local backend first. Local tests should cover tool behavior, authentication boundaries, and isolation between seeded users.

When testing with a web-based AI client, a secure temporary tunnel may be used to provide an HTTPS address for the local MCP endpoint. Student data must never be exposed through an unauthenticated tunnel.

## Cloud Readiness

The application will follow these rules from the beginning:

- Configuration will be supplied through environment variables rather than hard-coded local values.
- PostgreSQL will be used in both local and hosted environments.
- Database changes will be managed through versioned migrations.
- Important data will not be stored inside the backend container.
- The same backend image tested locally will be deployed to the cloud.
- Frontend, backend, database, and storage locations will be configurable.
- Backend operations will be designed around an authenticated user so multi-user data isolation can be added without restructuring the application.

### Hosted attachment storage

Local development and automated tests continue to use persistent local file
storage. The hosted backend selects an S3-compatible provider and must not use
its ephemeral filesystem for durable attachment content. Production storage is
configured with these runtime values:

```text
ATTACHMENT_STORAGE_PROVIDER=s3
ATTACHMENT_STORAGE_BUCKET=attachments
AWS_ENDPOINT_URL_S3=<Neon branch storage endpoint>
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=<Neon credential token ID>
AWS_SECRET_ACCESS_KEY=<Neon credential S3 secret>
```

The Neon project named `ai-study-tool` is provisioned in AWS US East
(N. Virginia). Its `production` branch has a private `attachments` bucket and a
branch-scoped Object Storage credential with `storage:read` and `storage:write`
scopes. Store the access key and secret only in protected backend runtime
configuration. The backend passes all values explicitly to the S3 client and
uses path-style addressing required by Neon Object Storage.

The repository-local Neon context is intentionally ignored by Git. After
installing and authenticating the Neon CLI, link a checkout without replacing
its local `.env`:

```text
neon link --project-id bold-glade-51226298 --branch production --no-env-pull --no-config -y
```

Attachment browser viewing and download remain backend-proxied. To verify hosted
persistence, upload a non-sensitive supported file, restart or replace the
backend, and confirm that browser viewing and download still return the same content.
This verification does not create a backup or recovery guarantee for the
production deployment.

The initial storage verification completed on December 18, 2026, against the
`ai-study-tool` project's `production` branch. The private `attachments` bucket
and its branch-scoped credential were limited to `storage:read` and
`storage:write`. A PDF uploaded through the backend API used a server-generated
`attachments/<uuid>` key, downloaded with the same SHA-256 hash before and
after the local backend container was replaced, and was removed when its note
was deleted. The bucket was empty after cleanup.

## Hosted Deployment Status

The Neon project, private attachment bucket, Render frontend, and Render backend
are provisioned. Both Render services were deployed from commit
`ef4fb70a31f586fd00a112c7e14b7a525ad1a7fe61c9443cb12828b134eb9e87` on
December 20, 2026. The frontend, direct backend health endpoint, and frontend
health rewrite returned successful public responses. Backlog items 29 through
31 record migration safety, deployment automation, and manual production
verification.

Backlog item 29 established the manual workflow and separate `app_runtime` and
migration credentials defined in the
[database migration and release safety plan](database-migration-release-plan.md).
Do not put the direct migration connection in Render or run migrations from
the application container. The first production migration completed
successfully on December 22, 2026. Afterward, the Render backend was redeployed
with the pooled `app_runtime` credential and successfully performed a
database-backed application operation.

Backlog item 30 incorporates that migration gate into the manually dispatched
workflow defined in `.github/workflows/release-production.yml`. The workflow
requires a full commit on `main` with a successful `checks` run, migrates that
commit, deploys the backend and verifies direct health, then deploys the
frontend and verifies the `/api/health` rewrite. See the
[production deployment automation plan](production-deployment-plan.md) for
protected configuration, failure behavior, and rollback limits.

The first complete automated release succeeded on December 23, 2026, for
merged commit
`b72db087ee5d875fd77025c7637f804f51e7a874592f0abdac8b5e92f4dc8a51`.
The workflow verified the required CI gate, production migration, sequential
backend and frontend deployments, direct backend health, and the frontend API
rewrite.

### Verify production

The project owner manually verified the live production deployment and
reported that all [item 31 checks](backlog.md#31-verify-the-production-deployment)
passed. Those checks cover public routing, hosted Clerk authentication, note
and collection workflows, two-user isolation, persistence across a backend
restart or replacement, and application logs.

Use the item 31 checklist for repeat hosted smoke tests. Start with the public
frontend, direct backend `/health`, and frontend `/api/health` from outside
Render. Use two authorized test identities and non-sensitive fixtures for
authenticated workflow and isolation checks. For a persistence check, keep a
test note and attachment through a backend restart or replacement, then
retrieve the note and compare the downloaded attachment with the original.
Remove test content when finished and record the release commit, date, and
sanitized pass or fail results. Keep credentials, session data, and email codes
out of verification records.

### Verify hosted artifacts locally

Before pushing a hosted-packaging change, run the normal workspace checks and
the production artifact check:

```text
pnpm verify
pnpm verify:hosted-artifacts
```

The hosted-artifact command builds the frontend with Clerk and same-origin
`/api` settings, builds the production server without its development seed
entry point, and scans both outputs for the seeded users, local database
credentials, and secret canaries.

Build the same Dockerfile Render will use and label it with the full source
commit:

```text
docker build --build-arg RENDER_GIT_COMMIT=<full-commit-sha> --tag ai-study-tool-api:<short-commit-sha> --file apps/server/Dockerfile .
docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' ai-study-tool-api:<short-commit-sha>
```

Confirm the `org.opencontainers.image.revision` label contains the supplied
full SHA. The image build uses the repository root context and the repository's
`.dockerignore`, so `.git`, `.env` files, dependency directories, and build
outputs are not sent into the image.

### Create or restore the Render services

The complete variable inventory, service settings, Dashboard procedure, and
credential rotation rules are in the
[hosted configuration and packaging plan](hosted-configuration-plan.md). Use
this sequence only when creating or restoring the services:

1. Record the full `main` commit SHA to deploy. Keep the Render account without
   a payment method.
2. In Render, create a new Blueprint and connect
   `JackLockhart04/ai-study-tool`. Select the root `render.yaml` on `main`.
3. Confirm the Blueprint proposes only the `ai-study-tool` static site and the
   free Virginia `ai-study-tool-api` Docker web service. If either hostname is
   unavailable, stop and update the Blueprint and documented URLs together.
4. Enter the values Render requests for every `sync: false` variable. For this
   production deployment, use the existing Clerk development-instance publishable key
   (`pk_test_`) for both publishable-key variables and its secret key
   (`sk_test_`) only for `CLERK_SECRET_KEY`. Use the encrypted Neon production
   connection string for `DATABASE_URL` and the branch-scoped Neon Object
   Storage endpoint and credential for the AWS variables. Never enter a secret
   into a `VITE_` variable. The deployed application still runs in production;
   only the Clerk instance remains development-scoped until a controlled domain
   is available.
5. Confirm the static route order keeps `/api/*` before `/*`, automatic
   deployment is off, and the backend health path is `/health`.
6. Configure the protected GitHub production environment described in the
   [production deployment plan](production-deployment-plan.md), then use the
   release workflow for the first and later commit-pinned deployments.

Do not run `pnpm db:seed` in Render. After restoring the services, run the
[hosted verification checks](#verify-production) before inviting users.

### Release production

After an approved change is merged and its `checks` job succeeds:

1. Review new SQL migrations and confirm the currently deployed backend will
   remain compatible while the release runs.
2. Open **Release production** in GitHub Actions and enter the full `main`
   commit SHA.
3. Enter `RELEASE PRODUCTION` as the confirmation and dispatch the workflow.
4. Stop and investigate if validation, migration, either Render deployment, or
   either health check fails. The workflow never rolls back automatically.
5. Record the workflow run URL, commit SHA, date, and sanitized results.

The workflow uses the GitHub `production` environment secret
`MIGRATION_DATABASE_URL`, environment secret `RENDER_API_KEY`, and environment
variables `RENDER_BACKEND_SERVICE_ID` and `RENDER_FRONTEND_SERVICE_ID`. Never
copy their values into logs or documentation.

After the MCP interface is introduced, the deployed `/mcp` endpoint should also be tested with a remote MCP client to confirm that transport and authentication work outside the local environment.

## Ongoing Workflow

The expected workflow will be:

1. Develop and test changes locally.
2. Commit and push completed changes.
3. Run automated checks.
4. Manually dispatch the production release for an approved, verified commit.
5. Verify important workflows in the hosted environment.

Local and cloud environments should use the same application code, container image, database technology, and migrations. Only configuration and the location of managed services should differ.
