# Architecture Plan

## Goals

The architecture should support a web-based study workspace centered around linked notes, a student knowledge map, adaptive quizzes, and an AI study agent. It should remain simple to develop and operate, preserve student control over learning data, and be fully free to run at a small scale by using open-source components and forever-free service tiers where hosting is required.

## Overall Approach

The project will begin as a single application divided into clear functional areas rather than as a collection of independent services. This keeps deployment and maintenance manageable while allowing parts of the system to be separated later if growth makes that necessary.

The backend will be containerized so it can run consistently in local development and on a free hosting platform. The web frontend, backend, and data storage may be hosted separately when doing so makes the best use of free service tiers, but they will remain parts of one application.

## Main Components

### Web Application

The web application will provide the student-facing experience for creating and organizing notes, linking related ideas, viewing the knowledge map, taking quizzes, and interacting with the AI study agent. The note model has two material types: editable manual notes and non-editable attachment notes backed by uploaded study files. Both types are first-class notes rather than attachments being children of manual notes.

### Backend

The backend will own the application's data rules and coordinate the main study workflows. Its responsibilities will include:

- Managing users, collections, notes, uploaded file storage, and links between notes.
- Managing topics, relationships, mastery estimates, and review timestamps.
- Creating and recording quizzes and quiz attempts.
- Updating the knowledge map from learning evidence.
- Providing controlled access to relevant notes and knowledge for the AI agent.

### MCP Server and AI Agent

The MCP server will be part of the existing backend rather than a separate application. It will expose focused tools that allow an AI agent to work with the application. The agent will be able to find relevant notes and topics, generate quizzes, review results, and recommend what the student should study next.

Remote MCP clients will connect through Streamable HTTP. The interface will remain provider-neutral so compatible web-based and local AI clients can use the same tools.

The REST API and MCP interface will call the same backend application logic. The AI will operate through backend-defined actions rather than receiving unrestricted access to application data. The backend will remain responsible for validating changes and preserving a reliable history of quiz results and knowledge updates.

Remote MCP access will require authentication. Each request will be scoped to the authenticated user, and the model will not be allowed to choose which user's data an operation accesses. The specific authentication provider and detailed authorization design will be selected later.

### Data Storage

The data layer will store notes, collection memberships, uploaded-file metadata, links, knowledge topics, topic relationships, quiz history, and evidence of learning. Notes have globally unique identities within the application and a type that distinguishes editable manual notes from non-editable attachment notes. An attachment note represents one uploaded file and has no parent note. PostgreSQL stores note and file metadata, while uploaded contents use separately configured persistent file storage rather than the backend container or database.

Collections are flat, named, user-owned groupings with a many-to-many relationship to notes. Each user has a non-deletable General collection for notes that are not assigned to a named collection. All notes is a virtual, non-persisted view across every note owned by the user; it has no collection ID or membership rows. All notes appears first, General appears second, and named collections are ordered alphabetically by name. Assigning a General note to a named collection removes its General membership; removing its last named membership returns it to General. Deleting a named collection deletes notes exclusive to it and preserves notes that remain in another collection. Collection descriptions, colors, and similar presentation metadata are planned but deferred.

Manual notes may contain directional inline links to any other note owned by the same user, including attachment notes and notes in other collections. The initial editor inserts a `[[note:<id>]]` token through a note picker, and display rendering resolves the target's current title. Renaming a target therefore needs no source-note rewrite. A missing target renders as `Deleted note`. Related-note lists and backlinks are deferred.

Attachment notes store, list, open supported files in the browser, and securely download them. Extracting text from PDFs, Word documents, PowerPoint presentations, scanned pages, or other formats for search and AI use is a later processing feature.

The knowledge map will be represented as connected topics with associated mastery and freshness information. Quiz results and other learning activity will provide evidence used to update those values over time.

### Background Processing

Tasks that do not need to finish during a web request may run in the background. These could include extracting content from uploaded files, processing notes, generating study material, or updating larger sections of the knowledge map. Background processing should remain optional until the workload requires it so the initial system stays small and inexpensive.

