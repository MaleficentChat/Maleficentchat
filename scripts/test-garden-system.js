const assert=require("node:assert/strict");
const {growthFor,levelFor,ENV,SEEDS,DECOR,INSECTS}=require("../garden-system");
const mature=growthFor({plantedAt:new Date(Date.now()-48*3600000).toISOString(),growthHours:48,careCount:0});
assert.equal(mature.readyToHarvest,true);assert.equal(mature.stage,"Fully Bloomed");
const seedling={plantedAt:new Date(0).toISOString(),growthHours:48,careCount:0};assert.equal(growthFor(seedling,0).growth,0);assert.equal(growthFor({...seedling,careCount:1},0).growth,5);
assert.equal(levelFor(0),1);assert.equal(levelFor(2500),11);assert.equal(levelFor(999999999),500);
assert.equal(Object.keys(ENV).length,5);assert.equal(Object.keys(SEEDS).length,5);assert.ok(DECOR.bench.price>0);
console.log("Garden system tests passed.");
assert.equal(Object.keys(INSECTS).length,10);assert.equal(new Set(Object.values(INSECTS).map(x=>x.rarity)).size,5);assert.equal(Object.keys(DECOR).length>=10,true);assert.equal(levelFor(999999999),500);assert.ok(DECOR.flowerpot.category);assert.ok(INSECTS.fairy.rarity==="Legendary");

const {resolveGardenSeedInventory:resolveSeed}=require("../garden-system");
assert.deepEqual(resolveSeed("Daisy",{ "Daisy Seed":2 }),{seed:"daisy",inventorySeedKey:"Daisy Seed"});
assert.deepEqual(resolveSeed("stale-client-seed",{daisy:3}),{seed:"daisy",inventorySeedKey:"daisy"});
assert.equal(resolveSeed("daisy",{daisy:0}),null);
assert.equal(resolveSeed("",{}),null);
console.log("Garden seed alias and stale-client regression checks passed.");
