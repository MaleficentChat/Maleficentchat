"use strict";
const assert=require("node:assert/strict");
const ranks=require("../public/rank-system.js");
const policy=require("../message-effects-policy.js");

const expected=["golden-shine","emerald-aura","frost","royal-shine"];
assert.deepEqual(Object.keys(policy.MESSAGE_EFFECTS),expected);

for(const rank of ranks.definitions.map(item=>item.key)){
  for(const id of ["golden-shine","emerald-aura","frost"]){
    assert.equal(policy.canUseMessageEffect(id,rank,ranks),true,rank+" should have "+id);
  }
}
assert.equal(policy.canUseMessageEffect("royal-shine","VIP",ranks),false);
assert.equal(policy.canUseMessageEffect("royal-shine","PREMIUM",ranks),true);
for(const removedId of ["stardust","butterfly-trail","fireflies","shooting-stars"]){
  assert.equal(policy.canUseMessageEffect(removedId,"DEVELOPER",ranks),false);
}
assert.equal(policy.canUseMessageEffect("invalid","DEVELOPER",ranks),false);
console.log("Message effect allowlist and rank policy tests passed.");
