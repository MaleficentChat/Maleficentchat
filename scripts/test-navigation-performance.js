const assert=require("node:assert/strict");
const fs=require("node:fs");

const navigation=fs.readFileSync("public/navigation-panels.js","utf8");
const html=fs.readFileSync("public/index.html","utf8");

// Chat messages and other page mutations must never trigger staff dashboard scans.
assert.match(navigation,/observer\.observe\(staffRoot,\{childList:true\}\)/);
assert.match(navigation,/observer\.observe\(ownerRoot,\{childList:true\}\)/);
assert.doesNotMatch(navigation,/observer\.observe\(document\.body,\{childList:true,subtree:true\}\)/);

// Full-screen blur and oversized shadows are costly to composite on mobile GPUs.
assert.doesNotMatch(navigation,/mc-nav-panel-overlay\{[^}]*backdrop-filter/);
assert.doesNotMatch(navigation,/mc-staff-nav-overlay\{[^}]*backdrop-filter/);
assert.match(navigation,/box-shadow:-8px 0 24px/);

// Closing a panel must release its document-level Escape listener.
assert.match(navigation,/if\(old\.keyHandler\)document\.removeEventListener\("keydown",old\.keyHandler\)/);
assert.match(navigation,/panelState\.keyHandler=function onKey/);
assert.match(html,/navigation-panels\.js\?v=mobile-panels-20261221-1/);

console.log("Mobile panel responsiveness regression checks passed.");
