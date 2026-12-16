const assert=require("node:assert/strict");
const fs=require("node:fs");

const app=fs.readFileSync("public/app.js","utf8");
const server=fs.readFileSync("server.js","utf8");
const html=fs.readFileSync("public/index.html","utf8");
const worker=fs.readFileSync("public/service-worker.js","utf8");
const theme=fs.readFileSync("public/mc-theme.css","utf8");

assert.ok(!/avatarDecoration|mc-avatar-decoration|mc-avatar-profile-effect/.test(app),"avatar decoration rendering, controls and message metadata must be absent");
assert.ok(!/avatarDecoration:/.test(server),"server payloads must not expose avatar decoration");
assert.ok(server.includes("delete settings.avatarDecoration"),"legacy stored decoration values must be hidden from settings responses");
assert.ok(!/profile-avatar-effects\.css|profile-effects-containment\.css|profile-frame-accent-final\.css/.test(html),"removed avatar-effect stylesheets must not load");
for(const path of ["public/profile-avatar-effects.css","public/profile-effects-containment.css","public/profile-frame-accent-final.css","public/style.css"]) {
  assert.ok(!fs.existsSync(path),path+" must be removed");
}
assert.ok(!worker.includes("/style.css"),"obsolete stylesheet must not be precached");
assert.ok(app.includes("mc-profile-border-"),"independent profile-border styling must remain available");
assert.equal((app.match(/async function openStaffNameStickerManager\s*\(/g)||[]).length,1,"staff sticker manager must have one implementation");

console.log("Avatar decoration removal and profile-border preservation checks passed.");
