# CSS repeated-declaration triage (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

This is a static candidate report for the four largest CSS layers. It is **not** a deletion list. The scan groups exact selector + property + value text repeated in the same file. It does not prove redundancy: rules may be inside different media/supports/container contexts, pseudo states, layers, or intentional cascade stages. CSS nesting and selector lists also need parser-aware interpretation.

## Results

### `public/style.css`

- Source size: 1,062,365 characters
- Repeated exact selector/property/value groups: 1463

| Selector | Property | Value | Occurrences |
|---|---|---|---:|
| `0%,100%` | `filter` | `brightness(1)` | 10 |
| `.main` | `margin-left` | `0` | 8 |
| `.main` | `width` | `100%` | 7 |
| `0%,100%` | `transform` | `translateY(0)` | 7 |
| `.top-header` | `left` | `0` | 6 |
| `.top-header` | `position` | `fixed` | 5 |
| `.messages` | `min-height` | `0` | 5 |
| `.composer` | `bottom` | `0` | 5 |
| `.main` | `height` | `100dvh` | 5 |
| `#modal:has(.profile-modal) .profile-stats` | `align-items` | `center!important` | 5 |
| `#modal:has(.profile-modal) .profile-tabs` | `overflow-x` | `auto!important` | 5 |
| `#modal:has(.profile-modal) .profile-modal` | `overflow` | `visible!important` | 5 |
| `0%,100%` | `transform` | `scale(1)` | 5 |
| `.top-header` | `top` | `0` | 4 |
| `.chat-wrap` | `height` | `100%` | 4 |
| `.profile-tabs` | `justify-content` | `flex-start` | 4 |
| `:root` | `--rail-w` | `0px` | 4 |
| `.main` | `overflow` | `hidden` | 4 |

### `public/mc-experience.css`

- Source size: 152,319 characters
- Repeated exact selector/property/value groups: 108

| Selector | Property | Value | Occurrences |
|---|---|---|---:|
| `#viewLeaderboard #leaderboard` | `display` | `grid!important` | 3 |
| `#viewLeaderboard #leaderboard` | `align-content` | `start!important` | 3 |
| `#viewLeaderboard #leaderboard` | `min-height` | `0!important` | 3 |
| `#onlinePanel .online-user` | `box-sizing` | `border-box!important` | 3 |
| `#onlinePanel .online-user` | `display` | `flex!important` | 3 |
| `#onlinePanel .online-user` | `align-items` | `center!important` | 3 |
| `#onlinePanel .online-user` | `width` | `100%!important` | 3 |
| `#onlinePanel .online-user` | `min-width` | `0!important` | 3 |
| `#onlinePanel .online-user` | `box-shadow` | `none!important` | 3 |
| `#onlinePanel .online-user` | `transform` | `none!important` | 3 |
| `#onlinePanel .online-user-copy` | `flex` | `1 1 auto!important` | 3 |
| `#onlinePanel .online-user-copy` | `min-width` | `0!important` | 3 |
| `#onlinePanel .online-user-copy>b` | `font-weight` | `750!important` | 3 |
| `#onlinePanel .online-user>.status` | `flex` | `0 0 8px!important` | 3 |
| `#onlinePanel .online-user>.status` | `margin-left` | `auto!important` | 3 |
| `#onlinePanel .online-user` | `border-radius` | `12px!important` | 2 |
| `#viewRooms.chatting .chat-tools-heading` | `grid-column` | `1/-1` | 2 |
| `#viewRooms.chatting .composer .send` | `min-width` | `58px!important` | 2 |

### `public/mc-kp-experience.css`

- Source size: 124,228 characters
- Repeated exact selector/property/value groups: 79

| Selector | Property | Value | Occurrences |
|---|---|---|---:|
| `#viewRooms.chatting .chat-tools-drawer>button` | `flex-direction` | `row!important` | 3 |
| `#viewLeaderboard #leaderboard` | `display` | `grid!important` | 3 |
| `#viewLeaderboard #leaderboard` | `align-content` | `start!important` | 3 |
| `#viewLeaderboard #leaderboard` | `min-height` | `0!important` | 3 |
| `.top-brand-copy span:after` | `content` | `"THE SOCIAL REALM"!important` | 2 |
| `.main` | `background` | `transparent!important` | 2 |
| `#viewRooms.chatting .chat-tools-heading` | `grid-column` | `1/-1` | 2 |
| `#viewRooms.chatting .chat-tools-drawer>button` | `display` | `flex!important` | 2 |
| `#viewRooms.chatting .chat-tools-drawer>button` | `min-width` | `0!important` | 2 |
| `#viewRooms.chatting .composer .send` | `min-width` | `58px!important` | 2 |
| `#viewRooms.chatting .composer .send` | `font-size` | `12px!important` | 2 |
| `#viewRooms.chatting .chat-tools-drawer>button` | `align-items` | `center!important` | 2 |
| `#viewRooms.chatting .chat-tools-drawer>button` | `gap` | `9px!important` | 2 |
| `.profile-modal .profile-tabs` | `display` | `flex!important` | 2 |
| `#staff .admin-activity-logs>.admin-activity-logs-card` | `width` | `100%!important` | 2 |
| `#staff .admin-activity-logs>.admin-activity-logs-card` | `max-width` | `none!important` | 2 |
| `.profile-modal.kp-public-profile .equipped-profile-frame` | `display` | `grid!important` | 2 |
| `.profile-modal.kp-public-profile .equipped-profile-frame` | `place-items` | `center!important` | 2 |

