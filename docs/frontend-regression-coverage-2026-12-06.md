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

The Playwright branch smoke job serves the checked-out branch's own `public/` directory using a small Node static server. It tests desktop (1365×900) and mobile (390×844) viewports, HTTP 200, title, canonical URL, linked stylesheet loading, and horizontal overflow.

JavaScript is intentionally disabled in this static pass. This isolates the PR's HTML/CSS and avoids pretending that a static file server is a running authenticated MC backend. It is a branch-targeted layout/stylesheet smoke test, not an interactive application test.

### Production homepage health check

The earlier public homepage smoke run targeted `https://www.malchat.dpdns.org`. That confirms production homepage health at the time of the run, but does not test PR branch assets. It is retained in the audit history as a production health check, not branch regression evidence.

## Gaps relevant to the planned refactor

The current checks do not cover authenticated end-to-end or interactive runtime regression. Before broad CSS consolidation or moving UI code, add or run branch-targeted browser checks with an isolated backend for at least:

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
- Existing `npm run check`: passed in GitHub Actions on commit `ac5a67e64444c8162501b2c0d053ed30202f1f8d`.
- Earlier production homepage Playwright smoke: passed in desktop and mobile viewports.
- New branch static browser test: added; its CI result is pending until the latest workflow completes.
- Authenticated feature-level regression: not yet run.
- Runtime changes: limited to three exact duplicate CSS removals documented in the cascade triage reports.
- Production: unchanged.

## Gate

Do not label a CSS/JavaScript refactor as fully verified until the branch static browser test and relevant authenticated feature-level regression checks pass. Keep the audit branch isolated until that evidence is available; do not make test tooling a production dependency.
