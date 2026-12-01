const assert=require("node:assert/strict");
const fs=require("node:fs");
const app=fs.readFileSync("public/app.js","utf8");
assert.ok(app.includes('merged.set(key,serverMessage?{...liveMessage,...serverMessage}:liveMessage);'),"room history must override stale live cache for matching message IDs");
assert.ok(app.includes('?{...liveMessage,...serverMessage,read:!!(serverMessage.read||liveMessage.read),deleted:!!(serverMessage.deleted||liveMessage.deleted)}'),"DM history must override stale cache while preserving read/deleted flags");
console.log("Message reconciliation regression checks passed.");
