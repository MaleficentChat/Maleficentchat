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

## Gaps relevant to the planned refactor

The inspected package scripts do not currently define a browser automation or visual regression suite. The existing tests are valuable, but they cannot establish that CSS changes preserve the rendered layout, responsive behavior, overlays, modals, or interaction flows.

Before removing CSS overrides or moving UI code, add or run browser-level checks for at least:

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
- `npm run check`: not executed in this environment; no repository checkout/Node runtime is exposed through the connected GitHub tools.
- Browser regression: not executed; no connected browser automation session is available in this task.
- Runtime changes: none.
- Production: unchanged.

## Gate

Do not label a CSS/JavaScript refactor as verified until the existing `npm run check` completes and browser smoke/regression checks pass. If a browser suite is added, keep it on the audit branch first and do not make it a production dependency unless it is stable in CI.
