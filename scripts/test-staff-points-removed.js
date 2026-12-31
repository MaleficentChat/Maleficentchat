"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("public/app.js", "utf8");
const server = fs.readFileSync("server.js", "utf8");

assert.doesNotMatch(app, /staff.?points?|staffPoints/i, "Staff Points UI/client logic must be absent");
assert.doesNotMatch(server, /app\.(?:get|post|patch|put|delete)\(['"]\/api\/staff-points/i, "Staff Points API routes must be absent");
assert.doesNotMatch(server, /pointsByStatus|newPoints|awardedPoints|staffPoints\s*[:=]/i, "Suggestion review must not award or expose points");
assert.match(server, /profile_data=COALESCE\(profile_data,'\{\}'::jsonb\)-'staffPoints'/, "Legacy account balances must be removed from persisted profiles");

assert.doesNotMatch(server, /suggestions_(?:submit|review|set_status|notify_submitter)/i, "Suggestions grants must be absent");
assert.doesNotMatch(server, /\/api\/suggestions/i, "Suggestions API routes must be absent");
assert.doesNotMatch(app, /loadSuggestions|viewSuggestions|suggestionForm/i, "Suggestions client code must be absent");
console.log("Suggestions and Staff Points removal checks passed.");
