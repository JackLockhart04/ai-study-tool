# Foundation Backlog

This backlog covers only the foundation required to begin building the application and complete the first notes workflows. Plain-text note creation will be completed first. Uploaded study files will then be added to the same notes library, initially for storage, listing, and download without document-content extraction. Later features such as production authentication, MCP tools, AI integration, quizzes, rich-text editing, document extraction, and the knowledge map are intentionally excluded. Continuous deployment is also excluded for now.

## Priorities

- **P0 — Start here:** Required before feature development can proceed reliably.
- **P1 — Build next:** Required for the first complete notes workflow.
- **P2 — Complete the foundation:** Required to verify and document the workflow before expanding the product.

Items within each priority are listed in their recommended implementation order.

## P0 — Start Here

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

## P1 — Build Next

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

## P2 — Complete the Foundation

### 14. Expand unit and integration test coverage

- [ ] Test configuration validation and shared schemas.
- [ ] Cover note service and REST success, validation, empty, and failure behavior against PostgreSQL.
- [x] Add any remaining two-user isolation cases across note operations.
- [ ] Cover valid uploads, unsupported and oversized files, cleanup failures, and attachment isolation.
- [x] Add a temporary PostgreSQL service and required attachment storage to CI, then run the integration suite there.

### 15. Add the end-to-end test

- [ ] Configure Playwright.
- [ ] Test loading the application and backend health status.
- [ ] Test creating a note and seeing it in the note list.
- [ ] Test uploading a supported file and seeing it in the same note list.
- [ ] Test downloading the uploaded file as the owning development user.
- [ ] Confirm the workflow runs against the containerized backend and PostgreSQL environment.

### 16. Configure repository protection

- [ ] Add a `main` branch ruleset after the required CI checks are stable.
- [ ] Require pull requests and passing CI checks before merging.
- [ ] Require branches to be current before merging.
- [ ] Block force pushes and deletion of `main`.
- [ ] Do not require another person's approval while the project has only one developer.
- [ ] Document the expected repository settings because GitHub rules are not stored in the application code.

### 17. Document and verify the local workflow

- [ ] Document prerequisites, environment setup, startup commands, migrations, seeding, and tests.
- [ ] Confirm a new local checkout can be configured from `.env.example`.
- [ ] Confirm the full workspace builds, lints, formats, and passes all tests.
- [ ] Confirm application data persists after the local containers restart.
- [ ] Confirm uploaded files persist after the backend container is rebuilt or restarted.
