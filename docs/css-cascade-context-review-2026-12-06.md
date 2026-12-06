# CSS cascade-context review (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

## Review scope

Reviewed repeated selector/declaration candidates in:
- `public/mc-experience.css`
- `public/mc-kp-experience.css`
- `public/mc-outline-corrections.css`

This review inspected the complete surrounding rule text for the highest-frequency candidates surfaced by the static triage report.

## Findings

### 1. Main-chat rank halo in `mc-outline-corrections.css`

The selector

```css
#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring
```

appears in a sequence of dated fixes. The blocks are not equivalent duplicates. They successively adjust:
- absolute centering and fixed ring dimensions;
- transform and transform-origin;
- rotation strategy (transform animation, independent `rotate`, and later keyframe names);
- ring border colors and visible arc;
- final positioning and reduced-motion behavior.

Some repeated properties are deliberate overrides of earlier attempts. Removing earlier/later blocks without checking the effective final cascade and reduced-motion rendering could change the badge animation or placement.

**Decision:** do not consolidate this selector in a text-only pass. A future cleanup should first reproduce the current final computed style in both normal and `prefers-reduced-motion: reduce` modes, then replace the historical chain with one verified final rule.

### 2. Leaderboard rules in `mc-experience.css` and `mc-kp-experience.css`

Both files contain a leaderboard rule family with similar layout declarations. The surrounding declarations differ in theme colors and surface treatments (neutral dark versus blue/gold), and the files are loaded as separate cascade layers. The repeated grid declarations are not sufficient evidence that one file can be removed or merged.

**Decision:** retain both files and their current load order. Any shared structural extraction must preserve theme-specific variables/colors and confirm the computed styles on the actual leaderboard screen.

### 3. Online-user card rules in `mc-experience.css`

Repeated `.online-user` declarations occur in multiple portions of the stylesheet. Their surrounding blocks are not proven to share identical media/state context.

**Decision:** no deletion or merge until each enclosing media query/state scope and the online panel's desktop/mobile computed styles are compared.

## Safe cleanup boundary

- No runtime CSS or JavaScript changed in this review.
- No selector, keyframe, media query, or `!important` declaration was removed.
- Preserve stylesheet link order.
- Treat static duplicate counts as review leads only.
- Before a runtime CSS change, capture the current UI and computed styles for the affected feature at desktop and mobile sizes, including reduced-motion where animations are involved.

## Status

This is a context review, not a completed CSS refactor. Production remains unchanged.


## 4. Foundational shell selectors in `style.css`

A source-order review of the repeated `.main`, `.top-header`, `.messages`, and `.composer` selectors confirms that the repeated declarations are not safe text-only duplicates:

- `.main` changes between rail-aware desktop geometry, full-width/mobile geometry, fixed app-shell positioning, and later feature/layout corrections. The same property (for example `width` or `margin-left`) has different values and/or applies under different responsive scopes.
- `.top-header` has an initial fixed header, sticky/fixed responsive variants, later safe-area and z-index corrections, and theme surface changes. The position and dimensions are tied to the app shell and viewport behavior.
- `.messages` has base flex scrolling, mobile bottom padding, active-chat-specific flex sizing, and later scroll-isolation/background corrections. Similar `min-height` and padding values do not establish equivalent scroll behavior.
- `.composer` has base flex styling, sticky/fixed alternatives, active-chat grid layout, mobile fixed positioning, and later overrides in the outline-correction layer. Consolidating without a live layout comparison risks composer overlap or message-scroll regressions.

**Decision:** retain these chains. A safe future consolidation requires computed-style capture for the logged-in chat at desktop and mobile sizes, room/chat state transitions, and keyboard/viewport resize conditions. This pass makes no changes to these selectors.

## 5. Exact declaration scan outcome

A follow-up scan checked repeated identical property/value pairs inside individual rules in the four largest CSS files. It found and removed only:
- the duplicate `display:none` in the mobile chat-tools drawer rule in `style.css`;
- the duplicate `top:50%!important` and `bottom:auto!important` pair in the final People-panel badge rule in `mc-outline-corrections.css`.

The scan reported no remaining identical property/value repetitions inside a single parsed rule in those four files. This is a targeted textual scan, not a complete standards-compliant CSS parser or proof that cross-rule overrides are obsolete.
