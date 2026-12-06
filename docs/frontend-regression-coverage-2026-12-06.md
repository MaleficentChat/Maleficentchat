# Existing regression coverage map

Date: 2026-12-06  
Branch: `maintainability-audit-2026-12-06`

## Existing automated checks

The current `npm run check` script is a sequential chain of static assertions, feature tests, and Node syntax checks. The test files below were inspected directly on the audit branch.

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

## Browser smoke coverage and its boundary

The added Playwright smoke script checks the public homepage at desktop (1365×900) and mobile (390×844) sizes. It verifies HTTP 200, page title, canonical URL, linked stylesheet loading, uncaught page errors, and horizontal overflow.

**Important limitation:** the workflow currently points `MC_SMOKE_URL` at the live production domain. Therefore, this browser job is a production homepage health check; it does not render the pull-request branch's CSS/HTML/JavaScript. It must not be described as visual or browser regression validation of the PR changes.

The latest audit-branch commit `fd9f7656369d9e32042e46579e33fbdcb29af83d` was checked by GitHub Actions:
- Existing `npm run check` suite: passed.
- Public homepage Playwright smoke: passed in both desktop and mobile viewports.
- The push and pull-request runs both completed successfully.
- Site audit, rank-system, news-feed syntax, news UI syntax and general syntax workflows: passed.

These results confirm the repository test suite passed and the current production homepage smoke passed. They do not prove that the branch's stylesheet edits preserve all rendered states.

## Gaps relevant to the planned refactor

The current checks do not cover authenticated end-to-end or visual regression flows. Before broad CSS consolidation or moving UI code, add or run branch-targeted browser checks for at least:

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
- `npm run check`: passed in GitHub Actions on commit `fd9f7656369d9e32042e46579e33fbdcb29af83d`.
- Production homepage browser smoke: passed in GitHub Actions at desktop and mobile sizes.
- Branch-targeted browser regression: not yet run; current workflow smoke target is production, not the PR checkout.
- Authenticated feature-level regression: not yet run.
- Runtime changes: limited to three exact duplicate CSS removals documented in the cascade triage reports.
- Production: unchanged.

## Gate

Do not label a CSS/JavaScript refactor as fully verified until branch-targeted browser checks and the relevant authenticated feature-level regression checks pass. Keep the audit branch isolated until that evidence is available; do not make test tooling a production dependency.
