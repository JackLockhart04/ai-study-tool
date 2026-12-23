# Project Backlog

The foundation and collection-based notes phase are complete. That phase reorganized the note model around flat collections, first-class manual and attachment notes, and simple directional inline links. There was no production application data to migrate, so the phase replaced the local schema and API shapes without a production compatibility backfill; migrations still produce a working clean local setup.

## Priorities

- **Deployment — Planned:** Ordered decisions, implementation, and verification required for the first hosted release.
- **Future:** Documented direction that is not yet authorized for implementation.

## Deployment — Planned

This checklist defines the work required for the first hosted release. Adding it to the backlog authorizes planning only; implementation begins when the relevant item is explicitly selected. Complete the items in order because the provider and topology decisions constrain the implementation that follows.

### 24. Define the first hosted release

- [x] Define the first release as production for the owner and a small number of invited friends, not a public launch.
- [x] Treat usage as light personal-project traffic without a formal capacity target or uptime commitment, and prefer a US East region.
- [x] Require the complete hosted system, including its public URL, to cost $0 per month without relying on an expiring trial.
- [x] Use a free provider-assigned production subdomain; do not require a purchased domain or separately managed DNS.
- [x] Do not require initial backups or formal retention and deletion guarantees. Communicate possible data loss informally, handle deletion requests manually, and preserve a path to stronger data controls later.
- [x] Require sign-in and sign-out, collection management, manual-note creation and editing, attachment upload, browser viewing, download, and deletion, and inline-link navigation.

### 25. Select the hosting topology and providers

- [x] Host the frontend production build as a free Render static site.
- [x] Run the existing backend container and `/health` check as a free Render web service in Virginia.
- [x] Use Neon Free PostgreSQL in AWS US East (N. Virginia) with encrypted connections and a future export or backup path.
- [x] Store attachment contents in private, S3-compatible Neon Object Storage rather than the backend's ephemeral filesystem.
- [x] Give the browser one origin by rewriting frontend `/api/*` requests to the separately deployed Render backend; verify authenticated requests and 25 MiB uploads through the rewrite.
- [x] Use free Render-provided `onrender.com` URLs and no purchased domain or separately managed DNS.
- [x] Keep the Render account without a payment method so allowance exhaustion suspends service instead of creating a charge.
- [x] Accept Render cold starts and the documented free limits for light production usage: 5 GB shared outbound bandwidth, 1 GB Neon PostgreSQL storage, 5 GB Neon egress, and 5 GB Neon Object Storage.
- [x] Record provider responsibilities, $0 cost controls, portability path, and known limitations in the architecture documentation, and recheck provider terms before provisioning.

### 26. Add hosted authentication

The approved implementation decisions and sequence are recorded in the
[hosted authentication plan](hosted-authentication-plan.md). The implementation,
local Clerk integration, and focused automated verification are complete.
Production will use the existing Clerk development instance because
the selected provider-assigned hostname does not provide the DNS control that
Clerk production mode requires. The application still runs in production and
does not enable the development-user identity path.

- [x] Select the hosted identity provider and decide whether the application uses secure cookie sessions or bearer tokens.
- [x] Restrict registration through Clerk Invite-only mode without an application-owned allowlist or invitation store.
- [x] Define how an authenticated provider identity maps to an internal user and how the user's General collection is created.
- [x] Replace the frontend's development-user header with the selected hosted sign-in and authentication flow.
- [x] Resolve and validate the authenticated user in the backend without accepting a client-supplied internal user ID.
- [x] Keep the existing development identity available only outside production.
- [x] Define sign-out, session expiration, account-disabled, and unauthenticated behavior.
- [x] Add focused tests for authentication failures, identity mapping, invitation restrictions, and isolation between two hosted users.

### 27. Make attachment storage hosting-safe

Implementation and initial Neon verification are complete. Local development
and tests keep filesystem storage, while the hosted environment uses the
S3-compatible implementation built with `@aws-sdk/client-s3`. Production
requires the S3 storage provider. The private Neon Object Storage bucket is
named `attachments`, and objects use server-generated `attachments/<uuid>`
keys. Browser-view and download traffic remains authorized and proxied through the
backend. Uploads may use ephemeral backend disk only for temporary validation
and must clean it up on success or failure.