## High-Level Data Flow

1. A student creates or updates a manual note or uploads a supported study file as an attachment note.
2. The backend stores the note and its collection memberships, stores attachment-note contents in configured file storage, and associates all material with its owning student.
3. The AI agent requests only the notes and knowledge context needed for a study task.
4. The agent creates a quiz or study recommendation through the MCP tools.
5. The student completes the quiz in the web application.
6. The backend records the results as learning evidence and updates the relevant areas of the knowledge map.
7. Future quizzes use the updated map to focus on weak, stale, or incomplete knowledge.

## Deployment Direction

The initial deployment should use the fewest independently hosted parts possible. The containerized backend, web frontend, database, and optional file storage should be deployable locally and through free service tiers. Paid infrastructure should not be required for development or small-scale use, although free-tier capacity limits may restrict how many users or AI requests the hosted application can support.

### First Hosted Release

The first hosted release is production for the project owner and a small
number of invited friends. It is not a public launch and has no uptime
commitment. Services should run in a US East region when the selected free
providers offer one.

The entire hosted system, including its public URL, must cost $0 per month
without relying on an expiring trial. A provider-assigned subdomain is
acceptable, so the first release does not require a purchased domain or
separately managed DNS. Provider selection must still confirm that free-tier
storage, traffic, sleep behavior, and transfer limits are reasonable for a
lightly used personal project; the release does not need a formal capacity
forecast.

Initial hosted data does not require backups, formal retention guarantees, or
automated removal workflows. Invited users will be told informally that data
may be lost and that deletion requests will be handled manually. The selected
services and storage design should leave a practical path to add backups,
exports, and formal retention or deletion procedures before any broader
release.

Production must support sign-in and sign-out, collection management,
manual-note creation and editing, attachment-note upload, browser viewing, download,
and deletion, and following inline note links.

### Production Authentication

Clerk Hobby will provide browser authentication for production. The
initial sign-in method is an email one-time code, and Clerk will run in
Invite-only access mode. Clerk owns invitations, sign-up, sign-in, and session
behavior. The application does not duplicate that boundary with an email
allowlist or invitation store; any user who successfully authenticates through
the configured Clerk instance may use the application.

Production intentionally uses the existing Clerk development instance
and its `pk_test_` and `sk_test_` keys. The Render-provided `onrender.com`
hostname does not give the project the DNS control required for Clerk
production mode. This does not enable the application's development identity:
the hosted frontend and backend still run with production configuration, and
the development-user header remains rejected. The Clerk development instance
is limited to the owner and a small invited group and is not approved for a
public release.

If the application later uses a controlled domain with manageable DNS, Clerk
production mode remains available and preferred for broader use. That change
requires configuring the domain, switching to the production instance's
`pk_live_` and `sk_live_` keys, updating the authorized frontend origin, and
re-verifying authentication. Clerk development and production instances keep
separate users, so access must be migrated or re-invited deliberately.

The browser will use Clerk's short-lived signed session token through the
same-origin cookie sent to `/api/*`. The application will not store tokens in
browser storage or create its own session table. The backend will validate the
session and authorized frontend origin, map the stable Clerk subject to an
internal user UUID, and pass that internal user to the existing user-scoped
services. It will never accept a client-supplied internal user ID.

An authenticated identity without an internal mapping will be provisioned on
its first API request. User creation, identity mapping, and General
collection creation will be transactional and idempotent. Hosted identities
will use provider-neutral provider-and-subject fields; email is used for initial
admission rather than as the durable ownership key.

Missing, invalid, and expired sessions return an unauthenticated response and
lead the frontend back to sign-in. A disabled identity is denied without
deleting its internal user or study data. Clerk's fixed
seven-day Hobby session lifetime is accepted for current users. The existing
development identity remains available outside production and remains rejected
as an identity mechanism in production.

