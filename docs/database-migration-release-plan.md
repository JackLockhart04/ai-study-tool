# Database Migration and Release Safety Plan

This plan records the approved decisions and implementation boundary for
backlog item 29. It defines the database credentials, manual migration gate,
seed protection, rollback limits, and fresh-hosted-database verification that
must be complete before production opens to invited users.

## Approved Decisions

- Run hosted migrations from a manually dispatched GitHub Actions workflow.
  Do not run migrations in the Render build, container startup command, or
  application process. Render's free web service does not provide the paid
  pre-deploy command needed to make that a separate platform release phase.
- Require the workflow operator to select an explicit Git commit. The workflow
  checks out that commit and applies only its versioned Drizzle migrations.
- Item 29 initially kept migration execution separate from deployment. Backlog
  item 30 subsequently incorporated this gate into one CI-gated release
  workflow so the migrated and deployed commit cannot diverge.
- Do not add an advance-user notification or waiting period for data-changing
  migrations. Production access is limited to the owner and friends. The
  release procedure must still identify potentially destructive migrations so
  the owner understands that recovery may be impossible without a backup.
- Use a temporary new Neon project to prove the complete migration history
  works against a fresh hosted PostgreSQL database. Do not use a child branch,
  because it would inherit the production branch's schema and data.
- Use a scoped Neon role named `app_runtime` for the Render backend. Keep the
  Neon owner credential separate and use it only as the migration credential.

## Credential and Connection Boundaries

The hosted environment uses two PostgreSQL credentials:

| Purpose             | Role           | Connection                        | Stored in                                                       | Allowed operations                               |
| ------------------- | -------------- | --------------------------------- | --------------------------------------------------------------- | ------------------------------------------------ |
| Application runtime | `app_runtime`  | Pooled Neon URL with required TLS | Render backend `DATABASE_URL`                                   | Connect, schema usage, and application table DML |
| Schema migration    | `neondb_owner` | Direct Neon URL with required TLS | GitHub `production` environment secret `MIGRATION_DATABASE_URL` | Versioned schema migrations                      |

`app_runtime` must not inherit `neon_superuser`, own application schema
objects, create or alter tables, or read Neon-managed schemas. It receives
read/write access only for the application database's `public` schema,
including owner-created tables added by later migrations.

`MIGRATION_DATABASE_URL` must not be configured in Render, committed to the
repository, printed by the workflow, or made available to pull-request jobs.
The application container receives only `DATABASE_URL` and therefore cannot
perform schema migrations if the runtime is compromised.

Production migration configuration must reject a missing migration URL, a
pooled `-pooler` endpoint, or a connection that does not require TLS. Local and
CI migrations continue using their existing local `DATABASE_URL` behavior.

## Production Migration Gate

The item 29 migration-only workflow originally had these properties:

1. Trigger only through `workflow_dispatch`.
2. Accept the full release commit SHA and a production-confirmation input.
3. Use `permissions: contents: read` and the protected GitHub environment
   named `production`.
4. Serialize runs with a production-migration concurrency group and do not
   cancel a migration already in progress.
5. Check out the requested SHA, install the locked dependencies with the
   repository's pinned Node.js and pnpm versions, and run the hosted migration
   command with only `MIGRATION_DATABASE_URL` supplied from the environment
   secret.
6. Rely on Drizzle's migration journal to apply each pending versioned
   migration once. A safe rerun finds those migrations already recorded and
   performs no schema changes.
7. Do not seed data, expose the connection URL, or accept a database URL as a
   workflow input.

Backlog item 30 preserves those migration rules inside the unified workflow
documented in the
[production deployment automation plan](production-deployment-plan.md). A
current production release follows this order:

1. Merge and verify the intended release commit on `main`.
2. Review every new SQL migration and note whether it removes or transforms
   data.
3. Dispatch the release workflow for the full release commit SHA.
4. Stop if migration fails. The currently deployed backend remains live.
5. After migration succeeds, let the workflow deploy that same commit to the
   backend, verify direct health, deploy the frontend, and verify the frontend
   API rewrite.

Database changes must remain compatible with the currently deployed backend
during the interval between steps 3 and 5. A later schema change that cannot
be backward compatible will require a separately approved maintenance plan.

## Hosted Seed Protection

The development seed command remains available locally and in isolated test
environments. It must fail before opening a database connection when either
`NODE_ENV=production` or Render's hosted-environment marker is present.

Focused automated coverage must prove both rejection paths. The production
backend artifact must continue excluding the seed entry point and fixed
development user identities. Neither the migration workflow nor the Render
service may define a seed step.

## Rollback and Recovery Limits

