const fs=require('node:fs');
const assert=require('node:assert/strict');
const app=fs.readFileSync('public/app.js','utf8');
const server=fs.readFileSync('server.js','utf8');

// The Shadow Friends Wall client was intentionally removed. Keep regression
// coverage focused on the room directory batching that remains in this build.
assert.match(app,/let roomRenderLimit=30,roomRenderSignature=''/);
assert.match(app,/directory\.slice\(0,roomRenderLimit\)/);
assert.match(app,/Load 30 more rooms/);
assert.match(app,/roomRenderLimit\+=30;renderRooms\(\)/);
assert.match(app,/if\(signature!==roomRenderSignature\)\{roomRenderSignature=signature;roomRenderLimit=30;\}/);
assert.match(server,/app\.get\(['"]\/api\/rooms/);
assert.doesNotMatch(app,/shadow-feed\.js|loadWallImpl\(/,
  'removed Shadow Friends Wall code must not be loaded by the active client');
console.log('Room directory batching checks passed; removed Shadow Friends Wall is not required.');
