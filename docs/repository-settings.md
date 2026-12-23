# Repository Settings

Some project settings are configured in GitHub and cannot be enforced by files in this repository. This document records the expected configuration so it can be reviewed and restored if needed.

## Main Branch Ruleset

The repository has an active branch ruleset named `Protect main` with the following configuration:

- Target the default branch, currently `main`.
- Do not allow any users, roles, teams, or applications to bypass the ruleset.
- Require all changes to use a pull request.
- Require zero approving reviews while the project has one developer.
- Do not require Code Owner review, approval of the latest push, conversation resolution, or extra approval for unattributed changes.
- Require the GitHub Actions status check named `checks` to pass.
- Require pull request branches to be up to date with `main` before merging.
- Block force pushes.
- Block deletion of `main`.

The ruleset is available under **Settings → Rules → Rulesets**. If the CI workflow or job name changes, update the required status check in the ruleset and this document together. Review the approval requirements when the project gains another developer.

## Production Environment

The GitHub environment named `production` protects the production migration
and deployment credentials used only by the manually dispatched release
workflow. Configure it with these values:

- environment secret `MIGRATION_DATABASE_URL`;
- environment secret `RENDER_API_KEY`, using a workspace-scoped Render key
  with only `Deploys: Run` permission;
- environment variable `RENDER_BACKEND_SERVICE_ID`; and
- environment variable `RENDER_FRONTEND_SERVICE_ID`.

Do not move these credentials to repository-level secrets or make them
available to pull-request jobs. The release workflow separately proves that
the selected commit belongs to `main` and its latest required `checks` run
succeeded before entering this environment.
