# JavaScript runtime-boundary review (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

## Source facts inspected

- `public/index.html`: 83,309 characters.
- `public/app.js`: 866,631 characters; 399 named function declarations found by a lexical scan.
- The page loads `/socket.io/socket.io.js`, followed by five inline classic scripts, then `rank-system.js`, `app.js`, `garden.js`, `room-entry-effects.js`, `message-effects.js`, `sticker-reactions.js`, `navigation-panels.js`, `calls.js`, and `social-live-rooms.js`, followed by three more inline classic scripts.
- The HTML contains 20 inline event-handler attributes.
- The inline-handler identifier scan found 18 candidate function names; all but one matched named function declarations in `app.js`. The unmatched `getElementById` is a DOM API false positive, not an unresolved application function.

## Why this matters

The app is not currently organized as isolated ES modules. It uses classic scripts, inline scripts, and inline event handlers. Global declarations and load order can therefore be part of the runtime contract. A function that appears to have few textual references may still be called by:
- inline HTML event handlers;
- dynamically generated HTML strings;
- event listeners registered at runtime;
- other classic scripts through the global scope;
- server-rendered or data-driven UI hooks.

A simple search count is not a safe dead-code detector.

## Safe refactor boundary

1. Preserve script load order and classic-script semantics unless a dependency map and browser regression prove a change safe.
2. Do not convert `app.js` to an ES module as a formatting-only cleanup.
3. Do not delete low-reference functions based on lexical scans.
4. For any extraction, keep the existing global entry points as compatibility wrappers until all call sites and runtime paths are covered.
5. Add feature-level browser coverage for login, room entry, main chat messaging, PM open/close, profile actions, Moments, media, and live updates before changing shared runtime code.

## Status

This is a source-boundary review only. No JavaScript runtime files were changed. The current authenticated application paths are not covered by the public homepage smoke test, so no claim is made that they have been regression-tested.
