const assert = require("node:assert/strict");
const fs = require("node:fs");
const server = fs.readFileSync("server.js", "utf8");
const client = fs.readFileSync("public/app.js", "utf8");
const html = fs.readFileSync("public/index.html", "utf8");
const themeCss = fs.readFileSync("public/mc-theme.css", "utf8");

const corsStart = server.indexOf("const DEFAULT_ALLOWED_ORIGINS");
const corsEnd = server.indexOf("app.use((req,res,next)=>", corsStart);
assert.ok(corsStart >= 0 && corsEnd > corsStart, "production CORS allowlist must be present");
const corsConfig = server.slice(corsStart, corsEnd);
for (const origin of [
  "https://malchat.dpdns.org",
  "https://www.malchat.dpdns.org",
]) {
  assert.ok(corsConfig.includes(JSON.stringify(origin)), "production CORS allowlist must include " + origin);
}
assert.ok(!corsConfig.includes("https://maleficentchat.up.railway.app") && !corsConfig.includes("https://maleficentchat-74cd.onrender.com") && corsConfig.includes("\".onrender.com\"") && corsConfig.includes("\".up.railway.app\""), "obsolete hosting origins must not be trusted by the production CORS allowlist");
assert.ok(server.includes("const ALLOWED_ORIGINS = new Set"), "CORS must use an explicit allowlist");
assert.ok(server.includes("!ALLOWED_ORIGINS.has(origin)") && server.includes("!safeMethods.includes(req.method)"), "untrusted origins must be blocked for state-changing requests");

assert.ok(server.includes("function featureGrantAllowed(u,key)") && server.includes("db.settings?.feature_grants?.[grantKey]"), "server authorization must read the central rank-to-feature map");
assert.ok(client.includes('const canManageFeatureGrants = canFeature("manage_feature_granting")'), "Feature Granting navigation must use the central grant");
assert.ok(!client.includes("accountRanksAreDeveloper") && !client.includes("isFeatureGrantManager"), "no special account/rank bypass may remain for Feature Granting");
assert.ok(client.includes('if (!canFeature("manage_feature_granting"))'), "Feature Granting click must use the same central grant");

assert.ok(!html.includes("/profile-avatar-effects.css") && !html.includes("profile-effects-containment.css") && !html.includes("profile-frame-accent-final.css"), "removed avatar-effect stylesheets must not load");
assert.ok(!client.includes("mc-avatar-decoration") && !client.includes("avatarDecoration"), "avatar decoration feature must be removed from the client");
assert.ok(!server.includes("avatarDecoration:"), "avatar decoration must not be included in server payloads");
assert.ok(client.includes("mc-profile-border-"), "separate profile-border functionality must remain available");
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
console.log("Production CORS, central Feature Granting, profile-border, and avatar-decoration removal checks passed.");
