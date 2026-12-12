# Foundation Backlog

This backlog covers only the foundation required to begin building the application and complete the first notes workflow. Later features such as production authentication, MCP tools, AI integration, quizzes, rich-text editing, and the knowledge map are intentionally excluded. Continuous deployment is also excluded for now.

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

- [ ] Configure formatting and linting for the workspace.
- [ ] Ensure the root commands check every application and shared package.

### 3. Create the backend application

- [ ] Create the Fastify application and server entry points.
- [ ] Add validated environment-based configuration.
- [ ] Add structured logging and consistent error handling.
- [ ] Add a health endpoint.

### 4. Add the local database

- [ ] Add PostgreSQL to Docker Compose with persistent local storage.
- [ ] Configure the backend database connection.
- [ ] Configure Drizzle schema definitions and versioned migrations.
- [ ] Add an initial migration that proves the migration workflow works.

### 5. Containerize the backend

- [ ] Add a multi-stage backend Dockerfile.
- [ ] Add the backend service to Docker Compose.
- [ ] Confirm the backend container can connect to PostgreSQL and serve the health endpoint.
- [ ] Add an `.env.example` containing every required configuration value without secrets.

## P1 — Build Next

### 6. Create the shared contracts package

- [ ] Configure the shared TypeScript package.
- [ ] Add Zod schemas for health responses and the initial note operations.
- [ ] Use the shared schemas in both the frontend and backend.

### 7. Create the frontend application

- [ ] Create the React and Vite application.
- [ ] Configure Tailwind CSS.
- [ ] Add a small API client with a configurable backend URL.
- [ ] Display the backend health status in the application.

### 8. Add the initial CI workflow

- [ ] Add a GitHub Actions workflow that runs on pull requests and pushes to `main`.
- [ ] Use pinned Node.js and pnpm versions and install dependencies from the lockfile.
- [ ] Initially run formatting, linting, TypeScript checks, and workspace builds.
- [ ] Add unit tests to the workflow when Vitest is configured.
- [ ] Add a temporary PostgreSQL service and integration tests when the database tests are available.
- [ ] Keep deployment steps out of the CI workflow.

### 9. Establish development user scoping

- [ ] Add an internal user record to the database schema.
- [ ] Add a repeatable way to seed at least two development users.
- [ ] Add a development-only mechanism that supplies the current user to backend requests.
- [ ] Ensure application services receive the current user explicitly rather than reading global state.

### 10. Build the initial notes backend

- [ ] Add the notes database schema and migration.
- [ ] Create user-scoped note service operations for creating and listing notes.
- [ ] Add REST endpoints that call the note service rather than containing business logic directly.
- [ ] Validate requests and responses with shared Zod schemas.
- [ ] Ensure one development user cannot access another user's notes.

### 11. Build the initial notes interface

- [ ] Add a simple form for creating a plain-text note.
- [ ] Display the current user's notes.
- [ ] Handle loading, validation, empty, and error states.

## P2 — Complete the Foundation

### 12. Add unit and integration tests

- [ ] Configure Vitest for the applications and shared package.
- [ ] Test configuration validation and shared schemas.
- [ ] Test note service and REST behavior against PostgreSQL.
- [ ] Add two-user isolation tests proving users cannot access each other's notes.

### 13. Add the end-to-end test

- [ ] Configure Playwright.
- [ ] Test loading the application and backend health status.
- [ ] Test creating a note and seeing it in the note list.
- [ ] Confirm the workflow runs against the containerized backend and PostgreSQL environment.

### 14. Configure repository protection

- [ ] Add a `main` branch ruleset after the required CI checks are stable.
- [ ] Require pull requests and passing CI checks before merging.
- [ ] Require branches to be current before merging.
- [ ] Block force pushes and deletion of `main`.
- [ ] Do not require another person's approval while the project has only one developer.
- [ ] Document the expected repository settings because GitHub rules are not stored in the application code.

### 15. Document and verify the local workflow

- [ ] Document prerequisites, environment setup, startup commands, migrations, seeding, and tests.
- [ ] Confirm a new local checkout can be configured from `.env.example`.
- [ ] Confirm the full workspace builds, lints, formats, and passes all tests.
- [ ] Confirm application data persists after the local containers restart.
