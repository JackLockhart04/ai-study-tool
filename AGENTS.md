# Agent Guide

This file applies to the entire repository. Use it as the starting point for understanding and changing the project.

## Start Here

Read only the documentation needed for the task:

1. Read [README.md](README.md) for the product purpose and high-level feature direction.
2. Read [docs/README.md](docs/README.md) for the documentation map and task-specific reading order.
3. Read [docs/backlog.md](docs/backlog.md) before implementation work. It is the source of truth for current scope, priority, and completion status.

Do not scan the entire repository when the documentation and directly relevant files are sufficient.

## Production Releases

- Use the [production deployment plan](docs/production-deployment-plan.md) for
  the manually dispatched, CI-gated release workflow.
- Follow the [hosted verification guidance](docs/development-workflow.md#verify-production)
  when testing the live deployment. Use non-sensitive test data and record
  sanitized outcomes.

## Repository Layout

- `apps/web` — React and Vite frontend.
- `apps/server` — Fastify API, PostgreSQL access, migrations, and backend container.
- `packages/shared` — Zod contracts and TypeScript types shared by the frontend and backend.
- `docs` — Architecture, stack, workflow, and backlog documentation.
- `.github/workflows` — Continuous integration workflows.

## Project Rules

- Prefer the smallest change that completes the active backlog item.
- Follow existing patterns before introducing dependencies or abstractions.
- Keep REST handlers thin; application and data rules belong outside transport handlers so future MCP tools can reuse them.
- Scope user-owned operations to the authenticated or development user. Never trust a client-supplied user ID as the authorization boundary.
- Keep development-only identity behavior unavailable in production.
- Treat the hosted system as production. Clerk controls whether access is
  invite-only; access restrictions do not create a separate deployment
  environment.
- Do not implement deferred AI, MCP tool, cloud-provider, or production-authentication decisions unless the task explicitly brings them into scope.
- Update backlog checkboxes only after the implementation has been verified.

## Current Notes and Collections Rules

- Treat manual notes and attachment notes as the two note types. Manual-note text is editable; attachment-note contents are not. An attachment note has no parent note.
- Keep notes globally identifiable and user-owned. A note may belong to several flat, user-owned collections.
- Maintain one non-deletable General collection per user for otherwise unassigned notes. General is not a permanent extra membership for notes assigned to named collections.
- When deleting a named collection, delete notes exclusive to that collection and preserve notes that still belong to another collection.
- Keep initial links directional and inline. Insert `[[note:<id>]]` tokens through a picker, resolve the current target title when rendering, and render missing targets as `Deleted note`.
- Do not add nested collections, search, filtering, backlinks, related-note panels, bulk moves, rich-text editing, or collection metadata beyond the name unless a later backlog item brings them into scope.
- The original collection and note-type migration targeted a clean setup. For
  future migrations, review compatibility with the live production database
  and deployed application.
- Add focused tests for stable data and authorization rules. Do not expand end-to-end coverage unless the existing end-to-end workflow breaks.

## Common Commands

Run commands from the repository root:

```text
pnpm local:up
pnpm web:dev
pnpm local:status
pnpm verify
pnpm local:down
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
docker compose up --build
pnpm db:migrate
pnpm db:seed
```

Use the checks relevant to the change and report anything that could not be run.
