# Existing regression coverage map

Date: 2026-12-06  
Branch: `maintainability-audit-2026-12-06`

## Existing automated checks

The current `npm run check` script is a sequential chain of static assertions, feature tests, and Node syntax checks.

| Existing check | What it covers |
|---|---|
| `scripts/check-security.js` | Security/configuration invariants across server, client, database, call signaling, and related routes |
| `scripts/test-garden-system.js` | Garden growth, levels, environment, seed/decor/insect catalog invariants |
| `scripts/test-rank-system.js` | Rank definitions, legacy normalization, rank ordering and permissions |
| `scripts/test-media-validation.js` | Media file signature/type validation |
| `scripts/test-db-persistence.js` | Transaction and persistence behavior using a fake database client |
| `scripts/test-profile-frame-accent.js` | Profile frame accent stylesheet presence, ordering, and selector scope |
| `scripts/test-message-reconciliation.js` | Message history reconciliation and read/deleted state preservation |
| `scripts/test-wallet-reward-commit.js` | Wallet cache update occurs after transaction commit |
| `scripts/test-wallet-conversion-limit.js` | Gold storage limit handling during conversion |
| `scripts/test-message-effects.js` | Message effect catalog and rank policy |
| `scripts/test-sticker-reactions.js` | Sticker catalog, picker, app/server integration and stylesheet invariants |
| Node `--check` entries | Syntax validation for server, database, signaling and selected browser scripts |

## Browser smoke coverage

### Branch static browser test

The Playwright branch smoke job serves the checked-out branch's own `public/` directory using `scripts/serve-static-smoke.js`. It tests desktop (1365×900) and mobile (390×844) viewports, HTTP 200, title, canonical URL, linked CSS loading and horizontal overflow.

JavaScript is intentionally disabled in this static pass. This isolates the PR's HTML/CSS and avoids pretending that a static file server is a running authenticated MC backend. It is a branch-targeted layout/stylesheet smoke test, not an interactive application test.

### Production homepage health check

The earlier public homepage smoke run targeted `https://www.malchat.dpdns.org`. It is retained as a production health check, not branch regression evidence.

## Authenticated test environment availability

A read-only Railway inventory on 2026-12-06 found one Railway project named `Maleficent Chat`, with one non-ephemeral `production` environment and one live `Maleficent Chat Web` service. No staging environment or Railway environment fork currently exists.

The service is connected to `MaleficentChat/Maleficentchat`; its currently live deployment is reported as SUCCESS. The service's variable-name inventory includes `DATABASE_URL` and `SESSION_SECRET`, but secret values were not read or exposed.

No isolated backend/database has been provisioned for the PR branch. The production database must not be used for authenticated regression. Creating additional Railway resources may incur usage/cost and needs explicit approval before provisioning. The currently available Railway operations in this workflow do not expose an environment-fork creation action.

## Required authenticated regression matrix

Once an isolated backend and test account are available, cover:

- Login and direct entry into main chat
- Room switching and live message delivery
- Private message open/minimize/restore/close
- Profile view/edit and rank badge display
- Rank-gated staff/developer panels and server-side authorization
- Moments create/edit/view flows
- Wallet panels and conversion/reward actions
- Notifications, reports, and room controls
- Image/video/sticker uploads and media viewers
- Mobile viewport layouts, scroll containment, and reduced-motion behavior

## Execution status

- Test inventory: inspected from repository source.
- Existing `npm run check`: passed in GitHub Actions on the latest audited workflow commit.
- Branch-local Playwright static browser smoke: passed on desktop and mobile in both push and pull-request workflow runs for commit `bb4b886c7515506ce8499d12cad19f041a2fda7c`.
- Earlier production homepage smoke: passed in desktop and mobile viewports.
- Authenticated feature-level regression: not yet run; isolated backend/test account unavailable.
- Runtime changes: limited to three exact duplicate CSS removals documented in the cascade triage reports.
- Production: unchanged; no merge or deployment performed.

## Gate

Do not label the audit as fully verified until authenticated feature-level regression is run against an isolated backend and test account. Keep the audit branch isolated; do not use production data or make test tooling a production dependency.
