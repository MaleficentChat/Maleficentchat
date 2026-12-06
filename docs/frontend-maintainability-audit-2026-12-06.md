# Frontend maintainability audit

Date: 2026-12-06  
Repository: `MaleficentChat/Maleficentchat`  
Baseline: current `main` branch at commit `97f7dbc8d5d68e22c93fa26c09a6f74d2e03a480`  
Working branch: `maintainability-audit-2026-12-06`

## Verified baseline

Measurements were taken from the complete contents of the current `main` branch files, not estimated from the screenshot.

| Area | Measurement |
|---|---:|
| `public/style.css` | 1,062,365 characters; 14,240 lines |
| `!important` in `public/style.css` | 12,388 occurrences |
| `public/app.js` | 866,631 characters; 9,981 lines |
| Named function declarations in `public/app.js` | 399 |
| Async named function declarations | 163 |
| Stylesheet links in `public/index.html` | 20 |
| Inline `<style>` blocks in `public/index.html` | 13 |
| Module script tags | 0 |

The stylesheet contains many repeated selector blocks. A quick text scan surfaced repeated selectors such as `.top-header`, `.main`, `.chat-wrap`, `.messages`, and `.composer`. This is a triage signal only: a proper CSS parser is needed to distinguish intentional media-query/keyframe repetition from conflicting declarations.

## Architecture observations

- The browser loads `public/app.js` as a classic script, not an ES module. Splitting it into modules without first mapping globals, initialization order, inline handlers, and cross-file function references would be unsafe.
- The main page loads multiple feature stylesheets and scripts, alongside 13 inline style blocks. This creates a cascade and load-order dependency that needs to be documented before consolidation.
- The app already has separate feature files (for example rank system, garden, calls, social live rooms, message effects, sticker reactions, navigation panels, and room-entry effects). These provide existing seams for incremental extraction; they should be reused rather than inventing a parallel architecture.
- The current package has a broad `npm run check` chain covering security and several feature-specific tests. Preserve and run it after each behavior-affecting change.

## Safe implementation sequence

1. **Baseline and dependency map:** inventory CSS selector ownership, source order, media queries, keyframes, global JS declarations, inline event handlers, and cross-file references.
2. **CSS ownership cleanup:** consolidate only provably duplicate declarations; replace `!important` only where computed cascade and visual regression checks prove equivalence. Keep intentional state/utility overrides.
3. **Feature CSS boundaries:** move feature-specific rules into the existing feature stylesheets in small, reversible batches; keep the same final cascade order until verified.
4. **JavaScript boundaries:** extract cohesive features behind explicit interfaces. Do not change classic-script semantics, initialization order, or global names until all consumers are mapped.
5. **Verification:** run `npm run check`, syntax checks, and browser smoke tests for login, room entry, messages/realtime, PMs, profiles, rank permissions, staff tools, Moments, wallet, notifications, media uploads, and mobile layout.
6. **Release:** deploy only after tests pass and compare live behavior; keep rollback available.

## Guardrails

- No feature removals, permission changes, data/schema changes, API contract changes, or visual redesign as part of maintainability work.
- Do not bulk-delete `!important`, concatenate CSS, or mechanically split `app.js`.
- Keep changes on this audit branch until reviewed and verified. Do not deploy this documentation-only audit to production.

## Verification status

- Source measurements: verified against complete files on `main`.
- Production behavior: not changed by this audit.
- Browser regression tests: not run in this pass.
- No production deployment was triggered.
