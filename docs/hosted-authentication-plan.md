# Hosted Authentication Plan

This plan records the completed implementation decisions for backlog item 26.
The core schema, backend, frontend, configuration, Clerk development-instance
flow, and focused automated tests have been verified. The project owner also
verified hosted authentication on Render under
[backlog item 31](backlog.md#31-verify-the-production-deployment).

## Selected Approach

- Use Clerk Hobby as the hosted identity provider.
- Use the existing Clerk development instance for production because
  the provider-assigned `onrender.com` hostname does not provide the DNS control
  required to configure a Clerk production instance. This choice affects the
  Clerk key type only; the deployed application still runs with
  `NODE_ENV=production` and `AUTH_MODE=clerk`.
- Start with email one-time-code sign-in while leaving other Clerk sign-in
  methods available for later configuration.
- Use Clerk Invite-only mode and let Clerk manage invitations, sign-up, and
  sign-in without an application-owned allowlist or invitation store.
- Use Clerk's short-lived signed session token through the same-origin cookie
  sent to `/api/*`. Do not store authentication tokens in browser storage or
  add an application-managed session table.
- Accept the Hobby plan's fixed seven-day session lifetime for current users.
- Disable access without deleting the internal user or their study data.

The development instance is suitable only for the owner and a small group of
invited users. Its development keys (`pk_test_` and `sk_test_`), user
limit, and less strict development security posture are not approved for a
public release. If the application later receives a
controlled domain with manageable DNS, Clerk production mode remains an
approved path: configure that domain in a Clerk production instance, replace
the keys with `pk_live_` and `sk_live_` values, update the authorized frontend
origin, and re-run the hosted authentication checks. Clerk environments have
separate users, so existing users must be invited or migrated deliberately.

## Request and Identity Flow

1. An invited user accepts the Clerk invitation and signs in with an email
   one-time code.
2. Clerk establishes the browser session on the Render frontend origin.
3. The browser calls same-origin `/api/*` routes, and the Render rewrite
   forwards the request and its session cookie to the Fastify service.
4. The backend validates the Clerk session, including its signature,
   expiration, issuer, and authorized frontend origin.
5. The backend maps the verified Clerk subject to an internal user UUID.
6. Existing note and collection services receive that internal user and keep
   enforcing their current ownership rules.

The health endpoint remains public. No request body, URL parameter, forwarded
identity header, or development header may select the hosted internal user.

## Internal User Provisioning

Extend the existing `users` record with:

- nullable `auth_provider` and `auth_subject` fields with a unique constraint
  on the pair;
- an `is_active` flag that defaults to true.

The fields remain nullable so seeded development users do not need hosted
identities. Use provider-neutral names even though Clerk is the only selected
provider.

Provision a hosted user just in time on their first authenticated API request:

1. Look up the internal user by the verified provider and subject.
2. If no mapping exists, retrieve the Clerk user profile on the backend and
   confirm that its subject matches the authenticated session.
3. In one database transaction, create the internal user, identity mapping,
   and non-deletable General collection.
4. Use the identity uniqueness constraint and an idempotent retry/read path to
   handle concurrent first requests without duplicate users.

After provisioning, the stable Clerk subject is the identity key. A later email
change does not move data to a different internal user.

## Backend Changes

- Add Clerk configuration validation and the supported Clerk Fastify SDK.
- In production, authenticate every route except `/health` with Clerk and
  resolve the internal user before route handlers call application services.
- Validate the expected frontend origin as an authorized party.
- Retain the existing development-user resolver only when `NODE_ENV` is not
  `production`; continue rejecting the development header in production.
- Return `401` for missing, invalid, expired, or mismatched authentication.
  Return `403` for a disabled identity.
- Avoid logging session tokens, Clerk secret keys, email-code values, or full
  authentication headers.

Expected authentication configuration:

- frontend build time: `VITE_CLERK_PUBLISHABLE_KEY`;
- backend runtime: Clerk publishable and secret keys and the authorized
  frontend origin.

The exact environment variable inventory and deployment-secret procedure are
recorded in the
[hosted configuration and packaging plan](hosted-configuration-plan.md).

## Frontend Changes

- Add Clerk's React provider and prebuilt sign-in UI.
- Render the application only for a signed-in user and provide an explicit
  sign-out control.
- Remove the development-user header from production fetch, upload, browser-view,
  and download requests. Same-origin cookies authenticate all of these paths.
- Preserve the current development identity outside production so the local
  workflow and seeded-user tests remain usable.
- On `401`, clear authenticated application state and show sign-in. On `403`,
  show an access-denied or disabled-account state without repeatedly retrying
  API requests.
- On sign-out, terminate the Clerk session and clear user-specific frontend
  state before returning to sign-in.

## Focused Verification

Add the smallest stable tests that cover:

- missing, malformed, expired, wrong-issuer, and wrong-origin sessions;
- production rejection of the development identity header;
- rejection when the provider profile does not match the authenticated subject;
- first-request provisioning, General collection creation, repeat requests,
  and concurrent provisioning;
- disabled-user rejection without data deletion;
- frontend signed-out, expired-session, access-denied, and sign-out behavior;
- isolation proving two hosted identities resolve to different internal users
  and cannot access each other's collections, notes, or attachment contents.

Use mocked Clerk verification and profile dependencies for focused tests. Do
not call Clerk's live service from the regular unit or integration suite. Only
update the existing end-to-end workflow if the authentication integration
breaks it.

The hosted verification covered the selected
Clerk development instance, invitation and email-code flow, seven-day
expiration behavior, sign-out, Render rewrite cookie forwarding, and backend
authorized-party configuration.

## Implementation Order

1. Add the schema migration and transactional identity-provisioning service.
2. Add backend Clerk configuration, session validation, profile matching, and
   environment-specific current-user resolution.
3. Add frontend Clerk initialization, authentication states, and sign-out;
   remove production development headers from every API transport.
4. Add focused backend and frontend tests, including two-user isolation.
5. Update API, development-workflow, environment, and deployment documentation
   to match the verified implementation.
6. Run the relevant formatting, lint, typecheck, test, and build checks, then
   update backlog checkboxes only for behavior that has been verified.

## Out of Scope

- Social sign-in, passwords, MFA, passkeys, self-service registration, and an
  in-application invitation administration screen.
- Production account deletion, automated retention, or recovery guarantees.
- Authentication design for the future remote MCP interface.
- Switching to a Clerk production instance before a controlled domain and DNS
  are available.
- Changes to note, collection, link, or attachment authorization rules beyond
  resolving their existing internal user scope from the hosted identity.
