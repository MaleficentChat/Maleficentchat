const assert = require("node:assert/strict");
const fs = require("node:fs");
const server = fs.readFileSync("server.js", "utf8");
const client = fs.readFileSync("public/app.js", "utf8");
const shadowCss = fs.readFileSync("public/shadow-monarch-avatar.css", "utf8");
const themeCss = fs.readFileSync("public/mc-theme.css", "utf8");

for (const origin of ["https://maleficentchat-74cd.onrender.com","https://malchat.dpdns.org","https://www.malchat.dpdns.org"]) {
  assert.ok(server.includes(JSON.stringify(origin)), "production CORS allowlist must include " + origin);
}
assert.ok(server.includes("const ALLOWED_ORIGINS = new Set"), "CORS must use an explicit allowlist");
assert.ok(server.includes("!ALLOWED_ORIGINS.has(origin)") && server.includes("!safeMethods.includes(req.method)"), "untrusted origins must be blocked for state-changing requests");
assert.ok(server.includes("function featureGrantAllowed(u,key)") && server.includes("db.settings?.feature_grants?.[grantKey]"), "server authorization must read the central rank-to-feature map");
assert.ok(client.includes('const canManageFeatureGrants = canFeature("manage_feature_granting")'), "Feature Granting navigation must use the central grant");
assert.ok(!client.includes("accountRanksAreDeveloper") && !client.includes("isFeatureGrantManager"), "no special account/rank bypass may remain for Feature Granting");
assert.ok(client.includes('if (!canFeature("manage_feature_granting"))'), "Feature Granting click must use the same central grant");
assert.ok(shadowCss.includes("border-radius:50%!important") && shadowCss.includes("overflow:visible!important"), "decorated avatar must remain round and allow its outer frame");
assert.ok(!shadowCss.includes("Keep the avatar itself circular while allowing its larger square frame"), "duplicate broad Shadow Monarch override block must be removed");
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
console.log("Production CORS, central Feature Granting, and avatar override checks passed.");
