const assert=require("node:assert/strict");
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
assert.equal(ranks.labels.EMERALD,"Emerald");
assert.equal(ranks.icons.GUARDIAN,"🪽");
console.log("Rank-system tests passed.");
