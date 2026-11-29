# Maleficent Chat Rank-System Rebuild

Working branch: `rank-system-rebuild-2026`

## Target rank labels

Regular user ranks: User (Member), VIP, Verified, Premium, Emerald.
Staff roles: Mod, Admin, Super Admin, Elite, Guardian.
Leadership: CoOwner, Owner.
System authority: Developer.

## Legacy-name mapping (migration compatibility only)

- MEMBER -> User
- VIP -> VIP
- SVIP / SUPER_VIP -> VIP (temporary aliases only; validate subscription fields before migration)
- VERIFIED -> Verified
- PREMIUM -> Premium
- ROYAL -> Emerald
- MODERATOR / MOD -> Mod
- ADMIN -> Admin
- SUPERADMIN / SUPER_ADMIN -> Super Admin
- COMMISSOR / CHIEF_COMMISSOR -> Elite
- INSTRUCTOR -> Guardian
- COOWNER -> CoOwner
- OWNER -> Owner
- DEVELOPER -> Developer

Compatibility aliases must not remain in visible UI. Data migration must preserve users and must not automatically downgrade active VIP/premium entitlements without checking their entitlement columns and expiration.

## Audit snapshot (2026-11-29)

Files inspected: `server.js`, `public/app.js`, `db.js`, `public/index.html`.

### Server-side findings
- `server.js` contains a rank array/order, rank icon mapping, rank comparison helpers, grantable rank array, a very large feature-grant map, rank tiers, command permissions, and mode permissions.
- Legacy labels currently include VIP, PREMIUM, ROYAL, MOD, ADMIN, SUPER_ADMIN, COMMISSOR, INSTRUCTOR, COOWNER, OWNER, DEVELOPER.
- Server feature grants and rank-tier defaults are split across multiple structures. A single canonical config is needed, while current runtime checks need careful migration.
- Hard-coded Developer protection and Developer-only suggestions/system controls are present.

### Client-side findings
- `public/app.js` duplicates rank icons, hierarchy/order, feature checks, staff-space labels, AI companion allowlists, room-creation eligibility, room pin/delete checks, announcement thresholds, shop purchase exclusions, online-list sorting, rank promotion UI, and staff visibility checks.
- Multiple direct string comparisons bypass central rank checks.
- Developer Space is bespoke and contains management panels. Existing rank names are embedded in UI copy and selectors.
- VIP/Premium shop logic is distinct from rank labels and must be preserved/validated.

### Database findings
- `db.js` stores rank as text and has migration/normalization logic.
- A permanent Developer account is seeded and protected; preserve the account and credentials.
- Rank-related settings and filter affected-rank defaults contain legacy names.
- Existing premium/VIP expiry and boolean columns must remain intact.

### HTML findings
- Visible shop title uses legacy “Premium / SVIP” text.
- Rank-related feature grant checkbox styling and UI markup exist.
- The site includes suggestions wording that names Developer.

## Implementation requirements

1. Separate **user tier** from **staff/authority role**. Emerald must not outrank staff authority merely because it is the final exclusive user tier.
2. Preserve accounts, credentials, messages, media, wallets, XP, VIP expiry, premium state, and unrelated profile data.
3. Normalize aliases safely, with database backup and reversible migration.
4. Replace rank UI labels and selectors; ensure hidden legacy aliases are not shown.
5. Rework grants and permission checks using explicit role/feature permissions, not a single mixed numeric hierarchy.
6. Audit staff spaces, profiles, chat, rooms, reports, moderation, suggestions, economy/shop, rank grants, feature-grant panels, filters, online sorting, and special modes.
7. Add 13 distinct transparent badge assets, with subtle animation where supported. Do not fake animation by changing file extensions.
8. Validate authorization server-side; client UI hiding is not security.
9. Test rank matrix and legacy account migration before deployment.
10. Deploy only after tests and data-preservation review; verify the live MC site.

## Initial high-risk hotspots

- `server.js`: rank order/comparison and feature grant arrays (roughly lines 244-460), middleware protection, user serialization, and endpoints.
- `public/app.js`: rank constants (roughly lines 148-184), `can()` helpers, staff panel labels (roughly 1650+), rank/shop UI, and direct checks throughout.
- `db.js`: Developer seed and user normalization (roughly lines 352-443), filter defaults and persistence.
- `public/index.html`: shop/rank guide labels and feature grant UI.

This document records the audit starting point; it does not claim the rebuild or deployment is complete.


## Implementation progress (2026-11-29)

- Updated `public/rank-system.js` to the 13-rank canonical catalog with display labels, icons, user-tier metadata, staff-authority metadata, and legacy normalization aliases.
- Kept Emerald (user tier 4) below Mod (staff order 5); the catalog does not treat Emerald as staff authority.
- Updated `public/app.js` rank badge rendering to display canonical labels and resolve icons/order through the catalog.
- Updated `server.js` grantable feature-rank list to include Verified, Emerald, Elite, and Guardian canonical IDs.
- Removed a duplicate catalog file; `public/rank-system.js` is the single client/server catalog source.
- Local Node syntax and alias checks passed for the catalog: 13 definitions and tested aliases (Royal, Commissor, Chief Commissor, Instructor, SVIP, Moderator, User).

