# Architecture Plan

## Goals

The architecture should support a web-based study workspace centered around linked notes, a student knowledge map, adaptive quizzes, and an AI study agent. It should remain simple to develop and operate, preserve student control over learning data, and be fully free to run at a small scale by using open-source components and forever-free service tiers where hosting is required.

## Overall Approach

The project will begin as a single application divided into clear functional areas rather than as a collection of independent services. This keeps deployment and maintenance manageable while allowing parts of the system to be separated later if growth makes that necessary.

The backend will be containerized so it can run consistently in local development and on a free hosting platform. The web frontend, backend, and data storage may be hosted separately when doing so makes the best use of free service tiers, but they will remain parts of one application.

## Main Components

### Web Application

The web application will provide the student-facing experience for creating and organizing notes, linking related ideas, viewing the knowledge map, taking quizzes, and interacting with the AI study agent. The first complete notes workflow will use plain text. Uploaded study files will follow as attachments in the same notes library rather than as a separate document system.

### Backend

The backend will own the application's data rules and coordinate the main study workflows. Its responsibilities will include:

- Managing users, classes, notes, note attachments, and links between notes.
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

The data layer will store notes, attachment metadata, links, classes, knowledge topics, topic relationships, quiz history, and evidence of learning. A note is the common container for student material: it can contain plain text and, in the attachment phase, one or more uploaded files. PostgreSQL will store note and attachment metadata, while uploaded file contents will use separately configured persistent file storage rather than the backend container or database.

The initial attachment workflow will store, list, and securely download supported files. Extracting text from PDFs, Word documents, PowerPoint presentations, scanned pages, or other formats for search and AI use is a later processing feature rather than part of the first upload implementation.

The knowledge map will be represented as connected topics with associated mastery and freshness information. Quiz results and other learning activity will provide evidence used to update those values over time.

### Background Processing

Tasks that do not need to finish during a web request may run in the background. These could include extracting content from uploaded files, processing notes, generating study material, or updating larger sections of the knowledge map. Background processing should remain optional until the workload requires it so the initial system stays small and inexpensive.

## High-Level Data Flow

1. A student creates or updates a plain-text note or uploads a supported study file.
2. The backend stores note data and attachment metadata, stores file contents in configured file storage, and associates the material with its owning student.
3. The AI agent requests only the notes and knowledge context needed for a study task.
4. The agent creates a quiz or study recommendation through the MCP tools.
5. The student completes the quiz in the web application.
6. The backend records the results as learning evidence and updates the relevant areas of the knowledge map.
7. Future quizzes use the updated map to focus on weak, stale, or incomplete knowledge.

## Deployment Direction

The initial deployment should use the fewest independently hosted parts possible. The containerized backend, web frontend, database, and optional file storage should be deployable locally and through free service tiers. Paid infrastructure should not be required for development or small-scale use, although free-tier capacity limits may restrict how many users or AI requests the hosted application can support.
