# Rank halo cascade review (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

## Scope

Focused review of the rank halo and rank-glyph chain in
`public/mc-outline-corrections.css`. This is a source-order and selector
review only. It is not a browser-computed-style capture.

## What the source currently does

1. **Initial broad badge animation** — a group of rank selectors receives
   3D flip animation and an animated GIF aura. This is later superseded.
2. **Pseudo-element halo pass** — broad rank selectors are positioned and
   given a rotating gold pseudo-ring. People-panel ring sizing is separately
   adjusted.
3. **Real ring element pass** — the main-chat and People-panel badge selectors
   disable their pseudo-rings; a real `.mc-rank-ring` element is styled, with
   the glyph layered above it using `.mc-rank-glyph`.
4. **Main-chat layout corrections** — successive blocks correct clipping,
   badge width, message-author flex order, ring centering, ring diameter and
   animation. The source comments record that the actual active chat selector
   is `#viewRooms.chatting`; an earlier `.main-room-chat` scope was not
   consistently present.
5. **Final main-chat positioning pass** — the last targeted main-chat rule
   places the 28px ring at the centre of the 22px badge and animates
   `mcRankHaloCenteredFinal` over 1.8 seconds. The final matching
   `prefers-reduced-motion: reduce` block disables that animation and retains
   centering.
6. **Scope restriction** — the later policy hides real rings outside the
   approved People-panel and main-room message badge locations, while
   explicitly displaying them at those locations.

## Rule classification

| Rule group | Classification | Current review decision |
|---|---|---|
| Broad rank flip and GIF aura | OVERRIDE / superseded implementation | Do not remove until all rank surfaces are checked |
| Broad pseudo-element ring | FEATURE / superseded implementation | Later pseudo-element reset exists; verify every rank surface before consolidation |
| `.mc-rank-ring` and `.mc-rank-glyph` | FEATURE | Active implementation; preserve |
| `#viewRooms.main-room-chat` overflow/size pass | FINAL-FIX candidate / stale-scope candidate | Source comment says this scope was not consistently present; verify runtime class before removal |
| `#viewRooms.chatting` overflow and badge sizing | FINAL-FIX | Preserve until the main-chat ring is verified in desktop and mobile |
| Repeated main-chat ring keyframes and sizing blocks | DUPLICATE-CANDIDATE / historical override chain | Strong consolidation candidate, but no safe deletion established |
| Final reduced-motion rule | ACCESSIBILITY / STATE | Preserve; it disables the final main-chat ring animation |
| Final ring allow-list | STATE / FEATURE boundary | Preserve; it enforces the documented two-location policy |

## Cascade conclusions

- This is not a simple repeated-selector cleanup. Several later rules deliberately
  replace earlier approaches: pseudo-element ring to real DOM ring, badge order
  changes, ring sizing changes, and transform/rotation animation experiments.
- The final main-chat rule is the effective intended source-level outcome:
  badge before username, 22px badge, 28px centered ring, 1.8-second orbit,
  reduced-motion animation disabled.
- The People-panel ring has separate sizing and placement rules. Do not fold
  those into the main-chat rule without a separate comparison.
- The `.main-room-chat` scope is a candidate for removal only after confirming
  that no supported runtime state uses that class and that its other declarations
  do not affect a separate view.
- The source-only review cannot prove that the ring element is present in all
  rendered message rows, that no parent clips it, or that the final visual
  matches the intended appearance.

## Required verification before consolidation

1. Inspect actual DOM for a normal message, a direct message, and a system message.
2. Capture computed styles for the badge, ring and author group in the main chat
   at desktop and mobile widths.
3. Confirm the ring is visible and centered, the glyph remains readable, and
   the badge is on the intended side of the username.
4. Repeat with `prefers-reduced-motion: reduce`; the ring must remain static.
5. Inspect the People panel separately, including compact/mobile layout.
6. Check profile rank labels and room-user badges to confirm the allow-list
   prevents unintended rings.
7. Run the full regression suite and browser screenshots after any consolidation.

## Changes made

Documentation only. No CSS, JavaScript, DOM behavior, animation, feature or
stylesheet order was changed. No rule is marked safe to delete based on this
review alone.
