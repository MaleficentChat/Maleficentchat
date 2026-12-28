const fs = require('node:fs');
const assert = require('node:assert/strict');
const staff = fs.readFileSync('public/staff-space.js', 'utf8');
const server = fs.readFileSync('server.js', 'utf8');
assert.match(staff, /auditVisibleCount=30/);
assert.match(staff, /Load 30 more/);
assert.match(staff, /const loadMcUsers=async\(reset=false\)=>/);
assert.match(staff, /\/api\/owner\/users\?limit=30/);
assert.match(server, /app\.get\("\/api\/owner\/users",auth,featureAllowed\("manage_owner_space"\)/);
assert.match(server, /hasMore:offset\+users\.length<total/);
assert.match(server, /Keep the legacy in-memory user index aligned with the PostgreSQL-backed/);
assert.match(server, /for\(const user of users\)[\s\S]*?db\.users\.find\(cached=>String\(cached\.id\)===String\(user\.id\)\)/);
assert.match(server, /if\(existing\)Object\.assign\(existing,user\);\s*else db\.users\.push\(user\)/);
assert.match(server, /res\.json\(\{users:users\.map\(user=>\(\{\.\.\.safeUser\(user\),email:user\.email\|\|\"\"\}\)\)/);

assert.match(server, /PostgreSQL is the source of truth for accounts/);
assert.match(server, /SELECT COUNT\(\*\)::int AS total FROM users u WHERE /);
assert.doesNotMatch(server, /if\(total===0&&Array\.isArray\(db\.users\)&&db\.users\.length\)/, "owner account pagination must not fall back to a stale in-memory user cache");
const overviewStart = server.indexOf('"/api/owner/overview"');
const overviewEnd = server.indexOf('app.patch("/api/owner/settings"', overviewStart);
assert.ok(overviewStart >= 0 && overviewEnd > overviewStart);
assert.doesNotMatch(server.slice(overviewStart, overviewEnd), /db\.users\.map\(u=>\(\{\.\.\.safeUser/);
console.log('Owner account and Admin Logs batching checks passed.');

const app = fs.readFileSync('public/app.js', 'utf8');
assert.ok(app.includes('if (!user && selectedAccount &&'));
assert.ok(app.includes('String(selectedAccount.id) === String(id)'));
assert.ok(app.includes('String(selectedAccount.username||"").toLowerCase() === exactName.toLowerCase()'));
console.log('Owner Manage dialog selected-row fallback checks passed.');
