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

The current notes workflow supports plain-text note creation and attachments. Uploaded file contents use configurable local storage or a Docker volume, while only attachment metadata is stored in PostgreSQL. File contents must survive backend container rebuilds and restarts.

### End-to-End Testing

Run the browser workflow from the repository root:

```text
pnpm exec playwright install chromium
pnpm test:e2e
```

Docker must be running. Playwright starts the Vite frontend and creates an isolated Docker Compose project for the backend, PostgreSQL, and attachment storage. The test project uses host ports `3100` and `55432`, applies migrations, seeds the development users, and removes its containers and volumes when the run finishes. It does not use or delete the normal development Compose project's data.

The initial Chromium workflow verifies backend health, note creation, attachment upload, and authorized download. CI installs Chromium and runs the same command after the unit, integration, and build checks.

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

## First Cloud Deployment

The first cloud deployment should be created after the project has:

1. A working frontend.
2. A backend health endpoint.
3. A working database connection and migration process.
4. One complete feature, such as creating and retrieving a note.

This is early enough to discover deployment problems before the application becomes large, without making cloud services part of every development cycle.

After the MCP interface is introduced, the deployed `/mcp` endpoint should also be tested with a remote MCP client to confirm that transport and authentication work outside the local environment.

## Ongoing Workflow

The expected workflow will be:

1. Develop and test changes locally.
2. Commit and push completed changes.
3. Run automated checks.
4. Deploy approved changes to the cloud.
5. Verify important workflows in the hosted environment.

Local and cloud environments should use the same application code, container image, database technology, and migrations. Only configuration and the location of managed services should differ.
