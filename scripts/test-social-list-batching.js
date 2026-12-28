const fs=require('node:fs');
const assert=require('node:assert/strict');
const app=fs.readFileSync('public/app.js','utf8');
const server=fs.readFileSync('server.js','utf8');

// The Shadow Feed was intentionally removed. Keep this regression test focused
// on the live social lists instead of requiring its deleted client bundle.
const peopleStart=app.indexOf('async function renderOnline(tab=onlinePanelTab,searchQuery=""){');
const peopleEnd=app.indexOf('\nfunction openOnlinePanelMenu()',peopleStart);
assert.ok(peopleStart>=0&&peopleEnd>peopleStart,'People panel renderer must exist');
const people=app.slice(peopleStart,peopleEnd);
assert.match(people,/window\.__mcPeoplePanelCache/,'People panel must keep a shared cache');
assert.match(people,/const ttl=15000/,'People panel cache must use a short TTL');
assert.match(people,/if\(entry\.promise\)return entry\.promise/,'concurrent tab opens must share an in-flight request');
assert.match(people,/backgroundRefresh\(usersEntry/,'stale user data must render while refreshing in background');
assert.match(people,/backgroundRefresh\(friendsEntry/,'stale friend data must render while refreshing in background');
assert.match(people,/backgroundRefresh\(staffEntry/,'stale room-staff data must render while refreshing in background');
assert.match(people,/if\(wantsFriends\)/,'friend data must load only for the Friends tab');
assert.match(people,/if\(wantsRoomStaff&&roomId\)/,'room staff data must load only when needed');
assert.match(people,/Promise\.all\(jobs\)/,'independent initial list requests must run concurrently');
assert.match(people,/tab==="friends"/,'Friends tab must render from the cached friend list');
assert.match(people,/tab==="roomstaff"/,'Room staff tab must render from the cached room-staff list');

assert.match(server,/app\.get\(\s*"\/api\/friends",\s*auth/,'friends API must remain authenticated');
assert.match(server,/const canManageFriends=featureGrantAllowed\(u,"manage_friends"\)/,'friend list access must use central rank grants');
assert.match(server,/const canManageRequests=featureGrantAllowed\(u,"friend_requests"\)/,'friend request access must use central rank grants');
assert.match(server,/if\(!canManageFriends&&!canManageRequests\)/,'friend API must reject accounts without either relevant grant');
console.log('People panel and Friends list caching regression checks passed.');


// Regression: /api/users must derive Phillip presence from the normalized
// reserved account, not an undefined local variable. Phillip is listed with
// online bots when active and remains eligible for the offline section.
assert.match(server,/\.\.\.\(u\.isPhillipBot\?\{online:!!u\.online\}:\{\}\)/);
assert.match(server,/\.\.\.\(u\.isPhillipBot\?\{isPhillipBot:true\}:\{\}\)/);

assert.match(app,/const visibleOnline=onlinePanelCache\.filter\(user=>!isPeopleBot\(user\)&&user\.online&&!user\.invisible&&String\(user\.activeRoomId\|\|user\.roomId\|\|""\)===roomId\)/,"online People entries must exclude only designated bots and stay scoped to the active room");
assert.match(app,/const visibleOffline=onlinePanelCache\.filter\(user=>!isPeopleBot\(user\)&&!user\.online&&!user\.invisible&&String\(user\.lastRoomId\|\|user\.last_room_id\|\|user\.roomId\|\|""\)===roomId\)/,"offline People entries must exclude only designated bots and stay scoped to their last room");
assert.doesNotMatch(app,/isPeopleBot\s*=\s*user=>[^;]*isPhillipBot/,"Phillip must remain a normal People entry, not a bot");
console.log('Phillip presence and People visibility regression checks passed.');
