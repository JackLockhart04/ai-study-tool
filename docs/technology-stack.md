# Technology Stack

This document tracks the technologies selected for the project. Exact versions are maintained in the workspace manifests and lockfile.

## Language and Runtime

- **TypeScript** for the frontend, backend, shared types, and tests.
- **Node.js** as the backend and development runtime.
- **pnpm workspaces** for managing the frontend, backend, and shared packages in one repository.

Using TypeScript throughout the application will allow the frontend and backend to share schemas and types while keeping the project in a single language ecosystem.

## Frontend

- **React** for the web application.
- **Vite** for frontend development and production builds.
- **Tailwind CSS** for styling.
- **Cytoscape.js** for visualizing and interacting with the knowledge map.

The frontend will be built as a client-side web application that communicates with the backend API.

The notes interface uses the existing plain-text editing approach. Inline note links are `[[note:<id>]]` tokens inserted through a note picker and resolved for display. Rich-text editing and selection of a rich-text editor remain later work.

## Backend

- **Fastify** for the Node.js web server.
- **REST API** for communication between the web application and backend.
- **OpenAPI** for documenting the REST API and generating typed clients when useful.
- **Zod** for validating application data, API requests, and shared schemas.

The REST API and future MCP interface will use the same backend application logic rather than implementing study workflows separately.

## Authentication

- **Clerk Hobby** for private-preview browser identity and sessions.
- **Clerk React SDK** for email one-time-code sign-in, authenticated UI state,
  and sign-out.
- **Clerk Fastify SDK** for server-side session validation.

Clerk will use Invite-only access mode and manage invitations, sign-up, and
sign-in without an application-owned email allowlist or invitation store.
The private preview uses a Clerk development instance because the selected
provider hostname does not provide the DNS control required for Clerk
production mode. The application itself still runs in production, and this
development-instance exception is limited to the small invited preview. A
Clerk production instance remains the preferred path if a controlled domain is
added later.
Same-origin API requests will carry Clerk's short-lived signed session token in
a cookie, and the backend will map its verified provider subject to the
application's internal user UUID. Hosted authentication details are recorded in
the
[hosted authentication plan](hosted-authentication-plan.md).

## MCP

- **Official TypeScript MCP SDK** for implementing the MCP interface.
- **Streamable HTTP** as the transport for remote MCP clients.

The MCP interface will be hosted by the existing backend and remain compatible with different MCP-capable AI clients. Remote access will require authentication, but the authentication provider, initial tool set, and detailed authorization scopes will be chosen later.

## Data

- **PostgreSQL** as the primary database in local and hosted environments.
- **Drizzle ORM** for database queries, schema definitions, and migrations.
- **Persistent local file storage** for attachment-note contents, mounted outside the backend container and selected through configuration.
- **Neon Object Storage** as the private hosted attachment store.
- **AWS SDK for JavaScript S3 client** as the portable interface to Neon Object Storage.

PostgreSQL will store notes, note types, collection memberships, file metadata, and knowledge-map relationships, but not uploaded file contents. Manual note bodies will carry stable note-ID link tokens; links are directional from the containing note to the referenced note. A separate graph or vector database will only be considered if a demonstrated requirement cannot be handled well by the primary database.

Local storage remains the default for development and tests. Production uses
the S3-compatible provider and keeps object access behind the backend rather
than exposing storage credentials or direct bucket URLs to the browser.

## Testing

- **Vitest** for unit and integration tests.
- **Playwright with Chromium** for end-to-end browser tests.

## Containers and Local Development

- **Docker** for packaging the backend into a portable container image.
- **Docker Compose** for running the backend, PostgreSQL, and any other required local services together.
- **Multi-stage Docker builds** to keep the production backend image small.

Local development and cloud deployment should use the same backend image and database technology wherever practical.

## Hosting

- **Render static site** for the private-preview frontend.
- **Render web service** for the containerized Fastify backend.
- **Neon Free** in AWS US East (N. Virginia) for hosted PostgreSQL and private Object Storage.

The Neon project is named `ai-study-tool`; its hosted application state uses
the `production` branch and private `attachments` bucket. The Render static site
and Docker web service are provisioned and were publicly verified from the same
commit on December 20, 2026.

## Decisions Deferred

The following choices will be made later when their requirements are clearer:

- AI model providers and local model support.
- Embedding models and semantic search technology.
- Initial MCP tools and authorization scopes.
- Authentication for remote MCP clients.
- Document text-extraction, presentation parsing, and OCR tools.
- Rich-text editing and its editor library.
- Background job or queue technology.
