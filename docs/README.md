# Documentation Guide

This directory contains the project's planning and implementation guidance. Use this page to find the minimum context needed for a task.

## Recommended Reading Order

1. [Project README](../README.md) — Product purpose and high-level capabilities.
2. [Project backlog](backlog.md) — Current priorities, completed work, and the next implementation items.
3. One or more task-specific documents from the table below.

The backlog is the source of truth for current implementation status. The other documents describe durable direction and should not be treated as proof that a feature already exists.

## Documentation Map

| Document                                                      | Read it when you need to understand                                                                                              |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [Architecture plan](architecture.md)                          | System boundaries, component responsibilities, data flow, MCP direction, and deployment shape.                                   |
| [REST API](api.md)                                            | Current development identity, collection routes, note routes, and stable API rules.                                              |
| [Project backlog](backlog.md)                                 | What to build next, task order, acceptance details, and completion status.                                                       |
| [Development workflow](development-workflow.md)               | Prerequisites, fresh setup, local startup, migrations, seeding, tests, and cloud readiness.                                      |
| [Hosted authentication plan](hosted-authentication-plan.md)   | Implemented identity, admission, session, provisioning, and verification decisions from backlog item 26.                         |
| [Hosted configuration plan](hosted-configuration-plan.md)     | Render packaging, environment boundaries, artifact checks, deployment steps, and secret rotation.                                |
| [Database migration plan](database-migration-release-plan.md) | Credential separation, the manual migration gate, seed protection, rollback limits, and hosted verification for backlog item 29. |
| [Production deployment plan](production-deployment-plan.md)   | CI-gated production releases, Render automation, smoke checks, failure handling, and rollback limits for backlog item 30.        |
| [Repository settings](repository-settings.md)                 | Expected GitHub rulesets and required checks that are configured outside the repository.                                         |
| [Technology stack](technology-stack.md)                       | Selected languages, frameworks, database, testing tools, and deferred technology choices.                                        |

## Task Routing

- **Planning or prioritization:** Read the backlog, then the relevant architecture section.
- **Frontend work:** Read the backlog item and the frontend section of the technology stack.
- **Backend or database work:** Read the backlog item, architecture plan, and backend/data sections of the technology stack.
- **Docker or deployment work:** Read the development workflow and deployment sections of the architecture plan.
- **Hosted authentication work:** Read backlog item 26, the hosted authentication plan, and the authentication section of the architecture plan.
- **Hosted packaging work:** Read backlog item 28, the hosted configuration plan, and the deployment section of the architecture plan.
- **Hosted migration work:** Read backlog item 29, the database migration plan, and the hosted deployment section of the development workflow.
- **Production releases:** Read the production deployment plan and the hosted deployment section of the development workflow.
- **Hosted verification:** Read [backlog item 31](backlog.md#31-verify-the-production-deployment) and the [hosted verification guidance](development-workflow.md#verify-production).
- **MCP work:** Read the MCP sections of the architecture plan, technology stack, and development workflow. Detailed MCP tools and authentication remain deferred until added to the backlog.
- **Review or verification:** Read the relevant backlog acceptance items and run the checks listed in the root `AGENTS.md`.

## Current Architecture at a Glance

- A TypeScript workspace contains the frontend, backend, and shared contracts.
- The React frontend communicates with the Fastify backend through REST.
- PostgreSQL is the primary database and Drizzle manages schema migrations.
- The backend is containerized and local services run through Docker Compose.
- Editable manual notes and non-editable attachment notes are organized through flat, user-owned collections.
- Every otherwise unassigned note belongs to a non-deletable General collection, notes may belong to several named collections, and a non-persisted All notes view includes every user-owned note.
- Directional inline note links use stable note IDs and may cross collection boundaries.
- Local development uses persistent filesystem attachment storage, while the production configuration requires private S3-compatible storage.
- The production Neon project, Object Storage bucket, Render static site,
  and Render API are provisioned. The release workflow deploys the same
  verified commit to both Render services with automatic deployment disabled.
  Manual production verification is complete.
- The REST API and future MCP interface reuse the same backend application logic.
- Clerk is selected for production browser authentication. Current invite-only
  access uses a Clerk development instance on the provider domain;
  a production instance remains available if a controlled domain is added.
  Detailed MCP authentication remains deferred.
- AI provider and detailed MCP tool choices remain deferred.

## Source Layout

```text
apps/web/          Frontend application
apps/server/       Backend application and database migrations
packages/shared/   Shared API schemas and TypeScript types
docs/              Project documentation
```

Start with the backlog rather than inferring project status from the presence of files.
