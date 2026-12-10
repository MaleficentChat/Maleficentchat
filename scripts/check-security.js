const assert = require("node:assert/strict");
const fs = require("node:fs");

const server = fs.readFileSync("server.js", "utf8");
const client = fs.readFileSync("public/app.js", "utf8");
const database = fs.readFileSync("db.js", "utf8");
const render = fs.readFileSync("render.yaml", "utf8");
const diamondStore = fs.readFileSync("diamond-store-routes.js", "utf8");

assert.match(server, /process\.env\.NODE_ENV\s*===\s*["']production["']/,
  "production must enforce an explicit session secret");
assert.match(server, /new PgSession\(\{\s*pool,\s*tableName:\s*["']user_sessions["']/,
  "sessions must be stored in PostgreSQL");
assert.match(server, /const ALLOWED_ORIGINS = new Set/,
  "credentialed CORS must use an explicit origin allowlist");
assert.ok(server.includes('ALLOWED_ORIGINS.add("https://www.malchat.dpdns.org")'),"the verified custom domain must be explicitly allowed for credentialed requests");
assert.ok(server.includes('mailto:admin@malchat.dpdns.org'),"the default web-push contact must use the active MC domain");
assert.ok(server.includes('"https://maleficentchat-74cd.onrender.com"'),"the legacy Render origin must remain available for compatibility");
const android=fs.readFileSync("android/app/src/main/java/com/maleficentchat/app/MainActivity.kt","utf8");
const androidReply=fs.readFileSync("android/app/src/main/java/com/maleficentchat/app/NotificationReplyReceiver.kt","utf8");
assert.ok(android.includes("https://www.malchat.dpdns.org"),"the Android WebView must use the active MC custom host");
assert.ok(android.includes("shouldOverrideUrlLoading")&&android.includes('target.host != "www.malchat.dpdns.org"'),"the Android WebView must block navigation outside the trusted host before exposing its JavaScript bridge");
assert.ok(androidReply.includes("https://www.malchat.dpdns.org"),"native notification replies must target the active MC custom host");
assert.doesNotMatch(android+androidReply,/railway\.app/i,"Android clients must not retain the retired Railway host");
assert.doesNotMatch(server, /if\(origin\)\s*\{\s*res\.setHeader\(["']Access-Control-Allow-Origin["'],origin\)/,
  "CORS must not blindly reflect arbitrary origins");
assert.match(database, /SELECT l\.id,l\.action_type[\s\S]*FROM admin_logs l/,
  "audit history must be restored from PostgreSQL");
assert.match(server, /const auditRows=await pool\.query\(["']SELECT l\.id,l\.action_type/,
  "staff dashboard must read audit history from PostgreSQL");
assert.match(server, /INSERT INTO admin_logs\(action_type,performed_by,target_user_id,details,created_at\)/,
  "staff audit events must be written to the durable PostgreSQL audit table");
assert.match(server, /await log\(actor,'STAFF_APPLICATION_REJECT'/,
  "staff application rejections must await durable audit logging");
assert.match(server, /await log\(actor,'STAFF_APPLICATION_GRANT'/,
  "staff rank grants must await durable audit logging");
assert.match(server, /after the database transaction commits[\s\S]*target\.rank=requested;/,
  "in-memory rank state must only update after a successful database commit");
assert.match(render, /key:\s*OWNER_PASSWORD/,
  "Render configuration must expose the owner password as a secret");
assert.doesNotMatch(database, /Mal@123/,
  "the public default owner password must not be seeded");
assert.ok(server.includes('"pin_rooms"'),"room pinning must remain in the configurable rank-feature catalogue");
assert.ok(server.includes('"view_cleared_room_messages"'),"cleared-room evidence must remain in the configurable rank-feature catalogue");
assert.match(server, /function requireClearedRoomEvidenceAccess\(req,res,next\)\{[\s\S]*?featureGrantAllowed\(viewer,"view_cleared_room_messages"\)/, "cleared-room evidence access must use the unified feature-grant check");
assert.match(server, /app\.put\("\/api\/rooms\/:id\/pin",auth,[\s\S]*?featureGrantAllowed\(actor,"pin_rooms"\)/, "room pinning must use the unified rank-only feature-grant check");
const featureGrantEnsureStart=server.indexOf("function ensureFeatureGrants(){");
const featureGrantEnsureEnd=server.indexOf("\nfunction featureAllowed(key)",featureGrantEnsureStart);
assert.ok(featureGrantEnsureStart>=0&&featureGrantEnsureEnd>featureGrantEnsureStart,"rank feature-grant initialization must exist");
const featureGrantEnsure=server.slice(featureGrantEnsureStart,featureGrantEnsureEnd);
assert.doesNotMatch(featureGrantEnsure,/FEATURE_GRANT_DEFAULTS|REQUESTED_FEATURE_GRANTS|feature_grants\[k\]=/,"feature initialization must not seed default rank permissions");
assert.ok(featureGrantEnsure.includes("feature_grant_policy_version=FEATURE_GRANT_POLICY_VERSION")&&featureGrantEnsure.includes("if(!db.settings.feature_grants"),"policy upgrades must preserve manual grants and initialize only missing or malformed storage");
const featureGrantAccessStart=server.indexOf("function featureGrantAllowed(u,key){");
const featureGrantAccessEnd=server.indexOf("\napp.get('/api/owner/feature-grants'",featureGrantAccessStart);
const featureGrantAccess=server.slice(featureGrantAccessStart,featureGrantAccessEnd);
assert.ok(featureGrantAccess.includes("return Array.isArray(configured)&&canonicalRankGrantList(configured).includes(rankName)"),"feature access must depend on the user's current rank and configured rank list");
assert.doesNotMatch(featureGrantAccess,/userFeatureGrant|isUserFeatureBlocked|DEFAULT_OWNER|DEVELOPER.*return true/,"no account override or built-in rank bypass may override configured feature grants");
assert.ok(server.includes('const FEATURE_GRANT_RANKS=[...GRANT_RANKS,"DEVELOPER"]'),"Developer must be selectable as an ordinary feature-grant rank");
const featureCatalogStart=server.indexOf("const FEATURE_GRANT_CATALOG=");
const featureCatalogEnd=server.indexOf("const FEATURE_GRANT_POLICY_VERSION",featureCatalogStart);
assert.ok(featureCatalogStart>=0&&featureCatalogEnd>featureCatalogStart,"complete feature catalogue must exist");
assert.ok(!server.slice(featureCatalogStart,featureCatalogEnd).includes(": [")&&!server.slice(featureCatalogStart,featureCatalogEnd).includes(":["),"feature catalogue must describe feature keys without supplying default rank arrays");
assert.doesNotMatch(client,/userFeatureBlocks|userPermissions|feature-blocks/,"client must not retain individual-account feature overrides");
const clientCanFeatureStart=client.indexOf("function canFeature(key){");
const clientCanFeatureEnd=client.indexOf("/* ---------------- AUTH ---------------- */",clientCanFeatureStart);
assert.ok(clientCanFeatureStart>=0&&clientCanFeatureEnd>clientCanFeatureStart,"client feature visibility helper must exist");
assert.doesNotMatch(client.slice(clientCanFeatureStart,clientCanFeatureEnd),/userFeatureBlocks|userPermissions/,"client feature visibility must not include account-specific overrides");
assert.match(client.slice(clientCanFeatureStart,clientCanFeatureEnd),/manage_feature_granting.*DEVELOPER|DEVELOPER.*manage_feature_granting/,"Developer may receive only the narrow feature-grant management exception");
assert.ok(server.includes("manage_mutes")&&server.includes("manage_kicks")&&server.includes("manage_bans"),"moderation permissions must be configurable by rank");
assert.match(server, /featureAllowed\("private_messages"\)[\s\S]*Could not save read receipts/,
  "private-message read receipts must be access-checked and report persistence failures");
assert.match(server, /Persist first: never tell the client a receipt was saved if PostgreSQL failed/,
  "read receipts must only update in-memory state after PostgreSQL succeeds");
assert.match(server, /app\.post\(\s*"\/api\/gold\/gift",[\s\S]*?await client\.query\("BEGIN"\)[\s\S]*?COALESCE\(gold,0\) >= \$1[\s\S]*?await client\.query\("COMMIT"\)/,
  "gold transfers must use a transaction and prevent overspending");
assert.match(server, /WALLET_TRANSFER_SENT[\s\S]*WALLET_TRANSFER_RECEIVED/,
  "gold transfer history must record both sender and receiver entries");

assert.match(database, /equippedCosmetics/,
  "equipped cosmetics must be restored from PostgreSQL");
assert.match(server, /equippedCosmetics:Array\.isArray\(u\.equippedCosmetics\)/,
  "equipped cosmetics must be included in safe profile data");
assert.match(server, /u\.equippedCosmetics=equipped\.rows/,
  "equipping a cosmetic must update the live profile state");
assert.match(fs.readFileSync("public/app.js","utf8"),/profileBorderId[\s\S]*mc-profile-border-/,"profile UI must render the saved profile border around the avatar");
assert.match(server, /Owner private-message inspection failed/,
  "owner private-message inspection must report database failures clearly");
assert.match(server, /sender_username:row\.sender_username\|\|data\.fromUsername/,
  "owner private-message inspection must normalize sender/receiver fields from PostgreSQL");
assert.match(server, /Private-message report evidence failed/,
  "staff private-message evidence endpoint must handle lookup errors");
assert.match(server, /const isAgeRoom=\/\^\(teen chat\|adult chat\)\$\/i\.test\(String\(r\.name\|\|""\)\.trim\(\)\)/,
  "Teen Chat and Adult Chat must remain the only rooms classified as age-restricted");
assert.match(server, /if\(!featureGrantAllowed\(u,"join_rooms"\)\)/,
assert.match(server, /if\(rankSystem\.normalize\(u\.rank\)!=="DEVELOPER"&&!featureGrantAllowed\(u,"join_rooms"\)\)/, "room join must enforce the configured grant except for the narrow Developer join bypass");
const systemNoticeMatch = server.match(/function systemNotice\(text, roomId=null(?:, profileTarget=null)?\)\{/);
const systemNoticeStart = systemNoticeMatch ? systemNoticeMatch.index : -1;
const systemNoticeEnd = server.indexOf("\n}", systemNoticeStart);
assert.ok(systemNoticeStart >= 0 && systemNoticeEnd > systemNoticeStart,
  "system notices must have a dedicated routing function");
const systemNoticeSource = server.slice(systemNoticeStart, systemNoticeEnd);
assert.doesNotMatch(systemNoticeSource, /main room|db\.rooms\[0\]/i,
  "site-wide notices must never fall back to the retired Main Room or the first database room");
assert.match(systemNoticeSource, /if\(roomId\)[\s\S]*auroraRoomMessage\(text,roomId(?:,profileTarget)?\)/,
  "room-scoped notices must be delivered only to their explicitly selected room");
assert.match(server, /roomDelivery\.emit\("message",m\)/,
  "persisted room messages must be pushed through Socket.IO");
assert.match(server, /io\.to\("user:"\+v\.id\)\.emit\("dm",m\)/,
  "private messages must be pushed to the recipient's authenticated Socket.IO room");
const activeClient = fs.readFileSync("public/app.js", "utf8");
const accountEditorStart = activeClient.indexOf("function openProfileEditMenu(targetUser=null){");
const accountEditorEnd = activeClient.indexOf("function openAccountUploadMenu(targetUser=null){", accountEditorStart);
assert.ok(accountEditorStart >= 0 && accountEditorEnd > accountEditorStart,
  "the account editor must expose its own action list");
const accountEditorSource = activeClient.slice(accountEditorStart, accountEditorEnd);
assert.match(accountEditorSource, /title:'Remove profile picture'[\\s\\S]*show:self\\|\\|\\(!self&&canModify&&canAccessStaffTarget\\(user\\)\\)/,
  "the Edit account menu must expose picture removal to the owner and authorized staff on lower-ranked profiles");
assert.match(accountEditorSource, /title:'Remove background'[\\s\\S]*show:self\\|\\|\\(!self&&canModify&&canAccessStaffTarget\\(user\\)\\)/,
  "the Edit account menu must expose background removal to the owner and authorized staff on lower-ranked profiles");
assert.match(accountEditorSource, /removeProfilePicture'[\s\S]*deleteStaffProfileMedia\(user,'avatar'\)/);
assert.match(accountEditorSource, /removeProfileBackground'[\s\S]*deleteStaffProfileMedia\(user,'banner'\)/);
assert.match(activeClient, /state\.socket\.on\("message"/,
  "the browser must subscribe to Socket.IO room-message events");
assert.match(activeClient, /state\.socket\.on\("dm"/,
  "the browser must subscribe to Socket.IO private-message events");
assert.match(activeClient, /function startActiveDMMessageBackgroundSync\(\)[\s\S]*?setInterval\(async\(\)=>[\s\S]*?activeDMSyncInFlight[\s\S]*?refreshActiveDMMessageList\(peerId\)[\s\S]*?\},8000\)/,
  "the active private conversation must have guarded background recovery for missed realtime events");
assert.match(activeClient, /startActiveDMMessageBackgroundSync\(\)/,
  "active private-message recovery must start after login");
assert.match(server, /app\.post\(["']\/api\/news["'][\s\S]*?io\.emit\(["']news["']\)/,
  "publishing a News post must broadcast a live feed update");
assert.match(activeClient, /state\.socket\.on\(["']news["'][\s\S]*?loadNews\(\)/,
  "the open News feed must refresh on live post events");
const mobileStyles = fs.readFileSync("public/style.css", "utf8");
assert.match(mobileStyles, /#viewRooms\.chatting \.composer\{[^}]*display:grid/s,
  "the mobile chat composer must use a real grid layout so its input and send button stay visible");
assert.doesNotMatch(server + activeClient + fs.readFileSync("public/index.html", "utf8") + fs.readFileSync("package.json", "utf8"), /\bAbly\b|ably-live|@ably\//i,
  "Socket.IO must be the only active realtime transport");
const currentIndex=fs.readFileSync("public/index.html","utf8");
assert.ok(!currentIndex.includes("viewEntertainment")&&!currentIndex.includes("entertainment.js")&&!currentIndex.includes("entertainment.css"),"the removed Entertainment section must not be loaded or rendered");
assert.ok(!server.includes('require("./entertainment")')&&!server.includes("registerEntertainmentRoutes"),"obsolete Entertainment API routes must not be registered");
assert.ok(!activeClient.includes('case "entertainment"'),"the frontend must not expose an Entertainment navigation case");

assert.match(server, /UPDATE rooms SET is_default=false WHERE name IN \(\x27Main Room\x27,\x27Teen Chat\x27,\x27Adult Chat\x27\)/,
  "legacy Main Room must not remain a default room");
assert.ok(server.includes('if(String(room.name||"").trim().toLowerCase()==="main room")return false;'),
  "the retired Main Room must not be exposed by the room-list API");
assert.doesNotMatch(activeClient, /syncLiveMessages\(|livePollUrl\(|startLiveSync\(/,
  "room and private-message bodies must not rely on recurring REST history synchronization");
assert.doesNotMatch(activeClient, /refreshRoomMessageList\(sentRoomId|refreshActiveDMMessageList\(String\(id\)/,
  "successful sends must not trigger a second history fetch to make messages appear");
assert.match(fs.readFileSync("public/app.js", "utf8"), /state\.rooms\.find\(r => String\(r\.id\) === String\(id\)\)/,
  "room join must tolerate numeric/string room IDs");

console.log("Security, audit-log, messaging persistence, and profile cosmetic static checks passed.");


const app = fs.readFileSync("public/app.js", "utf8");
assert.equal((app.match(/async function loadSuggestions\(\)/g) || []).length, 1,
  "suggestions must have a single renderer so the richer status UI is not overwritten");
assert.equal((app.match(/case "suggestions":/g) || []).length, 1,
  "navigation must contain only one suggestions route");

console.log("Suggestions renderer/navigation regression checks passed.");

const currentStart = server.indexOf("function current(req){");
const currentEnd = server.indexOf("\n}", currentStart);
assert.ok(currentStart >= 0 && currentEnd > currentStart,
  "current() authentication resolver must exist");
const currentSource = server.slice(currentStart, currentEnd);
assert.ok(
  currentSource.indexOf('req.headers["x-auth-token"]') >= 0 &&
  currentSource.indexOf('req.headers["x-auth-token"]') < currentSource.indexOf("const sessionUid=req.session?.userId"),
  "a valid signed client token must be resolved before a possibly stale cookie session"
);

const doodle = fs.readFileSync("public/doodle-studio.js", "utf8");
assert.match(doodle, /doodleStudioSave["']?\)?\.onclick=saveDoodle/,
  "Doodle Studio save button must be wired to its save handler");
assert.match(doodle, /doodleStudioShare["']?\)?\.onclick=shareToChat/,
  "Doodle Studio send button must be wired to its chat-share handler");
assert.match(doodle, /status\(["']Saved to your private gallery\.?["']\)[\s\S]*?await loadGallery\(\)/,
  "saving a doodle must refresh the saved gallery immediately");

const staffNoteReadStart = server.indexOf("app.get('/api/admin/profile-note/:userId'");
const staffNoteReadEnd = server.indexOf("\n", staffNoteReadStart);
assert.ok(staffNoteReadStart >= 0 && staffNoteReadEnd > staffNoteReadStart,
  "legacy staff-note read endpoint must exist for regression coverage");
const legacyStaffNoteRead = server.slice(staffNoteReadStart, staffNoteReadEnd);
assert.match(legacyStaffNoteRead, /target=findUser\(req\.params\.userId\)/,
  "legacy staff-note reads must resolve the target account before querying notes");
assert.match(legacyStaffNoteRead, /!canAccessStaffTarget\(actor,target\)/,
  "legacy staff-note reads must enforce the same strict rank hierarchy as the dedicated endpoint");
assert.match(legacyStaffNoteRead, /LEFT JOIN users u ON u\.id=n\.added_by/,
  "legacy staff-note reads must keep the actual note author attached to each result");

const staffAccessStart = server.indexOf("function canAccessStaffTarget(actor,target){");
const staffAccessEnd = server.indexOf("\n}", staffAccessStart);
assert.ok(staffAccessStart >= 0 && staffAccessEnd > staffAccessStart,
  "shared staff-target authorization helper must exist");
const rankCatalog = require("../public/rank-system.js");
const rankNames = rankCatalog.definitions.map(rank => rank.key);
const vm = require("node:vm");
const policyContext = {
  rankSystem: rankCatalog,
  rankOrder: rankCatalog.order,
  DEFAULT_OWNER: "Maleficent"
};
vm.runInNewContext(`${server.slice(staffAccessStart, staffAccessEnd + 2)}\nglobalThis.canAccessStaffTarget = canAccessStaffTarget;`, policyContext);
assert.equal(policyContext.canAccessStaffTarget({id: "1", rank: "MOD"}, {id: "2", rank: "ADMIN"}), false,
  "moderators must not read or manage higher-ranked staff notes");
assert.equal(policyContext.canAccessStaffTarget({id: "1", rank: "MOD"}, {id: "2", rank: "VIP"}), true,
  "staff-target checks must preserve access to lower-ranked accounts");
assert.equal(policyContext.canAccessStaffTarget({id: "1", rank: "OWNER"}, {id: "2", rank: "DEVELOPER"}), false,
  "the Developer account must remain protected from lower-ranked staff");
assert.equal(policyContext.canAccessStaffTarget({id: "1", rank: "MOD"}, {id: "2", rank: "UNKNOWN"}), false,
  "unknown target ranks must fail closed");
assert.equal(policyContext.canAccessStaffTarget({id: "1", rank: "UNKNOWN"}, {id: "2", rank: "MEMBER"}), false,
  "unknown actor ranks must fail closed");

console.log("Staff note rank-access regression checks passed.");

const roomListStart = server.indexOf('app.get("/api/rooms",auth,async(req,res)=>{');
const roomListEnd = server.indexOf("function roomAgeAllowed(", roomListStart);
assert.ok(roomListStart >= 0 && roomListEnd > roomListStart, "room directory route must exist");
const roomListRoute = server.slice(roomListStart, roomListEnd);
assert.doesNotMatch(roomListRoute, /DELETE\s+FROM\s+(?:rooms|room_messages)/i,
  "loading the room directory must not delete rooms or messages");
assert.doesNotMatch(roomListRoute, /UPDATE\s+room_messages\s+SET\s+room_id/i,
  "loading the room directory must not migrate message history between rooms");
assert.doesNotMatch(server, /Chill Zone|unwantedRoom/i,
  "startup and room-list requests must not remove a named room or its history");
assert.doesNotMatch(database, /DELETE\s+FROM\s+rooms\s+WHERE\s+id\s*=\s*ANY/i,
  "database initialization must preserve legacy room records");
assert.doesNotMatch(server, /DELETE\s+FROM\s+rooms\s+WHERE\s+id\s*=\s*ANY/i,
  "server startup must preserve legacy room records");

const roomDeleteStart = server.indexOf('app.delete("/api/rooms/:id",auth,async(req,res)=>{');
const roomDeleteEnd = server.indexOf('app.post(\n  "/api/rooms/:id/join"', roomDeleteStart);
assert.ok(roomDeleteStart >= 0 && roomDeleteEnd > roomDeleteStart, "room deletion route must exist");
const roomDeleteRoute = server.slice(roomDeleteStart, roomDeleteEnd);
assert.ok(roomDeleteRoute.indexOf('INSERT INTO room_clear_evidence') < roomDeleteRoute.indexOf('DELETE FROM rooms'),
  "room history must be archived durably before the room row is deleted");
assert.match(roomDeleteRoute, /await client\.query\("BEGIN"\)[\s\S]*await client\.query\("COMMIT"\)[\s\S]*ROLLBACK/,
  "room history archive and room deletion must share a rollback-capable transaction");

const bootstrapStart = server.indexOf("function clientBootstrapSettings(actor){");
const bootstrapEnd = server.indexOf("\n}", bootstrapStart);
assert.ok(bootstrapStart >= 0 && bootstrapEnd > bootstrapStart, "safe bootstrap settings filter must exist");
const bootstrapContext = {
  db: {settings: {feature_grants: {join_rooms: ["MEMBER"]}, mode_management: {enabled: false}, linkFilter: true, room_staff: {"9": {"2": "ROOM_OWNER"}}, room_moderation_logs: {"9": [{reason: "private"}]}, room_blocks: {"9": {"3": {reason: "private"}}}}}
};
vm.runInNewContext(`${server.slice(bootstrapStart, bootstrapEnd + 2)}\nglobalThis.clientBootstrapSettings=clientBootstrapSettings;`, bootstrapContext);
assert.deepEqual(JSON.parse(JSON.stringify(bootstrapContext.clientBootstrapSettings(null))), {},
  "unauthenticated bootstrap must not expose global settings");
const safeBootstrap = JSON.parse(JSON.stringify(bootstrapContext.clientBootstrapSettings({id: "1"})));
assert.deepEqual(Object.keys(safeBootstrap).sort(), ["feature_grants", "linkFilter"],
  "authenticated bootstrap must exclude retired mode permissions and return only client settings that the UI needs");
assert.equal(safeBootstrap.room_moderation_logs, undefined,
  "bootstrap must not expose private room moderation logs");

const roomPolicyStart = server.indexOf("function roomIsPrivate(room){");
const roomPolicyEnd = server.indexOf("function roomAccessFingerprint(room){", roomPolicyStart);
assert.ok(roomPolicyStart >= 0 && roomPolicyEnd > roomPolicyStart, "private-room join policy must exist");
const roomPolicyContext = {
  Buffer,
  crypto: require("node:crypto"),
  Date,
  TOKEN_SECRET: "test-secret",
  rankOrder: {MEMBER: 0, VIP: 1, MOD: 2, ADMIN: 3, OWNER: 4},
  db: {settings: {room_staff: {}, room_blocks: {}, room_kicks: {}}, users: []},
  roomStaffStore() { return roomPolicyContext.db.settings; },
  roomRankCanEnter(user, room) { return roomPolicyContext.rankOrder[user.rank] >= roomPolicyContext.rankOrder[room.rankRequired]; },
  featureGrantAllowed(user, feature) { return feature === "join_rooms" && user.features?.includes(feature); },
  roomFriendsOnly() { return false; },
  areAcceptedFriends() { return true; },
  roomRole(roomId, userId) { return roomPolicyContext.db.settings.room_staff[String(roomId)]?.[String(userId)] || "USER"; },
  roomOwnerOrGlobal(user, room) { return String(user.id) === String(room.ownerId) || user.rank === "OWNER"; }
};
vm.runInNewContext(`${server.slice(roomPolicyStart, roomPolicyEnd)}\nglobalThis.roomJoinPolicyAllowed=roomJoinPolicyAllowed; globalThis.makeRoomInviteToken=makeRoomInviteToken; globalThis.verifyRoomInviteToken=verifyRoomInviteToken;`, roomPolicyContext);
const privateRoom = {id: "9", name: "Private room", public: false, ownerId: "2", inviteToken: "invite-secret", rankRequired: "MEMBER"};
const roomMember = {id: "3", rank: "MEMBER", features: ["join_rooms"]};
const signedInvite = roomPolicyContext.makeRoomInviteToken(privateRoom);
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom), false,
  "private rooms must reject members without an invite or existing signed access");
assert.equal(roomPolicyContext.verifyRoomInviteToken(signedInvite, privateRoom), true,
  "private-room invitation signatures must validate");
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom, {inviteToken: signedInvite}), true,
  "a signed private-room invitation must permit eligible members to join");
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom, {inviteToken: "invite-secret"}), false,
  "the stored room secret must never be accepted as a public invitation token");
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom, {existingJoinToken: true}), true,
  "an existing signed room session must preserve private-room membership");
roomPolicyContext.db.settings.room_blocks["9"] = {"3": {reason: "blocked"}};
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom, {inviteToken: "invite-secret"}), false,
  "room blocks must override a valid private-room invitation");
delete roomPolicyContext.db.settings.room_blocks["9"];
roomPolicyContext.db.settings.room_kicks["9"] = {"3": {until: Date.now() + 60000}};
assert.equal(roomPolicyContext.roomJoinPolicyAllowed(roomMember, privateRoom, {inviteToken: "invite-secret"}), false,
  "active room kicks must override a valid private-room invitation");

for (const route of [
  'app.get("/api/rooms/:id/staff"', 'app.get("/api/rooms/:id/rules"',
  'app.put("/api/rooms/:id/rules"', 'app.get("/api/rooms/:id/moderation-log"',
  'app.put("/api/rooms/:id/staff/:userId"', 'app.post("/api/rooms/:id/staff-action"',
  "app.get('/api/rooms/:id/announcements'", "app.post('/api/rooms/:id/announcements'",
  "app.delete('/api/rooms/:id/announcements/:announcementId'"
]) {
  const routeStart = server.indexOf(route);
  const routeEnd = server.indexOf("\n});", routeStart);
  assert.ok(routeStart >= 0 && routeEnd > routeStart, `private room route ${route} must exist`);
  assert.match(server.slice(routeStart, routeEnd), /requirePrivateRoomAccess\(req,res,/,
    `private room route ${route} must require a verified room session`);
}

const messageSearchStart = server.indexOf('"/api/search/messages"');
const messageSearchEnd = server.indexOf("\n);", messageSearchStart);
assert.ok(messageSearchStart >= 0 && messageSearchEnd > messageSearchStart, "message search route must exist");
const messageSearchRoute = server.slice(messageSearchStart, messageSearchEnd);
assert.match(messageSearchRoute, /searchableRoomIds\.has\(String\(m\.roomId\)\)/,
  "global message search must exclude private-room messages");
assert.match(messageSearchRoute, /requirePrivateRoomAccess\(req,res,requestedRoom,actor\)/,
  "searching a specific private room must require its signed room session");
assert.match(messageSearchRoute, /visibleRooms\.map/,
  "message search must return only public rooms and the specifically authorized private room");

const savedMessagesStart = server.indexOf('"/api/saved-messages"');
const savedMessagesEnd = server.indexOf("\n);", savedMessagesStart);
assert.ok(savedMessagesStart >= 0 && savedMessagesEnd > savedMessagesStart, "saved messages route must exist");
const savedMessagesRoute = server.slice(savedMessagesStart, savedMessagesEnd);
assert.match(savedMessagesRoute, /verifyRoomJoinToken\(req\.headers\["x-room-join-token"\],u\.id,room\)/,
  "saved private-room messages must require the current user's signed room session");
assert.match(savedMessagesRoute, /savedIds:messages\.map/,
  "saved-message IDs must not reveal messages hidden by room access restrictions");

const joinClientStart = app.indexOf("async function joinRoom(id");
const joinClientEnd = app.indexOf("\nfunction ", joinClientStart + 1);
const joinClient = app.slice(joinClientStart, joinClientEnd);
assert.ok(joinClientStart >= 0 && joinClientEnd > joinClientStart, "client room-join flow must exist");
assert.ok(joinClient.indexOf("safeStorage.setItem('mc_room_join'") < joinClient.indexOf("/staff`"),
  "room access token must be saved before loading private room staff details");
assert.match(joinClient, /inviteToken:roomInvite\?\.roomId===id\?roomInvite\.inviteToken/, 
  "private room join must submit the fragment invitation token in the request body");
assert.match(app, /URLSearchParams\(String\(location\.hash\|\|""\)\.replace\(\/\^#\//,
  "private invitation URLs must keep the token in the browser fragment, outside HTTP requests");
assert.match(server, /app\.post\("\/api\/rooms\/:id\/invites",auth/,
  "private invitation links must be issued through an authenticated route");
assert.match(roomListRoute, /inviteToken:undefined/,
  "room directory responses must not expose the persistent invitation secret");
const joinRouteStart = server.indexOf('"/api/rooms/:id/join"');
const joinRouteEnd = server.indexOf("\n);", joinRouteStart);
assert.ok(joinRouteStart >= 0 && joinRouteEnd > joinRouteStart, "room join route must exist");
assert.match(server.slice(joinRouteStart, joinRouteEnd), /inviteToken:undefined/,
  "room join responses must not expose the persistent invitation secret");
assert.match(server.slice(server.indexOf('app.put("/api/rooms/:id",auth'), server.indexOf('app.put("/api/rooms/:id/theme"')),
  /inviteToken:undefined/,
  "room edit responses must not expose the persistent invitation secret");

const dmBlockStart = server.indexOf("function privateMessagesBlocked(userA,userB){");
const dmBlockEnd = server.indexOf("\n}", dmBlockStart);
assert.ok(dmBlockStart >= 0 && dmBlockEnd > dmBlockStart, "shared private-message block policy must exist");
const dmBlockContext = {};
vm.runInNewContext(`${server.slice(dmBlockStart, dmBlockEnd + 2)}\nglobalThis.privateMessagesBlocked=privateMessagesBlocked;`, dmBlockContext);
assert.equal(dmBlockContext.privateMessagesBlocked({id: 1, blocked: ["2"]}, {id: "2", blocked: []}), true,
  "private-message blocks must match numeric and string user IDs");
assert.equal(dmBlockContext.privateMessagesBlocked({id: "1", blocked: []}, {id: 2, blocked: []}), false,
  "unblocked users must retain private-message access");
assert.equal(dmBlockContext.privateMessagesBlocked({id: "1", blocked: []}, null), true,
  "missing message participants must fail closed");
for (const route of [
  'app.get("/api/dm/:id"', 'app.post("/api/dm/:id"',
  '"/api/dm/:id/read"'
]) {
  const routeStart = server.indexOf(route);
  const routeEnd = server.indexOf("\n});", routeStart);
  assert.ok(routeStart >= 0 && routeEnd > routeStart, `private-message route ${route} must exist`);
  assert.match(server.slice(routeStart, routeEnd), /privateMessagesBlocked\(/,
    `private-message route ${route} must use the normalized block policy`);
}
// Global account mutes must apply consistently to both web and native private-message send paths.
const standardDmStart=server.indexOf('app.post("/api/dm/:id",auth,featureAllowed("private_messages")');
const standardDmEnd=server.indexOf('app.delete("/api/dm/messages/:messageId"',standardDmStart);
assert.ok(standardDmStart>=0&&standardDmEnd>standardDmStart,"standard private-message send route must exist");
assert.match(server.slice(standardDmStart,standardDmEnd),/u\.mutedUntil&&Number\(u\.mutedUntil\)>Date\.now\(\)/,
  "globally muted accounts must not send standard private messages");
const nativeReplyStart=server.indexOf('app.post("/api/native/dm/reply"');
const nativeReplyEnd=server.indexOf('app.post("/api/dm/:id"',nativeReplyStart);
assert.ok(nativeReplyStart>=0&&nativeReplyEnd>nativeReplyStart,"native inline private-message reply route must exist");
assert.match(server.slice(nativeReplyStart,nativeReplyEnd),/u\.mutedUntil&&Number\(u\.mutedUntil\)>Date\.now\(\)/,
  "globally muted accounts must not bypass moderation through native inline replies");

const dmTypingStart = server.indexOf('socket.on("dm-typing", d=>{');
const dmTypingEnd = server.indexOf("\n    });", dmTypingStart);
assert.ok(dmTypingStart >= 0 && dmTypingEnd > dmTypingStart, "private-message typing handler must exist");
assert.match(server.slice(dmTypingStart, dmTypingEnd), /privateMessagesBlocked\(u,recipient\)/,
  "blocked users must not bypass private-message blocks by sending typing events");

const capacityStart = server.indexOf("function roomCapacityAvailable(user,room){");
const capacityEnd = server.indexOf("\n}", capacityStart);
assert.ok(capacityStart >= 0 && capacityEnd > capacityStart, "server room capacity policy must exist");
const capacityContext = {
  db: {users: []},
  io: {sockets: {sockets: new Map()}},
  roomOwnerOrGlobal: () => false,
  roomRoleLevel: () => 0,
  roomRole: () => "USER",
  String,
  Number,
  Set
};
vm.runInNewContext(`${server.slice(capacityStart, capacityEnd + 2)}\nglobalThis.roomCapacityAvailable=roomCapacityAvailable;`, capacityContext);
const cappedRoom = {id: "9", name: "Capped", limit: 1};
capacityContext.io.sockets.sockets.set("active", {data: {roomId: "9", userId: "2"}});
assert.equal(capacityContext.roomCapacityAvailable({id: "1"}, cappedRoom), false,
  "new members must be rejected when a room reaches its configured capacity");
assert.equal(capacityContext.roomCapacityAvailable({id: "2"}, cappedRoom), true,
  "existing room members must be allowed to reconnect when the room is full");

const slowModeStart = server.indexOf("function reserveRoomSlowMode(user,room){");
const slowModeEnd = server.indexOf("\n}", server.indexOf("function releaseRoomSlowMode(reservation){", slowModeStart));
assert.ok(slowModeStart >= 0 && slowModeEnd > slowModeStart, "server slow-mode policy must exist");
const slowModeContext = {
  roomMessageLastSent: new Map(),
  Date,
  Number,
  Math,
  hasRank: () => false,
  roomOwnerOrGlobal: () => false,
  roomRoleLevel: () => 0
};
vm.runInNewContext(`${server.slice(slowModeStart, slowModeEnd + 2)}\nglobalThis.reserveRoomSlowMode=reserveRoomSlowMode; globalThis.releaseRoomSlowMode=releaseRoomSlowMode;`, slowModeContext);
const slowRoom = {id: "9", slowMode: 30};
const slowReservation = slowModeContext.reserveRoomSlowMode({id: "1"}, slowRoom);
assert.equal(slowReservation.ok, true, "the first message should be accepted in slow mode");
assert.equal(slowModeContext.reserveRoomSlowMode({id: "1"}, slowRoom).ok, false,
  "slow mode must reject a second message before its configured delay");
slowModeContext.releaseRoomSlowMode(slowReservation);
assert.equal(slowModeContext.reserveRoomSlowMode({id: "1"}, slowRoom).ok, true,
  "a failed database insert must release its slow-mode reservation");

assert.match(server.slice(server.indexOf('async function createRoomHandler(req,res){'), server.indexOf('app.post("/api/rooms",auth,createRoomHandler)')),
  /Member limit must be between 2 and 500[\s\S]*Slow mode must be between 0 and 3600 seconds/,
  "room creation must validate capacity and slow-mode settings on the server");
assert.match(server.slice(joinRouteStart, joinRouteEnd), /roomCapacityAvailable\(u,r\)/,
  "room joining must enforce the configured member limit");
assert.match(server.slice(server.indexOf('app.post("/api/rooms/:id/messages"'), server.indexOf("async function getStoredRoomMessage")),
  /reserveRoomSlowMode\(u,r\)/,
  "room message delivery must enforce slow mode on the server");

const stealStart=server.indexOf('if(canonicalCommand==="steal"){');
const stealEnd=server.indexOf('if(canonicalCommand==="welcome"){',stealStart);
assert.ok(stealStart>=0&&stealEnd>stealStart,"the /steal command must exist for wallet consistency checks");
const stealSource=server.slice(stealStart,stealEnd);
assert.match(stealSource,/client\.query\("BEGIN"\)[\s\S]*SELECT id,gold FROM users WHERE id=ANY\(\$1::bigint\[\]\) ORDER BY id FOR UPDATE[\s\S]*client\.query\("COMMIT"\)/,
  "the /steal command must lock both wallet rows in a stable order and commit both balance changes together");
assert.match(stealSource,/const MAX_GOLD=2147483647/,"the /steal command must respect PostgreSQL's INT Gold limit");
assert.doesNotMatch(stealSource,/Number\(target\.gold\)|Number\(u\.gold\)/,
  "the /steal command must not calculate wallet changes from stale in-memory balances");
assert.match(stealSource,/Refresh cached balances only after the two-account transaction commits/,
  "the /steal command must update in-memory balances only after its transaction commits");
assert.match(stealSource,/INSERT INTO wallet_transactions[\s\S]*INSERT INTO gold_ledger[\s\S]*INSERT INTO admin_logs/,
  "steal outcomes must persist wallet history, per-account Gold ledger entries, and the staff audit event transactionally");
const stealExecutableSource=stealSource.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,"");
assert.doesNotMatch(stealExecutableSource,/\bsave\s*\(|\blog\s*\(\s*u\s*,/,
  "the /steal command must not call whole-state save or cached-user audit logging");

assert.ok(stealSource.includes("jsonb_set(COALESCE(settings.value,'{}'::jsonb),'{goldTransactions}'"),
  "legacy Gold transaction history must persist without rewriting cached user balances");

const messageHelperStart = server.indexOf("async function getStoredRoomMessage(messageId){");
const messageHelperEnd = server.indexOf('app.patch("/api/messages/:id"', messageHelperStart);
assert.ok(messageHelperStart >= 0 && messageHelperEnd > messageHelperStart, "durable message helpers must exist");
const messageHelpers = server.slice(messageHelperStart, messageHelperEnd);
assert.match(messageHelpers, /SELECT data FROM room_messages WHERE id=\$1/,
  "message edits and moderation must load authoritative persisted content");
assert.match(messageHelpers, /UPDATE room_messages SET data=\$2::jsonb WHERE id=\$1/,
  "message edits and moderation must write changes to PostgreSQL");
for (const [route, nextRoute] of [
  ['app.patch("/api/messages/:id"', 'app.delete(\n  "/api/messages/:id"'],
  ['app.delete(\n  "/api/messages/:id"', 'app.post(\n  "/api/messages/:id/reaction"'],
  ['app.post(\n  "/api/messages/:id/reaction"', 'app.post(\n  "/api/messages/:id/pin"'],
  ['app.post(\n  "/api/messages/:id/pin"', 'app.post(\n  "/api/messages/:id/report"']
]) {
  const start = server.indexOf(route);
  const end = server.indexOf(nextRoute, start + route.length);
  assert.ok(start >= 0 && end > start, `message route ${route} must exist`);
  const routeSource = server.slice(start, end);
  assert.match(routeSource, /getStoredRoomMessage\(/, `${route} must load the current durable message`);
  if(route.startsWith('app.patch(')) assert.match(routeSource, /if\(m\.deleted\)return res\.status\(400\)/, "deleted room messages must be immutable");
  assert.match(routeSource, /saveStoredRoomMessage\(/, `${route} must persist its message update`);
  assert.match(routeSource, /requirePrivateRoomAccess\(/, `${route} must protect private-room messages`);
}
const saveMessageStart = server.indexOf('app.post(\n  "/api/messages/:id/save"');
const saveMessageEnd = server.indexOf('app.post(\n  "/api/messages/:id/forward"', saveMessageStart);
assert.ok(saveMessageStart >= 0 && saveMessageEnd > saveMessageStart, "save-message route must exist");
const saveMessageRoute = server.slice(saveMessageStart, saveMessageEnd);
assert.match(saveMessageRoute, /getStoredRoomMessage\(/, "saving must load the authoritative stored message");
assert.match(saveMessageRoute, /requirePrivateRoomAccess\(/, "saving private-room messages must require room access");
assert.match(saveMessageRoute, /message\.deleted/, "deleted messages must not be saved");
const forwardStart = server.indexOf('"/api/messages/:id/forward"');
const forwardEnd = server.indexOf('app.post(\n  "/api/friends/:id/request"', forwardStart);
assert.ok(forwardStart >= 0 && forwardEnd > forwardStart, "message forward route must exist");
assert.match(server.slice(forwardStart, forwardEnd), /INSERT INTO room_messages/,
  "forwarded messages must persist and survive reloads");
assert.match(server.slice(forwardStart, forwardEnd), /featureAllowed\("send_messages"\)/,
  "forwarding must enforce the normal chat send permission");
assert.match(app, /messageMatch=String\(url\)\.match\(\/\\\/api\\\/messages/,
  "private-room message actions must send the active room session token");

const indexHtml=fs.readFileSync("public/index.html","utf8");
const roomCreateStart=app.indexOf("function openRoomCreationModal()"),roomCreateEnd=app.indexOf("/* ---------------- V3 SETTINGS",roomCreateStart);
assert.ok(roomCreateStart>=0&&roomCreateEnd>roomCreateStart,"room creation modal must exist");
const roomCreateSource=app.slice(roomCreateStart,roomCreateEnd);
assert.match(roomCreateSource,/id="rVisibility"[\s\S]*Secret Society — hidden, invitation key required/,
  "room creation must visibly offer numeric-code secret rooms");
assert.match(roomCreateSource,/form\.append\("public",String\([\s\S]*rVisibility[\s\S]*secret/,
  "secret-room creation must persist private visibility through the existing room API");
assert.match(roomCreateSource,/showInvite\(created\.room\)/,
  "creating a secret room must display its numeric room code");
assert.match(app,/async function showInvite\(roomOrId=state\.currentRoom\)/,
  "room invitation UI must accept a newly created room even when the room list hides it");
assert.match(app,/roomOrId&&typeof roomOrId==="object"[\s\S]*?roomOrId\s*:\s*state\.rooms\.find/,
  "secret-room invite creation must not depend on the filtered room list");
assert.match(app,/roomInviteFromHash\(\)/,
  "secret-room invitation links must continue through the signed invite resolver");

const dmDeleteStart=server.indexOf('app.delete("/api/dm/messages/:messageId"');
const dmDeleteEnd=server.indexOf('app.post(\n  "/api/dm/:id/read"',dmDeleteStart);
assert.ok(dmDeleteStart>=0&&dmDeleteEnd>dmDeleteStart,"private-message deletion route must exist");
const dmDeleteRoute=server.slice(dmDeleteStart,dmDeleteEnd);
assert.match(dmDeleteRoute,/featureAllowed\("private_messages"\)/,
  "private-message deletion must honor the private-message permission");
assert.match(dmDeleteRoute,/WHERE id=\$1 AND sender_id=\$2/,
  "private-message deletion must be limited to the original sender");
assert.match(dmDeleteRoute,/data->'deleted' IS DISTINCT FROM 'true'::jsonb/,
  "private-message deletion must not run repeatedly against an existing tombstone");
assert.match(dmDeleteRoute,/path\.basename\(fileName\)===fileName[\s\S]*fs\.promises\.unlink\(filePath\)/,
  "deleting a private message must safely remove its uploaded attachment");
assert.match(dmDeleteRoute,/deletedAt[\s\S]*dm-updated/,
  "private-message deletion must persist a tombstone and sync it to both participants");
assert.match(app,/const deleteAction=String\(message\.from\)===String\(state\.user\?\.id\)&&!message\.deleted/,
  "the private-message delete button must only render for the sender's active message");
assert.match(app,/data-dm-delete/,
  "the private conversation UI must expose a delete control");
assert.match(app,/Delete this private message for both participants/,
  "deleting a private message must require user confirmation");
assert.match(app,/state\.socket\.on\("dm-updated"/,
  "deleted private messages must synchronize across active sessions");

assert.match(database,/ALTER TABLE wall_posts ADD COLUMN IF NOT EXISTS expires_at/,
  "Shadow Feed expiry must use a safe additive migration");
assert.match(database,/ALTER TABLE wall_posts ADD COLUMN IF NOT EXISTS featured/,
  "Shadow Feed feature flags must use a safe additive migration");
assert.match(database,/CREATE TABLE IF NOT EXISTS wall_post_saves/,
  "saved feed posts must have durable per-user storage");
assert.match(indexHtml,/id="wallSavedToggle"[\s\S]*id="wallFriendsToggle"/,
  "Shadow Feed must expose Saved posts and Friends activity controls");
assert.match(app,/wallShowingSaved\?[\s\S]*\/api\/wall\/saved[\s\S]*wallShowingFriends\?[\s\S]*\/api\/wall\/friends/,
  "Shadow Feed controls must load the matching server feeds");
assert.match(app,/expiresInHours/,
  "Shadow Feed posting must submit the selected expiry");
const friendsFeedStart=server.indexOf("app.get('/api/wall/friends'");
const friendsFeedEnd=server.indexOf("app.post('/api/wall/:id/save'",friendsFeedStart);
assert.ok(friendsFeedStart>=0&&friendsFeedEnd>friendsFeedStart,"accepted-friends feed route must exist");
const friendsFeedRoute=server.slice(friendsFeedStart,friendsFeedEnd);
assert.match(server,/function acceptedWallFriendIds\(userId\)[\s\S]*?status\|\|''\)\.toUpperCase\(\)==='ACCEPTED'/,
  "Friends Activity must derive its feed recipients from accepted friendships");
assert.match(friendsFeedRoute,/acceptedWallFriendIds\(userId\)/,
  "Friends Activity must use the accepted-friends helper");
assert.match(friendsFeedRoute,/w\.user_id=ANY\(\$1::int\[\]\)/,
  "Friends Activity must query only accepted friends' posts");
assert.match(server,/Your rank cannot create wall posts/,
  "Shadow Feed additions must preserve existing post-creation authorization");

console.log("Room history, private-room access, invitations, private-message deletion, Shadow Feed, Friends Activity, bootstrap privacy, capacity, and slow-mode regression checks passed.");


const mediaValidation = fs.readFileSync("media-validation.js", "utf8");
assert.match(server, /auth_token_version=auth_token_version\+1/,
  "logout and password changes must revoke older signed tokens");
assert.match(server, /SELECT auth_token_version FROM users WHERE id=\$1/,
  "API and Socket.IO authentication must verify token versions against PostgreSQL");
assert.match(server, /req\.session\.authTokenVersion=u\.authTokenVersion/,
  "cookie-session logins must carry the same revocation version as signed tokens");
assert.match(server, /socket\.use\(\(packet,next\)=>[\s\S]*authVersionCheckedAt/,
  "already-connected Socket.IO clients must revalidate account-wide token revocation");

const developerLookupStart=server.indexOf('app.get("/api/developer/network-security/lookup"');
const developerLookupEnd=server.indexOf("\n});",developerLookupStart);
assert.ok(developerLookupStart>=0&&developerLookupEnd>developerLookupStart,"Developer IP lookup route must exist");
const developerLookupRoute=server.slice(developerLookupStart,developerLookupEnd);
assert.ok(developerLookupRoute.includes("riskScore:Math.min(100"),"Developer IP lookup must return a local risk score");
assert.ok(developerLookupRoute.includes("riskSignals:signals"),"Developer IP lookup must return explanatory risk signals");
assert.ok(developerLookupRoute.includes("network.vpnDetected"),"Developer IP lookup must include VPN/proxy signals when available");
assert.equal(server.split('app.get("/api/developer/network-security/lookup"').length-1,1,"Developer IP lookup must have one active route handler");
assert.equal(server.split('app.post("/api/me/profile-music"').length-1,1,"Profile music upload must have one active route handler");
for(const handler of ["closeMessageMenus","positionMessageMenu","toggleNotificationDropdown","showPersistentWarning","acknowledgePersistentWarning","showKickLock","showBanLock"]){assert.equal(activeClient.split("function "+handler+"(").length-1,1,"Frontend handler "+handler+" must have one implementation");}

assert.match(server, /const safeInlineMime=/,
  "legacy active-content uploads must never be served inline");
assert.match(server, /loginThrottleWait\(req,loginUsername\)[\s\S]*recordLoginFailure\(req,loginUsername\)/,
  "failed login attempts must be throttled by account and network");
assert.match(server, /validateMediaFile\(\{\.\.\.req\.file,buffer:uploadBytes\}\)/,
  "uploaded files must be validated from their bytes before persistence");
assert.match(server, /Private-message attachments must be image or audio files/,
  "private-message attachments must use the safe media allowlist");
assert.doesNotMatch(server, /social_confessions|social_confession_|social_scrapbooks|social_scrapbook_|\/api\/confessions|\/api\/social\/scrapbooks/i,
  "retired Scrapbook and Confessions backend code must be removed");
assert.doesNotMatch(indexHtml, /social-features\.(?:js|css)/i,
  "retired Scrapbook and Confessions assets must not be loaded by the site");
assert.ok(!fs.existsSync("social-features.js")&&!fs.existsSync("public/social-features.js")&&!fs.existsSync("public/social-features.css"),
  "retired Scrapbook and Confessions source assets must be deleted");
assert.doesNotMatch(server, /media-vault|personal_media_vault|\/api\/media-vault/i,
  "Personal Media Vault routes, schema, and module wiring must be removed");
assert.ok(!fs.existsSync("media-vault.js"),
  "the retired Personal Media Vault module must be deleted");
assert.match(database, /rejectUnauthorized:\s*true/,
  "PostgreSQL TLS certificate verification must be enabled");
assert.match(database, /const privateHost =/,
  "private Render Postgres hosts must use the private network without invalid self-signed TLS verification");
assert.ok(database.includes("notifications_user_created_idx")&&database.includes("notifications_user_unread_created_idx"),"notification inbox queries must have user/unread indexes");
assert.ok(database.includes("private_messages_receiver_unread_idx"),"unread private-message counts must have a receiver index");
assert.ok(database.includes("admin_logs_created_idx")&&database.includes("reports_created_idx"),"moderation queues and audit logs must have time indexes");
assert.ok(database.includes("wall_comments_post_created_idx")&&database.includes("wall_post_reactions_post_emoji_idx"),"social-feed comment and reaction queries must have supporting indexes");
assert.match(mediaValidation, /detectMediaMime[\s\S]*validateMediaFile/,
  "upload validation must inspect actual file signatures");
assert.doesNotMatch(mediaValidation, /image\/svg\+xml|image\/svg/,
  "SVG must not be included in accepted uploaded media");

assert.ok(indexHtml.includes('id="onlineUsers"') && !activeClient.includes('$("userSearch").oninput'),
  "the retired Users search binding must not crash startup when the People panel is used");
assert.match(activeClient,/if\(state\.view==="users"\)[\s\S]*?renderOnline\("all"\)/,
  "Find People navigation must open the current People panel");
assert.match(activeClient,/const requestPremiumButton=mcGetById\(['"]requestPremium['"]\);if\(requestPremiumButton\)/,
  "rank-restricted shop views must not dereference a missing Premium request button");
console.log("Session revocation, upload validation, TLS and social privacy checks passed.");

assert.ok(server.includes('app.get("/healthz",(req,res)=>res.status(200).json({ok:true}));'), "Railway health checks must use a lightweight liveness endpoint");

const clientIpStart=server.indexOf("function clientIp(req){");
const clientIpEnd=server.indexOf("\nfunction loginThrottleKeys",clientIpStart);
assert.ok(clientIpStart>=0&&clientIpEnd>clientIpStart,"client IP resolver must exist");
const clientIpSource=server.slice(clientIpStart,clientIpEnd);
assert.ok(clientIpSource.includes("net.isIP"),"client IPs must be syntactically validated");
assert.ok(clientIpSource.includes('req.headers["x-real-ip"]'),"Railway edge X-Real-IP must be the trusted public client address");
assert.ok(clientIpSource.includes("req.socket?.remoteAddress"),"resolver must fall back to the socket peer when no verified edge IP exists");
assert.ok(!clientIpSource.includes("x-forwarded-for")&&!clientIpSource.includes("cf-connecting-ip")&&!clientIpSource.includes("req.ip"),"resolver must not trust raw forwarded-IP headers");

const developerNetworkHandlerIds=["devIpRuleForm","devIpRulesList","devNetworkPolicyForm","devNetworkAccountForm","devIpLookupForm"];
for(const id of developerNetworkHandlerIds){
  const singleQuoteNeedle="mcGetById('"+id+"')?.addEventListener(";
  const doubleQuoteNeedle='mcGetById("'+id+'")?.addEventListener(';
  const listenerCount=[singleQuoteNeedle,doubleQuoteNeedle].reduce((total,needle)=>total+(activeClient.split(needle).length-1),0);
  assert.equal(listenerCount,1,"Developer network control "+id+" must have exactly one event handler");
}


// Audit-history API must enforce its dedicated configurable grant.
const auditHistoryStart=server.indexOf('app.get("/api/staff/system-center/audit"');
assert.ok(auditHistoryStart>=0,"staff audit-history route must exist");
const auditHistoryRoute=server.slice(auditHistoryStart,auditHistoryStart+500);
assert.ok(auditHistoryRoute.includes('hasRank(actor,"ADMIN")'),
  "staff audit-history must retain its Admin minimum rank");
assert.ok(auditHistoryRoute.includes('featureGrantAllowed(actor,"audit_log_access")'),
  "staff audit-history must enforce audit_log_access");
console.log("Dedicated audit-log access grant check passed.");


// Room-message Gold rewards must use an atomic, bounded database increment.
const roomRewardStart=server.indexOf("const goldReward=Math.max(0,Math.floor(Number(db.settings.goldPerMessage");
const roomRewardEnd=server.indexOf("// Push is best-effort",roomRewardStart);
assert.ok(roomRewardStart>=0&&roomRewardEnd>roomRewardStart,"room-message reward persistence must exist");
const roomRewardSource=server.slice(roomRewardStart,roomRewardEnd);
assert.ok(roomRewardSource.includes("gold=LEAST(2147483647::bigint,GREATEST(0,wallet.old_gold::bigint)+$2)::int"),"room-message Gold rewards must increment the PostgreSQL balance atomically with a safe upper bound");
assert.ok(roomRewardSource.includes("RETURNING u.gold"),"room-message reward persistence must return the authoritative balance");
assert.ok(!roomRewardSource.includes("SET gold=$2"),"room-message rewards must never overwrite a newer wallet balance from stale memory");
assert.ok(roomRewardSource.includes("u.gold=Number(progressResult.rows[0].gold||0)"),"the in-memory Gold balance must update only from the committed database balance");


// GIF sends must charge and persist their message in one transaction.
const gifSendStart=server.indexOf("app.post('/api/rooms/:id/gif'");
const gifSendNext=server.indexOf("app.post('/api/rooms/:id/youtube'",gifSendStart);
assert.ok(gifSendStart>=0&&gifSendNext>gifSendStart,"GIF send route must exist");
const gifSendSource=server.slice(gifSendStart,gifSendNext);
assert.ok(gifSendSource.includes("await client.query('BEGIN')"),"GIF charge and message insert must share a transaction");
assert.ok(gifSendSource.includes("UPDATE users SET gold=COALESCE(gold,0)-$1 WHERE id=$2 AND COALESCE(gold,0)>=$1 RETURNING gold"),"GIF sends must debit atomically only when sufficient");
assert.ok(gifSendSource.includes("await client.query('COMMIT')"),"GIF sends must commit only after message persistence");
assert.ok(gifSendSource.includes("Your Gold was not charged"),"GIF failures must explain that the charge was rolled back");
assert.ok(gifSendSource.indexOf("u.gold=updatedGold")>gifSendSource.indexOf("await client.query('COMMIT')"),"cached Gold must update only after commit");

// Verified rank purchases must serialize balance checks, debit, and ledger writes.
const verifiedPurchaseStart=server.indexOf("app.post(['/api/shop/verified','/api/shop/vip']");
const verifiedPurchaseEnd=server.indexOf("app.get('/api/bots'",verifiedPurchaseStart);
assert.ok(verifiedPurchaseStart>=0&&verifiedPurchaseEnd>verifiedPurchaseStart,"Verified purchase endpoint must exist");
const verifiedPurchaseRoute=server.slice(verifiedPurchaseStart,verifiedPurchaseEnd);
assert.ok(verifiedPurchaseRoute.includes('await client.query("BEGIN")'),"Verified purchases must use a transaction");
assert.ok(verifiedPurchaseRoute.includes("SELECT id,username,rank,gold FROM users WHERE id=$1 FOR UPDATE"),"Verified purchases must lock the account row");
assert.ok(verifiedPurchaseRoute.includes("gold_ledger"),"Verified purchases must write the Gold ledger");
assert.ok(verifiedPurchaseRoute.includes('await client.query("COMMIT")'),"Verified purchase and ledger must commit together");
assert.ok(verifiedPurchaseRoute.includes("u.gold=balance;u.rank=\"VERIFIED\""),"cached rank and balance must update after commit");


// Routine user snapshots must never overwrite authoritative wallet balances.
assert.ok(database.includes("UPDATE users AS u SET username=x.username,password=x.password,rank=x.rank,xp=x.xp"),"profile snapshots must update profile fields");
const snapshotStart=database.indexOf("UPDATE users AS u SET ");
const snapshotEnd=database.indexOf("WHERE u.id=x.id",snapshotStart);
const snapshotSql=database.slice(snapshotStart,snapshotEnd);
assert.ok(snapshotStart>=0&&snapshotEnd>snapshotStart&&!snapshotSql.includes("gold=x.gold")&&!snapshotSql.includes("diamonds=x.diamonds"),"routine snapshots must not update Gold or Diamond columns");


// Wallet-changing routes must serialize updates and write ledger entries atomically.
const abrStart=server.indexOf('if(canonicalCommand==="abrakadabra"){');
const abrEnd=server.indexOf('if(canonicalCommand==="bank"){',abrStart);
const abrSource=server.slice(abrStart,abrEnd);
assert.ok(abrSource.includes("SELECT gold FROM users WHERE id=$1 FOR UPDATE")&&abrSource.includes("'ABRAKADABRA'"),"Abrakadabra must lock and ledger its wallet update");
assert.ok(abrSource.includes("Math.min(1000000,Math.floor(Number(locked.rows[0].gold)||0))"),"Abrakadabra must preserve its existing 1,000,000 Gold cap");
const dailyStart=server.indexOf("app.post('/api/daily/claim'");
const dailyEnd=server.indexOf("app.post('/api/wallet/reward'",dailyStart);
const dailySource=server.slice(dailyStart,dailyEnd);
assert.ok(dailySource.includes("2147483647-$1")&&dailySource.includes("'DAILY_REWARD'"),"daily rewards must cap Gold and write the ledger atomically");
const ownerGoldStart=server.indexOf('app.patch(\n  "/api/owner/user/:id/gold"');
const ownerGoldEnd=server.indexOf("app.patch('/api/owner/user/:id/diamonds'",ownerGoldStart);
const ownerGoldSource=server.slice(ownerGoldStart,ownerGoldEnd);
assert.ok(ownerGoldSource.includes("SELECT gold FROM users WHERE id=$1 FOR UPDATE")&&ownerGoldSource.includes("'OWNER_EDIT'"),"Owner Gold edits must lock and ledger balance changes");
const ownerDiaStart=server.indexOf("app.patch('/api/owner/user/:id/diamonds'");
const ownerDiaEnd=server.indexOf("app.patch('/api/owner/user/:id/progress'",ownerDiaStart);
assert.ok(server.slice(ownerDiaStart,ownerDiaEnd).includes("'ADMIN_BALANCE_SET'"),"Owner Diamond edits must record balance history");
const giftStart=server.indexOf("app.post('/api/users/:id/gifts'");
const giftEnd=server.indexOf("app.patch('/api/users/me/gift-visibility'",giftStart);
const giftSource=server.slice(giftStart,giftEnd);
assert.ok(giftSource.includes("PROFILE_GIFT")&&giftSource.includes("RETURNING gold"),"Profile gifts must debit Gold and ledger it atomically");
const rewardStart=server.indexOf("const goldReward=Math.max(0,Math.floor(Number(db.settings.goldPerMessage");
const rewardEnd=server.indexOf("// Push is best-effort",rewardStart);
const rewardSource=server.slice(rewardStart,rewardEnd);
assert.ok(rewardSource.includes("MESSAGE_REWARD")&&rewardSource.includes('await rewardClient.query("COMMIT")'),"Room-message rewards must ledger the capped Gold credit in their transaction");


// Direct Gold gifts must lock both accounts, cap recipient balance, and ledger both sides.
const directGoldGiftThrottleCheckStart=server.indexOf('app.post(\n  "/api/gold/gift"');
const directGoldGiftThrottleCheckEnd=server.indexOf("// Passive gold collection",directGoldGiftThrottleCheckStart);
const goldGiftSource=server.slice(directGoldGiftThrottleCheckStart,directGoldGiftThrottleCheckEnd);
assert.ok(goldGiftSource.includes("ORDER BY id FOR UPDATE"),"Gold gifts must lock both accounts in a stable order");
assert.ok(goldGiftSource.includes("2147483647-$1"),"Gold gifts must prevent recipient integer overflow");
assert.ok(goldGiftSource.includes("GOLD_GIFT_SENT")&&goldGiftSource.includes("GOLD_GIFT_RECEIVED"),"Gold gifts must ledger both sides of the transfer");


// Gold sharing must enforce the configured grant on both entry points, and history must read durable ledger rows.
const goldHistoryStart=server.indexOf('app.get("/api/gold/history"');
const goldHistoryEnd=server.indexOf('app.post(\n  "/api/gold/gift"',goldHistoryStart);
const goldHistorySource=server.slice(goldHistoryStart,goldHistoryEnd);
assert.ok(goldHistorySource.includes("FROM gold_ledger")&&goldHistorySource.includes("WHERE user_id=$1"),"Gold history must load persisted ledger rows for the signed-in user");
const goldGiftStart=server.indexOf('app.post(\n  "/api/gold/gift"');
const goldGiftEnd=server.indexOf("// Passive gold collection",goldGiftStart);
const directGoldGiftSource=server.slice(goldGiftStart,goldGiftEnd);
assert.ok(directGoldGiftSource.includes('featureAllowed("share_gold")'),"direct Gold gifts must enforce the configured share_gold grant");
const walletShareStart=server.indexOf("async function walletTransferHandler(req,res){");
const walletShareEnd=server.indexOf("app.post('/api/users/:id/wallet/share'",walletShareStart);
const walletShareSource=server.slice(walletShareStart,walletShareEnd);
assert.ok(walletShareSource.includes("currency==='GOLD'&&!featureGrantAllowed(u,'share_gold')"),"Gold wallet transfers must enforce the configured share_gold grant");
console.log("Gold sharing permission and durable history regression checks passed.");

// Currency sharing must cap recipient balances and write Gold ledger history.
const walletTransferStart=server.indexOf("async function walletTransferHandler(req,res){");
const walletTransferEnd=server.indexOf("app.post('/api/users/:id/wallet/share'",walletTransferStart);
const walletTransferSource=server.slice(walletTransferStart,walletTransferEnd);
assert.ok(walletTransferSource.includes("const maxBalance=currency==='DIAMONDS'?'9223372036854775807':'2147483647'"),"wallet transfers must enforce currency-specific storage limits");
assert.ok(walletTransferSource.includes("WALLET_TRANSFER_SENT")&&walletTransferSource.includes("WALLET_TRANSFER_RECEIVED"),"Gold wallet transfers must ledger both sides");


// Diamond Store credits must guard the BIGINT balance limit.
assert.ok(diamondStore.includes("COALESCE(diamonds,0)<=9223372036854775807-$1"),"Diamond Store credits must reject overflow before granting Diamonds");


// Staff wallet rewards must reject balance overflow and ledger Gold credits.
const staffRewardStart=server.indexOf("app.post('/api/wallet/reward'");
const staffRewardEnd=server.indexOf("app.get('/api/account/export'",staffRewardStart);
const staffRewardSource=server.slice(staffRewardStart,staffRewardEnd);
assert.ok(staffRewardSource.includes("const maxBalance=currency==='GOLD'?'2147483647':'9223372036854775807'"),"staff rewards must apply the correct wallet storage limit");
assert.ok(staffRewardSource.includes("gold_ledger")&&staffRewardSource.includes("STAFF_REWARD"),"staff Gold rewards must write the ledger in the same transaction");


// Moderation endpoints must reject unknown actions and map revoke-mute to can_mute.
const moderationStart=server.indexOf('app.post(\n  "/api/moderation/:action"');
const moderationEnd=server.indexOf("\\napp.",moderationStart);
const moderationSource=server.slice(moderationStart,moderationEnd);
assert.ok(moderationSource.includes('String(req.params.action||"").toUpperCase()'),"moderation action parsing must fail safely for missing values");
assert.ok(moderationSource.includes('REVOKE_MUTE:"can_mute"'),"REVOKE_MUTE must require the can_mute grant");
assert.ok(moderationSource.includes('hasOwnProperty.call(moderationPermissions,action)'),"unknown moderation actions must be rejected before target lookup");


// IP inspection APIs must honor their dedicated configurable feature grants.
assert.ok(server.includes('app.get("/api/staff/ip-inspection/users",auth,async(req,res)=>{'),"IP inspection user lookup route must exist");
const ipUsersStart=server.indexOf('app.get("/api/staff/ip-inspection/users"');
assert.ok(server.slice(ipUsersStart,ipUsersStart+500).includes('featureGrantAllowed(actor,"inspect_ip_details")'),"IP inspection user lookup must enforce inspect_ip_details");
const ipDetailsStart=server.indexOf('app.get("/api/staff/ip-inspection",auth,async(req,res)=>{');
assert.ok(ipDetailsStart>=0&&server.slice(ipDetailsStart,ipDetailsStart+500).includes('featureGrantAllowed(actor,"inspect_ip_details")'),"IP history inspection must enforce inspect_ip_details");
const similarIpStart=server.indexOf("app.get('/api/staff/user/:id/ip-insights'");
assert.ok(similarIpStart>=0&&server.slice(similarIpStart,similarIpStart+700).includes("featureGrantAllowed(actor,'inspect_similar_ips')"),"similar-IP insights must enforce inspect_similar_ips");
assert.ok(server.slice(similarIpStart,similarIpStart+700).includes("canAccessStaffTarget(actor,target)"),"similar-IP insights must retain protected-target hierarchy checks");

 
// Dedicated feature grants must gate the matching staff actions.
const staffDeleteStart=server.indexOf('app.delete("/api/staff/users/:id"');
assert.ok(staffDeleteStart>=0,"staff account deletion route must exist");
const staffDeleteRoute=server.slice(staffDeleteStart,staffDeleteStart+1200);
assert.ok(staffDeleteRoute.includes('featureGrantAllowed(actor,"delete_accounts")'),"staff account deletion must enforce delete_accounts");
assert.ok(!staffDeleteRoute.includes("rankOrder.COOWNER")&&staffDeleteRoute.includes("canAccessStaffTarget(actor,target)"),"account deletion must rely on the configured rank grant while retaining protected-target hierarchy");
assert.ok(!server.includes("feature-blocks")&&!server.includes("/api/owner/user/:id/feature-grants"),"individual-account feature permission routes must be removed");
assert.ok(!server.includes("userFeatureGrant")&&!server.includes("isUserFeatureBlocked")&&!server.includes("userFeatureGrants")&&server.includes("delete db.settings.user_feature_blocks"),"server authorization must not contain account-specific feature overrides and must retire old blocks");
assert.ok(!database.includes("CREATE TABLE IF NOT EXISTS feature_grants")&&!database.includes("SELECT user_id,feature_name,granted"),"database must not create or load individual-account feature grants");
assert.ok(database.includes("DROP TABLE IF EXISTS feature_grants"),"legacy individual-account feature grants must be retired from the database");
assert.ok(server.includes("manage_mutes")&&server.includes("manage_kicks")&&server.includes("manage_bans")&&server.includes("manage_warnings"),"moderation actions must use configured rank features");
assert.ok(server.includes("app.post('/api/staff/system-notifications',auth,featureAllowed('system_notifications'),"),"system notifications must use system_notifications");
for(const route of ["app.get('/api/staff/applications',auth,featureAllowed('staff_application_review'),","app.post('/api/staff/applications/:id/reject',auth,featureAllowed('staff_application_review'),","app.post('/api/staff/applications/:id/grant',auth,featureAllowed('staff_application_review'),"])assert.ok(server.includes(route),"staff application review routes must use the dedicated grant");
for(const [route,grant] of [['app.post("/api/staff/reports/:id/assign",auth,featureAllowed("report_assign"),','report_assign'],['app.post("/api/staff/reports/:id/resolve",auth,featureAllowed("report_resolve"),','report_resolve']])assert.ok(server.includes(route),"report action must enforce "+grant);
const ownerFeatureGrantStart=server.indexOf("app.put('/api/owner/feature-grants'");
const ownerFeatureGrantEnd=server.indexOf("\n});",ownerFeatureGrantStart);
assert.ok(ownerFeatureGrantStart>=0&&ownerFeatureGrantEnd>ownerFeatureGrantStart,"bulk owner feature-grant route must exist");
const ownerFeatureGrantRoute=server.slice(ownerFeatureGrantStart,ownerFeatureGrantEnd);
assert.match(ownerFeatureGrantRoute,/const staged=\{\.\.\.db\.settings\.feature_grants\}/,"bulk feature grants must stage changes separately");
assert.match(ownerFeatureGrantRoute,/staged\[key\]=\[\.\.\.new Set\(selected\)\]/,"rank-list updates must modify staged grants");
assert.match(ownerFeatureGrantRoute,/JSON\.stringify\(staged\)[\s\S]*?db\.settings\.feature_grants=staged/,"live grants update only after successful database write");
assert.doesNotMatch(ownerFeatureGrantRoute,/db\.settings\.feature_grants\[key\]=/,"invalid later entries must not leave partial permission changes active");
const wallStart=server.indexOf("app.patch('/api/owner/feature-permissions/:key'");
const wallEnd=server.indexOf("\n});",wallStart);
assert.ok(wallStart>=0&&wallEnd>wallStart,"owner feature-permission route must exist");
assert.match(server.slice(wallStart,wallEnd),/stagedFeatureGrants=\{\.\.\.\(db\.settings\.feature_grants\|\|\{\}\)\}/,"wall-posting grant changes must be staged");
assert.match(server.slice(wallStart,wallEnd),/JSON\.stringify\(stagedFeatureGrants\)[\s\S]*?db\.settings\.feature_grants=stagedFeatureGrants/,"wall-posting grants update live state only after persistence");
const ownerSettingsStart=server.indexOf("app.post('/api/settings/save',ownerOnly");
const ownerSettingsEnd=server.indexOf("\n});",ownerSettingsStart);
assert.ok(ownerSettingsStart>=0&&ownerSettingsEnd>ownerSettingsStart,"owner settings save route must exist");
const ownerSettingsRoute=server.slice(ownerSettingsStart,ownerSettingsEnd);
assert.match(ownerSettingsRoute,/const stagedFeatureGrants=\{\.\.\.db\.settings\.feature_grants\}/,"settings save must stage feature grants");
assert.match(ownerSettingsRoute,/JSON\.stringify\(stagedFeatureGrants\)[\s\S]*?db\.settings\.feature_grants=stagedFeatureGrants/,"settings save must publish feature grants only after persistence");
console.log("Dedicated staff feature-grant and atomic bulk-update checks passed.");

 
const privateReportStart=server.indexOf('app.post("/api/report",auth,async(req,res)=>{');
const privateReportEnd=server.indexOf('app.get("/api/staff/reports/:id/private-messages"',privateReportStart);
assert.ok(privateReportStart>=0&&privateReportEnd>privateReportStart,"private-message report route must exist");
const privateReportRoute=server.slice(privateReportStart,privateReportEnd);
assert.match(privateReportRoute,/String\(reporter\.id\)!==String\(convo\.id\)/,"private-message reports must come from a conversation participant");
assert.match(privateReportRoute,/String\(reported\.id\)===String\(convo\.id\)/,"private-message reports must identify the other participant");

 
// Gold gifting must accept only whole amounts and enforce a per-sender hourly cap.
const directGoldGiftRateLimitValidationRouteStart=server.indexOf('app.post(\n  "/api/gold/gift"');
const directGoldGiftRateLimitValidationRouteEnd=server.indexOf("\n// Passive gold collection",directGoldGiftRateLimitValidationRouteStart);
assert.ok(directGoldGiftRateLimitValidationRouteStart>=0&&directGoldGiftRateLimitValidationRouteEnd>directGoldGiftRateLimitValidationRouteStart,"Gold gift route must exist");
const directGoldGiftRateLimitValidationRouteSource=server.slice(directGoldGiftRateLimitValidationRouteStart,directGoldGiftRateLimitValidationRouteEnd);
assert.match(directGoldGiftRateLimitValidationRouteSource,/const amount=Number\(req\.body\.amount\)[\s\S]*Number\.isSafeInteger\(amount\)/,"Gold gifts must reject fractional amounts");
assert.match(directGoldGiftRateLimitValidationRouteSource,/wallet_transactions WHERE sender_id=\$1 AND currency='GOLD' AND type='TRANSFER' AND note='Gold gift'[\s\S]*INTERVAL '1 hour'/,"Gold gifts must enforce a rolling hourly sender limit");
assert.match(directGoldGiftRateLimitValidationRouteSource,/recentGifts[\s\S]*>=10[\s\S]*status\(429\)/,"Gold gift limit must reject excess requests");
assert.match(directGoldGiftRateLimitValidationRouteSource,/SELECT id FROM users WHERE id IN \(\$1,\$2\) ORDER BY id FOR UPDATE[\s\S]*recentGifts/,"Gold gift rate-limit checks must run after locking the sender wallet to prevent concurrent bypasses");
assert.match(directGoldGiftRateLimitValidationRouteSource,/INSERT INTO wallet_transactions[\s\S]*INSERT INTO gold_ledger[\s\S]*COMMIT/,"Gold gift transfer and ledger history must remain in one transaction");

 
// Permanent owner identity and staff hierarchy must use the configured owner and normalized shared guard.
const permanentOwnerGoldStart=server.indexOf('"/api/owner/user/:id/gold"');
const permanentOwnerGoldEnd=server.indexOf("app.patch('/api/owner/user/:id/diamonds'",permanentOwnerGoldStart);
assert.ok(permanentOwnerGoldStart>=0&&permanentOwnerGoldEnd>permanentOwnerGoldStart,"owner Gold edit route must exist");
assert.match(server.slice(permanentOwnerGoldStart,permanentOwnerGoldEnd),/v\.username===DEFAULT_OWNER/,"owner Gold edits must protect the configured permanent owner");
const permanentOwnerDiamondStart=server.indexOf("app.patch('/api/owner/user/:id/diamonds'");
const permanentOwnerProgressStart=server.indexOf("app.patch('/api/owner/user/:id/progress'",permanentOwnerDiamondStart);
assert.ok(permanentOwnerDiamondStart>=0&&permanentOwnerProgressStart>permanentOwnerDiamondStart,"owner Diamond edit route must exist");
assert.match(server.slice(permanentOwnerDiamondStart,permanentOwnerProgressStart),/v\.username===DEFAULT_OWNER/,"owner Diamond edits must protect the configured permanent owner");
const permanentOwnerProfileStart=server.indexOf("app.put('/api/profile'");
const permanentOwnerProfileEnd=server.indexOf("\n});",permanentOwnerProfileStart);
assert.match(server.slice(permanentOwnerProfileStart,permanentOwnerProfileEnd),/u\.username===DEFAULT_OWNER && nu!==DEFAULT_OWNER/,"the permanent owner username must remain protected");
const permanentOwnerDeveloperStart=server.indexOf("function developerOnly");
const permanentOwnerDeveloperEnd=server.indexOf("function cleanText",permanentOwnerDeveloperStart);
assert.match(server.slice(permanentOwnerDeveloperStart,permanentOwnerDeveloperEnd),/u\.username!==DEFAULT_OWNER/,"developer-only middleware must use configured owner identity");
const permanentOwnerAccountStart=server.indexOf("app.patch('/api/staff/user/:id/account'");
const permanentOwnerAccountEnd=server.indexOf("app.get('/api/staff/user/:id/note'",permanentOwnerAccountStart);
assert.ok(permanentOwnerAccountStart>=0&&permanentOwnerAccountEnd>permanentOwnerAccountStart,"staff account edit route must exist");
assert.match(server.slice(permanentOwnerAccountStart,permanentOwnerAccountEnd),/canAccessStaffTarget\(actor,target\)/,"staff account edits must use normalized fail-closed hierarchy checks");
const permanentOwnerModifyStart=server.indexOf("function accountModificationAccess");
const permanentOwnerModifyEnd=server.indexOf("app.patch('/api/staff/user/:id/profile'",permanentOwnerModifyStart);
assert.match(server.slice(permanentOwnerModifyStart,permanentOwnerModifyEnd),/canAccessStaffTarget\(actor,target\)/,"staff profile modification must use shared target authorization");
const permanentOwnerIPStart=server.indexOf("app.get('/api/staff/user/:id/ip-insights'");
const permanentOwnerIPEnd=server.indexOf("\n});",permanentOwnerIPStart);
assert.match(server.slice(permanentOwnerIPStart,permanentOwnerIPEnd),/canAccessStaffTarget\(actor,target\)/,"IP insights must retain protected-target authorization");
assert.doesNotMatch(server,/username\s*===\s*['"]Maleficent['"]|username\)\.toLowerCase\(\)===['"]maleficent['"]/,"permanent owner identity must not be hard-coded");

 
// Login and registration must regenerate anonymous sessions before attaching identities.
assert.match(server,/req\.session\.regenerate[\s\S]*?registrationSessionReady[\s\S]*?req\.session\.userId=u\.id/);
assert.match(server,/req\.session\.regenerate[\s\S]*?loginSessionReady[\s\S]*?req\.session\.userId=u\.id/);
assert.match(server,/if\(!loginSessionReady\)return res\.json\(loginResponse\)/);
assert.match(server,/if\(!registrationSessionReady\)return res\.json\(registrationResponse\)/);


const uploadMiddlewareStart=server.indexOf("upload.single=(field)=>");
const uploadMiddlewareEnd=server.indexOf("\nfunction visibleRoomOnlineCount",uploadMiddlewareStart);
assert.ok(uploadMiddlewareStart>=0&&uploadMiddlewareEnd>uploadMiddlewareStart,"central upload middleware must exist");
const uploadMiddlewareSource=server.slice(uploadMiddlewareStart,uploadMiddlewareEnd);
assert.ok(uploadMiddlewareSource.includes('res.once("finish"'),"upload middleware must clean files after the response completes");
assert.ok(uploadMiddlewareSource.includes("res.statusCode>=400"),"rejected uploads must be cleaned up");
assert.ok(uploadMiddlewareSource.includes("discardUploadedMedia(req.file)"),"rejected uploads must remove both stored media and disk copies");

 
const youtubeRouteStart=server.indexOf("app.post('/api/rooms/:id/youtube'");
const youtubeRouteEnd=server.indexOf("\n});",youtubeRouteStart);
assert.ok(youtubeRouteStart>=0&&youtubeRouteEnd>youtubeRouteStart,"YouTube room-send route must exist");
const youtubeRouteSource=server.slice(youtubeRouteStart,youtubeRouteEnd);
assert.ok(youtubeRouteSource.includes("roomRankCanEnter(u,room)"),"YouTube sharing must enforce room rank access");
assert.ok(youtubeRouteSource.includes("u.banned===true"),"banned users must not share YouTube videos");
assert.ok(youtubeRouteSource.includes("u.kickedUntil&&u.kickedUntil>Date.now()"),"temporarily kicked users must not share YouTube videos");
assert.ok(youtubeRouteSource.includes("u.mutedUntil&&u.mutedUntil>Date.now()"),"muted users must not share YouTube videos");

 
const scheduledRouteStart=server.indexOf("app.post('/api/scheduled'");
const scheduledRouteEnd=server.indexOf("\n});",scheduledRouteStart);
assert.ok(scheduledRouteStart>=0&&scheduledRouteEnd>scheduledRouteStart,"scheduled-message route must exist");
const scheduledRouteSource=server.slice(scheduledRouteStart,scheduledRouteEnd);
assert.ok(scheduledRouteSource.includes("verifyRoomJoinToken(req.headers['x-room-join-token']"),"scheduling must require a valid room-join token");
assert.ok(scheduledRouteSource.includes("roomRankCanEnter(u,room)"),"scheduling must enforce room rank access");
assert.ok(scheduledRouteSource.includes("u.mutedUntil"),"muted users must not schedule messages");
assert.ok(scheduledRouteSource.includes("u.banned===true"),"banned users must not schedule messages");
const scheduledDeliveryStart=server.indexOf("setInterval(async()=>{",scheduledRouteEnd);
const scheduledDeliveryEnd=server.indexOf("\n},10000);",scheduledDeliveryStart);
assert.ok(scheduledDeliveryStart>=0&&scheduledDeliveryEnd>scheduledDeliveryStart,"scheduled delivery worker must exist");
const scheduledDeliverySource=server.slice(scheduledDeliveryStart,scheduledDeliveryEnd);
assert.ok(scheduledDeliverySource.includes("sender.mutedUntil"),"scheduled delivery must recheck mute status");
assert.ok(scheduledDeliverySource.includes("roomRankCanEnter(sender,room)"),"scheduled delivery must recheck room rank access");


// DM typing must enforce the same rank-only feature access as private-message APIs.
const dmTypingAccessStart=server.indexOf('socket.on("dm-typing", d=>{');
const dmTypingAccessEnd=server.indexOf("\n    });",dmTypingAccessStart);
assert.ok(dmTypingAccessStart>=0&&dmTypingAccessEnd>dmTypingAccessStart,"DM typing socket handler must exist");
const dmTypingAccessSource=server.slice(dmTypingAccessStart,dmTypingAccessEnd);
assert.ok(dmTypingAccessSource.includes('!featureGrantAllowed(u,"private_messages")'),"DM typing must honor the unified private-message feature grant");



// Explicit untrusted Origin must be rejected for state-changing methods, not only preflight.
assert.match(server,/const safeMethods=\["GET","HEAD","OPTIONS"\][\s\S]*origin&&!ALLOWED_ORIGINS\.has\(origin\)&&!safeMethods\.includes\(req\.method\)[\s\S]*403/);
assert.match(server,/if\(req\.method==="OPTIONS"\)[\s\S]*origin && !ALLOWED_ORIGINS\.has\(origin\)/);

 
// Password changes throttle failed verification, enforce bcrypt's byte limit,
// fail closed for malformed hashes, and retain session/token invalidation.
assert.match(server,/const PASSWORD_CHANGE_WINDOW_MS=15\*60\*1000[\s\S]*PASSWORD_CHANGE_MAX_FAILURES=5[\s\S]*PASSWORD_CHANGE_MAX_KEYS=10000/);
const passwordChangeStart=server.indexOf("app.post('/api/password/change'");
const passwordChangeEnd=server.indexOf("\n});",passwordChangeStart);
assert.ok(passwordChangeStart>=0&&passwordChangeEnd>passwordChangeStart,"password-change route must exist");
const passwordChangeSource=server.slice(passwordChangeStart,passwordChangeEnd);
assert.ok(passwordChangeSource.includes('clientIp(req)'),"password-change throttling must use the trusted client IP helper");
assert.ok(passwordChangeSource.includes('Buffer.byteLength(newPassword,"utf8")>72'),"new passwords must respect bcrypt's 72-byte limit");
assert.ok(passwordChangeSource.includes('Buffer.byteLength(currentPassword,"utf8")<=72'),"oversized bcrypt current-password inputs must fail closed");
assert.ok(passwordChangeSource.includes('catch(error){console.error("Password verification failed:"'),"malformed stored hashes must fail closed");
assert.ok(passwordChangeSource.includes('status(429)'),"password-change attempts must return 429 when throttled");
assert.ok(passwordChangeSource.includes('PASSWORD_CHANGE_MAX_KEYS'),"password-change throttle storage must be bounded");
assert.ok(passwordChangeSource.includes('auth_token_version=auth_token_version+1'),"successful password changes must invalidate auth tokens");
assert.ok(passwordChangeSource.includes('DELETE FROM user_sessions'),"successful password changes must delete sessions");
assert.ok(passwordChangeSource.includes('disconnectSockets(true)'),"successful password changes must disconnect sockets");

// Room menu must HTML-escape the stored room name before rendering.
assert.ok(client.includes('body.innerHTML = \'<div class="room-menu-panel"><h2>\'+esc(roomName)+\' · Room options'),"room menu must escape the stored room name before rendering");

assert.match(server,/viewerCanSeeInvisible\s*=\s*\(target\)=>!!viewer&&staff\(viewer\.rank\)&&canAccessStaffTarget\(viewer,target\)/,
  "invisible users must only be revealed to staff who pass the strict target-rank policy");
assert.doesNotMatch(server,/rankOrder\[target\?\.rank\]\s*\?\?\s*-1/,
  "unknown target ranks must not reveal invisible accounts through fallback rank comparisons");
console.log("Invisible-user visibility rank guard regression checks passed.");
 
const ipInsightsStart=server.indexOf("app.get('/api/staff/user/:id/ip-insights'");
const ipInsightsEnd=server.indexOf("\n});",ipInsightsStart);
assert.ok(ipInsightsStart>=0&&ipInsightsEnd>ipInsightsStart,"staff IP insights endpoint must exist");
assert.match(server.slice(ipInsightsStart,ipInsightsEnd),/!canAccessStaffTarget\(actor,target\)/,
  "staff IP insights must fail closed for unknown or equal/higher-ranked targets");
const profileEmailIndex=server.indexOf("email:(hasRank(u,'MOD')&&canAccessStaffTarget(u,v))");
assert.ok(profileEmailIndex>=0,"profile email disclosure must use centralized strict staff-target access");
console.log("Sensitive staff IP-insights and profile-email rank guard regression checks passed.");

// Staff account-modification endpoints must share the centralized strict hierarchy.
// This prevents rank-order fallback behavior from granting access to equal, higher,
// protected, or unrecognized target ranks.
const accountModificationStart=server.indexOf("function accountModificationAccess(req,res,next)");
const accountModificationEnd=server.indexOf("app.patch('/api/staff/user/:id/profile'",accountModificationStart);
assert.ok(accountModificationStart>=0&&accountModificationEnd>accountModificationStart,"staff profile modification middleware must exist");
const accountModificationSource=server.slice(accountModificationStart,accountModificationEnd);
assert.ok(accountModificationSource.includes("canAccessStaffTarget(actor,target)"),"profile/avatar/banner changes must use strict staff-target access");
assert.doesNotMatch(accountModificationSource,/rankOrder\s*\[\s*target\.rank\s*\]/,"profile modification must not compare raw target rank keys");

const staffPasswordStart=server.indexOf("app.patch('/api/staff/user/:id/password'");
const staffPasswordEnd=server.indexOf("app.get('/api/staff/user/:id/email-history'",staffPasswordStart);
assert.ok(staffPasswordStart>=0&&staffPasswordEnd>staffPasswordStart,"staff password route must exist");
const staffPasswordSource=server.slice(staffPasswordStart,staffPasswordEnd);
assert.ok(staffPasswordSource.includes("canAccessStaffTarget(actor,target)"),"staff password changes must use strict staff-target access");
assert.doesNotMatch(staffPasswordSource,/rankOrder\s*\[\s*target\.rank\s*\]/,"staff password changes must not compare raw target rank keys");

const staffEmailHistoryStart=server.indexOf("app.get('/api/staff/user/:id/email-history'");
const staffEmailStart=server.indexOf("app.patch('/api/staff/user/:id/email'",staffEmailHistoryStart);
const staffRankStart=server.indexOf("app.patch('/api/staff/user/:id/rank'",staffEmailStart);
assert.ok(staffEmailHistoryStart>=0&&staffEmailStart>staffEmailHistoryStart&&staffRankStart>staffEmailStart,"staff email history and update routes must exist");
const staffEmailHistorySource=server.slice(staffEmailHistoryStart,staffEmailStart);
const staffEmailSource=server.slice(staffEmailStart,staffRankStart);
assert.ok(staffEmailHistorySource.includes("canAccessStaffTarget(actor,target)"),"staff email-history reads must use strict staff-target access");
assert.ok(staffEmailSource.includes("canAccessStaffTarget(actor,target)"),"staff email changes must use strict staff-target access");
assert.doesNotMatch(staffEmailHistorySource+staffEmailSource,/rankOrder\s*\[\s*target\.rank\s*\]/,"staff email endpoints must not compare raw target rank keys");
console.log("Staff account-modification hierarchy regression checks passed.");


// Public maintenance shutdown codes are throttled per trusted client IP.
const shutdownStart=server.indexOf('app.post("/api/under-construction/disable"');
const shutdownEnd=server.indexOf("\n});",shutdownStart);
assert.ok(shutdownStart>=0&&shutdownEnd>shutdownStart,"public maintenance shutdown endpoint must exist");
const shutdownRoute=server.slice(shutdownStart,shutdownEnd);
assert.ok(shutdownRoute.includes("maintenanceDisableAttempts.get(ip)"),"maintenance shutdown-code attempts must be throttled before expensive verification");
assert.ok(shutdownRoute.includes("attemptState.failures+=1")&&shutdownRoute.includes("attemptState.failures>=5")&&shutdownRoute.includes("15*60*1000"),"five incorrect shutdown codes must trigger a 15-minute cooldown");
assert.ok(shutdownRoute.includes("crypto.timingSafeEqual"),"maintenance shutdown code comparison must remain timing-safe");
assert.ok(shutdownRoute.includes("maintenanceDisableAttempts.delete(ip)"),"successful shutdown-code verification must clear the failed-attempt counter");
assert.ok(server.includes("maintenanceDisableAttempts.size>10000")&&server.includes("lastAttempt"),"maintenance shutdown attempt storage must remain bounded");
console.log("Maintenance shutdown-code throttling regression checks passed.");


// Registration attempts are limited per client IP with bounded in-memory tracking.
const registrationStart=server.indexOf('app.post(\n  "/api/register"');
const registrationEnd=server.indexOf('\n  }\n);',registrationStart);
assert.ok(registrationStart>=0&&registrationEnd>registrationStart,"registration endpoint must exist");
const registrationRoute=server.slice(registrationStart,registrationEnd);
assert.ok(registrationRoute.includes("registrationAttemptsByIp.get(registrationIp)"),"registration endpoint must count attempts by client IP");
assert.ok(registrationRoute.includes("attemptLimit=10")&&registrationRoute.includes("attemptWindow=15*60*1000"),"registration endpoint must enforce ten attempts per 15-minute window");
assert.ok(registrationRoute.includes("res.status(429)")&&registrationRoute.includes("Retry-After"),"registration throttling must return 429 with Retry-After");
assert.ok(registrationRoute.includes("registrationAttemptsByIp.size>5000")&&registrationRoute.includes("while(registrationAttemptsByIp.size>5000)"),"registration attempt tracking must have a hard memory bound");
console.log("Registration attempt throttling regression checks passed.");


// Private-message media retrieval is restricted to authenticated conversation participants.
const uploadStart=server.indexOf('app.get("/uploads/*"');
const uploadEnd=server.indexOf('\n});',uploadStart);
assert.ok(uploadStart>=0&&uploadEnd>uploadStart,"custom upload handler must exist");
const uploadRoute=server.slice(uploadStart,uploadEnd);
assert.ok(uploadRoute.includes("private_messages WHERE data->'attachment'->>'url'=$1"),"upload handler must identify private-message attachments");
assert.ok(uploadRoute.includes("if(!viewer)return res.sendStatus(401)"),"private-message media requires authentication");
assert.ok(uploadRoute.includes("const isParticipant=privateMessageMedia.rows.some"),"private-message media must be limited to sender or receiver");
assert.ok(uploadRoute.includes("if(!isParticipant)return res.sendStatus(404)"),"non-participants must not retrieve private-message media");
assert.ok(uploadRoute.includes("presentedVersion!==Number(version.rows[0].auth_token_version||0)"),"private-message media access must respect revoked authentication versions");
assert.ok(uploadRoute.includes('(privateMedia||isPrivateMessageMedia)?"private, no-store":"public, max-age=31536000, immutable"'),"private-message media must not be stored in shared caches");
console.log("Private-message attachment access regression checks passed.");


// Logout-all revokes signed tokens as well as persisted sessions.
const logoutAllStart=server.indexOf("app.post('/api/security/logout-all'");
const logoutAllEnd=server.indexOf('\n});',logoutAllStart);
assert.ok(logoutAllStart>=0&&logoutAllEnd>logoutAllStart,"logout-all endpoint must exist");
const logoutAllRoute=server.slice(logoutAllStart,logoutAllEnd);
assert.ok(logoutAllRoute.includes("UPDATE users SET auth_token_version=auth_token_version+1"),"logout-all must revoke every previously issued signed token");
assert.ok(logoutAllRoute.includes("DELETE FROM user_sessions WHERE sess->>'userId'=$1"),"logout-all must delete persisted login sessions for the account");
assert.ok(logoutAllRoute.includes('io.in("user:"+u.id).disconnectSockets(true)'),"logout-all must disconnect the account's active sockets");
assert.ok(logoutAllRoute.includes('res.clearCookie("mc_auth"'),"logout-all must clear the current authentication cookie");
assert.ok(logoutAllRoute.includes("return res.status(500)"),"logout-all must report cleanup failures rather than claim success");
console.log("Logout-all credential revocation regression checks passed.");


// Newly registered users must never retain plaintext passwords in server memory.
assert.ok(server.includes("const registrationPasswordHash=await bcrypt.hash(password,10);"),"registration must hash the password once before constructing the user");
assert.ok(server.includes("password:registrationPasswordHash,\n      passwordHash:registrationPasswordHash"),"both in-memory password fields must contain only the hash");
assert.doesNotMatch(server, /password:password,\s*passwordHash:/,"registration must not keep the submitted plaintext password");
console.log("Plaintext registration-password regression checks passed.");


// Native quick-reply credentials are revoked on every account security reset.
const staffPasswordNativeStart=server.indexOf("app.patch('/api/staff/user/:id/password'");
const staffPasswordNativeEnd=server.indexOf('\n});',staffPasswordNativeStart);
const staffPasswordRoute=server.slice(staffPasswordNativeStart,staffPasswordNativeEnd);
assert.ok(staffPasswordRoute.includes("DELETE FROM native_device_tokens WHERE user_id=$1"),"staff password resets must revoke native device credentials");
const selfPasswordStart=server.indexOf("app.post('/api/password/change'");
const selfPasswordEnd=server.indexOf('\n});',selfPasswordStart);
const selfPasswordRoute=server.slice(selfPasswordStart,selfPasswordEnd);
assert.ok(selfPasswordRoute.includes("DELETE FROM native_device_tokens WHERE user_id=$1"),"self-service password changes must revoke native device credentials");
assert.ok(logoutAllRoute.includes("DELETE FROM native_device_tokens WHERE user_id=$1"),"logout-all must revoke native device credentials");
assert.equal(server.split("DELETE FROM native_device_tokens WHERE user_id=$1").length-1,3,"all three account-reset paths must revoke native device credentials");
console.log("Native device credential revocation regression checks passed.");


// Room-password guessing is throttled per user and room with bounded tracking.
assert.ok(server.includes("const roomPasswordAttemptWindows = new Map();"),"room password attempt tracking must exist");
const roomJoinStart=server.indexOf('app.post(\n  "/api/rooms/:id/join"');
const roomJoinEnd=server.indexOf("\n  }\n);",roomJoinStart);
assert.ok(roomJoinStart>=0&&roomJoinEnd>roomJoinStart,"room join endpoint must exist");
const roomJoinSource=server.slice(roomJoinStart,roomJoinEnd);
assert.ok(roomJoinSource.includes('attemptKey=String(u.id)+":"+String(r.id)'),"room password attempts must be isolated per user and room");
assert.ok(roomJoinSource.includes("state.failures.length>=5")&&roomJoinSource.includes("state.blockedUntil=now+15*60*1000"),"five failed room passwords must trigger a 15-minute cooldown");
assert.ok(roomJoinSource.includes('res.set("Retry-After"')&&roomJoinSource.includes("status(429)"),"room password cooldown must return 429 and Retry-After");
assert.ok(roomJoinSource.includes("roomPasswordAttemptWindows.size>10000")&&roomJoinSource.includes("while(roomPasswordAttemptWindows.size>10000)"),"room password attempt tracking must have a hard memory bound");
assert.ok(roomJoinSource.includes("roomPasswordAttemptWindows.delete(attemptKey)"),"successful room entry must clear the user's failed attempts");
console.log("Room-password throttling regression checks passed.");


// Profile and private-message reports share an atomic, persisted per-reporter limit.
const profileReportStart=server.indexOf("app.post('/api/reports'");
const profileReportEnd=server.indexOf('app.post("/api/report"',profileReportStart);
const profileReportRoute=server.slice(profileReportStart,profileReportEnd);
const privateReportRateLimitStart=server.indexOf('app.post("/api/report"');
const privateReportRateLimitEnd=server.indexOf('app.get("/api/staff/reports/:id/private-messages"',privateReportRateLimitStart);
const privateReportRateLimitRoute=server.slice(privateReportRateLimitStart,privateReportRateLimitEnd);
for(const [name,route] of [["profile",profileReportRoute],["private-message",privateReportRateLimitRoute]]){
  assert.ok(route.includes("pg_advisory_xact_lock"),name+" report submissions must serialize rate checks per reporter");
  assert.ok(route.includes("COUNT(*)::int AS count")&&route.includes("INTERVAL '1 hour'"),name+" reports must use a persisted rolling one-hour count");
  assert.ok(route.includes("status(429)")&&route.includes('res.set("Retry-After"'),name+" report limit must return 429 and Retry-After");
  assert.ok(route.includes("client.query(\"COMMIT\")"),name+" report insert must commit only after rate check");
  assert.ok(route.includes("client.release()"),name+" report transaction must release its connection");
}
assert.ok(profileReportRoute.indexOf("pg_advisory_xact_lock")<profileReportRoute.indexOf("INSERT INTO reports"),"profile report limit must be checked before insertion");
assert.ok(privateReportRateLimitRoute.indexOf("pg_advisory_xact_lock")<privateReportRateLimitRoute.indexOf("FROM private_messages"),"private-message report limit must be checked before history lookup");
console.log("Atomic report submission throttling regression checks passed.");


// Web and native private-message sends share a bounded per-account flood limit.
assert.ok(server.includes("const privateMessageSendWindows=new Map();"),"private-message send tracking must exist");
assert.ok(server.includes("windowMs=60*1000,limit=10,maxKeys=10000"),"private-message send limit must be 10 per 60-second window");
assert.ok(server.includes("while(privateMessageSendWindows.size>maxKeys)"),"private-message send tracking must have a hard memory bound");
const nativeSendStart=server.indexOf('app.post("/api/native/dm/reply"');
const nativeSendEnd=server.indexOf('\n});',nativeSendStart);
assert.ok(nativeSendStart>=0&&nativeSendEnd>nativeSendStart,"native private-message reply route must exist");
const nativeSendRoute=server.slice(nativeSendStart,nativeSendEnd);
assert.ok(nativeSendRoute.includes("privateMessageSendRateWait(u.id)"),"native replies must use the shared send limit");
assert.ok(nativeSendRoute.indexOf("privateMessageSendRateWait(u.id)")<nativeSendRoute.indexOf("INSERT INTO private_messages"),"native replies must be limited before insertion");
const webSendStart=server.indexOf('app.post("/api/dm/:id"');
const webSendEnd=server.indexOf('\n});',webSendStart);
assert.ok(webSendStart>=0&&webSendEnd>webSendStart,"web private-message route must exist");
const webSendRoute=server.slice(webSendStart,webSendEnd);
assert.ok(webSendRoute.includes("privateMessageSendRateWait(u.id)"),"web private messages must use the shared send limit");
assert.ok(webSendRoute.includes("if(req.file)await discardUploadedMedia(req.file)"),"throttled web sends must discard an already-uploaded attachment");
assert.ok(webSendRoute.includes("status(429)")&&webSendRoute.includes('res.set("Retry-After"'),"web send throttling must return 429 and Retry-After");
assert.ok(nativeSendRoute.includes("status(429)")&&nativeSendRoute.includes('res.set("Retry-After"'),"native send throttling must return 429 and Retry-After");
assert.equal(server.split("privateMessageSendRateWait(u.id)").length-1,2,"web and native sends must share exactly the same per-account limiter");
console.log("Private-message send throttling regression checks passed.");


// Additional security review: legacy passwords, sockets, media privacy, and PM reports.
assert.ok(server.includes("Upgrade legacy plaintext credentials after successful verification."));
assert.ok(server.includes('bcrypt.hash(passwordInput,10)')&&server.includes('UPDATE users SET password=$1 WHERE id=$2'));
assert.ok(server.includes("const activeUser=findUser(userId);")&&server.includes("activeUser?.banned===true")&&server.includes("under_construction"));
assert.ok(server.includes("networkAccessDecision(socket.request,u)")&&server.includes("construction.enabled===true"));
assert.ok(server.includes("const profilePhotoOwner=(db.users||[]).find"));
assert.ok(server.includes("privacy.photos===false||controls.photosTab===false"));
assert.ok(server.includes('"Cache-Control":(privateMedia||isPrivateMessageMedia)?"private, no-store":"public, max-age=31536000, immutable"'));
assert.ok(server.includes('There are no private messages in this conversation to report.'));
console.log("Additional security review regression assertions passed.");


// Deleted message attachment URLs must not expose retained media through direct uploads.
assert.ok(server.includes("const deletedRoomMedia=await pool.query"));
assert.ok(server.includes("data->'deletedSnapshot'->'attachment'->>'url'=$1"));
assert.ok(server.includes("const deletedPrivateMessageMedia=await pool.query"));
assert.ok(server.includes("'deletedSnapshot',jsonb_build_object('attachment',data->'attachment')"));
assert.ok(server.includes("if(deletedRoomMedia.rowCount)return res.sendStatus(404)"));
assert.ok(server.includes("if(deletedPrivateMessageMedia.rowCount)return res.sendStatus(404)"));
console.log("Deleted message attachment privacy regression checks passed.");


// Profile gallery deletion must persist first and remove media only after a full reference guard.
const profilePhotoDeleteStart=server.indexOf("app.delete('/api/users/:id/profile-photos/:photoId'");
const profilePhotoDeleteEnd=server.indexOf("\n});",profilePhotoDeleteStart);
assert.ok(profilePhotoDeleteStart>=0&&profilePhotoDeleteEnd>profilePhotoDeleteStart,"profile photo deletion route must exist");
const profilePhotoDeleteRoute=server.slice(profilePhotoDeleteStart,profilePhotoDeleteEnd);
assert.ok(profilePhotoDeleteRoute.includes("await persistState(db)"),"profile photo removal must persist before media cleanup");
assert.ok(profilePhotoDeleteRoute.includes("target.profilePhotos.splice(index,0,removed)"),"failed profile persistence must restore the photo");
assert.ok(profilePhotoDeleteRoute.includes("DELETE FROM stored_media sm"),"orphaned profile media should be removed from PostgreSQL");
assert.ok(profilePhotoDeleteRoute.includes("NOT EXISTS(SELECT 1 FROM users u"),"media cleanup must check user/profile references");
assert.ok(profilePhotoDeleteRoute.includes("NOT EXISTS(SELECT 1 FROM room_messages m")&&profilePhotoDeleteRoute.includes("NOT EXISTS(SELECT 1 FROM private_messages m"),"media cleanup must preserve room and PM attachments");
assert.ok(profilePhotoDeleteRoute.includes("NOT EXISTS(SELECT 1 FROM room_clear_evidence e")&&profilePhotoDeleteRoute.includes("NOT EXISTS(SELECT 1 FROM reports r"),"media cleanup must preserve retained evidence and reports");
assert.ok(profilePhotoDeleteRoute.includes("if(cleanup.rowCount)"),"local files may be removed only after the stored media row is deleted");
console.log("Profile photo orphan-media cleanup regression assertions added.");
