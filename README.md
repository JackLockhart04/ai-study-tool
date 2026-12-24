# AI Study Tool

AI Study Tool is a web-based workspace that helps students organize notes, understand what they know, and focus their studying where it matters most. The app combines linked notes, a visual knowledge map, adaptive quizzes, and an AI study agent in one place.

## Project Overview

Students will be able to organize notes in named collections or keep them in a non-deletable General collection. An All notes view shows every note without acting as a stored collection. A note may belong to several collections. Notes can link to one another, similar to Obsidian or Notion, so related ideas, sources, and topics form a connected study system instead of a collection of isolated documents.

The app will also maintain a knowledge map representing the topics a student has studied. Each topic can track the student's estimated mastery and the last time that knowledge was reviewed or demonstrated, making it easier to identify weak areas and knowledge that may be becoming outdated.

## Project Goal

The application should be fully free to run at a small scale. Its architecture and hosting choices should favor open-source software, forever-free service tiers, and free services so that an individual student or small group can use it without ongoing infrastructure costs.

## Core Features

- Create editable manual notes and non-editable attachment notes backed by uploaded PDFs, Word documents, or PowerPoint presentations.
- Organize notes in flat, named collections, with a General collection for otherwise unassigned notes and an All notes view across every collection.
- Place a note in several collections without duplicating it.
- Create directional inline links between notes using stable note identities.
- Explore and manage a visual knowledge map.
- Track estimated mastery and a last-reviewed timestamp for each topic.
- Generate quizzes using the student's notes and knowledge map.
- Update mastery estimates based on quiz results.
- Surface weak, stale, or incomplete areas that deserve more study.

## AI and MCP

The primary interface for intelligent study workflows will be an AI agent connected through an MCP server. With permission to access the student's notes and knowledge map, the agent will be able to create relevant quizzes, evaluate results, and update the knowledge map to reflect demonstrated understanding.

The goal is for the AI to act as an active study partner: it should use the student's own materials, adapt to their current knowledge, and help decide what to review next rather than producing generic questions.

## Ideas and Plan

1. Complete the foundation notes and uploaded-file workflow.
2. Make manual content and uploaded files distinct note types in one note model.
3. Add flat collections, many-to-many collection membership, and directional inline note links.
4. Add the knowledge map with topic mastery and review timestamps.
5. Create quiz generation, quiz-taking, and result tracking.
6. Connect the AI agent through an MCP server.
7. Use quiz performance to update the knowledge map and recommend future study sessions.

The notes and collections workflow is deployed on Render, with Clerk
invite-only sign-in and durable PostgreSQL and attachment storage on Neon.
The project owner completed manual production verification, including
two-user isolation and persistence across a backend restart or replacement.
See the [project backlog](docs/backlog.md) for current scope and acceptance
criteria.

## Agent Quick Start

From the repository root, an agent or developer can prepare and start the local
backend with two commands:

```text
pnpm install --frozen-lockfile
pnpm local:up
```

Then start the frontend in a long-running terminal:

```text
pnpm web:dev
```

`local:up` creates `.env` when needed, starts PostgreSQL, applies migrations,
seeds development users, builds the backend container, and waits for it to be
healthy. See the [development workflow](docs/development-workflow.md#agent-workflow)
for status, verification, shutdown, and recovery commands.

## Documentation

- [Documentation guide](docs/README.md)
- [Architecture plan](docs/architecture.md)
- [Project backlog](docs/backlog.md)
- [Development workflow](docs/development-workflow.md#local-development)
- [Repository settings](docs/repository-settings.md)
- [Technology stack](docs/technology-stack.md)