The implementation sequence and focused test cases are defined in the
[hosted authentication plan](hosted-authentication-plan.md). Authentication for
the future remote MCP interface remains a separate deferred design decision.

### Production Topology

Production uses two providers:

| Responsibility      | Provider and service                                                           |
| ------------------- | ------------------------------------------------------------------------------ |
| React frontend      | Render free static site on its generated `onrender.com` URL                    |
| Fastify backend     | Render free Docker web service in Virginia on its generated `onrender.com` URL |
| PostgreSQL          | Neon Free in AWS US East (N. Virginia)                                         |
| Attachment contents | Private Neon Object Storage bucket in the same project and region              |

The Render services are defined in the repository-root `render.yaml` Blueprint.
The static site is named `ai-study-tool`, and the Docker web service is named
`ai-study-tool-api`, with Render-assigned provider URLs
`https://ai-study-tool-8u71.onrender.com` and
`https://ai-study-tool-api-hvwr.onrender.com`. Both services were deployed from
commit `ef4fb70a31f586fd00a112c7e14b7a525ad1a7fe61c9443cb12828b134eb9e87`
and publicly verified on December 20, 2026. Automatic deployment remains
disabled. Production releases use a manually dispatched, commit-pinned GitHub
Actions workflow that requires the selected `main` commit's `checks` job to
pass, applies its migrations, deploys the backend and frontend sequentially
through Render's API, and verifies direct and rewritten health endpoints. The
complete release boundary is documented in the
[production deployment automation plan](production-deployment-plan.md).

The browser will use the frontend's origin for both the site and API. The Render
static site will rewrite `/api/*` to the backend service's public URL, removing
the `/api` prefix, before applying the React single-page application fallback.
This keeps the existing frontend API base URL, avoids cross-origin browser
requests, and leaves the backend independently deployable. The project owner
verified direct and rewritten API routing, including authenticated cookie
forwarding, under [backlog item 31](backlog.md#31-verify-the-production-deployment).

The backend filesystem remains ephemeral. Attachment contents will use Neon's
S3-compatible object-storage interface rather than a Render disk, while
PostgreSQL metadata will use an encrypted Neon connection. Standard PostgreSQL
and S3 interfaces preserve a path to exports, backups, or different providers
later without making those features part of the first release.

The backend implements hosted attachment storage with
`@aws-sdk/client-s3`. A configuration-selected local provider remains the
default for development and tests, while production requires the S3 provider.
The hosted bucket is private and named `attachments`; object identities use
server-generated `attachments/<uuid>` keys, and PostgreSQL remains the source
of truth for ownership. The browser does not access the bucket directly.
Browser-view and download requests continue through the backend so the existing
user-scoped authorization is applied before object contents are streamed.

Uploads may use the backend's ephemeral disk as temporary validation space for
the configured 25 MiB maximum, but temporary content must be removed on both
success and failure. Durable attachment content exists only in object storage.
The S3 client is configured explicitly with the branch endpoint, region,
bucket, and a Neon credential scoped to `storage:read` and `storage:write`.
These values are runtime deployment secrets except for the bucket name,
endpoint, and region. The Neon project named `ai-study-tool`, its `production`
branch, and its private `attachments` bucket are provisioned in AWS US East
(N. Virginia). Persistence is verified during implementation by retrieving an
uploaded attachment after the local backend container is replaced while it
uses Neon Object Storage. The project owner also verified database and
attachment persistence across a Render backend restart or replacement.

The selected services cost $0 only while their free limits are respected. The
Render account must have no payment method so exhausted bandwidth or build
allowances suspend service instead of creating a charge. The expected production
limits are one sleeping Render web service, approximately one-minute cold
starts after 15 idle minutes, 5 GB of shared monthly Render outbound bandwidth,
1 GB of Neon PostgreSQL storage, 5 GB of Neon egress, and 5 GB of Neon Object
Storage. Provider terms were checked on December 17, 2026, Neon storage was
provisioned on December 18, 2026, and terms must be checked again before the
remaining hosted services are provisioned and before users are invited.
