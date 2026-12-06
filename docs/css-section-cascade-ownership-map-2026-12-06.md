# CSS section and cascade ownership map (2026-12-06)

Branch: `maintainability-audit-2026-12-06`

This map is a navigation aid for reviewing existing CSS. It does not claim that every declaration has a single owner: the browser cascade can make a later file or later block the effective owner of a property. The map records the current source layout and known responsibilities so reviews can target the right area.

## Cross-file stylesheet order

The 20 stylesheet links and their exact order are recorded in `css-architecture-inventory-2026-12-06.md`. Preserve that order during cleanup. The four largest layers have these roles:

| File | Approx. lines | Responsibility | Review classification |
|---|---:|---|---|
| `style.css` | 14,258 | Foundational app shell plus years of feature additions and corrective blocks | Mixed base, feature, responsive, state and historical overrides |
| `mc-experience.css` | 1,848 | Earlier experience/theme pass and MC view styling | Theme/base layer with feature-scoped corrections |
| `mc-kp-experience.css` | 1,518 | Later blue/gold KnightPulse-derived visual layer | Active theme override layer |
| `mc-outline-corrections.css` | 2,453 | Late outlines, controls, message layout, rank halos and profile actions | Final correction layer; many rules intentionally override earlier files |

## 1. `public/style.css` — major existing landmarks

The file is not a clean base-only stylesheet. It starts with foundational structure and then accumulates feature and corrective sections. Use the existing comments as navigation; do not move blocks merely to make the file look more orderly.

| Approx. lines | Existing section / responsibility |
|---:|---|
| 1–327 | Root tokens, reset, auth, app shell, navigation, main view, room/chat, avatars, people/cards, modals, responsive base |
| 328–497 | Functional profile/owner controls, profile settings, room-list redesign, owner settings |
| 498–910 | Scroll/profile-media fixes, media/report polish, feature packs, mobile chat tools, notifications, games and interaction fixes |
| 910–1,704 | Room-list/mobile layout repairs, private chat/inbox, member directory, profile modal, Friends Wall and News |
| 1,704–2,198 | Login/mobile visibility safeguards, floating shortcuts, message menus, quick profile, account settings, staff/owner controls, room visibility and scroll repairs |
| 2,199–2,810 | Midnight Cyber theme and feature blocks: games, profile actions, staff panels, audit logs, boutique, SEO landing copy, Doodle Studio |
| 2,811–4,038 | Social/feed layout, mobile corrections, People drawer, staff tools, room themes, Party Mode, moderation and arcade |
| 4,039–5,345 | Midnight Eclipse visual pass, profile/editor/mobile containment, public profile, profile stats and scrolling |
| 5,346–6,122 | Shadow Feed, stories, Reels, translations, room options, wallet, DM controls and menus |
| 6,123–6,760 | Secret room code, Friends grid, chat geometry, profile stack, message headers, personal theme and site-wide theme propagation |
| 6,761 onward | Continued feature-specific styling and later corrections; inspect local comments before classifying |

## 2. `public/mc-experience.css` — major landmarks

| Approx. lines | Existing section / responsibility |
|---:|---|
| 1–135 | Experience variables and broad shell/theme foundation |
| 136–250 | Room discovery and active people panel |
| 251–451 | Profile refinement, fixed theme, chat tools and composer alignment |
| 452–555 | Rank-specific staff spaces |
| 556–813 | Staff command center and profile layout |
| 814–966 | Room browser, leaderboard, invite and responsive refinements |
| 967–1,158 | MC-specific color guard and scroll/profile corrections |
| 1,159–1,483 | Navigation, People rows, profile/PM styling and monochrome-era refinements |
| 1,484–1,847 | Later blue/gold theme and subsequent People/Developer Space refinements |

## 3. `public/mc-kp-experience.css` — major landmarks

| Approx. lines | Existing section / responsibility |
|---:|---|
| 1–451 | Same broad component/feature structure as the earlier experience pass, but with blue/gold palette values |
| 452–966 | Staff spaces, profile, room browser and leaderboard styling |
| 967–1,158 | Identity lock, scroll/profile corrections and shared view visibility |
| 1,159–1,402 | KnightPulse-derived navy/blue/gold identity overrides; intentionally later in cascade |
| 1,403–1,517 | People drawer and quick-action refinements |

### Confirmed overlap requiring care

The two experience files share a very similar selector and component structure, but their design tokens and color values differ. The first body-level divergence is in the theme variables near the start of the files; background, scrollbar and shared shell colors also differ. This is evidence of parallel theme implementations, not proof that either stylesheet is dead.

**Decision:** keep both files and their order. A future refactor could extract genuinely shared structure into a neutral layer only after rendered MC screens are compared. Keep the current navy/blue/gold values in the active MC layer.

## 4. `public/mc-outline-corrections.css` — major landmarks

| Approx. lines | Existing section / responsibility |
|---:|---|
| 1–125 | Thin outlines, common controls and navigation |
| 126–356 | Composer bottom gap, message controls, mobile/sidebar and outline corrections |
| 357–660 | Room navigation, chat flow, bubble-free usernames and message row layout |
| 661–836 | Message action menus and announcement/name styling |
| 837–1,118 | Message spacing, People cards, rank glyph sizing and badge animation attempts |
| 1,119–1,598 | Rank halo/ring implementation and sequential positioning/animation hotfixes |
| 1,599–1,684 | Public profile palette and ring allow-list |
| 1,685–2,452 | Public profile surfaces, buttons, quick actions and later action-row corrections |

### Known high-risk override chain

The main-chat rank halo appears in a series of dated changes across roughly lines 935–1,598. It adjusts badge placement, size, rotation, ring geometry, animation and reduced-motion behavior. Do not collapse this into one rule until the final normal-motion and reduced-motion computed styles have been captured and compared.

## Classification vocabulary for future reviews

Use these labels when annotating a specific rule group:

- **BASE** — establishes the initial component/property value.
- **FEATURE** — styles a named feature or view.
- **THEME** — supplies palette, surface, typography or theme-specific treatment.
- **RESPONSIVE** — scoped to a viewport/media condition.
- **STATE** — applies to hover, focus, active, selected, hidden, disabled or other states.
- **OVERRIDE** — intentionally replaces an earlier declaration; may be the active winning rule.
- **FINAL-FIX** — later targeted correction that currently wins for a known bug.
- **DUPLICATE-CANDIDATE** — textually repeated rule requiring context/computed-style proof; never a deletion label by itself.
- **UNUSED-CANDIDATE** — selector not found in current markup/static references; still requires runtime/dynamic-markup proof before removal.

## Cleanup gate

Before deleting or consolidating a rule, record:
1. exact selector and declaration;
2. file and line range;
3. enclosing media/supports/container/layer context;
4. specificity and source order;
5. competing declarations across all loaded stylesheets;
6. actual matched elements and computed winning value;
7. desktop/mobile and relevant state screenshots;
8. reduced-motion/accessibility impact where applicable;
9. regression results for the affected feature.

No runtime CSS has been changed by this map. This commit only adds documentation; all selectors, declarations, media queries, keyframes, and stylesheet order remain unchanged.
