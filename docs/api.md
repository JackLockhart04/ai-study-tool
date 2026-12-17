# REST API

The Fastify backend exposes the current notes and collections API. Shared Zod
schemas in `packages/shared/src/index.ts` define request and response shapes;
route handlers remain thin and delegate user-owned behavior to application
services.

## Authentication

Every route except `GET /health` requires an authenticated current user.

### Development identity

Every route except `GET /health` requires the `x-development-user-id` header in
development. The seeded frontend uses the first development user by default.
This mechanism is available only when `AUTH_MODE=development` and is rejected
when Clerk authentication is enabled. Production configuration requires Clerk
mode.

### Hosted identity

In Clerk mode, the browser sends Clerk's signed session token in a same-origin
cookie. The backend validates the session and its authorized-party claim, then
maps the stable Clerk user subject to an internal user UUID. The first request
from an invited, allowlisted, verified email creates the internal user and
General collection in one transaction. A valid but unapproved or disabled
identity receives `403`; a missing or invalid session receives `401`.

All collection, note, membership, and file operations are scoped to the current
user. A request cannot select a user through its body, URL, or a client-supplied
hosted identity header.

## Collections

| Method   | Path                               | Behavior                                                                                         |
| -------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET`    | `/collections`                     | Lists All notes first, General second, then named collections alphabetically.                    |
| `POST`   | `/collections`                     | Creates a named collection from `{ "name": string }`.                                            |
| `PATCH`  | `/collections/:collectionId`       | Renames a named collection.                                                                      |
| `DELETE` | `/collections/:collectionId`       | Deletes a named collection and notes exclusive to it; shared notes remain.                       |
| `GET`    | `/collections/all/notes`           | Lists every note owned by the current user.                                                      |
| `GET`    | `/collections/:collectionId/notes` | Lists notes in one persisted collection.                                                         |
| `PUT`    | `/notes/:noteId/collections`       | Replaces named memberships from `{ "collectionIds": string[] }`; an empty list restores General. |

All notes is a virtual view and has no persisted ID. General cannot be renamed
or deleted, and it is used only when a note has no named memberships. Named
collection names are trimmed, non-empty, case-insensitively unique per user,
and cannot be General.

## Notes

| Method   | Path                     | Behavior                                                                           |
| -------- | ------------------------ | ---------------------------------------------------------------------------------- |
| `GET`    | `/notes`                 | Lists every note owned by the current user.                                        |
| `POST`   | `/notes`                 | Creates a manual note from `title`, `content`, and optional named `collectionIds`. |
| `POST`   | `/notes/attachments`     | Uploads one PDF, DOCX, or PPTX multipart `file` as a standalone attachment note.   |
| `GET`    | `/notes/:noteId`         | Gets one manual or attachment note.                                                |
| `PATCH`  | `/notes/:noteId`         | Updates a manual note's title and/or content; attachment notes are read-only.      |
| `DELETE` | `/notes/:noteId`         | Deletes a note and, for attachment notes, its stored file.                         |
| `GET`    | `/notes/:noteId/content` | Downloads an attachment note's authorized file contents.                           |

Manual-note content may contain directional `[[note:<id>]]` tokens. Create and
update operations reject links to another user's existing note. Rendering
resolves the target's current title, supports targets in other collections, and
shows `Deleted note` when the target no longer exists. Attachment notes may be
link targets but do not have editable content.