Render application rollback changes the deployed application artifact; it does
not reverse a PostgreSQL migration. Use an application rollback only when the
prior application version remains compatible with the migrated schema.

If a migration succeeds but the new application fails:

- keep or restore the newest application version that is compatible with the
  current schema;
- prefer a new forward migration for schema correction;
- do not improvise a down migration against production data; and
- tell the owner plainly when recovery of changed or deleted data is not
  possible because production has no required database backup.

The release record should contain the commit SHA, workflow run URL, migration
result, Render deploy result, and health-check result. It must not contain
connection strings, credentials, or application data.

## Fresh Hosted Database Verification

Before marking item 29 complete:

1. Create a temporary Neon Free project in AWS US East named for item 29
   verification, without Object Storage or authentication services.
2. Obtain its direct TLS connection string without committing or logging it.
3. Run the same hosted migration command used by the manual workflow.
4. Run it a second time and verify that no migration is reapplied.
5. Confirm that the Drizzle migration journal contains the complete repository
   migration history, the expected application tables exist, and neither fixed
   development user exists.
6. Record only the temporary project name, region, date, commit SHA, migration
   count, and pass/fail results.
7. Delete the temporary project after recording successful verification.

The production migration itself and the replacement of Render's database
credential remain separate hosted changes. Do not use the temporary project
as an application environment.

## Implementation Ownership

The agent can implement and locally verify:

- hosted migration configuration and validation;
- the protected production migration gate;
- immediate hosted seed rejection and focused tests;
- documentation and sanitized verification templates; and
- the normal repository and hosted-artifact checks.

The project owner must complete or explicitly authorize operations involving
protected external secrets and deployed services:

- create the GitHub `production` environment and its
  `MIGRATION_DATABASE_URL` secret;
- create or approve creation of the Neon `app_runtime` role and retain the
  owner connection only for migrations;
- replace Render's backend `DATABASE_URL` with the pooled `app_runtime`
  connection string and redeploy the backend;
- dispatch the first production migration workflow for the selected commit;
- approve creation and deletion of the temporary Neon verification project;
  and
- merge, push, or deploy repository changes when ready.

Item 29 is complete only after the repository checks pass, the temporary Neon
project test passes, `app_runtime` is verified in Render, the production
migration workflow succeeds, and the deployed backend remains healthy.

## Implementation and Verification Status

Repository implementation was verified on December 20, 2026, at commit
`2a876e4a4c7d834f0aa0834d4eef7f0092ea4b68ff5601cc437aa8c0a0686ba5`:

- the original manual production migration workflow was defined in
  `.github/workflows/migrate-production.yml` before item 30 incorporated the
  same gate into `.github/workflows/release-production.yml`;
- hosted migration configuration requires a direct TLS
  `MIGRATION_DATABASE_URL` and rejects pooled connections;
- production and `RENDER=true` seed attempts fail before a database connection;
- `pnpm verify` passed with 15 test files and 145 tests;
- `pnpm verify:hosted-artifacts` passed; and
- the production artifact still excludes the development seed entry point and
  fixed development users.

The `app_runtime` role was created on the `ai-study-tool` project's
`production` branch on December 20, 2026. Verification confirmed that it is
not a superuser or member of `neon_superuser`, cannot create roles, databases,
or objects in the application schema, and has schema usage. Neon default
privileges grant it `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on future
owner-created tables plus `SELECT` and `USAGE` on future sequences. The
production database had no application tables at verification time, so these
effective table grants will exist after its first migration.

Fresh hosted verification used temporary Neon project
`ai-study-tool-item29-verification` (`shiny-poetry-73253933`) in AWS US East
(N. Virginia) with PostgreSQL 18. The hosted command applied all seven
repository migrations, and a second run made no additional migration journal
entries. The resulting `public` schema contained `users`, `collections`,
`notes`, `note_attachments`, and `note_collections`; neither fixed development
user was present. The temporary project was deleted after verification on
December 20, 2026.

The GitHub environment `production` contains the migration secret, and the
manual production migration workflow succeeded on December 22, 2026, for
merged commit
`bfc8d98fc86741f28b212566698de379fb50240396ddfa1382b7ae00d0671d50`.
The successful run is recorded at
`https://github.com/JackLockhart04/ai-study-tool/actions/runs/51153108145`.
The workflow installed the locked migration tooling, connected with the direct
owner credential, and applied the complete versioned migration history.

Render's `DATABASE_URL` was replaced with the pooled `app_runtime` connection,
the backend redeployed successfully, and a database-backed application
operation succeeded afterward. The public backend health endpoint also
returned `{"status":"ok"}`. Together with the fresh-project verification above,
this completes backlog item 29.
