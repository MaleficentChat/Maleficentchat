const fs = require("node:fs");
const app = fs.readFileSync("public/app.js", "utf8");
const usernameObserver = app.match(/__mcUsernameEffectObserver\.observe\(document\.body/);
const featureObserver = app.match(/observer\.observe\(document\.body,\{childList:true,subtree:true\}\)/);
if (usernameObserver) throw new Error("Username decoration observer must not watch the whole document body.");
if (featureObserver) throw new Error("Feature visibility observer must not watch the whole document body.");
if (!app.includes('for(const root of [document.getElementById("app"),document.getElementById("modal")])')) {
  throw new Error("Both UI observers must be scoped to the app and modal roots.");
}
console.log("Scoped DOM observer checks passed.");