**Not complete:** the backend feature grant maps, rank assignment ceilings, server-side authorization edge cases, database migration, rank dropdown text, shop/subscription entitlement preservation, badge image assets, Android client, comprehensive permission matrix, end-to-end tests, and deployment remain to be audited and implemented. No live deployment has been made.


## Permission/grant implementation progress (continued)

- Updated staff rank assignment UI/server ceilings: Staff up to Mod; CoOwner up to Elite; Elite up to CoOwner; Owner up to Owner. Developer is excluded from the Owner selector and protected by the owner endpoint.
- Updated staff application review/grant roles and rank choices to canonical staff labels. Grant checks normalize legacy rank aliases before comparison.
- Updated feature-permission threshold migration so stored legacy rank thresholds normalize rather than resetting to defaults. Feature grant rank arrays now compare normalized aliases.
- Expanded staff rank assignment feature-grant defaults to include Elite and Guardian.
- These are focused source changes only; no complete permission matrix or end-to-end test run has been performed. The app has not been deployed.


## Verified rank purchase update (2026-11-29)

- Replaced the gold-funded temporary VIP purchase cards in the client shop with Verified rank purchase cards, retaining the same duration/Gold price plans.
- New purchase API: `POST /api/shop/verified`; legacy `POST /api/shop/vip` is kept as a compatibility alias, but it now grants Verified.
- Purchase is restricted to canonical User rank, subtracts Gold, sets `rank='verified'`, and stores expiry in the existing `vip_expires_at` column (legacy column name retained to avoid a risky data migration).
- Authenticated requests now expire timed VIP/Verified purchases when `vip_expires_at` passes, resetting only those timed user-tier ranks to User. VIP without an expiry and Premium/staff ranks are not downgraded. The legacy expiry column remains unchanged.
- Rank shop labels changed from Premium/SVIP to Rank Shop; explanatory text now mentions Verified.
- Existing plan prices/durations unchanged: 200 Gold/7 days, 2,000/30 days, 5,000/90 days, 10,000/365 days.
- No deployment performed. Source changes committed on the rebuild branch only; runtime/database validation remains outstanding.

- Follow-up fix: rank shop eligibility now uses canonical normalization (legacy `USER` and `MEMBER` aliases both qualify), and plan buttons use the API's numeric `days` field instead of parsing plan labels. On successful purchase, client state is updated to Verified and receives the expiry timestamp so it cannot keep displaying purchase cards as eligible.
- The Verified purchase API response now includes canonical `rank` and `verifiedExpiresAt` fields.

### Premium eligibility alignment

- Diamond purchase and Premium-request endpoints now normalize legacy rank aliases before applying the Premium+ restriction list. Canonical Elite and Guardian are blocked as staff, including legacy Commissor/Instructor aliases.
- Shop visibility uses the same canonical restriction list. This closes the mismatch where canonical Elite/Guardian accounts could see or request Premium because the UI/server still listed old rank names.


### Rank grant UI normalization

- Profile rank editor now normalizes the acting rank before Owner/Developer grant-ceiling checks, preventing legacy aliases from accidentally changing the visible grant options.
- Staff rank assignment backend already validates canonical rank, target hierarchy, protected Developer/Owner accounts and rank ceilings. No grant ceiling was raised by this change.

### Feature grant tier boundary correction

- The new 13-rank ladder adds Verified between VIP and Premium and Emerald between Premium and Mod. Default feature-grant tier boundaries are now explicitly aligned: Premium begins at Premium, Emerald at Emerald, Mod at Mod, Admin at Admin, Super Admin at Super Admin, Elite at Elite, Guardian at Guardian, CoOwner at CoOwner, and Owner at Owner.
- Former Royal/Commissor/Instructor tier references were mapped to Emerald/Elite/Guardian, respectively. This prevents array-slice offsets from accidentally granting Mod-level defaults to Emerald or shifting staff permission tiers down one rank.

- A non-destructive one-time catalog migration adds Verified to existing saved feature-grant lists that already include VIP. This preserves custom grants and avoids resetting Owner Space settings. The migration is tracked by a separate rank-catalog version marker.

### Broader rank-check audit follow-up

- Updated staff-space labels and application grant dropdowns to Elite / Guardian / CoOwner; removed old Commissor/Instructor rank labels from the browser UI.
- Canonicalized rank checks across room rank requirements, room create/edit rank selection, staff hierarchy, wallet rewards, filtered-word moderation, upload protections, maintenance bypass, account deletion/modification, command rank access, private-room code visibility, room pins, staff application protection, message-inspection hierarchy, and Developer-only tools.
- Feature grant tier definitions and all references now use Emerald / Elite / Guardian names; no obsolete tier property references remain.
- Added a regression test for the 13-rank order, alias normalization, user-vs-staff rank distinction, feature-grant tier boundaries, and the non-destructive Verified grant migration.
- Added a GitHub Actions workflow to run `npm run check` on branch pushes and PRs into `main`. Its result has not yet been confirmed in the Actions UI.
- The branch still has not been deployed. This is a code audit pass, not an end-to-end test of every rank-gated feature.
