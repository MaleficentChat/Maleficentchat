const assert=require("node:assert/strict");
const fs=require("node:fs");
const ranks=require("../public/rank-system.js");
assert.equal(ranks.definitions.length,13);
assert.deepEqual(ranks.definitions.map(x=>x.key),[
  "MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"
]);
for(const [legacy,canonical] of Object.entries({
  USER:"MEMBER",SVIP:"VIP",SUPER_VIP:"VIP",CLASSIC:"MEMBER",ROYAL:"EMERALD",
  MODERATOR:"MOD",SUPERADMIN:"SUPER_ADMIN",COMMISSOR:"ELITE",CHIEF_COMMISSOR:"ELITE",INSTRUCTOR:"GUARDIAN"
}))assert.equal(ranks.normalize(legacy),canonical,legacy);
for(const def of ranks.definitions)assert.equal(ranks.normalize(def.key),def.key);
assert.equal(ranks.normalize("Super Admin"),"SUPER_ADMIN");
assert.equal(ranks.normalize("Chief Commissor"),"ELITE");
assert.equal(ranks.normalize("Co Owner"),"COOWNER");

assert.equal(ranks.labels.EMERALD,"Emerald");
assert.equal(ranks.icons.GUARDIAN,"🪽");
assert.deepEqual(["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].map(key=>ranks.icons[key]),["👤","💎","💠","🌟","💚","🛡️","⚔️","🔥","🔱","🪽","♛","👑","⚒️"]);
assert.equal(ranks.get("EMERALD").type,"exclusive_user");
assert.equal(ranks.isStaff("ELITE"),true);
assert.equal(ranks.isStaff("VERIFIED"),false);
assert.ok(ranks.order.VERIFIED>ranks.order.VIP&&ranks.order.VERIFIED<ranks.order.PREMIUM);
assert.ok(ranks.order.EMERALD>ranks.order.PREMIUM&&ranks.order.EMERALD<ranks.order.MOD);
const server=fs.readFileSync("server.js","utf8");
const client=fs.readFileSync("public/app.js","utf8");
const staffSpace=fs.readFileSync("public/staff-space.js","utf8");
const html=fs.readFileSync("public/index.html","utf8");
assert.doesNotMatch(server,/\bRANK_TIERS\b|REQUESTED_MODE_RANKS|modeRankAllowed|mode_management|REQUESTED_COMMAND_RANKS|commandAllowed\(/,
  "legacy rank-tier, mode, and command permission systems must be removed");
assert.match(server,/const FEATURE_GRANT_CATALOG=/,"the central feature catalogue must exist");
assert.match(server,/const COMMAND_KEYS=\["rose","bread","brain","welcome","punch","punchoff","turn","turnoff","ship","bank","convert","steal","roast","aura","anonymous","abrakadabra","clear"\]/,
  "all chat commands must have central feature keys");
for(const key of ["command_rose","command_bread","command_brain","command_welcome","command_punch","command_punchoff","command_turn","command_turnoff","command_ship","command_bank","command_convert","command_steal","command_roast","command_aura","command_anonymous","command_abrakadabra","command_clear"])
  assert.ok(server.includes('"'+key+'"'),key+" must be configurable in the central feature catalogue");
const ensureStart=server.indexOf("function ensureFeatureGrants(){");
const ensureEnd=server.indexOf("\nfunction featureAllowed(key)",ensureStart);
assert.ok(ensureStart>=0&&ensureEnd>ensureStart,"central feature-grant migration must exist");
const ensure=server.slice(ensureStart,ensureEnd);
assert.match(ensure,/delete db\.settings\.user_feature_blocks/,"legacy account-specific feature blocks must be discarded");
assert.match(ensure,/delete db\.settings\.command_ranks/,"legacy command rank settings must be discarded");
assert.match(ensure,/delete db\.settings\.command_management\[key\]\.ranks/,"command-name settings must not retain rank permissions");
assert.doesNotMatch(ensure,/FEATURE_GRANT_DEFAULTS|REQUESTED_FEATURE_GRANTS|feature_grants\[k\]=/,"feature migration must not seed default rank grants");
const policyUpgradeStart=ensure.indexOf("const featureGrantPolicyUpgrade=Number(db.settings.feature_grant_policy_version");
const policyUpgradeEnd=ensure.indexOf("\n  if(!db.settings.feature_grants",policyUpgradeStart);
assert.ok(policyUpgradeStart>=0&&policyUpgradeEnd>policyUpgradeStart,"policy-version upgrade block must exist");
assert.doesNotMatch(ensure.slice(policyUpgradeStart,policyUpgradeEnd),/feature_grants\s*=\s*\{\}/,"policy upgrades must preserve manually configured rank assignments");
assert.match(ensure,/feature_grant_policy_version=FEATURE_GRANT_POLICY_VERSION/,"policy version must advance without resetting manual grants");
assert.match(ensure,/if\(featureGrantPolicyUpgrade\)save\(\)/,"normalized rank grants must be saved after the policy migration completes");
assert.match(ensure,/FEATURE_GRANT_RANKS\.slice\(minimumIndex\)/,"legacy rank lists must normalize to a single minimum-rank threshold");
const accessStart=server.indexOf("function featureGrantAllowed(u,key){");
const accessEnd=server.indexOf("\napp.get('/api/owner/feature-grants'",accessStart);
assert.ok(accessStart>=0&&accessEnd>accessStart,"single central feature access helper must exist");
const access=server.slice(accessStart,accessEnd);
assert.match(access,/rankSystem\.normalize\(rawRank\)/,"feature access must use the user's current canonical rank");
assert.match(access,/if\(!Object\.prototype\.hasOwnProperty\.call\(rankSystem\.aliases,rawRank\)/,"unknown ranks must fail closed instead of inheriting Member grants");
assert.match(access,/canonicalRankGrantList\(configured\)\.includes\(rankName\)/,"configured rank lists must be the sole feature access authority");
assert.doesNotMatch(access,/userFeatureGrant|isUserFeatureBlocked|DEFAULT_OWNER|DEVELOPER.*return true/,"feature access must not have account overrides or built-in rank bypasses");
assert.match(server,/app\.post\(['"]\/api\/games\/quick['"],auth,featureAllowed\(['"]games_access['"]\)/,"quick games API must enforce the games_access rank grant");
assert.match(server,/app\.get\(['"]\/api\/youtube\/search['"],auth,featureAllowed\(['"]use_youtube['"]\)/,"YouTube search API must enforce the use_youtube rank grant");
assert.match(server,/if\(!featureGrantAllowed\(user,"join_rooms"\)\)/,"room join policy must use only the configured join_rooms rank grant");
assert.match(server,/if\(!featureGrantAllowed\(u,"join_rooms"\)\)/,"room join endpoint must use only the configured join_rooms rank grant");
assert.match(server,/featureGrantAllowed\(u,"command_"\+commandKey\)/,"command execution must use central command grants");
assert.match(server,/featureGrantAllowed\(u,"command_"\+key\)/,"command guide visibility must use central command grants");
for(const [route,grant] of [
  ["/api/users/:id/block","block_users"],
  ["/api/users/:id/block","block_users"],
  ["app.get('/api/users/blocked'","block_users"],
  ['"/api/friends/:id/request"',"friend_requests"],
  ['"/api/friends/:id/accept"',"friend_requests"],
  ['"/api/friends"',"manage_friends"]
]){
  const index=server.indexOf(route);
  assert.ok(index>=0,route+" route must exist");
  assert.ok(server.slice(index,index+700).includes('featureGrantAllowed(u,"'+grant+'")')||server.slice(index,index+700).includes('featureGrantAllowed(u,"friend_requests")'),
    route+" must enforce its configured "+grant+" grant");
}
assert.match(server,/relation\?\.status==="PENDING"&&!featureGrantAllowed\(u,"friend_requests"\)/,"pending friend request removal must require friend_requests");
assert.match(server,/relation\?\.status==="ACCEPTED"&&!featureGrantAllowed\(u,"manage_friends"\)/,"accepted friend removal must require manage_friends");
assert.match(client,/if\(!canFeature\("block_users"\)\)/,"block actions must respect block_users in the client");
assert.match(client,/if\(!canFeature\("manage_friends"\)&&!canFeature\("friend_requests"\)\)/,"friend request dropdown must be hidden when both friend grants are unavailable");
assert.match(client,/const canManageRequests=canFeature\("friend_requests"\)/,"friend request actions must respect the friend_requests grant");
assert.match(client,/if\(!canFeature\("manage_friends"\)&&!canFeature\("friend_requests"\)\)/,"friend request dropdown must respect friend grants");
assert.match(server,/featureGrantAllowed\(u,"ghost_mode"\)|featureGrantAllowed\(u,"dead_mode"\)|featureGrantAllowed\(u,"invisible_mode"\)/,"presence modes must use central feature grants");
assert.match(client,/function canFeature\(key\)/,"client feature visibility helper must exist");
assert.match(staffSpace,/const hasFeatureGrant=key=>\(isFeatureGrantManager&&\["manage_feature_granting","manage_rank_feature_grants"\]\.includes\(key\)\)\|\|\(typeof canFeature==="function"&&canFeature\(key\)\)/,"staff dashboard visibility must use central grants, with only the explicit feature-grant-manager exception");
for(const key of ["view_cleared_room_messages","manage_site_refresh","manage_owner_space","inspect_ip_details","staff_application_review","system_notifications","manage_filter_words","audit_log_access"]){
  assert.ok(staffSpace.includes("'"+key+"'")&&staffSpace.includes("staffFeatureKeys.some(hasFeatureGrant)"),"staff dashboard must include and evaluate the configured "+key+" grant");
}
assert.doesNotMatch(staffSpace,/const canUseAdminPanel=\[|const canHardRefreshSite=staffRankOrder/,"staff dashboard feature visibility must not use hardcoded rank lists");
assert.match(client,/function canAccessStaffTarget\(user\)\{[\s\S]{0,500}if\(!knownRank\(state\.user\.rank\)\|\|!knownRank\(user\.rank\)\)return false/,"unknown ranks must not gain staff-target controls");
assert.doesNotMatch(client,/userFeatureBlocks|userPermissions|feature-blocks|modeRankAllowed|REQUESTED_MODE_RANKS/,"client must not retain account-specific or legacy mode permissions");
assert.match(client,/function applyFeatureVisibility\(\)/,"client feature visibility must be applied");
const visibilityStart=client.indexOf("function applyFeatureVisibility(){");
const visibilityEnd=client.indexOf("\nfunction ",visibilityStart+10);
const visibility=client.slice(visibilityStart,visibilityEnd>visibilityStart?visibilityEnd:visibilityStart+5000);
assert.match(visibility,/split\(","\)[\s\S]*keys\.every\(group=>group\.split\("\|"\)[\s\S]*\.some\(canFeature\)/,"multi-feature controls must require every comma-separated grant while allowing explicit alternatives within a group");
assert.match(html,/id="attach" data-mc-feature="media_access,chat_file_upload"/,"media upload UI must require both media and file-upload grants");
assert.match(html,/id="roomVoiceBtn" data-mc-feature="voice_note,chat_file_upload"/,"voice-note UI must require both voice and file-upload grants");
for(const tag of html.match(/<[^>]*data-mc-feature[^>]*>/g)||[]){
  const attrs=tag.match(/\bdata-mc-feature=/g)||[];
  assert.equal(attrs.length,1,"each feature-controlled HTML element must have exactly one data-mc-feature attribute");
}
assert.match(client,/if\(!canFeature\("private_messages"\)\)return/,"private-message UI must respect central grants");
assert.match(client,/if\(!pmAllowed\)\{[\s\S]{0,180}querySelectorAll\("#drawerSendPM"\)\.forEach\(el=>el\.remove\(\)\)/,"quick profile PM action must be removed when central private-message access is denied");
assert.match(server,/if\(!featureGrantAllowed\(u,"block_users"\)\)/,"block and unblock endpoints must enforce the central block grant");
assert.match(server,/if\(!featureGrantAllowed\(u,"friend_requests"\)\)/,"friend request endpoints must enforce the central request grant");
assert.match(server,/if\(!featureGrantAllowed\(u,"manage_friends"\)/,"friend-management endpoints must enforce the central management grant");
assert.match(server,/api\/daily\/status[\s\S]{0,180}featureGrantAllowed\(current\(req\),"daily_rewards"\)/,"daily reward status must enforce the central daily-rewards grant");
assert.match(server,/api\/daily\/claim[\s\S]{0,180}featureGrantAllowed\(u,"daily_rewards"\)/,"daily reward claims must enforce the central daily-rewards grant");
assert.match(server,/api\/wallet[\s\S]{0,180}featureGrantAllowed\(u,"gold_wallet"\)/,"wallet access must enforce the central wallet grant");
assert.match(server,/api\/gold\/history[\s\S]{0,180}featureGrantAllowed\(u,"gold_transaction_history"\)/,"gold history must enforce the central history grant");
assert.match(server,/api\/gifs\/search[\s\S]{0,180}featureGrantAllowed\(current\(req\),"gif_search"\)/,"GIF search must enforce the central GIF-search grant");
assert.match(server,/api\/shop\/premium\/request[\s\S]{0,180}featureGrantAllowed\(u,"premium_requests"\)/,"Premium request submission must enforce the central Premium-request grant");
assert.match(server,/api\/me\/avatar[\s\S]{0,180}featureGrantAllowed\(current\(req\),"manage_avatar"\)/,"avatar uploads must enforce the central avatar-management grant");
assert.match(server,/api\/me\/avatar[\s\S]{0,700}featureGrantAllowed\(u,"manage_avatar"\)/,"avatar removal must enforce the central avatar-management grant");
assert.match(server,/api\/me\/banner[\s\S]{0,220}featureGrantAllowed\(u,"profile_backgrounds"\)/,"profile background removal must enforce the central background grant");
assert.match(client,/async function acceptFriend\(id\)\{\s*if\(!canFeature\("friend_requests"\)\)/,"accept request UI must respect central grants");
assert.match(client,/function canFeature\(key\)[\s\S]{0,520}hasOwnProperty\.call\(rankSystem\.aliases,rawRank\)/,"unknown ranks must not inherit Member feature visibility");
assert.match(client,/const canManageFeatureGrants = canFeature\("manage_feature_granting"\)/,"Feature Granting visibility must use the central rank grant");
assert.doesNotMatch(client,/accountRanksAreDeveloper|isFeatureGrantManager|manage_feature_granting.{0,100}DEVELOPER/,"Feature Granting must not have a hard-coded Developer bypass");
assert.match(client,/if \(!canFeature\("manage_feature_granting"\)\)/,"Feature Granting click handler must enforce the same central grant");
assert.match(server,/function featureGrantAllowed\(u,key\)[\s\S]{0,700}db\.settings\?\.feature_grants\?\.\[grantKey\]/,"server feature access must come only from the configured rank grant map");
assert.match(client,/async function removeFriend\(id\)\{\s*if\(!canFeature\("manage_friends"\)&&!canFeature\("friend_requests"\)\)/,"remove friend UI must respect central grants");
assert.match(html,/id="topMessages" data-mc-feature="private_messages"/);
assert.match(html,/id="attach" data-mc-feature="media_access,chat_file_upload"/);
assert.match(html,/id="chatGifBtn" data-mc-feature="gif_sending"/);
assert.match(html,/id="doodleBtn" data-mc-feature="doodle_studio"/);
assert.match(html,/id="youtubeComposerBtn" data-mc-feature="use_youtube"/);
assert.match(html,/id="stickerPickerBtn" data-mc-feature="emojis_stickers"/);
assert.match(server,/const canField=field=>featureGrantAllowed\(actor,"ip_inspection_"\+field\)/,"IP inspection detail visibility must use separate rank-based field grants");
assert.match(server,/\.filter\(\(\[,key\]\)=>canField\(key\)\)\.map\(\(\[field\]\)=>field\)/,"IP inspection responses must include only fields granted to the viewer rank");
assert.match(client,/const isDeveloperActor=isDeveloperRankActor&&String\(state\.user\?\.username\|\|""\)\.toLowerCase\(\)==="maleficent"/,"only the original permanent Developer account has Developer-specific rank controls");
assert.match(client,/const isOwner=actorRank==="OWNER" \|\| isDeveloperRankActor/,"Owner and Developer ranks use the owner rank-change endpoint");
assert.match(client,/const allowed=isDeveloperActor\?\[\.\.\.new Set\(\[\.\.\.ranks,"DEVELOPER"\]\)\]:ranks\.filter\(r=>rankSystem\.normalize\(r\)!=="DEVELOPER"\)/,"only the original permanent Developer can grant or revoke Developer rank");
assert.match(client,/\['GUARDIAN','ELITE','COOWNER','OWNER','DEVELOPER'\]\.includes\(rankSystem\.normalize\(state\.user\?\.rank\)\)/);
assert.doesNotMatch(client,/requires Commissor or higher/);
assert.doesNotMatch(server,/viewerRank==="INSTRUCTOR"/);
assert.match(client,/const allowed=isDeveloperActor\?\[\.\.\.new Set\(\[\.\.\.ranks,"DEVELOPER"\]\)\]:ranks\.filter\(r=>rankSystem\.normalize\(r\)!=="DEVELOPER"\)/,"only the original permanent Developer may grant or revoke Developer rank; all other staff rank choices must exclude it");
assert.doesNotMatch(server,/RANK_TIERS\.(royal|commissor|instructor)\b/);
assert.ok(!server.includes('if(requestedEffectId&&!featureGrantAllowed(u,"message_effects"))return res.status(403)'),"an unavailable optional message effect must never block a plain message send");
assert.equal(server.split('if(requestedEffectId&&!featureGrantAllowed(u,"message_effects"))requestedEffectId="";').length-1,6,"unavailable optional message effects must be stripped on every message send route");

assert.match(server,/const recentAuroraReplies=.*\.slice\(-14\);const gifCooldownActive=recentAuroraReplies\.some\(msg=>Boolean\(msg\.gifUrl\)\);const selectedGif=db\.settings\?\.aurora_gifs_enabled!==false&&gifMarker&&!gifCooldownActive\?/,"Aurora GIFs must be suppressed when one appeared in her previous fourteen room replies");

assert.ok(server.includes("async function auroraLoadRoomMedia(messages,allowMultimodal)"),"Aurora must load attached room media before generating a reply");
assert.ok(server.includes("inlineData:{mimeType:item.mimeType,data:item.data}"),"Gemini Aurora replies must receive attached media bytes");
assert.ok(server.includes('type:"image_url",image_url:{url:"data:"+item.mimeType+";base64,"+item.data}'),"OpenAI-compatible Aurora replies must receive attached images");
assert.ok(server.includes("const mediaMessages=[quotedMessage,m].filter(Boolean)"),"Aurora must receive both quoted-message media and media attached to the new message");
assert.ok(server.includes('String(quoted.roomId||quoted.room_id)===String(r.id)'),"Aurora quote context must be restricted to the current room");
assert.ok(server.includes('const gifUrl=String(message?.gifUrl||"")'),"Aurora must load GIF messages as visual media");
assert.ok(server.includes('loadRemoteImage(url,attachment.name||"Sticker")'),"Aurora must inspect remote animated and static sticker media");
assert.ok(client.includes('/sticker-assets/'),"the client must render built-in local sticker artwork");
assert.ok(server.includes('["media.giphy.com","i.giphy.com","fonts.gstatic.com"]'),"remote sticker/GIF loading must be restricted to trusted media hosts");
assert.ok(server.includes('bytes.length>5*1024*1024'),"Aurora media loading must keep the five-megabyte safety limit");


console.log("Rank-system tests passed.");

assert.match(server,/app\.post\(['"]\/api\/chat-effects\/activate['"],auth,async\(req,res\)=>\{\s*const actor=current\(req\);\s*if\(!featureGrantAllowed\(actor,['"]snow_effect['"]\)\)/,"chat-effect activation must enforce the dedicated snow_effect rank grant");
assert.ok(server.includes('"story_view"')&&server.includes('"story_post"')&&server.includes('"manage_stories"'),"MC Moments must use the central story_view, story_post and manage_stories rank grants");
assert.ok(server.includes("app.get('/api/moments',auth,storyViewAllowed"),"Moment viewing must enforce story_view or manage_stories");
assert.ok(server.includes("app.post('/api/moments',auth,featureAllowed('story_post')"),"Moment publishing must enforce story_post");
assert.ok(server.includes("app.post('/api/moments/:id/view',auth,storyViewAllowed"),"Moment view recording must enforce story_view or manage_stories");
assert.ok(server.includes("app.get('/api/moments/:id/views',auth,featureAllowed('story_view')"),"Moment view lists must enforce story_view");
assert.ok(server.includes('!featureGrantAllowed(viewer,"manage_stories")'),"deleting another user's Moment must enforce manage_stories");

for(const [route,grant] of [
 ["app.get('/api/economy/catalog',auth,featureAllowed('gold_catalogue')","gold_catalogue"],
 ["app.post('/api/economy/purchase',auth,featureAllowed('gold_purchase')","gold_purchase"],
 ["app.post('/api/economy/equip',auth,featureAllowed('gold_equip')","gold_equip"],
 ["app.get('/api/economy/history',auth,featureAllowed('gold_transaction_history')","gold_transaction_history"]
])assert.ok(server.includes(route),route+" must enforce the "+grant+" rank grant");

assert.ok(server.includes('app.get("/api/rooms/:id/staff",auth,featureAllowed("room_staff_list")'),"room staff listing must enforce the room_staff_list grant");
assert.ok(server.includes('if(!featureGrantAllowed(actor,"manage_room_staff"))return res.status(403)'),"room staff changes must require the central manage_room_staff grant even for local room owners");

assert.ok(server.includes('if((req.body.username!==undefined||req.body.displayName!==undefined||req.body.birthday!==undefined)&&!featureGrantAllowed(u,"account_modifications"))'),"legacy /api/me profile edits must enforce account_modifications");
assert.ok(server.includes('if(req.body.bio!==undefined&&!featureGrantAllowed(u,"change_bio"))'),"legacy /api/me bio edits must enforce change_bio");
assert.ok(server.includes('if(req.body.pronouns!==undefined&&!featureGrantAllowed(u,"profile_pronouns"))'),"legacy /api/me pronoun edits must enforce profile_pronouns");
assert.ok(server.includes('if(req.body.banner!==undefined&&!featureGrantAllowed(u,"profile_backgrounds"))'),"legacy /api/me banner edits must enforce profile_backgrounds");
assert.ok(server.includes('if(req.body.theme!==undefined&&!featureGrantAllowed(u,"account_settings"))'),"legacy /api/me theme edits must enforce account_settings");
assert.ok(server.includes('if(req.body.profileColor!==undefined&&!featureGrantAllowed(u,"profile_colors"))'),"legacy /api/me color edits must enforce profile_colors");

assert.ok(server.includes("app.get('/api/settings',auth,featureAllowed('account_settings')"),"account settings reads must enforce the account_settings grant");
assert.ok(server.includes("app.put('/api/settings',auth,featureAllowed('account_settings')"),"account settings writes must enforce the account_settings grant");

assert.ok(server.includes("app.get('/api/shop',auth,featureAllowed('vip_access')"),"rank shop catalogue must enforce the central vip_access grant");

assert.ok(server.includes('"profile_badges"'),"profile badge customization must be in the central feature-grant catalog");
assert.ok(server.includes('if(req.body.badge!==undefined&&!featureGrantAllowed(u,"profile_badges"))'),"legacy /api/me badge updates must enforce profile_badges");
assert.ok(server.includes("if(req.body.badge!==undefined&&!featureGrantAllowed(u,'profile_badges'))"),"/api/profile badge updates must enforce profile_badges");
assert.ok(server.includes("if((req.body.birthDate!==undefined||req.body.dateOfBirth!==undefined||req.body.birthday!==undefined)&&!featureGrantAllowed(u,'birthday_changes'))"),"/api/profile birthday updates must enforce birthday_changes");
assert.ok(server.includes("if(req.body.bio!==undefined&&!featureGrantAllowed(u,'change_bio'))"),"/api/profile bio updates must enforce change_bio");
assert.ok(server.includes("if(req.body.theme!==undefined&&!featureGrantAllowed(u,'account_settings'))"),"/api/profile theme updates must enforce account_settings");

assert.ok(server.includes("app.get('/api/rooms/:id/pinned',auth,featureAllowed('view_pinned')"),"pinned-message retrieval must enforce the central view_pinned grant");


// Regression guard: rank grants are the only authority for feature access.
assert.doesNotMatch(server,/\bhasFeature\s*\(/,"legacy hasFeature permission checks must not return");
assert.doesNotMatch(server,/\buserFeatureGrant\s*\(|\bisUserFeatureBlocked\s*\(/,"individual account grants and blocks must not override rank grants");
assert.doesNotMatch(server,/FEATURE_GRANT_DEFAULTS|FEATURE_GRANT_DEFAULT/,"automatic default feature grants must not be introduced");
assert.match(server,/function featureGrantAllowed\(u,key\)\{[\s\S]{0,1200}canonicalRankGrantList\(configured\)\.includes\(rankName\)/,"feature access must be decided by the configured rank list");
assert.match(server,/function featureAllowed\(key\)\{[\s\S]{0,350}featureGrantAllowed\(u,key\)/,"route middleware must delegate to the central rank-grant check");
assert.match(server,/delete db\.settings\.user_feature_blocks/,"legacy per-account feature blocks must be cleared during migration");

assert.match(server,/function canManageFeatureGranting\(user\)\{[\s\S]{0,300}featureGrantAllowed\(user,"manage_feature_granting"\)[\s\S]{0,180}featureGrantAllowed\(user,"manage_rank_feature_grants"\)[\s\S]{0,80}\}/,"server Feature Granting access must use only configured rank grants, including the legacy grant-key alias");
const canManageGrantStart=server.indexOf("function canManageFeatureGranting(user){");
const canManageGrantEnd=server.indexOf("\nfunction featureAllowed(key)",canManageGrantStart);
assert.ok(canManageGrantStart>=0&&canManageGrantEnd>canManageGrantStart,"server Feature Granting helper must exist");
assert.doesNotMatch(server.slice(canManageGrantStart,canManageGrantEnd),/DEVELOPER/,"server Feature Granting must not hard-code Developer access");