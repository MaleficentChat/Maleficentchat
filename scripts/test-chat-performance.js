const assert=require("node:assert/strict");
const fs=require("node:fs");
const app=fs.readFileSync("public/app.js","utf8");
const html=fs.readFileSync("public/index.html","utf8");
const server=fs.readFileSync("server.js","utf8");
assert.match(app,/const roomById=new Map\(\(state\.messages\|\|\[\]\)\.map/);
assert.match(app,/const dmById=new Map\(\(state\.dmMessages\|\|\[\]\)\.map/);
assert.match(app,/dmById\.get\(id\):roomById\.get\(id\)/);
assert.match(app,/\},30000\);/);
assert.match(app,/const CHAT_RENDER_WINDOW_SIZE=80/);
assert.match(app,/function pruneRoomMessageWindow/);
assert.match(app,/function pruneDMMessageWindow/);
assert.match(app,/function messageHTML\(message\)/);
assert.match(app,/mcGetById\("messages"\)\.innerHTML=state\.messages\.map\(messageHTML\)\.join\(""\)/);
assert.doesNotMatch(fs.readFileSync("public/mc-theme.css","utf8"),/quiz-room-chat/);
assert.match(app,/const pendingFeatureRoots=new Set\(\)/);
assert.match(app,/requestAnimationFrame\(flushFeatureVisibility\)/);
assert.match(app,/roots\.filter\(node=>node\.isConnected&&!roots\.some\(other=>other!==node&&other\.contains\(node\)\)\)/);
assert.match(app,/function getMentionCandidates\(\)/);
assert.match(app,/const candidates=getMentionCandidates\(\)\.filter\(candidate=>lower\.includes\(candidate\.lower\)\)/);
assert.match(app,/Most messages mention nobody/);
assert.match(html,/content-visibility:\s*auto/);
assert.match(html,/#messages > \.msg\[data-mid\], #dmMessages > \.dm-msg\[data-dmid\]/);
assert.match(app,/__mcLastRoomPresenceFetchAt/);
assert.match(server,/Hidden-room code backfill is maintenance/);
assert.match(server,/try\{\s*await pool\.query\("UPDATE rooms SET room_code=/);
assert.match(server,/Hidden-room code backfill deferred/);
const roomMemoryCall=server.indexOf('auroraLearnFromMessage(m,u,r,"room")');
assert.ok(roomMemoryCall>0,"explicit room-memory learning should remain available");
const roomMemoryGuard=server.slice(server.lastIndexOf("if(!anonymousMode &&",roomMemoryCall),roomMemoryCall);
assert.ok(roomMemoryGuard.includes("remember|learn|keep in mind|don't forget|do not forget"),"ordinary room messages must not trigger AI memory extraction");
const pmMemoryCall=server.indexOf('auroraLearnFromMessage(userMessage,u,null,"aurora_pm")');
assert.ok(pmMemoryCall>0,"private memory learning should remain available");
const pmMemoryGuard=server.slice(server.lastIndexOf("if(/",pmMemoryCall),pmMemoryCall);
assert.ok(pmMemoryGuard.includes("remember|learn|keep in mind|don't forget|do not forget"),"ordinary Nico private messages must not trigger a second AI extraction request");
const roomRouteStart=server.indexOf('app.get("/api/rooms"');
const roomRouteEnd=server.indexOf("function roomAgeAllowed",roomRouteStart);
assert.ok(roomRouteStart>=0&&roomRouteEnd>roomRouteStart,"Room directory route should be present.");
const roomHistoryStart=server.indexOf('app.get("/api/rooms/:id/messages"');
const roomHistoryEnd=server.indexOf("\nconst malTimezoneCache",roomHistoryStart);
assert.ok(roomHistoryStart>=0&&roomHistoryEnd>roomHistoryStart,"Room history route should be present.");
const roomHistoryRoute=server.slice(roomHistoryStart,roomHistoryEnd);
assert.match(roomHistoryRoute,/const userAvatarById=new Map/,"room history should build one sender-avatar lookup per response");
assert.doesNotMatch(roomHistoryRoute,/db\\.users\\.find\\(user=>String\\(user\\.id\\)===String\\(m\\.userId\\)\\)/,"room history must not rescan all users for each message");
const roomPostStart=server.indexOf('  // Build the active-member set once from this room\'s Socket.IO membership.');
const roomPostEnd=server.indexOf('  res.json({message:m,autoMuted});',roomPostStart);
assert.ok(roomPostStart>=0&&roomPostEnd>roomPostStart,"Room message delivery block should be present.");
const roomPost=server.slice(roomPostStart,roomPostEnd);
assert.match(roomPost,/io\.sockets\.adapter\.rooms\.get\("room:"\+r\.id\)/,"active room members should come from the room adapter index");
assert.match(roomPost,/activeRoomUsers\.has\(friendId\)/,"friendship presence checks should reuse one active-member set");
assert.doesNotMatch(roomPost,/\[\.\.\.io\.sockets\.sockets\.values\(\)\]\.some/,"friendship rewards must not rescan every socket for each friend");
// One room broadcast replaces the previous redundant per-user target union.
assert.match(roomPost,/io\.to\("room:"\+r\.id\)\.emit\("message",m\)/,"message delivery should use the room's existing socket membership");


assert.doesNotMatch(server.slice(roomRouteStart,roomRouteEnd),/UPDATE rooms SET room_code/);

const rewardHelperStart=server.indexOf("function awardFriendshipPointsForRecord(");
const rewardHelperEnd=server.indexOf("\nfunction awardFriendshipPoints(",rewardHelperStart);
assert.ok(rewardHelperStart>=0&&rewardHelperEnd>rewardHelperStart,"friendship rewards should expose a direct-record update helper");
const rewardHelper=server.slice(rewardHelperStart,rewardHelperEnd);
assert.doesNotMatch(rewardHelper,/\.find\(/,"direct-record reward updates must not rescan the friendship list");
const roomFriendLoopStart=server.indexOf("let friendshipRewardsChanged=false;");
const roomFriendLoopEnd=server.indexOf("// All room subscribers",roomFriendLoopStart);
assert.ok(roomFriendLoopStart>=0&&roomFriendLoopEnd>roomFriendLoopStart,"room message friendship rewards should be batched");
const roomFriendLoop=server.slice(roomFriendLoopStart,roomFriendLoopEnd);
assert.match(roomFriendLoop,/awardFriendshipPointsForRecord\(friendship,'chat',2,20,0,false\)/);
assert.match(roomFriendLoop,/awardFriendshipPointsForRecord\(friendship,'together',5,30,10\*60\*1000,false\)/);
assert.match(roomFriendLoop,/if\(friendshipRewardsChanged\)save\(\)/);
assert.doesNotMatch(roomFriendLoop,/awardFriendshipPoints\(u\.id,friendId/,"room messages must not perform a second friendship lookup per reward");

const roomPushStart=server.indexOf("async function sendWebPushToPublicRoom(");
const roomPushEnd=server.indexOf("\n}",roomPushStart);
assert.ok(roomPushStart>=0&&roomPushEnd>roomPushStart,"public-room push delivery helper should exist");
const roomPush=server.slice(roomPushStart,roomPushEnd);
assert.match(roomPush,/cooldownMs=60\*1000/,"public-room push fanout should be throttled per room");
assert.match(roomPush,/if\(now-lastSentAt<cooldownMs\)return/,"busy room messages should skip redundant push fanouts");
assert.match(roomPush,/roomPushLastSentAt\.set\(roomKey,now\)/,"push throttle must reserve the room before async fanout");

// Quiz guesses are checked against the in-memory active round first; wrong guesses must not read PostgreSQL.
const quizSystem=fs.readFileSync("quiz-system.js","utf8");
assert.match(quizSystem,/let activeQuestionCache = null/);
const quizAnswerStart=quizSystem.indexOf("  async function handleAnswer(");
const quizAnswerEnd=quizSystem.indexOf("\n  async function leaderboard(",quizAnswerStart);
assert.ok(quizAnswerStart>=0&&quizAnswerEnd>quizAnswerStart,"quiz answer handler should be present");
const quizAnswerHandler=quizSystem.slice(quizAnswerStart,quizAnswerEnd);
assert.match(quizAnswerHandler,/const state = activeQuestionCache/);
assert.match(quizAnswerHandler,/accepted\.some\(answer => normalizeAnswer\(answer\) === guess\)/);
assert.doesNotMatch(quizAnswerHandler,/pool\.query\(/,"incorrect quiz guesses must not query PostgreSQL");
assert.match(quizAnswerHandler,/UPDATE mc_quiz_state SET active_question_id=NULL/,"correct answers must still use the database's atomic round claim");
assert.match(quizAnswerHandler,/activeQuestionCache = null/,"a successful winner should invalidate the cached round");


const profileUpdateStart=app.indexOf('state.socket.on("profile:update",user=>{');
const profileUpdateEnd=app.indexOf('state.socket.on("gold:update"',profileUpdateStart);
assert.ok(profileUpdateStart>=0&&profileUpdateEnd>profileUpdateStart,"profile updates should have a dedicated live handler");
const profileUpdateHandler=app.slice(profileUpdateStart,profileUpdateEnd);
assert.match(profileUpdateHandler,/const visibleNodes=new Map/,"profile styling updates should index only visible message nodes");
assert.match(profileUpdateHandler,/existing\.replaceWith\(replacement\)/,"profile styling updates should patch affected messages in place");
assert.doesNotMatch(profileUpdateHandler,/refreshRoomMessageList|api\(/,"profile updates must not refetch room history or make an HTTP request");
assert.match(app,/if\(state\.socket\?\.connected\)return;/,"presence recovery polling should defer to a healthy Socket.IO connection");

console.log("Chat performance regression checks passed.");