### `public/mc-outline-corrections.css`

- Source size: 105,013 characters
- Repeated exact selector/property/value groups: 139

| Selector | Property | Value | Occurrences |
|---|---|---|---:|
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `aspect-ratio` | `1/1!important` | 6 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `border-radius` | `50%!important` | 6 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `transform` | `translate(-50%,-50%)!important` | 6 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `transform-origin` | `50% 50%!important` | 5 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `left` | `50%!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `top` | `50%!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `right` | `auto!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `bottom` | `auto!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `box-sizing` | `border-box!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `animation` | `none!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `width` | `28px!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `height` | `28px!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `min-width` | `28px!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `min-height` | `28px!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `max-width` | `28px!important` | 4 |
| `#viewRooms.chatting #messages > .msg:not(.dm-msg):not(.system-message) .msg-author-group .message-rank-floating .mc-rank-ring` | `max-height` | `28px!important` | 4 |
| `#sidebar #roomsNavList` | `overflow-x` | `hidden!important` | 3 |
| `.message-rank-floating, .rank, .room-user-rank, .profile-rank .rank, .profile-rank-badge, .rank-badge, .rank-icon, #onlineUsers .online-user-rank-badge, #onlinePanel #onlineUsers .online-user-rank-badge, #onlinePanel .online-user-grid .online-user-rank-badge` | `animation` | `none!important` | 3 |


## Interpretation and safe next step

- The report identifies repeated declarations worth inspecting, not safe removals.
- Do not delete a repeated declaration unless its enclosing at-rules, selector specificity, source order, and runtime state are equivalent.
- Keep keyframes, responsive overrides, accessibility/reduced-motion rules, and state selectors intact.
- Next review should inspect each candidate's complete surrounding rule and compare computed styles at representative desktop/mobile states before changing any declaration.
- No CSS or JavaScript runtime files were modified by this report; no production deployment was triggered.

## Proven duplicate removal: floating message-menu stacking

A follow-up exact-rule scan found the same two top-level declarations repeated
twice consecutively in `public/mc-outline-corrections.css`:

```css
.message-actions-menu.is-floating:not(.hidden){z-index:2147483000!important;}
.message-more-submenu.is-floating:not(.hidden){z-index:2147483001!important;}
```

The adjacent second pair had identical selectors, declarations, importance,
and scope, with no intervening rule or conditional context. The second pair
was removed. The first pair remains active with exactly the same stacking
values.

This removes dead duplicate source text only; it does not alter the effective
cascade or menu stacking behavior.

## Proven duplicate removal: hidden message action menu

In `public/style.css`, the exact top-level rule
`.message-actions-menu.hidden{display:none!important} ` appeared twice
(outside conditional contexts). The later copy repeated the same selector,
property, value and importance without adding any other declarations. The
later copy was removed; the earlier rule remains and still hides the menu.


## Follow-up exact duplicate declarations (2026-12-06)

A declaration-level scan of the four largest stylesheets found two additional provably redundant copies inside individual rule blocks:

- `public/style.css`, mobile `#viewRooms.chatting .chat-tools-drawer` rule near line 9189: the same `display:none` declaration appeared twice in one rule, with only other declarations between them. The later duplicate was removed. The rule still defaults to hidden; its separate `.open` state rule still sets `display:grid!important`.
- `public/mc-outline-corrections.css`, final People-panel badge-size rule near line 1007: `top:50%!important` and `bottom:auto!important` appeared twice consecutively in the same declaration block. The second pair was removed.

These are declaration-level duplicates in the exact same selector and conditional context, not cross-file cascade guesses. No effective value changes. The scan's other repeated values occur across different rules or contexts and were retained for further review.
