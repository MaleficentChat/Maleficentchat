"use strict";
const assert=require("node:assert/strict");
const policy=require("../message-effects-policy.js");

const expected=["golden-shine","emerald-aura","frost","royal-shine"];
assert.deepEqual(Object.keys(policy.MESSAGE_EFFECTS),expected);
for(const id of expected){
  assert.equal(typeof policy.MESSAGE_EFFECTS[id].label,"string",id+" must have a display label");
  assert.equal(Object.hasOwn(policy.MESSAGE_EFFECTS[id],"minRank"),false,id+" must not carry a legacy rank restriction");
}
for(const removedId of ["stardust","butterfly-trail","fireflies","shooting-stars","invalid"]){
  assert.equal(Object.hasOwn(policy.MESSAGE_EFFECTS,removedId),false,removedId+" must not be in the active effect catalog");
}
console.log("Message effect catalog tests passed; access is controlled by feature grants.");
