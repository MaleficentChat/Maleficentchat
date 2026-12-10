const assert=require("node:assert/strict");
const fs=require("node:fs");

const app=fs.readFileSync("public/app.js","utf8");
const server=fs.readFileSync("server.js","utf8");

assert.match(app,/const CHAT_HISTORY_PAGE_SIZE=50/,"chat history should load in bounded batches");
assert.match(app,/async function loadOlderRoomMessages\(/,"room history must load older pages");
assert.match(app,/async function loadOlderDMMessages\(/,"private-message history must load older pages");
assert.match(app,/list\.insertAdjacentHTML\("afterbegin",older\.map\(messageHTML\)/,"older room messages must be prepended without rebuilding the list");
assert.match(app,/box\.addEventListener\("scroll",\(\)=>\{if\(box\.scrollTop<80/,"private-message history should load when scrolling to the top");
assert.match(app,/mcGetById\("messages"\)\?\.addEventListener\("scroll"/,"room history should load when scrolling to the top");
const dmLoader=app.slice(app.indexOf("async function loadOlderDMMessages("),app.indexOf("function startActiveDMMessageBackgroundSync("));
assert.match(dmLoader,/\?limit="\+CHAT_HISTORY_PAGE_SIZE\+"&before="/,"private-message pagination must request the next older page");
assert.match(dmLoader,/cursor\.hasMore=!!data\.hasMore/,"private-message pagination must stop when no older page remains");
assert.match(app,/function isOnlinePanelActive\(/,"People panel visibility should be checked before loading its data");
assert.match(app,/function isRoomDirectoryActive\(/,"room directory visibility should be checked before refreshing its data");
assert.match(app,/The room directory is populated only when this panel is opened\.\s*renderRooms\(\)/,"All Rooms must render its cards when opened");
assert.ok((app.match(/if\(isOnlinePanelActive\(\)\)renderOnline/g)||[]).length>=2,"inactive mobile People panel should not refresh in the background");
assert.match(app,/async function loadRooms\(\{renderDirectory=true\}=\{\}\)/,"room directory rendering should be deferrable");
assert.match(app,/await loadRooms\(\{renderDirectory:false\}\)/,"startup should defer the inactive room directory");

const roomEndpoint=server.slice(server.indexOf('app.get("/api/rooms/:id/messages"'),server.indexOf("function malReply"));
assert.match(roomEndpoint,/req\.query\.limit/,"room history endpoint must accept a page size");
assert.match(roomEndpoint,/req\.query\.before/,"room history endpoint must accept a cursor");
assert.match(roomEndpoint,/nextCursor/,"room history endpoint must return a stable cursor");

const dmStart=server.indexOf('app.get("/api/dm/:id",');
const dmEnd=server.indexOf('app.get("/api/dm/:id/messages/:messageId"',dmStart);
const dmEndpoint=server.slice(dmStart,dmEnd);
assert.match(dmEndpoint,/req\.query\.limit/,"DM history endpoint must accept a page size");
assert.match(dmEndpoint,/req\.query\.before/,"DM history endpoint must accept a cursor");
assert.match(dmEndpoint,/nextCursor/,"DM history endpoint must return a stable cursor");

console.log("Chat history pagination and lazy-panel regression checks passed.");
