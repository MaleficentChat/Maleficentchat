const assert=require("node:assert/strict");
const fs=require("node:fs");
const ranks=require("../public/rank-system.js");
assert.equal(ranks.definitions.length,13);
assert.deepEqual(ranks.definitions.map(x=>x.key),[
  "MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"
]);
for(const [legacy,canonical] of Object.entries({
  USER:"MEMBER",SVIP:"VIP",SUPER_VIP:"VIP",CLASSIC:"MEMBER",ROYAL:"EMERALD",
  MODERATOR:"MOD",SUPERADMIN:"SUPER_ADMIN",COMMISSOR:"ELITE",CHIEF_COMMISSOR:"ELITE",INSTRUCTOR:"GUARDIAN"
}))assert.equal(ranks.normalize(legacy),canonical,legacy);
for(const def of ranks.definitions)assert.equal(ranks.normalize(def.key),def.key);
assert.equal(ranks.normalize("Super Admin"),"SUPER_ADMIN");
assert.equal(ranks.normalize("Chief Commissor"),"ELITE");
assert.equal(ranks.normalize("Co Owner"),"COOWNER");

assert.equal(ranks.labels.EMERALD,"Emerald");
assert.equal(ranks.icons.GUARDIAN,"🪽");
assert.deepEqual(["MEMBER","VIP","VERIFIED","EMERALD","PREMIUM","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].map(key=>ranks.icons[key]),["⚡","💎","✅","💚","⚜️","🛡️","🌟","⚔️","🔱","🪽","🤝","👑","🛠️"]);
assert.equal(ranks.get("EMERALD").type,"exclusive_user");
assert.equal(ranks.isStaff("ELITE"),true);
assert.equal(ranks.isStaff("VERIFIED"),false);
assert.ok(ranks.order.VERIFIED>ranks.order.VIP&&ranks.order.VERIFIED<ranks.order.PREMIUM);
assert.ok(ranks.order.EMERALD>ranks.order.PREMIUM&&ranks.order.EMERALD<ranks.order.MOD);
const server=fs.readFileSync("server.js","utf8");
assert.match(server,/const RANK_TIERS=\{all:\[\.\.\.GRANT_RANKS\],vip:GRANT_RANKS\.slice\(1\),premium:GRANT_RANKS\.slice\(3\),emerald:GRANT_RANKS\.slice\(4\),mod:GRANT_RANKS\.slice\(5\),admin:GRANT_RANKS\.slice\(6\),superAdmin:GRANT_RANKS\.slice\(7\),elite:GRANT_RANKS\.slice\(8\),guardian:GRANT_RANKS\.slice\(9\),coowner:GRANT_RANKS\.slice\(10\),owner:GRANT_RANKS\.slice\(11\)\}/);
assert.doesNotMatch(server,/rank_catalog_migration_version/);
assert.doesNotMatch(server,/canonical\.includes\("PREMIUM"\)&&!canonical\.includes\("EMERALD"\)/);
assert.match(server,/Only the permanent Developer account can grant Developer rank/);
assert.match(server,/coownerPower\?"GUARDIAN":"MOD"/);
assert.match(server,/Your permissions allow granting .*coownerPower\?'Guardian'/);
assert.match(fs.readFileSync("public/app.js","utf8"),/Co-owner control: you may assign Guardian or below/);
assert.match(fs.readFileSync("public/app.js","utf8"),/applicationGrantRanks=reviewerRank==="OWNER"\|\|reviewerRank==="ELITE"/);
assert.match(fs.readFileSync("public/app.js","utf8"),/function applyFeatureVisibility\(\)/);
assert.match(fs.readFileSync("public/app.js","utf8"),/if\(!canFeature\("private_messages"\)\)return/);
assert.match(fs.readFileSync("public/app.js","utf8"),/canFeature\("private_messages"\)\?'<button class="quick-user-row" id="drawerSendPM"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="topMessages" data-mc-feature="private_messages"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="attach" data-mc-feature="chat_file_upload"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="chatGifBtn" data-mc-feature="gif_sending"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="doodleBtn" data-mc-feature="doodle_studio"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="youtubeComposerBtn" data-mc-feature="use_youtube"/);
assert.match(fs.readFileSync("public/index.html","utf8"),/id="stickerPickerBtn" data-mc-feature="emojis_stickers"/);
assert.match(server,/viewerRank==="GUARDIAN"\?\["email","location"\]/);
assert.match(fs.readFileSync("public/app.js","utf8"),/actorRank==="OWNER" \|\| isDeveloperActor/);
assert.match(fs.readFileSync("public/app.js","utf8"),/isCoowner\?rankOrder\.GUARDIAN/);
assert.match(fs.readFileSync("public/app.js","utf8"),/ranks\.filter\(r=>rankOrder\[r\]<=ceiling\)/);
assert.match(fs.readFileSync("public/app.js","utf8"),/\['GUARDIAN','ELITE','COOWNER','OWNER','DEVELOPER'\]\.includes\(rankSystem\.normalize\(state\.user\?\.rank\)\)/);
assert.doesNotMatch(fs.readFileSync("public/app.js","utf8"),/requires Commissor or higher/);
assert.doesNotMatch(server,/viewerRank==="INSTRUCTOR"/);
assert.match(fs.readFileSync("public/app.js","utf8"),/isDeveloperActor \? ranks\.filter\(r=>rankOrder\[r\]<=rankOrder\.DEVELOPER\)/);
assert.doesNotMatch(server,/values\.includes\("VIP"\)&&!values\.includes\("VERIFIED"\)/);
assert.doesNotMatch(server,/RANK_TIERS\.(royal|commissor|instructor)\b/);
// Policy-version migration must preserve explicit Owner Space customizations.
const grantInitializer=server.slice(server.indexOf("function ensureFeatureGrants(){"),server.indexOf("\\nfunction ensureFeaturePermissions"));
assert.doesNotMatch(grantInitializer,/FEATURE_GRANT_DEFAULTS/,"missing grants must not be seeded from a default mapping");
assert.doesNotMatch(grantInitializer,/rank_catalog_migration_version/,"rank migrations must not silently add feature access");
const migration=server.slice(server.indexOf("if(Number(db.settings.feature_grant_policy_version"),server.indexOf("function ensureFeaturePermissions"));
assert.doesNotMatch(migration,/db\.settings\.feature_grants\[key\]=\[\.\.\.ranks\]/);
assert.match(migration,/if\(!db\.settings\.command_management\[key\]\)/);
assert.match(migration,/if\(!Array\.isArray\(db\.settings\.mode_management\[key\]\)\)/);
assert.match(migration,/feature_grant_policy_version=FEATURE_GRANT_POLICY_VERSION/);
console.log("Rank-system tests passed.");
