# Project Backlog

The foundation and collection-based notes phase are complete. That phase reorganized the note model around flat collections, first-class manual and attachment notes, and simple directional inline links. There was no production application data to migrate, so the phase replaced the local schema and API shapes without a production compatibility backfill; migrations still produce a working clean local setup.

## Priorities

- **P0 — Completed data model:** Required before the new interface could be built.
- **P1 — Completed experience:** Required for the collection and linking workflow.
- **P2 — Completed verification:** Focused tests and documentation for durable behavior.
- **Future:** Documented direction that is not yet authorized for implementation.

Items within each priority are listed in their recommended implementation order.

## P0 — Completed Data Model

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
- [x] Preserve filename, media type, size, storage identity, upload behavior, authorized preview, and authorized download for attachment notes.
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

## P1 — Completed Experience

### 21. Build the collection dashboard and note pages

- [x] Make the main dashboard a collection-card view without showing note cards directly.
- [x] Show the non-deletable General collection as the home for unassigned notes.
- [x] Allow users to create, rename, and delete named collections.
- [x] Open a selected collection on a page that displays cards for all notes in that collection.
- [x] Distinguish manual and attachment note cards without separating them into different libraries.
- [x] Open each note on its own page.
- [x] Allow manual-note text editing and collection membership changes from the note workflow.
- [x] Keep attachment-note contents non-editable while preserving preview and download behavior.
- [x] Keep the structure straightforward to change, without adding speculative abstractions.
- [x] Defer search, filtering, bulk moves, nested collections, and mobile-specific design.

## P2 — Completed Verification and Documentation

### 22. Add focused durable tests

- [x] Test collection ownership, flat membership, General invariants, and deterministic ordering.
- [x] Test collection deletion for both exclusive notes and notes shared with another collection.
- [x] Test the manual-note and attachment-note type rules, including attachment-note preview and download authorization.
- [x] Test link authorization, rename-safe rendering, cross-collection targets, and deleted-target rendering.
- [x] Add focused service, contract, API, or component tests only where the behavior is expected to remain stable.
- [x] Do not add new end-to-end scenarios; update the existing end-to-end test only if this phase breaks it.

### 23. Keep developer and agent documentation current

- [x] Document the final collection, note-type, deletion, and inline-link rules.
- [x] Update setup, migration, API, architecture, and technology documentation where implementation changes make it necessary.
- [x] Keep `AGENTS.md` sufficient for a developer or agent to identify active scope and avoid deferred work.
- [x] Update backlog checkboxes only after implementation and relevant verification complete.

## Future Work — Not Yet Authorized

- Add optional collection descriptions, colors, icons, archived state, and manual ordering if later workflows require them.
- Add backlinks and related-note views derived from directional inline links.
- Add search, filtering, bulk organization, mobile-specific layouts, and richer note editing.
- Add document-content extraction for attachment notes.
- Add a visual knowledge map with topics, relationships, mastery estimates, and last-reviewed timestamps.
- Add quiz generation, quiz-taking, result history, and source-note references.
- Connect a provider-neutral AI study agent through MCP with explicit read/write permissions and confirmation rules.
- Use quiz evidence and review history to update mastery and recommend weak, stale, or incomplete topics.
- Select production authentication, hosted file storage, AI providers, and cloud deployment when those phases become active.
- Keep continuous deployment deferred until deployment requirements are selected.

## Completed Foundation — P0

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

## Completed Foundation — P1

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
- [x] Allow authorized download and browser preview where supported.
- [x] Handle upload progress, validation, empty, and error states.

## Completed Foundation — P2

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
