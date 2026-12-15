const assert = require("node:assert/strict");
const fs = require("node:fs");
const server = fs.readFileSync("server.js", "utf8");
const client = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const avatarCss = fs.readFileSync("public/profile-avatar-effects.css", "utf8");
const themeCss = fs.readFileSync("public/mc-theme.css", "utf8");

const corsStart = server.indexOf("const DEFAULT_ALLOWED_ORIGINS");
const corsEnd = server.indexOf("app.use((req,res,next)=>", corsStart);
assert.ok(corsStart >= 0 && corsEnd > corsStart, "production CORS allowlist must be present");
const corsConfig = server.slice(corsStart, corsEnd);
for (const origin of [
  "https://malchat.dpdns.org",
  "https://www.malchat.dpdns.org",
  "https://maleficentchat.up.railway.app"
]) {
  assert.ok(corsConfig.includes(JSON.stringify(origin)), "production CORS allowlist must include " + origin);
}
assert.ok(!corsConfig.includes("https://maleficentchat-74cd.onrender.com") && corsConfig.includes("endsWith(\".onrender.com\")"), "deprecated Render origins must be filtered from the production CORS allowlist");
assert.ok(server.includes("const ALLOWED_ORIGINS = new Set"), "CORS must use an explicit allowlist");
assert.ok(server.includes("!ALLOWED_ORIGINS.has(origin)") && server.includes("!safeMethods.includes(req.method)"), "untrusted origins must be blocked for state-changing requests");

assert.ok(server.includes("function featureGrantAllowed(u,key)") && server.includes("db.settings?.feature_grants?.[grantKey]"), "server authorization must read the central rank-to-feature map");
assert.ok(client.includes('const canManageFeatureGrants = canFeature("manage_feature_granting")'), "Feature Granting navigation must use the central grant");
assert.ok(!client.includes("accountRanksAreDeveloper") && !client.includes("isFeatureGrantManager"), "no special account/rank bypass may remain for Feature Granting");
assert.ok(client.includes('if (!canFeature("manage_feature_granting"))'), "Feature Granting click must use the same central grant");

assert.ok(html.includes("/profile-avatar-effects.css?v=avatar-layer-stack-20261215-1"), "the canonical avatar decoration stylesheet must load");
assert.ok(!html.includes("shadow-monarch-avatar.css"), "the obsolete Shadow Monarch stylesheet must not load");
assert.ok(avatarCss.includes(".mc-avatar-placeholder") && avatarCss.includes("z-index:2") && avatarCss.includes("z-index:3"), "avatar order must be placeholder, circular photo, then outer animated frame");
assert.ok(avatarCss.includes("inset:-8px") && avatarCss.includes("pointer-events:none!important"), "animated square must sit outside the photo without intercepting clicks");
assert.ok(avatarCss.includes("grid-template-columns:minmax(0,1fr)!important"), "effect list must be one card per row");
assert.ok(avatarCss.includes("@keyframes mcAvatarSquareEnergy") && avatarCss.includes("@keyframes mcAvatarSquareParticles"), "energy animation and particles must exist");
assert.ok(avatarCss.includes("prefers-reduced-motion:reduce"), "reduced-motion preferences must be respected");
assert.ok(!themeCss.includes("Shadow Monarch avatar decoration: square-only animated energy") && !themeCss.includes(".avatar.mc-avatar-decoration-shadow-monarch::before"), "legacy Shadow Monarch pseudo-element overrides must be removed");

const profileAvatarRules = themeCss.match(/[^{}]+\{[^{}]*\}/g) || [];
for (const rule of profileAvatarRules) {
  const brace = rule.indexOf("{");
  const selector = rule.slice(0, brace).trim();
  const declarations = rule.slice(brace + 1, -1);
  if ((selector.includes(".profile-banner") || selector.includes(".profile-settings-head")) && selector.includes(".big-avatar") && !/\bimg\b/i.test(selector)) {
    assert.ok(!/(?:^|;)\s*(?:width|height|min-width|min-height|max-width|max-height|overflow|position|inset|float|flex-basis)\s*:/i.test(declarations), "profile avatar root must not have clipping or forced-size overrides");
  }
}
assert.ok(!/#modal[^}]*\.profile-banner \.big-avatar[^}]*\b(width|height|min-width|min-height)\s*:/i.test(themeCss), "public profile modal must not force conflicting avatar dimensions");
console.log("Production CORS, central Feature Granting, and canonical avatar-layer checks passed.");
