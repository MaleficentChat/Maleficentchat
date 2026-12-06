# People-panel row cascade review (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

## Scope

Reviewed the People-panel card rules in `public/mc-experience.css` and
`public/mc-kp-experience.css`, including the later room-chat-specific layout
override. The stylesheet inventory confirms the experience layer loads before
the KP experience layer. This is a source-order review, not a computed-style
browser capture.

## Cascade map

### 1. Experience-layer component baseline

At approximately lines 206–247 of `mc-experience.css`, the People panel gets
its panel shell, tabs, status control, list, row card, avatar, text and online
indicator styles. This is the broad component/theme layer.

### 2. First People-row correction

At approximately lines 1193–1247, `mc-experience.css` changes rows to
single-column cards with flexible height, 46px avatars, larger copy and no
hover movement. Its own comment says this replaces an earlier oversized
fixed-height treatment.

### 3. Second People-row correction in the same file

Immediately afterwards (approximately lines 1250–1305), another block targets
the same grid, row, avatar, copy and status selectors. It changes the row
surface to a bordered dark card, changes avatars from 46px to 42px, changes
copy from flex to grid, adds ellipsis behavior, and introduces a <=700px
compact variant with 38px avatars and smaller text.

**Source-level conclusion:** the second block supersedes several declarations
from the first block at the same selector specificity and later source order.
It is a strong consolidation candidate, but not a safe deletion candidate:
the first block's properties that are not repeated in the second block can
still remain effective (for example, some sizing, border, hover and transition
details). A merged replacement would need a complete property-by-property
comparison, not deletion of the earlier block.

### 4. KP theme overlay

At approximately lines 1339–1354 of `mc-kp-experience.css`, the KP layer
applies blue/gold surface, border, text, hover and online-status colors to
People-panel and generic user-card selectors. These rules are theme ownership,
not duplicate structure from the earlier monochrome experience layer.

### 5. Final room-chat drawer layout

At approximately lines 1405–1468 of `mc-kp-experience.css`, rules scoped to
`#viewRooms.chatting #onlinePanel #onlineUsers` set the active People drawer
to a compact 48px horizontal row with a 36px avatar, one-line name/status
content and hidden `.room-user-rank` text. This is narrower and more specific
than the earlier generic row rules and is the intended final layout for that
active chat drawer. The <=700px block repeats the 48px row dimensions, so it
appears to be a responsive reinforcement rather than a distinct mobile layout.

## Classification

| Rule group | Classification | Decision |
|---|---|---|
| Initial panel shell/tabs/status styles | BASE / FEATURE | Preserve |
| First People-row correction | OVERRIDE / partial superseded layer | Consolidation candidate; do not delete in isolation |
| Second People-row correction | OVERRIDE / responsive component layer | Preserve pending property-level merge analysis |
| KP colors for People/user cards | THEME | Preserve; intentionally owns palette |
| Active chat drawer 48px row | FINAL-FIX / STATE-SCOPED | Preserve; more specific active-view layout |
| <=700px 48px reinforcement | RESPONSIVE / likely redundant | Candidate for simplification only after viewport computed-style comparison |

## Safe conclusions and limits

- The two generic People-row blocks in `mc-experience.css` are not byte-for-byte
  duplicates. The later block wins for overlapping declarations but does not
  repeat every earlier property.
- The KP layer's blue/gold rules intentionally replace monochrome colors.
- The active-chat drawer rules intentionally replace generic row dimensions,
  avatar dimensions and text treatment.
- No runtime rule has been removed or merged. Without authenticated browser
  access, actual drawer state, rendered markup, and computed styles cannot be
  confirmed here.

## Verification required before changing runtime CSS

1. Open the People drawer while in a room and inspect the actual DOM hierarchy.
2. Capture computed styles at desktop, 700px, 390px and 320px widths.
3. Verify avatar, row height, badge/rank visibility, long names and online status.
4. Check other contexts where `#onlinePanel` may appear without
   `#viewRooms.chatting`.
5. Compare screenshots before/after any consolidation and run the full CI suite.

## Changes made

Documentation only. No stylesheet, script, markup, runtime behavior or feature
was changed. No rule is marked safe to delete based on this source review.

## Follow-up: exact redundant mobile reinforcement removed

A narrow source-level proof was completed for the mobile block in
`public/mc-kp-experience.css` immediately after the active-chat drawer rules.

The `@media(max-width:700px)` block repeated only these declarations on
`#viewRooms.chatting #onlinePanel #onlineUsers .online-user-grid>.online-user`:

- `height:48px!important`
- `min-height:48px!important`
- `max-height:48px!important`
- `padding:5px 8px!important`
- `gap:8px!important`

All five declarations already exist with identical values in the immediately
preceding base rule for the exact same selector, which applies at every
viewport width. The media block added no distinct selector, state, property,
or value. Removing it therefore leaves the same declarations active at widths
above and below 700px; it does not change the cascade result.

**Change made:** removed only that 238-character duplicate media block.
The active 48px drawer row rule, avatar sizing, text truncation, theme colors,
and generic People-row rules remain untouched.

This is a proven duplicate by selector/property/value and media-scope review,
not a visual redesign. CI is being rerun against the resulting commit.
