"use strict";
const assert=require("node:assert/strict");
const ranks=require("../public/rank-system.js");
const policy=require("../message-effects-policy.js");
assert.deepEqual(Object.keys(policy.MESSAGE_EFFECTS),["golden-shine","emerald-aura","stardust","frost","royal-shine","butterfly-trail","fireflies","shooting-stars"]);
for(const rank of ranks.definitions.map(item=>item.key)){
 for(const id of ["golden-shine","emerald-aura","stardust","frost"])assert.equal(policy.canUseMessageEffect(id,rank,ranks),true,rank+" should have "+id);
}
assert.equal(policy.canUseMessageEffect("royal-shine","VIP",ranks),false);
assert.equal(policy.canUseMessageEffect("royal-shine","PREMIUM",ranks),true);
assert.equal(policy.canUseMessageEffect("butterfly-trail","PREMIUM",ranks),false);
assert.equal(policy.canUseMessageEffect("butterfly-trail","EMERALD",ranks),true);
assert.equal(policy.canUseMessageEffect("fireflies","ADMIN",ranks),false);
assert.equal(policy.canUseMessageEffect("fireflies","MOD",ranks),true);
assert.equal(policy.canUseMessageEffect("shooting-stars","GUARDIAN",ranks),true);
assert.equal(policy.canUseMessageEffect("shooting-stars","PREMIUM",ranks),false);
assert.equal(policy.canUseMessageEffect("invalid","DEVELOPER",ranks),false);
console.log("Animated message effect rank policy tests passed.");
