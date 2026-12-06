# CSS architecture inventory

Branch: `maintainability-audit-2026-12-06`  
Source: `public/index.html` stylesheet link order and full CSS contents at the branch baseline.

The 20 linked stylesheets are loaded in the following order. Keep this order unchanged until cascade tests prove a safe replacement.

| Order | Stylesheet | Lines | Characters | `!important` | Media rules | Keyframes |
|---:|---|---:|---:|---:|---:|---:|
| 1 | `style.css` | 14240 | 1,062,365 | 12,388 | 309 | 91 |
| 2 | `garden.css` | 361 | 57,013 | 159 | 16 | 18 |
| 3 | `mc-theme.css` | 79 | 6,856 | 0 | 2 | 0 |
| 4 | `mc-experience.css` | 1831 | 152,319 | 2,481 | 33 | 0 |
| 5 | `profile-effects-containment.css` | 28 | 2,800 | 41 | 1 | 0 |
| 6 | `message-effects.css` | 51 | 10,426 | 6 | 2 | 7 |
| 7 | `room-entry-effects.css` | 59 | 10,315 | 3 | 2 | 14 |
| 8 | `calls.css` | 25 | 4,110 | 13 | 2 | 0 |
| 9 | `room-directory-redesign.css` | 388 | 20,292 | 266 | 11 | 1 |
| 10 | `chat-layout-fixes.css` | 328 | 10,340 | 184 | 5 | 0 |
| 11 | `chat-scroll-isolation.css` | 119 | 3,274 | 76 | 1 | 0 |
| 12 | `mc-kp-navigation.css` | 286 | 11,032 | 267 | 3 | 0 |
| 13 | `mc-flat-ui.css` | 189 | 7,536 | 94 | 2 | 0 |
| 14 | `mc-kp-experience.css` | 1501 | 124,228 | 1,989 | 26 | 0 |
| 15 | `mc-outline-corrections.css` | 2438 | 105,013 | 1,751 | 28 | 11 |
| 16 | `ui-polish-20261121.css` | 300 | 18,864 | 407 | 2 | 0 |
| 17 | `rooms-join-panel.css` | 24 | 2,476 | 5 | 1 | 0 |
| 18 | `profile-frame-accent-final.css` | 43 | 2,867 | 18 | 0 | 0 |
| 19 | `mc-moments-studio.css` | 77 | 12,757 | 317 | 2 | 0 |
| 20 | `sticker-reactions.css` | 128 | 10,505 | 2 | 3 | 2 |

## Main conclusions

- The primary stylesheet and two large override layers dominate the maintenance burden: `style.css`, `mc-experience.css`, `mc-kp-experience.css`, and `mc-outline-corrections.css`.
- The order of stylesheets is part of current UI behavior. Do not reorder, concatenate, or remove files based only on size or names.
- Feature-specific sheets such as `mc-moments-studio.css`, `message-effects.css`, `room-entry-effects.css`, `calls.css`, and `sticker-reactions.css` are already useful modular boundaries.
- Several files contain intentional animation keyframes and responsive rules. Any deduplication must preserve keyframe names, media-query scope, selector specificity, and reduced-motion behavior.
- A high `!important` count is a warning, not proof each declaration is redundant. Each removal needs cascade and visual regression evidence.

## Safe next action

Build selector ownership and declaration-level overlap reports for the four largest stylesheets first. Identify exact duplicate declarations and conflicting overrides with their source order and media context. Only then make narrow changes with before/after browser screenshots and the existing test suite.

## Current implementation status

This inventory is documentation only. No runtime CSS was modified and no production deployment was triggered.