Configure the hosted client explicitly with `AWS_ENDPOINT_URL_S3`,
`AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and
`ATTACHMENT_STORAGE_BUCKET`. Use the Neon project named `ai-study-tool`,
provisioned in AWS US East (N. Virginia), with a credential scoped to
`storage:read` and `storage:write`, then complete a real restart or replacement
persistence check before marking this item complete.

- [x] Implement or configure the selected durable storage without storing attachment contents inside the backend container.
- [x] Keep storage identities server-controlled and preserve user-scoped browser-view, download, and deletion authorization.
- [x] Configure storage credentials through secrets-only runtime environment variables and grant only the required permissions.
- [x] Preserve partial-upload cleanup and collection-deletion behavior with the hosted storage implementation.
- [x] Keep storage identities and interfaces portable enough to add backup, restore, retention, and orphan-cleanup procedures later.
- [x] Verify that uploaded files remain available after a backend restart or replacement, while documenting that production has no backup or recovery guarantee.

### 28. Prepare hosted configuration and packaging

The approved service names, Render Blueprint shape, Git-backed commit-pinned
Docker deployment, environment inventory, artifact-safety checks, owner
Dashboard steps, and secret-rotation rules are recorded in the
[hosted configuration and packaging plan](hosted-configuration-plan.md).
Both Render services were deployed and verified on December 20, 2026, from
commit `ef4fb70a31f586fd00a112c7e14b7a525ad1a7fe61c9443cb12828b134eb9e87`.
Automatic deployment remains off; backlog item 30 defines the CI-gated manual
release trigger.

- [x] Inventory required backend and frontend environment variables and separate build-time frontend configuration from runtime secrets.
- [x] Add production-safe configuration for the public API URL, database connection, attachment storage, trusted origins, and proxy behavior.
- [x] Ensure no development user ID, seed data, local database credentials, or secrets are included in hosted artifacts.
- [x] Define how the frontend production build is created and published.
- [x] Build and publish the existing backend image from an immutable commit or release identifier.
- [x] Confirm the platform supplies the expected port and that the backend health endpoint works through the public routing layer.
- [x] Document secret creation, rotation, and recovery without recording secret values in the repository.

### 29. Define database migration and release safety

The approved credential boundary, manual GitHub Actions migration gate,
fresh-Neon-project verification, seed protection, and rollback procedure are
recorded in the
[database migration and release safety plan](database-migration-release-plan.md).
The Render backend will use the scoped `app_runtime` role, while the direct
Neon owner connection will be available only to the protected migration
workflow. Advance user notice is not required for this owner-and-friends
deployment; migration review must still identify unrecoverable data changes.
Implementation and hosted verification are complete. The protected production
migration workflow succeeded on December 22, 2026. Render was then configured
with the pooled `app_runtime` credential, and a database-backed application
operation succeeded after redeployment.

- [x] Provision PostgreSQL with encrypted connections and separate least-privilege application and migration credentials where the free provider supports them.
- [x] Define a release step that applies versioned migrations exactly once before the new backend begins serving traffic.
- [x] Ensure the development seed command cannot run in the hosted environment.
- [x] Document application-image rollback and the limits of recovery when a database backup is unavailable.
- [x] Test the migration process against a fresh hosted database before production opens to invited users.

### 30. Add production deployment automation

The approved manual trigger, CI gate, migration ordering, scoped Render API
credential, sequential deployment, smoke checks, and failure behavior are
recorded in the
[production deployment automation plan](production-deployment-plan.md).
Repository implementation, protected environment setup, and the complete
workflow were verified on December 23, 2026, for merged commit
`b72db087ee5d875fd77025c7637f804f51e7a874592f0abdac8b5e92f4dc8a51`.
The required `checks` job, migration, both Render deployments, and both health
checks succeeded in the
[production release run](https://github.com/JackLockhart04/ai-study-tool/actions/runs/51263265776).

- [x] Keep the existing verification workflow as a required gate before deployment.
- [x] Deploy production from approved changes to `main`, with an explicit approval or release trigger if the provider supports one.
- [x] Store provider credentials in protected environment secrets and limit workflow permissions.
- [x] Prevent overlapping deployments and retain the prior deployable image when the free provider supports rollback.
- [x] Report migration, deployment, and post-deployment smoke-check failures clearly without exposing secrets.

### 31. Verify the production deployment

- [ ] Confirm HTTPS, the provider-assigned URL, frontend routing, API routing, the `/api/*` rewrite with authenticated cookie forwarding, and the backend health endpoint from outside the hosting platform.
- [ ] Verify the selected Clerk development instance's invitation and email-code flow, sign-in, sign-out, session expiration, unauthenticated behavior, and backend authorized-party configuration.
- [ ] Verify collection creation, rename, deletion, and General collection invariants.
- [ ] Verify manual-note creation and editing, inline links, attachment upload, browser viewing, download, and deletion.
- [ ] Prove that one authenticated user cannot access another user's collections, notes, or attachment contents.
- [ ] Replace or restart the backend and confirm that database records and attachment contents persist.
- [ ] Confirm application logs are useful, secrets and sensitive request data are not logged, and expected failures can be diagnosed.
- [ ] Record production verification results and resolve every issue that blocks invited users from the required workflows.

### 32. Launch and operate production

- [ ] Tell invited users that production has no uptime, backup, retention, or recovery guarantee and that deletion requests are handled manually.
- [ ] Define a minimal way to notice backend health and deployment failures using only free capabilities.
- [ ] Document production deployment, rollback, secret rotation, and known data-recovery limitations.
- [ ] Complete the production deployment through the approved release path.
- [ ] Run the hosted smoke checklist using non-sensitive test data.
- [ ] Confirm every required service and URL remains at $0 and record the free-tier limits that would block additional users.
- [ ] Update the architecture, workflow, and backlog documentation with the final production configuration and verified release date.

## Future Work — Not Yet Authorized

- Add optional collection descriptions, colors, icons, archived state, and manual ordering if later workflows require them.
- Add backlinks and related-note views derived from directional inline links.
- Add search, filtering, bulk organization, mobile-specific layouts, and richer note editing.
- Add document-content extraction for attachment notes.
- Add a visual knowledge map with topics, relationships, mastery estimates, and last-reviewed timestamps.
- Add quiz generation, quiz-taking, result history, and source-note references.
- Connect a provider-neutral AI study agent through MCP with explicit read/write permissions and confirmation rules.
- Use quiz evidence and review history to update mastery and recommend weak, stale, or incomplete topics.
- Select AI providers when that phase becomes active.
- Adopt a Clerk production instance if the application receives a controlled
  domain with manageable DNS, or revisit the authentication provider before a
  broader public release. Re-invite or deliberately migrate users because
  Clerk development and production instances keep separate user records.

## Completed Foundation

### 1. Create the workspace structure

- [x] Configure pnpm workspaces.
- [x] Create `apps/web`, `apps/server`, and `packages/shared`.
- [x] Add root scripts for development, building, testing, linting, and formatting.
- [x] Add a shared strict TypeScript configuration.

### 2. Configure code quality tools

- [x] Configure formatting and linting for the workspace.
- [x] Ensure the root commands check every application and shared package.

### 3. Create the backend application

- [x] Create the Fastify application and server entry points.
- [x] Add validated environment-based configuration.
- [x] Add structured logging and consistent error handling.
- [x] Add a health endpoint.

### 4. Add the local database

- [x] Add PostgreSQL to Docker Compose with persistent local storage.
- [x] Configure the backend database connection.
- [x] Configure Drizzle schema definitions and versioned migrations.
- [x] Add an initial migration that proves the migration workflow works.

### 5. Containerize the backend

- [x] Add a multi-stage backend Dockerfile.
- [x] Add the backend service to Docker Compose.
- [x] Confirm the backend container can connect to PostgreSQL and serve the health endpoint.
- [x] Add an `.env.example` containing every required configuration value without secrets.

### 6. Create the shared contracts package

- [x] Configure the shared TypeScript package.
- [x] Export the package's public schemas and inferred TypeScript types through a defined entry point.
- [x] Add the shared package as an explicit workspace dependency of both the frontend and backend.
- [x] Add Zod schemas for health responses and the initial note operations.
- [x] Use the shared schemas in both the frontend and backend.

### 7. Create the frontend application

- [x] Create the React and Vite application.
- [x] Configure Tailwind CSS.
- [x] Add a small API client with a configurable backend URL.
- [x] Display the backend health status in the application.

### 8. Add initial testing and CI

- [x] Configure Vitest for the applications and shared package.
- [x] Add an initial shared-schema or health-response test that proves the root test command runs real tests.
- [x] Add a GitHub Actions workflow that runs on pull requests and pushes to `main`.
- [x] Use pinned Node.js and pnpm versions and install dependencies from the lockfile.
- [x] Run formatting checks, linting, TypeScript checks, unit tests, and workspace builds.
- [x] Keep deployment steps out of the CI workflow.

### 9. Establish development user scoping

- [x] Add an internal user record to the database schema.
- [x] Add a repeatable way to seed at least two development users.
- [x] Add a development-only mechanism that supplies the current user to backend requests.
- [x] Ensure the development identity mechanism is disabled or rejected when `NODE_ENV=production`.
- [x] Derive the current user outside request bodies so clients cannot submit an arbitrary user ID.
- [x] Ensure application services receive the current user explicitly rather than reading global state.

### 10. Build the initial notes backend

- [x] Add the notes database schema and migration.
- [x] Create user-scoped note service operations for creating and listing notes.
- [x] Add REST endpoints that call the note service rather than containing business logic directly.
- [x] Validate requests and responses with shared Zod schemas.
- [x] Ensure one development user cannot access another user's notes.
- [x] Add basic integration coverage for creating and listing notes as each seeded user.
- [x] Add a negative isolation test proving one seeded user cannot retrieve another user's notes.

### 11. Build the initial notes interface

- [x] Add a simple form for creating a plain-text note.
- [x] Display the current user's notes.
- [x] Handle loading, validation, empty, and error states.

### 12. Add note attachment storage and upload backend

- [x] Define the initial supported file types and maximum upload size, starting with PDF, DOCX, and PPTX.
- [x] Add shared attachment metadata and upload-response schemas.
- [x] Add an attachment metadata table related to notes through a versioned migration.
- [x] Add configurable local file storage outside the backend container.
- [x] Add a persistent attachment volume to Docker Compose.
- [x] Add user-scoped service operations for storing attachment metadata and file contents.
- [x] Add multipart upload and authorized download endpoints that reuse the note service boundary.
- [x] Include attachment metadata when listing notes.
- [x] Reject unsupported or oversized files and clean up partial files when an upload fails.
- [x] Ensure one development user cannot list or download another user's attachments.

### 13. Add note attachments to the interface

- [x] Add a file picker for uploading supported study files.
- [x] Display plain-text notes and uploaded files in the same notes library.
- [x] Show attachment filename, type, size, and upload state.
- [x] Allow authorized download and browser viewing where supported.
- [x] Handle upload progress, validation, empty, and error states.

### 14. Expand unit and integration test coverage

- [x] Test configuration validation and shared schemas.
- [x] Cover note service and REST success, validation, empty, and failure behavior against PostgreSQL.
- [x] Add any remaining two-user isolation cases across note operations.
- [x] Cover valid uploads, unsupported and oversized files, cleanup failures, and attachment isolation.
- [x] Add a temporary PostgreSQL service and required attachment storage to CI, then run the integration suite there.

### 15. Add the end-to-end test

- [x] Configure Playwright.
- [x] Test loading the application and backend health status.
- [x] Test creating a note and seeing it in the note list.
- [x] Test uploading a supported file and seeing it in the same note list.
- [x] Test downloading the uploaded file as the owning development user.
- [x] Confirm the workflow runs against the containerized backend and PostgreSQL environment.

### 16. Configure repository protection

- [x] Add a `main` branch ruleset after the required CI checks are stable.
- [x] Require pull requests and passing CI checks before merging.
- [x] Require branches to be current before merging.
- [x] Block force pushes and deletion of `main`.
- [x] Do not require another person's approval while the project has only one developer.
- [x] Document the expected repository settings because GitHub rules are not stored in the application code.

### 17. Document and verify the local workflow

- [x] Document prerequisites, environment setup, startup commands, migrations, seeding, and tests.
- [x] Confirm a new local checkout can be configured from `.env.example`.
- [x] Confirm the full workspace builds, lints, formats, and passes all tests.
- [x] Confirm application data persists after the local containers restart.
- [x] Confirm uploaded files persist after the backend container is rebuilt or restarted.

## Completed Data Model

### 18. Add flat collections and note membership

- [x] Add user-owned, named collections with no nesting.
- [x] Require a trimmed, non-empty name that is unique per user without regard to case, and reserve the name General for the system collection.
- [x] Add a many-to-many relationship so one note can belong to several collections.
- [x] Create one non-deletable General collection per user for otherwise unassigned notes.
- [x] Add an All notes pseudo-collection that is not persisted as a collection and shows every note owned by the current user regardless of collection membership.
- [x] Place newly created notes in General unless named collections are selected.
- [x] Remove General membership when a note gains a named collection, and restore General when its last named membership is removed.
- [x] Order All notes first, General second, and named collections alphabetically by name.
- [x] Keep collection and membership operations scoped to the current user.
- [x] When deleting a named collection, delete notes exclusive to it and preserve notes that remain in another collection.
- [x] Keep descriptions, colors, icons, archived state, and manual ordering deferred rather than adding speculative fields in this phase.

### 19. Make uploaded files first-class attachment notes

- [x] Define two distinguishable note types: editable manual notes and non-editable attachment notes.
- [x] Make each uploaded file an attachment note with no parent manual note.
- [x] Preserve filename, media type, size, storage identity, upload behavior, authorized browser viewing, and authorized download for attachment notes.
- [x] Add user-scoped retrieval and deletion for both note types, and update manual-note title and body while keeping attachment-note contents read-only.
- [x] When an attachment note is deleted directly or through collection deletion, remove its stored file with the existing failure-cleanup guarantees.
- [x] Allow both note types to participate in collections and serve as link targets.
- [x] Update the database schema, migrations, shared contracts, application services, REST endpoints, and frontend assumptions that currently model files as child attachments.
- [x] Keep note ownership global to the note rather than deriving it from a collection.
- [x] Require a clean local migration path; do not add production-data backfills or compatibility layers for the old attachment relationship.

### 20. Add simple directional inline note links

- [x] Allow editable manual-note content to link to any note owned by the same user, including attachment notes and notes in other collections.
- [x] Insert links through a simple note picker as `[[note:<id>]]` tokens in the manual-note body.
- [x] Render each token inline using the target note's current title so renames remain correct.
- [x] Render a missing target as `Deleted note`.
- [x] Treat links as directional from the containing manual note to the referenced note.
- [x] Keep note identity independent of collection membership.
- [x] Reject links to notes owned by another user.
- [x] Defer backlinks, related-note sections, and rich-text link objects.

## Completed Experience

### 21. Build the collection dashboard and note pages

- [x] Make the main dashboard a collection-card view without showing note cards directly.
- [x] Show the non-deletable General collection as the home for unassigned notes.
- [x] Allow users to create, rename, and delete named collections.
- [x] Open a selected collection on a page that displays cards for all notes in that collection.
- [x] Distinguish manual and attachment note cards without separating them into different libraries.
- [x] Open each note on its own page.
- [x] Allow manual-note text editing and collection membership changes from the note workflow.
- [x] Keep attachment-note contents non-editable while preserving browser-view and download behavior.
- [x] Keep the structure straightforward to change, without adding speculative abstractions.
- [x] Defer search, filtering, bulk moves, nested collections, and mobile-specific design.

## Completed Verification and Documentation

### 22. Add focused durable tests

- [x] Test collection ownership, flat membership, General invariants, and deterministic ordering.
- [x] Test collection deletion for both exclusive notes and notes shared with another collection.
- [x] Test the manual-note and attachment-note type rules, including attachment-note browser-view and download authorization.
- [x] Test link authorization, rename-safe rendering, cross-collection targets, and deleted-target rendering.
- [x] Add focused service, contract, API, or component tests only where the behavior is expected to remain stable.
- [x] Do not add new end-to-end scenarios; update the existing end-to-end test only if this phase breaks it.

### 23. Keep developer and agent documentation current

- [x] Document the final collection, note-type, deletion, and inline-link rules.
- [x] Update setup, migration, API, architecture, and technology documentation where implementation changes make it necessary.
- [x] Keep `AGENTS.md` sufficient for a developer or agent to identify active scope and avoid deferred work.
- [x] Update backlog checkboxes only after implementation and relevant verification complete.
