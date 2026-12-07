const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("public/index.html","utf8");
const css=fs.readFileSync("public/profile-frame-accent-final.css","utf8");
const app=fs.readFileSync("public/profile-view.js","utf8");
const link='<link rel="stylesheet" href="/profile-frame-accent-final.css?v=20261201-1">';
assert.ok(html.includes(link),"equipped-frame accent stylesheet must be loaded");
assert.ok(html.indexOf(link)>html.indexOf("rooms-join-panel.css"),"equipped-frame accent stylesheet must load after all legacy style layers");
assert.ok(css.includes('[data-profile-frame^="frame-"]'),"accent rules must only apply to equipped non-default frames");
assert.ok(css.includes("var(--mc-profile-frame-color)"),"accent must use the renderer's selected frame colour");
assert.ok(css.includes("border-color:var(--mc-profile-frame-color)!important"),"outer border must be replaced by the selected frame colour");
assert.ok(css.includes("text-shadow:0 0 6px color-mix(in srgb,var(--mc-profile-frame-color)"),"tab text glow must follow the equipped frame");
assert.ok(!css.includes("#ff9d4d"),"accent must not be hardcoded to orange");
const frameColors={"frame-azure":"#61dcff","frame-violet":"#df8cff","frame-emerald":"#61ffb1","frame-gold":"#ffbf57","frame-orange":"#ff9d4d","frame-crimson":"#ff718e","frame-silver":"#f2f5ff"};
for(const [frame,color] of Object.entries(frameColors))assert.ok(app.includes("'"+frame+"':'"+color+"'"),"renderer must map "+frame+" to its own accent");
assert.ok(app.includes('data-profile-frame="${esc(profileFrameId)}"'),"renderer must expose the equipped frame ID for CSS");

console.log("Equipped profile-frame accent regression checks passed.");
