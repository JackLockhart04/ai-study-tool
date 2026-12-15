# AI Study Tool

AI Study Tool is a web-based workspace that helps students organize notes, understand what they know, and focus their studying where it matters most. The app combines linked notes, a visual knowledge map, adaptive quizzes, and an AI study agent in one place.

## Project Overview

Students will be able to organize notes by class or keep general notes outside of a course. Notes can link to one another, similar to Obsidian or Notion, so related ideas, sources, and topics form a connected study system instead of a collection of isolated documents.

The app will also maintain a knowledge map representing the topics a student has studied. Each topic can track the student's estimated mastery and the last time that knowledge was reviewed or demonstrated, making it easier to identify weak areas and knowledge that may be becoming outdated.

## Project Goal

The application should be fully free to run at a small scale. Its architecture and hosting choices should favor open-source software, forever-free service tiers, and free services so that an individual student or small group can use it without ongoing infrastructure costs.

## Core Features

- Create plain-text notes, then add uploaded study files such as PDFs, Word
  documents, and PowerPoint presentations to the same notes library.
- Organize notes by class, subject, or general-purpose collections.
- Create links between related notes and topics.
- Explore and manage a visual knowledge map.
- Track estimated mastery and a last-reviewed timestamp for each topic.
- Generate quizzes using the student's notes and knowledge map.
- Update mastery estimates based on quiz results.
- Surface weak, stale, or incomplete areas that deserve more study.

## AI and MCP

The primary interface for intelligent study workflows will be an AI agent connected through an MCP server. With permission to access the student's notes and knowledge map, the agent will be able to create relevant quizzes, evaluate results, and update the knowledge map to reflect demonstrated understanding.

The goal is for the AI to act as an active study partner: it should use the student's own materials, adapt to their current knowledge, and help decide what to review next rather than producing generic questions.

## Ideas and Plan

1. Complete the plain-text notes workflow.
2. Add uploaded study files to the same note model, starting with storage,
   listing, and download before document-content extraction.
3. Build note organization and note-to-note linking.
4. Add the knowledge map with topic mastery and review timestamps.
5. Create quiz generation, quiz-taking, and result tracking.
6. Connect the AI agent through an MCP server.
7. Use quiz performance to update the knowledge map and recommend future study sessions.

This project is in early foundation development. Features and terminology may evolve as the application takes shape; see the foundation backlog for current implementation status.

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
- [Foundation backlog](docs/backlog.md)
- [Development workflow](docs/development-workflow.md#local-development)
- [Repository settings](docs/repository-settings.md)
- [Technology stack](docs/technology-stack.md)
