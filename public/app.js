// Global cosmetic kill switch: keep profiles completely effect-free until reintroduced individually.
(function mcDisableProfileCosmetics(){
 const strip=()=>document.querySelectorAll('.avatar,[class*="mc-profile-frame-"],[class*="mc-profile-effect-"]').forEach(el=>{
  el.classList.forEach(cls=>{if(cls.startsWith('mc-profile-border-')||cls.startsWith('mc-profile-frame-')||cls.startsWith('mc-profile-effect-'))el.classList.remove(cls);});
  el.removeAttribute('data-decoration-effect');el.removeAttribute('data-mc-effect');el.style.removeProperty('box-shadow');el.style.removeProperty('filter');
 });
 strip();if(document.body&&!window.__mcCosmeticKillObserver){window.__mcCosmeticKillObserver=new MutationObserver(strip);window.__mcCosmeticKillObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-decoration-effect','data-mc-effect']});}
})();

const mcGetById = id => document.getElementById(id);

// Explicit handlers for the personal status control. Keeping the click action
// on the control itself avoids the People-card click delegate swallowing taps.
function toggleMyStatusMenu(event){
  event?.preventDefault?.(); event?.stopPropagation?.();
  const button=event?.currentTarget||event?.target?.closest?.(".my-status-toggle");
  const card=button?.closest(".online-user"),menu=card?.querySelector(".my-status-options");
  if(!button||!menu)return;
  const opening=menu.classList.contains("hidden");
  menu.classList.toggle("hidden",!opening);
  button.setAttribute("aria-expanded",opening?"true":"false");
}
async function chooseMyStatus(status,event){
  event?.preventDefault?.(); event?.stopPropagation?.();
  const option=event?.currentTarget||event?.target?.closest?.("[data-status]");
  const card=option?.closest(".online-user"),menu=card?.querySelector(".my-status-options"),button=card?.querySelector(".my-status-toggle");
  if(!option||!menu||!button||option.disabled)return;
  option.disabled=true;
  try{
    const result=await api("/api/me/status",{method:"POST",body:JSON.stringify({status:String(status||option.dataset.status||"")})});
    state.user.customStatus=result.status||status||option.dataset.status;
    menu.classList.add("hidden");button.setAttribute("aria-expanded","false");
    const glyph=button.querySelector("#myStatusGlyph"),label=button.querySelector("#myStatusLabel");
    if(glyph)glyph.textContent=statusEmoji(state.user.customStatus);
    if(label)label.textContent=state.user.customStatus;
    toast("Status updated.");await renderOnline(onlinePanelTab);
  }catch(error){option.disabled=false;toast(error?.message||"Could not update status.");}
}
document.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:event.target?.parentElement;
  if(!target)return;
  if(!target.closest(".my-status-toggle,.my-status-options")){
    document.querySelectorAll(".my-status-options:not(.hidden)").forEach(menu=>menu.classList.add("hidden"));
    document.querySelectorAll(".my-status-toggle[aria-expanded='true']").forEach(button=>button.setAttribute("aria-expanded","false"));
  }
},false);

// Message action panel: open by tapping the message itself (or its top ⋯),
// and close it when tapping anywhere outside the message or panel.
document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  if (!target) return;
  if (target.closest(".message-actions-menu, .message-more-submenu")) return;
  if (target.closest(".message-more-button")) return;
  const message = target.closest("#viewRooms.chatting .msg[data-mid]");
  if (message && !target.closest("button, a, input, textarea, select, video, audio, [contenteditable='true'], .reaction, .reaction-picker")) {
    event.preventDefault();
    event.stopPropagation();
    toggleMessageMenu(message.dataset.mid);
    return;
  }
  if (!target.closest(".msg[data-mid]")) closeMessageMenus();
}, true);


// Register room creation before the rest of the app initializes. Event delegation also
// survives room-list rerenders and does not depend on the button retaining its onclick.
document.addEventListener("click", event => {
  const button = event.target instanceof Element ? event.target.closest("#newRoom, .room-create-button") : null;
  if (!button || button.classList.contains("hidden") || button.disabled) return;
  event.preventDefault();
  openRoomCreationModal();
}, true);

// Handle the composer YouTube control in the capture phase, just like the
// room-menu action. This prevents drawer-level handlers from swallowing taps.
document.addEventListener("click", event => {
  const button = event.target instanceof Element ? event.target.closest("#youtubeComposerBtn") : null;
  if (!button || button.disabled) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  try {
    openYoutubePanel();
  } catch (error) {
    console.error("Composer YouTube action failed:", error);
    toast(error?.message || "Could not open YouTube.");
  }
}, true);

// Room theme data must exist before early socket events or room rendering can apply it.
const ROOM_THEMES = [
{id:"obsidian",name:"Obsidian",emoji:"🌑",bg:"#0c0c0c",bubble:"#282828",accent:"#9d9d9d"},
{id:"midnight",name:"Midnight",emoji:"🌌",bg:"#0d0d0d",bubble:"#252525",accent:"#969696"},
{id:"lavender",name:"Lavender",emoji:"💜",bg:"#131313",bubble:"#3b3b3b",accent:"#b5b5b5"},
{id:"rose",name:"Rose",emoji:"🌹",bg:"#141414",bubble:"#3a3a3a",accent:"#aaaaaa"},
{id:"forest",name:"Forest",emoji:"🌲",bg:"#161616",bubble:"#373737",accent:"#bbbbbb"},
{id:"sunset",name:"Sunset",emoji:"🌇",bg:"#161616",bubble:"#3e3e3e",accent:"#b9b9b9"},
{id:"ocean",name:"Ocean",emoji:"🌊",bg:"#171717",bubble:"#3d3d3d",accent:"#c2c2c2"},
{id:"cyberpunk",name:"Cyberpunk",emoji:"⚡",bg:"#0c0c0c",bubble:"#2a2a2a",accent:"#7e7e7e"},
{id:"aurora",name:"Aurora",emoji:"✨",bg:"#171717",bubble:"#3a3a3a",accent:"#d4d4d4"},
{id:"sakura",name:"Sakura",emoji:"🌸",bg:"#151515",bubble:"#3c3c3c",accent:"#bebebe"},
{id:"ember",name:"Ember",emoji:"🔥",bg:"#131313",bubble:"#2f2f2f",accent:"#919191"},
{id:"ice",name:"Ice Palace",emoji:"🧊",bg:"#151515",bubble:"#3a3a3a",accent:"#dedede"}
];


// Declare maintenance polling state before bootstrap can start the app.
let constructionTimer=null,constructionPoll=null,constructionWriteInFlight=false;

// Some embedded login browsers deny access to the localStorage property itself.
// Keep an in-memory fallback so storage restrictions never prevent login requests.
const memoryStorage = new Map();
const safeStorage = {
  getItem(key) {
    try { const value = window.localStorage.getItem(key); if (value !== null) return value; } catch {}
    return memoryStorage.has(key) ? memoryStorage.get(key) : null;
  },
  setItem(key, value) {
    const text = String(value);
    memoryStorage.set(key, text);
    try { window.localStorage.setItem(key, text); } catch {}
  },
  removeItem(key) {
    memoryStorage.delete(key);
    try { window.localStorage.removeItem(key); } catch {}
  }
};

let state = {
  user: null,
  rooms: [],
  currentRoom: null,
  returnRoomId: null,
  replyTo: null,
  messageExpiry: 0,

  // Private-message quote
 dmReplyTo: null,
dmReplyUser: null,
dmReplyAuthor: null,
dmReplyText: null,

  socket: null,
  view: "home",
  featurePermissions: {},
  featureGrants: {},
  modeManagement: {},
  roomListMode: "all",
  showHiddenRoomsOnly: false,
  userPermissions: {}
};




const rankSystem=window.MCRanks||{definitions:[],icons:{},order:{},normalize:v=>String(v||"MEMBER").toUpperCase(),labels:{}};
const rankIcon={...rankSystem.icons};
const rankOrder={...rankSystem.order};
Object.entries(rankSystem.aliases||{}).forEach(([alias,canonical])=>{
  rankIcon[alias]=rankSystem.icons[canonical];
  rankOrder[alias]=rankSystem.order[canonical];
});
const ranks=rankSystem.definitions.map(r=>r.key);
const rankLabel=value=>rankSystem.labels[rankSystem.normalize(value)]||String(value||"User");
const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#303030;"
  }[c]));

// Validate profile links before rendering them. Keep this helper available before
// loadProfile() so a profile refresh cannot fail with a ReferenceError.
function safeProfileUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  // Uploaded profile audio is served from this app's own /uploads directory.
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.href;
  } catch {
    return "";
  }
}

const fmt = t => {
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
};

const RANK_BADGE_SYMBOLS={MEMBER:"⚡",VIP:"💎",VERIFIED:"✅",EMERALD:"💚",PREMIUM:"⚜️",MOD:"🛡️",ADMIN:"🌟",SUPER_ADMIN:"⚔️",ELITE:"🔱",GUARDIAN:"🪽",COOWNER:"🤝",OWNER:"👑",DEVELOPER:"🛠️"};
Object.assign(rankIcon,RANK_BADGE_SYMBOLS);
const EMERALD_BADGE_IMAGE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAwFBMVEUAAAADJB0IWSj9/v0TYlQPmCsWnVqb6d/e+fZh2atj5dUgopdXqZ4Z2lcj0qIY1TGX6KZZ4mMTaWlMnmtpcW0VbCSt9+4x4dEKNkc4vDjd/fIcMy8uX1BYql1R4DR28XmNta8uYVIkdZCu/KvP/LL1/v4RrNNNa10gWToA/wBLdGhKmlZ48vKXjKAlOTs/v383lU8wpE8A//9MmG5xuLiL7HaN8uUftLRHtcNj2Zv/av/M/7glOEIweTc/f78rgifwaAAUAAAAQHRSTlMA/f0D/P39/Pz8/f39/f3+9/cE/RIKFf75A16kWwX+C/2a/BD+k/1WlwH+qgIRbQRsmAFuA+5hA/6hBCuwRQSqb8mMogAABNlJREFUeNrtVmlX4zgQlGVJti4fOBcBAgnhHhhmgbn2+v//aqvbNuEIEJi336bfw3nY6lJ19SGJ9BdN/DLAb/sf7Y/00+GI7AOCD7c+fztb8z693drAu1+TpqPRFHY0PYJNpz2DwQZEhrvih7U2y7L8kR2JIXtvvUAk3cNjb/dUSlPArHXOPQEJyfxkxPTW+B/i72pHGmOkVKYwHiAtRPskA0Ki5jdgMHjmvyfSC5nge6XwTKRSDDGG93jMEHkOCF7SVCnv94i/mFZKqpDlWdIZeABjTOEULsuZgkpkIqVe5ujCJ/vfNI064E1UB6CNMrUxhfeFpTgIAN5AMM0dODyMYiSmgThjnzzH3rrUxJUECchH6ATNz/GJJMLPRTpc1conkQYlbaYUSX0QGghJXGM0JiIdgVAyZwPYg0FCLKQQ2/fx/5NmCziHRHVJy7KAJaYBUmMakFNwM8EbXdVMjSKkwHsCwqvkgBQynX/mjORVMlEqTFpRlA0mbySjwUwv5K346pWaZIaCrzp/5ygKGQEQQkhkh2CRZPDxLPS833+0mKgkOArOFL2/g5fRCLlA7IXsODgDV6Vcm+srwSU18srgnTJcPAeULRJ+0gHYzAagdQgKDI79uM21HECGWyECIggAMdEUSjFAsOckNgCUdR5JSFYIBDDuypVzkGV+svAGAN7nlE1mgM8F9YVx3kMFxc6Saxz7FR0AddYoc8ceUSAMn+dSE4WKKSpIoi3qMJCOBEAVgLdYCRCCuKQBcqr8An3D/gfYI8A/cK6l9Hg9BsB355NJHwVACudJzr9SHg079NZ7Rw0/SSYeDCiFvLoBXYe2DmGh+mQCHR1CanQNcdm+P0cvOfA4dnm/dqJMhRion78H32ECVJLahRq0/lti0O1HoGrhjykQKAYFY6wqz53kkAkpuzqGDIkf794PULFL8XKLtEjndQ3uGBw19SKy0GDEKdkDcEP51QBeIUjf1bku+SlVX4Ley44ANyMSMX88kXZaau0waTs26YUkgIJmQPs/pdKrSbqVPkOgJPcIfeGtfsWMQdGgKCZUwJO5etn6qccApp9vFNBM48NME0QyeOqPVLQaklS67AN4AMAayabWROFk3ZE24BU0SGSpeSLey97CUW/FWbneHwea+Fsbo03TJQFFYB4CEAZGZA2C11i8xrbFdYxFjLQe22iaR6vEcYAaX3Up1vsTwhdtc/ailNEI1roF0F14JTDqdPulE3oIhKoyEpNXk5VamzYBkBWuhFjWqdh/6Vw/G4pT6CBVpaGjLstYm5ZPWUhjrQFAPLyf5uvuNeLnDgWLZJVlaet6WWmai0ClIx+TWu+vzpP195MBx1zHWJZVvsyzspzBH12B8sfcPXndnxF48kVCWOZ5BSZa17adh/L6pQQ8uiNhWqHfoEG1XFaUOl0aUlPK3U3uaJ/F14wPVyRsNqv5iAUHqoSdzW55QEAiEs1RUDnFaKtmc38hvgkh2Y8BAGQynBfy9O34VzqcUN1FHamcIt3alPySIsub2xVittQ91P506F2su5m9ZvO2lzVfSqL9Ic4G77xtz/sJqFHFfI97nw3FjezmkL4Tb9Xfettt+1rfHb7cf69zEDR+tEg/5k+0/8QIvXh+rX0Pgv7350f3J9sXH5D/OcJve8P+Ay5uRchIh2QMAAAAAElFTkSuQmCC';
const CUSTOM_RANK_BADGE_IMAGES={VERIFIED:"/rank-badges/verified-custom.svg",PREMIUM:"/rank-badges/premium-custom.svg",DEVELOPER:"/rank-badges/developer-custom.svg",OWNER:"/rank-badges/owner-custom.svg",GUARDIAN:"/rank-badges/guardian-custom.svg",ELITE:"/rank-badges/elite-custom.svg"};
const rankBadgeVisual = normalized => normalized==="EMERALD"
  ? `<img class="mc-rank-badge-image mc-rank-emerald-image" src="${EMERALD_BADGE_IMAGE}" alt="" aria-hidden="true">`
  : CUSTOM_RANK_BADGE_IMAGES[normalized]
    ? `<img class="mc-rank-badge-image mc-rank-custom-image" src="${CUSTOM_RANK_BADGE_IMAGES[normalized]}" alt="" aria-hidden="true">`
    : (RANK_BADGE_SYMBOLS[normalized]||rankIcon[normalized]||"⚡");
const rank = r => {
  const normalized=rankSystem.normalize(r),visual=rankBadgeVisual(normalized);
  return `<span class="rank mc-rank-badge mc-rank-${normalized.toLowerCase()}" data-rank="${normalized}" title="${esc(rankLabel(normalized))}" aria-label="${esc(rankLabel(normalized))}"><span class="mc-rank-badge-icon mc-rank-motion" aria-hidden="true">${visual}</span><span class="mc-rank-badge-label">${esc(rankLabel(normalized))}</span></span>`;
};
const rankBadgeIcon = r => {
  const normalized=rankSystem.normalize(r),visual=rankBadgeVisual(normalized);
  return `<span class="online-user-rank-badge mc-rank-${normalized.toLowerCase()}" data-rank="${normalized}" title="${esc(rankLabel(normalized))}" aria-label="${esc(rankLabel(normalized))}"><span class="mc-rank-badge-icon mc-rank-motion" aria-hidden="true">${visual}</span></span>`;
};


// Upload progress UI shared by every multipart API request.
const activeUploadCards = new Map();
let uploadProgressRoot = null;
function formatUploadBytes(bytes){
  const value=Number(bytes)||0;
  if(value<1024)return value+" B";
  if(value<1024*1024)return (value/1024).toFixed(1)+" KB";
  return (value/(1024*1024)).toFixed(1)+" MB";
}
function ensureUploadProgressRoot(){
  if(uploadProgressRoot?.isConnected)return uploadProgressRoot;
  uploadProgressRoot=document.createElement("section");
  uploadProgressRoot.id="mcUploadProgress";
  uploadProgressRoot.className="mc-upload-progress";
  uploadProgressRoot.setAttribute("aria-live","polite");
  uploadProgressRoot.setAttribute("aria-label","Upload progress");
  document.body.appendChild(uploadProgressRoot);
  return uploadProgressRoot;
}
function uploadProgressCard(id,fileName){
  const root=ensureUploadProgressRoot();
  const card=document.createElement("article");
  card.className="mc-upload-item";
  const heading=document.createElement("div");heading.className="mc-upload-heading";
  const name=document.createElement("span");name.className="mc-upload-name";name.textContent=fileName||"Uploading file";
  const percent=document.createElement("strong");percent.className="mc-upload-percent";percent.textContent="0%";
  heading.append(name,percent);
  const track=document.createElement("div");track.className="mc-upload-track";
  const fill=document.createElement("div");fill.className="mc-upload-fill";track.appendChild(fill);
  const details=document.createElement("div");details.className="mc-upload-details";
  const status=document.createElement("span");status.textContent="Preparing upload…";
  const size=document.createElement("span");size.textContent="0 B";
  details.append(status,size);
  const cancel=document.createElement("button");cancel.type="button";cancel.className="mc-upload-cancel";cancel.textContent="Cancel upload";
  card.append(heading,track,details,cancel);root.appendChild(card);
  const item={card,fill,percent,status,size,cancel,xhr:null,cancelled:false};
  cancel.addEventListener("click",()=>{if(item.xhr&&!item.cancelled){item.cancelled=true;cancel.disabled=true;cancel.textContent="Cancelling…";item.xhr.abort();}});
  activeUploadCards.set(id,item);
  return item;
}
function uploadWithProgress(url,options={}){
  return new Promise((resolve,reject)=>{
    const id="upload-"+Date.now()+"-"+Math.random().toString(36).slice(2);
    const file=options.body instanceof FormData?[...options.body.values()].find(value=>value instanceof File):null;
    const item=uploadProgressCard(id,file?.name||"Uploading attachment");
    const xhr=new XMLHttpRequest();item.xhr=xhr;
    xhr.open(options.method||"POST",url,true);
    xhr.withCredentials=true;
    Object.entries(options.headers||{}).forEach(([key,value])=>{if(value!=null)xhr.setRequestHeader(key,String(value));});
    const setProgress=(loaded,total)=>{
      const percent=total>0?Math.min(100,Math.round(loaded/total*100)):0;
      item.fill.style.width=percent+"%";item.percent.textContent=percent+"%";
      item.status.textContent=percent>=100?"Upload sent — processing…":"Uploading…";
      item.size.textContent=formatUploadBytes(loaded)+" / "+(total>0?formatUploadBytes(total):"size unknown");
    };
    xhr.upload.addEventListener("progress",event=>{if(event.lengthComputable)setProgress(event.loaded,event.total);});
    xhr.addEventListener("load",()=>{
      let data={};try{data=JSON.parse(xhr.responseText||"{}");}catch{}
      if(xhr.status>=200&&xhr.status<300){
        item.fill.style.width="100%";item.percent.textContent="100%";item.status.textContent="Completed ✓";item.status.classList.add("is-success");
        if(file)item.size.textContent=formatUploadBytes(file.size)+" uploaded";
        setTimeout(()=>{item.card.remove();activeUploadCards.delete(id);if(!activeUploadCards.size){uploadProgressRoot?.remove();uploadProgressRoot=null;}},1800);
        resolve({ok:true,status:xhr.status,json:async()=>data});
      }else{
        item.status.textContent=data.error||"Upload failed";item.status.classList.add("is-error");
        item.card.classList.add("has-error");
        setTimeout(()=>{item.card.remove();activeUploadCards.delete(id);if(!activeUploadCards.size){uploadProgressRoot?.remove();uploadProgressRoot=null;}},6000);
        resolve({ok:false,status:xhr.status,json:async()=>data});
      }
    });
    xhr.addEventListener("error",()=>{
      item.status.textContent="Network error — upload failed";item.status.classList.add("is-error");item.card.classList.add("has-error");
      setTimeout(()=>{item.card.remove();activeUploadCards.delete(id);if(!activeUploadCards.size){uploadProgressRoot?.remove();uploadProgressRoot=null;}},6000);
      reject(new Error("Network error while uploading. Please try again."));
    });
    xhr.addEventListener("abort",()=>{
      item.status.textContent="Upload cancelled";item.status.classList.add("is-error");item.card.classList.add("has-error");
      setTimeout(()=>{item.card.remove();activeUploadCards.delete(id);if(!activeUploadCards.size){uploadProgressRoot?.remove();uploadProgressRoot=null;}},1600);
      reject(new Error("Upload cancelled."));
    });
    xhr.send(options.body);
  });
}

async function api(url, opt = {}) {
  const headers = { ...(opt.headers || {}) };

  if (!(opt.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const token=safeStorage.getItem("mc_token");
  if(token) headers["x-auth-token"]=token;
  // Attach the room access token to every room-scoped API call that needs it,
  // including YouTube sharing. Previously the token was only sent for messages
  // and pinned messages, so the YouTube endpoint always rejected the request.
  const roomMatch=String(url).match(/\/api\/rooms\/([^/?#]+)(?:\/|$)/);
  if(roomMatch&&window.__mcRoomJoinTokens?.[String(roomMatch[1])])headers['x-room-join-token']=window.__mcRoomJoinTokens[String(roomMatch[1])];
  if(roomMatch){try{const roomAccess=JSON.parse(safeStorage.getItem('mc_room_join')||'null');if(roomAccess?.roomId!=null&&String(roomAccess.roomId)===String(roomMatch[1])&&roomAccess.joinToken)headers['x-room-join-token']=roomAccess.joinToken;}catch{}}
  const messageMatch=String(url).match(/\/api\/messages\/[^/?#]+(?:\/|$)/);
  if(!roomMatch&&messageMatch){const activeRoomId=String(state.currentRoom||"");const memoryToken=window.__mcRoomJoinTokens?.[activeRoomId];if(memoryToken)headers["x-room-join-token"]=memoryToken;else{try{const roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(roomAccess?.roomId!=null&&String(roomAccess.roomId)===activeRoomId&&roomAccess.joinToken)headers["x-room-join-token"]=roomAccess.joinToken;}catch{}}}
  if(!roomMatch&&/\/api\/messages\/[^/?#]+\/forward(?:[?#]|$)/.test(String(url))){
    try{const body=typeof opt.body==="string"?JSON.parse(opt.body):opt.body;const memoryToken=body?.roomId!=null?window.__mcRoomJoinTokens?.[String(body.roomId)]:null;const roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(memoryToken)headers["x-room-join-token"]=memoryToken;else if(body?.roomId!=null&&String(roomAccess?.roomId)===String(body.roomId)&&roomAccess?.joinToken)headers["x-room-join-token"]=roomAccess.joinToken;}catch{}
  }
  // API responses must never be read from or written to the browser HTTP cache.
  // In particular, chat history must be fetched fresh after reloads.
  const {uploadProgress=false,...cleanOpt}=opt;
  const requestOptions={...cleanOpt,cache:"no-store",headers,credentials:"same-origin"};
  const res=uploadProgress && opt.body instanceof FormData
    ? await uploadWithProgress(url,requestOptions)
    : await fetch(url,requestOptions);

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = Error(body.error || "Request failed");
    err.status = res.status;
    err.kickedUntil = body.kickedUntil || null;
    err.reason = body.reason || null;
    err.moderationLock = body.moderationLock || null;
    if(body.moderationLock==="BAN" || /you have been banned/i.test(String(body.error||""))){
      safeStorage.removeItem("mc_token");
      safeStorage.removeItem("mc_room_join");
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showBanLock(body.reason||"Community rules");
    }else if(body.moderationLock==="KICK" || (/you have been kicked/i.test(String(body.error||"")) && err.kickedUntil)){
      safeStorage.removeItem("mc_token");
      safeStorage.removeItem("mc_room_join");
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showKickLock(err.kickedUntil,body.reason||"Community rules");
    }
    throw err;
  }

  return body;
}

let notificationWorkerError="";
let siteNotificationRegistration=null;
async function registerSiteNotificationWorker(){
  if(!("serviceWorker" in navigator)){notificationWorkerError="This browser does not support service workers.";return null;}
  try{
    const registration=await navigator.serviceWorker.register("/service-worker.js",{scope:"/",updateViaCache:"none"});
    await registration.update().catch(()=>{});
    siteNotificationRegistration=await navigator.serviceWorker.ready;
    notificationWorkerError="";
    return siteNotificationRegistration;
  }catch(e){
    notificationWorkerError=String(e?.message||e||"Unknown service-worker error");
    console.warn("Notification worker unavailable",e);
    return null;
  }
}
async function showSiteNotification(title,body,targetView,targetUrl){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const options={body,icon:"/favicon.svg",badge:"/favicon.svg",tag:"mc-"+String(title).slice(0,32),data:{url:targetUrl||("/"+(targetView==="messages"?"#messages":"#rooms"))},actions:targetView==="messages"?[{action:"reply",title:"Reply"},{action:"open",title:"Open chat"}]:[]};
  try{const registration=siteNotificationRegistration||await registerSiteNotificationWorker();if(registration?.showNotification)await registration.showNotification(title,options);else new Notification(title,options);}catch(e){console.warn("Could not show notification",e);}
}
function decodePushKey(value){
  const normalized=String(value||"").replace(/-/g,"+").replace(/_/g,"/");
  const padded=normalized+"=".repeat((4-normalized.length%4)%4);
  const raw=atob(padded);
  return Uint8Array.from(raw,char=>char.charCodeAt(0));
}
async function enableSiteNotifications(){
  if(!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window)){toast("This browser does not support background push notifications.");return;}
  try{
    const permission=await Notification.requestPermission();
    if(permission!=="granted"){toast("Notifications were not enabled. Allow notifications for this site in browser settings.");return;}
    const keyData=await api("/api/push/public-key");
    if(!keyData.enabled||!keyData.publicKey){toast("Background push is not configured on the server yet. Add the VAPID keys to Render environment variables.");return;}
    const registration=await registerSiteNotificationWorker();
    if(!registration)throw new Error("Could not register the notification service worker"+(notificationWorkerError?": "+notificationWorkerError:"."));
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodePushKey(keyData.publicKey)});
    await api("/api/push/subscribe",{method:"POST",body:JSON.stringify(subscription.toJSON())});
    siteNotificationRegistration=registration;
    const btn=mcGetById("enableSiteNotifications");if(btn)btn.textContent="🔕 Disable background notifications";
    toast("Background notifications enabled on this device, including when the site is closed.");
  }catch(e){toast("Could not enable background notifications: "+(e.message||"check browser and site settings"));}
}
async function syncSiteNotificationState(){
  const btn=mcGetById("enableSiteNotifications");
  if(!btn||!state.user||!("serviceWorker" in navigator)||!("PushManager" in window))return;
  try{
    const registration=await registerSiteNotificationWorker();
    const subscription=await registration?.pushManager?.getSubscription();
    if(subscription){
      // Re-associate an existing browser subscription with the account after login.
      await api("/api/push/subscribe",{method:"POST",body:JSON.stringify(subscription.toJSON())});
      siteNotificationRegistration=registration;
      btn.textContent="🔕 Disable background notifications";
    }else{
      btn.textContent="🔔 Enable background notifications";
    }
  }catch(error){
    console.warn("Could not restore background notification state:",error?.message||error);
  }
}
async function toggleSiteNotifications(){
  const btn=mcGetById("enableSiteNotifications");
  if(!btn)return;
  btn.disabled=true;
  try{
    const registration=siteNotificationRegistration||await registerSiteNotificationWorker();
    const subscription=await registration?.pushManager?.getSubscription();
    if(subscription){
      await api("/api/push/subscribe",{method:"DELETE",body:JSON.stringify({endpoint:subscription.endpoint})});
      await subscription.unsubscribe();
      btn.textContent="🔔 Enable background notifications";
      toast("Background notifications disabled on this device. You can enable them again anytime.");
    }else{
      await enableSiteNotifications();
    }
  }catch(error){
    toast("Could not change background notification setting: "+(error.message||"please try again"));
  }finally{
    btn.disabled=false;
  }
}
mcGetById("enableSiteNotifications")?.addEventListener("click",toggleSiteNotifications);
async function testSiteNotifications(){
  const button=mcGetById("testSiteNotifications");
  if(button){button.disabled=true;button.textContent="Testing…";}
  try{
    const result=await api("/api/push/test",{method:"POST",body:JSON.stringify({})});
    toast(result.message||"Push provider accepted the test notification. Check your notification tray.");
  }catch(error){
    toast("Notification test failed: "+(error.message||"unknown error"));
  }finally{
    if(button){button.disabled=false;button.textContent="🧪 Send test";}
  }
}
async function hardRefreshSite(){
  const savedAuthToken=safeStorage.getItem("mc_token");
  const button=mcGetById("siteHardRefresh");
  if(button){button.disabled=true;button.textContent="⏳ Refreshing…";}
  try{
    // Clear only Cache Storage. Preserve login cookies, localStorage, IndexedDB,
    // server-side account/messages, and the push subscription.
    if("caches" in window){
      const keys=await caches.keys();
      await Promise.all(keys.map(key=>caches.delete(key)));
    }
    if(savedAuthToken)safeStorage.setItem("mc_token",savedAuthToken);
    if("serviceWorker" in navigator){
      const registration=await navigator.serviceWorker.getRegistration("/");
      if(registration)await registration.update().catch(()=>{});
    }
    toast("Site cache cleared. Reloading the latest Maleficent Chat…");
    const url=new URL(window.location.href);
    url.searchParams.set("mc_refresh",String(Date.now()));
    window.location.replace(url.toString());
  }catch(error){
    console.error("Site refresh failed:",error);
    toast("Could not clear the site cache: "+String(error?.message||error));
    if(button){button.disabled=false;button.textContent="🔄 Site refresh";}
  }
}
async function refreshCurrentRoomOnly(){
  const button=mcGetById("siteHardRefresh");
  const roomId=state.currentRoom;
  if(!state.user||!roomId){toast("Open a room before refreshing its messages.");return;}
  if(button){button.disabled=true;button.textContent="⏳";}
  try{
    // Fetch and redraw only the currently open room's messages. Do not reload
    // the document, clear browser caches, or touch authentication/session data.
    const refreshed=await refreshRoomMessageList(roomId,{force:true});
    if(!refreshed)throw new Error("The room changed before it could be refreshed.");
    toast("Room messages refreshed. Your login session is unchanged.");
  }catch(error){
    console.warn("Room-only refresh failed:",error?.message||error);
    toast(error?.message||"Could not refresh this room.");
  }finally{
    if(button){button.disabled=false;button.textContent="⟳";}
  }
}


function openParallelRoomLayout(parentId,splitId,code,layout,dimensionName,ownerId){
  const existing=document.getElementById("parallelRoomOverlay");existing?.remove();
  const side=false;
  const overlay=document.createElement("section");
  overlay.id="parallelRoomOverlay";overlay.className="parallel-room-overlay "+(side?"side-by-side-mode":"separate-view-mode");
  overlay.innerHTML=`
    <header class="parallel-room-toolbar">
      <div class="parallel-room-toolbar-title"><b>✧ Alternate Dimensions</b><small>${esc(dimensionName||"Parallel dimension")} · its own members and history</small></div>
      <nav class="parallel-room-tabs" aria-label="Choose room view">
        <button type="button" data-parallel-tab="parent" class="${side?"active":""}">Main Room</button>
        <button type="button" data-parallel-tab="split" class="${side?"":"active"}">✧ Dimension</button>
      </nav>
      <button type="button" class="parallel-room-close" aria-label="Close parallel view">×</button>
    </header>
    <div class="parallel-room-stage ${side?"side-by-side":"separate-view"}">
      <div class="parallel-room-pane parent-pane ${side?"active":""}"><iframe title="Main Room" loading="eager" allow="clipboard-read; clipboard-write; autoplay; fullscreen"></iframe></div>
      <div class="parallel-room-pane split-pane ${side?"":"active"}"><iframe title="Split Room" loading="eager" allow="clipboard-read; clipboard-write; autoplay; fullscreen"></iframe></div>
    </div>`;
  document.body.appendChild(overlay);
  const query=(role)=>{const u=new URL(location.href);u.search="";u.hash="";u.searchParams.set("parallelEmbed","1");u.searchParams.set("parallelRole",role);u.searchParams.set("parallelParent",String(parentId));u.searchParams.set("parallelCode",String(code));return u.toString();};
  overlay.querySelector(".parent-pane iframe").src=query("parent");
  overlay.querySelector(".split-pane iframe").src=query("split");
  overlay.querySelector(".parallel-room-close").addEventListener("click",()=>overlay.remove());
  overlay.querySelectorAll("[data-parallel-tab]").forEach(button=>button.addEventListener("click",()=>{
    const tab=button.dataset.parallelTab;
    overlay.querySelectorAll("[data-parallel-tab]").forEach(b=>b.classList.toggle("active",b===button));
    overlay.querySelector(".parent-pane").classList.toggle("active",tab==="parent");
    overlay.querySelector(".split-pane").classList.toggle("active",tab==="split");
  }));
}
async function startParallelEmbed(){
  const params=new URLSearchParams(location.search);
  if(params.get("parallelEmbed")!=="1")return;
  document.body.classList.add("parallel-embed");
  const role=params.get("parallelRole"),parentId=String(params.get("parallelParent")||""),code=String(params.get("parallelCode")||"");
  let access=null;
  try{access=JSON.parse(safeStorage.getItem("mc_parallel_parent_access")||"null");}catch{}
  if(!parentId||!access||String(access.roomId)!==parentId||!access.joinToken){document.body.classList.add("parallel-embed-error");return;}
  for(let attempt=0;attempt<150;attempt++){if(state.user)break;await new Promise(resolve=>setTimeout(resolve,200));}
  if(!state.user){document.body.classList.add("parallel-embed-error");return;}
  window.__mcRoomJoinTokens=window.__mcRoomJoinTokens||{};
  window.__mcRoomJoinTokens[parentId]=access.joinToken;
  try{
    let roomId=parentId,joinToken=access.joinToken;
    if(role==="split"){
      const joined=await api("/api/rooms/"+encodeURIComponent(parentId)+"/splits/join",{method:"POST",headers:{"x-room-join-token":access.joinToken},body:JSON.stringify({code})});
      state.rooms=Array.isArray(state.rooms)?state.rooms:[];
      state.rooms=state.rooms.filter(r=>String(r.id)!==String(joined.room.id));
      state.rooms.push(joined.room);
      roomId=String(joined.room.id);joinToken=joined.joinToken;
    }else{
      const list=await api("/api/rooms",{headers:{"x-room-join-token":access.joinToken}});
      state.rooms=list.rooms||state.rooms||[];
    }
    window.__mcRoomJoinTokens[String(roomId)]=joinToken;
    const opened=await joinRoom(String(roomId));
    if(!opened)document.body.classList.add("parallel-embed-error");
  }catch(error){console.error("Parallel room frame failed:",error);document.body.classList.add("parallel-embed-error");}
}

function openParallelSplits(){
  if(!state.user||!state.currentRoom){toast("Open a room first.");return;}
  const rank=rankSystem.normalize(state.user.rank);
  const threshold="PREMIUM";
  const canCreate=Number.isInteger(rankOrder[rank])&&rankOrder[rank]>=rankOrder[threshold];
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room){toast("Current room details are unavailable.");return;}
  modal(`
    <div class="parallel-split-panel dimension-panel">
      <div class="parallel-split-heading"><div><small>ALTERNATE CHAT SPACES</small><h2>✧ Alternate Dimensions</h2><p class="dimension-intro">Explore separate chat spaces branching from this room.</p></div><span class="parallel-private-pill">CODE ACCESS</span></div>

      <section class="parallel-split-card dimension-enter-card">
        <h3>↗ Enter a Dimension</h3>
        <p>Enter a code shared by a dimension creator. You must have access to the original room first.</p>
        <label for="parallelJoinCode">Dimension Code</label>
        <input id="parallelJoinCode" maxlength="24" autocomplete="off" autocapitalize="characters" placeholder="Enter dimension code">
        <button type="button" class="secondary-btn" id="parallelJoinBtn">Enter Dimension</button>
      </section>

      <details class="parallel-dimension-dropdown">
        <summary><span>✧ Create a Dimension</span><span class="parallel-dropdown-chevron" aria-hidden="true">⌄</span></summary>
        <div class="parallel-dropdown-content">
          <p>Branch away from <strong>${esc(room.name)}</strong> into a separate conversation universe. It will not appear in the room list.</p>
          ${canCreate?`
            <label for="parallelCreateCode">Custom Dimension Code</label>
            <input id="parallelCreateCode" maxlength="24" autocomplete="off" autocapitalize="characters" placeholder="E.g. NIGHTOWL24">
            <small>4–24 letters or numbers. Codes are unique within this original room.</small>
            <label for="parallelDimensionName">Dimension Name</label>
            <input id="parallelDimensionName" maxlength="40" autocomplete="off" placeholder="E.g. The Velvet Nebula">
            <button type="button" class="primary-btn" id="parallelCreateBtn">Create Dimension</button>
          `:`<p class="parallel-rank-note">Creating a dimension requires ${threshold} rank or above.</p>`}
        </div>
      </details>

      <details class="parallel-dimension-dropdown">
        <summary><span>✧ Your Dimensions</span><span class="parallel-dropdown-chevron" aria-hidden="true">⌄</span></summary>
        <div class="parallel-dropdown-content">
          <p>Your created and accessible dimensions appear here.</p>
          <div id="parallelDimensionsList" class="parallel-dimensions-list"><small>Loading dimensions…</small></div>
        </div>
      </details>
      <p class="parallel-split-footnote">Every dimension keeps its own chat, member list and identity. The original room remains untouched; a dimension code never grants access to the original room.</p>
    </div>`);
  const createButton=document.getElementById("parallelCreateBtn");
  createButton?.addEventListener("click",createParallelSplit);
  document.getElementById("parallelJoinBtn")?.addEventListener("click",joinParallelSplit);
  document.querySelectorAll(".parallel-dimension-dropdown").forEach(details=>{
    details.addEventListener("toggle",()=>{
      if(!details.open)return;
      document.querySelectorAll(".parallel-dimension-dropdown").forEach(other=>{
        if(other!==details)other.open=false;
      });
    });
  });
  loadParallelDimensions();
}
async function createParallelSplit(){
  const name=String(document.getElementById("parallelDimensionName")?.value||"").trim();
  const code=String(document.getElementById("parallelCreateCode")?.value||"").trim().toUpperCase();
  const layout="separate";
  if(name.length<2||name.length>40){toast("Give your dimension a name (2–40 characters).");return;}
  if(!/^[A-Z0-9]{4,24}$/.test(code)){toast("Use 4–24 letters or numbers for your Split Code.");return;}
  const parentId=String(state.currentRoom||"");
  const parentAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");
  if(!parentAccess||String(parentAccess.roomId)!==parentId){toast("Refresh your parent-room access and try again.");return;}
  safeStorage.setItem("mc_parallel_parent_access",JSON.stringify(parentAccess));
  const button=document.getElementById("parallelCreateBtn");
  if(button){button.disabled=true;button.textContent="Creating…";}
  try{
    const result=await api("/api/rooms/"+encodeURIComponent(parentId)+"/splits/create",{method:"POST",body:JSON.stringify({name,code,layout})});
    closeModal();
    openParallelRoomLayout(parentId,String(result.room.id),code,layout,name,result.room.ownerId,result.room.portalEnabled!==false);
    toast("Alternate dimension created. Share its code: "+code);
  }catch(error){toast(error.message||"Could not create the split.");if(button){button.disabled=false;button.textContent="Create Split";}}
}
async function loadParallelDimensions(){
  const target=document.getElementById("parallelDimensionsList");if(!target)return;
  try{
    const result=await api("/api/splits");
    const items=Array.isArray(result.dimensions)?result.dimensions:[];
    if(!items.length){target.innerHTML="<small>No dimensions to show yet.</small>";return;}
    target.innerHTML=items.map(d=>'<div class="parallel-dimension-row"><div><b>⧉ '+esc(d.name||"Alternate Dimension")+'</b><small>'+esc(d.parentName||"Unknown room")+' · by '+esc(d.creator||"Member")+'</small></div>'+(d.canDelete?'<button type="button" class="danger-btn" data-delete-dimension="'+esc(d.id)+'">Delete</button>':'')+'</div>').join("");
    target.querySelectorAll("[data-delete-dimension]").forEach(button=>button.addEventListener("click",async()=>{
      const id=button.getAttribute("data-delete-dimension");
      if(!confirm("Delete this dimension and its chat history? This cannot be undone."))return;
      button.disabled=true;
      try{await api("/api/splits/"+encodeURIComponent(id),{method:"DELETE"});toast("Dimension deleted.");loadParallelDimensions();}
      catch(error){toast(error.message||"Could not delete this dimension.");button.disabled=false;}
    }));
  }catch(error){target.innerHTML="<small>Could not load dimensions.</small>";}
}
async function joinParallelSplit(){
  const code=String(document.getElementById("parallelJoinCode")?.value||"").trim().toUpperCase();
  if(!/^[A-Z0-9]{4,24}$/.test(code)){toast("Enter a valid Split Code.");return;}
  const parentId=String(state.currentRoom||"");
  const parentAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");
  if(!parentAccess||String(parentAccess.roomId)!==parentId){toast("Refresh your parent-room access and try again.");return;}
  safeStorage.setItem("mc_parallel_parent_access",JSON.stringify(parentAccess));
  const button=document.getElementById("parallelJoinBtn");
  if(button){button.disabled=true;button.textContent="Joining…";}
  try{
    const result=await api("/api/rooms/"+encodeURIComponent(parentId)+"/splits/join",{method:"POST",body:JSON.stringify({code})});
    closeModal();
    openParallelRoomLayout(parentId,String(result.room.id),code,String(result.layout||"separate"),result.room?.name,result.room.ownerId,result.room.portalEnabled!==false);
  }catch(error){toast(error.message||"Could not join that split.");if(button){button.disabled=false;button.textContent="Join Split";}}
}
document.getElementById("openParallelSplits")?.addEventListener("click",openParallelSplits);

mcGetById("siteHardRefresh")?.addEventListener("click",refreshCurrentRoomOnly);
mcGetById("testSiteNotifications")?.addEventListener("click",testSiteNotifications);
if("Notification" in window && Notification.permission==="granted") registerSiteNotificationWorker();

function toast(text) {
  const el = mcGetById("toast");
  if (!el) { console.warn("[Maleficent Chat]", String(text)); return; }
  el.textContent = String(text ?? "");el.style.display = "block";el.onclick=null;el.style.cursor="";
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>{const current=mcGetById("toast");if(current)current.style.display="none";},3200);
}
function showPrivateMessagePopup(message){
  const senderId=String(message?.from??message?.senderId??message?.fromId??"");
  const sender=senderId==="system-bot"?"System Bot":(message?.displayName||message?.username||message?.senderUsername||"New message");
  toast("💌  "+sender+" has sent you a private message  ·  Tap to open");
  const el=mcGetById("toast");if(!el)return;
  el.style.cursor="pointer";el.onclick=()=>{openDM(senderId||"system-bot");el.style.display="none";};
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>{el.style.display="none";},6500);
}

let activeWarningNotificationId=null;

// Preserve previous modal layers so closing a nested option returns to the
// exact screen beneath it, including its live DOM and event handlers.
const modalHistory=[];
const minimizedDMWindows=[];
function renderMinimizedDMs(){
  const roomCard=mcGetById("viewRooms")?.querySelector(".chat-card");
  const modalCard=mcGetById("modal")?.querySelector(".modal-card");
  let mainDock=mcGetById("mainChatMinimizedDock");
  if(!mainDock){
    mainDock=document.createElement("div");
    mainDock.id="mainChatMinimizedDock";
    mainDock.setAttribute("aria-label","Chat options, minimized private chats, and People panel");
  }
  if(roomCard&&mainDock.parentNode!==roomCard)roomCard.appendChild(mainDock);

  // Exact bottom-row order: menu, Alternate Dimensions, flexible space,
  // minimized private-chat avatars, then the People panel toggle.
  const roomOptions=mcGetById("roomMenu"), dimensions=mcGetById("openParallelSplits");
  let spacer=mcGetById("mainChatMinimizedSpacer");
  if(!spacer){spacer=document.createElement("div");spacer.id="mainChatMinimizedSpacer";spacer.setAttribute("aria-hidden","true");}
  const peopleToggle=mcGetById("openOnlinePanel");
  if(roomOptions&&roomOptions.parentNode!==mainDock)mainDock.appendChild(roomOptions);
  if(dimensions&&dimensions.parentNode!==mainDock)mainDock.appendChild(dimensions);
  if(spacer.parentNode!==mainDock)mainDock.appendChild(spacer);
  if(peopleToggle&&peopleToggle.parentNode!==mainDock)mainDock.appendChild(peopleToggle);

  const fill=dock=>{
    dock.querySelectorAll(".dm-minimized-avatar").forEach(node=>node.remove());
    minimizedDMWindows.forEach(item=>{
      const button=document.createElement("button");
      button.type="button";
      button.className="dm-minimized-avatar";
      button.title="Switch to "+(item.user?.displayName||item.user?.username||"private chat");
      button.setAttribute("aria-label",button.title);
      button.innerHTML=avatar(item.user||{},"avatar");
      button.addEventListener("click",()=>restoreMinimizedDM(item.id));
      if(dock===mainDock&&peopleToggle?.parentNode===mainDock)mainDock.insertBefore(button,peopleToggle);
      else dock.appendChild(button);
    });
  };
  fill(mainDock);
  if(!minimizedDMWindows.length)mcGetById("dmMinimizedDock")?.remove();
  else{
    let pmDock=mcGetById("dmMinimizedDock");
    if(!pmDock){pmDock=document.createElement("div");pmDock.id="dmMinimizedDock";pmDock.setAttribute("aria-label","Switch between minimized private messages");}
    if(modalCard&&pmDock.parentNode!==modalCard)modalCard.appendChild(pmDock);
    fill(pmDock);
  }
}
// Initialize the bottom controls in their new row as soon as the chat UI loads.
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",renderMinimizedDMs,{once:true});
else renderMinimizedDMs();
function minimizeActiveDM(){
  const overlay=mcGetById("modal"),body=mcGetById("modalBody");
  if(!overlay||overlay.classList.contains("hidden")||!body?.querySelector(".dm-chat-header")||!state.dmUserId)return;
  const id=String(state.dmUserId),existing=minimizedDMWindows.findIndex(x=>x.id===id);
  const item={id,user:state.dmPeerUser||{},nodes:Array.from(body.childNodes)};
  if(existing>=0)minimizedDMWindows.splice(existing,1);
  minimizedDMWindows.push(item);body.replaceChildren();modalHistory.length=0;
  overlay.classList.add("hidden");overlay.setAttribute("aria-hidden","true");
  renderMinimizedDMs();
}
function restoreMinimizedDM(id){
  const overlay=mcGetById("modal"),body=mcGetById("modalBody");if(!overlay||!body)return;
  if(!overlay.classList.contains("hidden")){
    if(body.querySelector(".dm-chat-header"))minimizeActiveDM();
    else {toast("Close the current window before reopening a minimized chat.");return;}
  }
  // Recalculate after minimizing the currently open chat, since that adds it
  // to the dock and can change the target chat's array index.
  const index=minimizedDMWindows.findIndex(x=>x.id===String(id));if(index<0)return;
  const [item]=minimizedDMWindows.splice(index,1);
  body.replaceChildren(...item.nodes);state.dmUserId=item.id;state.dmPeerUser=item.user;
  overlay.classList.remove("hidden");overlay.setAttribute("aria-hidden","false");modalHistory.length=0;
  renderMinimizedDMs();
  requestAnimationFrame(()=>{const list=mcGetById("dmMessages");if(list)list.scrollTop=list.scrollHeight;});
}

function stopModalMedia(root){
  root?.querySelectorAll('audio,video').forEach(media=>{
    try{media.pause();media.removeAttribute('src');media.load();}catch{}
  });
}


// Username Studio: compact cosmetic collection with an individual preview and Select button.
const MC_USERNAME_EFFECTS=[
 {id:"celestial-wings",name:"Celestial Wings",status:"Unlocked",preview:"༺ Maleficent ༻",symbol:"༺ ✧ ༻",color:"#a8ddff",bg:"#192b40"},
 {id:"shadow-wings",name:"Shadow Wings",status:"Rare",preview:"꧁🦇 Maleficent 🦇꧂",symbol:"꧁ 🦇 ༻",color:"#ff8cda",bg:"#301a31"},
 {id:"angel-wings",name:"Angel Wings",status:"Rare",preview:"🪽 Maleficent 🪽",symbol:"🪽",color:"#f3f7ff",bg:"#263448"},
 {id:"seraph-wings",name:"Seraph Wings",status:"Rare",preview:"𓆩🪽 Maleficent 🪽𓆪",symbol:"𓆩🪽𓆪",color:"#ffe8a8",bg:"#3b3020"},
 {id:"fallen-wings",name:"Fallen Angel",status:"Rare",preview:"༒ Maleficent ༒",symbol:"༒",color:"#c4b4d8",bg:"#241d30"},
 {id:"phoenix-wings",name:"Phoenix Wings",status:"Rare",preview:"🔥 Maleficent 🔥",symbol:"🔥",color:"#ffad68",bg:"#3a2118"},
 {id:"ice-wings",name:"Ice Wings",status:"Rare",preview:"❅ Maleficent ❅",symbol:"❅",color:"#a7f1ff",bg:"#1b3343"},
 {id:"dragon-wings",name:"Dragon Wings",status:"Rare",preview:"⟪ Maleficent ⟫",symbol:"⟪ ⟫",color:"#91d89b",bg:"#1b3527"},
 {id:"butterfly-wings",name:"Butterfly Wings",status:"Rare",preview:"🦋 Maleficent 🦋",symbol:"🦋",color:"#d9a7ff",bg:"#30213d"},
 {id:"cosmic-wings",name:"Cosmic Wings",status:"Rare",preview:"✧･ﾟ Maleficent ﾟ･✧",symbol:"✧･ﾟ",color:"#c4a8ff",bg:"#25203e"},
 {id:"golden-wings",name:"Golden Wings",status:"Rare",preview:"༺✦ Maleficent ✦༻",symbol:"༺✦༻",color:"#ffd779",bg:"#3c3018"},
 {id:"crystal-wings",name:"Crystal Wings",status:"Rare",preview:"⋆｡ Maleficent ｡⋆",symbol:"⋆｡",color:"#a9f7e8",bg:"#193b37"},
 {id:"lunar-wings",name:"Lunar Wings",status:"Rare",preview:"☾ Maleficent ☽",symbol:"☾ ☽",color:"#d4ddff",bg:"#202b45"},
 {id:"demon-wings",name:"Demon Wings",status:"Rare",preview:"⛧ Maleficent ⛧",symbol:"⛧",color:"#ff7188",bg:"#3a1925"},
 {id:"aurora-wings",name:"Aurora Wings",status:"Rare",preview:"⋆｡° Maleficent °｡⋆",symbol:"⋆｡°",color:"#87ffd9",bg:"#173a35"},
 {id:"royal-crown",name:"Royal Crown",status:"Unlocked",preview:"♛ Maleficent ♛",symbol:"♛",color:"#ffda83",bg:"#332818"},
 {id:"rose-glow",name:"Rose Glow",status:"Unlocked",preview:"❀ Maleficent ❀",symbol:"❀",color:"#ff9acb",bg:"#351b2b"},
 {id:"frosted",name:"Frosted",status:"Rare",preview:"❄ Maleficent ❄",symbol:"❄",color:"#b7efff",bg:"#1b2e39"},
 {id:"shadow-empress",name:"Shadow Empress",status:"Epic",preview:"♜ Maleficent ♜",symbol:"♜",color:"#c9a0ff",bg:"#21132f"},
 {id:"blood-moon",name:"Blood Moon",status:"Epic",preview:"☾ Maleficent ☽",symbol:"☾",color:"#ff8297",bg:"#35151f"},
 {id:"divine-royalty",name:"Divine Royalty",status:"Epic",preview:"✦♕ Maleficent ♕✦",symbol:"♕",color:"#ffe5a0",bg:"#392d18"},
 {id:"butterfly-dream",name:"Butterfly Dream",status:"Rare",preview:"୨🦋 Maleficent 🦋୧",symbol:"🦋",color:"#dfaaff",bg:"#30213d"},
 {id:"void",name:"Void",status:"Epic",preview:"『 Maleficent 』",symbol:"『 』",color:"#9c8cff",bg:"#17142b"},
 {id:"crystal",name:"Crystal",status:"Rare",preview:"⋆ Maleficent ⋆",symbol:"⋆",color:"#9cf7ff",bg:"#19323c"},
 {id:"sakura",name:"Sakura",status:"Rare",preview:"❀ Maleficent ❀",symbol:"❀",color:"#ffadd8",bg:"#382033"},
 {id:"blood-rose",name:"Blood Rose",status:"Epic",preview:"❧ Maleficent ❧",symbol:"❧",color:"#ff7398",bg:"#32151e"}
];
function mcUsernameEffectSaved(){try{return state.user?.settings?.usernameDecorationEffect||safeStorage.getItem("mc_username_effect")||"";}catch{return state.user?.settings?.usernameDecorationEffect||"";}}
function mcApplyUsernameEffect(effectId){const id=MC_USERNAME_EFFECTS.some(x=>x.id===effectId)?effectId:"";const decorate=()=>{const ownName=String(state.user?.username||"").trim().toLowerCase(),ownId=String(state.user?.id||"");document.querySelectorAll(".instagram-user-name,.online-user-heading b,.profile-name,.message-author,.mc-display-name").forEach(el=>{if(el.matches(".mc-name-color-target,.mc-username-effect-target"))return;const card=el.closest("[data-user-id],.online-user,.user-card,.instagram-user-card,.profile-card");const uid=el.dataset.userId||card?.dataset.userId||card?.dataset.id||"";const uname=el.dataset.username||card?.dataset.username||card?.dataset.userName||"";if(uid)el.dataset.userId=uid;if(uname)el.dataset.username=uname;el.classList.add("mc-name-color-target","mc-username-effect-target");});document.querySelectorAll(".mc-username-effect-target").forEach(el=>{const isOwn=(ownId&&String(el.dataset.userId||"")===ownId)||(ownName&&String(el.dataset.username||"").trim().toLowerCase()===ownName);const saved=String(el.dataset.decorationEffect||el.dataset.mcEffect||"");const chosen=isOwn?id:saved;if(chosen)el.dataset.mcEffect=chosen;else delete el.dataset.mcEffect;});applyUsernameColor();};decorate();if(!window.__mcUsernameEffectObserver&&document.body){window.__mcUsernameEffectObserver=new MutationObserver(decorate);window.__mcUsernameEffectObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-username","data-user-id","data-decoration-effect"]});}try{safeStorage.setItem("mc_username_effect",id);}catch{}}
function openAnimatedNameStickers(){modal('<section id="mcNameStickerShop" class="name-sticker-shop panel"></section>');loadNameStickerShop("mcNameStickerShop");}
async function openStaffNameStickerManager(targetUser){
  const targetId=targetUser?.id??targetUser?.userId??targetUser?._id;
  if(!targetUser||!targetId||!(can("SUPER_ADMIN")||can("DEVELOPER"))||!canAccessStaffTarget(targetUser)){toast("You do not have permission to manage this user's sticker.");return;}
  let data;try{data=await api("/api/staff/user/"+encodeURIComponent(targetId)+"/name-stickers");}catch(error){toast(error.message||"Could not load stickers for this user.");return;}
  const catalog=data.catalog||[],owned=new Set(data.owned||[]);let selected=data.equipped||"",equipped=data.equipped||"";
  const stickerUrl=id=>"https://fonts.gstatic.com/s/e/notoemoji/latest/"+id+"/512.webp";
  const draw=()=>{modal('<section class="staff-name-sticker-manager"><header><h2>🎀 Manage @'+esc(targetUser.username||"user")+' sticker</h2><small>Developer / staff override · owned stickers: '+owned.size+'</small></header><div class="staff-name-sticker-current">'+(equipped?'<img src="'+stickerUrl(equipped)+'" alt=""><b>Currently equipped</b>':'<b>No sticker equipped</b>')+'</div><div class="staff-name-sticker-grid">'+catalog.map(x=>'<button type="button" class="staff-name-sticker-option '+(selected===x.id?'selected':'')+'" data-sticker="'+x.id+'" title="'+x.id+'"><img src="'+stickerUrl(x.id)+'" alt="" loading="lazy"><small>'+(owned.has(x.id)?'Owned':'Staff override')+'</small></button>').join('')+'</div><footer><button type="button" class="secondary" id="staffStickerClear">Remove sticker</button><button type="button" class="primary" id="staffStickerApply" '+(!selected||selected===equipped?'disabled':'')+'>Apply sticker</button></footer></section>');
    document.querySelectorAll(".staff-name-sticker-option").forEach(b=>b.onclick=()=>{selected=b.dataset.sticker;draw();});
    mcGetById("staffStickerClear").onclick=()=>save("");
    mcGetById("staffStickerApply").onclick=()=>save(selected);
  };
  const save=async stickerId=>{const button=mcGetById(stickerId?"staffStickerApply":"staffStickerClear");if(button)button.disabled=true;try{const result=await api("/api/staff/user/"+encodeURIComponent(targetId)+"/name-stickers",{method:"POST",body:JSON.stringify({stickerId})});if(!result||result.ok!==true)throw new Error("The server did not confirm the sticker change.");equipped=result.equipped||"";targetUser.nameSticker=equipped;targetUser.equippedNameSticker=equipped;targetUser.equipped_name_sticker=equipped;toast(equipped?"Sticker changed for @"+targetUser.username+".":"Sticker removed from @"+targetUser.username+".");closeModal();await renderOnline(onlinePanelTab);if(state.view==="profile")await loadProfile(state.user);}catch(error){toast(error.message||"Could not update sticker.");if(button)button.disabled=false;}};
  draw();
}
const MC_PROFILE_BORDERS=[
 {id:"default",name:"Classic",price:0,description:"Clean, unobstructed profile"},
 {id:"spark",name:"Orbit Spark",price:1200,description:"A bright spark travels around the avatar ring or profile edge"},
 {id:"dual",name:"Dual Orbit",price:1400,description:"Two luminous particles orbit in opposite directions"},
 {id:"rainbow",name:"Rainbow Orbit",price:750,description:"A flowing rainbow trace follows the circular ring or card edge"},
 {id:"electric",name:"Electric Orbit",price:1400,description:"Short electric arcs travel around the outer ring or border"},
 {id:"flame",name:"Flame Ring",price:1300,description:"Small controlled flame accents follow the ring or card perimeter"},
 {id:"frost",name:"Frost Orbit",price:1500,description:"Icy glints circulate along the ring or frame edge"},
 {id:"starlight",name:"Starlight Trail",price:1200,description:"A star and light trail sweep around the perimeter"},
 {id:"crystal",name:"Crystal Orbit",price:1500,description:"Crystal highlights revolve around the ring or card edge"}, {id:"aurora",name:"Aurora Veil",price:1700,description:"Teal, violet and rose aurora ribbons drift around the avatar or profile edge"},
 {id:"nebula",name:"Nebula Bloom",price:1800,description:"A swirling cosmic gradient with pink and purple stardust"},
 {id:"comet",name:"Comet Rush",price:1600,description:"A bright comet streak races around the outer ring"},
 {id:"solar",name:"Solar Flare",price:1900,description:"Gold and amber solar flares shimmer around the profile"},
 {id:"rose",name:"Rosefire",price:1600,description:"Hot pink and ruby petals of light orbit the profile"},
 {id:"cyber",name:"Cyber Pulse",price:1750,description:"Neon cyan and magenta pulses sweep around a futuristic edge"},
 {id:"galaxy",name:"Galaxy Swirl",price:2200,description:"A deep multicolor galaxy spiral with twinkling highlights"},
 {id:"prism",name:"Prismatic",price:2000,description:"A shifting rainbow prism with brilliant rotating color bands"},

];
async function openProfileEffects(targetUser=null){toast("All profile effects are temporarily disabled.");return;}

function openUsernameStudio(targetUser=null){
 const self=!targetUser,target=self?(state.user||{}):targetUser,st=target?.settings||{};
 let color=st.usernameColor||target?.profileColor||"#b56cff",effect=st.usernameColorEffect||"none",strength=Number(st.usernameColorIntensity||65),speed=Number(st.usernameColorSpeed||50),selected=st.usernameDecorationEffect||"";
 const colors=["#ff69b4","#b56cff","#55dcff","#b8f2ff","#ffd166","#55e6a5","#ff5c70","#65a9ff","#ff9d4d","#ffffff","#d2b4ff","#ff3cac"];
 const effects={none:"◯ None",glow:"✨ Soft Glow",pulse:"💓 Pulse",rainbow:"🌈 Rainbow",shimmer:"💫 Shimmer",sparkle:"✧ Sparkle",stardust:"🌌 Stardust",electric:"⚡ Electric",fire:"🔥 Flame Aura",frost:"❄ Frost Aura",heartbeat:"💗 Heartbeat",orbit:"🪐 Orbit Glow",glitch:"👾 Glitch",aurora:"🌈 Aurora Flow",gold:"👑 Golden Shine",shadow:"🌑 Shadow Aura"};
 const styles=MC_USERNAME_EFFECTS.map(x=>'<article class="mc-studio-style'+(selected===x.id?' selected':'')+'" data-style="'+x.id+'"><div class="mc-studio-style-preview" style="color:'+x.color+';background:'+x.bg+'">'+esc(x.preview)+'</div><b>'+esc(x.name)+'</b><small>'+esc(x.status)+'</small><button type="button" class="mc-studio-select">'+(selected===x.id?'✓ Selected':'Select')+'</button></article>').join("");
 const colorButtons=colors.map(c=>'<button type="button" class="mc-color-dot'+(color===c?' active':'')+'" data-color="'+c+'" aria-label="'+c+'" title="'+c+'" aria-pressed="'+(color===c)+'"><span class="mc-color-swatch" style="background-color:'+c+' !important"></span></button>').join("");
 const effectButtons=Object.entries(effects).map(([id,n])=>'<button type="button" class="mc-color-effect'+(effect===id?' active':'')+'" data-effect="'+id+'">'+n+'</button>').join("");
 modal('<section class="mc-username-studio"><h2>✨ Username Studio'+(!self?' · @'+esc(target.username||'member'):'')+'</h2><div class="mc-studio-tabs" role="tablist"><button class="active" data-tab="styles" role="tab">🪽 Styles</button><button data-tab="colors" role="tab">🎨 Colors</button><button data-tab="effects" role="tab">✨ Effects</button><button data-tab="settings" role="tab">⚡ Settings</button></div><div class="mc-studio-tab-panel" id="mcStudioTabPanel"></div><footer class="mc-studio-footer"><button type="button" class="primary" id="mcStudioSave">Save Style</button></footer></section>');
 
 const panel=mcGetById("mcStudioTabPanel"),sampleName=esc(target?.displayName||target?.username||"Your name");
 function preview(){const sample=panel.querySelector("#mcStudioSample");if(!sample)return;sample.classList.add("mc-name-color-target","mc-username-effect-target");sample.dataset.username="__mc_username_preview__";sample.dataset.userId="__mc_username_preview__";sample.dataset.nameColor=color;sample.dataset.mcEffect=selected;sample.dataset.decorationEffect=selected;sample.dataset.nameAnimation=effect;sample.dataset.colorEffect=effect;sample.style.setProperty("--mc-color",color);sample.style.setProperty("--mc-strength",strength/100);sample.style.setProperty("--mc-speed",speed/100);sample.style.setProperty("color",color);sample.style.removeProperty("background-image");sample.style.removeProperty("background-clip");sample.style.removeProperty("-webkit-background-clip");if(effect==="rainbow"||effect==="shimmer"||effect==="gold")sample.style.removeProperty("color");}
 function showTab(tab){document.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 if(tab==="styles"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><div class="mc-studio-style-grid">'+styles+'</div>';preview();panel.querySelectorAll("[data-style]").forEach(card=>card.querySelector("button").onclick=()=>{selected=card.dataset.style;panel.querySelectorAll("[data-style]").forEach(x=>{x.classList.toggle("selected",x.dataset.style===selected);x.querySelector("button").textContent=x.dataset.style===selected?"✓ Selected":"Select";});preview();});return;}
 if(tab==="colors"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Color palette</h3><div class="mc-color-palette">'+colorButtons+'</div><label class="mc-custom-color">Custom color <input id="mcStudioCustom" type="color" value="'+color+'"></label>';panel.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{color=b.dataset.color;panel.querySelectorAll("[data-color]").forEach(x=>x.classList.toggle("active",x===b));panel.querySelector("#mcStudioCustom").value=color;preview();});panel.querySelector("#mcStudioCustom").oninput=e=>{color=e.target.value;panel.querySelectorAll("[data-color]").forEach(x=>x.classList.toggle("active",x.dataset.color===color));preview();};preview();return;}
 if(tab==="effects"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Choose one animation</h3><div class="mc-color-effects">'+effectButtons+'</div>';panel.querySelectorAll("[data-effect]").forEach(b=>b.onclick=()=>{effect=b.dataset.effect;panel.querySelectorAll("[data-effect]").forEach(x=>x.classList.toggle("active",x===b));preview();});preview();return;}
 panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Effect intensity</h3><label class="mc-studio-slider">Subtle <input id="mcStudioIntensity" type="range" min="10" max="100" step="5" value="'+strength+'"> Strong <b id="mcStudioIntensityVal">'+strength+'%</b></label><h3>Animation speed</h3><label class="mc-studio-slider">Slow <input id="mcStudioSpeed" type="range" min="10" max="100" step="5" value="'+speed+'"> Fast <b id="mcStudioSpeedVal">'+speed+'%</b></label>';panel.querySelector("#mcStudioIntensity").oninput=e=>{strength=+e.target.value;panel.querySelector("#mcStudioIntensityVal").textContent=strength+"%";preview();};panel.querySelector("#mcStudioSpeed").oninput=e=>{speed=+e.target.value;panel.querySelector("#mcStudioSpeedVal").textContent=speed+"%";preview();};preview();}
 document.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));showTab("styles");
 mcGetById("mcStudioSave").onclick=async function(){this.disabled=true;try{const payload={usernameColor:color,profileColor:color,usernameColorGradient:"",usernameColorEffect:effect,usernameColorIntensity:strength,usernameColorSpeed:speed,usernameDecorationEffect:selected};
 const r=self?await api("/api/settings",{method:"PUT",body:JSON.stringify(payload)}):await api("/api/staff/user/"+encodeURIComponent(target.id)+"/username-style",{method:"PATCH",body:JSON.stringify(payload)});
 if(self){state.user.settings={...(state.user.settings||{}),...(r.settings||{}),...payload};state.user.profileColor=color;mcApplyUsernameEffect(selected);applyUsernameColor();}
 else {Object.assign(target,r.user||{});}
 closeModal();if(!self)await openUser(target.id);toast(self?"Username style saved!":"Username style saved for @"+target.username+"!");}catch(e){toast(e.message||"Couldn't save style.");this.disabled=false;}};
}
function applyUsernameColor(){const st=state.user?.settings||{},color=st.usernameColor||state.user?.profileColor||"#b56cff",own=String(state.user?.username||"").trim().toLowerCase(),ownId=String(state.user?.id||"");document.querySelectorAll(".mc-name-color-target").forEach(el=>{const isOwn=(ownId&&String(el.dataset.userId||"")===ownId)||(own&&String(el.dataset.username||"").trim().toLowerCase()===own);const c=isOwn?color:(el.dataset.nameColor||""),fx=isOwn?(st.usernameColorEffect||"none"):(el.dataset.nameAnimation||"none");el.style.removeProperty("background-image");el.style.removeProperty("background-clip");el.style.removeProperty("-webkit-background-clip");if(c&&fx!=="rainbow"&&fx!=="shimmer")el.style.setProperty("color",c,"important");else el.style.removeProperty("color");el.style.setProperty("--mc-color",c||color);el.style.setProperty("--mc-strength",Number(st.usernameColorIntensity||65)/100);el.style.setProperty("--mc-speed",Number(st.usernameColorSpeed||50)/100);el.dataset.colorEffect=fx;el.dataset.nameAnimation=fx;if(isOwn){delete el.dataset.nameGradient;el.dataset.mcEffect=mcUsernameEffectSaved()||"";}});}
document.addEventListener("DOMContentLoaded",()=>mcApplyUsernameEffect(mcUsernameEffectSaved()));

function closeModal() {
  if(activeWarningNotificationId)return;
  const overlay=mcGetById("modal");
  const body=mcGetById("modalBody");
  if(!overlay)return;
  stopModalMedia(body);
  if(modalHistory.length&&body){
    const previousNodes=modalHistory.pop();
    body.replaceChildren(...previousNodes);
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden","false");
    return;
  }
  const closingContent=body?.firstElementChild||null;
  overlay.classList.remove("warning-modal");
  overlay.classList.add("hidden");
  overlay.setAttribute("aria-hidden","true");
  requestAnimationFrame(()=>{
    if(overlay.classList.contains("hidden")&&body&&body.firstElementChild===closingContent){
      body.replaceChildren();
      modalHistory.length=0;
    }
  });
}

// A chat quick-profile popup is a floating panel: tapping anywhere outside
// its card dismisses only that popup, while taps inside it keep working normally.
if(!window.__quickUserOutsideDismissBound){
  window.__quickUserOutsideDismissBound=true;
  document.addEventListener("pointerdown",event=>{
    const target=event.target;
    // The People panel is intentionally persistent: only its ☰ trigger toggles it.

    const overlay=mcGetById("modal");
    const body=mcGetById("modalBody");
    const quickCard=body?.querySelector(".quick-user-card");
    if(overlay&&!overlay.classList.contains("hidden")&&quickCard&&!quickCard.contains(target)){
      closeModal();
    }
  },true);
}

function modal(html) {
  if(activeWarningNotificationId&&!renderingPersistentWarning)return;
  const overlay=mcGetById("modal");
  const body=mcGetById("modalBody");
  if(!body)return;
  if(!overlay.classList.contains("hidden")){
    // Detach, rather than serialize, so previously attached handlers and form
    // state survive while a child option is open.
    if(body.childNodes.length)modalHistory.push(Array.from(body.childNodes));
  }else{
    modalHistory.length=0;
  }
  body.innerHTML=html;
  // Every panel opened from profile actions gets its own close control.
  // The public profile is the exception: its close button is moved into the
  // profile action row by renderUserProfileModal().
  if(!body.querySelector(".profile-modal")&&!body.querySelector(".dm-chat-header")&&!body.querySelector(".doodle-modal")&&!body.querySelector(".mc-profile-border-shop")) addProfileEditPanelClose();
  overlay.classList.remove("hidden");
  overlay.setAttribute("aria-hidden","false");
}

function nameStickerAccessory(user){const sticker=String(user?.nameSticker||"").replace(/[^a-f0-9]/gi,"");return sticker?'<img class="mc-name-sticker-accessory" width="20" height="20" style="width:20px!important;height:20px!important;min-width:20px!important;max-width:20px!important;min-height:20px!important;max-height:20px!important;object-fit:contain!important;display:inline-block!important;flex:0 0 20px!important;vertical-align:middle!important" src="https://fonts.gstatic.com/s/e/notoemoji/latest/'+sticker+'/512.webp" alt="" title="Equipped name sticker" loading="lazy" decoding="async">':"";}
function nameStickerAccessoryForMessage(message){const sticker=message?.nameSticker||onlinePanelCache.find(u=>String(u.id)===String(message?.userId||""))?.nameSticker||"";return nameStickerAccessory({nameSticker:sticker});}
function avatar(u, cls = "avatar") {
  const name = u?.displayName || u?.username || "?";
  const initial = esc(name.slice(0, 1).toUpperCase());
  const src = String(u?.avatar || "").trim();
  const cachedUser=(u?.id!=null?onlinePanelCache?.find(x=>String(x.id)===String(u.id)):null)||(String(u?.id)===String(state.user?.id)?state.user:null)||{};
  const borderId=String(u?.profileBorderId||u?.profile_data?.profileBorderId||cachedUser.profileBorderId||cachedUser.profile_data?.profileBorderId||"default").replace(/[^a-z0-9-]/gi,"");
  const borderClass=borderId&&borderId!=="default"?" mc-profile-border-"+borderId:"";
  return `
    <div class="${cls}${borderClass}" data-user-id="${esc(u?.id||"")}">
      ${src
        ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('avatar-image-failed');this.parentElement.textContent='${initial}'">`
        : initial}
      ${borderId!=="default"?`<span class="mc-avatar-effect-orbit" aria-hidden="true"></span>`:""}
    </div>
  `;
}

function can(requiredRank) {
  if (!state.user) return false;
  const userRank=rankSystem.normalize(state.user.rank);
  const neededRank=rankSystem.normalize(requiredRank);
  return (rankOrder[userRank] ?? -1) >= (rankOrder[neededRank] ?? 999);
}

function canAccessStaffTarget(user){
  if(!state.user||!user||String(state.user.id)===String(user.id))return false;
  const actorRank=rankSystem.normalize(state.user.rank),targetRank=rankSystem.normalize(user.rank);
  if(targetRank==="DEVELOPER"||user.username==="Maleficent")return false;
  return (rankOrder[targetRank]??999)<(rankOrder[actorRank]??-1);
}
function canFeature(key){
  if(!state.user) return false;
  // News publishing is always available to Admin and every higher staff rank.
  if(key==='publish_news'||key==='news_posting')return (rankOrder[rankSystem.normalize(state.user.rank)]??-1)>=(rankOrder.ADMIN??999);
  const roomRole=String(state.currentRoomRole||'USER').toUpperCase();
  const roomOwnedFeature={
    edit_room:['ROOM_OWNER','ROOM_ADMIN'].includes(roomRole),
    edit_rooms:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    delete_room:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    delete_rooms:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    clear_room:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_clear_own)&&state.featureGrants.room_clear_own.length>0,
    delete_message:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_delete_messages)&&state.featureGrants.room_delete_messages.length>0
  };
  if(roomOwnedFeature[key])return true;
  if(rankSystem.normalize(state.user.rank)==='DEVELOPER') return true;
  if(state.user.username==='Maleficent'&&state.user.rank==='OWNER') return true;
  const permissionMap={create_room:'can_create_rooms',create_rooms:'can_create_rooms',edit_room:'can_edit_rooms',edit_rooms:'can_edit_rooms',delete_room:'can_delete_rooms',delete_rooms:'can_delete_rooms',profile_note:'can_add_notes',manage_staff_accounts:'can_edit_usernames',account_modifications:'can_manage_profiles',manage_profiles:'can_manage_profiles',edit_email:'can_edit_emails',share_gold:'can_share_gold',delete_message:'can_delete_messages'};
  const permission=state.userPermissions?.[permissionMap[key]||key];if(permission)return !!permission.granted;
  const grantKey=key==='publish_news'?'news_posting':key;
  const grantedRanks=state.featureGrants?.[grantKey]||state.featureGrants?.[key];
  if(Array.isArray(grantedRanks))return grantedRanks.map(x=>rankSystem.normalize(x)).includes(rankSystem.normalize(state.user.rank));
  const required=state.featurePermissions?.[key]||state.featurePermissions?.[grantKey];
  return required ? can(required) : false;
}

/* ---------------- AUTH ---------------- */

function setAuthMode(login) {
  mcGetById("tabLogin").classList.toggle("active", login);
  mcGetById("tabRegister").classList.toggle("active", !login);

  document
    .querySelectorAll(".register-only")
    .forEach(el => el.classList.toggle("hidden", login));

  if (mcGetById("confirmPassword")) mcGetById("confirmPassword").classList.toggle("hidden", login);
  if (mcGetById("passwordStrength")) mcGetById("passwordStrength").classList.toggle("hidden", login);
  [mcGetById("displayName"),mcGetById("registerEmail"),mcGetById("dateOfBirth"),mcGetById("gender"),mcGetById("confirmPassword")].forEach(el=>{if(el) el.required=!login;});
  if(mcGetById("dateOfBirth"))mcGetById("dateOfBirth").max=new Date().toISOString().slice(0,10);

  mcGetById("authSubmit").textContent = login ? "Login" : "Register";
  mcGetById("authMsg").textContent = "";
}

mcGetById("tabLogin").onclick = () => setAuthMode(true);
mcGetById("tabRegister").onclick = () => setAuthMode(false);

async function browserDeviceFingerprint(){
  const canvas=document.createElement('canvas');
  canvas.width=220;canvas.height=40;
  const ctx=canvas.getContext('2d');
  if(ctx){ctx.textBaseline='top';ctx.font='14px Arial';ctx.fillStyle='#7f7f7f';ctx.fillRect(10,5,100,20);ctx.fillStyle='#545454';ctx.fillText('Maleficent Chat device',2,2);}
  const material=[navigator.userAgent,screen.width,Intl.DateTimeFormat().resolvedOptions().timeZone,canvas.toDataURL()||''].join('|');
  if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(material));return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
  return btoa(unescape(encodeURIComponent(material))).slice(0,2000);
}

if (mcGetById("password")) mcGetById("password").addEventListener("input",()=>{
  if (mcGetById("tabRegister").classList.contains("active")) {
    const p=mcGetById("password").value; let score=0;
    if(p.length>=8)score++; if(/[A-Z]/.test(p))score++; if(/[0-9]/.test(p))score++; if(/[^A-Za-z0-9]/.test(p))score++;
    mcGetById("passwordStrength").textContent="Password strength: "+(["Weak","Fair","Good","Strong","Very strong"][score]);
  }
});

mcGetById("authForm").onsubmit = async e => {
  e.preventDefault();

  try {
    const login =
      mcGetById("tabLogin").classList.contains("active");

    const result = await api(
      login ? "/api/login" : "/api/register",
      {
        method: "POST",
        body: JSON.stringify({
          username: mcGetById("username").value.trim(),
          displayName: mcGetById("displayName").value.trim(),
          email: mcGetById("registerEmail")?.value.trim(),
          dateOfBirth: mcGetById("dateOfBirth")?.value,
          gender: mcGetById("gender")?.value,
          password: mcGetById("password").value,
          confirmPassword: mcGetById("confirmPassword")?.value,
          deviceFingerprint: login ? undefined : await browserDeviceFingerprint()
        })
      }
    );

    if (result.token) safeStorage.setItem("mc_token", result.token);
    // A successful login must not be discarded just because the optional
    // bootstrap request fails. Keep the authenticated user and open the app;
    // bootstrap can be retried on the next refresh.
    state.user = result.user;
    state.featurePermissions = {};
    state.featureGrants = {};
    state.userPermissions = {};
    try {
      const boot = await api("/api/bootstrap");
      state.user = boot.user || result.user;
      state.featurePermissions = boot.featurePermissions || {};
      state.featureGrants = boot.settings?.feature_grants || {};
      state.userPermissions = boot.userPermissions || {};
    } catch (bootstrapError) {
      console.warn("Login succeeded but bootstrap failed; continuing with the authenticated user.", bootstrapError);
    }

    await startAuthenticatedAppSafely();
  } catch (error) {
    mcGetById("authMsg").textContent = error.message;
    if(/you have been banned/i.test(String(error.message||""))){showBanLock(error.reason||String(error.message).replace(/^.*you have been banned\s*/i,"").replace(/^[:.\-]\s*/,"")||"Community rules");}
    else if(/you have been kicked/i.test(String(error.message||"")) && error.kickedUntil){showKickLock(error.kickedUntil,error.reason||"Community rules");}
  }
};

// Mark the bundle ready only after the login handler has been registered.
window.__MC_APP_READY__ = true;

mcGetById("logout").onclick = async () => {
  try {
    await api("/api/logout", {
      method: "POST"
    });
  } finally {
    safeStorage.removeItem("mc_token");
    location.reload();
  }
};

let actionLockTimer=null;


function clearActionLock(){if(actionLockTimer)clearTimeout(actionLockTimer);actionLockTimer=null;const box=mcGetById("actionLock");if(box){box.classList.add("hidden");box.innerHTML="";box.dataset.lockType="";}}

// Socket.IO provides instant delivery; REST reconciliation is the safety net
// for missed events, background suspension, and transient connection failures.
let roomMessageSyncTimer=null;
let roomMessageSyncInFlight=false;
let roomMessageSyncSignature="";
let activeDMSyncTimer=null;
let activeDMSyncInFlight=false;
let activeDMSyncSignature="";
async function refreshRoomMessageList(roomId,{force=false}={}){
  if(!state.user||!roomId||String(state.currentRoom)!==String(roomId))return false;
  const requestedRoom=String(roomId);
  const data=await api("/api/rooms/"+encodeURIComponent(requestedRoom)+"/messages");
  if(String(state.currentRoom)!==requestedRoom||!Array.isArray(data.messages))return false;
  const list=mcGetById("messages");if(!list)return false;
  const incoming=data.messages;
  // A history request can finish after a Socket.IO event has appended a newer
  // message. Merge by ID so a slower REST response cannot erase live delivery.
  const merged=new Map(incoming.map(message=>[String(message.id),message]));
  for(const liveMessage of (Array.isArray(state.messages)?state.messages:[])){
    if(String(liveMessage.roomId)!==requestedRoom)continue;
    const key=String(liveMessage.id),serverMessage=merged.get(key);
    merged.set(key,serverMessage?{...serverMessage,...liveMessage}:liveMessage);
  }
  const reconciled=[...merged.values()]
    .filter(message=>!message.expiresAt||Number(message.expiresAt)>Date.now())
    .sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const knownIds=new Set((Array.isArray(state.messages)?state.messages:[]).map(message=>String(message.id)));
  for(const message of reconciled){
    if(isFireworksWishMessage(message)&&!knownIds.has(String(message.id)))showFireworksWishPopup(message);
  }
  const signature=requestedRoom+":"+reconciled.map(m=>JSON.stringify([m.id,m.text,m.edited,m.deleted,m.pinned,m.reactions,m.attachment,m.expiresAt])).join("|");
  if(!force&&signature===roomMessageSyncSignature)return true;
  const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
  state.messages=reconciled;
  list.innerHTML=reconciled.map(messageHTML).join("");
  roomMessageSyncSignature=signature;
  if(nearBottom)list.scrollTop=list.scrollHeight;
  return true;
}
function startRoomMessageBackgroundSync(){
  if(roomMessageSyncTimer)clearInterval(roomMessageSyncTimer);
  roomMessageSyncTimer=setInterval(async()=>{
    const roomId=String(state.currentRoom||"");
    if(!state.user||!roomId||roomMessageSyncInFlight||document.hidden)return;
    roomMessageSyncInFlight=true;
    try{await refreshRoomMessageList(roomId);}
    catch(error){console.warn("Background room-message sync failed:",error?.message||error);}
    finally{roomMessageSyncInFlight=false;}
  },8000);
}

async function refreshActiveDMMessageList(peerId){
  if(!state.user||!peerId||String(state.dmUserId)!==String(peerId))return false;
  const requestedPeer=String(peerId);
  const data=await api("/api/dm/"+encodeURIComponent(requestedPeer));
  if(String(state.dmUserId)!==requestedPeer||!Array.isArray(data.messages))return false;
  const list=mcGetById("dmMessages");
  const incoming=data.messages;
  // Keep Socket.IO messages that arrived while this history request was in flight.
  const merged=new Map(incoming.map(message=>[String(message.id),message]));
  for(const liveMessage of (Array.isArray(state.dmMessages)?state.dmMessages:[])){
    const key=String(liveMessage.id),serverMessage=merged.get(key);
    merged.set(key,serverMessage
      ?{...serverMessage,...liveMessage,read:!!(serverMessage.read||liveMessage.read),deleted:!!(serverMessage.deleted||liveMessage.deleted)}
      :liveMessage);
  }
  const reconciled=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const signature=requestedPeer+":"+reconciled.map(m=>JSON.stringify([m.id,m.message,m.text,m.edited,m.deleted,m.read,m.reactions,m.attachment,m.expiresAt,m.data])).join("|");
  state.dmMessages=reconciled;
  if(list){
    const count=mcGetById("dmSearchCount");if(count)count.textContent=incoming.length+" messages";
    // Polling remains the recovery path, but don't rebuild hundreds of message
    // nodes every 8 seconds when the conversation has not changed.
    if(signature===activeDMSyncSignature&&list.childElementCount>0)return true;
    const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
    list.innerHTML=reconciled.length?reconciled.map(m=>dmMessageHTML(m,reconciled,state.dmPeerUser||{})).join(""):'<p class="muted">No private messages yet.</p>';
    if(nearBottom)list.scrollTop=list.scrollHeight;
    activeDMSyncSignature=signature;
  }
  return true;
}

// Socket.IO is the instant delivery path. This low-frequency, single-flight
// recovery catches messages missed during mobile background suspension or a
// transient socket gap, without reloading the page or touching session state.
function startActiveDMMessageBackgroundSync(){
  if(activeDMSyncTimer)clearInterval(activeDMSyncTimer);
  activeDMSyncTimer=setInterval(async()=>{
    const peerId=String(state.dmUserId||"");
    if(!state.user||!peerId||activeDMSyncInFlight||document.hidden)return;
    activeDMSyncInFlight=true;
    try{await refreshActiveDMMessageList(peerId);}
    catch(error){console.warn("Background private-message recovery failed:",error?.message||error);}
    finally{activeDMSyncInFlight=false;}
  },8000);
}

async function authenticateSocketAndJoinRoom(socket=state.socket, syncHistory=true) {
  if(!socket || !socket.connected || !state.user) return false;
  return new Promise(resolve=>{
    socket.emit("auth",{token:safeStorage.getItem("mc_token")||""},async ack=>{
      if(!ack?.ok || socket!==state.socket || !socket.connected){resolve(false);return;}
      let access=state.currentRoom&&window.__mcRoomJoinTokens?.[String(state.currentRoom)]?{roomId:String(state.currentRoom),joinToken:window.__mcRoomJoinTokens[String(state.currentRoom)]}:null;
      if(!access){try{access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");}catch{}}
      if(!state.currentRoom || String(access?.roomId??"")!==String(state.currentRoom) || !access?.joinToken){resolve(true);return;}
      // Wait until the server confirms this socket has joined the room.
      // Otherwise a message sent immediately after joining can race the subscription.
      socket.emit("join-room",access,async joinAck=>{
        if(!joinAck?.ok || socket!==state.socket || !socket.connected){resolve(false);return;}
        if(!syncHistory){resolve(true);return;}
        const roomId=String(state.currentRoom);
        try{
          const data=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages");
          if(socket!==state.socket || !socket.connected || String(state.currentRoom)!==roomId){resolve(false);return;}
          state.messages=Array.isArray(data.messages)?data.messages:[];
          const list=mcGetById("messages");
          if(list){list.innerHTML=state.messages.map(messageHTML).join("");list.scrollTop=list.scrollHeight;}
        }catch(error){
          console.warn("Room message resync failed:",error?.message||error);
        }
        resolve(true);
      });
    });
  });
}

/* ---------------- START ---------------- */

/* ---------------- START ---------------- */

async function start() {
  checkUnderConstruction();
  mcGetById("auth").classList.add("hidden");
  mcGetById("app").classList.remove("hidden");

  // Restore the saved device push subscription after every login/session restore.
  syncSiteNotificationState().catch(error=>console.warn("Push notification state restore failed:",error?.message||error));
  // Restore any outstanding warning immediately on login, independent of socket state.
  loadPendingWarning().catch(error=>console.warn("Pending warning restore failed:",error?.message||error));
  updateNav();
  applyTheme(state.user?.settings?.theme||state.user?.theme||'obsidian');
  if(state.user?.banned) showBanLock(state.user.banReason||"Community rules"); else if(state.user?.kickedUntil&&state.user.kickedUntil>Date.now()) showKickLock(state.user.kickedUntil,state.user.kickReason||"Community rules"); else clearActionLock();

  if (state.socket) {
    try {
      state.socket.disconnect();
    } catch {}
  }

  state.socket = io();
  // Reconcile the open room every 2 seconds. Socket.IO remains the instant path;
  // this catches any event missed by a sleeping or temporarily disconnected client.
  startRoomMessageBackgroundSync();
  startActiveDMMessageBackgroundSync();
  state.socket.io.opts.reconnection = true;
  state.socket.io.opts.reconnectionAttempts = Infinity;
  state.socket.io.opts.reconnectionDelay = 500;
  state.socket.io.opts.reconnectionDelayMax = 5000;
  // Socket.IO handles all live room and private-message delivery.
  state.socket.on("under-construction:status",payload=>{
    if(payload?.enabled&&!isOwnerExempt())showConstructionPanel(payload.until);
    else hideConstructionPanel();
    const toggle=mcGetById("staffUnderConstructionToggle");
    if(toggle&&isOwnerExempt()){toggle.checked=!!payload?.enabled;toggle.setAttribute("aria-checked",toggle.checked?"true":"false");}
    const statusLabel=mcGetById("staffConstructionStatus");
    if(statusLabel){statusLabel.textContent=payload?.enabled?"ON · Maintenance enabled":"OFF · Site open";statusLabel.classList.toggle("is-on",!!payload?.enabled);}
  });
  state.socket.on("room:theme",data=>{if(!data?.roomId||!data?.theme)return;const room=state.rooms.find(r=>String(r.id)===String(data.roomId));if(room)room.roomTheme=data.theme;});
  state.socket.on("gold:update",data=>{ if(state.user&&data?.gold!==undefined){state.user.gold=data.gold; updateNav();}});
  state.socket.on("wallet:update",data=>{if(!state.user||String(data?.userId)!==String(state.user.id))return;if(data.diamonds!==undefined)state.user.diamonds=Number(data.diamonds)||0;if(data.gold!==undefined)state.user.gold=Number(data.gold)||0;updateNav();if(state.view==="wallet")loadWallet().catch(()=>{});});

  state.socket.on("connect", () => {
    loadNotifications();
    // A connect event can fire before or after the login flow joins the age-appropriate chat.
    // Authenticate and restore room membership first, then reconcile both live
    // channels so messages missed while offline appear without reopening a view.
    const connectedSocket=state.socket;
    authenticateSocketAndJoinRoom(connectedSocket,true).then(ok=>{
      if(!ok||connectedSocket!==state.socket||!connectedSocket.connected)return;
      if(state.dmUserId)refreshActiveDMMessageList(String(state.dmUserId)).catch(error=>console.warn("Private-message reconnect recovery failed:",error?.message||error));
      loadDMList().catch(error=>console.warn("Post-reconnect inbox sync failed:",error?.message||error));
      refreshTopDMUnreadBadge();
    }).catch(error=>console.warn("Socket recovery failed:",error?.message||error));
  });
  // Socket.IO can finish its first handshake before listeners are attached on slow/older clients.
  // If it is already connected here, perform the same authentication/join recovery explicitly.
  if(state.socket.connected){
    authenticateSocketAndJoinRoom(state.socket,true).then(ok=>{
      if(ok&&state.dmUserId)refreshActiveDMMessageList(String(state.dmUserId)).catch(error=>console.warn("Initial private-message recovery failed:",error?.message||error));
    }).catch(error=>console.warn("Initial socket recovery failed:",error?.message||error));
  }
  state.socket.on("room-error",d=>{
    toast(d?.error||"Could not join room.");
    if(d?.roomId&&String(d.roomId)===String(state.currentRoom)){
      try{const access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(access?.roomId)===String(d.roomId))safeStorage.removeItem("mc_room_join");}catch{}
      state.currentRoom=null;state.currentRoomRole="USER";state.messages=[];
      if(mcGetById("messages"))mcGetById("messages").innerHTML="";
      try{const fallbackRoom=roomForAgeRouting();joinRoom(fallbackRoom.id).catch(()=>renderRooms());}catch{renderRooms();}
    }
  });
  state.socket.on("dm-typing",d=>{
    if(String(d?.recipientId||"")!==String(state.user?.id)||String(d?.userId||"")!==String(state.dmUserId))return;
    const status=mcGetById("dmTypingStatus");
    if(!status||!state.dmUserId)return;
    clearTimeout(state.dmTypingResetTimer);
    status.textContent=d?.typing?((typeof d.user==="string"?d.user:"Someone")+" is typing…"):"Quote a message to reply · Attach photos or files";
    if(d?.typing)state.dmTypingResetTimer=setTimeout(()=>{if(status.isConnected)status.textContent="Quote a message to reply · Attach photos or files";},3500);
  });

  state.socket.on('rooms_updated', async()=>{try{await loadRooms();renderRooms();renderSidebarRoomList();renderRoomQuickNav();}catch{}});
  state.socket.on("connect",()=>{loadRooms().catch(()=>{});});

  state.socket.on("username:style:update",payload=>{
    const uid=String(payload?.userId||''),settings=payload?.settings||{};
    if(!uid)return;
    document.querySelectorAll('.mc-name-color-target[data-user-id="'+CSS.escape(uid)+'"],.mc-username-effect-target[data-user-id="'+CSS.escape(uid)+'"]').forEach(el=>{
      el.dataset.nameColor=settings.usernameColor||payload.profileColor||'';
      el.dataset.nameGradient=settings.usernameColorGradient||'';
      el.dataset.nameAnimation=settings.usernameColorEffect||'none';
      el.dataset.colorEffect=settings.usernameColorEffect||'none';
      el.dataset.mcEffect=settings.usernameDecorationEffect||'';el.dataset.decorationEffect=settings.usernameDecorationEffect||'';
      el.style.setProperty('--mc-color',settings.usernameColor||payload.profileColor||'');
      el.style.setProperty('--mc-strength',Number(settings.usernameColorIntensity||65)/100);
      el.style.setProperty('--mc-speed',Number(settings.usernameColorSpeed||50)/100);
    });
    applyUsernameColor();
    loadUsers().catch(()=>{});
  });
  state.socket.on("presence", () => {
    // Refresh the visible public profile's status and room without closing the profile.
    const profileModal=document.querySelector("#modal .profile-modal");
    const profileUserId=profileModal?.getAttribute("data-sf-user-id");
    if(profileUserId){
      api("/api/users/"+encodeURIComponent(profileUserId)+"/profile").then(data=>{
        const liveUser=data?.user;if(!liveUser)return;
        const status=profileModal.querySelector(".profile-live-status");
        const room=profileModal.querySelector(".profile-live-room");
        if(status)status.textContent=liveUser.online?"Online":"Offline";
        if(room)room.textContent=liveUser.online&&liveUser.currentRoom
          ?((liveUser.currentRoom.icon?liveUser.currentRoom.icon+" ":"")+(liveUser.currentRoom.name||"Chat"))
          :"Not in a room";
      }).catch(()=>{});
    }
    // Room occupancy affects both the room list and the horizontal room shortcuts,
    // including while the user is already chatting inside a room.
    clearTimeout(window.__mcRoomPresenceTimer);
    window.__mcRoomPresenceTimer=setTimeout(async()=>{
      try{
        const data=await api("/api/rooms");
        if(Array.isArray(data.rooms)){
          state.rooms=sanitizeRoomList(data.rooms);
          renderRooms();
        }else renderRoomQuickNav();
      }catch{renderRoomQuickNav();}
    },450);
    const onlinePanel=mcGetById("onlinePanel");
    if(onlinePanel && !onlinePanel.classList.contains("hidden")) renderOnline(onlinePanelTab);
    if(state.view==="users")loadUsers().catch(()=>{});
  });

  state.socket.on("message", message => {
    if (String(message.roomId) === String(state.currentRoom)) {
      const messageId=String(message.id||"");
      const alreadyRendered=messageId&&Array.from(document.querySelectorAll("[data-mid]")).some(node=>String(node.dataset.mid)===messageId);
      if(!alreadyRendered){
        appendMessage(message);
        if (document.hidden && String(message.userId||"")!==String(state.user?.id)) showSiteNotification(message.displayName||message.username||"New message", String(message.text||"New room message").slice(0,180), "rooms");
      }
    }
  });

  state.socket.on("system-message", notice => {
    // Room IDs can arrive as numbers from one path and strings from another.
    // Normalize before comparing so Aurora/system notices are not silently dropped.
    if(!notice?.roomId || String(notice.roomId)===String(state.currentRoom)) {
      appendMessage({...notice,system:true});
    }
  });
  state.socket.on("gravity:invite", invite => window.GravityRun && window.GravityRun.showInvite(invite));

  state.socket.on("message:update", message => {
    if(message?.deleted){
      state.messages=(state.messages||[]).filter(item=>String(item.id)!==String(message.id));
      const element=document.querySelector(`[data-mid="${message.id}"]`);
      if(element)element.remove();
      return;
    }
    const index=(state.messages||[]).findIndex(item=>String(item.id)===String(message.id));
    if(index>=0)state.messages[index]={...state.messages[index],...message};
    const element=document.querySelector(`[data-mid="${message.id}"]`);
    if(element)element.outerHTML=messageHTML(message);
  });

  state.socket.on("message:delete", data => {
    state.messages=(state.messages||[]).filter(message=>String(message.id)!==String(data.id));
    const element=document.querySelector(`[data-mid="${data.id}"]`);
    if(element)element.remove();
  });

  state.socket.on("room:kicked", data => {
    if(String(data?.roomId)!==String(state.currentRoom))return;
    try{const access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(access?.roomId)===String(data.roomId))safeStorage.removeItem("mc_room_join");}catch{}
    state.currentRoom=null;state.currentRoomRole="USER";
    mcGetById("viewRooms")?.classList.remove("chatting","main-room-chat");mcGetById("chatWrap")?.classList.add("hidden");
    state.messages=[];
    if(mcGetById("messages"))mcGetById("messages").innerHTML="";
    toast("You were removed from this room. Reason: "+String(data?.reason||"Room rules"));
    try{const fallbackRoom=roomForAgeRouting();if(String(fallbackRoom.id)!==String(state.currentRoom))joinRoom(fallbackRoom.id).catch(()=>renderRooms());}catch{renderRooms();}
  });
  state.socket.on("room:clear", () => {
    if (state.currentRoom) {
      state.messages=(state.messages||[]).filter(m=>String(m.roomId)!==String(state.currentRoom));
      mcGetById("messages").innerHTML = "";
      toast("Room cleared by staff.");
    }
  });
  state.socket.on("site:messages-cleared",()=>{state.messages=[];if(mcGetById("messages"))mcGetById("messages").innerHTML="";if(state.dmUserId)openDM(state.dmUserId);if(state.currentRoom)toast("Owner cleared all site chat messages.");});

  state.socket.on("typing", data => {
    if(String(data?.roomId||"")!==String(state.currentRoom||""))return;
    const indicator=mcGetById("typing");
    if(!indicator)return;
    clearTimeout(state.roomTypingResetTimer);
    indicator.textContent=data?.typing? `${esc(data.user)} is typing…`:"";
    if(data?.typing)state.roomTypingResetTimer=setTimeout(()=>{if(indicator.isConnected)indicator.textContent="";},3500);
  });

  state.socket.on("notification", data => {
    loadNotifications();
    if(document.hidden)showSiteNotification(data?.title||"Maleficent Chat",String(data?.message||data?.body||"You have a new notification").slice(0,180),"notifications");
  });
  state.socket.on("room:announcement",()=>{if(state.currentRoom)loadRoomAnnouncements(state.currentRoom)});
  state.socket.on("room:announcement-delete",()=>{if(state.currentRoom)loadRoomAnnouncements(state.currentRoom)});
  state.socket.on("kick-lock", data => {
    safeStorage.removeItem("mc_token");safeStorage.removeItem("mc_room_join");
    mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
    showKickLock(data?.kickedUntil||data?.until,data?.reason);
    try{state.socket?.disconnect();}catch{}
  });
  state.socket.on("ban-lock", data => {
    safeStorage.removeItem("mc_token");safeStorage.removeItem("mc_room_join");
    mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
    showBanLock(data?.reason);
    try{state.socket?.disconnect();}catch{}
  });
  state.socket.on("mute-notice", data => {
    showMuteBanner(data?.until||Date.now()+Math.max(1,Number(data?.minutes)||1)*60000,data?.reason||"");
    loadNotifications();
  });
  state.socket.on("warning-popup", data => {
    // Show immediately from the live event, then reconcile with the durable
    // unread notification record so the same warning survives offline periods.
    if(data?.id)showPersistentWarning({id:String(data.id),type:"warning",text:data.reason||"Please review the community rules."});
    loadNotifications();
  });
  state.socket.on("news", () => {
    if(state.view==="news") loadNews();
  });
  state.socket.on("brand-news", () => {
    if(state.view==="brandNews") loadBrandNews();
  });

  state.socket.on("dm-updated", payload => {
    const updated=payload?.message;
    if(!updated?.id)return;
    state.dmMessages=(state.dmMessages||[]).map(message=>String(message.id)===String(updated.id)?{...message,...updated}:message).filter(message=>!message.deleted);
    const peer=String(state.dmUserId||""),from=String(updated.from??""),to=String(updated.to??"");
    if(peer&&(from===peer||to===peer)){
      const list=mcGetById("dmMessages");
      if(list&&state.dmPeerUser){
        list.innerHTML=state.dmMessages.map(message=>dmMessageHTML(message,state.dmMessages,state.dmPeerUser)).join("")||'<p class="muted">No private messages yet.</p>';
        list.scrollTop=list.scrollHeight;
      }
    }
    loadDMList().catch(()=>{});
  });
  state.socket.on("dm", message => {
    refreshTopDMUnreadBadge();
    const from=String(message?.from??message?.senderId??message?.fromId??"");
    const to=String(message?.to??message?.receiverId??message?.toId??"");
    const myId=String(state.user?.id??"");
    if(from!==myId){const sender=from==="system-bot"?"System Bot":(message?.displayName||message?.username||"Someone");const notice=sender+" has sent you a private message";if(document.hidden)showSiteNotification("💌 @"+sender,notice,"messages",`/?dm=${encodeURIComponent(from)}`);else showPrivateMessagePopup(message);}
    const peer=state.dmPeerUser;
    const activePeerId=String(state.dmUserId??"");
    if(message && peer && activePeerId && (from===activePeerId||to===activePeerId) && (from===myId||to===myId)){
      // Append the new message in place. Reopening the conversation on every
      // socket event refetched the full user directory and conversation history.
      state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
      if(!state.dmMessages.some(item=>String(item.id)===String(message.id))){
        state.dmMessages.push(message);
        const list=mcGetById("dmMessages");
        if(list){
          const empty=list.querySelector(".muted");
          if(empty)empty.remove();
          list.insertAdjacentHTML("beforeend",dmMessageHTML(message,state.dmMessages,peer));
          list.scrollTop=list.scrollHeight;
        }
      }
      if(from!==myId) api("/api/dm/"+encodeURIComponent(from)+"/read",{method:"POST"}).catch(()=>{});
      loadDMList().catch(()=>{});
    }else{
      loadDMList().catch(()=>{});
      toast("New private message");
    }
  });
  state.socket.on("dm-read", payload => {
    const from=String(payload?.from||""),to=String(payload?.to||""),myId=String(state.user?.id||"");
    if(!from||!to||from!==myId)return;
    const peerId=String(state.dmUserId||"");
    if(peerId!==to)return;
    state.dmMessages=(state.dmMessages||[]).map(message=>
      String(message.from)===from&&String(message.to)===to?{...message,read:true}:message
    );
    const list=mcGetById("dmMessages");
    if(list&&state.dmPeerUser){
      list.innerHTML=state.dmMessages.map(message=>dmMessageHTML(message,state.dmMessages,state.dmPeerUser)).join("")||'<p class="muted">No private messages yet.</p>';
    }
  });

  // Keep the room directory completely out of view during sign-in. Members should
  // land straight in their age-appropriate room, without an intermediate room-picker
  // screen flashing while the room list and join request are loading.
  state.view = "rooms";
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  mcGetById("viewRooms")?.classList.add("hidden");
  document.querySelectorAll(".nav[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === "rooms"));

  await loadRooms();

  // Resolve the destination from a fresh server room list and join it in the
  // same login flow. Never expose the room directory as a required intermediate step.
  const bootParams=new URL(window.location.href).searchParams;
  state.returnRoomId=bootParams.get("returnRoomId")||null;
  let joined=false;
  let lastJoinError="";
  for(let attempt=0;attempt<6&&!joined;attempt++){
    try{
      const latest=await api("/api/rooms");
      if(Array.isArray(latest.rooms))state.rooms=sanitizeRoomList(latest.rooms);
      state.roomListMode="all";
      renderRooms();
      const requestedRoom=attempt===0&&state.returnRoomId?state.rooms.find(room=>String(room.id)===String(state.returnRoomId)):null;
      const targetRoom=requestedRoom||roomForMainChat();
      joined=await joinRoom(String(targetRoom.id),{silent:true});
      if(!joined)lastJoinError="The server did not complete the room join.";
    }catch(error){
      lastJoinError=String(error?.message||error);
      if(attempt===0)console.warn("Automatic age-room routing is waiting for room setup:",lastJoinError);
    }
    if(!joined&&attempt<5)await new Promise(resolve=>setTimeout(resolve,500+attempt*500));
  }
  // The room directory is not part of the signed-in flow. The chat is now
  // a sibling of the directory, so keep the picker hidden after successful entry.
  if(joined){
    mcGetById("viewRooms")?.classList.remove("hidden");
  }else{
    mcGetById("viewRooms")?.classList.add("hidden");
    console.error("Automatic age-room entry failed after retries:",lastJoinError);
    toast("We couldn't open your age-appropriate room automatically. Please contact staff. "+lastJoinError);
  }
  await loadNotifications();
  if(bootParams.get("staffSpace")==="1"){
    state.view="management";
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="management"));
    await renderView();
  }
  // Notification Reply/Open actions deep-link directly into the sender conversation.
  const notificationPeer=new URL(window.location.href).searchParams.get("dm");
  if(notificationPeer){
    await openDM(notificationPeer);
    window.history.replaceState({},document.title,window.location.pathname+window.location.hash);
    requestAnimationFrame(()=>{mcGetById("dmText")?.focus();});
  }
}


// Keep a frontend initialization failure from leaving the signed-in screen blank.
// If the full app startup fails, recover the authenticated shell and try to join Main Chat directly.
async function startAuthenticatedAppSafely(){
  try{
    await start();
    if(state.user?.mutedUntil&&(Number(state.user.mutedUntil)||Date.parse(state.user.mutedUntil))>Date.now())showMuteBanner(state.user.mutedUntil,state.user.muteReason||"");
  }catch(error){
    console.error("Maleficent Chat startup failed; attempting Main Chat recovery:",error);
    mcGetById("auth")?.classList.add("hidden");
    mcGetById("app")?.classList.remove("hidden");
    document.querySelectorAll(".view").forEach(view=>view.classList.add("hidden"));
    const roomsView=mcGetById("viewRooms");
    roomsView?.classList.remove("hidden");
    state.view="rooms";
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="rooms"));
    try{
      await loadRooms();
      const room=roomForMainChat();
      const recovered=await joinRoom(String(room.id),{silent:true});
      if(!recovered)throw new Error("Main Chat join did not complete.");
      roomsView?.classList.remove("hidden");
      toast("Chat restored. You are in Main Chat.");
    }catch(recoveryError){
      console.error("Main Chat recovery failed:",recoveryError);
      roomsView?.classList.add("hidden");
      const message=mcGetById("authMsg");
      if(message)message.textContent="Chat could not start: "+String(recoveryError?.message||recoveryError);
      toast("Main Chat could not open: "+String(recoveryError?.message||recoveryError));
    }
  }
}

async function bootstrap() {
  let data=null,lastError=null;
  // A short transient API/network failure during a mobile page restore should
  // not strand a valid signed-in user at the login screen. Retry once without
  // discarding the durable token or changing any account data.
  for(let attempt=0;attempt<2;attempt++){
    try{data=await api("/api/bootstrap");lastError=null;break;}
    catch(error){
      lastError=error;
      const retryable=!Number(error?.status)||Number(error.status)>=500;
      if(!retryable||attempt===1)break;
      await new Promise(resolve=>setTimeout(resolve,700));
    }
  }
  if(!data){
    const error=lastError||new Error("Could not restore your session.");
    // A kicked or banned account is intentionally rejected by bootstrap.
    if(/you have been kicked/i.test(String(error?.message||""))&&error?.kickedUntil){
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showKickLock(error.kickedUntil,error.reason||"Community rules");
    }else if(/you have been banned/i.test(String(error?.message||""))){
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showBanLock(error.reason||"Community rules");
    }else if(mcGetById("authMsg")){
      mcGetById("authMsg").textContent=Number(error?.status)===401
        ?"Your session has expired. Please sign in again."
        :"Could not restore your session. Please try again. "+String(error?.message||"");
    }
    return;
  }
  if(data.user){
    state.user=data.user;
    state.featurePermissions=data.featurePermissions||{};
    state.featureGrants=data.settings?.feature_grants||{};
    state.modeManagement=data.settings?.mode_management||{};
    state.userPermissions=data.userPermissions||{};
    await startAuthenticatedAppSafely();
  }
}

/* ---------------- NAVIGATION ---------------- */

function updateNav() {
  if (!state.user) return;

  mcGetById("meMini").innerHTML = `
    ${avatar(state.user)}
    <div class="me-mini-copy"><b>${esc(state.user.displayName)}</b><small>${rank(state.user.rank)} · Lv ${state.user.level || 1}</small></div>
  `;

  if (mcGetById("topProfile")) {
    mcGetById("topProfile").innerHTML = avatar(state.user, "top-avatar");
  }

  const staffSpaceLabels={MOD:"Mod Space",ADMIN:"Admin Space",SUPER_ADMIN:"Super Admin Space",ELITE:"Elite Space",GUARDIAN:"Guardian Space",COOWNER:"CoOwner Space",OWNER:"Owner Space",DEVELOPER:"Developer Space"};
  const currentStaffRank=rankSystem.normalize(state.user?.rank);
  const aiCompanionRanks=["PREMIUM","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  document.querySelectorAll("#aiCompanionNav").forEach(el=>el.classList.toggle("hidden",!aiCompanionRanks.includes(currentStaffRank)));
  const canOpenStaffSpace=Object.prototype.hasOwnProperty.call(staffSpaceLabels,currentStaffRank)||canFeature("view_staff_dashboard");
  document.querySelectorAll(".staff-only").forEach(el =>
    el.classList.toggle("hidden", !canOpenStaffSpace)
  );
  const managementLabel=mcGetById("managementSpaceNavLabel");
  if(managementLabel) managementLabel.textContent=staffSpaceLabels[currentStaffRank]||"Staff Dashboard";
  const reportButton=mcGetById("topFlag");
  if(reportButton) reportButton.classList.toggle("hidden", !can("MOD")&&!canFeature("view_staff_dashboard"));

  document
    .querySelectorAll(".owner-only")
    .forEach(el =>
      el.classList.toggle(
        "hidden",
        !(
          (rankSystem.normalize(state.user.rank) === "DEVELOPER" || (rankSystem.normalize(state.user.rank) === "OWNER" && state.user.username === "Maleficent"))
        )
      )
    );

  document
    .querySelectorAll(".admin-only")
    .forEach(el =>
      el.classList.toggle("hidden", !can("ADMIN"))
    );

  // News publishing follows the actual feature-grant policy, not a hard-coded
  // ADMIN class. This keeps the button in sync with Owner Space grants.
  const newsPublishButton=mcGetById("publishNews");
  if(newsPublishButton)newsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));
  const brandNewsPublishButton=mcGetById("publishBrandNews");
  if(brandNewsPublishButton)brandNewsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));

  // Room creation is Premium+ by default; staff ranks are explicitly eligible too.
  const roomCreatorRanks=["PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  const mayCreateRooms=roomCreatorRanks.includes(rankSystem.normalize(state.user?.rank))||canFeature("create_room")||canFeature("create_rooms");
  document.querySelectorAll("#newRoom, .room-create-button").forEach(el=>el.classList.toggle("hidden",!mayCreateRooms));
  document.querySelectorAll(".coowner-only").forEach(el=>{
    if(el.id==="newRoom"||el.classList.contains("room-create-button")) el.classList.toggle("hidden",!mayCreateRooms);
  });
}

function renderSidebarRoomList(){
  const root=mcGetById("roomsNavList");
  if(!root)return;
  const rooms=sortRoomsForNavigation((Array.isArray(state.rooms)?state.rooms:[]).filter(room=>!isParallelSplitRoom(room)));
  const roomItems=rooms.map(room=>{
    const active=String(state.currentRoom)===String(room.id);
    const locked=room.locked??!!room.passwordHash;
    return `<button type="button" class="rooms-nav-item ${active?'active':''}" data-sidebar-room-id="${esc(room.id)}" title="${esc(room.name)}">
      <span class="rooms-nav-item-icon">${room.banner?`<img src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")}</span>
      <span class="rooms-nav-item-name">${esc((room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim()))?"Main Chat":(room.name||"Chat"))}</span>
      ${locked?'<span class="rooms-nav-item-lock">🔒</span>':''}
      <span class="rooms-nav-join-label">${active?"✓ Joined":"Join"}</span>
      <span class="rooms-nav-item-count">${Number(room.onlineCount||0)}</span>
    </button>`;
  }).join("");
  root.innerHTML=roomItems||'<div class="rooms-nav-empty">No rooms available</div>';
  // Restore the More option at the bottom of the room list.
  const more=document.createElement("button");
  more.type="button";
  more.className="rooms-nav-more";
  more.id="roomsNavMore";
  more.innerHTML='<span aria-hidden="true">⋯</span><span>More</span>';
  more.setAttribute("aria-label","More room options");
  root.appendChild(more);
  // Give every room its own compact gear and icon-only action strip.
  root.querySelectorAll(".rooms-nav-item").forEach(item=>{
    const roomId=String(item.dataset.sidebarRoomId||"");
    const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
    if(!room)return;
    const rank=rankSystem.normalize(state.user?.rank);
    const canPin=["COOWNER","OWNER","DEVELOPER"].includes(rank);
    const protectedMain=!!room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim());
    const canEdit=!protectedMain&&(canEditRoomFromMenu(room)||canFeature("edit_room"));
    const canDelete=!protectedMain&&(canFeature("delete_room")||room.ownerId===state.user?.id||["OWNER","DEVELOPER"].includes(rank));
    if(!canPin&&!canEdit&&!canDelete)return;
    const card=document.createElement("div");card.className="rooms-nav-card";
    item.parentNode.insertBefore(card,item);card.appendChild(item);
    const gear=document.createElement("button");gear.type="button";gear.className="rooms-nav-gear";gear.textContent="⚙️";gear.title="Room options";gear.setAttribute("aria-label","Room options");gear.dataset.roomGear=roomId;gear.setAttribute("aria-expanded",String(String(window.__mcRoomActionOpen||"")===roomId));card.appendChild(gear);
    if(String(window.__mcRoomActionOpen||"")===roomId){
      const bar=document.createElement("div");bar.className="rooms-nav-actions";
      const add=(icon,action,title)=>{const b=document.createElement("button");b.type="button";b.className="room-action-icon"+(action==="delete"?" danger":"");b.textContent=icon;b.title=title;b.setAttribute("aria-label",title);b.dataset.roomAction=action;b.dataset.roomId=roomId;bar.appendChild(b);};
      if(canPin)add(room.pinned?"📌":"📍", "pin",room.pinned?"Unpin room":"Pin room");
      if(canEdit)add("✏️","edit","Edit room");
      if(canDelete)add("🗑️","delete","Delete room");
      card.appendChild(bar);
    }
  });
}
function openRoomsMorePanel(){
  const panel=mcGetById("roomsMorePanel");
  const content=mcGetById("roomsMoreContent");
  if(!panel||!content)return;
  // Compact Room Dashboard controls, inserted once.
  let dashboard=mcGetById("roomsMoreDashboard");
  if(!dashboard){
    dashboard=document.createElement("div");
    dashboard.id="roomsMoreDashboard";
    dashboard.className="rooms-more-dashboard";
    dashboard.innerHTML='<button type="button" data-room-dashboard-action="refresh">⟳ Refresh</button><button type="button" data-room-dashboard-action="create">＋ Create Room</button><button type="button" data-room-dashboard-action="hidden">🔒 Hidden Rooms</button>';
    content.insertBefore(dashboard,content.firstChild);
    dashboard.addEventListener("click",async event=>{
      const btn=event.target.closest("[data-room-dashboard-action]");
      if(!btn)return;
      const action=btn.dataset.roomDashboardAction;
      if(action==="hidden"){const toggle=mcGetById("hiddenRoomsToggle");if(toggle){toggle.click();mcGetById("roomCodeSearch")?.focus({preventScroll:true});}return;}
      if(action==="create"){const create=mcGetById("newRoom");if(create&&!create.classList.contains("hidden"))create.click();else toast("Room creation is unavailable for this account.");return;}
      if(action==="refresh"){
        btn.disabled=true;btn.textContent="⟳ Refreshing…";
        try{
          await loadRooms();
          renderRooms();
          renderSidebarRoomList();
          renderRoomQuickNav();
          toast("Rooms refreshed.");
        }catch(error){toast(error?.message||"Could not refresh rooms.");}
        finally{btn.disabled=false;btn.textContent="⟳ Refresh";}
      }
    });
  }
  ["mcRoomAccess","roomsPinnedSection","roomsAllSection"].forEach(id=>{
    const el=mcGetById(id);
    if(!el||el.parentElement===content)return;
    if(!el.__roomsMorePlaceholder){
      el.__roomsMorePlaceholder=document.createComment("rooms-more-return");
      el.parentNode.insertBefore(el.__roomsMorePlaceholder,el);
    }
    content.appendChild(el);
  });
  const actions=document.querySelector("#viewRooms .discover-actions");
  if(actions&&actions.parentElement!==content){
    if(!actions.__roomsMorePlaceholder){
      actions.__roomsMorePlaceholder=document.createComment("rooms-more-actions-return");
      actions.parentNode.insertBefore(actions.__roomsMorePlaceholder,actions);
    }
    content.appendChild(actions);
  }
  panel.classList.remove("hidden");
  panel.setAttribute("aria-hidden","false");
  mcGetById("closeRoomsMore")?.focus({preventScroll:true});
}
function closeRoomsMorePanel(){
  const panel=mcGetById("roomsMorePanel");
  if(!panel)return;
  ["mcRoomAccess","roomsPinnedSection","roomsAllSection"].forEach(id=>{
    const el=mcGetById(id),placeholder=el?.__roomsMorePlaceholder;
    if(el&&placeholder?.parentNode){placeholder.parentNode.insertBefore(el,placeholder);placeholder.remove();delete el.__roomsMorePlaceholder;}
  });
  const actions=document.querySelector("#viewRooms .discover-actions"),actionPlaceholder=actions?.__roomsMorePlaceholder;
  if(actions&&actionPlaceholder?.parentNode){actionPlaceholder.parentNode.insertBefore(actions,actionPlaceholder);actionPlaceholder.remove();delete actions.__roomsMorePlaceholder;}
  panel.classList.add("hidden");
  panel.setAttribute("aria-hidden","true");
  mcGetById("roomsNavMore")?.focus({preventScroll:true});
}
// Rooms is an inline navigation section (not a separate view). Use delegated
// handling so the control keeps working if the sidebar is re-rendered.
document.addEventListener("click",async event=>{
  const toggle=event.target instanceof Element?event.target.closest("#roomsNavToggle"):null;
  if(!toggle)return;
  event.preventDefault();
  event.stopPropagation();
  const list=mcGetById("roomsNavList");
  if(!list)return;
  const opening=list.classList.contains("hidden");
  list.classList.toggle("hidden",!opening);
  toggle.setAttribute("aria-expanded",opening?"true":"false");
  toggle.classList.toggle("expanded",opening);
  toggle.classList.toggle("active",opening);
  if(opening){
    // Rooms is the selected navigation section while its inline list is open.
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.remove("active"));
    try{
      const data=await api("/api/rooms");
      if(Array.isArray(data.rooms))state.rooms=sanitizeRoomList(data.rooms);
    }catch(error){console.warn("Could not refresh navigation rooms:",error?.message||error);}
    renderSidebarRoomList();
  }
},true);
mcGetById("roomsNavList")?.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;
  const gear=target?.closest("[data-room-gear]");
  if(gear){event.preventDefault();event.stopPropagation();window.__mcRoomActionOpen=String(gear.dataset.roomGear)===String(window.__mcRoomActionOpen||"")?"":String(gear.dataset.roomGear);renderSidebarRoomList();return;}
  const action=target?.closest("[data-room-action]");
  if(action){event.preventDefault();event.stopPropagation();const id=String(action.dataset.roomId||"");window.__mcRoomActionOpen="";if(action.dataset.roomAction==="pin")toggleRoomPinById(id);else if(action.dataset.roomAction==="edit")editRoomById(id);else if(action.dataset.roomAction==="delete")deleteRoomById(id);return;}
  const more=event.target instanceof Element?event.target.closest("#roomsNavMore"):null;
  if(more){event.preventDefault();event.stopPropagation();openRoomsMorePanel();return;}
  const button=event.target instanceof Element?event.target.closest("[data-sidebar-room-id]"):null;
  if(!button)return;
  const roomId=button.dataset.sidebarRoomId;
  if(!roomId)return;
  mcGetById("sidebar")?.classList.remove("open");
  joinRoom(roomId);
});
mcGetById("closeRoomsMore")?.addEventListener("click",closeRoomsMorePanel);
mcGetById("roomsMorePanel")?.addEventListener("click",event=>{if(event.target===mcGetById("roomsMorePanel"))closeRoomsMorePanel();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!mcGetById("roomsMorePanel")?.classList.contains("hidden"))closeRoomsMorePanel();});

document
  .querySelectorAll(".nav[data-view]")
  .forEach(button => {
    button.onclick = async event => {
      event.preventDefault();
      event.stopPropagation();
      const requestedView = button.dataset.view;
      if (!requestedView) return;
      // Spaces stay inside this app shell; never open a separate browser tab.
      // Keep the Rooms dropdown expanded while switching between other
      // navigation destinations. Its open state is independent of the active view.
      const openingAdminLogs=requestedView==="adminLogs";
      state.view = requestedView;

      // Close the mobile navigation immediately so it cannot cover the selected view
      // while profile/settings data is loading.
      mcGetById("sidebar")?.classList.remove("open");

      document
        .querySelectorAll(".nav[data-view]")
        .forEach(x =>
          x.classList.toggle(
            "active",
            x.dataset.view === state.view
          )
        );

      if(openingAdminLogs){
        await renderView(); // Load the audit view directly; do not build the entire Staff/Owner dashboard first.
        return;
      }
      await renderView();

      // Defensive mobile recovery: ensure My Profile never opens as an empty black view.
      if (state.view === "profile") {
        const profileRoot = mcGetById("profile");
        if (profileRoot && !profileRoot.children.length) {
          try {
            if (state.user) loadProfile(state.user);
            else {
              const fresh = await api("/api/bootstrap");
              if (fresh?.user) {
                state.user = fresh.user;
                loadProfile(state.user);
              }
            }
          } catch (error) {
            console.error("My Profile navigation recovery failed", error);
            if (profileRoot) profileRoot.innerHTML = '<section class="card profile-load-message" style="display:block!important;padding:20px;color:#f0f0f0;background:#141414"><h2>My Profile could not load</h2><p>Please refresh the page and try again. If this message remains, the browser console has the loading error.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
          }
        }
      }

      mcGetById("sidebar").classList.remove("open");
    };
  });

function returnToMainChat(){
  state.view="home";
  document.querySelectorAll(".nav[data-view]").forEach(el=>el.classList.remove("active"));
  mcGetById("sidebar")?.classList.remove("open");
  renderView();
}

function organizeOwnerSpace(){
  const rank=rankSystem.normalize(state.user?.rank);
  if(!["OWNER","DEVELOPER"].includes(rank))return;
  const root=mcGetById("viewManagement"),staffRoot=mcGetById("staff"),ownerRoot=mcGetById("owner");
  if(!root||!staffRoot||!ownerRoot)return;
  const oldLayout=root.querySelector(".owner-space-master-layout");
  if(oldLayout){
    oldLayout.querySelectorAll(".owner-space-category-content").forEach(container=>{
      Array.from(container.children).forEach(node=>{
        const source=node.dataset.ownerSpaceSource==="owner"?ownerRoot:staffRoot;
        source.appendChild(node);
      });
    });
    const oldStats=oldLayout.querySelector(".owner-statistics-card");
    if(oldStats)staffRoot.appendChild(oldStats);
    oldLayout.remove();
  }
  const layout=document.createElement("div");
  layout.className="owner-space-master-layout";
  layout.style.cssText="display:flex;flex-direction:column;gap:0;margin:8px 0;";
  const categoryDefs=[
    ["config","⚙️ Site Configuration",/site settings|developer controls|site refresh|hard refresh|database information|gold|diamonds|xp|daily rewards|gif costs|mute settings|feature grant|mode management|economy|configuration/],
    ["users","👥 User Management",/ip inspection|personalized ip|similar ip|matching ip|ip history|ip lookup|user investigation|user controls|private message inspection|inspect private messages|previous usernames|user history|cleared messages inspection/],
    ["staff","👮 Staff Management",/staff application|premium requests|rank management|rank assignment|staff accounts|grant premium|staff management|staff permissions/],
    ["security","🛡️ Moderation & Security",/filter management|filter words|cleared room|moderation|ip ban|vpn|proxy|risk signals|security|filtered words|link filter/],
    ["chat","💬 Chat Management",/under construction|refresh site messages|clear room|clear private|message refresh|chat management|room management|message management/]
  ];
  const groups=new Map();
  categoryDefs.forEach(([key,label,matcher],index)=>{
    const section=document.createElement("details");
    section.className="owner-space-category owner-space-continuous";
    section.open=true;
    section.style.cssText="border:0;border-bottom:1px solid var(--border,#39536e);border-radius:0;background:transparent;overflow:visible;";
    const summary=document.createElement("summary");
    summary.textContent=label;
    summary.style.cssText="padding:12px 4px;font-weight:700;cursor:pointer;list-style:none;";
    const content=document.createElement("div");
    content.className="owner-space-category-content";
    content.style.cssText="display:flex;flex-direction:column;gap:0;padding:0 4px 8px;";
    section.append(summary,content);
    layout.appendChild(section);
    groups.set(key,{content,matcher});
  });
  const classify=node=>{
    if(node.classList?.contains("owner-statistics-card"))return "config";
    const text=String(node.innerText||node.textContent||"").toLowerCase();
    for(const [key,{matcher}] of groups)if(matcher.test(text))return key;
    return "config";
  };
  [staffRoot,ownerRoot].forEach(source=>{
    Array.from(source.children).forEach(node=>{
      node.dataset.ownerSpaceSource=source===ownerRoot?"owner":"staff";
      const group=groups.get(classify(node))||groups.get("config");
      if(group?.content)group.content.appendChild(node);
      node.style.margin="0";
      node.style.border="0";
      node.style.borderRadius="0";
      node.style.background="transparent";
      node.style.boxShadow="none";
      node.style.padding="8px 0";
      node.style.borderBottom="1px solid var(--border,#29435f)";
    });
  });
  root.insertBefore(layout,staffRoot);
  staffRoot.classList.add("hidden");
  ownerRoot.classList.add("hidden");
  if(rank==="DEVELOPER"){
    const topbar=root.querySelector(".management-space-topbar");topbar?.classList.add("developer-space-topbar-hidden");
    const back=topbar?.querySelector(".management-space-back"),hardRefresh=layout.querySelector("#hardRefreshSiteButton"),siteRenew=layout.querySelector("#siteRenewButton"),clearMessages=layout.querySelector("#ownerClearAllMessages");
    const actions=document.createElement("div");actions.className="developer-space-actions";
    if(back)actions.appendChild(back);
    if(hardRefresh){actions.appendChild(hardRefresh);hardRefresh.closest(".site-hard-refresh-card")?.remove();}
    if(siteRenew){actions.appendChild(siteRenew);siteRenew.closest(".site-renew-card")?.remove();}
    if(clearMessages){actions.appendChild(clearMessages);const status=clearMessages.closest(".owner-message-refresh-card")?.querySelector("#ownerClearAllMessagesStatus");if(status)actions.appendChild(status);clearMessages.closest(".owner-message-refresh-card")?.remove();}
    const dmCard=layout.querySelector(".owner-inspect-dms-card"),dmButton=dmCard?.querySelector("button");
    if(dmButton){dmButton.textContent="💬 Private Message Inspection";dmButton.className="primary developer-top-action";dmButton.type="button";actions.appendChild(dmButton);dmCard.remove();}
    const actionButtons=[back,hardRefresh,siteRenew,dmButton,clearMessages].filter(Boolean);
    actions.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;";
    actionButtons.forEach(button=>{button.classList.add("developer-top-action");button.style.cssText="display:flex;align-items:center;justify-content:center;width:100%;min-width:0;min-height:48px;height:auto;box-sizing:border-box;padding:10px 8px;border-radius:10px;font-size:14px;font-weight:700;text-align:center;white-space:normal;";});
    if(back){back.textContent="← Back to Main Chat";back.className="primary developer-top-action";}
    if(hardRefresh){hardRefresh.textContent="⟳ Hard Refresh";hardRefresh.className="primary developer-top-action";hardRefresh.closest(".site-hard-refresh-card")?.remove();}
    if(clearMessages){clearMessages.textContent="🧹 Clear Messages";clearMessages.className="primary developer-top-action";const status=clearMessages.closest(".owner-message-refresh-card")?.querySelector("#ownerClearAllMessagesStatus");if(status)status.remove();clearMessages.closest(".owner-message-refresh-card")?.remove();}
    const summary=document.createElement("section");summary.className="developer-space-summary";summary.append(actions);
    const ipDetails=layout.querySelector(".ip-inspection-card")?.closest("details");
    const userGroup=groups.get("users")?.content;
    if(ipDetails&&userGroup){ipDetails.style.margin="8px 0";ipDetails.style.padding="0";userGroup.prepend(ipDetails);}
    const stats=layout.querySelector(".developer-statistics-card");if(stats){const lines=(stats.querySelector("p")?.innerHTML||"").split("<br>").filter(Boolean);const list=document.createElement("div");list.className="developer-space-stat-lines";lines.forEach(line=>{const row=document.createElement("div");row.innerHTML=line;list.appendChild(row);});stats.replaceWith(list);summary.appendChild(list);}
    layout.querySelector("#developerDatabaseUsageCard")?.remove();
    root.insertBefore(summary,layout);layout.querySelector(".owner-space-master-layout-title")?.remove();layout.querySelector(".owner-controls-heading-card")?.remove();
    const network=layout.querySelector("#developerNetworkConsole"),security=groups.get("security")?.content;if(network&&security)security.appendChild(network);
    /* Keep every categorized section intact so all Developer tools remain accessible. */
    const dm=layout.querySelector(".owner-inspect-dms-card");if(dm){const btn=dm.querySelector("button");if(btn)btn.textContent="💬 Inspect Private Messages";}
    const settings=layout.querySelector(".owner-settings-dropdown");if(settings){settings.open=true;settings.querySelector("summary")?.remove();}
    const rankGrid=layout.querySelector(".rank-check-grid");if(rankGrid){const ranks=Array.from(rankGrid.querySelectorAll("[data-filter-rank]")).map(box=>box.value);const selector=document.createElement("select");selector.className="developer-rank-start";ranks.forEach(rank=>{const option=document.createElement("option");option.value=rank;option.textContent=rank.replaceAll("_"," ");selector.appendChild(option);});rankGrid.insertAdjacentElement("beforebegin",selector);rankGrid.classList.add("developer-hidden-rank-checkboxes");const sync=()=>{const idx=ranks.indexOf(selector.value);rankGrid.querySelectorAll("[data-filter-rank]").forEach(box=>box.checked=ranks.indexOf(box.value)<=idx);};selector.addEventListener("change",sync);sync();}
    const construction=layout.querySelector(".under-construction-admin-card");if(construction){construction.querySelector(".under-construction-admin-heading h3")?.remove();construction.querySelectorAll(".construction-switch-row small").forEach(x=>x.remove());const status=construction.querySelector("#staffConstructionStatus"),switchRow=construction.querySelector(".construction-switch-row");if(status&&switchRow)switchRow.appendChild(status);construction.querySelector(".under-construction-admin-heading")?.remove();}
    const logs=layout.querySelector("#adminActivityLogsDropdown");if(logs){logs.remove();logs.classList.add("developer-admin-logs-standalone");const logsView=mcGetById("viewAdminLogs");if(logsView)logsView.appendChild(logs);}/* Keep the full seven-menu Developer Space structure, including currently empty menus. */
  }
}

async function renderView() {
  // The People directory is the existing room-side panel, not a standalone .view.
  if(state.view==="users"){
    mcGetById("sidebar")?.classList.remove("open");
    mcGetById("onlinePanel")?.classList.add("mobile-open");
    return renderOnline("all");
  }
  document
    .querySelectorAll(".view")
    .forEach(v => v.classList.add("hidden"));

  const id =
    `view${state.view[0].toUpperCase()}${state.view.slice(1)}`;

  const view = state.view==="wallFriends"?mcGetById("viewWall"):mcGetById(id);

  if (!view) return;

  view.classList.remove("hidden");

  switch (state.view) {
    case "rooms":
      // Re-fetch the authoritative room list whenever the Rooms view opens.
      // This recovers default rooms if the first login request ran before DB seeding completed.
      return loadRooms();

    case "users":
      return renderOnline("all");

    case "news":
      return loadNews();
    case "brandNews":
      return loadBrandNews();
    case "wall":
      mcGetById("wallViewTitle") && (mcGetById("wallViewTitle").textContent="🌘 Shadow Feed");
      wallShowingFriends=false;wallShowingSaved=false;wallShowingReels=false;updateWallModeButtons();
      return loadWall();
    case "wallFriends":
      mcGetById("wallViewTitle") && (mcGetById("wallViewTitle").textContent="💜 Shadow Friends Wall");
      wallShowingFriends=true;wallShowingSaved=false;wallShowingReels=false;updateWallModeButtons();
      return loadWall();

    case "suggestions":
      return loadSuggestions();
    case "games":
      return renderArcade();
    case "shop":
      return loadRankShop();

    case "rules":
      return loadCommunityRules();

    case "guide":
      return loadGuide();

    case "aiCompanion":
      window.dispatchEvent(new Event("mc:open-ai-companion"));
      return;

    case "leaderboard":
      return loadLeaderboard();

    case "saved":
      return loadSavedMessages();

    case "search":
      return loadSearchRooms();

    case "profile": {
      // Always refresh the account record before rendering My Profile. The quick
      // profile uses a fresh API record, while the old self-profile could retain
      // a stale state.user object without the newly uploaded banner URL.
      try {
        const fresh = await api("/api/bootstrap");
        if (fresh?.user) {
          state.user = {...(state.user||{}), ...fresh.user};
          state.featurePermissions = fresh.featurePermissions || state.featurePermissions || {};
          state.userPermissions = fresh.userPermissions || state.userPermissions || {};
        }
      } catch (error) {
        console.error("Could not refresh account for My Profile", error);
      }
      if (!state.user) {
        const root = mcGetById("profile");
        if (root) root.innerHTML = '<section class="card profile-load-message"><h2>My Profile</h2><p>Your account details could not be loaded. Please refresh the page and try again.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
        return;
      }
      try {
        return loadProfile(state.user);
      } catch (error) {
        console.error("My Profile failed to render", error);
        const root = mcGetById("profile");
        if (root) root.innerHTML = '<section class="card profile-load-message"><h2>My Profile</h2><p>The profile editor hit an error while loading. Your account has not been changed. Please refresh and try again.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
      }
      return;
    }

    case "wallet":
      return loadWallet();

    case "settings":
      return loadSettings();

    case "staffApplications":
      return loadStaffApplication();

    case "adminLogs": {
      const host=mcGetById("viewAdminLogs");
      if(!host)return;
      host.innerHTML=`<section class="card admin-activity-logs-card"><h2>📋 Admin Logs</h2><form id="systemAuditSearchForm" class="toolbar"><input id="systemAuditSearch" type="search" maxlength="100" placeholder="Search staff, action, target or details"><button class="mini primary" type="submit">Search</button><button class="mini" type="button" id="showAllAuditRows">↻ Refresh</button>${["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))?'<button class="mini danger" type="button" id="clearAuditLogs">🗑️ Clear logs</button>':""}</form><div id="systemAuditRows" class="stack"><p class="muted">Loading admin activity logs…</p></div></section>`;
      const target=mcGetById("systemAuditRows");
      const loadAudit=async(query="")=>{
        if(!target)return;
        target.innerHTML='<p class="muted">Loading…</p>';
        try{const result=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));target.innerHTML=(result.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';}
        catch(error){target.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      loadAudit();
      mcGetById("systemAuditSearchForm")?.addEventListener("submit",event=>{event.preventDefault();loadAudit((mcGetById("systemAuditSearch")?.value||"").trim());});
      mcGetById("showAllAuditRows")?.addEventListener("click",()=>{if(mcGetById("systemAuditSearch"))mcGetById("systemAuditSearch").value="";loadAudit();});
      mcGetById("clearAuditLogs")?.addEventListener("click",async()=>{if(!["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))){toast("Only Owner and Developer can clear audit logs.");return;}if(!confirm("Permanently clear all existing audit logs? New logs will continue appearing normally."))return;const button=mcGetById("clearAuditLogs");if(button){button.disabled=true;button.textContent="Clearing…";}try{await api("/api/staff/system-center/audit/clear",{method:"POST",body:JSON.stringify({confirmation:"CLEAR AUDIT LOGS"})});toast("All existing audit logs cleared.");loadAudit();}catch(error){toast(error.message||"Could not clear logs.");}finally{if(button){button.disabled=false;button.textContent="🗑️ Clear logs";}}});
      return;
    }

    case "management": {
      const rank=rankSystem.normalize(state.user?.rank);
      const labels={
        MOD:["🛡️","Moderator Space"], ADMIN:["⭐","Admin Space"],
        SUPER_ADMIN:["🌟","Superadmin Space"], ELITE:["🔥","Elite Space"],
        GUARDIAN:["🪽","Guardian Space"], COOWNER:["🦉","Coowner Space"],
        OWNER:["👑","Owner Space"], DEVELOPER:["🛠️","Developer Space"]
      };
      if(!Object.prototype.hasOwnProperty.call(labels,rank)){
        toast("Management Spaces are available only to staff ranks.");
        state.view="rooms";
        return loadRooms();
      }
      const [icon,label]=labels[rank];
      const title=mcGetById("managementSpaceTitle"), description=mcGetById("managementSpaceDescription"), navLabel=mcGetById("managementSpaceNavLabel");
      if(title)title.textContent=icon+" "+label;
      if(navLabel)navLabel.textContent=label;
      if(description)description.textContent="Staff Dashboard tools and rank-authorized controls, all in one place.";
      const ownerEligible=["OWNER","DEVELOPER"].includes(rank);
      mcGetById("owner")?.classList.toggle("hidden",!ownerEligible);
      await loadStaff();
      if(ownerEligible) await loadOwner();
      if(ownerEligible) organizeOwnerSpace();
      return;
    }
  }
}

mcGetById("mobileMenu").onclick = () => {
  mcGetById("sidebar").classList.toggle("open");
};
// Unified, viewport-aware quick-action popover for main chat and private messages.
function positionChatTools(button,drawer,layout){
  if(!button||!drawer)return;
  drawer.style.setProperty("position","fixed","important");
  drawer.style.setProperty("display",layout==="grid"?"grid":"flex","important");
  drawer.style.setProperty("visibility","hidden","important");
  drawer.style.setProperty("left","0px","important");
  drawer.style.setProperty("top","0px","important");
  drawer.style.setProperty("right","auto","important");
  drawer.style.setProperty("bottom","auto","important");
  drawer.style.setProperty("z-index","100100","important");
  drawer.style.setProperty("box-sizing","border-box","important");
  drawer.style.setProperty("max-width","calc(100vw - 16px)","important");
  drawer.style.setProperty("width",layout==="grid"?"min(280px, calc(100vw - 16px))":"min(220px, calc(100vw - 16px))","important");
  drawer.style.setProperty("max-height","min(48vh, 320px)","important");
  drawer.style.setProperty("overflow","auto","important");
  if(layout==="grid"){
    drawer.style.setProperty("grid-template-columns","repeat(2, minmax(0,1fr))","important");
    drawer.style.setProperty("gap","8px","important");
  }else{
    drawer.style.setProperty("flex-direction","column","important");
    drawer.style.setProperty("gap","6px","important");
  }
  requestAnimationFrame(()=>{
    if(drawer.classList.contains("hidden")||!button.isConnected)return;
    const r=button.getBoundingClientRect(),m=drawer.getBoundingClientRect(),pad=8,gap=8;
    const vw=window.visualViewport?.width||window.innerWidth;
    const vh=window.visualViewport?.height||window.innerHeight;
    let left=Math.min(Math.max(pad,r.left),vw-m.width-pad);
    let top=r.top-m.height-gap;
    if(top<pad)top=Math.min(vh-m.height-pad,r.bottom+gap);
    top=Math.max(pad,top);
    drawer.style.setProperty("left",Math.round(left)+"px","important");
    drawer.style.setProperty("top",Math.round(top)+"px","important");
    // An ancestor with backdrop-filter/transform (the composer, the chat card) becomes the
    // containing block for position:fixed, so viewport coordinates land offset (off-screen on
    // phones). Measure where the popover really landed and shift it onto the intended spot.
    const placed=drawer.getBoundingClientRect();
    const dx=Math.round(left)-placed.left,dy=Math.round(top)-placed.top;
    if(Math.abs(dx)>1)drawer.style.setProperty("left",Math.round(left+dx)+"px","important");
    if(Math.abs(dy)>1)drawer.style.setProperty("top",Math.round(top+dy)+"px","important");
    drawer.style.setProperty("visibility","visible","important");
  });
}
function resetChatToolsPosition(drawer){
  if(!drawer)return;
  ["position","display","visibility","left","top","right","bottom","z-index","box-sizing","max-width","width","max-height","overflow","grid-template-columns","gap","flex-direction"].forEach(p=>drawer.style.removeProperty(p));
}
function closeQuickActions(drawer,button){
  if(!drawer)return;
  drawer.classList.add("hidden");drawer.classList.remove("open");
  button?.setAttribute("aria-expanded","false");
  resetChatToolsPosition(drawer);
}
// Delegated capture handler: survives composer rerenders and prevents any
// bubbling/capture listener from swallowing the Main Chat Add tap.
document.addEventListener("click",event=>{
  const button=event.target instanceof Element?event.target.closest("#chatToolsToggle"):null;
  if(!button)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const drawer=mcGetById("chatToolsDrawer");if(!drawer)return;
  if(drawer.classList.contains("open"))closeQuickActions(drawer,button);
  else{
    drawer.classList.remove("hidden");
    drawer.classList.add("open");
    button.setAttribute("aria-expanded","true");
    positionChatTools(button,drawer,"stack");
  }
},true);
document.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const main=mcGetById("chatToolsDrawer"),mainButton=mcGetById("chatToolsToggle");
  if(main?.classList.contains("open")&&!target.closest("#chatToolsDrawer,#chatToolsToggle"))closeQuickActions(main,mainButton);
  const dm=mcGetById("dmToolsDrawer"),dmButton=mcGetById("dmToolsToggle");
  if(dm&&!dm.classList.contains("hidden")&&!target.closest("#dmToolsDrawer,#dmToolsToggle"))closeQuickActions(dm,dmButton);
},true);
// Picking an action closes the popover (bubble phase, so the action's own handler runs first).
document.addEventListener("click",event=>{
  const option=event.target instanceof Element?event.target.closest("#chatToolsDrawer button"):null;
  if(option)closeQuickActions(mcGetById("chatToolsDrawer"),mcGetById("chatToolsToggle"));
});
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  const main=mcGetById("chatToolsDrawer");
  if(main?.classList.contains("open")){closeQuickActions(main,mcGetById("chatToolsToggle"));mcGetById("chatToolsToggle")?.focus();}
  const dm=mcGetById("dmToolsDrawer");
  if(dm&&!dm.classList.contains("hidden")){closeQuickActions(dm,mcGetById("dmToolsToggle"));mcGetById("dmToolsToggle")?.focus();}
});
window.addEventListener("resize",()=>{
  const main=mcGetById("chatToolsDrawer");if(main?.classList.contains("open"))positionChatTools(mcGetById("chatToolsToggle"),main,"stack");
  const dm=mcGetById("dmToolsDrawer");if(dm&&!dm.classList.contains("hidden"))positionChatTools(mcGetById("dmToolsToggle"),dm,"grid");
});
window.visualViewport?.addEventListener("resize",()=>{
  const main=mcGetById("chatToolsDrawer");if(main?.classList.contains("open"))positionChatTools(mcGetById("chatToolsToggle"),main,"stack");
  const dm=mcGetById("dmToolsDrawer");if(dm&&!dm.classList.contains("hidden"))positionChatTools(mcGetById("dmToolsToggle"),dm,"grid");
});

// Main-room attachment control: keep ordinary file uploads separate from YouTube sharing.
const roomFileInput=mcGetById("file");
const roomAttachButton=mcGetById("attach");
const roomVoiceButton=mcGetById("roomVoiceBtn");
if(roomVoiceButton&&!roomVoiceButton.dataset.bound){roomVoiceButton.dataset.bound="true";roomVoiceButton.addEventListener("click",()=>openRoomVoiceRecorder(String(state.currentRoom||"")));}
const roomFileLabel=mcGetById("fileName");
if(roomAttachButton && roomFileInput && !roomAttachButton.dataset.bound){
  roomAttachButton.dataset.bound="true";
  roomAttachButton.addEventListener("click",()=>{
    roomFileInput.accept="image/*,video/*,audio/*";
    roomFileInput.click();
  });
}
if(roomFileInput && !roomFileInput.dataset.labelBound){
  roomFileInput.dataset.labelBound="true";
  roomFileInput.addEventListener("change",()=>{
    if(roomFileLabel)roomFileLabel.textContent=roomFileInput.files?.[0]?.name||"";
    if(roomFileInput.files?.[0] && mcGetById("chatToolsDrawer"))mcGetById("chatToolsDrawer").classList.remove("open");
  });
}

if (mcGetById("backRooms")) {
  mcGetById("backRooms").onclick = () => {
    mcGetById("viewRooms").classList.remove("chatting");
    mcGetById("chatWrap").classList.add("hidden");
    renderRooms();
    loadRooms().catch(()=>renderRooms());
  };
}

// Floating mobile quick actions reuse the existing, tested room and People controls.
mcGetById("floatingRoomsBtn")?.addEventListener("click",()=> mcGetById("backRooms")?.click());
mcGetById("floatingPeopleBtn")?.addEventListener("click",()=>{
  const panel=mcGetById("onlinePanel");
  if(!panel)return;
  panel.classList.toggle("mobile-open");
  if(panel.classList.contains("mobile-open"))renderOnline();
});

if (mcGetById("topMessages")) mcGetById("topMessages").onclick = () => toggleMessagesDropdown();
if (mcGetById("topFriends")) mcGetById("topFriends").onclick = () => toggleFriendsDropdown();
if (mcGetById("topNotifications")) mcGetById("topNotifications").onclick = () => { mcGetById("topFriendsDropdown")?.classList.add("hidden"); mcGetById("topMessagesDropdown")?.classList.add("hidden"); mcGetById("reportDropdown")?.classList.add("hidden"); toggleNotificationDropdown(); };
if (mcGetById("topFlag")) mcGetById("topFlag").onclick = () => { mcGetById("topFriendsDropdown")?.classList.add("hidden"); mcGetById("topMessagesDropdown")?.classList.add("hidden"); mcGetById("notificationDropdown")?.classList.add("hidden"); toggleReportDropdown(); };
if (mcGetById("topProfile")) mcGetById("topProfile").onclick = () => {
  const box=mcGetById("topProfileDropdown");if(!box)return;
  const opening=box.classList.contains("hidden");
  ["topMessagesDropdown","topFriendsDropdown","notificationDropdown","reportDropdown"].forEach(id=>mcGetById(id)?.classList.add("hidden"));
  box.classList.toggle("hidden",!opening);
};
document.addEventListener("click",e=>{if(!e.target.closest("#topProfile")&&!e.target.closest("#topProfileDropdown"))mcGetById("topProfileDropdown")?.classList.add("hidden");});
function openMyProfileFromHeader(){ mcGetById("topProfileDropdown")?.classList.add("hidden"); state.view="profile"; document.querySelectorAll(".nav[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view==="profile")); renderView(); }
mcGetById("profileLevelInfo")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); const u=state.user||{}; modal(`<div class="profile-level-info"><h2>🏅 Level info</h2><div class="card"><small class="muted">CURRENT LEVEL</small><h1>Level ${Number(u.level||1).toLocaleString()}</h1><p><b>${Number(u.xp||0).toLocaleString()} XP</b> earned</p></div><p class="muted">Your level and experience progress.</p><button class="primary" type="button" onclick="closeModal();state.view='leaderboard';renderView()">View leaderboard</button></div>`); });
mcGetById("profileWallet")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); const u=state.user||{}; modal(`<div class="profile-wallet-shortcut"><h2>💰 Wallet</h2><div class="wallet-balance-grid"><div class="card"><span>🪙 Gold</span><strong>${Number(u.gold||0).toLocaleString()}</strong></div><div class="card"><span>💎 Diamonds</span><strong>${Number(u.diamonds||0).toLocaleString()}</strong></div></div><button class="primary" type="button" id="openFullWallet">Open full wallet</button></div>`); mcGetById("openFullWallet")?.addEventListener("click",()=>{closeModal();state.view="wallet";document.querySelectorAll(".nav[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view==="wallet"));renderView();}); });
mcGetById("profileUsernameColor")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openUsernameStudio(); });
mcGetById("profileUsernameStudio")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openUsernameStudio(); });
mcGetById("profileAnimatedNameStickers")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openAnimatedNameStickers(); });
mcGetById("profileEdit")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openProfileEditMenu(); });
mcGetById("profileLogout")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); mcGetById("logout")?.click(); });
async function loadSuggestions(){
  const list=mcGetById('suggestionsList'),form=mcGetById('suggestionForm');
  if(!list||!form)return;
  const developer=String(state.user?.username||'').toLowerCase()==='maleficent'||rankSystem.normalize(state.user?.rank)==='DEVELOPER';
  try{
    const data=await api('/api/suggestions');
    const items=data.suggestions||[];
    list.innerHTML=items.length?items.map(s=>{
      const status=String(s.status||'Pending');
      const statusClass=status==='Rejected'?'suggestion-status-rejected':status==='Feature added'?'suggestion-status-added':status==='Approved'?'suggestion-status-approved':'suggestion-status-pending';
      return '<article class="card suggestion-card"><div class="news-card-top"><div><h3>'+esc(s.category||'Suggestion')+'</h3><div class="muted">'+(developer?'@'+esc(s.username||'Unknown')+' · ':'')+esc(fmt(s.created_at||s.createdAt))+'</div></div><span class="pill '+statusClass+'">'+esc(status)+'</span></div><p class="suggestion-description">'+esc(s.description||'')+'</p>'+(s.review_note?'<p class="muted">Developer note: '+esc(s.review_note)+'</p>':'')+(developer?'<div class="toolbar suggestion-actions"><button type="button" data-suggestion-status="Rejected" data-suggestion-id="'+esc(s.id)+'">Reject · 0 points</button><button type="button" data-suggestion-status="Feature added" data-suggestion-id="'+esc(s.id)+'">Feature added · +5 points</button><button type="button" data-suggestion-status="Approved" data-suggestion-id="'+esc(s.id)+'">Approve · +10 points</button></div>':'')+'</article>';
    }).join(''):'<div class="card"><p class="muted">'+(developer?'No suggestions have been submitted yet.':'You have not submitted any suggestions yet.')+'</p></div>';
    form.classList.toggle('hidden',developer);
    form.onsubmit=async e=>{
      e.preventDefault();
      const category=mcGetById('suggestionCategory')?.value||'',description=(mcGetById('suggestionDescription')?.value||'').trim();
      if(!description){toast('Please describe your suggestion.');return;}
      const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
      try{await api('/api/suggestions',{method:'POST',body:JSON.stringify({category,description})});mcGetById('suggestionDescription').value='';toast('Suggestion submitted to the Developer.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not submit suggestion.');}
      finally{if(button)button.disabled=false;}
    };
    list.querySelectorAll('[data-suggestion-status]').forEach(button=>button.onclick=async()=>{
      button.disabled=true;
      try{await api('/api/suggestions/'+encodeURIComponent(button.dataset.suggestionId),{method:'PATCH',body:JSON.stringify({status:button.dataset.suggestionStatus})});toast('Suggestion status updated and user notified.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not update suggestion.');}
      finally{button.disabled=false;}
    });
  }catch(e){list.innerHTML='<div class="card"><p class="error">'+esc(e.message||'Could not load suggestions.')+'</p></div>';}
}



let wallShowingSaved=false,wallShowingFriends=false,wallShowingReels=false;
async function loadWall(){
  try {
    const endpoint=wallShowingSaved?'/api/wall/saved':(wallShowingFriends?'/api/wall/friends':'/api/wall');
    const d=await api(endpoint),feed=mcGetById('wallFeed'); if(!feed)return;
    const emojis=['👍','❤️','😂','😮','🔥','👏'];
    const allWallPosts=d.posts||[];
    const isVideoPost=p=>/\.(mp4|webm|ogg)(\?|$)/i.test(String(p.media_url||""));
    const wallPosts=wallShowingReels?allWallPosts.filter(isVideoPost):allWallPosts;
    const storyUsers=[];
    const storySeen=new Set();
    wallPosts.forEach(p=>{const key=String(p.user_id||p.username||'');if(key&&!storySeen.has(key)){storySeen.add(key);storyUsers.push(p);}});
    const myAvatar=state.user?.avatar||state.user?.avatar_url||'';
    const storiesHtml=`<section class="shadow-stories" aria-label="Shadow Feed stories">
      <button class="shadow-story shadow-your-story" type="button" id="shadowYourStory">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${myAvatar?`<img src="${esc(myAvatar)}" alt="">`:'✦'}</span><i>＋</i></span><span>Your story</span>
      </button>
      ${storyUsers.slice(0,12).map(p=>`<button class="shadow-story" type="button" data-shadow-story="${esc(p.id)}">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'✦'}</span></span>
        <span>${esc(p.username||'Member')}</span>
      </button>`).join('')}
    </section>`;
    feed.innerHTML=storiesHtml+wallPosts.map(p=>{
      const rx=p.reactions&&typeof p.reactions==='object'?p.reactions:{};
      return `<article class="card wall-post social-feed-card" data-wall-id="${esc(p.id)}" data-wall-author="${esc(p.user_id)}">
        <div class="news-card-top"><div class="social-author"><div class="social-author-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'👤'}</div><div><h3>@${esc(p.username||'Unknown')}</h3><div class="muted">${esc(p.rank||'Member')} · ${fmt(p.created_at)}</div></div></div><button class="social-more" data-wall-more="${esc(p.id)}" aria-label="Post options">•••</button></div>
        <div class="news-body wall-content">${esc(p.content||'')}${p.media_url?(String(p.media_url).match(/\.(mp4|webm|ogg)(\?|$)/i)?`<video class="wall-media ${wallShowingReels?'shadow-reel-video':''}" controls playsinline preload="metadata" src="${esc(p.media_url)}"></video>`:`<img class="wall-media" src="${esc(p.media_url)}" alt="Wall upload">`):''}</div>
        <div class="news-actions social-reaction-actions">
          <button class="mini wall-like-action ${(Array.isArray(rx['❤️'])?rx['❤️'].map(String):[]).includes(String(state.user?.id))?'reacted':''}" type="button" data-wall-reaction="❤️" data-wall-id="${esc(p.id)}">♡ Like <b class="wall-action-count">${(Array.isArray(rx['❤️'])?rx['❤️'].length:0).toLocaleString()}</b></button>
          <button class="mini wall-comment-action" type="button" data-wall-comments="${esc(p.id)}">◯ Comment <b class="wall-action-count">${Math.max(0,Number(p.comment_count)||0).toLocaleString()}</b></button>
          <button class="mini wall-share-action" type="button" data-wall-share="${esc(p.id)}">${wallShowingReels?'▶ Main Chat':'↗ Share'}</button>
          <button class="mini" type="button" data-wall-save="${esc(p.id)}">${p.saved?'▣ Saved':'▢ Save'}</button>
          <button class="mini wall-options-action" type="button" data-wall-options="${esc(p.id)}" aria-expanded="false">••• More</button>
        </div>
        <div class="social-post-options hidden" id="wallOptions-${esc(p.id)}">
          <div class="wall-extra-reactions">${emojis.filter(e=>e!=='❤️').map(e=>{const us=Array.isArray(rx[e])?rx[e].map(String):[];return `<button type="button" class="${us.includes(String(state.user?.id))?'reacted':''}" data-wall-reaction="${esc(e)}" data-wall-id="${esc(p.id)}">${e} <b>${us.length}</b></button>`}).join('')}</div>
          ${(canFeature('pin_news')||['OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank)))?`<button type="button" data-wall-feature="${esc(p.id)}" data-featured="${p.featured?'true':'false'}">${p.featured?'Unfeature':'📌 Feature post'}</button>`:''}
          ${(String(p.user_id)===String(state.user?.id)||canFeature('delete_news'))?`<button class="danger" type="button" data-wall-delete="${esc(p.id)}">🗑 Delete post</button>`:''}
          <button type="button" data-wall-report="${esc(p.id)}">⚑ Report post</button>
          ${state.user?.username==='Maleficent'? `<button type="button" data-wall-pin="${esc(p.id)}">📌 Pin post</button>`:''}
        </div>
        <div class="wall-comments hidden" id="wallComments-${esc(p.id)}"></div>
      </article>`;
    }).join('')||'<p class="muted">No wall posts yet.</p>';
    mcGetById('shadowYourStory')?.addEventListener('click',()=> mcGetById('newWallPost')?.click());
    feed.querySelectorAll('[data-shadow-story]').forEach(b=>b.addEventListener('click',()=>{const card=feed.querySelector('[data-wall-id="'+CSS.escape(b.dataset.shadowStory)+'"]');card?.scrollIntoView({behavior:'smooth',block:'start'});card?.classList.add('shadow-story-highlight');setTimeout(()=>card?.classList.remove('shadow-story-highlight'),1200);}));
    document.querySelectorAll('[data-wall-more]').forEach(b=>b.onclick=()=> mcGetById('wallOptions-'+b.dataset.wallMore)?.classList.toggle('hidden'));
    feed.querySelectorAll('[data-wall-options]').forEach(b=>b.onclick=()=>{const box=mcGetById('wallOptions-'+b.dataset.wallOptions);if(!box)return;const opening=box.classList.contains('hidden');box.classList.toggle('hidden');b.setAttribute('aria-expanded',String(opening));});
    document.querySelectorAll('[data-wall-save]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/wall/'+encodeURIComponent(b.dataset.wallSave)+'/save',{method:'POST',body:JSON.stringify({})});toast(r.saved?'Post saved.':'Post removed from saved posts.');await loadWall()}catch(e){toast(e.message||'Could not save post.')}});
    document.querySelectorAll('[data-wall-reaction]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallId)+'/reaction',{method:'POST',body:JSON.stringify({emoji:b.dataset.wallReaction})});await loadWall()}catch(e){toast(e.message||'Could not send reaction.')}});
    document.querySelectorAll('[data-wall-share]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallShare;if(wallShowingReels){await sendReelToCurrentRoom(id);return;}const url=location.origin+'/#shadow-post='+encodeURIComponent(id);const title='Shadow Feed · Maleficent Chat';try{if(navigator.share){await navigator.share({title,text:'Check out this post on Maleficent Chat',url});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('Post link copied.');}else{const field=document.createElement('textarea');field.value=url;document.body.appendChild(field);field.select();document.execCommand('copy');field.remove();toast('Post link copied.');}}catch(e){if(e?.name!=='AbortError')toast('Could not share this post.');}});
    const wallDoubleTapTimers=new WeakMap();
    feed.querySelectorAll('.wall-media:not(video)').forEach(media=>{media.addEventListener('click',()=>{const previous=wallDoubleTapTimers.get(media);if(previous){clearTimeout(previous);wallDoubleTapTimers.delete(media);const post=media.closest('[data-wall-id]');if(post){const like=post.querySelector('[data-wall-reaction="❤️"]');if(like&&!like.classList.contains('reacted'))like.click();}}else{wallDoubleTapTimers.set(media,setTimeout(()=>wallDoubleTapTimers.delete(media),320));}});});
    document.querySelectorAll('[data-wall-feature]').forEach(b=>b.onclick=async()=>{try{const featured=b.dataset.featured!=='true';await api('/api/wall/'+encodeURIComponent(b.dataset.wallFeature)+'/feature',{method:'POST',body:JSON.stringify({featured})});toast(featured?'Post featured.':'Post unfeatured.');await loadWall()}catch(e){toast(e.message||'Could not feature post.')}});
    document.querySelectorAll('[data-wall-report]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallReport)+'/report',{method:'POST',body:JSON.stringify({reason:'Reported by community member'})});toast('Wall post reported.')}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-delete]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallDelete;if(!confirm('Delete this Shadow Feed post?'))return;b.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id),{method:'DELETE'});toast('Shadow Feed post deleted.');await loadWall()}catch(e){toast(e.message||'Could not delete Shadow Feed post.');b.disabled=false}});
    document.querySelectorAll('[data-wall-pin]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallPin)+'/pin',{method:'POST'});toast('Post pinned.');await loadWall()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-comments]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallComments,box=mcGetById('wallComments-'+id);if(!box)return;box.classList.toggle('hidden');if(!box.classList.contains('hidden'))try{const d=await api('/api/wall/'+encodeURIComponent(id)+'/comments');box.innerHTML=`<div class="wall-comments-header"><strong>Comments</strong><button type="button" class="wall-comments-close" aria-label="Close comments">×</button></div>`+(d.comments||[]).map(v=>{const canDelete=String(v.user_id)===String(state.user?.id)||String(feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]')?.dataset.wallAuthor||'')===String(state.user?.id);return `<div class="news-comment wall-comment-item" data-wall-comment-id="${esc(v.id)}"><div class="wall-comment-avatar">${v.avatar?`<img src="${esc(v.avatar)}" alt="">`:'👤'}</div><div class="news-comment-main"><div class="news-comment-head"><b>@${esc(v.username||'Member')}</b><small>${esc(v.rank||'Member')}</small></div><div class="news-comment-text">${esc(v.content)}</div><div class="wall-comment-meta">${fmt(v.created_at)}</div></div>${canDelete?`<button type="button" class="wall-comment-delete" data-wall-comment-delete="${esc(v.id)}" aria-label="Delete comment" title="Delete comment">⌫</button>`:''}</div>`}).join('')+`<form class="wall-comment-form news-comment-form"><input placeholder="Add a comment…" maxlength="1000" required><button class="mini">Post</button></form>`;box.querySelector('.wall-comments-close')?.addEventListener('click',()=>box.classList.add('hidden'));box.querySelectorAll('[data-wall-comment-delete]').forEach(del=>del.addEventListener('click',async()=>{if(!confirm('Delete this comment?'))return;del.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id)+'/comments/'+encodeURIComponent(del.dataset.wallCommentDelete),{method:'DELETE'});await loadWall();const post=feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]');post?.querySelector('[data-wall-comments]')?.click();}catch(err){toast(err.message||'Could not delete comment.');del.disabled=false}}));box.querySelector('form').onsubmit=async e=>{e.preventDefault();const input=e.currentTarget.querySelector('input');try{await api('/api/wall/'+encodeURIComponent(id)+'/comments',{method:'POST',body:JSON.stringify({content:input.value})});await loadWall();mcGetById('wallComments-'+id)?.classList.remove('hidden')}catch(err){toast(err.message)}}}catch(e){toast(e.message)}});
  } catch(e){toast(e.message||'Could not load Shadow Feed.')}
}
async function sendReelToCurrentRoom(postId){
  try{
    const roomId=String(state.currentRoom||"");
    const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
    if(!roomId||!room){toast("Open the room where you want to send this Reel first.");return;}
    const roomName=String(room.name||"this room");
    const form=new FormData();form.append("reelId",String(postId));form.append("text","🎬 Shadow Reel");
    const result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages",{method:"POST",body:form});
    if(result.message&&String(result.message.roomId||roomId)===String(state.currentRoom))appendMessage(result.message);
    toast("Reel sent to "+roomName+"! 🎬");
  }catch(error){toast(error.message||"Could not send this Reel to the current room.");}
}
function updateWallModeButtons(){
  const saved=mcGetById('wallSavedToggle'),friends=mcGetById('wallFriendsToggle'),reels=mcGetById('wallReelsToggle');
  if(saved){saved.textContent=wallShowingSaved?'← Community feed':'🔖 Saved posts';saved.setAttribute('aria-pressed',String(wallShowingSaved));}
  if(friends){friends.textContent=wallShowingFriends?'✓ Friends activity':'💜 Friends activity';friends.setAttribute('aria-pressed',String(wallShowingFriends));}
  if(reels){reels.textContent=wallShowingReels?'✓ Reels':'🎬 Reels';reels.setAttribute('aria-pressed',String(wallShowingReels));}
}
mcGetById('wallSavedToggle')?.addEventListener('click',async()=>{wallShowingSaved=!wallShowingSaved;if(wallShowingSaved){wallShowingFriends=false;wallShowingReels=false;}updateWallModeButtons();await loadWall();});
mcGetById('wallFriendsToggle')?.addEventListener('click',async()=>{wallShowingFriends=!wallShowingFriends;if(wallShowingFriends){wallShowingSaved=false;wallShowingReels=false;}updateWallModeButtons();await loadWall();});
mcGetById('wallReelsToggle')?.addEventListener('click',async()=>{wallShowingReels=!wallShowingReels;if(wallShowingReels){wallShowingSaved=false;wallShowingFriends=false;}updateWallModeButtons();await loadWall();});
mcGetById('newWallReel')?.addEventListener('click',()=>{
  modal('<div class="new-reel-modal"><h2>🎬 Create a Shadow Reel</h2><p class="muted">Share a vertical video with the community. Your Reel will also appear in the Reels tab.</p><textarea id="wallReelCaption" maxlength="1000" placeholder="Write a caption…"></textarea><label class="stack">Choose video<input id="wallReelFile" type="file" accept="video/mp4,video/webm,video/ogg"></label><small class="muted">MP4, WebM or OGG · maximum upload size 15 MB</small><div id="wallReelPreview" class="media-preview"></div><label class="stack">Who can see this Reel?<select id="wallReelAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Reel duration<select id="wallReelExpiry"><option value="0">Keep on Shadow Feed</option><option value="24">Disappear after 24 hours</option><option value="72">Disappear after 3 days</option><option value="168">Disappear after 7 days</option></select></label><button class="primary" id="wallReelPublish" type="button">Upload & Publish Reel</button></div>');
  mcGetById('wallReelFile')?.addEventListener('change',()=>{const file=mcGetById('wallReelFile').files?.[0],preview=mcGetById('wallReelPreview');if(!preview)return;if(!file){preview.innerHTML='';return;}if(!file.type.startsWith('video/')){preview.innerHTML='<p class="error">Choose a video file.</p>';return;}const url=URL.createObjectURL(file);preview.innerHTML='<video class="shadow-reel-video" controls playsinline src="'+esc(url)+'"></video>';});
  mcGetById('wallReelPublish')?.addEventListener('click',async buttonEvent=>{const button=mcGetById('wallReelPublish'),file=mcGetById('wallReelFile')?.files?.[0];if(!file){toast('Choose a video before publishing.');return;}if(!file.type.startsWith('video/')){toast('Choose a supported video file.');return;}if(file.size>15*1024*1024){toast('Reels must be 15 MB or smaller.');return;}button.disabled=true;button.textContent='Uploading…';try{const form=new FormData();form.append('content',mcGetById('wallReelCaption')?.value||'');form.append('expiresInHours',mcGetById('wallReelExpiry')?.value||'0');form.append('audience',mcGetById('wallReelAudience')?.value||'friends');form.append('file',file);const data=await api('/api/wall/post',{method:'POST',body:form,uploadProgress:true});closeModal();wallShowingReels=true;wallShowingSaved=false;wallShowingFriends=false;updateWallModeButtons();await loadWall();toast('Your Reel is live on Shadow Feed! 🎬');}catch(error){toast(error.message||'Could not publish Reel.');button.disabled=false;button.textContent='Upload & Publish Reel';}});
});
async function openCloseFriendsManager(){
  try{
    const data=await api('/api/close-friends');
    const friends=data.friends||[];
    modal(`<div class="close-friends-manager"><h2>💚 Close Friends</h2><p class="muted">Choose the accepted friends who can see posts marked “Close Friends only”. You can change this list any time.</p><div class="close-friends-list">${friends.map(friend=>`<label class="close-friend-option"><input type="checkbox" value="${esc(friend.id)}" ${friend.isCloseFriend?'checked':''}><span class="close-friend-avatar">${friend.avatar?`<img src="${esc(friend.avatar)}" alt="">`:'👤'}</span><span><b>${esc(friend.username||'Member')}</b><small>${esc(friend.rank||'Member')}</small></span></label>`).join('')||'<p class="muted">You do not have any accepted friends yet. Accept a friend request first.</p>'}</div><div class="toolbar"><button class="mini" type="button" id="closeFriendsCancel">Cancel</button><button class="primary" type="button" id="closeFriendsSave" ${friends.length?'':'disabled'}>Save Close Friends</button></div></div>`);
    mcGetById('closeFriendsCancel')?.addEventListener('click',closeModal);
    mcGetById('closeFriendsSave')?.addEventListener('click',async()=>{
      const friendIds=[...document.querySelectorAll('.close-friend-option input:checked')].map(input=>Number(input.value));
      const button=mcGetById('closeFriendsSave');button.disabled=true;button.textContent='Saving…';
      try{await api('/api/close-friends',{method:'PUT',body:JSON.stringify({friendIds})});closeModal();toast('Close Friends list updated.');}
      catch(error){toast(error.message||'Could not save Close Friends.');button.disabled=false;button.textContent='Save Close Friends';}
    });
  }catch(error){toast(error.message||'Could not load your accepted friends.');}
}
mcGetById('manageCloseFriends')?.addEventListener('click',openCloseFriendsManager);

function openShadowAddMenu(){
  const modalRoot=mcGetById("modal");
  modal(`<div class="shadow-add-picker"><div class="shadow-add-header"><span class="shadow-add-icon">＋</span><div><h2>Add to Shadow</h2><p class="muted">Create something to share with your friends.</p></div></div><div class="shadow-add-options"><button type="button" class="shadow-add-choice" id="shadowAddPost"><span class="shadow-add-choice-icon">✍️</span><span><b>New Post</b><small>Text, photos or video</small></span><span class="shadow-add-arrow">›</span></button><button type="button" class="shadow-add-choice" id="shadowAddReel"><span class="shadow-add-choice-icon">🎬</span><span><b>New Reel</b><small>Share a short video</small></span><span class="shadow-add-arrow">›</span></button></div></div>`);
  mcGetById("shadowAddPost")?.addEventListener("click",()=>openShadowPostComposer());
  mcGetById("shadowAddReel")?.addEventListener("click",()=>openShadowReelComposer());
}
if(mcGetById("newWallAdd"))mcGetById("newWallAdd").addEventListener("click",openShadowAddMenu);
function openShadowPostComposer(){
  modal(`<div class="shadow-composer"><h2>✍️ New Shadow Post</h2><textarea id="wallPostText" maxlength="5000" placeholder="What's on your mind?"></textarea><label class="stack">Audience<select id="wallPostAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Post duration<select id="wallPostExpiry"><option value="0">Keep on Shadow Feed</option><option value="1">1 hour</option><option value="6">6 hours</option><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></label><label class="shadow-upload-control">＋ Add photo or video<input id="wallPostFile" type="file" accept="image/*,video/*"></label><div id="wallPreview" class="media-preview"></div><div class="shadow-composer-actions"><button type="button" class="mini" onclick="closeModal()">Cancel</button><button type="button" class="primary" id="wallPostSend">Publish Post</button></div></div>`);
  mcGetById("wallPostFile")?.addEventListener("change",()=>{const f=mcGetById("wallPostFile").files?.[0],box=mcGetById("wallPreview");if(!f||!box){if(box)box.innerHTML="";return;}const u=URL.createObjectURL(f);box.innerHTML=f.type.startsWith("video/")?`<video controls src="${u}"></video>`:`<img src="${u}" alt="Preview">`;});
  mcGetById("wallPostSend")?.addEventListener("click",async button=>{const b=mcGetById("wallPostSend"),text=mcGetById("wallPostText")?.value.trim()||"",file=mcGetById("wallPostFile")?.files?.[0];if(!text&&!file){toast("Write something or add a photo/video first.");return;}b.disabled=true;b.textContent="Publishing…";try{const fd=new FormData();fd.append("content",text);fd.append("expiresInHours",mcGetById("wallPostExpiry")?.value||"0");fd.append("audience",mcGetById("wallPostAudience")?.value||"friends");if(file)fd.append("file",file);await api("/api/wall/post",{method:"POST",body:fd,uploadProgress:true});closeModal();await loadWall();toast("Post published.");}catch(error){toast(error.message||"Could not publish post.");b.disabled=false;b.textContent="Publish Post";}});
}
function openShadowReelComposer(){mcGetById("newWallReel")?.click();}

if(mcGetById('newWallPost'))mcGetById('newWallPost').onclick=async()=>{
  modal(`<h2>New Shadow Feed Post</h2><textarea id="wallPostText" maxlength="5000" placeholder="Share something with the community…"></textarea><label class="stack">Who can see this post?<select id="wallPostAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Post duration<select id="wallPostExpiry"><option value="0">Keep on Shadow Feed</option><option value="1">Disappear after 1 hour</option><option value="6">Disappear after 6 hours</option><option value="24">Disappear after 24 hours</option><option value="72">Disappear after 3 days</option><option value="168">Disappear after 7 days</option></select></label><input id="wallPostFile" type="file" accept="image/*,video/*"><div id="wallPreview" class="media-preview"></div><button class="primary" id="wallPostSend">Upload & Publish</button>`);
  mcGetById('wallPostFile')?.addEventListener('change',()=>{const f=mcGetById('wallPostFile').files?.[0],box=mcGetById('wallPreview');if(!f){box.innerHTML='';return}const u=URL.createObjectURL(f);box.innerHTML=f.type.startsWith('video/')?`<video controls src="${u}"></video>`:`<img src="${u}">`;});
  mcGetById('wallPostSend').onclick=async()=>{try{const fd=new FormData();fd.append('content',mcGetById('wallPostText').value);fd.append('expiresInHours',mcGetById('wallPostExpiry')?.value||'0');fd.append('audience',mcGetById('wallPostAudience')?.value||'friends');const f=mcGetById('wallPostFile').files?.[0];if(f)fd.append('file',f);await api('/api/wall/post',{method:'POST',body:fd,uploadProgress:true});closeModal();loadWall()}catch(e){toast(e.message)}};
};

async function loadNameStickerShop(rootId="nameStickerShop",staffTarget=null){
  const root=mcGetById(rootId);if(!root)return;
  let data;try{data=await (staffTarget?api("/api/staff/user/"+encodeURIComponent(staffTarget.id??staffTarget.userId??staffTarget._id)+"/name-stickers"):api("/api/name-stickers"));}catch(e){root.innerHTML="<div class=\"name-sticker-shop-error\">Sticker shop unavailable.</div>";return;}
  const catalog=data.catalog||[],owned=new Set(data.owned||[]);let equipped=data.equipped||"";const user=staffTarget||state.user||{};
  let selected=equipped||catalog[0]?.id||"",tab="featured",visibleCount=20;
  const labels={"1f600":"Grin","1f602":"Laugh","1f60d":"Heart Eyes","1f618":"Kiss","1f44d":"Thumbs Up","1f64f":"Pray","1f389":"Party","1f525":"Fire","1f496":"Sparkling Heart","1f680":"Rocket","1f431":"Cat","1f415":"Dog","1f984":"Unicorn","1f47b":"Ghost","1f480":"Skull","1f923":"Rolling Laugh","1f62d":"Crying","1f621":"Angry","1f914":"Thinking","1f929":"Star Eyes","1f970":"Smiling Heart","1f979":"Pleading","1f61c":"Tongue","1f92a":"Zany","1f643":"Upside Down","1f62e":"Surprised","1f631":"Scream","1f633":"Blushing","1f622":"Sad","1f62b":"Tired","1f634":"Sleepy","1f60e":"Cool","1f60f":"Smirk","1f917":"Hug","1f92b":"Shush","1f92c":"Cursing","1f92d":"Peek","1f440":"Eyes","1f44f":"Clap","1f4aa":"Strong","1f3c6":"Trophy","1f38a":"Confetti","1f381":"Gift","1f47e":"Alien","1f916":"Robot","1f47d":"UFO","1f43b":"Bear","1f43c":"Panda","1f98a":"Fox","1f436":"Dog Face","1f437":"Pig","1f438":"Frog","1f435":"Monkey","1f412":"Monkey","1f427":"Penguin","1f426":"Bird","1f414":"Chicken","1f989":"Owl","1f98b":"Butterfly","1f40d":"Snake","1f422":"Turtle","1f419":"Octopus","1f41a":"Shell","1f420":"Fish","1f433":"Whale","1f42c":"Dolphin","1f988":"Shark","1f99a":"Peacock","1f9a9":"Flamingo","1f98c":"Deer","1f99d":"Orangutan","1f43e":"Paw","1f33a":"Flower","1f338":"Cherry Blossom","1f339":"Rose","1f340":"Clover","1f344":"Mushroom","1f34a":"Orange","1f353":"Strawberry","1f355":"Pizza","1f354":"Burger","1f36d":"Lollipop","1f369":"Donut","1f370":"Cake","1f382":"Birthday Cake","1f37c":"Baby Bottle","1f95c":"Peanuts","1f9cb":"Bubble Tea","1f4a5":"Boom","1f4ab":"Dizzy","1f4a8":"Dash","1f31f":"Star","1f308":"Rainbow","1f30a":"Wave","1f319":"Moon","1f4a1":"Light Bulb","1f3b5":"Music","1f3b6":"Notes","1f3b8":"Guitar","1f3ae":"Game","1f3af":"Target","1f6a8":"Siren","1f48c":"Love Letter","1f48b":"Kiss","1f49d":"Heart","1f49e":"Heart","1f49f":"Heart","1f4af":"100","1f4ac":"Speech","1f4ad":"Thought"};
  const name=id=>labels[id]||("Sticker "+(catalog.findIndex(x=>x.id===id)+1));
  const url=id=>"https://fonts.gstatic.com/s/e/notoemoji/latest/"+id+"/512.webp";
  const renderPreview=()=>{const isOwned=owned.has(selected),isEquipped=equipped===selected;return '<div class="name-sticker-preview"><div class="name-sticker-preview-name">'+esc(user.displayName||user.username||"Maleficent")+' <img src="'+url(selected)+'" alt="" loading="eager"></div><div class="name-sticker-preview-handle">@'+esc(user.username||"username")+'</div><button type="button" class="name-sticker-preview-action">'+(staffTarget?(isEquipped?"REMOVE":"APPLY"):(isEquipped?"EQUIPPED":isOwned?"EQUIP":"BUY"))+'</button></div>';};
  const renderCards=()=>{const full=tab==="owned"?catalog.filter(x=>owned.has(x.id)):tab==="equipped"?catalog.filter(x=>x.id===equipped):tab==="featured"?catalog.slice(0,24):catalog;const items=full.slice(0,visibleCount);return items.map(item=>'<button type="button" class="name-sticker-card '+(selected===item.id?"selected":"")+'" data-name-sticker-select="'+item.id+'"><img src="'+url(item.id)+'" alt="" loading="lazy" decoding="async"><span>'+esc(name(item.id))+'</span><small>'+(staffTarget?(owned.has(item.id)?"Owned":"Staff override"):"10 💎")+'</small></button>').join("")||'<div class="name-sticker-empty">No stickers here yet.</div>';};
  const draw=()=>{const total=tab==="owned"?catalog.filter(x=>owned.has(x.id)).length:tab==="equipped"?(equipped?1:0):tab==="featured"?Math.min(24,catalog.length):catalog.length;root.innerHTML='<div class="name-sticker-shop-heading"><strong>✨ Animated Name Stickers</strong><span>'+(staffTarget?("🎀 "+owned.size+" owned"):"💎 "+Number(state.user?.diamonds||data.diamonds||0).toLocaleString())+'</span></div><div class="name-sticker-tabs">'+["featured","all","owned","equipped"].map(t=>'<button type="button" data-name-sticker-tab="'+t+'" class="'+(tab===t?"active":"")+'">'+({featured:"Featured",all:"All",owned:"Owned",equipped:"Equipped"}[t])+'</button>').join("")+'</div>'+renderPreview()+'<div class="name-sticker-grid">'+renderCards()+'</div>'+(total>visibleCount?'<button type="button" class="mini name-sticker-more">Show more stickers</button>':'');
    root.querySelectorAll("[data-name-sticker-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.nameStickerTab;visibleCount=20;draw();});
    root.querySelectorAll("[data-name-sticker-select]").forEach(b=>b.onclick=()=>{selected=b.dataset.nameStickerSelect;draw();});
     const more=root.querySelector(".name-sticker-more");if(more)more.onclick=()=>{visibleCount+=20;draw();};
    const action=root.querySelector(".name-sticker-preview-action");if(action)action.onclick=async()=>{if(action.disabled)return;action.disabled=true;try{if(staffTarget){const stickerId=equipped===selected?null:selected;const result=await api("/api/staff/user/"+encodeURIComponent(staffTarget.id??staffTarget.userId??staffTarget._id)+"/name-stickers",{method:"POST",body:JSON.stringify({stickerId})});if(!result||result.ok!==true)throw new Error("Server did not confirm the sticker change.");equipped=result.equipped||"";staffTarget.nameSticker=equipped;staffTarget.equippedNameSticker=equipped;staffTarget.equipped_name_sticker=equipped;toast(equipped?"Sticker changed for @"+(staffTarget.username||"user")+".":"Sticker removed from @"+(staffTarget.username||"user")+".");closeModal();await renderOnline(onlinePanelTab);if(state.view==="profile")await loadProfile(state.user);return;}if(owned.has(selected)){if(equipped===selected){await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:null})});equipped="";state.user.nameSticker="";state.user.equippedNameSticker="";toast("Sticker unequipped.");}else{const result=await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:selected})});if(result.equipped!==selected)throw new Error("Server did not confirm the equipped sticker. Please retry.");equipped=selected;state.user.nameSticker=equipped;state.user.equippedNameSticker=equipped;toast("Sticker equipped!");}}else{const result=await api("/api/name-stickers/buy",{method:"POST",body:JSON.stringify({stickerId:selected})});owned.add(selected);state.user.diamonds=Number(result.diamonds);toast("Sticker purchased!");}draw();updateNav();}catch(e){toast(e.message);}finally{action.disabled=false;}};
  };draw();
}async function openStaffNameStickerManager(targetUser){
  const targetId=targetUser?.id??targetUser?.userId??targetUser?._id;
  if(!targetUser||!targetId||!(can("SUPER_ADMIN")||can("DEVELOPER"))||!canAccessStaffTarget(targetUser)){toast("You do not have permission to manage this user's sticker.");return;}
  modal('<section id="mcNameStickerShop" class="name-sticker-shop panel"></section>');
  loadNameStickerShop("mcNameStickerShop",targetUser);
}
const MC_PROFILE_BORDERS=[
 {id:"default",name:"Classic",price:0,description:"Clean, unobstructed profile"},
 {id:"spark",name:"Orbit Spark",price:1200,description:"A bright spark travels around the avatar ring or profile edge"},
 {id:"dual",name:"Dual Orbit",price:1400,description:"Two luminous particles orbit in opposite directions"},
 {id:"rainbow",name:"Rainbow Orbit",price:750,description:"A flowing rainbow trace follows the circular ring or card edge"},
 {id:"electric",name:"Electric Orbit",price:1400,description:"Short electric arcs travel around the outer ring or border"},
 {id:"flame",name:"Flame Ring",price:1300,description:"Small controlled flame accents follow the ring or card perimeter"},
 {id:"frost",name:"Frost Orbit",price:1500,description:"Icy glints circulate along the ring or frame edge"},
 {id:"starlight",name:"Starlight Trail",price:1200,description:"A star and light trail sweep around the perimeter"},
 {id:"crystal",name:"Crystal Orbit",price:1500,description:"Crystal highlights revolve around the ring or card edge"}, {id:"aurora",name:"Aurora Veil",price:1700,description:"Teal, violet and rose aurora ribbons drift around the avatar or profile edge"},
 {id:"nebula",name:"Nebula Bloom",price:1800,description:"A swirling cosmic gradient with pink and purple stardust"},
 {id:"comet",name:"Comet Rush",price:1600,description:"A bright comet streak races around the outer ring"},
 {id:"solar",name:"Solar Flare",price:1900,description:"Gold and amber solar flares shimmer around the profile"},
 {id:"rose",name:"Rosefire",price:1600,description:"Hot pink and ruby petals of light orbit the profile"},
 {id:"cyber",name:"Cyber Pulse",price:1750,description:"Neon cyan and magenta pulses sweep around a futuristic edge"},
 {id:"galaxy",name:"Galaxy Swirl",price:2200,description:"A deep multicolor galaxy spiral with twinkling highlights"},
 {id:"prism",name:"Prismatic",price:2000,description:"A shifting rainbow prism with brilliant rotating color bands"},

];
async function openProfileEffects(targetUser=null){toast("All profile effects are temporarily disabled.");return;}

function openUsernameStudio(targetUser=null){
 const self=!targetUser,target=self?(state.user||{}):targetUser,st=target?.settings||{};
 let color=st.usernameColor||target?.profileColor||"#b56cff",effect=st.usernameColorEffect||"none",strength=Number(st.usernameColorIntensity||65),speed=Number(st.usernameColorSpeed||50),selected=st.usernameDecorationEffect||"";
 const colors=["#ff69b4","#b56cff","#55dcff","#b8f2ff","#ffd166","#55e6a5","#ff5c70","#65a9ff","#ff9d4d","#ffffff","#d2b4ff","#ff3cac"];
 const effects={none:"◯ None",glow:"✨ Soft Glow",pulse:"💓 Pulse",rainbow:"🌈 Rainbow",shimmer:"💫 Shimmer",sparkle:"✧ Sparkle",stardust:"🌌 Stardust",electric:"⚡ Electric",fire:"🔥 Flame Aura",frost:"❄ Frost Aura",heartbeat:"💗 Heartbeat",orbit:"🪐 Orbit Glow",glitch:"👾 Glitch",aurora:"🌈 Aurora Flow",gold:"👑 Golden Shine",shadow:"🌑 Shadow Aura"};
 const styles=MC_USERNAME_EFFECTS.map(x=>'<article class="mc-studio-style'+(selected===x.id?' selected':'')+'" data-style="'+x.id+'"><div class="mc-studio-style-preview" style="color:'+x.color+';background:'+x.bg+'">'+esc(x.preview)+'</div><b>'+esc(x.name)+'</b><small>'+esc(x.status)+'</small><button type="button" class="mc-studio-select">'+(selected===x.id?'✓ Selected':'Select')+'</button></article>').join("");
 const colorButtons=colors.map(c=>'<button type="button" class="mc-color-dot'+(color===c?' active':'')+'" data-color="'+c+'" aria-label="'+c+'" title="'+c+'" aria-pressed="'+(color===c)+'"><span class="mc-color-swatch" style="background-color:'+c+' !important"></span></button>').join("");
 const effectButtons=Object.entries(effects).map(([id,n])=>'<button type="button" class="mc-color-effect'+(effect===id?' active':'')+'" data-effect="'+id+'">'+n+'</button>').join("");
 modal('<section class="mc-username-studio"><h2>✨ Username Studio'+(!self?' · @'+esc(target.username||'member'):'')+'</h2><div class="mc-studio-tabs" role="tablist"><button class="active" data-tab="styles" role="tab">🪽 Styles</button><button data-tab="colors" role="tab">🎨 Colors</button><button data-tab="effects" role="tab">✨ Effects</button><button data-tab="settings" role="tab">⚡ Settings</button></div><div class="mc-studio-tab-panel" id="mcStudioTabPanel"></div><footer class="mc-studio-footer"><button type="button" class="primary" id="mcStudioSave">Save Style</button></footer></section>');
 
 const panel=mcGetById("mcStudioTabPanel"),sampleName=esc(target?.displayName||target?.username||"Your name");
 function preview(){const sample=panel.querySelector("#mcStudioSample");if(!sample)return;sample.classList.add("mc-name-color-target","mc-username-effect-target");sample.dataset.username="__mc_username_preview__";sample.dataset.userId="__mc_username_preview__";sample.dataset.nameColor=color;sample.dataset.mcEffect=selected;sample.dataset.decorationEffect=selected;sample.dataset.nameAnimation=effect;sample.dataset.colorEffect=effect;sample.style.setProperty("--mc-color",color);sample.style.setProperty("--mc-strength",strength/100);sample.style.setProperty("--mc-speed",speed/100);sample.style.setProperty("color",color);sample.style.removeProperty("background-image");sample.style.removeProperty("background-clip");sample.style.removeProperty("-webkit-background-clip");if(effect==="rainbow"||effect==="shimmer"||effect==="gold")sample.style.removeProperty("color");}
 function showTab(tab){document.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 if(tab==="styles"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><div class="mc-studio-style-grid">'+styles+'</div>';preview();panel.querySelectorAll("[data-style]").forEach(card=>card.querySelector("button").onclick=()=>{selected=card.dataset.style;panel.querySelectorAll("[data-style]").forEach(x=>{x.classList.toggle("selected",x.dataset.style===selected);x.querySelector("button").textContent=x.dataset.style===selected?"✓ Selected":"Select";});preview();});return;}
 if(tab==="colors"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Color palette</h3><div class="mc-color-palette">'+colorButtons+'</div><label class="mc-custom-color">Custom color <input id="mcStudioCustom" type="color" value="'+color+'"></label>';panel.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{color=b.dataset.color;panel.querySelectorAll("[data-color]").forEach(x=>x.classList.toggle("active",x===b));panel.querySelector("#mcStudioCustom").value=color;preview();});panel.querySelector("#mcStudioCustom").oninput=e=>{color=e.target.value;panel.querySelectorAll("[data-color]").forEach(x=>x.classList.toggle("active",x.dataset.color===color));preview();};preview();return;}
 if(tab==="effects"){panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Choose one animation</h3><div class="mc-color-effects">'+effectButtons+'</div>';panel.querySelectorAll("[data-effect]").forEach(b=>b.onclick=()=>{effect=b.dataset.effect;panel.querySelectorAll("[data-effect]").forEach(x=>x.classList.toggle("active",x===b));preview();});preview();return;}
 panel.innerHTML='<div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+sampleName+'</strong></div><h3>Effect intensity</h3><label class="mc-studio-slider">Subtle <input id="mcStudioIntensity" type="range" min="10" max="100" step="5" value="'+strength+'"> Strong <b id="mcStudioIntensityVal">'+strength+'%</b></label><h3>Animation speed</h3><label class="mc-studio-slider">Slow <input id="mcStudioSpeed" type="range" min="10" max="100" step="5" value="'+speed+'"> Fast <b id="mcStudioSpeedVal">'+speed+'%</b></label>';panel.querySelector("#mcStudioIntensity").oninput=e=>{strength=+e.target.value;panel.querySelector("#mcStudioIntensityVal").textContent=strength+"%";preview();};panel.querySelector("#mcStudioSpeed").oninput=e=>{speed=+e.target.value;panel.querySelector("#mcStudioSpeedVal").textContent=speed+"%";preview();};preview();}
 document.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));showTab("styles");
 mcGetById("mcStudioSave").onclick=async function(){this.disabled=true;try{const payload={usernameColor:color,profileColor:color,usernameColorGradient:"",usernameColorEffect:effect,usernameColorIntensity:strength,usernameColorSpeed:speed,usernameDecorationEffect:selected};
 const r=self?await api("/api/settings",{method:"PUT",body:JSON.stringify(payload)}):await api("/api/staff/user/"+encodeURIComponent(target.id)+"/username-style",{method:"PATCH",body:JSON.stringify(payload)});
 if(self){state.user.settings={...(state.user.settings||{}),...(r.settings||{}),...payload};state.user.profileColor=color;mcApplyUsernameEffect(selected);applyUsernameColor();}
 else {Object.assign(target,r.user||{});}
 closeModal();if(!self)await openUser(target.id);toast(self?"Username style saved!":"Username style saved for @"+target.username+"!");}catch(e){toast(e.message||"Couldn't save style.");this.disabled=false;}};
}
function applyUsernameColor(){const st=state.user?.settings||{},color=st.usernameColor||state.user?.profileColor||"#b56cff",own=String(state.user?.username||"").trim().toLowerCase(),ownId=String(state.user?.id||"");document.querySelectorAll(".mc-name-color-target").forEach(el=>{const isOwn=(ownId&&String(el.dataset.userId||"")===ownId)||(own&&String(el.dataset.username||"").trim().toLowerCase()===own);const c=isOwn?color:(el.dataset.nameColor||""),fx=isOwn?(st.usernameColorEffect||"none"):(el.dataset.nameAnimation||"none");el.style.removeProperty("background-image");el.style.removeProperty("background-clip");el.style.removeProperty("-webkit-background-clip");if(c&&fx!=="rainbow"&&fx!=="shimmer")el.style.setProperty("color",c,"important");else el.style.removeProperty("color");el.style.setProperty("--mc-color",c||color);el.style.setProperty("--mc-strength",Number(st.usernameColorIntensity||65)/100);el.style.setProperty("--mc-speed",Number(st.usernameColorSpeed||50)/100);el.dataset.colorEffect=fx;el.dataset.nameAnimation=fx;if(isOwn){delete el.dataset.nameGradient;el.dataset.mcEffect=mcUsernameEffectSaved()||"";}});}
document.addEventListener("DOMContentLoaded",()=>mcApplyUsernameEffect(mcUsernameEffectSaved()));

function closeModal() {
  if(activeWarningNotificationId)return;
  const overlay=mcGetById("modal");
  const body=mcGetById("modalBody");
  if(!overlay)return;
  stopModalMedia(body);
  if(modalHistory.length&&body){
    const previousNodes=modalHistory.pop();
    body.replaceChildren(...previousNodes);
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden","false");
    return;
  }
  const closingContent=body?.firstElementChild||null;
  overlay.classList.remove("warning-modal");
  overlay.classList.add("hidden");
  overlay.setAttribute("aria-hidden","true");
  requestAnimationFrame(()=>{
    if(overlay.classList.contains("hidden")&&body&&body.firstElementChild===closingContent){
      body.replaceChildren();
      modalHistory.length=0;
    }
  });
}

// A chat quick-profile popup is a floating panel: tapping anywhere outside
// its card dismisses only that popup, while taps inside it keep working normally.
if(!window.__quickUserOutsideDismissBound){
  window.__quickUserOutsideDismissBound=true;
  document.addEventListener("pointerdown",event=>{
    const target=event.target;
    // The People panel is intentionally persistent: only its ☰ trigger toggles it.

    const overlay=mcGetById("modal");
    const body=mcGetById("modalBody");
    const quickCard=body?.querySelector(".quick-user-card");
    if(overlay&&!overlay.classList.contains("hidden")&&quickCard&&!quickCard.contains(target)){
      closeModal();
    }
  },true);
}

function modal(html) {
  if(activeWarningNotificationId&&!renderingPersistentWarning)return;
  const overlay=mcGetById("modal");
  const body=mcGetById("modalBody");
  if(!body)return;
  if(!overlay.classList.contains("hidden")){
    // Detach, rather than serialize, so previously attached handlers and form
    // state survive while a child option is open.
    if(body.childNodes.length)modalHistory.push(Array.from(body.childNodes));
  }else{
    modalHistory.length=0;
  }
  body.innerHTML=html;
  // Every panel opened from profile actions gets its own close control.
  // The public profile is the exception: its close button is moved into the
  // profile action row by renderUserProfileModal().
  if(!body.querySelector(".profile-modal")&&!body.querySelector(".dm-chat-header")&&!body.querySelector(".doodle-modal")&&!body.querySelector(".mc-profile-border-shop")) addProfileEditPanelClose();
  overlay.classList.remove("hidden");
  overlay.setAttribute("aria-hidden","false");
}

function nameStickerAccessory(user){const sticker=String(user?.nameSticker||"").replace(/[^a-f0-9]/gi,"");return sticker?'<img class="mc-name-sticker-accessory" width="20" height="20" style="width:20px!important;height:20px!important;min-width:20px!important;max-width:20px!important;min-height:20px!important;max-height:20px!important;object-fit:contain!important;display:inline-block!important;flex:0 0 20px!important;vertical-align:middle!important" src="https://fonts.gstatic.com/s/e/notoemoji/latest/'+sticker+'/512.webp" alt="" title="Equipped name sticker" loading="lazy" decoding="async">':"";}
function nameStickerAccessoryForMessage(message){const sticker=message?.nameSticker||onlinePanelCache.find(u=>String(u.id)===String(message?.userId||""))?.nameSticker||"";return nameStickerAccessory({nameSticker:sticker});}
function avatar(u, cls = "avatar") {
  const name = u?.displayName || u?.username || "?";
  const initial = esc(name.slice(0, 1).toUpperCase());
  const src = String(u?.avatar || "").trim();
  const cachedUser=(u?.id!=null?onlinePanelCache?.find(x=>String(x.id)===String(u.id)):null)||(String(u?.id)===String(state.user?.id)?state.user:null)||{};
  const borderId=String(u?.profileBorderId||u?.profile_data?.profileBorderId||cachedUser.profileBorderId||cachedUser.profile_data?.profileBorderId||"default").replace(/[^a-z0-9-]/gi,"");
  const borderClass=borderId&&borderId!=="default"?" mc-profile-border-"+borderId:"";
  return `
    <div class="${cls}${borderClass}" data-user-id="${esc(u?.id||"")}">
      ${src
        ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('avatar-image-failed');this.parentElement.textContent='${initial}'">`
        : initial}
      ${borderId!=="default"?`<span class="mc-avatar-effect-orbit" aria-hidden="true"></span>`:""}
    </div>
  `;
}

function can(requiredRank) {
  if (!state.user) return false;
  const userRank=rankSystem.normalize(state.user.rank);
  const neededRank=rankSystem.normalize(requiredRank);
  return (rankOrder[userRank] ?? -1) >= (rankOrder[neededRank] ?? 999);
}

function canAccessStaffTarget(user){
  if(!state.user||!user||String(state.user.id)===String(user.id))return false;
  const actorRank=rankSystem.normalize(state.user.rank),targetRank=rankSystem.normalize(user.rank);
  if(targetRank==="DEVELOPER"||user.username==="Maleficent")return false;
  return (rankOrder[targetRank]??999)<(rankOrder[actorRank]??-1);
}
function canFeature(key){
  if(!state.user) return false;
  // News publishing is always available to Admin and every higher staff rank.
  if(key==='publish_news'||key==='news_posting')return (rankOrder[rankSystem.normalize(state.user.rank)]??-1)>=(rankOrder.ADMIN??999);
  const roomRole=String(state.currentRoomRole||'USER').toUpperCase();
  const roomOwnedFeature={
    edit_room:['ROOM_OWNER','ROOM_ADMIN'].includes(roomRole),
    edit_rooms:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    delete_room:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    delete_rooms:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_edit_own)&&state.featureGrants.room_edit_own.length>0,
    clear_room:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_clear_own)&&state.featureGrants.room_clear_own.length>0,
    delete_message:roomRole==='ROOM_OWNER'&&Array.isArray(state.featureGrants?.room_delete_messages)&&state.featureGrants.room_delete_messages.length>0
  };
  if(roomOwnedFeature[key])return true;
  if(rankSystem.normalize(state.user.rank)==='DEVELOPER') return true;
  if(state.user.username==='Maleficent'&&state.user.rank==='OWNER') return true;
  const permissionMap={create_room:'can_create_rooms',create_rooms:'can_create_rooms',edit_room:'can_edit_rooms',edit_rooms:'can_edit_rooms',delete_room:'can_delete_rooms',delete_rooms:'can_delete_rooms',profile_note:'can_add_notes',manage_staff_accounts:'can_edit_usernames',account_modifications:'can_manage_profiles',manage_profiles:'can_manage_profiles',edit_email:'can_edit_emails',share_gold:'can_share_gold',delete_message:'can_delete_messages'};
  const permission=state.userPermissions?.[permissionMap[key]||key];if(permission)return !!permission.granted;
  const grantKey=key==='publish_news'?'news_posting':key;
  const grantedRanks=state.featureGrants?.[grantKey]||state.featureGrants?.[key];
  if(Array.isArray(grantedRanks))return grantedRanks.map(x=>rankSystem.normalize(x)).includes(rankSystem.normalize(state.user.rank));
  const required=state.featurePermissions?.[key]||state.featurePermissions?.[grantKey];
  return required ? can(required) : false;
}

/* ---------------- AUTH ---------------- */

function setAuthMode(login) {
  mcGetById("tabLogin").classList.toggle("active", login);
  mcGetById("tabRegister").classList.toggle("active", !login);

  document
    .querySelectorAll(".register-only")
    .forEach(el => el.classList.toggle("hidden", login));

  if (mcGetById("confirmPassword")) mcGetById("confirmPassword").classList.toggle("hidden", login);
  if (mcGetById("passwordStrength")) mcGetById("passwordStrength").classList.toggle("hidden", login);
  [mcGetById("displayName"),mcGetById("registerEmail"),mcGetById("dateOfBirth"),mcGetById("gender"),mcGetById("confirmPassword")].forEach(el=>{if(el) el.required=!login;});
  if(mcGetById("dateOfBirth"))mcGetById("dateOfBirth").max=new Date().toISOString().slice(0,10);

  mcGetById("authSubmit").textContent = login ? "Login" : "Register";
  mcGetById("authMsg").textContent = "";
}

mcGetById("tabLogin").onclick = () => setAuthMode(true);
mcGetById("tabRegister").onclick = () => setAuthMode(false);

async function browserDeviceFingerprint(){
  const canvas=document.createElement('canvas');
  canvas.width=220;canvas.height=40;
  const ctx=canvas.getContext('2d');
  if(ctx){ctx.textBaseline='top';ctx.font='14px Arial';ctx.fillStyle='#7f7f7f';ctx.fillRect(10,5,100,20);ctx.fillStyle='#545454';ctx.fillText('Maleficent Chat device',2,2);}
  const material=[navigator.userAgent,screen.width,Intl.DateTimeFormat().resolvedOptions().timeZone,canvas.toDataURL()||''].join('|');
  if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(material));return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
  return btoa(unescape(encodeURIComponent(material))).slice(0,2000);
}

if (mcGetById("password")) mcGetById("password").addEventListener("input",()=>{
  if (mcGetById("tabRegister").classList.contains("active")) {
    const p=mcGetById("password").value; let score=0;
    if(p.length>=8)score++; if(/[A-Z]/.test(p))score++; if(/[0-9]/.test(p))score++; if(/[^A-Za-z0-9]/.test(p))score++;
    mcGetById("passwordStrength").textContent="Password strength: "+(["Weak","Fair","Good","Strong","Very strong"][score]);
  }
});

mcGetById("authForm").onsubmit = async e => {
  e.preventDefault();

  try {
    const login =
      mcGetById("tabLogin").classList.contains("active");

    const result = await api(
      login ? "/api/login" : "/api/register",
      {
        method: "POST",
        body: JSON.stringify({
          username: mcGetById("username").value.trim(),
          displayName: mcGetById("displayName").value.trim(),
          email: mcGetById("registerEmail")?.value.trim(),
          dateOfBirth: mcGetById("dateOfBirth")?.value,
          gender: mcGetById("gender")?.value,
          password: mcGetById("password").value,
          confirmPassword: mcGetById("confirmPassword")?.value,
          deviceFingerprint: login ? undefined : await browserDeviceFingerprint()
        })
      }
    );

    if (result.token) safeStorage.setItem("mc_token", result.token);
    // A successful login must not be discarded just because the optional
    // bootstrap request fails. Keep the authenticated user and open the app;
    // bootstrap can be retried on the next refresh.
    state.user = result.user;
    state.featurePermissions = {};
    state.featureGrants = {};
    state.userPermissions = {};
    try {
      const boot = await api("/api/bootstrap");
      state.user = boot.user || result.user;
      state.featurePermissions = boot.featurePermissions || {};
      state.featureGrants = boot.settings?.feature_grants || {};
      state.userPermissions = boot.userPermissions || {};
    } catch (bootstrapError) {
      console.warn("Login succeeded but bootstrap failed; continuing with the authenticated user.", bootstrapError);
    }

    await startAuthenticatedAppSafely();
  } catch (error) {
    mcGetById("authMsg").textContent = error.message;
    if(/you have been banned/i.test(String(error.message||""))){showBanLock(error.reason||String(error.message).replace(/^.*you have been banned\s*/i,"").replace(/^[:.\-]\s*/,"")||"Community rules");}
    else if(/you have been kicked/i.test(String(error.message||"")) && error.kickedUntil){showKickLock(error.kickedUntil,error.reason||"Community rules");}
  }
};

// Mark the bundle ready only after the login handler has been registered.
window.__MC_APP_READY__ = true;

mcGetById("logout").onclick = async () => {
  try {
    await api("/api/logout", {
      method: "POST"
    });
  } finally {
    safeStorage.removeItem("mc_token");
    location.reload();
  }
};

let actionLockTimer=null;


function clearActionLock(){if(actionLockTimer)clearTimeout(actionLockTimer);actionLockTimer=null;const box=mcGetById("actionLock");if(box){box.classList.add("hidden");box.innerHTML="";box.dataset.lockType="";}}

// Socket.IO provides instant delivery; REST reconciliation is the safety net
// for missed events, background suspension, and transient connection failures.
let roomMessageSyncTimer=null;
let roomMessageSyncInFlight=false;
let roomMessageSyncSignature="";
let activeDMSyncTimer=null;
let activeDMSyncInFlight=false;
let activeDMSyncSignature="";
async function refreshRoomMessageList(roomId,{force=false}={}){
  if(!state.user||!roomId||String(state.currentRoom)!==String(roomId))return false;
  const requestedRoom=String(roomId);
  const data=await api("/api/rooms/"+encodeURIComponent(requestedRoom)+"/messages");
  if(String(state.currentRoom)!==requestedRoom||!Array.isArray(data.messages))return false;
  const list=mcGetById("messages");if(!list)return false;
  const incoming=data.messages;
  // A history request can finish after a Socket.IO event has appended a newer
  // message. Merge by ID so a slower REST response cannot erase live delivery.
  const merged=new Map(incoming.map(message=>[String(message.id),message]));
  for(const liveMessage of (Array.isArray(state.messages)?state.messages:[])){
    if(String(liveMessage.roomId)!==requestedRoom)continue;
    const key=String(liveMessage.id),serverMessage=merged.get(key);
    merged.set(key,serverMessage?{...serverMessage,...liveMessage}:liveMessage);
  }
  const reconciled=[...merged.values()]
    .filter(message=>!message.expiresAt||Number(message.expiresAt)>Date.now())
    .sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const knownIds=new Set((Array.isArray(state.messages)?state.messages:[]).map(message=>String(message.id)));
  for(const message of reconciled){
    if(isFireworksWishMessage(message)&&!knownIds.has(String(message.id)))showFireworksWishPopup(message);
  }
  const signature=requestedRoom+":"+reconciled.map(m=>JSON.stringify([m.id,m.text,m.edited,m.deleted,m.pinned,m.reactions,m.attachment,m.expiresAt])).join("|");
  if(!force&&signature===roomMessageSyncSignature)return true;
  const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
  state.messages=reconciled;
  list.innerHTML=reconciled.map(messageHTML).join("");
  roomMessageSyncSignature=signature;
  if(nearBottom)list.scrollTop=list.scrollHeight;
  return true;
}
function startRoomMessageBackgroundSync(){
  if(roomMessageSyncTimer)clearInterval(roomMessageSyncTimer);
  roomMessageSyncTimer=setInterval(async()=>{
    const roomId=String(state.currentRoom||"");
    if(!state.user||!roomId||roomMessageSyncInFlight||document.hidden)return;
    roomMessageSyncInFlight=true;
    try{await refreshRoomMessageList(roomId);}
    catch(error){console.warn("Background room-message sync failed:",error?.message||error);}
    finally{roomMessageSyncInFlight=false;}
  },8000);
}

async function refreshActiveDMMessageList(peerId){
  if(!state.user||!peerId||String(state.dmUserId)!==String(peerId))return false;
  const requestedPeer=String(peerId);
  const data=await api("/api/dm/"+encodeURIComponent(requestedPeer));
  if(String(state.dmUserId)!==requestedPeer||!Array.isArray(data.messages))return false;
  const list=mcGetById("dmMessages");
  const incoming=data.messages;
  // Keep Socket.IO messages that arrived while this history request was in flight.
  const merged=new Map(incoming.map(message=>[String(message.id),message]));
  for(const liveMessage of (Array.isArray(state.dmMessages)?state.dmMessages:[])){
    const key=String(liveMessage.id),serverMessage=merged.get(key);
    merged.set(key,serverMessage
      ?{...serverMessage,...liveMessage,read:!!(serverMessage.read||liveMessage.read),deleted:!!(serverMessage.deleted||liveMessage.deleted)}
      :liveMessage);
  }
  const reconciled=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const signature=requestedPeer+":"+reconciled.map(m=>JSON.stringify([m.id,m.message,m.text,m.edited,m.deleted,m.read,m.reactions,m.attachment,m.expiresAt,m.data])).join("|");
  state.dmMessages=reconciled;
  if(list){
    const count=mcGetById("dmSearchCount");if(count)count.textContent=incoming.length+" messages";
    // Polling remains the recovery path, but don't rebuild hundreds of message
    // nodes every 8 seconds when the conversation has not changed.
    if(signature===activeDMSyncSignature&&list.childElementCount>0)return true;
    const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
    list.innerHTML=reconciled.length?reconciled.map(m=>dmMessageHTML(m,reconciled,state.dmPeerUser||{})).join(""):'<p class="muted">No private messages yet.</p>';
    if(nearBottom)list.scrollTop=list.scrollHeight;
    activeDMSyncSignature=signature;
  }
  return true;
}

// Socket.IO is the instant delivery path. This low-frequency, single-flight
// recovery catches messages missed during mobile background suspension or a
// transient socket gap, without reloading the page or touching session state.
function startActiveDMMessageBackgroundSync(){
  if(activeDMSyncTimer)clearInterval(activeDMSyncTimer);
  activeDMSyncTimer=setInterval(async()=>{
    const peerId=String(state.dmUserId||"");
    if(!state.user||!peerId||activeDMSyncInFlight||document.hidden)return;
    activeDMSyncInFlight=true;
    try{await refreshActiveDMMessageList(peerId);}
    catch(error){console.warn("Background private-message recovery failed:",error?.message||error);}
    finally{activeDMSyncInFlight=false;}
  },8000);
}

async function authenticateSocketAndJoinRoom(socket=state.socket, syncHistory=true) {
  if(!socket || !socket.connected || !state.user) return false;
  return new Promise(resolve=>{
    socket.emit("auth",{token:safeStorage.getItem("mc_token")||""},async ack=>{
      if(!ack?.ok || socket!==state.socket || !socket.connected){resolve(false);return;}
      let access=state.currentRoom&&window.__mcRoomJoinTokens?.[String(state.currentRoom)]?{roomId:String(state.currentRoom),joinToken:window.__mcRoomJoinTokens[String(state.currentRoom)]}:null;
      if(!access){try{access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");}catch{}}
      if(!state.currentRoom || String(access?.roomId??"")!==String(state.currentRoom) || !access?.joinToken){resolve(true);return;}
      // Wait until the server confirms this socket has joined the room.
      // Otherwise a message sent immediately after joining can race the subscription.
      socket.emit("join-room",access,async joinAck=>{
        if(!joinAck?.ok || socket!==state.socket || !socket.connected){resolve(false);return;}
        if(!syncHistory){resolve(true);return;}
        const roomId=String(state.currentRoom);
        try{
          const data=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages");
          if(socket!==state.socket || !socket.connected || String(state.currentRoom)!==roomId){resolve(false);return;}
          state.messages=Array.isArray(data.messages)?data.messages:[];
          const list=mcGetById("messages");
          if(list){list.innerHTML=state.messages.map(messageHTML).join("");list.scrollTop=list.scrollHeight;}
        }catch(error){
          console.warn("Room message resync failed:",error?.message||error);
        }
        resolve(true);
      });
    });
  });
}

/* ---------------- START ---------------- */

/* ---------------- START ---------------- */

async function start() {
  checkUnderConstruction();
  mcGetById("auth").classList.add("hidden");
  mcGetById("app").classList.remove("hidden");

  // Restore the saved device push subscription after every login/session restore.
  syncSiteNotificationState().catch(error=>console.warn("Push notification state restore failed:",error?.message||error));
  // Restore any outstanding warning immediately on login, independent of socket state.
  loadPendingWarning().catch(error=>console.warn("Pending warning restore failed:",error?.message||error));
  updateNav();
  applyTheme(state.user?.settings?.theme||state.user?.theme||'obsidian');
  if(state.user?.banned) showBanLock(state.user.banReason||"Community rules"); else if(state.user?.kickedUntil&&state.user.kickedUntil>Date.now()) showKickLock(state.user.kickedUntil,state.user.kickReason||"Community rules"); else clearActionLock();

  if (state.socket) {
    try {
      state.socket.disconnect();
    } catch {}
  }

  state.socket = io();
  // Reconcile the open room every 2 seconds. Socket.IO remains the instant path;
  // this catches any event missed by a sleeping or temporarily disconnected client.
  startRoomMessageBackgroundSync();
  startActiveDMMessageBackgroundSync();
  state.socket.io.opts.reconnection = true;
  state.socket.io.opts.reconnectionAttempts = Infinity;
  state.socket.io.opts.reconnectionDelay = 500;
  state.socket.io.opts.reconnectionDelayMax = 5000;
  // Socket.IO handles all live room and private-message delivery.
  state.socket.on("under-construction:status",payload=>{
    if(payload?.enabled&&!isOwnerExempt())showConstructionPanel(payload.until);
    else hideConstructionPanel();
    const toggle=mcGetById("staffUnderConstructionToggle");
    if(toggle&&isOwnerExempt()){toggle.checked=!!payload?.enabled;toggle.setAttribute("aria-checked",toggle.checked?"true":"false");}
    const statusLabel=mcGetById("staffConstructionStatus");
    if(statusLabel){statusLabel.textContent=payload?.enabled?"ON · Maintenance enabled":"OFF · Site open";statusLabel.classList.toggle("is-on",!!payload?.enabled);}
  });
  state.socket.on("room:theme",data=>{if(!data?.roomId||!data?.theme)return;const room=state.rooms.find(r=>String(r.id)===String(data.roomId));if(room)room.roomTheme=data.theme;});
  state.socket.on("gold:update",data=>{ if(state.user&&data?.gold!==undefined){state.user.gold=data.gold; updateNav();}});
  state.socket.on("wallet:update",data=>{if(!state.user||String(data?.userId)!==String(state.user.id))return;if(data.diamonds!==undefined)state.user.diamonds=Number(data.diamonds)||0;if(data.gold!==undefined)state.user.gold=Number(data.gold)||0;updateNav();if(state.view==="wallet")loadWallet().catch(()=>{});});

  state.socket.on("connect", () => {
    loadNotifications();
    // A connect event can fire before or after the login flow joins the age-appropriate chat.
    // Authenticate and restore room membership first, then reconcile both live
    // channels so messages missed while offline appear without reopening a view.
    const connectedSocket=state.socket;
    authenticateSocketAndJoinRoom(connectedSocket,true).then(ok=>{
      if(!ok||connectedSocket!==state.socket||!connectedSocket.connected)return;
      if(state.dmUserId)refreshActiveDMMessageList(String(state.dmUserId)).catch(error=>console.warn("Private-message reconnect recovery failed:",error?.message||error));
      loadDMList().catch(error=>console.warn("Post-reconnect inbox sync failed:",error?.message||error));
      refreshTopDMUnreadBadge();
    }).catch(error=>console.warn("Socket recovery failed:",error?.message||error));
  });
  // Socket.IO can finish its first handshake before listeners are attached on slow/older clients.
  // If it is already connected here, perform the same authentication/join recovery explicitly.
  if(state.socket.connected){
    authenticateSocketAndJoinRoom(state.socket,true).then(ok=>{
      if(ok&&state.dmUserId)refreshActiveDMMessageList(String(state.dmUserId)).catch(error=>console.warn("Initial private-message recovery failed:",error?.message||error));
    }).catch(error=>console.warn("Initial socket recovery failed:",error?.message||error));
  }
  state.socket.on("room-error",d=>{
    toast(d?.error||"Could not join room.");
    if(d?.roomId&&String(d.roomId)===String(state.currentRoom)){
      try{const access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(access?.roomId)===String(d.roomId))safeStorage.removeItem("mc_room_join");}catch{}
      state.currentRoom=null;state.currentRoomRole="USER";state.messages=[];
      if(mcGetById("messages"))mcGetById("messages").innerHTML="";
      try{const fallbackRoom=roomForAgeRouting();joinRoom(fallbackRoom.id).catch(()=>renderRooms());}catch{renderRooms();}
    }
  });
  state.socket.on("dm-typing",d=>{
    if(String(d?.recipientId||"")!==String(state.user?.id)||String(d?.userId||"")!==String(state.dmUserId))return;
    const status=mcGetById("dmTypingStatus");
    if(!status||!state.dmUserId)return;
    clearTimeout(state.dmTypingResetTimer);
    status.textContent=d?.typing?((typeof d.user==="string"?d.user:"Someone")+" is typing…"):"Quote a message to reply · Attach photos or files";
    if(d?.typing)state.dmTypingResetTimer=setTimeout(()=>{if(status.isConnected)status.textContent="Quote a message to reply · Attach photos or files";},3500);
  });

  state.socket.on('rooms_updated', async()=>{try{await loadRooms();renderRooms();renderSidebarRoomList();renderRoomQuickNav();}catch{}});
  state.socket.on("connect",()=>{loadRooms().catch(()=>{});});

  state.socket.on("username:style:update",payload=>{
    const uid=String(payload?.userId||''),settings=payload?.settings||{};
    if(!uid)return;
    document.querySelectorAll('.mc-name-color-target[data-user-id="'+CSS.escape(uid)+'"],.mc-username-effect-target[data-user-id="'+CSS.escape(uid)+'"]').forEach(el=>{
      el.dataset.nameColor=settings.usernameColor||payload.profileColor||'';
      el.dataset.nameGradient=settings.usernameColorGradient||'';
      el.dataset.nameAnimation=settings.usernameColorEffect||'none';
      el.dataset.colorEffect=settings.usernameColorEffect||'none';
      el.dataset.mcEffect=settings.usernameDecorationEffect||'';el.dataset.decorationEffect=settings.usernameDecorationEffect||'';
      el.style.setProperty('--mc-color',settings.usernameColor||payload.profileColor||'');
      el.style.setProperty('--mc-strength',Number(settings.usernameColorIntensity||65)/100);
      el.style.setProperty('--mc-speed',Number(settings.usernameColorSpeed||50)/100);
    });
    applyUsernameColor();
    loadUsers().catch(()=>{});
  });
  state.socket.on("presence", () => {
    // Refresh the visible public profile's status and room without closing the profile.
    const profileModal=document.querySelector("#modal .profile-modal");
    const profileUserId=profileModal?.getAttribute("data-sf-user-id");
    if(profileUserId){
      api("/api/users/"+encodeURIComponent(profileUserId)+"/profile").then(data=>{
        const liveUser=data?.user;if(!liveUser)return;
        const status=profileModal.querySelector(".profile-live-status");
        const room=profileModal.querySelector(".profile-live-room");
        if(status)status.textContent=liveUser.online?"Online":"Offline";
        if(room)room.textContent=liveUser.online&&liveUser.currentRoom
          ?((liveUser.currentRoom.icon?liveUser.currentRoom.icon+" ":"")+(liveUser.currentRoom.name||"Chat"))
          :"Not in a room";
      }).catch(()=>{});
    }
    // Room occupancy affects both the room list and the horizontal room shortcuts,
    // including while the user is already chatting inside a room.
    clearTimeout(window.__mcRoomPresenceTimer);
    window.__mcRoomPresenceTimer=setTimeout(async()=>{
      try{
        const data=await api("/api/rooms");
        if(Array.isArray(data.rooms)){
          state.rooms=sanitizeRoomList(data.rooms);
          renderRooms();
        }else renderRoomQuickNav();
      }catch{renderRoomQuickNav();}
    },450);
    const onlinePanel=mcGetById("onlinePanel");
    if(onlinePanel && !onlinePanel.classList.contains("hidden")) renderOnline(onlinePanelTab);
    if(state.view==="users")loadUsers().catch(()=>{});
  });

  state.socket.on("message", message => {
    if (String(message.roomId) === String(state.currentRoom)) {
      const messageId=String(message.id||"");
      const alreadyRendered=messageId&&Array.from(document.querySelectorAll("[data-mid]")).some(node=>String(node.dataset.mid)===messageId);
      if(!alreadyRendered){
        appendMessage(message);
        if (document.hidden && String(message.userId||"")!==String(state.user?.id)) showSiteNotification(message.displayName||message.username||"New message", String(message.text||"New room message").slice(0,180), "rooms");
      }
    }
  });

  state.socket.on("system-message", notice => {
    // Room IDs can arrive as numbers from one path and strings from another.
    // Normalize before comparing so Aurora/system notices are not silently dropped.
    if(!notice?.roomId || String(notice.roomId)===String(state.currentRoom)) {
      appendMessage({...notice,system:true});
    }
  });
  state.socket.on("gravity:invite", invite => window.GravityRun && window.GravityRun.showInvite(invite));

  state.socket.on("message:update", message => {
    if(message?.deleted){
      state.messages=(state.messages||[]).filter(item=>String(item.id)!==String(message.id));
      const element=document.querySelector(`[data-mid="${message.id}"]`);
      if(element)element.remove();
      return;
    }
    const index=(state.messages||[]).findIndex(item=>String(item.id)===String(message.id));
    if(index>=0)state.messages[index]={...state.messages[index],...message};
    const element=document.querySelector(`[data-mid="${message.id}"]`);
    if(element)element.outerHTML=messageHTML(message);
  });

  state.socket.on("message:delete", data => {
    state.messages=(state.messages||[]).filter(message=>String(message.id)!==String(data.id));
    const element=document.querySelector(`[data-mid="${data.id}"]`);
    if(element)element.remove();
  });

  state.socket.on("room:kicked", data => {
    if(String(data?.roomId)!==String(state.currentRoom))return;
    try{const access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(access?.roomId)===String(data.roomId))safeStorage.removeItem("mc_room_join");}catch{}
    state.currentRoom=null;state.currentRoomRole="USER";
    mcGetById("viewRooms")?.classList.remove("chatting","main-room-chat");mcGetById("chatWrap")?.classList.add("hidden");
    state.messages=[];
    if(mcGetById("messages"))mcGetById("messages").innerHTML="";
    toast("You were removed from this room. Reason: "+String(data?.reason||"Room rules"));
    try{const fallbackRoom=roomForAgeRouting();if(String(fallbackRoom.id)!==String(state.currentRoom))joinRoom(fallbackRoom.id).catch(()=>renderRooms());}catch{renderRooms();}
  });
  state.socket.on("room:clear", () => {
    if (state.currentRoom) {
      state.messages=(state.messages||[]).filter(m=>String(m.roomId)!==String(state.currentRoom));
      mcGetById("messages").innerHTML = "";
      toast("Room cleared by staff.");
    }
  });
  state.socket.on("site:messages-cleared",()=>{state.messages=[];if(mcGetById("messages"))mcGetById("messages").innerHTML="";if(state.dmUserId)openDM(state.dmUserId);if(state.currentRoom)toast("Owner cleared all site chat messages.");});

  state.socket.on("typing", data => {
    if(String(data?.roomId||"")!==String(state.currentRoom||""))return;
    const indicator=mcGetById("typing");
    if(!indicator)return;
    clearTimeout(state.roomTypingResetTimer);
    indicator.textContent=data?.typing? `${esc(data.user)} is typing…`:"";
    if(data?.typing)state.roomTypingResetTimer=setTimeout(()=>{if(indicator.isConnected)indicator.textContent="";},3500);
  });

  state.socket.on("notification", data => {
    loadNotifications();
    if(document.hidden)showSiteNotification(data?.title||"Maleficent Chat",String(data?.message||data?.body||"You have a new notification").slice(0,180),"notifications");
  });
  state.socket.on("room:announcement",()=>{if(state.currentRoom)loadRoomAnnouncements(state.currentRoom)});
  state.socket.on("room:announcement-delete",()=>{if(state.currentRoom)loadRoomAnnouncements(state.currentRoom)});
  state.socket.on("kick-lock", data => {
    safeStorage.removeItem("mc_token");safeStorage.removeItem("mc_room_join");
    mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
    showKickLock(data?.kickedUntil||data?.until,data?.reason);
    try{state.socket?.disconnect();}catch{}
  });
  state.socket.on("ban-lock", data => {
    safeStorage.removeItem("mc_token");safeStorage.removeItem("mc_room_join");
    mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
    showBanLock(data?.reason);
    try{state.socket?.disconnect();}catch{}
  });
  state.socket.on("mute-notice", data => {
    showMuteBanner(data?.until||Date.now()+Math.max(1,Number(data?.minutes)||1)*60000,data?.reason||"");
    loadNotifications();
  });
  state.socket.on("warning-popup", data => {
    // Show immediately from the live event, then reconcile with the durable
    // unread notification record so the same warning survives offline periods.
    if(data?.id)showPersistentWarning({id:String(data.id),type:"warning",text:data.reason||"Please review the community rules."});
    loadNotifications();
  });
  state.socket.on("news", () => {
    if(state.view==="news") loadNews();
  });
  state.socket.on("brand-news", () => {
    if(state.view==="brandNews") loadBrandNews();
  });

  state.socket.on("dm-updated", payload => {
    const updated=payload?.message;
    if(!updated?.id)return;
    state.dmMessages=(state.dmMessages||[]).map(message=>String(message.id)===String(updated.id)?{...message,...updated}:message).filter(message=>!message.deleted);
    const peer=String(state.dmUserId||""),from=String(updated.from??""),to=String(updated.to??"");
    if(peer&&(from===peer||to===peer)){
      const list=mcGetById("dmMessages");
      if(list&&state.dmPeerUser){
        list.innerHTML=state.dmMessages.map(message=>dmMessageHTML(message,state.dmMessages,state.dmPeerUser)).join("")||'<p class="muted">No private messages yet.</p>';
        list.scrollTop=list.scrollHeight;
      }
    }
    loadDMList().catch(()=>{});
  });
  state.socket.on("dm", message => {
    refreshTopDMUnreadBadge();
    const from=String(message?.from??message?.senderId??message?.fromId??"");
    const to=String(message?.to??message?.receiverId??message?.toId??"");
    const myId=String(state.user?.id??"");
    if(from!==myId){const sender=from==="system-bot"?"System Bot":(message?.displayName||message?.username||"Someone");const notice=sender+" has sent you a private message";if(document.hidden)showSiteNotification("💌 @"+sender,notice,"messages",`/?dm=${encodeURIComponent(from)}`);else showPrivateMessagePopup(message);}
    const peer=state.dmPeerUser;
    const activePeerId=String(state.dmUserId??"");
    if(message && peer && activePeerId && (from===activePeerId||to===activePeerId) && (from===myId||to===myId)){
      // Append the new message in place. Reopening the conversation on every
      // socket event refetched the full user directory and conversation history.
      state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
      if(!state.dmMessages.some(item=>String(item.id)===String(message.id))){
        state.dmMessages.push(message);
        const list=mcGetById("dmMessages");
        if(list){
          const empty=list.querySelector(".muted");
          if(empty)empty.remove();
          list.insertAdjacentHTML("beforeend",dmMessageHTML(message,state.dmMessages,peer));
          list.scrollTop=list.scrollHeight;
        }
      }
      if(from!==myId) api("/api/dm/"+encodeURIComponent(from)+"/read",{method:"POST"}).catch(()=>{});
      loadDMList().catch(()=>{});
    }else{
      loadDMList().catch(()=>{});
      toast("New private message");
    }
  });
  state.socket.on("dm-read", payload => {
    const from=String(payload?.from||""),to=String(payload?.to||""),myId=String(state.user?.id||"");
    if(!from||!to||from!==myId)return;
    const peerId=String(state.dmUserId||"");
    if(peerId!==to)return;
    state.dmMessages=(state.dmMessages||[]).map(message=>
      String(message.from)===from&&String(message.to)===to?{...message,read:true}:message
    );
    const list=mcGetById("dmMessages");
    if(list&&state.dmPeerUser){
      list.innerHTML=state.dmMessages.map(message=>dmMessageHTML(message,state.dmMessages,state.dmPeerUser)).join("")||'<p class="muted">No private messages yet.</p>';
    }
  });

  // Keep the room directory completely out of view during sign-in. Members should
  // land straight in their age-appropriate room, without an intermediate room-picker
  // screen flashing while the room list and join request are loading.
  state.view = "rooms";
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  mcGetById("viewRooms")?.classList.add("hidden");
  document.querySelectorAll(".nav[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === "rooms"));

  await loadRooms();

  // Resolve the destination from a fresh server room list and join it in the
  // same login flow. Never expose the room directory as a required intermediate step.
  const bootParams=new URL(window.location.href).searchParams;
  state.returnRoomId=bootParams.get("returnRoomId")||null;
  let joined=false;
  let lastJoinError="";
  for(let attempt=0;attempt<6&&!joined;attempt++){
    try{
      const latest=await api("/api/rooms");
      if(Array.isArray(latest.rooms))state.rooms=sanitizeRoomList(latest.rooms);
      state.roomListMode="all";
      renderRooms();
      const requestedRoom=attempt===0&&state.returnRoomId?state.rooms.find(room=>String(room.id)===String(state.returnRoomId)):null;
      const targetRoom=requestedRoom||roomForMainChat();
      joined=await joinRoom(String(targetRoom.id),{silent:true});
      if(!joined)lastJoinError="The server did not complete the room join.";
    }catch(error){
      lastJoinError=String(error?.message||error);
      if(attempt===0)console.warn("Automatic age-room routing is waiting for room setup:",lastJoinError);
    }
    if(!joined&&attempt<5)await new Promise(resolve=>setTimeout(resolve,500+attempt*500));
  }
  // The room directory is not part of the signed-in flow. The chat is now
  // a sibling of the directory, so keep the picker hidden after successful entry.
  if(joined){
    mcGetById("viewRooms")?.classList.remove("hidden");
  }else{
    mcGetById("viewRooms")?.classList.add("hidden");
    console.error("Automatic age-room entry failed after retries:",lastJoinError);
    toast("We couldn't open your age-appropriate room automatically. Please contact staff. "+lastJoinError);
  }
  await loadNotifications();
  if(bootParams.get("staffSpace")==="1"){
    state.view="management";
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="management"));
    await renderView();
  }
  // Notification Reply/Open actions deep-link directly into the sender conversation.
  const notificationPeer=new URL(window.location.href).searchParams.get("dm");
  if(notificationPeer){
    await openDM(notificationPeer);
    window.history.replaceState({},document.title,window.location.pathname+window.location.hash);
    requestAnimationFrame(()=>{mcGetById("dmText")?.focus();});
  }
}


// Keep a frontend initialization failure from leaving the signed-in screen blank.
// If the full app startup fails, recover the authenticated shell and try to join Main Chat directly.
async function startAuthenticatedAppSafely(){
  try{
    await start();
    if(state.user?.mutedUntil&&(Number(state.user.mutedUntil)||Date.parse(state.user.mutedUntil))>Date.now())showMuteBanner(state.user.mutedUntil,state.user.muteReason||"");
  }catch(error){
    console.error("Maleficent Chat startup failed; attempting Main Chat recovery:",error);
    mcGetById("auth")?.classList.add("hidden");
    mcGetById("app")?.classList.remove("hidden");
    document.querySelectorAll(".view").forEach(view=>view.classList.add("hidden"));
    const roomsView=mcGetById("viewRooms");
    roomsView?.classList.remove("hidden");
    state.view="rooms";
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view==="rooms"));
    try{
      await loadRooms();
      const room=roomForMainChat();
      const recovered=await joinRoom(String(room.id),{silent:true});
      if(!recovered)throw new Error("Main Chat join did not complete.");
      roomsView?.classList.remove("hidden");
      toast("Chat restored. You are in Main Chat.");
    }catch(recoveryError){
      console.error("Main Chat recovery failed:",recoveryError);
      roomsView?.classList.add("hidden");
      const message=mcGetById("authMsg");
      if(message)message.textContent="Chat could not start: "+String(recoveryError?.message||recoveryError);
      toast("Main Chat could not open: "+String(recoveryError?.message||recoveryError));
    }
  }
}

async function bootstrap() {
  let data=null,lastError=null;
  // A short transient API/network failure during a mobile page restore should
  // not strand a valid signed-in user at the login screen. Retry once without
  // discarding the durable token or changing any account data.
  for(let attempt=0;attempt<2;attempt++){
    try{data=await api("/api/bootstrap");lastError=null;break;}
    catch(error){
      lastError=error;
      const retryable=!Number(error?.status)||Number(error.status)>=500;
      if(!retryable||attempt===1)break;
      await new Promise(resolve=>setTimeout(resolve,700));
    }
  }
  if(!data){
    const error=lastError||new Error("Could not restore your session.");
    // A kicked or banned account is intentionally rejected by bootstrap.
    if(/you have been kicked/i.test(String(error?.message||""))&&error?.kickedUntil){
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showKickLock(error.kickedUntil,error.reason||"Community rules");
    }else if(/you have been banned/i.test(String(error?.message||""))){
      mcGetById("auth")?.classList.add("hidden");mcGetById("app")?.classList.add("hidden");
      showBanLock(error.reason||"Community rules");
    }else if(mcGetById("authMsg")){
      mcGetById("authMsg").textContent=Number(error?.status)===401
        ?"Your session has expired. Please sign in again."
        :"Could not restore your session. Please try again. "+String(error?.message||"");
    }
    return;
  }
  if(data.user){
    state.user=data.user;
    state.featurePermissions=data.featurePermissions||{};
    state.featureGrants=data.settings?.feature_grants||{};
    state.modeManagement=data.settings?.mode_management||{};
    state.userPermissions=data.userPermissions||{};
    await startAuthenticatedAppSafely();
  }
}

/* ---------------- NAVIGATION ---------------- */

function updateNav() {
  if (!state.user) return;

  mcGetById("meMini").innerHTML = `
    ${avatar(state.user)}
    <div class="me-mini-copy"><b>${esc(state.user.displayName)}</b><small>${rank(state.user.rank)} · Lv ${state.user.level || 1}</small></div>
  `;

  if (mcGetById("topProfile")) {
    mcGetById("topProfile").innerHTML = avatar(state.user, "top-avatar");
  }

  const staffSpaceLabels={MOD:"Mod Space",ADMIN:"Admin Space",SUPER_ADMIN:"Super Admin Space",ELITE:"Elite Space",GUARDIAN:"Guardian Space",COOWNER:"CoOwner Space",OWNER:"Owner Space",DEVELOPER:"Developer Space"};
  const currentStaffRank=rankSystem.normalize(state.user?.rank);
  const aiCompanionRanks=["PREMIUM","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  document.querySelectorAll("#aiCompanionNav").forEach(el=>el.classList.toggle("hidden",!aiCompanionRanks.includes(currentStaffRank)));
  const canOpenStaffSpace=Object.prototype.hasOwnProperty.call(staffSpaceLabels,currentStaffRank)||canFeature("view_staff_dashboard");
  document.querySelectorAll(".staff-only").forEach(el =>
    el.classList.toggle("hidden", !canOpenStaffSpace)
  );
  const managementLabel=mcGetById("managementSpaceNavLabel");
  if(managementLabel) managementLabel.textContent=staffSpaceLabels[currentStaffRank]||"Staff Dashboard";
  const reportButton=mcGetById("topFlag");
  if(reportButton) reportButton.classList.toggle("hidden", !can("MOD")&&!canFeature("view_staff_dashboard"));

  document
    .querySelectorAll(".owner-only")
    .forEach(el =>
      el.classList.toggle(
        "hidden",
        !(
          (rankSystem.normalize(state.user.rank) === "DEVELOPER" || (rankSystem.normalize(state.user.rank) === "OWNER" && state.user.username === "Maleficent"))
        )
      )
    );

  document
    .querySelectorAll(".admin-only")
    .forEach(el =>
      el.classList.toggle("hidden", !can("ADMIN"))
    );

  // News publishing follows the actual feature-grant policy, not a hard-coded
  // ADMIN class. This keeps the button in sync with Owner Space grants.
  const newsPublishButton=mcGetById("publishNews");
  if(newsPublishButton)newsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));
  const brandNewsPublishButton=mcGetById("publishBrandNews");
  if(brandNewsPublishButton)brandNewsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));

  // Room creation is Premium+ by default; staff ranks are explicitly eligible too.
  const roomCreatorRanks=["PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  const mayCreateRooms=roomCreatorRanks.includes(rankSystem.normalize(state.user?.rank))||canFeature("create_room")||canFeature("create_rooms");
  document.querySelectorAll("#newRoom, .room-create-button").forEach(el=>el.classList.toggle("hidden",!mayCreateRooms));
  document.querySelectorAll(".coowner-only").forEach(el=>{
    if(el.id==="newRoom"||el.classList.contains("room-create-button")) el.classList.toggle("hidden",!mayCreateRooms);
  });
}

function renderSidebarRoomList(){
  const root=mcGetById("roomsNavList");
  if(!root)return;
  const rooms=sortRoomsForNavigation((Array.isArray(state.rooms)?state.rooms:[]).filter(room=>!isParallelSplitRoom(room)));
  const roomItems=rooms.map(room=>{
    const active=String(state.currentRoom)===String(room.id);
    const locked=room.locked??!!room.passwordHash;
    return `<button type="button" class="rooms-nav-item ${active?'active':''}" data-sidebar-room-id="${esc(room.id)}" title="${esc(room.name)}">
      <span class="rooms-nav-item-icon">${room.banner?`<img src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")}</span>
      <span class="rooms-nav-item-name">${esc((room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim()))?"Main Chat":(room.name||"Chat"))}</span>
      ${locked?'<span class="rooms-nav-item-lock">🔒</span>':''}
      <span class="rooms-nav-join-label">${active?"✓ Joined":"Join"}</span>
      <span class="rooms-nav-item-count">${Number(room.onlineCount||0)}</span>
    </button>`;
  }).join("");
  root.innerHTML=roomItems||'<div class="rooms-nav-empty">No rooms available</div>';
  // Restore the More option at the bottom of the room list.
  const more=document.createElement("button");
  more.type="button";
  more.className="rooms-nav-more";
  more.id="roomsNavMore";
  more.innerHTML='<span aria-hidden="true">⋯</span><span>More</span>';
  more.setAttribute("aria-label","More room options");
  root.appendChild(more);
  // Give every room its own compact gear and icon-only action strip.
  root.querySelectorAll(".rooms-nav-item").forEach(item=>{
    const roomId=String(item.dataset.sidebarRoomId||"");
    const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
    if(!room)return;
    const rank=rankSystem.normalize(state.user?.rank);
    const canPin=["COOWNER","OWNER","DEVELOPER"].includes(rank);
    const protectedMain=!!room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim());
    const canEdit=!protectedMain&&(canEditRoomFromMenu(room)||canFeature("edit_room"));
    const canDelete=!protectedMain&&(canFeature("delete_room")||room.ownerId===state.user?.id||["OWNER","DEVELOPER"].includes(rank));
    if(!canPin&&!canEdit&&!canDelete)return;
    const card=document.createElement("div");card.className="rooms-nav-card";
    item.parentNode.insertBefore(card,item);card.appendChild(item);
    const gear=document.createElement("button");gear.type="button";gear.className="rooms-nav-gear";gear.textContent="⚙️";gear.title="Room options";gear.setAttribute("aria-label","Room options");gear.dataset.roomGear=roomId;gear.setAttribute("aria-expanded",String(String(window.__mcRoomActionOpen||"")===roomId));card.appendChild(gear);
    if(String(window.__mcRoomActionOpen||"")===roomId){
      const bar=document.createElement("div");bar.className="rooms-nav-actions";
      const add=(icon,action,title)=>{const b=document.createElement("button");b.type="button";b.className="room-action-icon"+(action==="delete"?" danger":"");b.textContent=icon;b.title=title;b.setAttribute("aria-label",title);b.dataset.roomAction=action;b.dataset.roomId=roomId;bar.appendChild(b);};
      if(canPin)add(room.pinned?"📌":"📍", "pin",room.pinned?"Unpin room":"Pin room");
      if(canEdit)add("✏️","edit","Edit room");
      if(canDelete)add("🗑️","delete","Delete room");
      card.appendChild(bar);
    }
  });
}
function openRoomsMorePanel(){
  const panel=mcGetById("roomsMorePanel");
  const content=mcGetById("roomsMoreContent");
  if(!panel||!content)return;
  // Compact Room Dashboard controls, inserted once.
  let dashboard=mcGetById("roomsMoreDashboard");
  if(!dashboard){
    dashboard=document.createElement("div");
    dashboard.id="roomsMoreDashboard";
    dashboard.className="rooms-more-dashboard";
    dashboard.innerHTML='<button type="button" data-room-dashboard-action="refresh">⟳ Refresh</button><button type="button" data-room-dashboard-action="create">＋ Create Room</button><button type="button" data-room-dashboard-action="hidden">🔒 Hidden Rooms</button>';
    content.insertBefore(dashboard,content.firstChild);
    dashboard.addEventListener("click",async event=>{
      const btn=event.target.closest("[data-room-dashboard-action]");
      if(!btn)return;
      const action=btn.dataset.roomDashboardAction;
      if(action==="hidden"){const toggle=mcGetById("hiddenRoomsToggle");if(toggle){toggle.click();mcGetById("roomCodeSearch")?.focus({preventScroll:true});}return;}
      if(action==="create"){const create=mcGetById("newRoom");if(create&&!create.classList.contains("hidden"))create.click();else toast("Room creation is unavailable for this account.");return;}
      if(action==="refresh"){
        btn.disabled=true;btn.textContent="⟳ Refreshing…";
        try{
          await loadRooms();
          renderRooms();
          renderSidebarRoomList();
          renderRoomQuickNav();
          toast("Rooms refreshed.");
        }catch(error){toast(error?.message||"Could not refresh rooms.");}
        finally{btn.disabled=false;btn.textContent="⟳ Refresh";}
      }
    });
  }
  ["mcRoomAccess","roomsPinnedSection","roomsAllSection"].forEach(id=>{
    const el=mcGetById(id);
    if(!el||el.parentElement===content)return;
    if(!el.__roomsMorePlaceholder){
      el.__roomsMorePlaceholder=document.createComment("rooms-more-return");
      el.parentNode.insertBefore(el.__roomsMorePlaceholder,el);
    }
    content.appendChild(el);
  });
  const actions=document.querySelector("#viewRooms .discover-actions");
  if(actions&&actions.parentElement!==content){
    if(!actions.__roomsMorePlaceholder){
      actions.__roomsMorePlaceholder=document.createComment("rooms-more-actions-return");
      actions.parentNode.insertBefore(actions.__roomsMorePlaceholder,actions);
    }
    content.appendChild(actions);
  }
  panel.classList.remove("hidden");
  panel.setAttribute("aria-hidden","false");
  mcGetById("closeRoomsMore")?.focus({preventScroll:true});
}
function closeRoomsMorePanel(){
  const panel=mcGetById("roomsMorePanel");
  if(!panel)return;
  ["mcRoomAccess","roomsPinnedSection","roomsAllSection"].forEach(id=>{
    const el=mcGetById(id),placeholder=el?.__roomsMorePlaceholder;
    if(el&&placeholder?.parentNode){placeholder.parentNode.insertBefore(el,placeholder);placeholder.remove();delete el.__roomsMorePlaceholder;}
  });
  const actions=document.querySelector("#viewRooms .discover-actions"),actionPlaceholder=actions?.__roomsMorePlaceholder;
  if(actions&&actionPlaceholder?.parentNode){actionPlaceholder.parentNode.insertBefore(actions,actionPlaceholder);actionPlaceholder.remove();delete actions.__roomsMorePlaceholder;}
  panel.classList.add("hidden");
  panel.setAttribute("aria-hidden","true");
  mcGetById("roomsNavMore")?.focus({preventScroll:true});
}
// Rooms is an inline navigation section (not a separate view). Use delegated
// handling so the control keeps working if the sidebar is re-rendered.
document.addEventListener("click",async event=>{
  const toggle=event.target instanceof Element?event.target.closest("#roomsNavToggle"):null;
  if(!toggle)return;
  event.preventDefault();
  event.stopPropagation();
  const list=mcGetById("roomsNavList");
  if(!list)return;
  const opening=list.classList.contains("hidden");
  list.classList.toggle("hidden",!opening);
  toggle.setAttribute("aria-expanded",opening?"true":"false");
  toggle.classList.toggle("expanded",opening);
  toggle.classList.toggle("active",opening);
  if(opening){
    // Rooms is the selected navigation section while its inline list is open.
    document.querySelectorAll(".nav[data-view]").forEach(button=>button.classList.remove("active"));
    try{
      const data=await api("/api/rooms");
      if(Array.isArray(data.rooms))state.rooms=sanitizeRoomList(data.rooms);
    }catch(error){console.warn("Could not refresh navigation rooms:",error?.message||error);}
    renderSidebarRoomList();
  }
},true);
mcGetById("roomsNavList")?.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;
  const gear=target?.closest("[data-room-gear]");
  if(gear){event.preventDefault();event.stopPropagation();window.__mcRoomActionOpen=String(gear.dataset.roomGear)===String(window.__mcRoomActionOpen||"")?"":String(gear.dataset.roomGear);renderSidebarRoomList();return;}
  const action=target?.closest("[data-room-action]");
  if(action){event.preventDefault();event.stopPropagation();const id=String(action.dataset.roomId||"");window.__mcRoomActionOpen="";if(action.dataset.roomAction==="pin")toggleRoomPinById(id);else if(action.dataset.roomAction==="edit")editRoomById(id);else if(action.dataset.roomAction==="delete")deleteRoomById(id);return;}
  const more=event.target instanceof Element?event.target.closest("#roomsNavMore"):null;
  if(more){event.preventDefault();event.stopPropagation();openRoomsMorePanel();return;}
  const button=event.target instanceof Element?event.target.closest("[data-sidebar-room-id]"):null;
  if(!button)return;
  const roomId=button.dataset.sidebarRoomId;
  if(!roomId)return;
  mcGetById("sidebar")?.classList.remove("open");
  joinRoom(roomId);
});
mcGetById("closeRoomsMore")?.addEventListener("click",closeRoomsMorePanel);
mcGetById("roomsMorePanel")?.addEventListener("click",event=>{if(event.target===mcGetById("roomsMorePanel"))closeRoomsMorePanel();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!mcGetById("roomsMorePanel")?.classList.contains("hidden"))closeRoomsMorePanel();});

document
  .querySelectorAll(".nav[data-view]")
  .forEach(button => {
    button.onclick = async event => {
      event.preventDefault();
      event.stopPropagation();
      const requestedView = button.dataset.view;
      if (!requestedView) return;
      // Spaces stay inside this app shell; never open a separate browser tab.
      // Keep the Rooms dropdown expanded while switching between other
      // navigation destinations. Its open state is independent of the active view.
      const openingAdminLogs=requestedView==="adminLogs";
      state.view = requestedView;

      // Close the mobile navigation immediately so it cannot cover the selected view
      // while profile/settings data is loading.
      mcGetById("sidebar")?.classList.remove("open");

      document
        .querySelectorAll(".nav[data-view]")
        .forEach(x =>
          x.classList.toggle(
            "active",
            x.dataset.view === state.view
          )
        );

      if(openingAdminLogs){
        await renderView(); // Load the audit view directly; do not build the entire Staff/Owner dashboard first.
        return;
      }
      await renderView();

      // Defensive mobile recovery: ensure My Profile never opens as an empty black view.
      if (state.view === "profile") {
        const profileRoot = mcGetById("profile");
        if (profileRoot && !profileRoot.children.length) {
          try {
            if (state.user) loadProfile(state.user);
            else {
              const fresh = await api("/api/bootstrap");
              if (fresh?.user) {
                state.user = fresh.user;
                loadProfile(state.user);
              }
            }
          } catch (error) {
            console.error("My Profile navigation recovery failed", error);
            if (profileRoot) profileRoot.innerHTML = '<section class="card profile-load-message" style="display:block!important;padding:20px;color:#f0f0f0;background:#141414"><h2>My Profile could not load</h2><p>Please refresh the page and try again. If this message remains, the browser console has the loading error.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
          }
        }
      }

      mcGetById("sidebar").classList.remove("open");
    };
  });

function returnToMainChat(){
  state.view="home";
  document.querySelectorAll(".nav[data-view]").forEach(el=>el.classList.remove("active"));
  mcGetById("sidebar")?.classList.remove("open");
  renderView();
}

function organizeOwnerSpace(){
  const rank=rankSystem.normalize(state.user?.rank);
  if(!["OWNER","DEVELOPER"].includes(rank))return;
  const root=mcGetById("viewManagement"),staffRoot=mcGetById("staff"),ownerRoot=mcGetById("owner");
  if(!root||!staffRoot||!ownerRoot)return;
  const oldLayout=root.querySelector(".owner-space-master-layout");
  if(oldLayout){
    oldLayout.querySelectorAll(".owner-space-category-content").forEach(container=>{
      Array.from(container.children).forEach(node=>{
        const source=node.dataset.ownerSpaceSource==="owner"?ownerRoot:staffRoot;
        source.appendChild(node);
      });
    });
    const oldStats=oldLayout.querySelector(".owner-statistics-card");
    if(oldStats)staffRoot.appendChild(oldStats);
    oldLayout.remove();
  }
  const layout=document.createElement("div");
  layout.className="owner-space-master-layout";
  layout.style.cssText="display:flex;flex-direction:column;gap:0;margin:8px 0;";
  const categoryDefs=[
    ["config","⚙️ Site Configuration",/site settings|developer controls|site refresh|hard refresh|database information|gold|diamonds|xp|daily rewards|gif costs|mute settings|feature grant|mode management|economy|configuration/],
    ["users","👥 User Management",/ip inspection|personalized ip|similar ip|matching ip|ip history|ip lookup|user investigation|user controls|private message inspection|inspect private messages|previous usernames|user history|cleared messages inspection/],
    ["staff","👮 Staff Management",/staff application|premium requests|rank management|rank assignment|staff accounts|grant premium|staff management|staff permissions/],
    ["security","🛡️ Moderation & Security",/filter management|filter words|cleared room|moderation|ip ban|vpn|proxy|risk signals|security|filtered words|link filter/],
    ["chat","💬 Chat Management",/under construction|refresh site messages|clear room|clear private|message refresh|chat management|room management|message management/]
  ];
  const groups=new Map();
  categoryDefs.forEach(([key,label,matcher],index)=>{
    const section=document.createElement("details");
    section.className="owner-space-category owner-space-continuous";
    section.open=true;
    section.style.cssText="border:0;border-bottom:1px solid var(--border,#39536e);border-radius:0;background:transparent;overflow:visible;";
    const summary=document.createElement("summary");
    summary.textContent=label;
    summary.style.cssText="padding:12px 4px;font-weight:700;cursor:pointer;list-style:none;";
    const content=document.createElement("div");
    content.className="owner-space-category-content";
    content.style.cssText="display:flex;flex-direction:column;gap:0;padding:0 4px 8px;";
    section.append(summary,content);
    layout.appendChild(section);
    groups.set(key,{content,matcher});
  });
  const classify=node=>{
    if(node.classList?.contains("owner-statistics-card"))return "config";
    const text=String(node.innerText||node.textContent||"").toLowerCase();
    for(const [key,{matcher}] of groups)if(matcher.test(text))return key;
    return "config";
  };
  [staffRoot,ownerRoot].forEach(source=>{
    Array.from(source.children).forEach(node=>{
      node.dataset.ownerSpaceSource=source===ownerRoot?"owner":"staff";
      const group=groups.get(classify(node))||groups.get("config");
      if(group?.content)group.content.appendChild(node);
      node.style.margin="0";
      node.style.border="0";
      node.style.borderRadius="0";
      node.style.background="transparent";
      node.style.boxShadow="none";
      node.style.padding="8px 0";
      node.style.borderBottom="1px solid var(--border,#29435f)";
    });
  });
  root.insertBefore(layout,staffRoot);
  staffRoot.classList.add("hidden");
  ownerRoot.classList.add("hidden");
  if(rank==="DEVELOPER"){
    const topbar=root.querySelector(".management-space-topbar");topbar?.classList.add("developer-space-topbar-hidden");
    const back=topbar?.querySelector(".management-space-back"),hardRefresh=layout.querySelector("#hardRefreshSiteButton"),siteRenew=layout.querySelector("#siteRenewButton"),clearMessages=layout.querySelector("#ownerClearAllMessages");
    const actions=document.createElement("div");actions.className="developer-space-actions";
    if(back)actions.appendChild(back);
    if(hardRefresh){actions.appendChild(hardRefresh);hardRefresh.closest(".site-hard-refresh-card")?.remove();}
    if(siteRenew){actions.appendChild(siteRenew);siteRenew.closest(".site-renew-card")?.remove();}
    if(clearMessages){actions.appendChild(clearMessages);const status=clearMessages.closest(".owner-message-refresh-card")?.querySelector("#ownerClearAllMessagesStatus");if(status)actions.appendChild(status);clearMessages.closest(".owner-message-refresh-card")?.remove();}
    const dmCard=layout.querySelector(".owner-inspect-dms-card"),dmButton=dmCard?.querySelector("button");
    if(dmButton){dmButton.textContent="💬 Private Message Inspection";dmButton.className="primary developer-top-action";dmButton.type="button";actions.appendChild(dmButton);dmCard.remove();}
    const actionButtons=[back,hardRefresh,siteRenew,dmButton,clearMessages].filter(Boolean);
    actions.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;";
    actionButtons.forEach(button=>{button.classList.add("developer-top-action");button.style.cssText="display:flex;align-items:center;justify-content:center;width:100%;min-width:0;min-height:48px;height:auto;box-sizing:border-box;padding:10px 8px;border-radius:10px;font-size:14px;font-weight:700;text-align:center;white-space:normal;";});
    if(back){back.textContent="← Back to Main Chat";back.className="primary developer-top-action";}
    if(hardRefresh){hardRefresh.textContent="⟳ Hard Refresh";hardRefresh.className="primary developer-top-action";hardRefresh.closest(".site-hard-refresh-card")?.remove();}
    if(clearMessages){clearMessages.textContent="🧹 Clear Messages";clearMessages.className="primary developer-top-action";const status=clearMessages.closest(".owner-message-refresh-card")?.querySelector("#ownerClearAllMessagesStatus");if(status)status.remove();clearMessages.closest(".owner-message-refresh-card")?.remove();}
    const summary=document.createElement("section");summary.className="developer-space-summary";summary.append(actions);
    const ipDetails=layout.querySelector(".ip-inspection-card")?.closest("details");
    const userGroup=groups.get("users")?.content;
    if(ipDetails&&userGroup){ipDetails.style.margin="8px 0";ipDetails.style.padding="0";userGroup.prepend(ipDetails);}
    const stats=layout.querySelector(".developer-statistics-card");if(stats){const lines=(stats.querySelector("p")?.innerHTML||"").split("<br>").filter(Boolean);const list=document.createElement("div");list.className="developer-space-stat-lines";lines.forEach(line=>{const row=document.createElement("div");row.innerHTML=line;list.appendChild(row);});stats.replaceWith(list);summary.appendChild(list);}
    layout.querySelector("#developerDatabaseUsageCard")?.remove();
    root.insertBefore(summary,layout);layout.querySelector(".owner-space-master-layout-title")?.remove();layout.querySelector(".owner-controls-heading-card")?.remove();
    const network=layout.querySelector("#developerNetworkConsole"),security=groups.get("security")?.content;if(network&&security)security.appendChild(network);
    /* Keep every categorized section intact so all Developer tools remain accessible. */
    const dm=layout.querySelector(".owner-inspect-dms-card");if(dm){const btn=dm.querySelector("button");if(btn)btn.textContent="💬 Inspect Private Messages";}
    const settings=layout.querySelector(".owner-settings-dropdown");if(settings){settings.open=true;settings.querySelector("summary")?.remove();}
    const rankGrid=layout.querySelector(".rank-check-grid");if(rankGrid){const ranks=Array.from(rankGrid.querySelectorAll("[data-filter-rank]")).map(box=>box.value);const selector=document.createElement("select");selector.className="developer-rank-start";ranks.forEach(rank=>{const option=document.createElement("option");option.value=rank;option.textContent=rank.replaceAll("_"," ");selector.appendChild(option);});rankGrid.insertAdjacentElement("beforebegin",selector);rankGrid.classList.add("developer-hidden-rank-checkboxes");const sync=()=>{const idx=ranks.indexOf(selector.value);rankGrid.querySelectorAll("[data-filter-rank]").forEach(box=>box.checked=ranks.indexOf(box.value)<=idx);};selector.addEventListener("change",sync);sync();}
    const construction=layout.querySelector(".under-construction-admin-card");if(construction){construction.querySelector(".under-construction-admin-heading h3")?.remove();construction.querySelectorAll(".construction-switch-row small").forEach(x=>x.remove());const status=construction.querySelector("#staffConstructionStatus"),switchRow=construction.querySelector(".construction-switch-row");if(status&&switchRow)switchRow.appendChild(status);construction.querySelector(".under-construction-admin-heading")?.remove();}
    const logs=layout.querySelector("#adminActivityLogsDropdown");if(logs){logs.remove();logs.classList.add("developer-admin-logs-standalone");const logsView=mcGetById("viewAdminLogs");if(logsView)logsView.appendChild(logs);}/* Keep the full seven-menu Developer Space structure, including currently empty menus. */
  }
}

async function renderView() {
  // The People directory is the existing room-side panel, not a standalone .view.
  if(state.view==="users"){
    mcGetById("sidebar")?.classList.remove("open");
    mcGetById("onlinePanel")?.classList.add("mobile-open");
    return renderOnline("all");
  }
  document
    .querySelectorAll(".view")
    .forEach(v => v.classList.add("hidden"));

  const id =
    `view${state.view[0].toUpperCase()}${state.view.slice(1)}`;

  const view = state.view==="wallFriends"?mcGetById("viewWall"):mcGetById(id);

  if (!view) return;

  view.classList.remove("hidden");

  switch (state.view) {
    case "rooms":
      // Re-fetch the authoritative room list whenever the Rooms view opens.
      // This recovers default rooms if the first login request ran before DB seeding completed.
      return loadRooms();

    case "users":
      return renderOnline("all");

    case "news":
      return loadNews();
    case "brandNews":
      return loadBrandNews();
    case "wall":
      mcGetById("wallViewTitle") && (mcGetById("wallViewTitle").textContent="🌘 Shadow Feed");
      wallShowingFriends=false;wallShowingSaved=false;wallShowingReels=false;updateWallModeButtons();
      return loadWall();
    case "wallFriends":
      mcGetById("wallViewTitle") && (mcGetById("wallViewTitle").textContent="💜 Shadow Friends Wall");
      wallShowingFriends=true;wallShowingSaved=false;wallShowingReels=false;updateWallModeButtons();
      return loadWall();

    case "suggestions":
      return loadSuggestions();
    case "games":
      return renderArcade();
    case "shop":
      return loadRankShop();

    case "rules":
      return loadCommunityRules();

    case "guide":
      return loadGuide();

    case "aiCompanion":
      window.dispatchEvent(new Event("mc:open-ai-companion"));
      return;

    case "leaderboard":
      return loadLeaderboard();

    case "saved":
      return loadSavedMessages();

    case "search":
      return loadSearchRooms();

    case "profile": {
      // Always refresh the account record before rendering My Profile. The quick
      // profile uses a fresh API record, while the old self-profile could retain
      // a stale state.user object without the newly uploaded banner URL.
      try {
        const fresh = await api("/api/bootstrap");
        if (fresh?.user) {
          state.user = {...(state.user||{}), ...fresh.user};
          state.featurePermissions = fresh.featurePermissions || state.featurePermissions || {};
          state.userPermissions = fresh.userPermissions || state.userPermissions || {};
        }
      } catch (error) {
        console.error("Could not refresh account for My Profile", error);
      }
      if (!state.user) {
        const root = mcGetById("profile");
        if (root) root.innerHTML = '<section class="card profile-load-message"><h2>My Profile</h2><p>Your account details could not be loaded. Please refresh the page and try again.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
        return;
      }
      try {
        return loadProfile(state.user);
      } catch (error) {
        console.error("My Profile failed to render", error);
        const root = mcGetById("profile");
        if (root) root.innerHTML = '<section class="card profile-load-message"><h2>My Profile</h2><p>The profile editor hit an error while loading. Your account has not been changed. Please refresh and try again.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
      }
      return;
    }

    case "wallet":
      return loadWallet();

    case "settings":
      return loadSettings();

    case "staffApplications":
      return loadStaffApplication();

    case "adminLogs": {
      const host=mcGetById("viewAdminLogs");
      if(!host)return;
      host.innerHTML=`<section class="card admin-activity-logs-card"><h2>📋 Admin Logs</h2><form id="systemAuditSearchForm" class="toolbar"><input id="systemAuditSearch" type="search" maxlength="100" placeholder="Search staff, action, target or details"><button class="mini primary" type="submit">Search</button><button class="mini" type="button" id="showAllAuditRows">↻ Refresh</button>${["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))?'<button class="mini danger" type="button" id="clearAuditLogs">🗑️ Clear logs</button>':""}</form><div id="systemAuditRows" class="stack"><p class="muted">Loading admin activity logs…</p></div></section>`;
      const target=mcGetById("systemAuditRows");
      const loadAudit=async(query="")=>{
        if(!target)return;
        target.innerHTML='<p class="muted">Loading…</p>';
        try{const result=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));target.innerHTML=(result.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';}
        catch(error){target.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      loadAudit();
      mcGetById("systemAuditSearchForm")?.addEventListener("submit",event=>{event.preventDefault();loadAudit((mcGetById("systemAuditSearch")?.value||"").trim());});
      mcGetById("showAllAuditRows")?.addEventListener("click",()=>{if(mcGetById("systemAuditSearch"))mcGetById("systemAuditSearch").value="";loadAudit();});
      mcGetById("clearAuditLogs")?.addEventListener("click",async()=>{if(!["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))){toast("Only Owner and Developer can clear audit logs.");return;}if(!confirm("Permanently clear all existing audit logs? New logs will continue appearing normally."))return;const button=mcGetById("clearAuditLogs");if(button){button.disabled=true;button.textContent="Clearing…";}try{await api("/api/staff/system-center/audit/clear",{method:"POST",body:JSON.stringify({confirmation:"CLEAR AUDIT LOGS"})});toast("All existing audit logs cleared.");loadAudit();}catch(error){toast(error.message||"Could not clear logs.");}finally{if(button){button.disabled=false;button.textContent="🗑️ Clear logs";}}});
      return;
    }

    case "management": {
      const rank=rankSystem.normalize(state.user?.rank);
      const labels={
        MOD:["🛡️","Moderator Space"], ADMIN:["⭐","Admin Space"],
        SUPER_ADMIN:["🌟","Superadmin Space"], ELITE:["🔥","Elite Space"],
        GUARDIAN:["🪽","Guardian Space"], COOWNER:["🦉","Coowner Space"],
        OWNER:["👑","Owner Space"], DEVELOPER:["🛠️","Developer Space"]
      };
      if(!Object.prototype.hasOwnProperty.call(labels,rank)){
        toast("Management Spaces are available only to staff ranks.");
        state.view="rooms";
        return loadRooms();
      }
      const [icon,label]=labels[rank];
      const title=mcGetById("managementSpaceTitle"), description=mcGetById("managementSpaceDescription"), navLabel=mcGetById("managementSpaceNavLabel");
      if(title)title.textContent=icon+" "+label;
      if(navLabel)navLabel.textContent=label;
      if(description)description.textContent="Staff Dashboard tools and rank-authorized controls, all in one place.";
      const ownerEligible=["OWNER","DEVELOPER"].includes(rank);
      mcGetById("owner")?.classList.toggle("hidden",!ownerEligible);
      await loadStaff();
      if(ownerEligible) await loadOwner();
      if(ownerEligible) organizeOwnerSpace();
      return;
    }
  }
}

mcGetById("mobileMenu").onclick = () => {
  mcGetById("sidebar").classList.toggle("open");
};
// Unified, viewport-aware quick-action popover for main chat and private messages.
function positionChatTools(button,drawer,layout){
  if(!button||!drawer)return;
  drawer.style.setProperty("position","fixed","important");
  drawer.style.setProperty("display",layout==="grid"?"grid":"flex","important");
  drawer.style.setProperty("visibility","hidden","important");
  drawer.style.setProperty("left","0px","important");
  drawer.style.setProperty("top","0px","important");
  drawer.style.setProperty("right","auto","important");
  drawer.style.setProperty("bottom","auto","important");
  drawer.style.setProperty("z-index","100100","important");
  drawer.style.setProperty("box-sizing","border-box","important");
  drawer.style.setProperty("max-width","calc(100vw - 16px)","important");
  drawer.style.setProperty("width",layout==="grid"?"min(280px, calc(100vw - 16px))":"min(220px, calc(100vw - 16px))","important");
  drawer.style.setProperty("max-height","min(48vh, 320px)","important");
  drawer.style.setProperty("overflow","auto","important");
  if(layout==="grid"){
    drawer.style.setProperty("grid-template-columns","repeat(2, minmax(0,1fr))","important");
    drawer.style.setProperty("gap","8px","important");
  }else{
    drawer.style.setProperty("flex-direction","column","important");
    drawer.style.setProperty("gap","6px","important");
  }
  requestAnimationFrame(()=>{
    if(drawer.classList.contains("hidden")||!button.isConnected)return;
    const r=button.getBoundingClientRect(),m=drawer.getBoundingClientRect(),pad=8,gap=8;
    const vw=window.visualViewport?.width||window.innerWidth;
    const vh=window.visualViewport?.height||window.innerHeight;
    let left=Math.min(Math.max(pad,r.left),vw-m.width-pad);
    let top=r.top-m.height-gap;
    if(top<pad)top=Math.min(vh-m.height-pad,r.bottom+gap);
    top=Math.max(pad,top);
    drawer.style.setProperty("left",Math.round(left)+"px","important");
    drawer.style.setProperty("top",Math.round(top)+"px","important");
    // An ancestor with backdrop-filter/transform (the composer, the chat card) becomes the
    // containing block for position:fixed, so viewport coordinates land offset (off-screen on
    // phones). Measure where the popover really landed and shift it onto the intended spot.
    const placed=drawer.getBoundingClientRect();
    const dx=Math.round(left)-placed.left,dy=Math.round(top)-placed.top;
    if(Math.abs(dx)>1)drawer.style.setProperty("left",Math.round(left+dx)+"px","important");
    if(Math.abs(dy)>1)drawer.style.setProperty("top",Math.round(top+dy)+"px","important");
    drawer.style.setProperty("visibility","visible","important");
  });
}
function resetChatToolsPosition(drawer){
  if(!drawer)return;
  ["position","display","visibility","left","top","right","bottom","z-index","box-sizing","max-width","width","max-height","overflow","grid-template-columns","gap","flex-direction"].forEach(p=>drawer.style.removeProperty(p));
}
function closeQuickActions(drawer,button){
  if(!drawer)return;
  drawer.classList.add("hidden");drawer.classList.remove("open");
  button?.setAttribute("aria-expanded","false");
  resetChatToolsPosition(drawer);
}
// Delegated capture handler: survives composer rerenders and prevents any
// bubbling/capture listener from swallowing the Main Chat Add tap.
document.addEventListener("click",event=>{
  const button=event.target instanceof Element?event.target.closest("#chatToolsToggle"):null;
  if(!button)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const drawer=mcGetById("chatToolsDrawer");if(!drawer)return;
  if(drawer.classList.contains("open"))closeQuickActions(drawer,button);
  else{
    drawer.classList.remove("hidden");
    drawer.classList.add("open");
    button.setAttribute("aria-expanded","true");
    positionChatTools(button,drawer,"stack");
  }
},true);
document.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;if(!target)return;
  const main=mcGetById("chatToolsDrawer"),mainButton=mcGetById("chatToolsToggle");
  if(main?.classList.contains("open")&&!target.closest("#chatToolsDrawer,#chatToolsToggle"))closeQuickActions(main,mainButton);
  const dm=mcGetById("dmToolsDrawer"),dmButton=mcGetById("dmToolsToggle");
  if(dm&&!dm.classList.contains("hidden")&&!target.closest("#dmToolsDrawer,#dmToolsToggle"))closeQuickActions(dm,dmButton);
},true);
// Picking an action closes the popover (bubble phase, so the action's own handler runs first).
document.addEventListener("click",event=>{
  const option=event.target instanceof Element?event.target.closest("#chatToolsDrawer button"):null;
  if(option)closeQuickActions(mcGetById("chatToolsDrawer"),mcGetById("chatToolsToggle"));
});
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  const main=mcGetById("chatToolsDrawer");
  if(main?.classList.contains("open")){closeQuickActions(main,mcGetById("chatToolsToggle"));mcGetById("chatToolsToggle")?.focus();}
  const dm=mcGetById("dmToolsDrawer");
  if(dm&&!dm.classList.contains("hidden")){closeQuickActions(dm,mcGetById("dmToolsToggle"));mcGetById("dmToolsToggle")?.focus();}
});
window.addEventListener("resize",()=>{
  const main=mcGetById("chatToolsDrawer");if(main?.classList.contains("open"))positionChatTools(mcGetById("chatToolsToggle"),main,"stack");
  const dm=mcGetById("dmToolsDrawer");if(dm&&!dm.classList.contains("hidden"))positionChatTools(mcGetById("dmToolsToggle"),dm,"grid");
});
window.visualViewport?.addEventListener("resize",()=>{
  const main=mcGetById("chatToolsDrawer");if(main?.classList.contains("open"))positionChatTools(mcGetById("chatToolsToggle"),main,"stack");
  const dm=mcGetById("dmToolsDrawer");if(dm&&!dm.classList.contains("hidden"))positionChatTools(mcGetById("dmToolsToggle"),dm,"grid");
});

// Main-room attachment control: keep ordinary file uploads separate from YouTube sharing.
const roomFileInput=mcGetById("file");
const roomAttachButton=mcGetById("attach");
const roomVoiceButton=mcGetById("roomVoiceBtn");
if(roomVoiceButton&&!roomVoiceButton.dataset.bound){roomVoiceButton.dataset.bound="true";roomVoiceButton.addEventListener("click",()=>openRoomVoiceRecorder(String(state.currentRoom||"")));}
const roomFileLabel=mcGetById("fileName");
if(roomAttachButton && roomFileInput && !roomAttachButton.dataset.bound){
  roomAttachButton.dataset.bound="true";
  roomAttachButton.addEventListener("click",()=>{
    roomFileInput.accept="image/*,video/*,audio/*";
    roomFileInput.click();
  });
}
if(roomFileInput && !roomFileInput.dataset.labelBound){
  roomFileInput.dataset.labelBound="true";
  roomFileInput.addEventListener("change",()=>{
    if(roomFileLabel)roomFileLabel.textContent=roomFileInput.files?.[0]?.name||"";
    if(roomFileInput.files?.[0] && mcGetById("chatToolsDrawer"))mcGetById("chatToolsDrawer").classList.remove("open");
  });
}

if (mcGetById("backRooms")) {
  mcGetById("backRooms").onclick = () => {
    mcGetById("viewRooms").classList.remove("chatting");
    mcGetById("chatWrap").classList.add("hidden");
    renderRooms();
    loadRooms().catch(()=>renderRooms());
  };
}

// Floating mobile quick actions reuse the existing, tested room and People controls.
mcGetById("floatingRoomsBtn")?.addEventListener("click",()=> mcGetById("backRooms")?.click());
mcGetById("floatingPeopleBtn")?.addEventListener("click",()=>{
  const panel=mcGetById("onlinePanel");
  if(!panel)return;
  panel.classList.toggle("mobile-open");
  if(panel.classList.contains("mobile-open"))renderOnline();
});

if (mcGetById("topMessages")) mcGetById("topMessages").onclick = () => toggleMessagesDropdown();
if (mcGetById("topFriends")) mcGetById("topFriends").onclick = () => toggleFriendsDropdown();
if (mcGetById("topNotifications")) mcGetById("topNotifications").onclick = () => { mcGetById("topFriendsDropdown")?.classList.add("hidden"); mcGetById("topMessagesDropdown")?.classList.add("hidden"); mcGetById("reportDropdown")?.classList.add("hidden"); toggleNotificationDropdown(); };
if (mcGetById("topFlag")) mcGetById("topFlag").onclick = () => { mcGetById("topFriendsDropdown")?.classList.add("hidden"); mcGetById("topMessagesDropdown")?.classList.add("hidden"); mcGetById("notificationDropdown")?.classList.add("hidden"); toggleReportDropdown(); };
if (mcGetById("topProfile")) mcGetById("topProfile").onclick = () => {
  const box=mcGetById("topProfileDropdown");if(!box)return;
  const opening=box.classList.contains("hidden");
  ["topMessagesDropdown","topFriendsDropdown","notificationDropdown","reportDropdown"].forEach(id=>mcGetById(id)?.classList.add("hidden"));
  box.classList.toggle("hidden",!opening);
};
document.addEventListener("click",e=>{if(!e.target.closest("#topProfile")&&!e.target.closest("#topProfileDropdown"))mcGetById("topProfileDropdown")?.classList.add("hidden");});
function openMyProfileFromHeader(){ mcGetById("topProfileDropdown")?.classList.add("hidden"); state.view="profile"; document.querySelectorAll(".nav[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view==="profile")); renderView(); }
mcGetById("profileLevelInfo")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); const u=state.user||{}; modal(`<div class="profile-level-info"><h2>🏅 Level info</h2><div class="card"><small class="muted">CURRENT LEVEL</small><h1>Level ${Number(u.level||1).toLocaleString()}</h1><p><b>${Number(u.xp||0).toLocaleString()} XP</b> earned</p></div><p class="muted">Your level and experience progress.</p><button class="primary" type="button" onclick="closeModal();state.view='leaderboard';renderView()">View leaderboard</button></div>`); });
mcGetById("profileWallet")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); const u=state.user||{}; modal(`<div class="profile-wallet-shortcut"><h2>💰 Wallet</h2><div class="wallet-balance-grid"><div class="card"><span>🪙 Gold</span><strong>${Number(u.gold||0).toLocaleString()}</strong></div><div class="card"><span>💎 Diamonds</span><strong>${Number(u.diamonds||0).toLocaleString()}</strong></div></div><button class="primary" type="button" id="openFullWallet">Open full wallet</button></div>`); mcGetById("openFullWallet")?.addEventListener("click",()=>{closeModal();state.view="wallet";document.querySelectorAll(".nav[data-view]").forEach(x=>x.classList.toggle("active",x.dataset.view==="wallet"));renderView();}); });
mcGetById("profileUsernameColor")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openUsernameStudio(); });
mcGetById("profileUsernameStudio")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openUsernameStudio(); });
mcGetById("profileAnimatedNameStickers")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openAnimatedNameStickers(); });
mcGetById("profileEdit")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openProfileEditMenu(); });
mcGetById("profileLogout")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); mcGetById("logout")?.click(); });
async function loadSuggestions(){
  const list=mcGetById('suggestionsList'),form=mcGetById('suggestionForm');
  if(!list||!form)return;
  const developer=String(state.user?.username||'').toLowerCase()==='maleficent'||rankSystem.normalize(state.user?.rank)==='DEVELOPER';
  try{
    const data=await api('/api/suggestions');
    const items=data.suggestions||[];
    list.innerHTML=items.length?items.map(s=>{
      const status=String(s.status||'Pending');
      const statusClass=status==='Rejected'?'suggestion-status-rejected':status==='Feature added'?'suggestion-status-added':status==='Approved'?'suggestion-status-approved':'suggestion-status-pending';
      return '<article class="card suggestion-card"><div class="news-card-top"><div><h3>'+esc(s.category||'Suggestion')+'</h3><div class="muted">'+(developer?'@'+esc(s.username||'Unknown')+' · ':'')+esc(fmt(s.created_at||s.createdAt))+'</div></div><span class="pill '+statusClass+'">'+esc(status)+'</span></div><p class="suggestion-description">'+esc(s.description||'')+'</p>'+(s.review_note?'<p class="muted">Developer note: '+esc(s.review_note)+'</p>':'')+(developer?'<div class="toolbar suggestion-actions"><button type="button" data-suggestion-status="Rejected" data-suggestion-id="'+esc(s.id)+'">Reject · 0 points</button><button type="button" data-suggestion-status="Feature added" data-suggestion-id="'+esc(s.id)+'">Feature added · +5 points</button><button type="button" data-suggestion-status="Approved" data-suggestion-id="'+esc(s.id)+'">Approve · +10 points</button></div>':'')+'</article>';
    }).join(''):'<div class="card"><p class="muted">'+(developer?'No suggestions have been submitted yet.':'You have not submitted any suggestions yet.')+'</p></div>';
    form.classList.toggle('hidden',developer);
    form.onsubmit=async e=>{
      e.preventDefault();
      const category=mcGetById('suggestionCategory')?.value||'',description=(mcGetById('suggestionDescription')?.value||'').trim();
      if(!description){toast('Please describe your suggestion.');return;}
      const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
      try{await api('/api/suggestions',{method:'POST',body:JSON.stringify({category,description})});mcGetById('suggestionDescription').value='';toast('Suggestion submitted to the Developer.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not submit suggestion.');}
      finally{if(button)button.disabled=false;}
    };
    list.querySelectorAll('[data-suggestion-status]').forEach(button=>button.onclick=async()=>{
      button.disabled=true;
      try{await api('/api/suggestions/'+encodeURIComponent(button.dataset.suggestionId),{method:'PATCH',body:JSON.stringify({status:button.dataset.suggestionStatus})});toast('Suggestion status updated and user notified.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not update suggestion.');}
      finally{button.disabled=false;}
    });
  }catch(e){list.innerHTML='<div class="card"><p class="error">'+esc(e.message||'Could not load suggestions.')+'</p></div>';}
}



let wallShowingSaved=false,wallShowingFriends=false,wallShowingReels=false;
async function loadWall(){
  try {
    const endpoint=wallShowingSaved?'/api/wall/saved':(wallShowingFriends?'/api/wall/friends':'/api/wall');
    const d=await api(endpoint),feed=mcGetById('wallFeed'); if(!feed)return;
    const emojis=['👍','❤️','😂','😮','🔥','👏'];
    const allWallPosts=d.posts||[];
    const isVideoPost=p=>/\.(mp4|webm|ogg)(\?|$)/i.test(String(p.media_url||""));
    const wallPosts=wallShowingReels?allWallPosts.filter(isVideoPost):allWallPosts;
    const storyUsers=[];
    const storySeen=new Set();
    wallPosts.forEach(p=>{const key=String(p.user_id||p.username||'');if(key&&!storySeen.has(key)){storySeen.add(key);storyUsers.push(p);}});
    const myAvatar=state.user?.avatar||state.user?.avatar_url||'';
    const storiesHtml=`<section class="shadow-stories" aria-label="Shadow Feed stories">
      <button class="shadow-story shadow-your-story" type="button" id="shadowYourStory">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${myAvatar?`<img src="${esc(myAvatar)}" alt="">`:'✦'}</span><i>＋</i></span><span>Your story</span>
      </button>
      ${storyUsers.slice(0,12).map(p=>`<button class="shadow-story" type="button" data-shadow-story="${esc(p.id)}">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'✦'}</span></span>
        <span>${esc(p.username||'Member')}</span>
      </button>`).join('')}
    </section>`;
    feed.innerHTML=storiesHtml+wallPosts.map(p=>{
      const rx=p.reactions&&typeof p.reactions==='object'?p.reactions:{};
      return `<article class="card wall-post social-feed-card" data-wall-id="${esc(p.id)}" data-wall-author="${esc(p.user_id)}">
        <div class="news-card-top"><div class="social-author"><div class="social-author-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'👤'}</div><div><h3>@${esc(p.username||'Unknown')}</h3><div class="muted">${esc(p.rank||'Member')} · ${fmt(p.created_at)}</div></div></div><button class="social-more" data-wall-more="${esc(p.id)}" aria-label="Post options">•••</button></div>
        <div class="news-body wall-content">${esc(p.content||'')}${p.media_url?(String(p.media_url).match(/\.(mp4|webm|ogg)(\?|$)/i)?`<video class="wall-media ${wallShowingReels?'shadow-reel-video':''}" controls playsinline preload="metadata" src="${esc(p.media_url)}"></video>`:`<img class="wall-media" src="${esc(p.media_url)}" alt="Wall upload">`):''}</div>
        <div class="news-actions social-reaction-actions">
          <button class="mini wall-like-action ${(Array.isArray(rx['❤️'])?rx['❤️'].map(String):[]).includes(String(state.user?.id))?'reacted':''}" type="button" data-wall-reaction="❤️" data-wall-id="${esc(p.id)}">♡ Like <b class="wall-action-count">${(Array.isArray(rx['❤️'])?rx['❤️'].length:0).toLocaleString()}</b></button>
          <button class="mini wall-comment-action" type="button" data-wall-comments="${esc(p.id)}">◯ Comment <b class="wall-action-count">${Math.max(0,Number(p.comment_count)||0).toLocaleString()}</b></button>
          <button class="mini wall-share-action" type="button" data-wall-share="${esc(p.id)}">${wallShowingReels?'▶ Main Chat':'↗ Share'}</button>
          <button class="mini" type="button" data-wall-save="${esc(p.id)}">${p.saved?'▣ Saved':'▢ Save'}</button>
          <button class="mini wall-options-action" type="button" data-wall-options="${esc(p.id)}" aria-expanded="false">••• More</button>
        </div>
        <div class="social-post-options hidden" id="wallOptions-${esc(p.id)}">
          <div class="wall-extra-reactions">${emojis.filter(e=>e!=='❤️').map(e=>{const us=Array.isArray(rx[e])?rx[e].map(String):[];return `<button type="button" class="${us.includes(String(state.user?.id))?'reacted':''}" data-wall-reaction="${esc(e)}" data-wall-id="${esc(p.id)}">${e} <b>${us.length}</b></button>`}).join('')}</div>
          ${(canFeature('pin_news')||['OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank)))?`<button type="button" data-wall-feature="${esc(p.id)}" data-featured="${p.featured?'true':'false'}">${p.featured?'Unfeature':'📌 Feature post'}</button>`:''}
          ${(String(p.user_id)===String(state.user?.id)||canFeature('delete_news'))?`<button class="danger" type="button" data-wall-delete="${esc(p.id)}">🗑 Delete post</button>`:''}
          <button type="button" data-wall-report="${esc(p.id)}">⚑ Report post</button>
          ${state.user?.username==='Maleficent'? `<button type="button" data-wall-pin="${esc(p.id)}">📌 Pin post</button>`:''}
        </div>
        <div class="wall-comments hidden" id="wallComments-${esc(p.id)}"></div>
      </article>`;
    }).join('')||'<p class="muted">No wall posts yet.</p>';
    mcGetById('shadowYourStory')?.addEventListener('click',()=> mcGetById('newWallPost')?.click());
    feed.querySelectorAll('[data-shadow-story]').forEach(b=>b.addEventListener('click',()=>{const card=feed.querySelector('[data-wall-id="'+CSS.escape(b.dataset.shadowStory)+'"]');card?.scrollIntoView({behavior:'smooth',block:'start'});card?.classList.add('shadow-story-highlight');setTimeout(()=>card?.classList.remove('shadow-story-highlight'),1200);}));
    document.querySelectorAll('[data-wall-more]').forEach(b=>b.onclick=()=> mcGetById('wallOptions-'+b.dataset.wallMore)?.classList.toggle('hidden'));
    feed.querySelectorAll('[data-wall-options]').forEach(b=>b.onclick=()=>{const box=mcGetById('wallOptions-'+b.dataset.wallOptions);if(!box)return;const opening=box.classList.contains('hidden');box.classList.toggle('hidden');b.setAttribute('aria-expanded',String(opening));});
    document.querySelectorAll('[data-wall-save]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/wall/'+encodeURIComponent(b.dataset.wallSave)+'/save',{method:'POST',body:JSON.stringify({})});toast(r.saved?'Post saved.':'Post removed from saved posts.');await loadWall()}catch(e){toast(e.message||'Could not save post.')}});
    document.querySelectorAll('[data-wall-reaction]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallId)+'/reaction',{method:'POST',body:JSON.stringify({emoji:b.dataset.wallReaction})});await loadWall()}catch(e){toast(e.message||'Could not send reaction.')}});
    document.querySelectorAll('[data-wall-share]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallShare;if(wallShowingReels){await sendReelToCurrentRoom(id);return;}const url=location.origin+'/#shadow-post='+encodeURIComponent(id);const title='Shadow Feed · Maleficent Chat';try{if(navigator.share){await navigator.share({title,text:'Check out this post on Maleficent Chat',url});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('Post link copied.');}else{const field=document.createElement('textarea');field.value=url;document.body.appendChild(field);field.select();document.execCommand('copy');field.remove();toast('Post link copied.');}}catch(e){if(e?.name!=='AbortError')toast('Could not share this post.');}});
    const wallDoubleTapTimers=new WeakMap();
    feed.querySelectorAll('.wall-media:not(video)').forEach(media=>{media.addEventListener('click',()=>{const previous=wallDoubleTapTimers.get(media);if(previous){clearTimeout(previous);wallDoubleTapTimers.delete(media);const post=media.closest('[data-wall-id]');if(post){const like=post.querySelector('[data-wall-reaction="❤️"]');if(like&&!like.classList.contains('reacted'))like.click();}}else{wallDoubleTapTimers.set(media,setTimeout(()=>wallDoubleTapTimers.delete(media),320));}});});
    document.querySelectorAll('[data-wall-feature]').forEach(b=>b.onclick=async()=>{try{const featured=b.dataset.featured!=='true';await api('/api/wall/'+encodeURIComponent(b.dataset.wallFeature)+'/feature',{method:'POST',body:JSON.stringify({featured})});toast(featured?'Post featured.':'Post unfeatured.');await loadWall()}catch(e){toast(e.message||'Could not feature post.')}});
    document.querySelectorAll('[data-wall-report]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallReport)+'/report',{method:'POST',body:JSON.stringify({reason:'Reported by community member'})});toast('Wall post reported.')}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-delete]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallDelete;if(!confirm('Delete this Shadow Feed post?'))return;b.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id),{method:'DELETE'});toast('Shadow Feed post deleted.');await loadWall()}catch(e){toast(e.message||'Could not delete Shadow Feed post.');b.disabled=false}});
    document.querySelectorAll('[data-wall-pin]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallPin)+'/pin',{method:'POST'});toast('Post pinned.');await loadWall()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-comments]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallComments,box=mcGetById('wallComments-'+id);if(!box)return;box.classList.toggle('hidden');if(!box.classList.contains('hidden'))try{const d=await api('/api/wall/'+encodeURIComponent(id)+'/comments');box.innerHTML=`<div class="wall-comments-header"><strong>Comments</strong><button type="button" class="wall-comments-close" aria-label="Close comments">×</button></div>`+(d.comments||[]).map(v=>{const canDelete=String(v.user_id)===String(state.user?.id)||String(feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]')?.dataset.wallAuthor||'')===String(state.user?.id);return `<div class="news-comment wall-comment-item" data-wall-comment-id="${esc(v.id)}"><div class="wall-comment-avatar">${v.avatar?`<img src="${esc(v.avatar)}" alt="">`:'👤'}</div><div class="news-comment-main"><div class="news-comment-head"><b>@${esc(v.username||'Member')}</b><small>${esc(v.rank||'Member')}</small></div><div class="news-comment-text">${esc(v.content)}</div><div class="wall-comment-meta">${fmt(v.created_at)}</div></div>${canDelete?`<button type="button" class="wall-comment-delete" data-wall-comment-delete="${esc(v.id)}" aria-label="Delete comment" title="Delete comment">⌫</button>`:''}</div>`}).join('')+`<form class="wall-comment-form news-comment-form"><input placeholder="Add a comment…" maxlength="1000" required><button class="mini">Post</button></form>`;box.querySelector('.wall-comments-close')?.addEventListener('click',()=>box.classList.add('hidden'));box.querySelectorAll('[data-wall-comment-delete]').forEach(del=>del.addEventListener('click',async()=>{if(!confirm('Delete this comment?'))return;del.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id)+'/comments/'+encodeURIComponent(del.dataset.wallCommentDelete),{method:'DELETE'});await loadWall();const post=feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]');post?.querySelector('[data-wall-comments]')?.click();}catch(err){toast(err.message||'Could not delete comment.');del.disabled=false}}));box.querySelector('form').onsubmit=async e=>{e.preventDefault();const input=e.currentTarget.querySelector('input');try{await api('/api/wall/'+encodeURIComponent(id)+'/comments',{method:'POST',body:JSON.stringify({content:input.value})});await loadWall();mcGetById('wallComments-'+id)?.classList.remove('hidden')}catch(err){toast(err.message)}}}catch(e){toast(e.message)}});
  } catch(e){toast(e.message||'Could not load Shadow Feed.')}
}
async function sendReelToCurrentRoom(postId){
  try{
    const roomId=String(state.currentRoom||"");
    const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
    if(!roomId||!room){toast("Open the room where you want to send this Reel first.");return;}
    const roomName=String(room.name||"this room");
    const form=new FormData();form.append("reelId",String(postId));form.append("text","🎬 Shadow Reel");
    const result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages",{method:"POST",body:form});
    if(result.message&&String(result.message.roomId||roomId)===String(state.currentRoom))appendMessage(result.message);
    toast("Reel sent to "+roomName+"! 🎬");
  }catch(error){toast(error.message||"Could not send this Reel to the current room.");}
}
function updateWallModeButtons(){
  const saved=mcGetById('wallSavedToggle'),friends=mcGetById('wallFriendsToggle'),reels=mcGetById('wallReelsToggle');
  if(saved){saved.textContent=wallShowingSaved?'← Community feed':'🔖 Saved posts';saved.setAttribute('aria-pressed',String(wallShowingSaved));}
  if(friends){friends.textContent=wallShowingFriends?'✓ Friends activity':'💜 Friends activity';friends.setAttribute('aria-pressed',String(wallShowingFriends));}
  if(reels){reels.textContent=wallShowingReels?'✓ Reels':'🎬 Reels';reels.setAttribute('aria-pressed',String(wallShowingReels));}
}
mcGetById('wallSavedToggle')?.addEventListener('click',async()=>{wallShowingSaved=!wallShowingSaved;if(wallShowingSaved){wallShowingFriends=false;wallShowingReels=false;}updateWallModeButtons();await loadWall();});
mcGetById('wallFriendsToggle')?.addEventListener('click',async()=>{wallShowingFriends=!wallShowingFriends;if(wallShowingFriends){wallShowingSaved=false;wallShowingReels=false;}updateWallModeButtons();await loadWall();});
mcGetById('wallReelsToggle')?.addEventListener('click',async()=>{wallShowingReels=!wallShowingReels;if(wallShowingReels){wallShowingSaved=false;wallShowingFriends=false;}updateWallModeButtons();await loadWall();});
mcGetById('newWallReel')?.addEventListener('click',()=>{
  modal('<div class="new-reel-modal"><h2>🎬 Create a Shadow Reel</h2><p class="muted">Share a vertical video with the community. Your Reel will also appear in the Reels tab.</p><textarea id="wallReelCaption" maxlength="1000" placeholder="Write a caption…"></textarea><label class="stack">Choose video<input id="wallReelFile" type="file" accept="video/mp4,video/webm,video/ogg"></label><small class="muted">MP4, WebM or OGG · maximum upload size 15 MB</small><div id="wallReelPreview" class="media-preview"></div><label class="stack">Who can see this Reel?<select id="wallReelAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Reel duration<select id="wallReelExpiry"><option value="0">Keep on Shadow Feed</option><option value="24">Disappear after 24 hours</option><option value="72">Disappear after 3 days</option><option value="168">Disappear after 7 days</option></select></label><button class="primary" id="wallReelPublish" type="button">Upload & Publish Reel</button></div>');
  mcGetById('wallReelFile')?.addEventListener('change',()=>{const file=mcGetById('wallReelFile').files?.[0],preview=mcGetById('wallReelPreview');if(!preview)return;if(!file){preview.innerHTML='';return;}if(!file.type.startsWith('video/')){preview.innerHTML='<p class="error">Choose a video file.</p>';return;}const url=URL.createObjectURL(file);preview.innerHTML='<video class="shadow-reel-video" controls playsinline src="'+esc(url)+'"></video>';});
  mcGetById('wallReelPublish')?.addEventListener('click',async buttonEvent=>{const button=mcGetById('wallReelPublish'),file=mcGetById('wallReelFile')?.files?.[0];if(!file){toast('Choose a video before publishing.');return;}if(!file.type.startsWith('video/')){toast('Choose a supported video file.');return;}if(file.size>15*1024*1024){toast('Reels must be 15 MB or smaller.');return;}button.disabled=true;button.textContent='Uploading…';try{const form=new FormData();form.append('content',mcGetById('wallReelCaption')?.value||'');form.append('expiresInHours',mcGetById('wallReelExpiry')?.value||'0');form.append('audience',mcGetById('wallReelAudience')?.value||'friends');form.append('file',file);const data=await api('/api/wall/post',{method:'POST',body:form,uploadProgress:true});closeModal();wallShowingReels=true;wallShowingSaved=false;wallShowingFriends=false;updateWallModeButtons();await loadWall();toast('Your Reel is live on Shadow Feed! 🎬');}catch(error){toast(error.message||'Could not publish Reel.');button.disabled=false;button.textContent='Upload & Publish Reel';}});
});
async function openCloseFriendsManager(){
  try{
    const data=await api('/api/close-friends');
    const friends=data.friends||[];
    modal(`<div class="close-friends-manager"><h2>💚 Close Friends</h2><p class="muted">Choose the accepted friends who can see posts marked “Close Friends only”. You can change this list any time.</p><div class="close-friends-list">${friends.map(friend=>`<label class="close-friend-option"><input type="checkbox" value="${esc(friend.id)}" ${friend.isCloseFriend?'checked':''}><span class="close-friend-avatar">${friend.avatar?`<img src="${esc(friend.avatar)}" alt="">`:'👤'}</span><span><b>${esc(friend.username||'Member')}</b><small>${esc(friend.rank||'Member')}</small></span></label>`).join('')||'<p class="muted">You do not have any accepted friends yet. Accept a friend request first.</p>'}</div><div class="toolbar"><button class="mini" type="button" id="closeFriendsCancel">Cancel</button><button class="primary" type="button" id="closeFriendsSave" ${friends.length?'':'disabled'}>Save Close Friends</button></div></div>`);
    mcGetById('closeFriendsCancel')?.addEventListener('click',closeModal);
    mcGetById('closeFriendsSave')?.addEventListener('click',async()=>{
      const friendIds=[...document.querySelectorAll('.close-friend-option input:checked')].map(input=>Number(input.value));
      const button=mcGetById('closeFriendsSave');button.disabled=true;button.textContent='Saving…';
      try{await api('/api/close-friends',{method:'PUT',body:JSON.stringify({friendIds})});closeModal();toast('Close Friends list updated.');}
      catch(error){toast(error.message||'Could not save Close Friends.');button.disabled=false;button.textContent='Save Close Friends';}
    });
  }catch(error){toast(error.message||'Could not load your accepted friends.');}
}
mcGetById('manageCloseFriends')?.addEventListener('click',openCloseFriendsManager);

function openShadowAddMenu(){
  const modalRoot=mcGetById("modal");
  modal(`<div class="shadow-add-picker"><div class="shadow-add-header"><span class="shadow-add-icon">＋</span><div><h2>Add to Shadow</h2><p class="muted">Create something to share with your friends.</p></div></div><div class="shadow-add-options"><button type="button" class="shadow-add-choice" id="shadowAddPost"><span class="shadow-add-choice-icon">✍️</span><span><b>New Post</b><small>Text, photos or video</small></span><span class="shadow-add-arrow">›</span></button><button type="button" class="shadow-add-choice" id="shadowAddReel"><span class="shadow-add-choice-icon">🎬</span><span><b>New Reel</b><small>Share a short video</small></span><span class="shadow-add-arrow">›</span></button></div></div>`);
  mcGetById("shadowAddPost")?.addEventListener("click",()=>openShadowPostComposer());
  mcGetById("shadowAddReel")?.addEventListener("click",()=>openShadowReelComposer());
}
if(mcGetById("newWallAdd"))mcGetById("newWallAdd").addEventListener("click",openShadowAddMenu);
function openShadowPostComposer(){
  modal(`<div class="shadow-composer"><h2>✍️ New Shadow Post</h2><textarea id="wallPostText" maxlength="5000" placeholder="What's on your mind?"></textarea><label class="stack">Audience<select id="wallPostAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Post duration<select id="wallPostExpiry"><option value="0">Keep on Shadow Feed</option><option value="1">1 hour</option><option value="6">6 hours</option><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></label><label class="shadow-upload-control">＋ Add photo or video<input id="wallPostFile" type="file" accept="image/*,video/*"></label><div id="wallPreview" class="media-preview"></div><div class="shadow-composer-actions"><button type="button" class="mini" onclick="closeModal()">Cancel</button><button type="button" class="primary" id="wallPostSend">Publish Post</button></div></div>`);
  mcGetById("wallPostFile")?.addEventListener("change",()=>{const f=mcGetById("wallPostFile").files?.[0],box=mcGetById("wallPreview");if(!f||!box){if(box)box.innerHTML="";return;}const u=URL.createObjectURL(f);box.innerHTML=f.type.startsWith("video/")?`<video controls src="${u}"></video>`:`<img src="${u}" alt="Preview">`;});
  mcGetById("wallPostSend")?.addEventListener("click",async button=>{const b=mcGetById("wallPostSend"),text=mcGetById("wallPostText")?.value.trim()||"",file=mcGetById("wallPostFile")?.files?.[0];if(!text&&!file){toast("Write something or add a photo/video first.");return;}b.disabled=true;b.textContent="Publishing…";try{const fd=new FormData();fd.append("content",text);fd.append("expiresInHours",mcGetById("wallPostExpiry")?.value||"0");fd.append("audience",mcGetById("wallPostAudience")?.value||"friends");if(file)fd.append("file",file);await api("/api/wall/post",{method:"POST",body:fd,uploadProgress:true});closeModal();await loadWall();toast("Post published.");}catch(error){toast(error.message||"Could not publish post.");b.disabled=false;b.textContent="Publish Post";}});
}
function openShadowReelComposer(){mcGetById("newWallReel")?.click();}

if(mcGetById('newWallPost'))mcGetById('newWallPost').onclick=async()=>{
  modal(`<h2>New Shadow Feed Post</h2><textarea id="wallPostText" maxlength="5000" placeholder="Share something with the community…"></textarea><label class="stack">Who can see this post?<select id="wallPostAudience"><option value="friends">All accepted friends</option><option value="close_friends">💚 Close Friends only</option></select></label><label class="stack">Post duration<select id="wallPostExpiry"><option value="0">Keep on Shadow Feed</option><option value="1">Disappear after 1 hour</option><option value="6">Disappear after 6 hours</option><option value="24">Disappear after 24 hours</option><option value="72">Disappear after 3 days</option><option value="168">Disappear after 7 days</option></select></label><input id="wallPostFile" type="file" accept="image/*,video/*"><div id="wallPreview" class="media-preview"></div><button class="primary" id="wallPostSend">Upload & Publish</button>`);
  mcGetById('wallPostFile')?.addEventListener('change',()=>{const f=mcGetById('wallPostFile').files?.[0],box=mcGetById('wallPreview');if(!f){box.innerHTML='';return}const u=URL.createObjectURL(f);box.innerHTML=f.type.startsWith('video/')?`<video controls src="${u}"></video>`:`<img src="${u}">`;});
  mcGetById('wallPostSend').onclick=async()=>{try{const fd=new FormData();fd.append('content',mcGetById('wallPostText').value);fd.append('expiresInHours',mcGetById('wallPostExpiry')?.value||'0');fd.append('audience',mcGetById('wallPostAudience')?.value||'friends');const f=mcGetById('wallPostFile').files?.[0];if(f)fd.append('file',f);await api('/api/wall/post',{method:'POST',body:fd,uploadProgress:true});closeModal();loadWall()}catch(e){toast(e.message)}};
};

async function loadNameStickerShop(rootId="nameStickerShop"){
  const root=mcGetById(rootId);if(!root)return;
  let data;try{data=await api("/api/name-stickers");}catch(e){root.innerHTML="<div class=\"name-sticker-shop-error\">Sticker shop unavailable.</div>";return;}
  const catalog=data.catalog||[],owned=new Set(data.owned||[]),equipped=data.equipped||"",user=state.user||{};
  let selected=equipped||catalog[0]?.id||"",tab="featured",visibleCount=20;
  const labels={"1f600":"Grin","1f602":"Laugh","1f60d":"Heart Eyes","1f618":"Kiss","1f44d":"Thumbs Up","1f64f":"Pray","1f389":"Party","1f525":"Fire","1f496":"Sparkling Heart","1f680":"Rocket","1f431":"Cat","1f415":"Dog","1f984":"Unicorn","1f47b":"Ghost","1f480":"Skull","1f923":"Rolling Laugh","1f62d":"Crying","1f621":"Angry","1f914":"Thinking","1f929":"Star Eyes","1f970":"Smiling Heart","1f979":"Pleading","1f61c":"Tongue","1f92a":"Zany","1f643":"Upside Down","1f62e":"Surprised","1f631":"Scream","1f633":"Blushing","1f622":"Sad","1f62b":"Tired","1f634":"Sleepy","1f60e":"Cool","1f60f":"Smirk","1f917":"Hug","1f92b":"Shush","1f92c":"Cursing","1f92d":"Peek","1f440":"Eyes","1f44f":"Clap","1f4aa":"Strong","1f3c6":"Trophy","1f38a":"Confetti","1f381":"Gift","1f47e":"Alien","1f916":"Robot","1f47d":"UFO","1f43b":"Bear","1f43c":"Panda","1f98a":"Fox","1f436":"Dog Face","1f437":"Pig","1f438":"Frog","1f435":"Monkey","1f412":"Monkey","1f427":"Penguin","1f426":"Bird","1f414":"Chicken","1f989":"Owl","1f98b":"Butterfly","1f40d":"Snake","1f422":"Turtle","1f419":"Octopus","1f41a":"Shell","1f420":"Fish","1f433":"Whale","1f42c":"Dolphin","1f988":"Shark","1f99a":"Peacock","1f9a9":"Flamingo","1f98c":"Deer","1f99d":"Orangutan","1f43e":"Paw","1f33a":"Flower","1f338":"Cherry Blossom","1f339":"Rose","1f340":"Clover","1f344":"Mushroom","1f34a":"Orange","1f353":"Strawberry","1f355":"Pizza","1f354":"Burger","1f36d":"Lollipop","1f369":"Donut","1f370":"Cake","1f382":"Birthday Cake","1f37c":"Baby Bottle","1f95c":"Peanuts","1f9cb":"Bubble Tea","1f4a5":"Boom","1f4ab":"Dizzy","1f4a8":"Dash","1f31f":"Star","1f308":"Rainbow","1f30a":"Wave","1f319":"Moon","1f4a1":"Light Bulb","1f3b5":"Music","1f3b6":"Notes","1f3b8":"Guitar","1f3ae":"Game","1f3af":"Target","1f6a8":"Siren","1f48c":"Love Letter","1f48b":"Kiss","1f49d":"Heart","1f49e":"Heart","1f49f":"Heart","1f4af":"100","1f4ac":"Speech","1f4ad":"Thought"};
  const name=id=>labels[id]||("Sticker "+(catalog.findIndex(x=>x.id===id)+1));
  const url=id=>"https://fonts.gstatic.com/s/e/notoemoji/latest/"+id+"/512.webp";
  const renderPreview=()=>{const isOwned=owned.has(selected),isEquipped=equipped===selected;return '<div class="name-sticker-preview"><div class="name-sticker-preview-name">'+esc(user.displayName||user.username||"Maleficent")+' <img src="'+url(selected)+'" alt="" loading="eager"></div><div class="name-sticker-preview-handle">@'+esc(user.username||"username")+'</div><button type="button" class="name-sticker-preview-action">'+(isEquipped?"EQUIPPED":isOwned?"EQUIP":"BUY")+'</button></div>';};
  const renderCards=()=>{const full=tab==="owned"?catalog.filter(x=>owned.has(x.id)):tab==="equipped"?catalog.filter(x=>x.id===equipped):tab==="featured"?catalog.slice(0,24):catalog;const items=full.slice(0,visibleCount);return items.map(item=>'<button type="button" class="name-sticker-card '+(selected===item.id?"selected":"")+'" data-name-sticker-select="'+item.id+'"><img src="'+url(item.id)+'" alt="" loading="lazy" decoding="async"><span>'+esc(name(item.id))+'</span><small>10 💎</small></button>').join("")||'<div class="name-sticker-empty">No stickers here yet.</div>';};
  const draw=()=>{const total=tab==="owned"?catalog.filter(x=>owned.has(x.id)).length:tab==="equipped"?(equipped?1:0):tab==="featured"?Math.min(24,catalog.length):catalog.length;root.innerHTML='<div class="name-sticker-shop-heading"><strong>✨ Animated Name Stickers</strong><span>💎 '+Number(state.user?.diamonds||data.diamonds||0).toLocaleString()+'</span></div><div class="name-sticker-tabs">'+["featured","all","owned","equipped"].map(t=>'<button type="button" data-name-sticker-tab="'+t+'" class="'+(tab===t?"active":"")+'">'+({featured:"Featured",all:"All",owned:"Owned",equipped:"Equipped"}[t])+'</button>').join("")+'</div>'+renderPreview()+'<div class="name-sticker-grid">'+renderCards()+'</div>'+(total>visibleCount?'<button type="button" class="mini name-sticker-more">Show more stickers</button>':'');
    root.querySelectorAll("[data-name-sticker-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.nameStickerTab;visibleCount=20;draw();});
    root.querySelectorAll("[data-name-sticker-select]").forEach(b=>b.onclick=()=>{selected=b.dataset.nameStickerSelect;draw();});
     const more=root.querySelector(".name-sticker-more");if(more)more.onclick=()=>{visibleCount+=20;draw();};
    const action=root.querySelector(".name-sticker-preview-action");if(action)action.onclick=async()=>{if(action.disabled)return;action.disabled=true;try{if(owned.has(selected)){if(equipped===selected){await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:null})});equipped="";state.user.nameSticker="";state.user.equippedNameSticker="";toast("Sticker unequipped.");}else{const result=await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:selected})});if(result.equipped!==selected)throw new Error("Server did not confirm the equipped sticker. Please retry.");equipped=selected;state.user.nameSticker=equipped;state.user.equippedNameSticker=equipped;toast("Sticker equipped!");}}else{const result=await api("/api/name-stickers/buy",{method:"POST",body:JSON.stringify({stickerId:selected})});owned.add(selected);state.user.diamonds=Number(result.diamonds);toast("Sticker purchased!");}draw();updateNav();}catch(e){toast(e.message);}finally{action.disabled=false;}};
  };draw();
}
async function loadRankShop(){
  const d=await api('/api/shop'); const c=mcGetById('rankShop'); if(!c)return;
  const rank=window.MCRanks?.normalize(state.user?.rank)||rankSystem.normalize(state.user?.rank);
  const canBuyVerified=rank==='MEMBER';
  const canBuyPremium=!['PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(rank);
  const verifiedPlans=d.verified||d.vip||[];
  loadNameStickerShop();
  c.innerHTML=`<div class="panel shop-item"><div class="shop-icon">🏅</div><h3>Premium — $6 lifetime</h3><p>Request Premium from the owner, or unlock it instantly for 50,000 Diamonds.</p>${canBuyPremium?'<button class="primary" id="requestPremium">Request Premium — $6</button>':'<p class="muted">Premium purchase is unavailable for your current rank.</p>'}${canBuyPremium?'<button class="mini" id="buyPremiumDiamonds" style="margin-top:8px">💎 Buy with 50,000 Diamonds</button>':'<p class="muted">Premium purchase is unavailable for your current rank.</p>'}</div>${canBuyVerified?verifiedPlans.map(v=>`<div class="panel shop-item"><div class="shop-icon">☑️</div><h3>Verified — ${v.label}</h3><p>${v.price} gold</p><button class="mini" data-verified-plan="${v.days||30}">${v.price} gold</button></div>`).join(''):'<div class="panel shop-item"><div class="shop-icon">☑️</div><h3>Verified</h3><p>Higher ranks cannot purchase Verified</p></div>'}`;
  const requestPremiumButton=mcGetById('requestPremium');if(requestPremiumButton)requestPremiumButton.onclick=async()=>{try{await api('/api/shop/premium/request',{method:'POST'});toast('Premium request sent to owner.')}catch(e){toast(e.message)}};
  const diamondPremiumButton=mcGetById('buyPremiumDiamonds'); if(diamondPremiumButton)diamondPremiumButton.onclick=async()=>{if(!confirm('Spend 50,000 Diamonds to activate lifetime Premium?'))return;diamondPremiumButton.disabled=true;try{const result=await api('/api/shop/premium/buy-diamonds',{method:'POST'});state.user.rank='PREMIUM';state.user.is_premium=true;state.user.isPremium=true;state.user.diamonds=Number(result.diamonds);toast('Premium activated! 50,000 Diamonds spent.');updateNav();await loadRankShop();}catch(e){toast(e.message);diamondPremiumButton.disabled=false;}};
  document.querySelectorAll('[data-verified-plan]').forEach(b=>b.onclick=async()=>{try{const d=await api('/api/shop/verified',{method:'POST',body:JSON.stringify({plan:b.dataset.verifiedPlan})});state.user.gold=d.gold;state.user.rank=d.rank||'VERIFIED';state.user.vipExpiresAt=d.verifiedExpiresAt||d.vipExpiresAt||null;toast('Verified rank activated.');updateNav();loadRankShop()}catch(e){toast(e.message)}});
}

async function loadGoldEconomy(){
  const root=mcGetById('goldEconomyRoot'); if(!root)return;
  try{
    const data=await api('/api/economy/catalog');
    const balance=mcGetById('economyGoldBalance'); if(balance)balance.textContent=Number(data.gold||0).toLocaleString();
    const inventoryIds=new Set((data.inventory||[]).map(x=>x.id));
    const categoryLabel={frame:'Profile Frames',theme:'Profile Themes',badge:'Collectible Badges'};
    const items=(data.items||[]).map(item=>{
      const owned=inventoryIds.has(item.id);
      const equipped=(data.inventory||[]).some(x=>x.id===item.id&&x.equipped);
      return `<article class="cosmetic-card ${owned?'is-owned':''}"><div class="cosmetic-icon">${esc(item.icon)}</div><div class="cosmetic-copy"><small>${esc(categoryLabel[item.category]||'Cosmetic')}</small><b>${esc(item.name)}</b><p>${esc(item.description||'')}</p></div><div class="cosmetic-actions">${owned?(equipped?'<span class="cosmetic-equipped">✓ Equipped</span>':`<button class="mini" data-equip-cosmetic="${esc(item.id)}">Equip</button>`):`<b class="cosmetic-price">🪙 ${Number(item.price).toLocaleString()}</b><button class="primary" data-buy-cosmetic="${esc(item.id)}">Buy</button>`}</div></article>`;
    }).join('');
    const inventory=(data.inventory||[]).length?`<div class="economy-subhead"><b>🎒 Your collection</b><span class="muted">${data.inventory.length} owned</span></div><div class="cosmetic-inventory">${data.inventory.map(item=>`<span class="cosmetic-chip ${item.equipped?'equipped':''}">${esc(item.icon)} ${esc(item.name)} ${item.equipped?'✓':''}</span>`).join('')}</div>`:'<p class="muted">Your collection is empty. Purchase a cosmetic to start it.</p>';
    const history=(data.transactions||[]).slice(0,8);
    root.innerHTML=`<div class="cosmetic-grid">${items||'<p class="muted">No cosmetics are available yet.</p>'}</div><div class="economy-inventory-panel">${inventory}</div><details class="economy-history"><summary>🧾 Recent Gold purchases</summary>${history.length?history.map(t=>`<div class="economy-history-row"><span>${esc(t.description||t.type)}</span><b class="${Number(t.amount)<0?'gold-negative':'gold-positive'}">${Number(t.amount)>0?'+':''}${Number(t.amount).toLocaleString()} Gold</b><small>${esc(new Date(t.time).toLocaleString())}</small></div>`).join(''):'<p class="muted">Your Gold purchase history will appear here.</p>'}</details>`;
    root.querySelectorAll('[data-buy-cosmetic]').forEach(button=>button.addEventListener('click',async()=>{
      button.disabled=true;
      try{const result=await api('/api/economy/purchase',{method:'POST',body:JSON.stringify({itemId:button.dataset.buyCosmetic})});if(state.user)state.user.gold=result.gold;updateNav();toast('Purchased '+result.item.name+'!');await loadGoldEconomy();}
      catch(error){toast(error.message);button.disabled=false;}
    }));
    root.querySelectorAll('[data-equip-cosmetic]').forEach(button=>button.addEventListener('click',async()=>{
      button.disabled=true;
      try{const result=await api('/api/economy/equip',{method:'POST',body:JSON.stringify({itemId:button.dataset.equipCosmetic})});if(state.user)state.user.equippedCosmetics=result.equippedCosmetics||[];toast('Cosmetic equipped.');await loadGoldEconomy();if(state.view==='profile')await loadProfile(state.user);}
      catch(error){toast(error.message);button.disabled=false;}
    }));
  }catch(error){root.innerHTML=`<p class="muted">Could not load the Gold Boutique: ${esc(error.message)}</p><button class="mini" id="retryGoldEconomy">Retry</button>`;mcGetById('retryGoldEconomy')?.addEventListener('click',loadGoldEconomy);}
}

async function claimDailyReward(){try{const r=await api("/api/daily/claim",{method:"POST"});state.user.gold=r.gold;state.user.xp=r.xp;state.user.diamonds=r.diamonds;updateNav();const b=document.querySelector("[data-daily-reward]");if(b){b.disabled=true;b.querySelector("small").textContent="Already claimed today";}toast("🎁 Daily reward: +"+r.diamondAmount+" Diamonds, +"+r.amount+" Gold, +"+r.xpAmount+" XP · Streak "+r.streak);return r;}catch(e){toast(e.message);return null;}}

async function getRecentGifSearches(){
  try{
    const items=JSON.parse(safeStorage.getItem("mc_gif_recent_searches")||"[]");
    return Array.isArray(items)?items.filter(x=>typeof x==="string"&&x.trim()).slice(0,6):[];
  }catch{return [];}
}
function saveRecentGifSearch(query){
  const q=String(query||"").trim().slice(0,80);
  if(!q)return;
  const items=[q,...getRecentGifSearches().filter(x=>x.toLowerCase()!==q.toLowerCase())].slice(0,6);
  safeStorage.setItem("mc_gif_recent_searches",JSON.stringify(items));
}

const MC_STICKERS=[
"🤠","😎","🥳","😂","🤣","😊","😍","🥰","😘","🤗","🤩","😜","😝","🤪","😏","🙃","😇","🥹","😭","😤","😡","🤯","😱","😴","🤔","🫡","🤭","🫣","🤫","🤓","👻","💀","🤖","👽","🎃","😈","👑","🧙","🦄","🐸","🐵","🐶","🐱","🐼","🐻","🐨","🐯","🦁","🐮","🐷","🐰","🦊","🐹","🐭","🐔","🐧","🦋","🐝","🐞","🦖","🐢","🐙","🦀","🐬","🐳","🦈","🦩","🦚","🦜","🦔","🐣","🐥","🐾","🌈","☀️","🌙","⭐","✨","💫","⚡","🔥","💥","🎉","🎊","🎈","🎁","🎀","💎","💍","👗","👠","👜","💅","💄","🧸","🍓","🍒","🍉","🍍","🍕","🍟","🍔","🍩","🍪","🍰","🧁","☕","🥤","🍿","🧋","🌹","🌻","🌷","💐","❤️","🩷","💜","💙","💚","🫶"
];
function stickerPickerMarkup(gridId,dm=false){
 return '<div class="mc-sticker-picker"><div class="mc-sticker-picker-head"><h2>Stickers</h2><span class="mc-sticker-picker-subtitle">Choose a sticker</span></div><div class="mc-sticker-tabs" role="tablist" aria-label="Sticker formats"><button type="button" class="mc-sticker-tab active" data-sticker-tab="current" role="tab" aria-selected="true">Current</button><button type="button" class="mc-sticker-tab" data-sticker-tab="webp" role="tab" aria-selected="false">WebP</button></div><div class="mc-sticker-content" id="'+gridId+'"></div></div>';
}
const MC_IMAGE_STICKERS=["1f600","1f602","1f60d","1f618","1f44d","1f64f","1f389","1f525","1f496","1f680","1f431","1f415","1f984","1f47b","1f480","1f923","1f62d","1f621","1f914","1f929","1f970","1f979","1f61c","1f92a","1f643","1f62e","1f631","1f633","1f622","1f62b","1f634","1f60e","1f60f","1f917","1f92b","1f92c","1f92d","1f440","1f44f","1f4aa","1f3c6","1f38a","1f381","1f47e","1f916","1f47d","1f43b","1f43c","1f98a","1f436","1f437","1f438","1f435","1f412","1f427","1f426","1f414","1f989","1f98b","1f40d","1f422","1f419","1f41a","1f420","1f433","1f42c","1f988","1f99a","1f9a9","1f98c","1f99d","1f43e","1f33a","1f338","1f339","1f340","1f344","1f34a","1f353","1f355","1f354","1f36d","1f369","1f370","1f382","1f37c","1f95c","1f9cb","1f4a5","1f4ab","1f4a8","1f31f","1f308","1f30a","1f319","1f4a1","1f3b5","1f3b6","1f3b8","1f3ae","1f3af","1f6a8","1f48c","1f48b","1f49d","1f49e","1f49f","1f4af","1f4ac","1f4ad"];
function renderStickerTab(grid,tab,peerId=null){
 if(tab==="current"){grid.innerHTML='<div class="mc-sticker-grid">'+MC_STICKERS.map(emoji=>'<button type="button" class="mc-sticker-choice mc-emoji-only" data-sticker="'+esc(emoji)+'" aria-label="Send sticker '+esc(emoji)+'"><span class="mc-emoji-only-art">'+emoji+'</span></button>').join("")+'</div>';return;}
 const rows=MC_IMAGE_STICKERS.map(item=>{const sendUrl="https://fonts.gstatic.com/s/e/notoemoji/latest/"+item+"/512.webp";const previewUrl=sendUrl;return '<button type="button" class="mc-sticker-choice mc-media-sticker" data-sticker-media="'+esc(sendUrl)+'" data-sticker-type="image/webp" data-sticker-title="'+esc(item)+'" aria-label="Send WebP sticker"><img src="'+esc(previewUrl)+'" alt="Sticker" loading="lazy" decoding="async" width="128" height="128"></button>';}).join("");
 grid.innerHTML='<div class="mc-sticker-grid">'+rows+'</div>';
}
function setupStickerPicker(gridId,peerId=null){
 const grid=mcGetById(gridId);if(!grid)return;
 let busy=false;renderStickerTab(grid,"current",peerId);
 const picker=grid.closest(".mc-sticker-picker");
 picker.querySelector(".mc-sticker-tabs").addEventListener("click",event=>{
  const tab=event.target.closest("[data-sticker-tab]");if(!tab)return;
  picker.querySelectorAll(".mc-sticker-tab").forEach(btn=>{const active=btn===tab;btn.classList.toggle("active",active);btn.setAttribute("aria-selected",active?"true":"false");});
  renderStickerTab(grid,tab.dataset.stickerTab,peerId);
 });
 grid.addEventListener("click",async event=>{
  const choice=event.target.closest("[data-sticker], [data-sticker-media]");if(!choice||busy)return;
  busy=true;grid.querySelectorAll("button").forEach(button=>button.disabled=true);
  try{
   let result;
   const mediaUrl=choice.dataset.stickerMedia,payload=mediaUrl?{stickerMedia:{url:mediaUrl,type:choice.dataset.stickerType,name:choice.dataset.stickerTitle||"Sticker"}}:{stickerEmoji:choice.dataset.sticker};
   if(peerId)result=await api('/api/dm/'+encodeURIComponent(peerId),{method:'POST',body:JSON.stringify(payload)});
   else{const roomId=String(state.currentRoom||"");result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/sticker",{method:"POST",body:JSON.stringify(mediaUrl?payload:{emoji:choice.dataset.sticker})});}
   if(result.message){
    if(peerId){state.dmMessages=state.dmMessages||[];if(!state.dmMessages.some(m=>String(m.id)===String(result.message.id)))state.dmMessages.push(result.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser));list.scrollTop=list.scrollHeight;}}
    else if(String(state.currentRoom)===String(result.message.roomId))appendMessage(result.message);
   }
   closeModal();if(peerId)loadDMList().catch(()=>{});toast("Sticker sent!");
  }catch(error){busy=false;grid.querySelectorAll("button").forEach(button=>button.disabled=false);toast(error.message||"Could not send sticker.");}
 });
}
function openStickerPicker(){
 if(!state.currentRoom){toast("Join a room before sending a sticker.");return;}
 modal(stickerPickerMarkup("mcStickerGrid"));setupStickerPicker("mcStickerGrid");
}
document.addEventListener("click",event=>{
 const button=event.target?.closest?.("#stickerPickerBtn");if(!button)return;
 event.preventDefault();event.stopPropagation();openStickerPicker();
},true);
async function openGifPicker(dmTarget=null){
  const dmTargetId=dmTarget?String(dmTarget):"";
  const roomIdAtOpen=String(state.currentRoom||"");
  if(!roomIdAtOpen&&!dmTargetId){toast("Open a room or private message before sending a GIF.");return;}
  let searchVersion=0;
  let searchTimer=null;
  let sending=false;
  let selectedGif=null;
  let nextOffset=0;
  let hasMore=false;
  const initialCost=Number(state.gifCost||10);
  modal(`<div class="gif-picker"><h2>GIFs${dmTargetId?" · Private message":" · 🪙 "+initialCost+" gold each"}</h2><input id="gifSearch" placeholder="Search GIFs…" autocomplete="off" aria-label="Search GIFs"><div id="gifRecent" class="gif-recent"></div><div id="gifSelected" class="gif-selected hidden"></div><div id="gifResults" class="gif-results" aria-live="polite"><p class="muted">Loading GIFs…</p></div><div class="gif-more-wrap"><button type="button" id="gifLoadMore" class="mini hidden">Load more GIFs</button></div><p id="gifBalance" class="muted">Your balance: 🪙 ${Number(state.user?.gold||0)}</p></div>`);
  const input=mcGetById("gifSearch"), results=mcGetById("gifResults"), recentBox=mcGetById("gifRecent"), selectedBox=mcGetById("gifSelected"), moreButton=mcGetById("gifLoadMore");
  if(!input||!results||!selectedBox||!moreButton)return;
  const renderRecent=()=>{
    const items=getRecentGifSearches();
    recentBox.innerHTML=items.length?'<span class="gif-recent-label">Recent searches</span>'+items.map(q=>`<button type="button" class="gif-recent-chip" data-gif-query="${esc(q)}">${esc(q)}</button>`).join(''):"";
  };
  const clearSelection=()=>{selectedGif=null;selectedBox.innerHTML="";selectedBox.classList.add("hidden");};
  const sendSelected=async()=>{
    if(!selectedGif||sending)return;
    if(!dmTargetId&&String(state.currentRoom)!==roomIdAtOpen){toast("Your room changed. Reopen the GIF picker in the room you want.");return;}
    sending=true;
    const sendButton=mcGetById("gifSendSelected");
    if(sendButton){sendButton.disabled=true;sendButton.textContent="Sending…";}
    try{
      if(dmTargetId){const fd=new FormData();fd.append("text",selectedGif.url);const r=await api(`/api/dm/${encodeURIComponent(dmTargetId)}`,{method:"POST",body:fd});if(r.message&&String(state.dmUserId)===dmTargetId){state.dmMessages=state.dmMessages||[];state.dmMessages.push(r.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(r.message,state.dmMessages,state.dmPeerUser||{}));list.scrollTop=list.scrollHeight;}}closeModal();toast("GIF link sent in private message.");}else{const r=await api(`/api/rooms/${encodeURIComponent(roomIdAtOpen)}/gif`,{method:"POST",body:JSON.stringify({url:selectedGif.url})});if(state.user&&r.gold!==undefined){state.user.gold=r.gold;updateNav();}const balance=mcGetById("gifBalance");if(balance)balance.textContent=`Your balance: 🪙 ${Number(state.user?.gold||0)}`;if(r.message&&String(state.currentRoom)===String(r.message.roomId))appendMessage(r.message);closeModal();toast("GIF sent successfully.");}
    }catch(e){
      sending=false;
      if(sendButton){sendButton.disabled=false;sendButton.textContent="Send GIF";}
      toast(e.message||"Could not send this GIF.");
    }
  };
  const search=async(offset=0,append=false,term=input.value.trim())=>{
    const version=++searchVersion;
    if(!append){nextOffset=0;hasMore=false;clearSelection();results.innerHTML='<p class="muted">Loading GIFs…</p>';}
    moreButton.classList.add("hidden");
    try{
      const d=await api('/api/gifs/search?q='+encodeURIComponent(term)+'&offset='+String(offset));
      if(version!==searchVersion||!mcGetById("gifResults"))return;
      state.gifCost=Number(d.cost??state.gifCost??10);
      const heading=document.querySelector(".gif-picker h2");
      if(heading)heading.textContent=`GIFs · 🪙 ${state.gifCost} gold each`;
      const gifs=Array.isArray(d.results)?d.results:[];
      const markup=gifs.map(g=>`<button type="button" class="gif-choice" data-gif-url="${esc(g.url)}" data-gif-preview="${esc(g.preview||g.url)}" data-gif-title="${esc(g.title||"GIF")}"><img src="${esc(g.preview||g.url)}" alt="" loading="lazy"><span>${esc(g.title||"GIF")}</span></button>`).join('');
      if(append)results.insertAdjacentHTML("beforeend",markup);
      else results.innerHTML=markup||'<p class="muted">No GIFs found. Try another search.</p>';
      nextOffset=Number(d.nextOffset??(offset+gifs.length));
      hasMore=!!d.hasMore;
      if(hasMore&&gifs.length)moreButton.classList.remove("hidden");
      if(term)saveRecentGifSearch(term);
      renderRecent();
    }catch(e){
      if(version!==searchVersion||!mcGetById("gifResults"))return;
      if(!append)results.innerHTML=`<p class="muted">Could not load GIFs: ${esc(e.message||"Please try again.")}</p><button type="button" id="gifRetry" class="mini">Retry</button>`;
      mcGetById("gifRetry")?.addEventListener("click",()=>search(0,false),{once:true});
    }
  };
  input.addEventListener("input",()=>{
    clearTimeout(searchTimer);
    searchTimer=setTimeout(()=>search(0,false),300);
  });
  recentBox.addEventListener("click",event=>{
    const chip=event.target.closest("[data-gif-query]");
    if(!chip)return;
    input.value=chip.dataset.gifQuery||"";
    search(0,false,input.value.trim());
  });
  results.addEventListener("click",event=>{
    const button=event.target.closest("[data-gif-url]");
    if(!button||sending)return;
    selectedGif={url:button.dataset.gifUrl,preview:button.dataset.gifPreview||button.dataset.gifUrl,title:button.dataset.gifTitle||"GIF"};
    selectedBox.innerHTML=`<img src="${esc(selectedGif.preview)}" alt="" loading="lazy"><div class="gif-selected-copy"><strong>${esc(selectedGif.title)}</strong><span>Preview selected GIF before sending</span><button type="button" id="gifSendSelected" class="mini">${dmTargetId?"Send GIF link":"Send GIF · 🪙 "+state.gifCost}</button></div>`;
    selectedBox.classList.remove("hidden");
    results.querySelectorAll(".gif-choice").forEach(choice=>choice.classList.toggle("selected",choice===button));
    mcGetById("gifSendSelected")?.addEventListener("click",sendSelected);
  });
  moreButton.addEventListener("click",()=>{if(!sending&&hasMore)search(nextOffset,true,input.value.trim());});
  renderRecent();
  await search();
}

document.getElementById("chatGifBtn")?.addEventListener("click",()=>{if(!state.currentRoom){toast("Join a room before sending a GIF.");return;}openGifPicker();});
// Delegate the Fireworks action from the document so it remains reliable
// if the composer toolbar is re-rendered after app initialization.
document.addEventListener("click",event=>{
  const button=event.target?.closest?.("#fireworksWishBtn");
  if(!button)return;
  event.preventDefault();
  event.stopPropagation();
  openFireworksWish();
},true);

function openFireworksWish(){
  const roomId=String(state.currentRoom||"");
  if(!roomId){toast("Join a room before using Fireworks.");return;}
  modal(`<div class="fireworks-wish-panel" style="max-width:420px;margin:0 auto;padding:4px">
    <section style="text-align:center;padding:12px;border-radius:14px;background:radial-gradient(circle at 50% 0%,rgba(255,190,90,.2),transparent 65%),linear-gradient(145deg,#21152d,#100d19);border:1px solid rgba(255,205,120,.25);margin-bottom:14px">
      <div style="font-size:28px;letter-spacing:6px">🎆 ✨ 🎇</div>
      <h2 style="margin:6px 0;color:#ffd98a">Send a Firework Wish</h2>
    </section>
    <label for="fireworksRecipient">Recipient username</label>
    <input id="fireworksRecipient" maxlength="32" autocomplete="off" placeholder="Enter username">
    <label for="fireworksMessage" style="display:block;margin-top:12px">Your wish</label>
    <textarea id="fireworksMessage" rows="3" maxlength="240" placeholder="Write your own wish…"></textarea>
    <button type="button" id="sendFireworksWish" class="primary" style="width:100%;margin-top:12px">🎆 Send Firework Wish</button>
    <div style="margin:16px 0 12px;border-top:1px solid rgba(255,255,255,.12)"></div>
    <section class="fireworks-only-panel" style="padding:12px;border-radius:14px;background:radial-gradient(circle at 50% 0%,rgba(255,105,210,.18),transparent 70%),linear-gradient(145deg,#21152d,#100d19);border:1px solid rgba(255,120,210,.28);text-align:center">
      <h2 style="margin:2px 0 8px;color:#ffb8ee">🎇 Fireworks</h2>
      <p style="font-size:12px;opacity:.78;margin:0 0 12px">Just the celebration — no wish, no popup.</p>
      <button type="button" id="launchFireworksOnly" class="primary" style="width:100%">🎇 START FIREWORKS</button>
    </section>
    <section style="margin-top:14px;padding:13px;border-radius:14px;background:linear-gradient(145deg,#251333,#100d19);border:1px solid rgba(130,255,220,.35);text-align:center">
      <h2 style="margin:2px 0 8px;color:#8fffe0">🎈 Holi Color Balloons</h2>
      <p style="font-size:12px;opacity:.82;margin:0 0 12px">Tap anywhere on the screen to throw a color balloon!</p>
      <button type="button" id="startHoliMode" class="primary" style="width:100%">🎨 START HOLI</button>
    </section>
  </div>`);
  mcGetById("modalBody")?.querySelector("#fireworksRecipient")?.focus();
}

// Fireworks-only action toggles a continuous celebration. The floating stop control
// remains available after the panel closes so the user can end it at any time.
// Holi paint overlay: clicks pass through, only the wash control is interactive.
let mcHoliActive=false,mcHoliCanvas=null,mcHoliContext=null,mcHoliRAF=0,mcHoliSplashes=[],mcHoliBalloons=[],mcHoliResize=null,mcHoliLastFrame=0,mcHoliAudio=null;
const mcHoliColors=["#ff36a5","#ffdf32","#36e8ff","#7dff49","#a855ff","#ff713b","#2b73ff","#ff4d56"];
function stopMCHoliMode(){mcHoliActive=false;if(mcHoliRAF)cancelAnimationFrame(mcHoliRAF);mcHoliRAF=0;if(mcHoliResize)window.removeEventListener("resize",mcHoliResize);mcHoliResize=null;mcHoliCanvas?.remove();mcHoliCanvas=null;mcHoliContext=null;mcHoliBoard?.remove();mcHoliBoard=null;mcHoliSplashes=[];mcHoliBalloons=[];document.getElementById("mcHoliWashControl")?.remove();["pointerdown","pointerup","pointermove","click","touchstart","touchmove","touchend","wheel","contextmenu","keydown"].forEach(type=>document.removeEventListener(type,mcHoliInputBlock,true));document.body.style.overflow=mcHoliPreviousOverflow||"";document.body.style.touchAction=mcHoliPreviousTouchAction||"";mcHoliPreviousOverflow="";mcHoliPreviousTouchAction="";}
function mcHoliSplashSound(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;mcHoliAudio=mcHoliAudio||new AC();if(mcHoliAudio.state==="suspended")mcHoliAudio.resume();const t=mcHoliAudio.currentTime,n=mcHoliAudio.createBuffer(1,Math.floor(mcHoliAudio.sampleRate*.18),mcHoliAudio.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const src=mcHoliAudio.createBufferSource(),filter=mcHoliAudio.createBiquadFilter(),gain=mcHoliAudio.createGain();src.buffer=n;filter.type="lowpass";filter.frequency.setValueAtTime(1700,t);filter.frequency.exponentialRampToValueAtTime(420,t+.16);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.13,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.18);src.connect(filter);filter.connect(gain);gain.connect(mcHoliAudio.destination);src.start(t);src.stop(t+.19);}catch{}}
function mcHoliPointer(e){if(!mcHoliActive)return;const x=e.clientX,y=e.clientY,color=mcHoliColors[Math.floor(Math.random()*mcHoliColors.length)],fromX=Math.max(28,Math.min(innerWidth-28,x+(Math.random()-.5)*innerWidth*.32)),fromY=innerHeight+35;mcHoliBalloons.push({x:fromX,y:fromY,tx:x,ty:y,color,start:performance.now(),duration:520+Math.random()*180,r:12+Math.random()*5});}
let mcHoliBoard=null,mcHoliPreviousOverflow="",mcHoliPreviousTouchAction="";function mcHoliInputBlock(e){if(!mcHoliActive||e.target.closest?.("#mcHoliWashControl"))return;if(e.type==="pointerdown"&&e.target===mcHoliBoard)mcHoliPointer(e);if(e.cancelable)e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();}
function startMCHoliMode(){stopMCHoliMode();mcHoliActive=true;mcHoliSplashes=[];mcHoliBalloons=[];mcHoliLastFrame=0;mcHoliPreviousOverflow=document.body.style.overflow;mcHoliPreviousTouchAction=document.body.style.touchAction;document.body.style.overflow="hidden";document.body.style.touchAction="none";mcHoliCanvas=document.createElement("canvas");mcHoliCanvas.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;z-index:10000;pointer-events:none";mcHoliCanvas.setAttribute("aria-hidden","true");document.body.appendChild(mcHoliCanvas);mcHoliContext=mcHoliCanvas.getContext("2d",{alpha:true});if(!mcHoliContext){stopMCHoliMode();return;}
mcHoliResize=()=>{if(!mcHoliCanvas)return;const d=Math.min(window.devicePixelRatio||1,1);mcHoliCanvas.width=innerWidth*d;mcHoliCanvas.height=innerHeight*d;mcHoliContext.setTransform(d,0,0,d,0,0);};mcHoliResize();window.addEventListener("resize",mcHoliResize);mcHoliBoard=document.createElement("div");mcHoliBoard.id="mcHoliThrowBoard";mcHoliBoard.style.cssText="position:fixed;inset:0;z-index:10001;background:transparent;touch-action:none;pointer-events:auto;cursor:crosshair";document.body.appendChild(mcHoliBoard);["pointerdown","pointerup","pointermove","click","touchstart","touchmove","touchend","wheel","contextmenu","keydown"].forEach(type=>document.addEventListener(type,mcHoliInputBlock,true));
const wash=document.createElement("button");wash.id="mcHoliWashControl";wash.textContent="💦 WASH · STOP HOLI";wash.style.cssText="position:fixed;z-index:10002;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));padding:12px 17px;border-radius:999px;border:1px solid rgba(140,240,255,.7);background:linear-gradient(135deg,#126b91,#15345d);color:white;font-weight:900;box-shadow:0 0 14px rgba(70,200,255,.35);cursor:pointer";wash.onclick=stopMCHoliMode;document.body.appendChild(wash);
function paint(now){if(!mcHoliActive||!mcHoliContext)return;if(document.hidden){mcHoliRAF=requestAnimationFrame(paint);return;}if(now-mcHoliLastFrame<32){mcHoliRAF=requestAnimationFrame(paint);return;}mcHoliLastFrame=now;const ctx=mcHoliContext;ctx.clearRect(0,0,innerWidth,innerHeight);
mcHoliBalloons=mcHoliBalloons.filter(b=>{const p=Math.min(1,(now-b.start)/b.duration),ease=1-Math.pow(1-p,3);b.x=b.x+(b.tx-b.x)*Math.min(.13,ease*.13);b.y=b.y+(b.ty-b.y)*Math.min(.13,ease*.13);ctx.save();ctx.globalAlpha=1-p*.18;ctx.fillStyle=b.color;ctx.shadowBlur=7;ctx.shadowColor=b.color;ctx.beginPath();ctx.ellipse(b.x,b.y-b.r*.15,b.r*.82,b.r,Math.sin(now/80)*.12,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=b.color;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(b.x,b.y+b.r*.8);ctx.lineTo(b.x+2,b.y+b.r+6);ctx.stroke();ctx.restore();if(p>=1){mcHoliSplashSound();mcHoliSplashes.push({x:b.tx,y:b.ty,color:b.color,r:24+Math.random()*28,stamp:now,drops:Array.from({length:14},()=>({a:Math.random()*Math.PI*2,r:.5+Math.random(),s:2+Math.random()*4}))});return false;}return true;});
mcHoliSplashes=mcHoliSplashes.filter(p=>now-p.stamp<8500);mcHoliSplashes.forEach(p=>{const fade=Math.max(0,1-(now-p.stamp)/8500);ctx.globalAlpha=.48*fade;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();p.drops.forEach(d=>{ctx.beginPath();ctx.arc(p.x+Math.cos(d.a)*p.r*d.r,p.y+Math.sin(d.a)*p.r*d.r,d.s,0,Math.PI*2);ctx.fill();});});ctx.globalAlpha=1;mcHoliRAF=requestAnimationFrame(paint);}mcHoliRAF=requestAnimationFrame(paint);window.addEventListener("keydown",e=>{if(e.key==="Escape")stopMCHoliMode();},{once:true});}
document.addEventListener("click",e=>{let b=e.target.closest?.("#startHoliMode");if(!b)return;e.preventDefault();e.stopPropagation();closeModal();startMCHoliMode();},true);
let mcChatFireworksLoopTimer=null;
let mcChatFireworksLoopOn=false;
function setMCChatFireworksLoopUI(on){
  let control=document.getElementById("mcFireworksLoopControl");
  if(!control&&on){
    control=document.createElement("button");
    control.id="mcFireworksLoopControl";
    control.type="button";
    control.style.cssText="position:fixed;z-index:100001;right:14px;bottom:calc(18px + env(safe-area-inset-bottom,0px));padding:11px 15px;border-radius:999px;border:1px solid rgba(255,180,230,.55);background:linear-gradient(135deg,#381b46,#170f22);color:#ffe4fa;box-shadow:0 0 16px rgba(255,90,210,.3);font-weight:800;cursor:pointer;pointer-events:auto";
    control.textContent="🎇 FIREWORKS ON · STOP";
    control.addEventListener("click",stopMCChatFireworksLoop);
    document.body.appendChild(control);
  }
  if(control&&!on)control.remove();
}
function launchMCChatFireworksWave(){
  if(!mcChatFireworksLoopOn||document.hidden)return;
  // Random-sized waves, with launches spread across the full screen and no fixed pattern.
  const count=1+Math.floor(Math.random()*4);
  window.__mcFireworkRecentPositions=window.__mcFireworkRecentPositions||[];
  const launches=[];
  for(let i=0;i<count;i++){
    let x=.08+Math.random()*.84;
    for(let tries=0;tries<8;tries++){
      if(window.__mcFireworkRecentPositions.every(prev=>Math.abs(prev-x)>.16))break;
      x=.08+Math.random()*.84;
    }
    window.__mcFireworkRecentPositions.push(x);
    if(window.__mcFireworkRecentPositions.length>5)window.__mcFireworkRecentPositions.shift();
    launches.push({x,y:.12+Math.random()*.42,delay:i===0?Math.random()*180:120+Math.random()*720});
  }
  launches.forEach(({x,y,delay})=>window.setTimeout(()=>{
    if(mcChatFireworksLoopOn&&!document.hidden)launchMCChatFirework(x,y);
  },delay));
}
function startMCChatFireworksLoop(){
  if(mcChatFireworksLoopOn)return stopMCChatFireworksLoop();
  // Unlock the audio context directly inside the Start button gesture on mobile.
  try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){const ctx=window.__mcFireworkAudioContext||(window.__mcFireworkAudioContext=new AC());if(ctx.state==="suspended")ctx.resume().catch(()=>{});}}catch(e){console.warn("Could not unlock fireworks audio",e);}
  mcChatFireworksLoopOn=true;
  setMCChatFireworksLoopUI(true);
  launchMCChatFireworksWave();
  mcChatFireworksLoopTimer=window.setInterval(launchMCChatFireworksWave,1250+Math.random()*1150);
}
function stopMCChatFireworksLoop(){
  mcChatFireworksLoopOn=false;
  if(mcChatFireworksLoopTimer){clearInterval(mcChatFireworksLoopTimer);mcChatFireworksLoopTimer=null;}
  setMCChatFireworksLoopUI(false);
}
document.addEventListener("click",event=>{
  const button=event.target instanceof Element?event.target.closest("#launchFireworksOnly"):null;
  if(!button)return;
  event.preventDefault();event.stopPropagation();
  closeModal();
  startMCChatFireworksLoop();
},true);

// Capture the modal's send action before any room-composer or overlay handlers.
// Read the fields from this exact modal panel, not from a potentially duplicated ID.
document.addEventListener("click",async event=>{
  const button=event.target instanceof Element?event.target.closest("#sendFireworksWish"):null;
  if(!button)return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  if(button.disabled)return;
  const panel=button.closest(".fireworks-wish-panel");
  const recipient=String(panel?.querySelector("#fireworksRecipient")?.value||"").trim().replace(/^@/,"");
  const custom=String(panel?.querySelector("#fireworksMessage")?.value||"").trim();
  if(!/^[A-Za-z0-9_]{2,32}$/.test(recipient)){toast("Enter a valid username.");return;}
  if(!custom){toast("Write a personal wish before sending.");return;}
  const roomId=String(state.currentRoom||"");
  if(!roomId){toast("Join a room before sending a Fireworks Wish.");return;}
  button.disabled=true;
  button.textContent="Sending…";
  try{
    const text="🎆 FIREWORKS WISH 🎆\nTo @"+recipient+"\n"+custom+"\n🎇 🎆 🎇";
    const result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages",{method:"POST",body:JSON.stringify({text})});
    if(result.message&&String(state.currentRoom)===roomId)appendMessage(result.message);
    closeModal();
    toast("Fireworks Wish sent!");
  }catch(error){
    button.disabled=false;
    button.textContent="🎆 Send Fireworks Wish";
    toast(error.message||"Could not send the Fireworks Wish.");
  }
},true);


/* ---------------- ROOMS ---------------- */

/* Defensive room-list cleanup: never display the retired age-split defaults, even if an older server response is cached. */
function sanitizeRoomList(input) {
  // Preserve canonical chat rooms and their server flags for automatic login routing.
  return (Array.isArray(input) ? input : []).filter(Boolean).map(room => ({...room}));
}

function maleficentUserAge(user=state.user) {
  const raw=user?.birthDate||user?.dateOfBirth||user?.birth_date||"";
  if(!raw)return null;
  const birth=new Date(String(raw).slice(0,10)+"T00:00:00");
  if(Number.isNaN(birth.getTime()))return null;
  const today=new Date();
  let age=today.getFullYear()-birth.getFullYear();
  if(today.getMonth()<birth.getMonth()||(today.getMonth()===birth.getMonth()&&today.getDate()<birth.getDate()))age--;
  return age>=0&&age<=120?age:null;
}
function isMaleficentStaff(user=state.user) {
  return ["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(user?.rank));
}
function roomForMainChat() {
  const rooms=state.rooms||[];
  const room=rooms.find(item=>/^(main chat|main room)$/i.test(String(item.name||"").replace("🏠","").trim()))
    ||rooms.find(item=>item.isDefault||item.isMain||item.isSystem||String(item.type||"").toLowerCase()==="main")
    ||rooms.find(item=>/^teen chat$/i.test(String(item.name||"").replace("🏠","").trim()));
  if(!room)throw new Error("No Main Chat room exists. Rooms returned: "+rooms.map(item=>String(item.name||"(unnamed)")).join(", "));
  return room;
}
function roomForAgeRouting() {
  const staff=isMaleficentStaff();
  const age=maleficentUserAge();
  if(!staff&&age===null)throw new Error("Your date of birth is unavailable. Please update your account details before choosing an age-based chat.");
  const targetName=staff||age<=19?"Teen Chat":"Adult Chat";
  const room=(state.rooms||[]).find(item=>String(item?.name||"").replace("🏠","").trim().toLowerCase()===targetName.toLowerCase());
  if(!room)throw new Error(targetName+" could not be found. Please ask staff to check the room setup.");
  return room;
}
async function goToMainRoomFromRoomRefresh() {
  const button = mcGetById("refreshRoomsBtn");
  if (button) button.disabled = true;
  try {
    await loadRooms();
    const targetRoom=roomForAgeRouting();
    const joined=await joinRoom(targetRoom.id);
    if(joined===false)return;
  } catch (error) {
    console.warn("Could not navigate to the age-appropriate chat:",error?.message||error);
    toast("Could not open the correct chat: "+String(error?.message||error));
  } finally {
    if (button) button.disabled = false;
  }
}

async function loadRooms() {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let roomAccess=null;
      try{roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");}catch{}
      const data = await api("/api/rooms",{headers:roomAccess?.joinToken?{"x-room-join-token":roomAccess.joinToken}:{}});
      state.rooms = sanitizeRoomList(data.rooms);
      const invite=roomInviteFromHash();
      if(invite?.roomId&&invite.inviteToken){
        try{
          const resolved=await api("/api/rooms/invites/resolve",{method:"POST",body:JSON.stringify({roomId:invite.roomId,inviteToken:invite.inviteToken})});
          if(resolved.room)state.rooms=sanitizeRoomList([...state.rooms.filter(room=>String(room.id)!==String(resolved.room.id)),resolved.room]);
        }catch(error){lastError=error;}
      }
      // The room endpoint is the source of truth; always display all available rooms on initial load.
      if (state.rooms.length) {
        state.roomListMode = "all";
        break;
      }
      const boot = await api("/api/bootstrap");
      if (Array.isArray(boot.rooms) && boot.rooms.length) {
        state.rooms = sanitizeRoomList(boot.rooms);
        break;
      }
    } catch (e) {
      lastError = e;
      try {
        const boot = await api("/api/bootstrap");
        state.rooms = sanitizeRoomList(boot.rooms);
        if (state.rooms.length) break;
      } catch (_) {}
    }
    if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 500));
  }
  renderRooms();
  renderSidebarRoomList();
  renderRoomQuickNav();
  if (!state.rooms.length && lastError) toast("Rooms could not load: " + lastError.message);
  requestAnimationFrame(()=>{renderRooms();renderSidebarRoomList();renderRoomQuickNav();});
  if (!state.rooms.length) {
    setTimeout(async()=>{try{const retry=await api("/api/rooms");if(Array.isArray(retry.rooms)&&retry.rooms.length){state.rooms=sanitizeRoomList(retry.rooms);state.roomListMode="all";renderRooms();}}catch(e){console.warn("Room list retry failed:",e.message)}},1500);
  }
}

function joinedRoomIds(){
  try{return new Set(JSON.parse(safeStorage.getItem("mc_my_rooms_"+(state.user?.id||"guest"))||"[]").map(String));}catch{return new Set();}
}
function roomVisitTimes(){
  try{return JSON.parse(safeStorage.getItem("mc_room_visit_times_"+(state.user?.id||"guest"))||"{}")||{};}catch{return {};}
}
function rememberMyRoom(id){
  const key=String(id),userKey=state.user?.id||"guest";
  const ids=joinedRoomIds();ids.add(key);safeStorage.setItem("mc_my_rooms_"+userKey,JSON.stringify([...ids]));
  safeStorage.setItem("mc_last_room_"+userKey,key);
  const visits=roomVisitTimes();visits[key]=Date.now();
  const trimmed=Object.fromEntries(Object.entries(visits).sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,80));
  safeStorage.setItem("mc_room_visit_times_"+userKey,JSON.stringify(trimmed));
}
function sortRoomsForNavigation(input){
  const visits=roomVisitTimes();
  return (Array.isArray(input)?input:[]).map((room,index)=>({room,index})).sort((a,b)=>{
    const pinned=Number(!!b.room.pinned)-Number(!!a.room.pinned);
    if(pinned)return pinned;
    const occupancy=Number(b.room.onlineCount||0)-Number(a.room.onlineCount||0);
    if(occupancy)return occupancy;
    const recent=Number(visits[String(b.room.id)]||0)-Number(visits[String(a.room.id)]||0);
    if(recent)return recent;
    return a.index-b.index;
  }).map(item=>item.room);
}
function isParallelSplitRoom(room){return !!(room&&(room.splitParentId!=null||String(room.category||"").toLowerCase()==="parallel"||String(room.name||"").trim().startsWith("⧉")));}

function renderRooms() {
  const search=((mcGetById('roomSearch')?.value)||'').trim().toLowerCase();
  const visited=joinedRoomIds();
  const normalizedRoomRank=rankSystem.normalize(state.user?.rank);
  const canManagePins=["COOWNER","OWNER","DEVELOPER"].includes(normalizedRoomRank);
  const allRooms=sortRoomsForNavigation((Array.isArray(state.rooms)?state.rooms:[]).filter(room=>!isParallelSplitRoom(room)));
  const canViewHiddenRooms=["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank));
  const hiddenRooms=allRooms.filter(room=>room.public===false);
  const hiddenToggle=mcGetById("hiddenRoomsToggle");
  if(hiddenToggle){
    hiddenToggle.classList.remove("hidden");
    hiddenToggle.textContent=canViewHiddenRooms
      ?(state.showHiddenRoomsOnly?"← All rooms · "+hiddenRooms.length+" hidden":"🔒 Hidden rooms · "+hiddenRooms.length)
      :"♛ Secret rooms";
    hiddenToggle.setAttribute("aria-pressed",canViewHiddenRooms&&state.showHiddenRoomsOnly?"true":"false");
    hiddenToggle.setAttribute("aria-expanded",!canViewHiddenRooms&&!mcGetById("mcRoomAccess")?.classList.contains("hidden")?"true":"false");
  }
  const baseRooms=allRooms.filter(room=>{
    if(canViewHiddenRooms&&state.showHiddenRoomsOnly&&room.public!==false)return false;
    const hay=[room.name,room.description,room.category].join(" ").toLowerCase();
    return !search||hay.includes(search);
  });
  const isPinned=room=>!!room.pinned;
  const pinned=baseRooms.filter(isPinned);
  let directory=baseRooms.slice();
  const filter=state.roomListMode||"all";
  if(filter==="active")directory=directory.filter(room=>Number(room.onlineCount||0)>0);
  if(filter==="mine")directory=directory.filter(room=>visited.has(String(room.id)));
  const renderCard=room=>{
    const locked=room.locked??!!room.passwordHash;
    const count=Number(room.onlineCount||0);
    const roomNameKey=String(room.name||"").trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");
    const roomIdKey=String(room.id||"").trim().toLowerCase();
    const isProtectedMainRoom=!!(room.isDefault||room.isMain||room.isSystem||room.protected||String(room.type||"").toLowerCase()==="main"||roomNameKey==="main"||roomNameKey==="main room"||roomIdKey==="main"||roomIdKey==="main-room"||roomIdKey==="main_room");
    const canManage=!isProtectedMainRoom&&(canFeature("edit_room")||canFeature("delete_room")||room.ownerId===state.user?.id);
    return `
      <article class="room room-list-card discover-room-card ${isProtectedMainRoom?'protected-main-room':''} ${room.public===false?'secret-society':''} ${state.currentRoom===room.id?'selected':''}">
        <button class="room-open discover-room-open" onclick="joinRoom('${esc(room.id)}')">
          <span class="room-main discover-room-main">
            <span class="room-title-row"><span class="discover-room-picture">${room.banner?`<img src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")}</span><strong>${esc(room.name)}</strong>${room.public===false?'<span class="room-lock secret-society-label">♛ Private</span>':''}${locked?'<span class="room-lock">🔒</span>':''}</span>
            <span class="room-desc">${esc(room.description||"Community conversation")}</span>
            <span class="room-card-bottom"><span class="room-presence"><i></i>${count} members online</span><span class="room-join-label">Join <b>→</b></span></span>
          </span>
        </button>
        <button class="room-card-gear" type="button" title="Quick room actions" aria-label="Show pin, delete and edit actions for ${esc(room.name)}" aria-expanded="false" onclick="event.stopPropagation();openRoomCardOptions('${esc(room.id)}',this)">⚙️</button>
        <div class="room-card-actions hidden" data-room-card-actions>
          ${canRoomCardPin(room)?'<button type="button" class="room-card-action" title="'+(room.pinned?'Unpin room':'Pin room')+'" aria-label="'+(room.pinned?'Unpin room':'Pin room')+'" onclick="event.stopPropagation();toggleRoomPinById(\''+esc(room.id)+'\')">'+(room.pinned?'📌':'📍')+'</button>':''}
          ${canFeature("delete_room")?'<button type="button" class="room-card-action" title="Delete room" aria-label="Delete room" onclick="event.stopPropagation();deleteRoomById(\''+esc(room.id)+'\')">🗑️</button>':''}
          ${canEditRoomFromMenu(room)?'<button type="button" class="room-card-action" title="Edit room" aria-label="Edit room" onclick="event.stopPropagation();editRoomById(\''+esc(room.id)+'\')">✏️</button>':''}
        </div>
      </article>`;
  };
  const pinnedRoot=mcGetById("pinnedRooms");
  if(pinnedRoot)pinnedRoot.innerHTML=pinned.map(renderCard).join("");
  const pinnedSection=mcGetById("roomsPinnedSection");
  if(pinnedSection)pinnedSection.classList.toggle("hidden",pinned.length===0);
  const pinnedCount=mcGetById("pinnedRoomCount");
  if(pinnedCount)pinnedCount.textContent=pinned.length+" "+(pinned.length===1?"room":"rooms");
  const roomsRoot=mcGetById("rooms");
  if(roomsRoot)roomsRoot.innerHTML=directory.map(renderCard).join("")||(
    search?'<div class="room-empty"><b>No matching rooms</b><span>Try a different search.</span></div>':
    filter==="mine"?'<div class="room-empty"><b>No rooms in My rooms yet</b><span>Join a room to keep it in this list.</span></div>':
    filter==="active"?'<div class="room-empty"><b>No active rooms right now</b><span>Check All rooms to discover a conversation.</span></div>':
    '<div class="room-empty"><b>No other rooms available</b><span>New community rooms will appear here.</span></div>'
  );
  const allCount=mcGetById("allRoomCount");
  if(allCount)allCount.textContent=directory.length+" "+(directory.length===1?"room":"rooms");
  document.querySelectorAll("[data-room-filter]").forEach(button=>{
    const active=button.dataset.roomFilter===filter;
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
  });
  renderRoomQuickNav();
}
window.setDiscoverRoomFilter=function(mode){
  state.roomListMode=["all","active","mine"].includes(mode)?mode:"all";
  renderRooms();
};

window.refreshDiscoverRooms=async function(){
  const button=mcGetById("mcRoomRefresh");
  if(button?.disabled)return;
  const currentFilter=state.roomListMode||"all";
  if(button){button.disabled=true;button.classList.add("is-refreshing");button.setAttribute("aria-busy","true");}
  try{
    await loadRooms();
    state.roomListMode=currentFilter;
    renderRooms();
    if(button)button.title="Rooms refreshed";
  }catch(error){
    toast("Could not refresh rooms: "+(error?.message||"Please try again."));
  }finally{
    if(button){button.disabled=false;button.classList.remove("is-refreshing");button.removeAttribute("aria-busy");}
  }
};

window.__mcRoomJoinTokens=window.__mcRoomJoinTokens||{};
let lastResolvedRoomCode="";
async function resolveSecretRoomCode(rawValue){
  const digits=String(rawValue||"").replace(/\D/g,"");
  const feedback=mcGetById("roomCodeFeedback");
  if(digits.length!==10||digits===lastResolvedRoomCode)return;
  lastResolvedRoomCode=digits;
  if(feedback)feedback.textContent="Checking room code…";
  try{
    const result=await api("/api/rooms/code/resolve",{method:"POST",body:JSON.stringify({code:digits})});
    if(!result?.room?.id||!result.joinToken)throw new Error("The server did not return room access.");
    const room={...result.room};
    window.__mcRoomJoinTokens[String(room.id)]=String(result.joinToken);
    state.rooms=[...(state.rooms||[]).filter(item=>String(item.id)!==String(room.id)),room];
    if(mcGetById("roomSearch"))mcGetById("roomSearch").value="";
    if(feedback)feedback.textContent="Found: "+String(room.name||"Secret room")+" · shown below";
    renderRooms();
    toast("Room found. Tap it in the room list to enter.");
  }catch(error){
    if(feedback)feedback.textContent=error.message||"No room found for that code.";
    toast(error.message||"No room found for that code.");
    lastResolvedRoomCode="";
  }
}
function handleRoomCodeInput(input){
  const digits=String(input.value||"").replace(/\D/g,"").slice(0,10);
  input.value=digits.length>5?digits.slice(0,5)+" "+digits.slice(5):digits;
  const feedback=mcGetById("roomCodeFeedback");
  if(feedback)feedback.textContent=digits.length===10?"Checking code…":"Enter the 10-digit room code";
  if(digits.length<10)lastResolvedRoomCode="";
  if(digits.length===10)resolveSecretRoomCode(digits);
}

function toggleHiddenRoomsView(){
  if(!["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)))return;
  state.showHiddenRoomsOnly=!state.showHiddenRoomsOnly;
  if(mcGetById("roomSearch"))mcGetById("roomSearch").value="";
  renderRooms();
}
function toggleRoomAccess(){
  const isPrivileged=["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank));
  if(isPrivileged){toggleHiddenRoomsView();return;}
  const panel=mcGetById("mcRoomAccess");
  const button=mcGetById("hiddenRoomsToggle");
  if(!panel)return;
  panel.classList.toggle("hidden");
  if(button){
    const expanded=!panel.classList.contains("hidden");
    button.setAttribute("aria-expanded",expanded?"true":"false");
    button.setAttribute("aria-pressed",expanded?"true":"false");
    if(expanded) mcGetById("roomCodeSearch")?.focus();
  }
}
window.toggleHiddenRoomsView=toggleHiddenRoomsView;
window.toggleRoomAccess=toggleRoomAccess;

function renderRoomQuickNav() {
  const nav = mcGetById('roomQuickNav');
  if (!nav) return;
  const rooms = sortRoomsForNavigation((Array.isArray(state.rooms) ? state.rooms : []).filter(room=>!isParallelSplitRoom(room)));
  if (!rooms.length) {
    nav.innerHTML = '<span class="room-quick-empty">Loading rooms…</span>';
    return;
  }
  nav.innerHTML = rooms.map(room => {
    const id = String(room.id);
    const selected = String(state.currentRoom || '') === id;
    return `<button type="button" class="room-quick-chip ${selected ? 'active' : ''}" data-quick-room-id="${esc(id)}" aria-current="${selected ? 'page' : 'false'}"><span class="room-quick-picture">${room.banner?`<img src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")}</span><span>${esc(room.name || 'Room')}</span>${room.public===false || room.locked || room.passwordHash ? '<span class="room-quick-lock">🔒</span>' : ''}</button>`;
  }).join('');
  nav.querySelectorAll('[data-quick-room-id]').forEach(button => {
    button.addEventListener('click', () => joinRoom(String(button.dataset.quickRoomId)));
  });
}
function editRoomById(id){ state.currentRoom=id; editRoom(); }
async function deleteRoomById(id){
  if(!confirm("Delete this room? This removes its messages too."))return;
  try{
    await api(`/api/rooms/${encodeURIComponent(id)}`,{method:"DELETE"});
    if(state.currentRoom===id){
      if(state.socket)state.socket.emit("leave-room",id);
      state.currentRoom=null;
      mcGetById("viewRooms")?.classList.remove("chatting");
      mcGetById("chatWrap").classList.add("hidden");
    }
    await loadRooms(); renderRooms(); toast("Room deleted.");
  }catch(e){toast(e.message)}
}

mcGetById("roomSearch").oninput = renderRooms;
mcGetById("roomCodeSearch")?.addEventListener("input",event=>handleRoomCodeInput(event.currentTarget));

async function loadRoomAnnouncements(roomId){
  try{
    const r=await api(`/api/rooms/${encodeURIComponent(roomId)}/announcements`);
    const items=r.announcements||[];
    const el=mcGetById("announcement");
    if(!items.length){el.classList.add("hidden");el.replaceChildren();return;}
    el.classList.remove("hidden");
    const canDelete=can("ELITE");
    el.innerHTML=`<div class="room-announcement-feed"><b>📢 Room announcements</b>${items.map(n=>`<div class="room-announcement-item"><div class="room-announcement-message">${formatMentions(n.text)}</div>${canDelete?`<button type="button" class="mini danger announcement-delete" data-announcement="${esc(n.id)}">🗑 Delete</button>`:''}</div>`).join('')}</div>`;
    el.querySelectorAll(".announcement-delete").forEach(button=>button.onclick=async()=>{
      if(!confirm("Delete this announcement?"))return;
      try{
        await api(`/api/rooms/${encodeURIComponent(roomId)}/announcements/${encodeURIComponent(button.dataset.announcement)}`,{method:"DELETE"});
        toast("Announcement deleted.");
        await loadRoomAnnouncements(roomId);
      }catch(error){toast(error.message||"Could not delete announcement.");}
    });
  }catch(error){console.warn("Room announcements could not be loaded:",error);}
}
function roomInviteFromHash(){
  try{
    const params=new URLSearchParams(String(location.hash||"").replace(/^#/,""));
    const roomId=String(params.get("room")||"").trim();
    return roomId?{roomId,inviteToken:String(params.get("invite")||"")}:null;
  }catch{return null;}
}
function postRoomAnnouncementForRoom(roomId){
  const announcementRank=rankSystem.normalize(state.user?.rank);
  if((rankOrder[announcementRank]??-1)<(rankOrder.ELITE??7)){toast("Posting room announcements requires Elite or higher.");return;}
  const text=prompt("Share an announcement in this room:","");
  if(!text?.trim())return;
  api(`/api/rooms/${encodeURIComponent(roomId)}/announcements`,{method:"POST",body:JSON.stringify({text:text.trim()})})
    .then(()=>{toast("Room announcement shared.");loadRoomAnnouncements(roomId);})
    .catch(error=>toast(error.message||"Could not post an announcement."));
}
function postRoomAnnouncement(){
  const announcementRank=rankSystem.normalize(state.user?.rank);
  if((rankOrder[announcementRank]??-1)<(rankOrder.ELITE??7)){toast("Posting room announcements requires Commissor or higher.");return;}
  if(!state.currentRoom){toast("Join a room before posting an announcement.");return;}
  const text=prompt("Share an announcement in this room:","");
  if(!text?.trim())return;
  api(`/api/rooms/${encodeURIComponent(state.currentRoom)}/announcements`,{method:"POST",body:JSON.stringify({text:text.trim()})})
    .then(()=>{toast("Room announcement shared.");loadRoomAnnouncements(state.currentRoom);})
    .catch(error=>toast(error.message||"Could not post announcement."));
}
window.canPostRoomAnnouncement=()=>can("ELITE");

async function joinRoom(id, options = {}) {
  const room =
    state.rooms.find(r => String(r.id) === String(id));

  if (!room) return false;
  id=String(room.id);
  try {
    let password = "";

    const locked =
      room.locked ??
      !!room.passwordHash;

    if (locked) {
      password =
        prompt("Room password:") || "";
    }

    const roomInvite=roomInviteFromHash();
    const access=await api(`/api/rooms/${id}/join`, {
      method: "POST",
      body: JSON.stringify({ password,joinToken:window.__mcRoomJoinTokens?.[id]||"",inviteToken:roomInvite?.roomId===id?roomInvite.inviteToken:"" })
    });

    safeStorage.setItem('mc_room_join',JSON.stringify({roomId:String(id),joinToken:access.joinToken}));
    window.__mcRoomJoinTokens=window.__mcRoomJoinTokens||{};window.__mcRoomJoinTokens[String(id)]=access.joinToken;
    if(roomInvite?.roomId===id)history.replaceState(null,"",location.pathname+location.search);

    if (
      state.currentRoom &&
      state.socket
    ) {
      state.socket.emit(
        "leave-room",
        state.currentRoom
      );
    }

    const staffInfo=await api(`/api/rooms/${encodeURIComponent(id)}/staff`).catch(()=>({myRole:'USER'}));
    state.currentRoom = id;
    const activeRoomTheme=state.rooms.find(r=>String(r.id)===String(id));applyRoomTheme();
    state.currentRoomRole=staffInfo.myRole||'USER';
    rememberMyRoom(id);

    // Joining over HTTP can finish before socket authentication; authenticate
    // again here so the room join cannot be silently ignored during login.
    if(state.socket?.connected){
      const roomSocket=state.socket;
      const socketJoined=await authenticateSocketAndJoinRoom(roomSocket,false).catch(error=>{console.warn("Room socket join failed:",error?.message||error);return false;});
      if(!socketJoined)console.warn("Room socket subscription was not confirmed; reconnect recovery will retry.");
    }

    mcGetById("chatWrap").classList.remove("hidden");
    mcGetById("viewRooms").classList.remove("hidden");
    document.querySelectorAll(".view").forEach(view=>{if(view.id!=="viewRooms")view.classList.add("hidden");});
    mcGetById("viewRooms").classList.add("chatting");
    mcGetById("viewRooms").classList.toggle("main-room-chat",!!(room.isDefault||/^(main room|teen chat)$/i.test(String(room.name||"").trim())));

    const displayRoomName=room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim())?"Main Chat":String(room.name||"");
    mcGetById("roomName").innerHTML = `${room.banner?`<img class="room-title-picture" src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")} <span>${esc(displayRoomName)}</span>`;

    mcGetById("roomDesc").textContent =
      room.description || "";

    mcGetById("announcement").textContent = room.announcement || "";
    mcGetById("announcement").classList.toggle("hidden", !room.announcement);
    await loadRoomAnnouncements(id);

   const data =
  await api(`/api/rooms/${id}/messages`);

state.messages = data.messages || [];

mcGetById("messages").innerHTML =
  state.messages
    .map(messageHTML)
    .join("");

    mcGetById("messages").scrollTop =
      mcGetById("messages").scrollHeight;

    renderOnline();
    renderRooms();
    // Reconcile against the server immediately after the room UI is ready;
    // do not rely solely on a Socket.IO event that may have raced the join.
    // The confirmed Socket.IO room subscription now receives new messages live.
    return true;
  } catch (error) {
    if(!options.silent)toast(error.message);
    else console.warn("Automatic room join attempt failed:",error?.message||error);
    return false;
  }
}

let onlinePanelTab="online";
let onlinePanelCache=[];

function statusEmoji(status){
  const icons={"Online":"🟢","Available":"🟢","Away":"🕒","Busy":"⛔","Do Not Disturb":"⛔","Working":"⚙️","Happy":"😊","Sad":"😔","Angry":"🔥","Listening to music":"🎧","Birthday":"🎂","Friendly":"💬","Watching video":"▶️","Eating":"🍜","Gaming":"🎮"};
  return icons[String(status||"Online")]||"💬";
}
function moodEmoji(value){const s=String(value||'').toLowerCase();const map=[['happy','😊'],['chill','😌'],['loved','🥰'],['energetic','⚡'],['listening','🎧'],['gaming','🎮'],['quiet','🌙'],['focused','🧠'],['break','☕'],['sleepy','🥱'],['magical','✨'],['disturb','🚫'],['birthday','🎂']];return map.find(([k])=>s.includes(k))?.[1]||'☻';}
function isStaffUser(user){
  return ["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(user?.rank));
}

let onlineSortMode="online-rank";

async function renderOnline(tab=onlinePanelTab,searchQuery=""){
  onlinePanelTab=tab;
  try{
    const data=await api("/api/users");
    onlinePanelCache=data.users||[];
    // Room roles are only badges in the user list; global ranks remain the
    // authority for message headers and the rest of the site.
    let roomRoleByUser={};
    if(state.currentRoom){
      try{
        const roomStaff=await api(`/api/rooms/${encodeURIComponent(state.currentRoom)}/staff`);
        for(const item of (roomStaff.staff||[])){
          if(item.user?.id) roomRoleByUser[String(item.user.id)]=item.role;
        }
      }catch{}
    }
    const roomRoleIcon={ROOM_MODERATOR:"🛡️",ROOM_ADMIN:"👑",ROOM_OWNER:"🎩"};
    const roomRoleLabel={ROOM_MODERATOR:"Room Moderator",ROOM_ADMIN:"Room Admin",ROOM_OWNER:"Room Owner"};
    const online=onlinePanelCache.filter(u=>u.online&&!u.invisible);
    const friendsData=await api("/api/friends").catch(()=>({users:[]}));
    const friendIds=new Set((friendsData.users||[]).map(u=>u.id));
    const offline=onlinePanelCache.filter(u=>!u.online&&!u.invisible);
    let list=[];
    let title="Online";

    if(tab==="all"){ list=onlinePanelCache; title="All users"; }
    else if(tab==="offline"){ list=offline; title="Offline users"; }
    else if(tab==="staff"){ list=onlinePanelCache.filter(isStaffUser); title="Site staff"; }
    else if(tab==="roomstaff"){list=onlinePanelCache.filter(u=>!!roomRoleByUser[String(u.id)]);title="Room staff";}
    else if(tab==="recent"){list=[...onlinePanelCache].filter(u=>u.lastActive).sort((a,b)=>Number(b.lastActive)-Number(a.lastActive)).slice(0,30);title="Recently active";}
    else if(tab==="friends"){ list=onlinePanelCache.filter(u=>friendIds.has(u.id)); title="Friends"; }
    else { list=online; title="Online"; }

    if(onlineSortMode==="global-rank")list.sort((a,b)=>(rankOrder[b.rank]??-1)-(rankOrder[a.rank]??-1)||a.username.localeCompare(b.username));
    else if(onlineSortMode==="room-rank")list.sort((a,b)=>(({ROOM_ADMIN:3,ROOM_MODERATOR:2,ROOM_OWNER:4}[roomRoleByUser[String(b.id)]||"USER"]||0)-({ROOM_ADMIN:3,ROOM_MODERATOR:2,ROOM_OWNER:4}[roomRoleByUser[String(a.id)]||"USER"]||0))||a.username.localeCompare(b.username));
    else if(onlineSortMode==="recent")list.sort((a,b)=>Number(b.lastActive||0)-Number(a.lastActive||0));
    else list.sort((a,b)=>(Number(b.online)-Number(a.online))||((rankOrder[b.rank]??-1)-(rankOrder[a.rank]??-1))||a.username.localeCompare(b.username));

    const count=online.length;
    mcGetById("onlinePanelTitle").innerHTML=`${esc(title)} <span class="online-badge">${count}</span>`;
    mcGetById("onlineUsers").innerHTML=`<div class="online-user-grid">${list.map(user=>`
      <div class="online-user ${String(user.id)===String(state.user?.id)?"is-current-user ":""}${user.online?'is-online':'is-offline'}" onclick="openQuickUserCard('${esc(user.id)}')">
        ${avatar(user)}${String(user.id)===String(state.user?.id) ? "" : '<span class="user-mood-indicator" title="'+esc(user.mood||user.customStatus|| (user.online?'Online':'Away'))+'">'+(user.mood?moodEmoji(user.mood):statusEmoji(user.customStatus|| (user.online?'Online':'Away'))) + '</span>'}
        <div class="online-user-copy">
          <div class="online-user-heading">
            <b class="mc-username-effect-target mc-name-color-target" data-username="${esc(user.username)}" data-name-color="${esc(user.profileColor||user.settings?.usernameColor||'')}" data-name-gradient="${esc(user.settings?.usernameColorGradient||'')}" data-name-animation="${esc(user.settings?.usernameColorEffect||'none')}" data-color-effect="${esc(user.settings?.usernameColorEffect||'none')}" data-mc-effect="${esc(user.settings?.usernameDecorationEffect||'')}" data-decoration-effect="${esc(user.settings?.usernameDecorationEffect||'')}" data-user-id="${esc(user.id)}" style="color:${esc(user.profileColor||user.settings?.usernameColor||'')}">${esc(user.displayName||user.username)}${nameStickerAccessory(user)}</b>
          </div>
          <small class="mc-username-handle" data-user-id="${esc(user.id)}">@${esc(user.username)} ${invisibleDot(user)} ${moderationStatusTags(user)}${user.invisible?"":" · "+(user.customStatus||(user.online?"Available":"Away"))}</small>
        </div>
        ${rankBadgeIcon(user.rank)}
        
      </div>
    `).join("") || `<div class="online-empty"><div>${tab==="staff"?"🛡️":tab==="friends"?"💜":"👥"}</div><b>No users here</b><span>Try another tab.</span></div>`}</div>`;
    const sortSelect=mcGetById("onlineSortMode");if(sortSelect){sortSelect.value=onlineSortMode;sortSelect.onchange=()=>{onlineSortMode=sortSelect.value;renderOnline(onlinePanelTab);};}
    const statusToggle=mcGetById("myStatusToggle"),statusOptions=mcGetById("myStatusOptions");
    const statusChoices=[["Online","🟢"],["Away","🕒"],["Busy","⛔"],["Working","⚙️"],["Happy","😊"],["Sad","😔"],["Angry","🔥"],["Listening to music","🎧"],["Birthday","🎂"],["Friendly","💬"],["Watching video","▶️"],["Eating","🍜"],["Gaming","🎮"]];
    if(statusToggle&&statusOptions){
      const current=state.user?.customStatus||"Online";statusToggle.querySelector("#myStatusGlyph").textContent=statusEmoji(current);statusToggle.querySelector("#myStatusLabel").textContent=current;
      statusOptions.innerHTML=statusChoices.map(([label,emoji])=>'<button type="button" class="my-status-option" role="menuitem" data-status="'+esc(label)+'" onclick="chooseMyStatus(\''+esc(label)+'\',event)"><span>'+emoji+'</span>'+esc(label)+'</button>').join("");
      // Status clicks are handled once at document capture level so the parent
      // online-user card cannot swallow taps on the picker or its options.
      statusToggle.setAttribute("aria-controls","myStatusOptions");
      statusOptions.setAttribute("aria-label","Choose your status");
    }

    mcGetById("onlineCount").textContent=`${count} online`;
    document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(b=>b.classList.toggle("active",b.dataset.onlineTab===onlinePanelTab));
  }catch{}
}

function openOnlinePanelMenu(){
  modal(`<h2>People panel</h2><p class="muted">Switch between online users, offline users, everyone, staff, room staff, recently active users and friends.</p><div class="toolbar"><button class="mini" onclick="renderOnline('online');closeModal()">Online</button><button class="mini" onclick="renderOnline('offline');closeModal()">Offline</button><button class="mini" onclick="renderOnline('all');closeModal()">All users</button><button class="mini" onclick="renderOnline('staff');closeModal()">Staff</button><button class="mini" onclick="renderOnline('recent');closeModal()">Recently active</button><button class="mini" onclick="renderOnline('friends');closeModal()">Friends</button><button class="mini" onclick="renderOnline('roomstaff');closeModal()">Room staff</button></div>`);
}


function returnToMainRoomAfterPanelClose(){
  // Closing a navigation-side panel should reveal the room that is already
  // joined, not leave the app on the non-rendering "users" view.
  if(!state.user||!state.currentRoom)return;
  state.view="rooms";
  document.querySelectorAll(".nav[data-view]").forEach(button=>
    button.classList.toggle("active",button.dataset.view==="rooms")
  );
  document.querySelectorAll(".view").forEach(view=>{
    if(view.id==="viewRooms")view.classList.remove("hidden");
    else view.classList.add("hidden");
  });
  mcGetById("chatWrap")?.classList.remove("hidden");
  mcGetById("onlinePanel")?.classList.remove("mobile-open");
}

mcGetById("openOnlinePanel")?.addEventListener("click",()=>{
  const panel=mcGetById("onlinePanel");
  if(!panel)return;
  panel.classList.toggle("mobile-open");
  if(panel.classList.contains("mobile-open"))renderOnline();
});

document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(btn=>{
  btn.addEventListener("click",()=>renderOnline(btn.dataset.onlineTab));
});

/* ---------------- MESSAGES ---------------- */

function formatMentions(text){
  const raw=esc(text||'');
  return raw.replace(/(^|\s)@([A-Za-z0-9_]{3,24})/g,(m,p,n)=>{
    const known=[...(state.mentionUsers||[]),{username:'Aurora'},{username:'Stefan'}].some(u=>u.username.toLowerCase()===n.toLowerCase());
    return known ? `${p}<span class="mention-blue">@${n}</span>` : m;
  });
}


function imageMediaPreviewHTML(url,alt="Image",className=""){
 const safe=esc(url),label=esc(alt);
 return '<div class="mc-image-preview '+esc(className)+'"><img class="mc-preview-image" src="'+safe+'" alt="'+label+'" loading="lazy" data-mc-image-view="1"></div>';
}
function openMCImageViewer(src,alt="Image"){
 if(!src)return;
 document.querySelector(".mc-image-viewer")?.remove();
 const viewer=document.createElement("div");viewer.className="mc-image-viewer";viewer.setAttribute("role","dialog");viewer.setAttribute("aria-modal","true");viewer.setAttribute("aria-label","Image viewer");
 const image=document.createElement("img");image.src=src;image.alt=alt;image.className="mc-image-viewer-image";
 const close=document.createElement("button");close.type="button";close.className="mc-image-viewer-icon mc-image-viewer-close";close.setAttribute("aria-label","Close image");close.title="Close";close.textContent="✕";
 const download=document.createElement("button");download.type="button";download.className="mc-image-viewer-icon mc-image-viewer-download";download.setAttribute("aria-label","Download image");download.title="Download image";download.textContent="⬇";
 download.addEventListener("click",async event=>{event.stopPropagation();download.disabled=true;download.textContent="…";try{const response=await fetch(src,{credentials:"same-origin"});if(!response.ok)throw new Error("Download failed");const blob=await response.blob();const objectUrl=URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;const extension=(blob.type.split("/")[1]||"jpg").replace(/[^a-z0-9]/gi,"");link.download="maleficent-chat-image."+extension;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),1500);}catch(error){const fallback=document.createElement("a");fallback.href=src;fallback.download="maleficent-chat-image";fallback.target="_blank";fallback.rel="noopener";fallback.click();}finally{download.disabled=false;download.textContent="⬇";}});

 viewer.append(image,close,download);document.body.appendChild(viewer);
 const dismiss=()=>{viewer.remove();document.removeEventListener("keydown",onKey);};
 const onKey=e=>{if(e.key==="Escape")dismiss();};
 close.addEventListener("click",dismiss);viewer.addEventListener("click",e=>{if(e.target===viewer)dismiss();});document.addEventListener("keydown",onKey);
}
// Capture image taps before message-level handlers (reply/menu) can intercept them.
document.addEventListener("click",event=>{
 const image=event.target instanceof Element?event.target.closest("[data-mc-image-view]"):null;
 if(!image)return;
 event.preventDefault();event.stopPropagation();
 openMCImageViewer(image.currentSrc||image.src,image.alt||"Image");
},true);
document.addEventListener("keydown",event=>{
 if(event.key!=="Enter"&&event.key!==" ")return;
 const image=event.target instanceof Element?event.target.closest("[data-mc-image-view]"):null;
 if(!image)return;
 event.preventDefault();event.stopPropagation();
 openMCImageViewer(image.currentSrc||image.src,image.alt||"Image");
},true);

function youtubePreviewHTML(videoId, title="YouTube video") {
  const id=String(videoId||"");
  if(!/^[A-Za-z0-9_-]{11}$/.test(id)) return "";
  const label=String(title||"YouTube video").slice(0,180);
  return '<div class="youtube-message"><button class="youtube-preview" type="button" data-video-id="' + id + '" data-title="' + esc(label) + '" onclick="playYouTubeMessage(this)" aria-label="Play YouTube video: ' + esc(label) + '"><img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy"><span class="youtube-play-icon" aria-hidden="true">▶</span><span class="youtube-preview-label">' + esc(label) + '</span></button></div>';
}
function playYouTubeMessage(button) {
  const videoId=String(button?.dataset?.videoId||"");
  if(!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return;
  const wrapper=button.closest(".youtube-message");
  if(!wrapper) return;
  const frame=document.createElement("iframe");
  frame.src="https://www.youtube-nocookie.com/embed/"+videoId+"?autoplay=1&rel=0";
  frame.title=String(button.dataset.title||"YouTube video");
  frame.loading="lazy";
  frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  frame.referrerPolicy="strict-origin-when-cross-origin";
  frame.allowFullscreen=true;
  wrapper.replaceChildren(frame);
}
async function translateMessageText(messageId,scope){
  const isDM=scope==="dm", safeId=String(messageId);
  const allMessages=Array.from(document.querySelectorAll(isDM?".msg.dm-msg":".msg"));
  const messageEl=allMessages.find(el=>String(isDM?el.dataset.dmid:el.dataset.mid)===safeId);
  if(!messageEl)return;
  let target=messageEl.querySelector(".message-translation");
  if(!target){target=document.createElement("div");target.className="message-translation hidden";messageEl.querySelector(".msg-body")?.appendChild(target);}
  if(target.dataset.translated==="true"){target.classList.toggle("hidden");return;}
  const source=(isDM?(state.dmMessages||[]):(state.messages||[])).find(m=>String(m.id)===safeId);
  const original=String(source?.text||"").trim(); if(!original){toast("This message has no text to translate.");return;}
  target.textContent="Translating…";target.classList.remove("hidden");
  try{const result=await api("/api/translate",{method:"POST",body:JSON.stringify({text:original})});target.textContent="🇬🇧 "+result.translated;target.dataset.translated="true";target.title="Automatically detected language: "+(result.detectedLanguage||"unknown")+" · English";}
  catch(error){target.textContent=error.message||"Translation failed."; }
}
function messageHTML(message) {
  if(isFireworksWishMessage(message))return "";
  if(message?.joinChatPanel && String(message.bot||message.username)==="Bot"){
    const joinUrl=String(message.joinChatUrl||"https://knightpulse.up.railway.app/");
    return `<div class="message bot-welcome-message bot-join-chat-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble">
        <div class="bot-welcome-byline">🤖 SYSTEM BOT</div>
        <a class="bot-welcome-glow bot-join-chat-glow" href="${esc(joinUrl)}" target="_blank" rel="noopener noreferrer">⚔️ JOIN KNIGHTPULSE</a>
      </div>
    </div>`;
  }
  if(message?.breadCommand && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message bot-bread-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:#ffbd59;box-shadow:0 0 16px #ff8c4244">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow" style="color:#ffc66d;text-shadow:0 0 12px #ff8c42">🍞 FOR YOU</div>
        <div class="bot-welcome-username">@${esc(message.breadTargetUsername||"")}</div>
      </div>
    </div>`;
  }
  if(message?.brainCommand && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message bot-brain-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:#8b5cf6;box-shadow:0 0 18px #8b5cf644">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow" style="color:#c4b5fd;text-shadow:0 0 12px #8b5cf6">🧠 BRAIN POWER</div>
        <div class="bot-welcome-username">@${esc(message.brainTargetUsername||"")}</div>
      </div>
    </div>`;
  }
  if(message?.roseCommand && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message bot-rose-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:#ff4fd8;box-shadow:0 0 16px #ff174444">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow" style="color:#ff8adf;text-shadow:0 0 12px #ff1744">🌹 FOR YOU</div>
        <div class="bot-welcome-username">@${esc(message.roseTargetUsername||"")}</div>
      </div>
    </div>`;
  }
  if(message?.bankCommand && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message bot-bank-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:#fbbf24;box-shadow:0 0 16px #fbbf2433">
        <div class="bot-welcome-byline">🤖 Bot · BANK</div>
        <div class="bot-welcome-glow" style="color:#fcd34d;text-shadow:0 0 10px #f59e0b">🏦 BANK BALANCE</div>
        <div class="bot-welcome-username">@${esc(message.bankUsername||"User")}</div>
        <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:8px;font-size:13px">
          <span>💎 Diamonds <b>${Math.max(0,Number(message.bankDiamonds)||0).toLocaleString()}</b></span>
          <span>🪙 Gold <b>${Math.max(0,Number(message.bankGold)||0).toLocaleString()}</b></span>
          <span>⭐ Level <b>${Math.max(1,Number(message.bankLevel)||1)}</b> · ${Math.max(0,Number(message.bankXp)||0)} XP</span>
        </div>
      </div>
    </div>`;
  }
  if(message?.stealCommand && String(message.bot||message.username)==="Bot"){
    const outcome=String(message.stealOutcome||"");
    const color=outcome==="success"?"#5cffb0":outcome==="reverse"?"#c084fc":outcome==="bail"?"#ff7373":"#fbbf24";
    const heading=outcome==="success"?"💰 HEIST SUCCESS":outcome==="reverse"?"🔄 REVERSE LOOT":outcome==="bail"?"🚨 BAIL FEE":"🪙 EMPTY VAULT";
    return `<div class="message bot-welcome-message bot-steal-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:${color};box-shadow:0 0 16px ${color}33">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow" style="color:${color};text-shadow:0 0 10px ${color}">${heading}</div>
        <div class="bot-welcome-username">${esc(message.text||"")}</div>
      </div>
    </div>`;
  }
  if(message?.roastCommand && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message bot-roast-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow" style="color:#ff7a45;text-shadow:0 0 12px #ff4fd8">BOT ROAST</div>
        <div class="bot-welcome-username">${esc(message.text||"") .replace(/\n/g,"<br>")}</div>
      </div>
    </div>`;
  }
  if(message?.auraCommand && String(message.bot||message.username)==="Bot"){
    const score=Math.max(0,Math.min(100,Number(message.auraScore)||0));
    const color=/^#[0-9a-f]{6}$/i.test(String(message.auraColor||""))?message.auraColor:"#a855f7";
    return `<div class="message bot-welcome-message bot-aura-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:${color};box-shadow:0 0 18px ${color}44">
        <div class="bot-welcome-byline">🤖 Bot · AURA SCAN</div>
        <div class="bot-welcome-glow" style="color:${color};text-shadow:0 0 12px ${color}">${esc(message.auraName||"MYSTERIOUS ENERGY")}</div>
        <div class="bot-ship-track" role="img" aria-label="Aura score ${score}%"><div class="bot-ship-fill" style="width:${score}%;background:${color}"></div></div>
        <div class="bot-ship-percent" style="color:${color}">${score}% AURA</div>
        <div class="bot-welcome-username">@${esc(message.auraTargetUsername||"")} · ${esc(message.auraVibe||"")}</div>
      </div>
    </div>`;
  }
  if(message?.shipCompatibility && String(message.bot||message.username)==="Bot"){
    const percent=Math.max(0,Math.min(100,Number(message.shipCompatibilityPercent)||0));
    const names=Array.isArray(message.shipUsernames)?message.shipUsernames:[];
    return `<div class="message bot-welcome-message bot-ship-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble bot-ship-bubble">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow bot-ship-heading">COMPATIBILITY</div>
        <div class="bot-ship-names">${esc(names[0]||"User")} <span>♡</span> ${esc(names[1]||"")}</div>
        <div class="bot-ship-track" role="img" aria-label="Compatibility ${percent}%"><div class="bot-ship-fill" style="width:${percent}%"></div></div>
        <div class="bot-ship-percent">${percent}%</div>
      </div>
    </div>`;
  }
  if(message?.welcomeBack && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow">WELCOME BACK</div>
        <div class="bot-welcome-username">${esc(message.welcomeTargetUsername||"")}</div>
      </div>
    </div>`;
  }
  if(message.system){
    let systemBody=esc(message.text||'');
    let systemAvatar='';
    if(message.profileUserId!=null){
      const announcement=String(message.text||'');
      const joinPhrase=' has joined the room ';
      const phraseAt=announcement.indexOf(joinPhrase);
      const roomSuffix=phraseAt>=0?announcement.slice(phraseAt):'';
      const profileName=String(message.profileDisplayName||announcement.slice(0,phraseAt>=0?phraseAt:announcement.length)||'Member');
      const profilePhoto=String(message.profileAvatar||message.avatar||'');
      systemAvatar=`<span class="system-message-profile-avatar">${avatar({displayName:profileName,avatar:profilePhoto})}</span>`;
      systemBody=`<button class="system-message-user-link" type="button" onclick="openUser('${esc(message.profileUserId)}')" aria-label="Open ${esc(profileName)}'s profile">${esc(profileName)}</button>${esc(roomSuffix)}`;
    }
    return `<div class="system-message${systemAvatar ? " system-message-with-avatar" : ""}" data-mid="${esc(message.id)}"><span>✦</span>${systemAvatar}<b>${systemBody}</b><small>${fmt(message.time)}</small></div>`;
  }
  const user = {
    id: message.userId,
    username: message.username,
    displayName: message.displayName,
    rank: message.rank,
    avatar: message.avatar || ""
  };

  let attachment = "";

  // YouTube shares are stored as message.youtube, not message.attachment.
  // Render the embedded player for the message shape returned by the server.
  if (message.youtube?.videoId) {
    const videoId = String(message.youtube.videoId);
    if (/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      attachment = youtubePreviewHTML(videoId,message.youtube.title||"YouTube video");
    }
  }

  if (message.attachment) {
    const type=String(message.attachment.type||""),url=message.attachment.url||"";
    if(type==="video/youtube"&&message.attachment.videoId){
      attachment=youtubePreviewHTML(message.attachment.videoId,message.attachment.name||"YouTube video");
    }else if(type.startsWith("video/")){
      attachment='<video class="message-video-attachment mc-compact-video" controls playsinline preload="metadata" src="'+esc(url)+'"></video>';
    }else if(type.startsWith("image/")){
      attachment=message.stickerMedia?'<img class="mc-sent-sticker" src="'+esc(url)+'" alt="Sticker" loading="lazy">' : imageMediaPreviewHTML(url,"Attachment","main-image-preview");
    }else if(type.startsWith("audio/")){
      attachment='<audio class="mc-compact-audio" controls preload="metadata" src="'+esc(url)+'"></audio>';
    }else{
      attachment='<a class="mc-file-preview" href="'+esc(url)+'" target="_blank" rel="noopener" download><span class="mc-file-icon">📎</span><span class="mc-file-info"><b>'+esc(message.attachment.name||"Attachment")+'</b><small>Download file</small></span><span class="mc-file-download">⬇</span></a>';
    }
  }

  const reactionData = message.reactions && typeof message.reactions === "object" ? message.reactions : {};
  const reactions = Object.entries(reactionData)
      .map(([emoji, value]) => [emoji, Array.isArray(value) ? value.map(String) : (Number(value)>0 ? Array.from({length:Math.min(Number(value),100)},(_,i)=>"legacy-"+i) : [])])
      .filter(([, users]) => users.length)
      .map(([emoji, users]) => `
        <button class="mini reaction-chip ${users.includes(String(state.user?.id)) ? "reacted" : ""}" type="button"
          aria-label="${esc(emoji)} reaction, ${users.length} reactions"
          onclick="reactMsg('${esc(message.id)}','${esc(emoji)}')">${emoji} ${users.length}</button>
      `).join("");

  return `
    <div
      class="msg theirs ${message.userId===state.user?.id?"own-message":""}"
      data-mid="${esc(message.id)}"
    >
      <button class="message-avatar-button" onclick="openQuickUserCard('${esc(user.id)}')" title="Quick profile actions">${avatar(user)}</button>

      <div class="msg-body">

        <div class="msg-top">
          <span class="msg-time-side">${fmt(message.time)}${message.edited ? " · edited" : ""}</span>
          <span class="msg-author-group">
            ${(mcGetById("viewRooms")?.classList.contains("main-room-chat") || !!state.currentRoom?.isDefault || /^(main room|teen chat)$/i.test(String(state.currentRoom?.name||"").trim())) ? `${rankBadgeIcon(message.rank)}` : ''}
            <button class="message-author tag-author mc-username-effect-target mc-name-color-target" data-username="${esc(message.username)}" data-user-id="${esc(message.userId||user.id||"")}" data-name-color="${esc(message.usernameColor||message.profileColor||'')}" data-name-gradient="${esc(message.usernameColorGradient||'')}" data-name-animation="${esc(message.usernameColorEffect||'none')}" data-color-effect="${esc(message.usernameColorEffect||'none')}" data-mc-effect="${esc(message.usernameDecorationEffect||'')}" data-decoration-effect="${esc(message.usernameDecorationEffect||'')}" type="button" title="Tag @${esc(message.username)}" onclick="tagUserFromMessage('${esc(message.username)}')" style="color:${esc(message.profileColor||message.usernameColor||message.settings?.usernameColor||'var(--username-color)')}">${esc(message.displayName)}${nameStickerAccessoryForMessage(message)}</button>

          </span>
          <span class="msg-header-right">
            <button class="message-more-button" type="button" aria-label="Message actions" title="Message actions" onclick="event.stopPropagation();toggleMessageMenu('${esc(message.id)}')">⋯</button>
          </span>
        </div>

       ${
  message.replyTo
    ? (() => {
        const quoted =
          state.messages.find(
            m => m.id === message.replyTo
          );

        if (!quoted) {
          return `
            <div class="quoted" data-quote-jump="room" data-quote-id="${esc(message.replyTo)}" role="button" tabindex="0" title="Jump to original message">
              <div class="quoted-label">↪ Replying to a message · Tap to jump</div>
            </div>
          `;
        }

        const quotedAuthor = {
          id: quoted.userId,
          username: quoted.username || "Member",
          displayName: quoted.displayName || quoted.username || "Member",
          avatar: quoted.avatar || ""
        };
        return `
          <div class="quoted" data-quote-jump="room" data-quote-id="${esc(quoted.id)}" role="button" tabindex="0" title="Jump to original message">
            <span class="quoted-avatar">${avatar(quotedAuthor)}</span>
            <div class="quoted-content">
              <div class="quoted-author-name">${esc(quotedAuthor.displayName)}</div>
              <div class="quoted-text">${
                quotedMessagePreviewHTML(quoted)
              }</div>
            </div>
          </div>
        `;
      })()
    : ""
}

        ${message.type === "gif" && message.gifUrl ? `<a class="chat-gif" href="${esc(message.gifUrl)}" target="_blank" rel="noopener"><img src="${esc(message.gifUrl)}" alt="GIF" loading="lazy"></a>` : ""}
        ${message.stickerEmoji ? `<div class="mc-animated-sticker" data-motion="${Number(message.stickerMotion||1)}" aria-label="Animated sticker"><span>${esc(message.stickerEmoji)}</span></div>` : ""}
        ${
          message.text && message.type !== "gif"
            ? `<div class="msg-text">${formatMentions(message.text)}</div>`
            : ""
        }

        ${attachment}

        ${
          message.forwardedFrom
            ? `<div class="muted">
                 ↗ forwarded
               </div>`
            : ""
        }

        ${
          message.pinned
            ? `<div class="pinned">
                 📌 Pinned message
               </div>`
            : ""
        }
        <div class="msg-actions">
          <div class="message-actions-menu hidden" id="message-menu-${esc(message.id)}" role="menu" aria-label="Message actions">
            <button class="message-menu-item" role="menuitem" onclick="replyMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">↩</span><span><b>Quote</b><small>Reply to this message</small></span></button>
            <button class="message-menu-item" role="menuitem" onclick="hideMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">◉</span><span><b>Hide</b><small>Hide from my screen</small></span></button>
            ${canFeature("delete_message") || (String(message.userId) === String(state.user?.id) && canFeature("delete_own_messages"))
              ? `<button class="message-menu-item danger" role="menuitem" onclick="deleteMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">×</span><span><b>Delete</b><small>Remove this message</small></span></button>`
              : canFeature("report_message") ? `<button class="message-menu-item" role="menuitem" onclick="reportMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">!</span><span><b>Report</b><small>Report this content</small></span></button>` : ""}
            <div class="message-more-wrap">
              <button class="message-menu-item message-more-trigger" type="button" aria-haspopup="true" aria-expanded="false" onclick="event.stopPropagation();toggleMessageMore('${esc(message.id)}')"><span class="menu-icon">⋯</span><span><b>More</b><small>More message options</small></span><span class="more-chevron">›</span></button>
              <div class="message-more-submenu hidden" id="message-more-${esc(message.id)}" role="menu" aria-label="More message options">
                ${String(message.userId) === String(state.user.id) && canFeature("edit_message") ? `<button class="message-menu-item" role="menuitem" onclick="editMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">✎</span><span><b>Edit</b></span></button>` : ""}
                ${canFeature("save_message") ? `<button class="message-menu-item" role="menuitem" onclick="saveMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">♧</span><span><b>Save</b></span></button>` : ""}
                ${message.text ? `<button class="message-menu-item" role="menuitem" onclick="translateMessageText(&quot;${esc(message.id)}&quot;,&quot;room&quot;);closeMessageMenus()"><span class="menu-icon">文</span><span><b>Translate</b></span></button>` : ""}
                ${canFeature("pin_message") ? `<button class="message-menu-item" role="menuitem" onclick="pinMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">⌖</span><span><b>${message.pinned ? "Unpin" : "Pin"}</b></span></button>` : ""}
              </div>
            </div>
          </div>
        </div>

        <div class="reaction">
          ${reactions}
          <div class="reaction-picker hidden" id="reactionPicker-${esc(message.id)}">${['❤️','😂','😭','😮','🔥','👏','👍','👎','🥰','🎉'].map(e=>`<button type="button" onclick="reactMsg('${esc(message.id)}','${e}').finally(()=>toggleReactionPicker('${esc(message.id)}'))">${e}</button>`).join('')}</div>
        </div>

      </div>
    </div>
  `;
}

function tagUserFromMessage(username){
  if(!username) return;
  const input=mcGetById("message");
  if(!input) return;
  const value=input.value||"";
  const sep=value && !/[\s]$/.test(value)?" ":"";
  input.value=value+sep+"@"+username+" ";
  input.focus();
  input.dispatchEvent(new Event("input"));
}


function hiddenRoomMessageIds(){
  try{return JSON.parse(localStorage.getItem("maleficent_hidden_room_messages")||"[]")}catch{return []}
}
function hideMsg(id){
  const ids=hiddenRoomMessageIds();
  if(!ids.includes(String(id)))ids.push(String(id));
  try{localStorage.setItem("maleficent_hidden_room_messages",JSON.stringify(ids))}catch{}
  document.querySelector(`.msg[data-mid="${CSS.escape(String(id))}"]`)?.remove();
  toast("Message hidden from your screen.");
}
async function copyMsg(id){
  const message=(state.messages||[]).find(m=>String(m.id)===String(id));
  if(!message?.text){toast("This message has no text to copy.");return}
  try{
    await navigator.clipboard.writeText(message.text);
    toast("Message copied.");
  }catch{
    const area=document.createElement("textarea");area.value=message.text;area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);area.select();
    try{document.execCommand("copy");toast("Message copied.")}catch{toast("Could not copy this message.")}finally{area.remove()}
  }
}

function restoreMessageMorePanel(submenu){
  if(!submenu?.__messageMoreParent)return;
  const parent=submenu.__messageMoreParent,next=submenu.__messageMoreNext;
  if(next&&next.parentNode===parent)parent.insertBefore(submenu,next);
  else parent.appendChild(submenu);
  delete submenu.__messageMoreParent;
  delete submenu.__messageMoreNext;
}
function positionMessageMorePanel(submenu,messageId){
  const main=document.getElementById("message-menu-"+messageId);
  if(!submenu||!main)return;
  const viewport=document.getElementById("messages");
  const area=viewport?.getBoundingClientRect();
  const vv=window.visualViewport;
  const edge=10,gap=8;
  const composer=document.getElementById("composer");
  const composerTop=composer?.getBoundingClientRect().top;
  const safeTop=Math.max(area?.top??edge,vv?.offsetTop??0)+edge;
  const safeBottom=Math.min(area?.bottom??window.innerHeight,(vv?vv.offsetTop+vv.height:window.innerHeight),Number.isFinite(composerTop)?composerTop-edge:Infinity);
  const safeLeft=Math.max(edge,area?.left??edge);
  const safeRight=Math.min(window.innerWidth-edge,area?.right??window.innerWidth-edge);
  const safeWidth=Math.max(0,safeRight-safeLeft);
  // Keep both cards side by side. On narrow screens, share the available
  // width evenly so the More options never cover the original action panel.
  const panelWidth=Math.max(120,Math.min(220,(safeWidth-gap)/2));
  const groupWidth=panelWidth*2+gap;
  const mainRect=main.getBoundingClientRect();
  const mainLeft=Math.max(safeLeft,Math.min(mainRect.left,safeRight-groupWidth));
  const moreLeft=mainLeft+panelWidth+gap;
  const maxHeight=Math.max(0,safeBottom-safeTop);
  [main,submenu].forEach(panel=>{
    panel.style.setProperty("position","fixed","important");
    panel.style.setProperty("box-sizing","border-box","important");
    panel.style.setProperty("width",panelWidth+"px","important");
    panel.style.setProperty("min-width","0","important");
    panel.style.setProperty("max-width",panelWidth+"px","important");
    panel.style.setProperty("max-height",maxHeight+"px","important");
    panel.style.setProperty("overflow-y","auto","important");
  });
  main.style.setProperty("left",mainLeft+"px","important");
  main.style.setProperty("right","auto","important");
  main.style.setProperty("z-index","2147483000","important");
  const measuredHeight=Math.min(submenu.scrollHeight,maxHeight);
  // Anchor both action cards to the safe lower edge above the composer.
  const top=Math.max(safeTop,Math.min(mainRect.top,safeBottom-measuredHeight));
  submenu.style.setProperty("z-index","2147483001","important");
  submenu.style.setProperty("left",moreLeft+"px","important");
  submenu.style.setProperty("top",top+"px","important");
  submenu.style.setProperty("right","auto","important");
  submenu.style.setProperty("bottom","auto","important");
  submenu.classList.add("is-floating");
}
function toggleMessageMore(messageId){
  const submenu=document.getElementById("message-more-"+messageId);
  if(!submenu)return;
  const willOpen=submenu.classList.contains("hidden");
  document.querySelectorAll(".message-more-submenu").forEach(item=>{
    item.classList.add("hidden");
    if(item.classList.contains("is-floating")){
      item.classList.remove("is-floating");
      ["position","left","top","right","bottom","width","min-width","max-width","max-height","overflow-y","z-index"].forEach(prop=>item.style.removeProperty(prop));
      restoreMessageMorePanel(item);
    }
  });
  document.querySelectorAll(".message-more-trigger").forEach(item=>item.setAttribute("aria-expanded","false"));
  if(!willOpen)return;
  const trigger=submenu.parentElement?.querySelector(".message-more-trigger");
  submenu.__messageMoreParent=submenu.parentNode;
  submenu.__messageMoreNext=submenu.nextSibling;
  document.body.appendChild(submenu);
  submenu.classList.remove("hidden");
  trigger?.setAttribute("aria-expanded","true");
  requestAnimationFrame(()=>positionMessageMorePanel(submenu,messageId));
}


document.getElementById("messages")?.addEventListener("scroll",()=>{
  if(document.querySelector(".message-actions-menu.is-floating:not(.hidden)"))closeMessageMenus();
},{passive:true});
window.addEventListener("resize",()=>{
  const open=document.querySelector(".message-actions-menu.is-floating:not(.hidden)");
  if(open){
    const id=open.id.replace(/^message-menu-/,"");
    positionMessageMenu(open,id);
  }
  const more=document.querySelector(".message-more-submenu.is-floating:not(.hidden)");
  if(more){
    const id=more.id.replace(/^message-more-/,"");
    positionMessageMorePanel(more,id);
  }
});
function restoreMessageMenu(menu){
  if(!menu?.__messageMenuParent)return;
  const parent=menu.__messageMenuParent,next=menu.__messageMenuNext;
  if(next&&next.parentNode===parent)parent.insertBefore(menu,next);
  else parent.appendChild(menu);
  delete menu.__messageMenuParent;delete menu.__messageMenuNext;
}
function closeMessageMenus(){
  document.querySelectorAll(".message-actions-menu,.message-more-submenu").forEach(menu=>{
    menu.classList.add("hidden");
    if(menu.classList.contains("is-floating")){
      menu.classList.remove("is-floating");
      ["position","left","top","right","bottom","width","min-width","max-width","max-height","overflow-y","transform","z-index"].forEach(prop=>menu.style.removeProperty(prop));
    }
    if(menu.classList.contains("message-more-submenu"))restoreMessageMorePanel(menu);
    if(menu.classList.contains("message-actions-menu"))restoreMessageMenu(menu);
  });
  document.querySelectorAll(".message-more-trigger").forEach(button=>button.setAttribute("aria-expanded","false"));
}
function positionMessageMenu(menu,id){
  const message=document.querySelector('.msg[data-mid="'+CSS.escape(String(id))+'"]');
  const viewport=document.getElementById("messages");
  const trigger=message?.querySelector(".message-more-button");
  const bubble=message?.querySelector(".msg-text,.message-image,.chat-gif,.quoted")||message?.querySelector(".msg-body");
  if(!message||!viewport||!trigger||!bubble)return;
  const area=viewport.getBoundingClientRect(),bubbleRect=bubble.getBoundingClientRect(),triggerRect=trigger.getBoundingClientRect();
  const edge=10,gap=9;
  // Constrain the menu to BOTH the chat viewport and the visible device viewport.
  // visualViewport accounts for Android browser chrome and the on-screen keyboard.
  const vv=window.visualViewport;
  const screenTop=vv?vv.offsetTop:0;
  const screenBottom=vv?vv.offsetTop+vv.height:window.innerHeight;
  const safeLeft=Math.max(area.left+edge,edge);
  const safeRight=Math.min(area.right-edge,window.innerWidth-edge);
  const safeTop=Math.max(area.top+edge,screenTop+edge);
  // Keep the message action panel entirely ABOVE the message composer.
  // The composer's top edge is a hard lower boundary, so Quote/Delete/More
  // can never cover or spill underneath the typing controls.
  const composer=document.getElementById("composer");
  const composerTop=composer?.getBoundingClientRect().top;
  const composerBoundary=Number.isFinite(composerTop)?composerTop-edge:Infinity;
  const safeBottom=Math.min(area.bottom-edge,screenBottom-edge,composerBoundary);
  const availableWidth=Math.max(120,safeRight-safeLeft);
  const width=Math.min(250,availableWidth);
  const maxHeight=Math.max(0,safeBottom-safeTop);
  menu.style.setProperty("position","fixed","important");
  menu.style.setProperty("box-sizing","border-box","important");
  menu.style.setProperty("width",width+"px","important");
  menu.style.setProperty("min-width","0","important");
  menu.style.setProperty("max-width",availableWidth+"px","important");
  menu.style.setProperty("max-height",maxHeight+"px","important");
  menu.style.setProperty("overflow-y","auto","important");
  menu.style.setProperty("overscroll-behavior","contain","important");
  menu.style.setProperty("transform","none","important");
  menu.style.setProperty("bottom","auto","important");
  menu.style.setProperty("right","auto","important");
  menu.style.setProperty("z-index","2147483000","important");

  // Pick the side of the bubble that can contain the whole panel. If neither
  // side fits, use the side with more room and let the panel scroll internally.
  const leftSpace=Math.max(0,bubbleRect.left-safeLeft-gap);
  const rightSpace=Math.max(0,safeRight-bubbleRect.right-gap);
  const preferLeft=message.classList.contains("mine");
  let openLeft=preferLeft;
  if(leftSpace<width&&rightSpace>=width)openLeft=false;
  else if(rightSpace<width&&leftSpace>=width)openLeft=true;
  else if(leftSpace<width&&rightSpace<width)openLeft=leftSpace>=rightSpace;
  let left=openLeft?bubbleRect.left-width-gap:bubbleRect.right+gap;
  left=Math.max(safeLeft,Math.min(left,safeRight-width));

  // Keep the entire panel above the composer, even when the available
  // vertical lane is short; the menu scrolls internally when necessary.
  const measuredHeight=Math.min(menu.scrollHeight,maxHeight);
  const top=Math.max(safeTop,Math.min(bubbleRect.top,safeBottom-measuredHeight));

  menu.style.setProperty("left",left+"px","important");
  menu.style.setProperty("top",top+"px","important");
  menu.classList.add("is-floating");
}
function openMessageMenu(menu,id){
  if(!menu)return;
  if(menu.parentNode!==document.body){
    menu.__messageMenuParent=menu.parentNode;
    menu.__messageMenuNext=menu.nextSibling;
    document.body.appendChild(menu);
  }
  menu.classList.remove("hidden");
  requestAnimationFrame(()=>positionMessageMenu(menu,id));
}
function toggleMessageMenu(id){
  const menu=mcGetById(`message-menu-${id}`);
  if(!menu)return;
  const wasHidden=menu.classList.contains("hidden");
  closeMessageMenus();
  if(wasHidden)openMessageMenu(menu,id);
}
/* Message actions can be opened from the message body or its top-right ⋯ trigger. */

function showStefanOptions(){
  if(!state.currentRoom) return;
  const canClear=canFeature("clear_room");
  const canEdit=canFeature("edit_room");
  const canDelete=canFeature("delete_room");
  const options=[
    canClear ? `<button class="stefan-option" onclick="clearRoom();closeStefanCard()">🧹 Clear room</button>` : "",
    `<button class="stefan-option" onclick="postRoomAnnouncement();closeStefanCard()">📢 Announcement</button>`,
    `<button class="stefan-option" onclick="showPinnedMessages();closeStefanCard()">📌 Pinned messages</button>`,
    `<button class="stefan-option" onclick="showInvite();closeStefanCard()">🔐 Room code</button>`,
    `<button class="stefan-option" onclick="openCommandGuide();closeStefanCard()">⌘ Command Guide</button>`,
    canEdit ? `<button class="stefan-option" onclick="editRoom();closeStefanCard()">✏️ Edit room</button>` : "",
    canDelete ? `<button class="stefan-option danger" onclick="deleteRoom();closeStefanCard()">🗑️ Delete room</button>` : ""
  ].filter(Boolean).join("");
  const id="stefan-options-"+Date.now();
  mcGetById("messages").insertAdjacentHTML("beforeend",`
    <div class="stefan-card" id="${id}">
      <div class="stefan-card-head"><span>🧛‍♂️ <b>Stefan</b></span><button class="mini" onclick="closeStefanCard('${id}')">×</button></div>
      <div class="muted stefan-sub">Main Room tools · available according to your feature permissions</div>
      <div class="stefan-options">${options}</div>
    </div>`);
  mcGetById("messages").scrollTop=mcGetById("messages").scrollHeight;
}
function closeStefanCard(id){
  if(id){ document.getElementById(id)?.remove(); return; }
  document.querySelectorAll(".stefan-card").forEach(x=>x.remove());
}

function isFireworksWishMessage(message) {
  return /^🎆 FIREWORKS WISH 🎆/m.test(String(message?.text||""));
}

function mcFireworksPreference(key,defaultValue=true){
  try{const value=localStorage.getItem("mcFireworks_"+key);return value===null?defaultValue:value==="1";}catch(_){return defaultValue;}
}
function mcSetFireworksPreference(key,value){
  try{localStorage.setItem("mcFireworks_"+key,value?"1":"0");}catch(_){}
}
function playMCFireworkSound(){
  try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    const ctx=window.__mcFireworkAudioContext||(window.__mcFireworkAudioContext=new AC());
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    if(ctx.state==="closed")return;
    const now=ctx.currentTime;
    const makeNoise=(duration)=>{const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate);const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.75+Math.random()*.25);const source=ctx.createBufferSource();source.buffer=buffer;return source;};
    // Clear, audible rocket rush, then a rounded burst with a brief sparkling tail.
    const rush=makeNoise(.62),rf=ctx.createBiquadFilter(),rg=ctx.createGain();rf.type="lowpass";rf.frequency.setValueAtTime(380,now);rf.frequency.exponentialRampToValueAtTime(1900,now+.5);rf.Q.value=.5;rg.gain.setValueAtTime(.0001,now);rg.gain.exponentialRampToValueAtTime(.075,now+.12);rg.gain.exponentialRampToValueAtTime(.0001,now+.62);rush.connect(rf);rf.connect(rg);rg.connect(ctx.destination);rush.start(now);rush.stop(now+.63);
    const shimmer=ctx.createOscillator(),shg=ctx.createGain();shimmer.type="sine";shimmer.frequency.setValueAtTime(420,now);shimmer.frequency.exponentialRampToValueAtTime(980,now+.54);shg.gain.setValueAtTime(.0001,now);shg.gain.exponentialRampToValueAtTime(.012,now+.25);shg.gain.exponentialRampToValueAtTime(.0001,now+.58);shimmer.connect(shg);shg.connect(ctx.destination);shimmer.start(now);shimmer.stop(now+.6);
    const blastAt=now+.62,burst=makeNoise(.24),bf=ctx.createBiquadFilter(),bg=ctx.createGain();bf.type="bandpass";bf.frequency.setValueAtTime(1250,blastAt);bf.frequency.exponentialRampToValueAtTime(320,blastAt+.2);bf.Q.value=.55;bg.gain.setValueAtTime(.0001,blastAt);bg.gain.exponentialRampToValueAtTime(.095,blastAt+.015);bg.gain.exponentialRampToValueAtTime(.0001,blastAt+.23);burst.connect(bf);bf.connect(bg);bg.connect(ctx.destination);burst.start(blastAt);burst.stop(blastAt+.24);
    const boom=ctx.createOscillator(),boog=ctx.createGain(),boomFilter=ctx.createBiquadFilter();boom.type="sine";boom.frequency.setValueAtTime(115,blastAt);boom.frequency.exponentialRampToValueAtTime(42,blastAt+.4);boomFilter.type="lowpass";boomFilter.frequency.value=260;boog.gain.setValueAtTime(.0001,blastAt);boog.gain.exponentialRampToValueAtTime(.22,blastAt+.025);boog.gain.exponentialRampToValueAtTime(.0001,blastAt+.46);boom.connect(boomFilter);boomFilter.connect(boog);boog.connect(ctx.destination);boom.start(blastAt);boom.stop(blastAt+.47);
  }catch(err){console.warn("Fireworks audio failed",err);}
}
function launchMCChatFirework(positionX=null,heightY=null){
  if(document.hidden)return;
  const canvas=document.createElement("canvas");canvas.id="mcChatFireworkCanvas";
  canvas.setAttribute("aria-hidden","true");canvas.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;z-index:8;pointer-events:none;opacity:.76";
  document.body.appendChild(canvas);
  const ctx=canvas.getContext("2d");if(!ctx){canvas.remove();return;}
  const dpr=Math.min(window.devicePixelRatio||1,1.5),w=window.innerWidth,h=window.innerHeight;
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  const x=w*(positionX==null?.18+Math.random()*.64:positionX),startY=h+10,targetY=h*(heightY==null?.18+Math.random()*.18:heightY),colors=["#ff62d0","#78eaff","#ffe17a","#b28aff","#ff9a63"];
  const begun=performance.now(),particles=[];let exploded=false;
  const glow=document.createElement("div");glow.setAttribute("aria-hidden","true");glow.style.cssText="position:fixed;inset:0;z-index:7;pointer-events:none;background:radial-gradient(circle at "+Math.round(x/w*100)+"% "+Math.round(targetY/h*100)+"%,rgba(255,225,150,.22),rgba(255,105,220,.10) 24%,transparent 68%);opacity:0;transition:opacity .2s ease";document.body.appendChild(glow);
  const burst=()=>{glow.style.opacity="1";window.setTimeout(()=>{glow.style.opacity="0";},260);window.setTimeout(()=>glow.remove(),900);
    exploded=true;
    const style=["peony","ring","willow","star","double-ring"][Math.floor(Math.random()*5)];
    for(let i=0;i<92;i++){const a=Math.PI*2*i/92+(Math.random()-.5)*.08;let sp=1.45+Math.random()*2.9;
      if(style==="ring")sp=2.45+Math.random()*.35;
      if(style==="willow")sp=1.1+Math.random()*2.1;
      if(style==="star")sp=(i%2===0?3.2:1.45)+Math.random()*.35;
      if(style==="double-ring")sp=(i%2===0?3.0:1.65)+Math.random()*.3;
      particles.push({x,y:targetY,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:style==="willow"?1.8+Math.random()*1.2:1.15+Math.random()*.85,max:2,r:1+Math.random()*1.3,color:colors[i%colors.length],tw:Math.random()*8});
    }
  };
  playMCFireworkSound();
  function draw(now){
    const t=(now-begun)/4000,rocketY=startY-(startY-targetY)*Math.min(1,t/.72);
    ctx.clearRect(0,0,w,h);
    if(t<.72){
      for(let i=0;i<10;i++){const yy=rocketY+i*5;ctx.beginPath();ctx.arc(x+(Math.random()-.5)*2,yy,1.1,0,Math.PI*2);ctx.fillStyle="rgba(255,180,245,"+(.4-i*.035)+")";ctx.shadowBlur=7;ctx.shadowColor="#ff70d8";ctx.fill();}
      ctx.beginPath();ctx.arc(x,rocketY,3,0,Math.PI*2);ctx.fillStyle="#fff";ctx.shadowBlur=16;ctx.shadowColor="#ff70d8";ctx.fill();
    }else if(!exploded)burst();
    ctx.shadowBlur=0;
    particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.018;p.vx*=.996;p.life-=.008;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.globalAlpha=Math.max(0,p.life/p.max)*(.55+.45*Math.abs(Math.sin(now/100+p.tw)));ctx.fillStyle=p.color;ctx.shadowBlur=6;ctx.shadowColor=p.color;ctx.fill();});
    ctx.globalAlpha=1;ctx.shadowBlur=0;
    if(t<1.35&&particles.some(p=>p.life>0)||t<.72)requestAnimationFrame(draw);else canvas.remove();
  }
  requestAnimationFrame(draw);
}
function showFireworksWishPopup(message) {
  const wishId=String(message?.id||"");
  if(wishId){
    window.__mcShownFireworksWishIds=window.__mcShownFireworksWishIds||new Set();
    if(window.__mcShownFireworksWishIds.has(wishId))return;
    window.__mcShownFireworksWishIds.add(wishId);
  }
  const lines=String(message?.text||"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const recipientLine=lines.find(line=>/^To @/i.test(line))||"";
  const wishLine=lines.find((line,index)=>index>=2&&!/^🎇|^🎆/.test(line))||lines[2]||"";
  const recipient=recipientLine.replace(/^To\s+/i,"").trim();
  const wish=wishLine.replace(/^✨\s*/,"").replace(/\s*✨$/,"").trim();
  const sender=String(message?.username||message?.senderUsername||message?.sender?.username||"Someone");
  if(!recipient||!wish)return;
  // Firework Wishes use only the glowing wish popup—no rocket animation or launch sound.
  document.getElementById("fireworksWishToast")?.remove();
  const popup=document.createElement("div");
  popup.id="fireworksWishToast";
  popup.setAttribute("role","status");
  popup.setAttribute("aria-live","polite");
  popup.style.cssText="position:fixed;z-index:100000;top:18%;left:50%;transform:translateX(-50%);width:min(100%,420px);max-width:calc(100vw - 36px);box-sizing:border-box;padding:18px 20px 20px;border:1px solid rgba(255,205,120,.62);border-radius:18px;background:radial-gradient(ellipse at 50% 0%,rgba(232,162,115,.18),transparent 68%),linear-gradient(145deg,rgba(34,22,48,.98),rgba(15,12,25,.98));box-shadow:0 0 18px rgba(255,190,90,.28),0 0 30px rgba(153,91,255,.24),inset 0 0 22px rgba(255,205,120,.05);text-align:center;color:#f7edff;pointer-events:none;animation:mcFireworksPopupIn .22s ease-out both";
  const bubbleColors=["#ff5fc8","#52e6ff","#ffe16b","#9b83ff","#70ffb0","#ff895c"];
  const fallingBubbles=Array.from({length:16},(_,index)=>{
    const left=(index*37+9)%100;
    const delay=-((index*0.43)%3.8).toFixed(2);
    const duration=(2.6+(index%5)*0.42).toFixed(2);
    const size=5+(index%4)*2;
    const color=bubbleColors[index%bubbleColors.length];
    return '<span aria-hidden="true" style="position:absolute;left:'+left+'%;top:-12px;width:'+size+'px;height:'+size+'px;border-radius:50%;background:'+color+';box-shadow:0 0 7px 2px '+color+',0 0 15px '+color+';opacity:0;animation:mcWishBubbleFall '+duration+'s linear '+delay+'s infinite"></span>';
  }).join("");
  popup.innerHTML='<style>@keyframes mcFireworksPopupIn{from{opacity:0;transform:translate(-50%,-8px) scale(.96)}to{opacity:1;transform:translate(-50%,0) scale(1)}}@keyframes mcWishBubbleFall{0%{transform:translate3d(0,-8px,0) scale(.65);opacity:0}12%{opacity:.95}78%{opacity:.85}100%{transform:translate3d(12px,245px,0) scale(1.12);opacity:0}}</style><div aria-hidden="true" style="position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none">'+fallingBubbles+'</div><div style="position:relative;z-index:1;font-size:13px;font-weight:700;color:#ffd978;letter-spacing:.3px">🎆 Fireworks Wish 🎆</div><div style="position:relative;z-index:1;font-size:11px;color:#d9c7f2;margin-top:3px">'+esc(recipient)+'</div><div style="position:relative;z-index:1;font-size:17px;line-height:1.28;font-weight:750;color:#ffe8a3;text-shadow:0 0 9px rgba(255,205,120,.24);overflow-wrap:anywhere;margin:5px 0">'+esc(wish)+'</div><div style="position:relative;z-index:1;font-size:10px;color:#c8b5e8">Sent by '+esc(sender)+'</div>';
  document.body.appendChild(popup);
  window.setTimeout(()=>{popup.style.transition="opacity .25s ease,transform .25s ease";popup.style.opacity="0";popup.style.transform="translate(-50%,-5px)";window.setTimeout(()=>popup.remove(),260);},5000);
}

function appendMessage(message) {
  const isWish=isFireworksWishMessage(message);
  const alreadyKnown=!!document.querySelector(`[data-mid="${message.id}"]`) || state.messages.some(item=>String(item.id)===String(message.id));
  if(isWish){showFireworksWishPopup(message);if(!alreadyKnown)state.messages.push(message);return;}
  if(alreadyKnown)return;
  state.messages.push(message);

  mcGetById("messages").insertAdjacentHTML(
    "beforeend",
    messageHTML(message)
  );

  mcGetById("messages").scrollTop =
    mcGetById("messages").scrollHeight;
  if(message.expiresAt){
    const remaining=Number(message.expiresAt)-Date.now();
    if(remaining<=0){
      document.querySelector(`[data-mid="${message.id}"]`)?.remove();
    }else{
      setTimeout(()=>{
        document.querySelector(`[data-mid="${message.id}"]`)?.remove();
      },Math.min(remaining,2147483647));
    }
  }
}

function canUsePresenceMode(mode){
  const rank=rankSystem.normalize(state.user?.rank);
  if(rank==="DEVELOPER"||state.user?.username==="Maleficent")return true;
  const fallback={ghost:["OWNER"],dead:["GUARDIAN","COOWNER","OWNER"],invisible:["ELITE","GUARDIAN","COOWNER","OWNER"]};
  const configured=state.modeManagement?.[mode];
  const allowed=Array.isArray(configured)?configured:fallback[mode]||[];
  return allowed.map(x=>rankSystem.normalize(x)).includes(rank);
}

async function togglePresenceMode(mode){
  if(!canUsePresenceMode(mode)){toast("Your rank has not been granted this presence mode.");return;}
  const active = mode==="ghost" ? !!state.user?.hideMode : mode==="dead" ? !!state.user?.deadMode : !!state.user?.invisible;
  const enable = !active;
  try{
    // First clear other modes so each button always produces one predictable state.
    if(mode!=="ghost") await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:false})});
    if(mode!=="dead") await api("/api/me/dead-mode",{method:"POST",body:JSON.stringify({enabled:false})});
    if(mode!=="invisible") await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:false})});
    let result;
    if(mode==="ghost") result=await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:enable})});
    else if(mode==="dead") result=await api("/api/me/dead-mode",{method:"POST",body:JSON.stringify({enabled:enable})});
    else result=await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:enable})});
    state.user.hideMode=!!result.hideMode;
    state.user.deadMode=!!result.deadMode;
    state.user.invisible=!!result.invisible;
    closeModal();
    toast((enable?"Enabled ":"Disabled ")+({ghost:"👻 Ghost Mode",dead:"💀 Dead Mode",invisible:"😈 Invisible Mode"}[mode])+".");
    updateNav();
    await loadUsers().catch(()=>{});
    await renderOnline(onlinePanelTab).catch(()=>{});
  }catch(error){toast(error.message||"Could not update presence mode.");}
}

function openPresenceModes(){
  if(!["ghost","dead","invisible"].some(canUsePresenceMode)){toast("Your rank has not been granted any presence modes.");return;}
  modal(`<div class="mode-control-panel" style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:420px;min-width:0;box-sizing:border-box;padding:14px">
    <h2 style="margin:0;font-size:18px;line-height:1.25">🕶️ Presence Modes</h2>
    <p class="muted" style="margin:0;font-size:13px;line-height:1.5;white-space:normal;overflow-wrap:anywhere">Select one mode. Read the description before applying it.</p>
    <label class="mode-control-row" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border-color,#353535);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupHide" style="margin:3px 0 0" ${state.user?.hideMode&&!state.user?.deadMode?'checked':''} ${canUsePresenceMode("ghost")?'':'disabled title="Not granted to your rank"'}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">👻 Ghost Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Your account is hidden from all user lists, search, profiles, and presence—including from staff. You can still chat; your messages appear as Aurora and no join announcement is sent.</small></span>
    </label>
    <label class="mode-control-row" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border-color,#353535);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupDead" style="margin:3px 0 0" ${state.user?.deadMode?'checked':''} ${canUsePresenceMode("dead")?'':'disabled title="Not granted to your rank"'}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">💀 Dead Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Your account stays visible in online/offline lists and profiles. Aurora announces when you join, but all messages you send appear as Aurora.</small></span>
    </label>
    <label class="mode-control-row" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border-color,#353535);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupInvisible" style="margin:3px 0 0" ${state.user?.invisible&&!state.user?.deadMode?'checked':''} ${canUsePresenceMode("invisible")?'':'disabled title="Not granted to your rank"'}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">😈 Invisible Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Hidden from online and offline user lists for everyone except higher-ranked staff. Your room joins are not announced; eligible staff see a green indicator.</small></span>
    </label>
    <div class="mode-control-row" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px;border:1px solid var(--border-color,#353535);border-radius:10px">
      <span><b>🎉 Party Mode</b><small style="display:block;line-height:1.45;margin-top:4px">Full-screen glow, drifting sparkles, rainbow usernames, moving media and party sound. This affects your current browser only.</small></span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button type="button" class="mini" id="togglePartyMode">🎉 Turn Party Mode On</button><button type="button" class="mini" id="togglePartySound">🔊 Sound On</button></div>
    </div>
    <p class="muted" id="modePopupStatus" aria-live="polite" style="font-size:12px;line-height:1.4;min-height:14px;margin:0;overflow-wrap:anywhere"></p>
    <div class="toolbar" style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="primary" id="applyModePopup">Apply mode</button><button type="button" class="mini" onclick="closeModal()">Cancel</button></div>
  </div>`);
  const hide=mcGetById("modePopupHide"),dead=mcGetById("modePopupDead"),invisible=mcGetById("modePopupInvisible"),apply=mcGetById("applyModePopup");
  const partyToggle=mcGetById("togglePartyMode");
  if(partyToggle){
    partyToggle.textContent=isPartyModeActive()?"🎉 Turn Party Mode Off":"🎉 Turn Party Mode On";
    partyToggle.addEventListener("click",()=>setPartyMode(!isPartyModeActive()));
  }
  const partySoundToggle=mcGetById("togglePartySound");
  if(partySoundToggle){partySoundToggle.textContent=partySoundEnabled?"🔊 Sound On":"🔇 Sound Off";partySoundToggle.addEventListener("click",()=>{partySoundEnabled=!partySoundEnabled;if(isPartyModeActive()){const player=document.getElementById("partyModePlayer");if(player)player.src="https://www.youtube-nocookie.com/embed/HIiJ2Q5gFAE?autoplay=1&start=20&playsinline=1&controls=0&rel=0"+(partySoundEnabled?"":"&mute=1");}partySoundToggle.textContent=partySoundEnabled?"🔊 Sound On":"🔇 Sound Off";});}
  const boxes=[hide,dead,invisible].filter(Boolean);
  boxes.forEach(box=>box.addEventListener("change",()=>{if(box.checked)boxes.filter(other=>other!==box).forEach(other=>other.checked=false);}));
  apply?.addEventListener("click",async()=>{
    const status=mcGetById("modePopupStatus");apply.disabled=true;if(status)status.textContent="Saving…";
    try{
      let result;
      if(dead.checked){
        await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:false})});
        await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:false})});
        result=await api("/api/me/dead-mode",{method:"POST",body:JSON.stringify({enabled:true})});
      }else{
        await api("/api/me/dead-mode",{method:"POST",body:JSON.stringify({enabled:false})});
        if(hide.checked){
          await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:false})});
          result=await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:true})});
        }else if(invisible.checked){
          await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:false})});
          result=await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:true})});
        }else{
          await api("/api/me/hide-mode",{method:"POST",body:JSON.stringify({enabled:false})});
          result=await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled:false})});
        }
      }
      state.user.hideMode=!!result.hideMode;state.user.deadMode=!!result.deadMode;state.user.invisible=!!result.invisible;
      closeModal();toast("Presence mode updated.");updateNav();await loadUsers().catch(()=>{});await renderOnline(onlinePanelTab).catch(()=>{});
    }catch(error){if(status)status.textContent=error.message||"Could not update modes.";toast(error.message||"Could not update modes.");apply.disabled=false;}
  });
}
function canUsePartyMode(){
  const rank=rankSystem.normalize(state.user?.rank);
  return ["SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rank)||state.user?.username==="Maleficent";
}
let partySparkleCanvas=null,partySparkleCtx=null,partySparkleRAF=0,partySparkles=[],partySoundEnabled=true;
let partySparkleLastFrame=0;
function partySparkleFrame(now=0){
  if(!partySparkleCanvas||!partySparkleCtx)return;
  if(document.hidden){partySparkleRAF=requestAnimationFrame(partySparkleFrame);return;}
  if(now-partySparkleLastFrame<32){partySparkleRAF=requestAnimationFrame(partySparkleFrame);return;}
  partySparkleLastFrame=now;
  const ctx=partySparkleCtx,w=innerWidth,h=innerHeight;ctx.clearRect(0,0,w,h);
  for(const p of partySparkles){p.x+=p.vx;p.y+=p.vy;p.twinkle+=p.twinkleSpeed;if(p.x<-12)p.x=w+12;if(p.x>w+12)p.x=-12;if(p.y>h+12){p.y=-12;p.x=Math.random()*w;}
    ctx.globalAlpha=p.alpha*(.65+.35*Math.sin(p.twinkle));ctx.shadowBlur=p.glow;ctx.shadowColor=p.color;ctx.fillStyle=p.color;
    if(p.star){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.twinkle*.12);ctx.beginPath();ctx.moveTo(0,-p.size*1.7);ctx.lineTo(p.size*.5,0);ctx.lineTo(0,p.size*1.7);ctx.lineTo(-p.size*.5,0);ctx.closePath();ctx.fill();ctx.restore();}
    else{ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}
  }
  ctx.globalAlpha=1;ctx.shadowBlur=0;partySparkleRAF=requestAnimationFrame(partySparkleFrame);
}
function startPartySparkles(){
  if(partySparkleCanvas)return;partySparkleCanvas=document.createElement("canvas");partySparkleCanvas.id="partySparkleLayer";partySparkleCanvas.setAttribute("aria-hidden","true");
  partySparkleCanvas.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9997";document.body.appendChild(partySparkleCanvas);partySparkleCtx=partySparkleCanvas.getContext("2d");
  const resize=()=>{if(!partySparkleCanvas)return;const d=Math.min(devicePixelRatio||1,1);partySparkleCanvas.width=Math.floor(innerWidth*d);partySparkleCanvas.height=Math.floor(innerHeight*d);partySparkleCtx.setTransform(d,0,0,d,0,0);partySparkles=Array.from({length:48},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,vx:(Math.random()-.5)*.32,vy:.25+Math.random()*.65,size:.8+Math.random()*1.8,alpha:.25+Math.random()*.6,glow:2+Math.random()*5,color:["#ff69d4","#7cf7ff","#fff1a6","#a8ffce","#d9a6ff","#ffffff"][Math.floor(Math.random()*6)],star:Math.random()>.78,twinkle:Math.random()*6.28,twinkleSpeed:.025+Math.random()*.05}));};
  resize();partySparkleCanvas._resize=resize;window.addEventListener("resize",resize);partySparkleFrame();
}
function stopPartySparkles(){if(partySparkleRAF)cancelAnimationFrame(partySparkleRAF);partySparkleRAF=0;if(partySparkleCanvas?._resize)window.removeEventListener("resize",partySparkleCanvas._resize);partySparkleCanvas?.remove();partySparkleCanvas=null;partySparkleCtx=null;partySparkles=[];}
function isPartyModeActive(){return document.body.classList.contains("party-mode-active");}
function setPartyMode(enabled){
  if(enabled&&!canUsePartyMode()){toast("Party Mode is available to SUPER_ADMIN and higher ranks.");return;}
  const active=!!enabled;document.body.classList.toggle("party-mode-active",active);let player=document.getElementById("partyModePlayer");
  if(active){startPartySparkles();if(!player){player=document.createElement("iframe");player.id="partyModePlayer";player.title="Party Mode music";player.allow="autoplay; encrypted-media; picture-in-picture";player.referrerPolicy="strict-origin-when-cross-origin";player.className="party-mode-player";player.setAttribute("tabindex","-1");document.body.appendChild(player);}
    player.src="https://www.youtube-nocookie.com/embed/HIiJ2Q5gFAE?autoplay=1&start=20&playsinline=1&controls=0&rel=0"+(partySoundEnabled?"":"&mute=1");player.style.display="block";
  }else{stopPartySparkles();if(player){player.src="about:blank";player.remove();}}
  const toggle=document.getElementById("togglePartyMode");if(toggle)toggle.textContent=active?"🎉 Turn Party Mode Off":"🎉 Turn Party Mode On";const soundToggle=document.getElementById("togglePartySound");if(soundToggle)soundToggle.textContent=partySoundEnabled?"🔊 Sound On":"🔇 Sound Off";
}
/* ---------------- MALefICENT ARCADE ---------------- */
let arcadeGameTimer=null,arcadeInterval=null;
function renderArcade(){
  const root=mcGetById("gamesRoot");if(!root)return;
  if(arcadeGameTimer){clearTimeout(arcadeGameTimer);arcadeGameTimer=null;}if(arcadeInterval){clearInterval(arcadeInterval);arcadeInterval=null;}
  root.innerHTML=`
    <section class="arcade-home">
      <div class="arcade-game-grid">
        <button class="arcade-game-card" data-arcade-game="memory"><span class="arcade-card-icon arcade-violet">🧠</span><span class="arcade-card-copy"><b>Memory Match</b><small>Flip cards, find pairs, beat your best.</small><em>Solo · Focus</em></span><span class="arcade-play">Play ↗</span></button>
        <button class="arcade-game-card" data-arcade-game="tic"><span class="arcade-card-icon arcade-pink">⭕</span><span class="arcade-card-copy"><b>Tic-Tac-Toe</b><small>A classic head-to-head challenge.</small><em>2 players · Same device</em></span><span class="arcade-play">Play ↗</span></button>
        <button class="arcade-game-card" data-arcade-game="reaction"><span class="arcade-card-icon arcade-mint">⚡</span><span class="arcade-card-copy"><b>Reaction Rush</b><small>Wait for the signal, then tap fast.</small><em>Solo · Reflex</em></span><span class="arcade-play">Play ↗</span></button>
        <button class="arcade-game-card" data-arcade-game="number"><span class="arcade-card-icon arcade-gold">🔢</span><span class="arcade-card-copy"><b>Number Sprint</b><small>Solve quick puzzles before time runs out.</small><em>Solo · 30 seconds</em></span><span class="arcade-play">Play ↗</span></button>
      </div>
      <div class="arcade-footnote">✧ Your game progress stays in this session. Multiplayer matchmaking and cross-device scores aren’t enabled in this arcade yet.</div>
    </section>`;
  root.querySelectorAll("[data-arcade-game]").forEach(btn=>btn.onclick=()=>launchArcadeGame(btn.dataset.arcadeGame));
}
async function loadDoodleLibrary(){
  const list=mcGetById("doodleLibrary");if(!list)return;
  try{
    const data=await api("/api/doodles");
    const drawings=Array.isArray(data.doodles)?data.doodles:[];
    list.innerHTML=drawings.length?drawings.map(d=>`<article class="card doodle-library-item"><div><b>${esc(d.title||"Untitled doodle")}</b><p class="muted">${esc(fmt(d.createdAt||d.created_at))}</p></div><div class="toolbar"><button type="button" data-doodle-view="${esc(d.id)}">View</button><button type="button" data-doodle-delete="${esc(d.id)}">Delete</button></div></article>`).join(""):'<p class="muted">No saved drawings yet. Open Doodle Studio and save your first drawing.</p>';
    list.querySelectorAll("[data-doodle-view]").forEach(btn=>btn.onclick=async()=>{
      btn.disabled=true;
      try{
        const result=await api("/api/doodles/"+encodeURIComponent(btn.dataset.doodleView)+"/image");
        if(!/^data:image\/png;base64,/.test(String(result.image||"")))throw Error("Saved drawing image is invalid.");
        modal(`<div class="doodle-preview"><div class="news-card-top"><h3>${esc(result.title||"Saved doodle")}</h3><button type="button" class="mini" id="doodlePreviewClose">×</button></div><img id="doodlePreviewImage" src="${esc(result.image)}" alt="Saved doodle preview"><p class="muted" id="doodlePreviewStatus">Loading saved drawing…</p></div>`);
        mcGetById("doodlePreviewClose")?.addEventListener("click",closeModal);
        const preview=mcGetById("doodlePreviewImage"),status=mcGetById("doodlePreviewStatus");
        preview?.addEventListener("load",()=>{if(status)status.remove();});
        preview?.addEventListener("error",()=>{if(status)status.textContent="This saved drawing image could not be decoded. Your saved record has not been deleted.";});
        // Data URLs can finish decoding before listeners are attached on fast devices.
        if(preview?.complete&&preview.naturalWidth>0)status?.remove();
      }catch(e){toast(e.message||"Could not open drawing.");}
      finally{btn.disabled=false;}
    });
    list.querySelectorAll("[data-doodle-delete]").forEach(btn=>btn.onclick=async()=>{
      if(!confirm("Delete this saved drawing?"))return;
      btn.disabled=true;
      try{await api("/api/doodles/"+encodeURIComponent(btn.dataset.doodleDelete),{method:"DELETE"});toast("Saved drawing deleted.");await loadDoodleLibrary();}
      catch(e){toast(e.message||"Could not delete drawing.");btn.disabled=false;}
    });
  }catch(e){list.innerHTML='<p class="error">'+esc(e.message||"Could not load saved drawings.")+'</p>';}
}
function launchArcadeGame(game){
  const root=mcGetById("gamesRoot");if(!root)return;
  if(arcadeGameTimer){clearTimeout(arcadeGameTimer);arcadeGameTimer=null;}if(arcadeInterval){clearInterval(arcadeInterval);arcadeInterval=null;}
  const back='<button class="mini arcade-back" data-arcade-back>← All games</button>';
  if(game==="memory"){
    const symbols=["🌙","🦇","🕷️","🖤","🔮","🥀","🗝️","✨"];
    const cards=[...symbols,...symbols].sort(()=>Math.random()-.5).map((symbol,i)=>({symbol,id:i,open:false,matched:false}));
    let moves=0,found=0,locked=false;
    const draw=()=>{root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>🧠</span><div><h2>Memory Match</h2><p>Find every matching pair.</p></div><b>'+found+'/8 pairs</b></header><div class="arcade-game-stats"><span>Moves <b>'+moves+'</b></span><span>Pairs <b>'+found+'/8</b></span></div><div class="memory-board">'+cards.map(c=>'<button class="memory-card '+(c.matched?'matched':c.open?'revealed':'')+'" data-memory="'+c.id+'" '+(c.matched||c.open?'disabled':'')+' aria-label="'+(c.matched||c.open?c.symbol:'Hidden card')+'">'+(c.matched||c.open?c.symbol:'✦')+'</button>').join('')+'</div><p class="arcade-status">'+(found===8?'✨ Perfect match! You cleared the board in '+moves+' moves.':'Tap two cards to reveal their symbols.')+'</p><button class="primary" data-memory-restart>↻ Restart</button></section>';bindBack();root.querySelectorAll('[data-memory]').forEach(b=>b.onclick=()=>{if(locked)return;const c=cards.find(x=>x.id===Number(b.dataset.memory));if(!c||c.matched||c.open)return;c.open=true;const open=cards.filter(x=>x.open&&!x.matched);drawKeepMemory();if(open.length===2){moves++;locked=true;if(open[0].symbol===open[1].symbol){open.forEach(x=>{x.matched=true;x.open=false});found++;locked=false;draw()}else arcadeGameTimer=setTimeout(()=>{open.forEach(x=>x.open=false);locked=false;draw()},700)}});root.querySelector('[data-memory-restart]').onclick=()=>launchArcadeGame('memory');};
    const drawKeepMemory=()=>{cards.filter(c=>c.open&&!c.matched).forEach(c=>{const b=root.querySelector('[data-memory="'+c.id+'"]');if(b){b.classList.add('revealed');b.textContent=c.symbol;b.disabled=true;}})};
    draw();return;
  }
  if(game==="tic"){
    let board=Array(9).fill(""),turn="X",done=false;
    const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const draw=()=>{const winner=wins.find(line=>line.every(i=>board[i]&&board[i]===board[line[0]]));done=!!winner||board.every(Boolean);root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>⭕</span><div><h2>Tic-Tac-Toe</h2><p>Pass the device and take turns.</p></div></header><div class="tic-status">'+(winner?'🎉 Player '+board[winner[0]]+' wins!':done?'It’s a draw!':'Player '+turn+'’s turn')+'</div><div class="tic-board">'+board.map((v,i)=>'<button class="tic-cell '+(v==='X'?'tic-x':v==='O'?'tic-o':'')+'" data-tic="'+i+'" '+(v||done?'disabled':'')+'>'+v+'</button>').join('')+'</div><button class="primary" data-tic-reset>Play again</button></section>';bindBack();root.querySelectorAll('[data-tic]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.tic);if(done||board[i])return;board[i]=turn;turn=turn==="X"?"O":"X";draw()});root.querySelector('[data-tic-reset]').onclick=()=>launchArcadeGame('tic')};
    draw();return;
  }
  if(game==="reaction"){
    let phase="ready",started=0,delay=0;
    const draw=(message)=>{root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>⚡</span><div><h2>Reaction Rush</h2><p>Tap only when the panel turns green.</p></div></header><button class="reaction-pad '+phase+'" id="reactionPad">'+(phase==="ready"?"Start test":phase==="wait"?"Wait for green…":phase==="go"?"TAP NOW!":phase==="early"?"Too early! Try again":message||"Your time")+'</button><p class="arcade-status" id="reactionResult">'+(phase==="result"?message:"Keep your eyes on the signal.")+'</p></section>';bindBack();const pad=mcGetById("reactionPad");if(pad)pad.onclick=()=>{if(phase==="ready"||phase==="early"||phase==="result"){phase="wait";draw();delay=900+Math.random()*2600;arcadeGameTimer=setTimeout(()=>{phase="go";started=Date.now();draw()},delay)}else if(phase==="wait"){if(arcadeGameTimer)clearTimeout(arcadeGameTimer);phase="early";draw()}else if(phase==="go"){const ms=Date.now()-started;phase="result";draw(ms+" ms — "+(ms<250?"Lightning fast!":ms<400?"Nice reflexes!":"Try to beat that time."))}}};
    draw();return;
  }
  if(game==="number"){
    let score=0,left=30,current=null,ended=false;
    const question=()=>{const a=1+Math.floor(Math.random()*20),b=1+Math.floor(Math.random()*20),op=Math.random()<.5?"+":"−";return {text:a+" "+op+" "+b,value:op==="+"?a+b:a-b,options:[]}};
    const draw=()=>{if(ended){root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>🔢</span><div><h2>Number Sprint</h2><p>Round complete.</p></div></header><div class="number-finish"><b>'+score+'</b><span>correct answers</span></div><button class="primary" data-number-restart>Run it back</button></section>';bindBack();root.querySelector('[data-number-restart]').onclick=()=>launchArcadeGame('number');return}
      if(!current)current=question();const opts=[current.value,current.value+1,current.value-2,current.value+3].sort(()=>Math.random()-.5);
      root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>🔢</span><div><h2>Number Sprint</h2><p>Answer as many as you can in 30 seconds.</p></div></header><div class="number-stats"><span>Score <b>'+score+'</b></span><span>Time <b>'+left+'s</b></span></div><div class="number-question">'+current.text+' = ?</div><div class="number-options">'+opts.map(n=>'<button data-number="'+n+'">'+n+'</button>').join('')+'</div><p class="arcade-status" id="numberStatus">Choose the correct answer.</p></section>';bindBack();root.querySelectorAll('[data-number]').forEach(b=>b.onclick=()=>{if(Number(b.dataset.number)===current.value){score++;current=null;}else{const status=mcGetById("numberStatus");if(status)status.textContent="Not quite — keep going!";return}draw()});
    };
    draw();arcadeInterval=setInterval(()=>{left--;if(left<=0){clearInterval(arcadeInterval);arcadeInterval=null;ended=true;draw()}else{const time=root.querySelector('.number-stats b:last-child');if(time)time.textContent=left+'s'}},1000);
    return;
  }
}
function bindBack(){const b=mcGetById("gamesRoot")?.querySelector("[data-arcade-back]");if(b)b.onclick=renderArcade;}
function openDoodleComposer(dmTarget=null){
  const canShare=!!dmTarget||!!state.currentRoom&&canFeature('doodle_studio_share');
  if(!canShare){toast('Doodle Studio sharing is not available for your account.');return;}
  modal(`<div class="doodle-modal"><div class="doodle-head"><h2>🖌️ Doodle Studio</h2><button type="button" class="mini" id="doodleClose">×</button></div>
    <div class="doodle-tools doodle-compact-tools">
      <button type="button" id="doodleEraser" aria-pressed="false" title="Toggle eraser">🧽 Eraser</button>
      <div class="doodle-palette-wrap"><button type="button" id="doodlePaletteToggle" title="Choose drawing color"><span id="doodleColorChip"></span> 🎨</button><div id="doodlePalette" class="doodle-palette" hidden>${['#111111','#FFFFFF','#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#32ADE6','#007AFF','#5856D6','#AF52DE','#FF2D55','#8B4513','#808080','#FFC0CB','#9B9B9B','#7CFC00','#00FFFF'].map(c=>'<button type="button" class="doodle-swatch" data-doodle-color="'+c+'" style="--swatch:'+c+'" aria-label="Choose '+c+'"></button>').join('')}</div></div>
      <button type="button" id="doodleUndo" title="Undo">↩️</button><label class="doodle-size-control">Size <input type="range" id="doodleSize" min="2" max="24" value="5"></label>
    </div>
    <canvas id="doodleCanvas" width="900" height="620" aria-label="Draw your doodle here"></canvas>
    <div class="doodle-footer"><button type="button" class="primary" id="doodleSend">➤ ${dmTarget?'Send in PM':'Send to Room'}</button></div></div>`);
  const canvas=mcGetById('doodleCanvas'),ctx=canvas.getContext('2d');canvas.style.touchAction='none';canvas.style.userSelect='none';ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
  let drawing=false,erase=false,color='#111111',size=5,history=[];
  const snapshot=()=>{try{history.push(ctx.getImageData(0,0,canvas.width,canvas.height));if(history.length>20)history.shift()}catch{}};
  snapshot();
  const point=e=>{const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}};
  canvas.onpointerdown=e=>{e.preventDefault();drawing=true;canvas.setPointerCapture?.(e.pointerId);const p=point(e);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=erase?'#ffffff':color;ctx.lineWidth=size;ctx.lineTo(p.x+.01,p.y+.01);ctx.stroke();};
  canvas.onpointermove=e=>{if(!drawing)return;e.preventDefault();const p=point(e);ctx.strokeStyle=erase?'#ffffff':color;ctx.lineWidth=size;ctx.lineTo(p.x,p.y);ctx.stroke();};
  const finish=()=>{if(drawing){drawing=false;snapshot()}};canvas.onpointerup=finish;canvas.onpointercancel=finish;
  const eraserBtn=mcGetById('doodleEraser');
  eraserBtn.onclick=()=>{erase=!erase;eraserBtn.classList.toggle('active',erase);eraserBtn.setAttribute('aria-pressed',String(erase));};
  const palette=mcGetById('doodlePalette'),paletteToggle=mcGetById('doodlePaletteToggle');
  paletteToggle.onclick=()=>{palette.hidden=!palette.hidden;};
  palette.querySelectorAll('[data-doodle-color]').forEach(btn=>btn.onclick=()=>{color=btn.dataset.doodleColor;erase=false;eraserBtn.classList.remove('active');eraserBtn.setAttribute('aria-pressed','false');mcGetById('doodleColorChip').style.background=color;palette.hidden=true;});
  mcGetById('doodleSize').oninput=e=>size=Number(e.target.value);
  mcGetById('doodleUndo').onclick=()=>{if(history.length>1){history.pop();ctx.putImageData(history[history.length-1],0,0)}};
  mcGetById('doodleClose').onclick=closeModal;
  mcGetById('doodleSend')?.addEventListener('click',async()=>{const btn=mcGetById('doodleSend');btn.disabled=true;btn.textContent='Sending…';try{
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not export the doodle.')),'image/png'));
    const file=new File([blob],'maleficent-doodle.png',{type:'image/png'}),form=new FormData();form.append('text','');form.append('file',file);
    if(dmTarget){const data=await api('/api/dm/'+encodeURIComponent(dmTarget),{method:'POST',body:form});if(data.message&&String(state.dmUserId)===String(dmTarget)){state.dmMessages=state.dmMessages||[];state.dmMessages.push(data.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(data.message,state.dmMessages,state.dmPeerUser||{}));list.scrollTop=list.scrollHeight;}}closeModal();toast('Doodle sent privately!');}
    else{const data=await api('/api/rooms/'+encodeURIComponent(state.currentRoom)+'/messages',{method:'POST',body:form});if(data.message&&String(data.message.roomId)===String(state.currentRoom))appendMessage(data.message);closeModal();toast('Doodle sent to the room!');}
  }catch(e){btn.disabled=false;btn.textContent='➤ Send to Room';toast(e.message||'Could not send doodle.')}});
}
mcGetById('doodleBtn')?.addEventListener('click',()=>openDoodleComposer());


async function openReelSharePicker(dmTarget=null){
  try{
    const data=await api("/api/wall");
    const videos=(data.posts||[]).filter(p=>/\.(mp4|webm|ogg)(\?|$)/i.test(String(p.media_url||"")));
    if(!videos.length){toast("No published Reels yet. Upload a video post in Shadow Feed first.");return;}
    const currentRoom=(state.rooms||[]).find(r=>String(r.id)===String(state.currentRoom||""));
    const targetLabel=dmTarget?(state.dmPeerUser?.displayName||"private chat"):(currentRoom?.name||"current room");
    modal('<div class="reel-picker"><h2>🎬 Share a Reel to '+esc(targetLabel)+'</h2><p class="muted">Choose a video from Shadow Feed. Choose a video to send to the selected conversation or room.</p><div class="reel-picker-list">'+videos.map(p=>'<button type="button" class="reel-picker-item" data-share-reel="'+esc(p.id)+'"><video muted playsinline preload="metadata" src="'+esc(p.media_url)+'"></video><span><b>@'+esc(p.username||"Member")+'</b><small>'+esc(p.content||"Shadow Reel")+'</small></span><strong>Send ↗</strong></button>').join('')+'</div></div>');
    document.querySelectorAll('[data-share-reel]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;const postId=button.dataset.shareReel,post=videos.find(v=>String(v.id)===String(postId));closeModal();if(dmTarget){try{const fd=new FormData();fd.append('text',String(post?.media_url||''));const sent=await api('/api/dm/'+encodeURIComponent(dmTarget),{method:'POST',body:fd});if(sent.message&&String(state.dmUserId)===String(dmTarget)){state.dmMessages=state.dmMessages||[];state.dmMessages.push(sent.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(sent.message,state.dmMessages,state.dmPeerUser||{}));list.scrollTop=list.scrollHeight;}}toast('Reel link sent privately.');}catch(error){toast(error.message||'Could not send Reel.');}}else await sendReelToCurrentRoom(postId);}));
  }catch(error){toast(error.message||"Could not load Reels.");}
}
mcGetById('reelComposerBtn')?.addEventListener('click',openReelSharePicker);

const composer=mcGetById("composer");
if(composer && !composer.dataset.submitBound){
  composer.dataset.submitBound="true";
  composer.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.user){toast("Your session is not ready. Please log in again.");return;}
    if(!state.currentRoom){toast("Join a room before sending a message.");return;}
    const input=mcGetById("message"),fileInput=mcGetById("file"),sendButton=composer.querySelector(".send");
    const textValue=(input?.value||"").trim(),file=fileInput?.files?.[0];
    // /clear uses the same permission-checked, evidence-preserving room clear endpoint as the room controls.
    if(/^\/clear(?:\s|$)/i.test(textValue)){
      if(file){toast("Send /clear without an attachment.");return;}
      if(input)input.value="";
      if(sendButton){sendButton.disabled=true;sendButton.textContent="Clearing…";}
      try{
        const result=await api(`/api/rooms/${encodeURIComponent(state.currentRoom)}/clear`,{method:"POST"});
        state.messages=(state.messages||[]).filter(m=>String(m.roomId)!==String(state.currentRoom));
        if(mcGetById("messages"))mcGetById("messages").innerHTML="";
        toast("Room cleared. "+Number(result.removed||0)+" messages removed.");
      }catch(error){
        toast(error.message||"Could not clear room.");
      }finally{
        if(sendButton){sendButton.disabled=false;sendButton.textContent="Send";}
        input?.focus();
      }
      return;
    }
    // /mode is a local command: open the presence-mode controls instead of posting it as chat text.
    if(/^\/mode(?:\s|$)/i.test(textValue)){
      if(input)input.value="";
      openPresenceModes();
      return;
    }
    if(!textValue&&!file){input?.focus();return;}
    const form=new FormData();
    form.append("text",textValue);
    if(file)form.append("file",file);
    if(state.replyTo)form.append("replyTo",String(state.replyTo));
    if(sendButton){sendButton.disabled=true;sendButton.textContent="Sending…";}
    try{
      const result=await api("/api/rooms/"+encodeURIComponent(state.currentRoom)+"/messages",{method:"POST",body:form,uploadProgress:!!file});
      if(result.guide){
        const rows=(result.commands||[]).map(item=>'<div style="padding:10px 12px;border:1px solid var(--border,#2a2a2a);border-radius:10px;background:rgba(117, 117, 117, .07);margin:7px 0"><b style="color:#c1c1c1">'+esc(item.usage||("/"+item.name))+'</b><div style="font-size:13px;margin-top:4px">'+esc(item.description||"")+'</div></div>').join("");
        modal('<div class="guide-command-dialog"><h2>📖 Your Command Guide</h2><p class="muted">Commands available to your <b>'+esc(result.rank||state.user.rank||"MEMBER")+'</b> rank only.</p><div style="max-height:55vh;overflow:auto;padding-right:3px">'+(rows||'<p class="muted">No commands are currently available for your rank.</p>')+'</div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="primary" onclick="closeModal()">Close</button></div></div>');
        if(input)input.value="";
        input?.focus();
        return;
      }
      if(result.message)appendMessage(result.message);
      // The API response renders the sender copy; Socket.IO delivers it to other room members.
      if(input)input.value="";
      if(fileInput)fileInput.value="";
      const fileName=mcGetById("fileName");if(fileName)fileName.textContent="";
      if(state.replyTo!==null&&typeof cancelReply==="function")cancelReply();
      input?.focus();
    }catch(error){
      toast(error.message||"Could not send message.");
      if(String(error.message||"").toLowerCase().includes("login required")){
        // Preserve the typed message and do not silently navigate away.
        toast("Your login session expired. Please log in again.");
      }
    }finally{
      if(sendButton){sendButton.disabled=false;sendButton.textContent="Send";}
    }
  });
}

mcGetById("message").oninput = () => {
  if (
    state.socket &&
    state.currentRoom
  ) {
    state.socket.emit("typing", {
      roomId: state.currentRoom,
      user: state.user.displayName,
      typing:
        mcGetById("message").value.length > 0
    });
  }
};



function replyMsg(id) {
  if (!state.user) {
    toast("Please login first.");
    return;
  }

  const message = state.messages?.find(
    m => String(m.id) === String(id)
  );

  if (!message) {
    toast("Original message could not be found.");
    return;
  }

  state.replyTo = message.id;

  const author =
    message.displayName ||
    message.username ||
    "User";

  const preview =
    message.text ||
    (message.attachment
      ? "📎 Attachment"
      : "Message");

  mcGetById("replyBar").innerHTML = `
    <div class="replybar-content">
      <div>
        <strong>↪ Replying to ${esc(author)}</strong>
        <div class="reply-preview">
          ${esc(preview)}
        </div>
      </div>

      <button
        type="button"
        class="reply-cancel"
        onclick="cancelReply()"
      >
        ✕
      </button>
    </div>
  `;

  mcGetById("replyBar").classList.remove("hidden");

  mcGetById("message").focus();
}


// Double-click (desktop) or double-tap (touch) a message bubble to quote it.
(function enableMessageDoubleTapQuote(){
  let lastTouch = { id: null, time: 0 };
  document.addEventListener("pointerup", event => {
    if(event.pointerType !== "touch") return;
    const target=event.target;
    if(!(target instanceof Element) || target.closest("button,a,input,textarea,audio,video,iframe,.msg-actions,.message-actions-menu")) return;
    const msg=target.closest(".msg[data-mid]");
    if(!msg || !target.closest(".msg-text,.message-image,.chat-gif,.quoted,.msg-body")) return;
    const id=msg.dataset.mid, now=Date.now();
    if(lastTouch.id===id && now-lastTouch.time<360){
      lastTouch={id:null,time:0};
      replyMsg(id);
    }else lastTouch={id,time:now};
  }, {passive:true});
  document.addEventListener("dblclick", event => {
    const target=event.target;
    if(!(target instanceof Element) || target.closest("button,a,input,textarea,audio,video,iframe,.msg-actions,.message-actions-menu")) return;
    const msg=target.closest(".msg[data-mid]");
    if(!msg || !target.closest(".msg-text,.message-image,.chat-gif,.quoted,.msg-body")) return;
    replyMsg(msg.dataset.mid);
  });
})();

function cancelReply() {
  state.replyTo = null;

  mcGetById("replyBar").innerHTML = "";

  mcGetById("replyBar").classList.add(
    "hidden"
  );
}

// Delegated quote-card tap handling for mobile.
document.addEventListener("click",function(event){
 const card=event.target.closest("[data-quote-jump]");
 if(!card)return;
 event.preventDefault();event.stopPropagation();
 const id=card.getAttribute("data-quote-id");if(!id)return;
 card.getAttribute("data-quote-jump")==="dm"?jumpToDMMessage(id):jumpToMessage(id);
},true);
document.addEventListener("keydown",function(event){
 if(event.key!=="Enter"&&event.key!==" ")return;
 const card=event.target.closest("[data-quote-jump]");if(!card)return;
 event.preventDefault();const id=card.getAttribute("data-quote-id");if(!id)return;
 card.getAttribute("data-quote-jump")==="dm"?jumpToDMMessage(id):jumpToMessage(id);
},true);

async function jumpToMessage(id) {
  const targetId=String(id);
  const findTarget=()=>Array.from(document.querySelectorAll("[data-mid]")).find(node=>String(node.dataset.mid)===targetId);
  let element=findTarget();
  const roomId=String(state.currentRoom?.id||state.currentRoom||"");
  if(!element&&roomId){
    try{await refreshRoomMessageList(roomId,{force:true});}catch(error){console.warn("Quote target refresh failed",error);}
    element=findTarget();
  }
  if(!element&&roomId){
    try{
      const result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages/"+encodeURIComponent(targetId));
      if(result?.message&&String(state.currentRoom?.id||state.currentRoom||"")===roomId){
        const target={...result.message,roomId};
        const merged=new Map((state.messages||[]).map(m=>[String(m.id),m]));
        merged.set(targetId,target);
        state.messages=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
        const list=mcGetById("messages");if(list)list.innerHTML=state.messages.map(messageHTML).join("");
        element=findTarget();
      }
    }catch(error){console.warn("Targeted quote lookup failed",error);}
  }
  if(!element){toast("Original message could not be found or is no longer available.");return;}
  element.scrollIntoView({behavior:"smooth",block:"center"});
  element.classList.add("quote-highlight");
  setTimeout(()=>element.classList.remove("quote-highlight"),2200);
}

async function editMsg(id) {
  const element =
    document.querySelector(
      `[data-mid="${id}"] .msg-text`
    );

  if (!element) return;

  const text =
    element.textContent;

  const updated =
    prompt("Edit message:", text);

  if (updated === null) return;

  try {
    await api(`/api/messages/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        text: updated
      })
    });
  } catch (error) {
    toast(error.message);
  }
}

async function deleteMsg(id) {
  if (!confirm("Delete this message?")) {
    return;
  }

  try {
    await api(`/api/messages/${id}`, {
      method: "DELETE"
    });

    const element =
      document.querySelector(
        `[data-mid="${id}"]`
      );

    if (element) {
      element.remove();
    }
  } catch (error) {
    toast(error.message);
  }
}

async function reactMsg(id, emoji) {
  try {
    const result = await api(
      `/api/messages/${encodeURIComponent(id)}/reaction`,
      {
        method: "POST",
        body: JSON.stringify({ emoji })
      }
    );
    // Update this browser immediately from the server-confirmed reaction,
    // even if the Socket.IO update arrives late or the socket reconnects.
    if (result.message) {
      const message = result.message;
      const messages = state.messages || [];
      const index = messages.findIndex(item => String(item.id) === String(message.id));
      if (index >= 0) messages[index] = message;
      else messages.push(message);
      state.messages = messages;
      const element = document.querySelector(`[data-mid="${CSS.escape(String(message.id))}"]`);
      if (element) element.outerHTML = messageHTML(message);
    }
  } catch (error) {
    toast(error.message || "Could not send reaction.");
  }
}

async function pinMsg(id) {
  try {
    await api(
      `/api/messages/${id}/pin`,
      {
        method: "POST"
      }
    );
  } catch (error) {
    toast(error.message);
  }
}

async function saveMsg(id) {
  try {
    const data =
      await api(
        `/api/messages/${id}/save`,
        {
          method: "POST"
        }
      );

    toast(data.saved ? "Message saved" : "Removed from saved");
    if(state.view==='saved') await loadSavedMessages();
  } catch (error) {
    toast(error.message);
  }
}

async function reportMsg(id) {
  const reason =
    prompt(
      "Reason for report:",
      "Rule breaking message"
    );

  if (reason === null) return;

  try {
    await api(
      `/api/messages/${id}/report`,
      {
        method: "POST",
        body: JSON.stringify({
          category: "Other",
          reason
        })
      }
    );

    toast("Report submitted.");
  } catch (error) {
    toast(error.message);
  }
}

/* ---------------- USERS ---------------- */

function getUserAge(user){
  const raw=user?.birthDate||user?.dateOfBirth||user?.birth_date;
  if(!raw)return null;
  const date=new Date(raw);
  if(Number.isNaN(date.getTime()))return null;
  const now=new Date();
  let age=now.getFullYear()-date.getFullYear();
  if(now.getMonth()<date.getMonth()||(now.getMonth()===date.getMonth()&&now.getDate()<date.getDate()))age--;
  return age>=0&&age<=120?age:null;
}
async function loadUsers(){
  // Keep legacy callers on the current People panel instead of the retired Users page.
  return renderOnline(onlinePanelTab);
}

function invisibleDot(user){return user?.invisible?'<i class="invisible-staff-dot" title="Invisible mode active"></i>':'';}
function moderationStatusTags(user){
  const tags=[];
  const activeUntil=value=>{if(value==null||value==='')return false;const n=Number(value);const time=Number.isFinite(n)&&n>0?n:Date.parse(value);return Number.isFinite(time)&&time>Date.now();};
  if(user?.banned===true||user?.banned==='true')tags.push('<span class="user-moderation-tag is-banned" title="This user is banned" aria-label="Banned">🚫</span>');
  if(activeUntil(user?.mutedUntil))tags.push('<span class="user-moderation-tag is-muted" title="This user is muted" aria-label="Muted">✋🏼</span>');
  if(activeUntil(user?.kickedUntil))tags.push('<span class="user-moderation-tag is-kicked" title="This user is kicked until the action expires" aria-label="Kicked">🦶🏼</span>');
  return tags.length?'<span class="user-moderation-tags" aria-label="Moderation status">'+tags.join('')+'</span>':'';
}
function invisibleToggleMarkup(user,compact=false){
  if(String(user?.id)!==String(state.user?.id)||!canFeature("invisible_mode"))return "";
  const enabled=!!user.invisible;
  return `<button type="button" class="mini invisible-mode-toggle" title="${enabled?"Turn invisible mode off":"Turn invisible mode on"}" aria-label="Toggle invisible mode" onclick="toggleInvisibleMode(event)">${enabled?"😈":"👿"}${compact?"":" "+(enabled?"Invisible on":"Invisible off")}</button>`;
}
async function toggleInvisibleMode(event){
  event?.preventDefault?.();
  event?.stopPropagation?.();
  if(!canFeature("invisible_mode")){toast("Your rank has not been granted invisible mode.");return;}
  const enabled=!state.user?.invisible;
  try{
    const result=await api("/api/me/invisible",{method:"POST",body:JSON.stringify({enabled})});
    state.user.invisible=!!result.invisible;
    toast(state.user.invisible?"Invisible mode enabled. Staff can still see you.":"Invisible mode disabled.");
    await Promise.all([loadUsers().catch(()=>{}),renderOnline(onlinePanelTab).catch(()=>{})]);
  }catch(error){toast(error.message||"Could not change invisible mode.");}
}

function userCard(user) {
  const displayName = user.displayName || user.username || "User";
  const onlineNow = !!(user.online || user.isOnline || user.status === "online");
  return `
    <article class="user-card instagram-user-card horizontal-user-card" role="button" tabindex="0"
      onclick="openQuickUserCard('${esc(user.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openQuickUserCard('${esc(user.id)}')}"
      aria-label="Open actions for ${esc(displayName)}">
      <span class="instagram-avatar-ring">${avatar(user)}</span>
      <span class="horizontal-user-details">
        <b class="instagram-user-name">${esc(displayName)}</b>
        <small class="instagram-user-handle mc-username-handle mc-username-effect-target" data-username="${esc(user.username)}" data-user-id="${esc(user.id)}">@${esc(user.username)} ${invisibleDot(user)} ${moderationStatusTags(user)}</small>
        <span class="instagram-user-rank">${({ROOM_MODERATOR:"🛡️ Room Moderator",ROOM_ADMIN:"👑 Room Admin",ROOM_OWNER:"🎩 Room Owner"})[state.roomRankByUser?.[String(user.id)]] ? esc(({ROOM_MODERATOR:"🛡️ Room Moderator",ROOM_ADMIN:"👑 Room Admin",ROOM_OWNER:"🎩 Room Owner"})[state.roomRankByUser[String(user.id)]]) : rank(user.rank)}</span>
        <span class="instagram-user-meta"><span class="instagram-presence-dot ${onlineNow ? "is-online" : ""}"></span>${onlineNow ? "Online" : "Member"} <span>·</span> Lv ${Number(user.level || 1)}</span>
      </span>
      <span class="horizontal-user-chevron" aria-hidden="true">›</span>
    </article>
  `;
}

async function openQuickUserCard(id){
  // Render immediately from chat data so the card still opens if an older
  // deployed server does not yet expose the profile endpoint.
  const message=(state.messages||[]).find(m=>String(m.userId)===String(id));
  const localUser=message?{
    id:message.userId,username:message.username,displayName:message.displayName,
    rank:message.rank,avatar:message.avatar||"",level:message.level||1,
    age:message.age,gender:message.gender,countryFlag:message.countryFlag||message.flag||""
  }:null;
  let user=localUser, data={likedByMe:false,profileLikes:0};
  try{
    const response=await api(`/api/users/${encodeURIComponent(id)}/profile`);
    if(response.user){user={...localUser,...response.user};data=response;}
  }catch(error){
    if(!user){toast(error.message);return;}
  }
  if(!user){toast("User details are not available in this chat.");return;}
  const isSelf=String(user.id)===String(state.user.id);
  const countryFlag=user.countryFlag||user.flag||"";
  const quickBannerStyle=user.banner?`style="background-image:linear-gradient(180deg,rgba(0, 0, 0, .10),rgba(13, 13, 13, .78)),url('${esc(user.banner)}')!important;background-size:cover!important;background-position:center!important"`:'style="background-image:linear-gradient(160deg,#313131,#262626)"';
  modal(`<div class="quick-user-card">
    <div class="quick-user-top" ${quickBannerStyle}><span class="quick-user-level">⭐ ${Number(user.level||1)}</span><button class="quick-user-close" onclick="closeModal()" aria-label="Close">×</button>
    <div class="quick-user-avatar">${avatar(user)}</div><h2>${esc(user.displayName||user.username)}</h2>
    <p>${esc(user.age?user.age+" years":(user.dateOfBirth?"Member":""))}${user.gender?" · "+esc(user.gender):""}</p>${countryFlag?`<div class="quick-user-flag">${esc(countryFlag)}</div>`:""}
    <small>@${esc(user.username)}</small></div>
    <button class="quick-user-row" id="quickViewProfile"><span>👤</span><b>View profile</b><i>›</i></button>
    ${!isSelf?`<button class="quick-user-row" id="quickPrivate"><span>🟢</span><b>Private</b><i>›</i></button><button class="quick-user-row" id="quickAction"><span>✔️</span><b>Action</b><i>›</i></button>`:`<button class="quick-user-row" id="quickAction"><span>⚙️</span><b>Account actions</b><i>›</i></button>`}
  </div>`);
  mcGetById('quickViewProfile')?.addEventListener('click',()=>{openUser(user.id)});
  mcGetById('quickPrivate')?.addEventListener('click',()=>{closeModal();openDM(user.id)});
  mcGetById('quickAction')?.addEventListener('click',()=>{openProfileActionDrawer(user,data)});
}

async function openUser(id) {
  try {
    const data = await api(`/api/users/${encodeURIComponent(id)}/profile`);
    const user=data.user;
    try { const nr=await api(`/api/friends/${encodeURIComponent(id)}/nickname`); user._nickname=nr.nickname||nr.nicknameFromOther||''; } catch {} if(!user) return;
    renderUserProfileModal(user,data);
  } catch(error){ toast(error.message); }
}

function renderUserProfileModal(user,data={}){
  // Resolve equipped cosmetics locally for the viewed user's profile. These variables
  // previously existed only inside loadProfile(), causing a ReferenceError here.
  const cosmetics=Array.isArray(user.equippedCosmetics)?user.equippedCosmetics:[];
  const profileRingId=String(user.profileBorderId||user.profile_data?.profileBorderId||'default').replace(/[^a-z0-9-]/gi,'');
  const profileFrameId=String(user.profileFrameId||user.profile_data?.profileFrameId||'default').replace(/[^a-z0-9-]/gi,'');
  const frame=cosmetics.find(x=>x.category==='frame');
  const profileBadge=cosmetics.find(x=>x.category==='badge');
  const memberSince=user.createdAt?new Date(user.createdAt).toLocaleDateString():'Unknown';
  const lastSeen=user.privacy?.lastSeen!==false&&user.lastSeen?new Date(user.lastSeen).toLocaleString():'Hidden';
  const bannerStyle=user.banner?`style="--profile-cover:url('${esc(user.banner)}')"`:'';
  const isSelf=user.id===state.user.id;
  const liked=!!data.likedByMe;
  modal(`<div class="profile-modal kp-public-profile mc-profile-frame-${esc(profileFrameId)}" data-profile-ring="${esc(profileRingId)}" data-profile-frame="${esc(profileFrameId)}" data-sf-user-id="${esc(user.id)}" data-sf-is-self="${isSelf?'true':'false'}" >
    <div class="profile-banner" ${bannerStyle}>
      ${user.banner?`<img class="public-profile-cover-image" src="${esc(user.banner)}" alt="" aria-hidden="true" loading="eager">`: ""}
      <div class="equipped-profile-frame ${frame?esc(frame.id):''}" title="${frame?esc(frame.name):'Profile avatar'}">${avatar({...user,profileBorderId:profileRingId},'avatar big-avatar mc-public-profile-avatar')}</div>

      <div class="profile-stats"><div class="profile-stat-group"><span class="profile-stat"><span class="profile-stat-icon">⭐</span><span>${user.level||1}</span></span><span class="profile-stat"><span class="profile-stat-icon">✦</span><span>XP ${user.xp||0}</span></span>${!isSelf?`<button type="button" class="profile-stat profile-like-trigger" id="profileLikeBtn" aria-label="Like profile" aria-pressed="${liked}"><span class="profile-stat-icon">❤️</span><span class="profile-like-count">${Number(data.profileLikes??user.profileLikes??0).toLocaleString()}</span></button>`:""}</div><div class="profile-action-group">${!isSelf && (rankSystem.normalize(state.user?.rank)==="DEVELOPER" || (state.user?.username==="Maleficent" && rankSystem.normalize(state.user?.rank)==="OWNER") || canFeature("staff_rank_assignment")) ? `<button class="mini profile-rank-btn" id="profileRankBtn" title="Change rank" aria-label="Change rank">🏅</button>` : ""}${isSelf?'<button class="mini profile-edit-btn" id="profileEditBtn" title="Edit account" aria-label="Edit account">✏️</button><button class="mini profile-hamburger" id="profileMenuBtn" title="Profile actions">☰</button><button type="button" class="mini profile-close-btn" id="profileCloseBtn" title="Close profile" aria-label="Close profile">×</button>':'<button class="mini profile-hamburger" id="profileMenuBtn" title="Profile actions" aria-label="Profile actions">☰</button><button type="button" class="mini profile-close-btn" id="profileCloseBtn" title="Close profile" aria-label="Close profile">×</button>'+((canFeature("account_modifications")||canFeature("edit_email")||canFeature("change_password")||canFeature("manage_staff_accounts")) && canAccessStaffTarget(user) ? '<button class="mini profile-edit-btn" id="staffProfileEditBtn" title="Edit this member account" aria-label="Edit this member account">✏️</button>' : '')}</div></div>
      <div class="profile-rank">${rank(user.rank)}${user.verified?' · ✓ Verified':''}</div>
      <div class="profile-name mc-name-color-target mc-username-effect-target" data-username="${esc(user.username)}" data-user-id="${esc(user.id)}" data-name-color="${esc(user.settings?.usernameColor||user.profileColor||'')}" data-name-animation="${esc(user.settings?.usernameColorEffect||'none')}" data-color-effect="${esc(user.settings?.usernameColorEffect||'none')}" data-mc-effect="${esc(user.settings?.usernameDecorationEffect||'')}" style="--mc-color:${esc(user.settings?.usernameColor||user.profileColor||'currentColor')};--mc-strength:${Number(user.settings?.usernameColorIntensity||65)/100};--mc-speed:${Number(user.settings?.usernameColorSpeed||50)/100}">${esc(user.displayName)}${user._nickname?` <span class="nickname-badge">“${esc(user._nickname)}”</span>`:''}${nameStickerAccessory(user)}</div>



    </div>
    <div class="profile-tabs">
      <button class="profile-tab active" data-tab="info">Account</button>
      ${(user.privacy?.bio!==false||user.privacy?.country!==false||user.privacy?.location!==false||user.privacy?.pronouns!==false||user.privacy?.website!==false||user.privacy?.interests!==false)?'<button class="profile-tab" data-tab="about">About Me</button>':''}
      ${isSelf||user.privacy?.friends!==false?'<button class="profile-tab" data-tab="friends">Friends</button>':''}
      ${isSelf||user.privacy?.showGuestbook!==false?'<button class="profile-tab" data-tab="guestbook">📖 Guestbook</button>':''}
      ${isSelf||user.privacy?.showGifts!==false?'<button class="profile-tab" data-tab="gifts">🎁 Gifts</button>':''}
      ${isSelf||user.privacy?.photos!==false?'<button class="profile-tab" data-tab="photos">📷 Photos</button>':''}
      <button class="profile-tab" data-tab="more">More</button>
    </div>
    <div id="profileTabContent" class="profile-info"></div>
  </div>`);
  // Public profile avatar: bind to the frame itself, and resolve the image URL
  // at click time so lazy-loaded images and framed avatars both open reliably.
  const profileAvatarFrame=document.querySelector('#modal .profile-modal .equipped-profile-frame');
  if(profileAvatarFrame){
    profileAvatarFrame.setAttribute('role','button');
    profileAvatarFrame.setAttribute('tabindex','0');
    profileAvatarFrame.setAttribute('aria-label','Open profile picture');
    profileAvatarFrame.style.cursor='zoom-in';
    const openProfileAvatar=(event)=>{
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if(document.getElementById('profileAvatarViewer'))return;
      const profileAvatarImage=profileAvatarFrame.querySelector('.big-avatar img');
      const imageUrl=String(user.avatar||profileAvatarImage?.currentSrc||profileAvatarImage?.src||'').trim();
      if(!imageUrl){toast('This profile has no picture to open.');return;}
      const viewer=document.createElement('div');
      viewer.id='profileAvatarViewer';
      viewer.className='profile-avatar-viewer';
      viewer.setAttribute('role','dialog');
      viewer.setAttribute('aria-modal','true');
      viewer.setAttribute('aria-label','Profile picture');
      const image=document.createElement('img');
      image.src=imageUrl;
      image.alt=(user.displayName||user.username||'Profile picture')+' profile picture';
      image.loading='eager';
      image.decoding='async';
      const close=document.createElement('button');
      close.type='button';
      close.className='profile-avatar-viewer-close';
      close.setAttribute('aria-label','Close profile picture');
      close.textContent='×';
      const previousOverflow=document.body.style.overflow;
      const dismiss=()=>{
        viewer.remove();
        document.body.style.overflow=previousOverflow;
        document.removeEventListener('keydown',onKeyDown);
      };
      const onKeyDown=(keyEvent)=>{if(keyEvent.key==='Escape')dismiss();};
      close.addEventListener('click',dismiss);
      viewer.addEventListener('click',(clickEvent)=>{if(clickEvent.target===viewer)dismiss();});
      image.addEventListener('click',(clickEvent)=>clickEvent.stopPropagation());
      image.addEventListener('error',()=>{toast('Could not load this profile picture.');dismiss();});
      viewer.append(image,close);
      document.body.appendChild(viewer);
      document.body.style.overflow='hidden';
      document.addEventListener('keydown',onKeyDown);
      close.focus();
    };
    profileAvatarFrame.addEventListener('click',openProfileAvatar);
    profileAvatarFrame.addEventListener('keydown',(event)=>{
      if(event.key==='Enter'||event.key===' '){openProfileAvatar(event);}
    });
  }
  const bindProfileMusic=()=>{
    const box=mcGetById('profileTabContent'),audio=mcGetById('profileMusicAudio'),toggle=mcGetById('profileMusicToggle');
    if(!box||!audio||!toggle||toggle.dataset.bound)return;
    toggle.dataset.bound='1';
    const sync=()=>{const playing=!audio.paused&&!audio.ended;toggle.textContent=playing?'Ⅱ':'▶';toggle.setAttribute('aria-label',playing?'Pause profile music':'Play profile music');toggle.classList.toggle('playing',playing);};
    toggle.addEventListener('click',async()=>{try{if(audio.paused)await audio.play();else audio.pause();}catch{toast('This audio link could not be played.');}sync();});
    audio.addEventListener('play',sync);audio.addEventListener('pause',sync);audio.addEventListener('ended',sync);
  };
  const renderTab=(tab)=>{
    document.querySelectorAll('.profile-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
    const box=mcGetById('profileTabContent');
    if(tab==='info') { box.innerHTML=`
      ${user.profileMusicUrl?`<div class="profile-music-pill account-profile-music"><button type="button" class="profile-music-toggle" id="profileMusicToggle" aria-label="Play profile music">▶</button><span class="profile-music-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="profile-music-title">${esc(user.profileMusicTitle||'Profile music')}</span><audio id="profileMusicAudio" preload="none" src="${esc(safeProfileUrl(user.profileMusicUrl))}"></audio></div>`:''}
      <div class="profile-account-details public-profile-account-list">
        <div class="profile-info-row"><b>🏅 Rank</b><span>${rank(user.rank)}</span></div>
        <div class="profile-info-row"><b>⭐ Level</b><span>${user.level||1} · ${Number(user.xp||0).toLocaleString()} XP</span></div>
        <div class="profile-info-row"><b>💎 Diamonds</b><span>${Number(user.diamonds||0).toLocaleString()}</span></div>
        <div class="profile-info-row"><b>🪙 Gold</b><span>${Number(user.gold||0).toLocaleString()}</span></div>
        <div class="profile-info-row"><b>📅 Member since</b><span>${esc(memberSince)}</span></div>
        <div class="profile-info-row"><b>🏠 Status</b><span class="profile-live-status">${user.online?'Online':'Offline'}</span></div>
        <div class="profile-info-row"><b>🚪 Room</b><span class="profile-live-room">${user.online&&user.currentRoom?(user.currentRoom.icon?esc(user.currentRoom.icon)+' ':'')+esc(user.currentRoom.name||'Chat'):'Not in a room'}</span></div>
        ${user.privacy?.lastSeen!==false?'<div class="profile-info-row"><b>◉ Last seen</b><span>'+esc(lastSeen)+'</span></div>':''}
      </div>
      <div class="profile-actions">${!isSelf&&canFeature('profile_note')?`<button class="mini" id="profileNoteBtn">📝 Add Note <span id="profileNoteDot" style="display:none">●</span></button>${canFeature('profile_note')?'<button class="mini" id="profileFeatureBlockBtn">🚫 Feature Block</button>':''}`:''}</div>`;
      bindProfileMusic();
    }
    else if(tab==='about') box.innerHTML=`<div class="profile-about-redesign">
      <div class="profile-account-details public-profile-account-list">
      ${user.privacy?.country!==false&&user.country?`<div class="profile-info-row"><b>🌍 Country</b><span>${esc(countryFlagFor(user.country))} ${esc(user.country)}</span></div>`:''}
      ${user.privacy?.location!==false&&user.location?`<div class="profile-info-row"><b>📍 Location</b><span>${esc(user.location)}</span></div>`:''}
      ${user.privacy?.pronouns!==false&&user.pronouns?`<div class="profile-info-row"><b>Pronouns</b><span>${esc(user.pronouns)}</span></div>`:''}
      ${user.privacy?.website!==false&&user.website?`<div class="profile-info-row"><b>🔗 Website</b><span><a href="${esc(safeProfileUrl(user.website))}" target="_blank" rel="noopener noreferrer">${esc(user.website)}</a></span></div>`:''}
      ${user.privacy?.interests!==false&&user.interests?.length?`<div class="profile-info-row"><b>✨ Interests</b><span>${user.interests.map(x=>esc(x)).join(' · ')}</span></div>`:''}
      </div>
      ${user.privacy?.bio!==false?`<section class="profile-about-bio"><h3>About Me</h3><p>${esc(user.bio||'This user has not written an About Me yet.')}</p></section>`:''}
      ${isSelf?`<div class="profile-actions"><button class="primary" id="editAboutBtn">✏️ Edit About Me</button></div>`:''}
    </div>`;
    else if(tab==='photos') renderProfilePhotos();

    else if(tab==='friends'){
      box.innerHTML=`<div class="profile-friends-grid-wrap"><div class="profile-friends-grid" id="profileFriendsGrid"><span class="muted">Loading friends…</span></div></div>`;
      api('/api/users/'+encodeURIComponent(user.id)+'/friends').then(result=>{
        if(!box.isConnected)return;
        const grid=mcGetById('profileFriendsGrid'),friends=result.users||[];if(!grid)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><p class="muted">This user has hidden their friends list.</p></div>';return;}
        grid.innerHTML=friends.length?friends.map(friend=>`<button type="button" class="profile-friend-tile" data-friend-profile="${esc(friend.id)}" title="${esc(friend.displayName||friend.username)}"><span class="profile-friend-photo">${avatar(friend)}</span><span class="profile-friend-name">${esc(friend.displayName||friend.username)}</span></button>`).join(''):'<p class="muted">No friends to show yet.</p>';
        grid.querySelectorAll('[data-friend-profile]').forEach(button=>button.addEventListener('click',()=>openUser(button.dataset.friendProfile)));
      }).catch(error=>{const grid=mcGetById('profileFriendsGrid');if(grid)grid.innerHTML='<p class="muted">'+esc(error.message||'Could not load friends.')+'</p>';});
    }
    else if(tab==='guestbook'){
      box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">Loading messages…</p></div>';
      api('/api/users/'+encodeURIComponent(user.id)+'/guestbook').then(result=>{
        if(!box.isConnected)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">This user has hidden their guestbook.</p></div>';return;}
        const entries=result.entries||[];
        const ownerControls=result.isOwner;
        const dateLabel=value=>{try{return new Date(value).toLocaleString();}catch{return '';}};
        const statusLabel=status=>status==='APPROVED'?'Visible':status==='HIDDEN'?'Hidden':'Awaiting approval';
        box.innerHTML='<div class="about-card guestbook-card"><div class="guestbook-heading"><div><h3>📖 Guestbook</h3><p class="muted">'+(ownerControls?'Approve messages before they appear on your profile.':'Leave a little note for @'+esc(user.username)+'.')+'</p></div></div>'+
          
          (result.canPost?'<form id="guestbookPostForm" class="guestbook-compose"><textarea id="guestbookMessage" maxlength="500" rows="3" placeholder="Write a kind message…"></textarea><div class="guestbook-compose-footer"><small>Up to 500 characters · visible after approval</small><button class="primary" type="submit">Sign Guestbook</button></div></form>':(!ownerControls?'<p class="guestbook-note">Anyone can leave a message here.</p>':''))+
          '<div class="guestbook-list">'+(entries.length?entries.map(entry=>'<article class="guestbook-entry"><div class="guestbook-entry-head"><div class="guestbook-author">'+avatar({username:entry.authorUsername,avatar:entry.authorAvatar})+'<span><b>'+esc(entry.authorDisplayName||entry.authorUsername)+'</b><small>@'+esc(entry.authorUsername)+' · '+esc(dateLabel(entry.createdAt))+'</small></span></div>'+(ownerControls?'<span class="guestbook-status">'+esc(statusLabel(entry.status))+'</span>':'')+'</div><p class="guestbook-message">'+esc(entry.message)+'</p>'+(ownerControls?'<div class="guestbook-actions">'+(entry.status!=='APPROVED'?'<button type="button" class="mini" data-guestbook-action="APPROVED" data-entry-id="'+esc(entry.id)+'">✓ Approve</button>':'')+(entry.status!=='HIDDEN'?'<button type="button" class="mini" data-guestbook-action="HIDDEN" data-entry-id="'+esc(entry.id)+'">Hide</button>':'')+'<button type="button" class="mini danger" data-guestbook-delete="'+esc(entry.id)+'">Delete</button></div>':'')+'</article>').join(''):'<p class="guestbook-empty">'+(ownerControls?'No guestbook messages yet. Share your profile with friends!':'No approved messages yet. Be the first to leave a note!')+'</p>')+'</div></div>';
        mcGetById('guestbookVisibilityToggle')?.addEventListener('change',async event=>{
          const previous=!event.target.checked;
          try{await api('/api/profile',{method:'PUT',body:JSON.stringify({privacy:{showGuestbook:event.target.checked}})});user.privacy={...(user.privacy||{}),showGuestbook:event.target.checked};if(state.user&&String(state.user.id)===String(user.id))state.user.privacy={...(state.user.privacy||{}),showGuestbook:event.target.checked};toast(event.target.checked?'Guestbook is visible on your profile.':'Guestbook is hidden from your profile.');}
          catch(error){event.target.checked=previous;toast(error.message||'Could not update guestbook privacy.');}
        });
        mcGetById('guestbookPostForm')?.addEventListener('submit',async event=>{
          event.preventDefault();
          const form=event.currentTarget;
          const field=mcGetById('guestbookMessage');
          const message=field?.value||'';
          if(!message.trim()){field?.focus();return;}
          const button=form.querySelector('button[type="submit"]');
          if(button){button.disabled=true;button.textContent='Sending…';}
          try{
            await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook',{method:'POST',body:JSON.stringify({message})});
            toast('Message sent for approval.');
            // Keep the sender on the guestbook tab and show a clear confirmation.
            // Pending notes are intentionally not shown in the public message list,
            // so reloading the tab here made a successful send look like a blank page.
            form.outerHTML='<div class="about-card guestbook-sent-notice" role="status"><h3>✓ Note sent successfully</h3><p>Your message is waiting for the profile owner to approve it. It will appear on their guestbook once approved.</p></div>';
          }catch(error){
            if(button){button.disabled=false;button.textContent='Sign Guestbook';}
            toast(error.message||'Could not send message.');
          }
        });
        box.querySelectorAll('[data-guestbook-action]').forEach(button=>button.addEventListener('click',async()=>{
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook/'+encodeURIComponent(button.dataset.entryId),{method:'PATCH',body:JSON.stringify({status:button.dataset.guestbookAction})});toast(button.dataset.guestbookAction==='APPROVED'?'Message approved.':'Message hidden.');renderTab('guestbook');}
          catch(error){toast(error.message||'Could not update message.');}
        }));
        box.querySelectorAll('[data-guestbook-delete]').forEach(button=>button.addEventListener('click',async()=>{
          if(!confirm('Delete this guestbook message permanently?'))return;
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook/'+encodeURIComponent(button.dataset.guestbookDelete),{method:'DELETE'});toast('Guestbook message deleted.');renderTab('guestbook');}
          catch(error){toast(error.message||'Could not delete message.');}
        }));
      }).catch(error=>{if(box.isConnected)box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">'+esc(error.message||'Could not load guestbook.')+'</p></div>';});
    }
    else if(tab==='gifts'){
      box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">Gold gifts received by this user.</p><div class="gift-profile-list">Loading gifts…</div></div>';
      Promise.all([api('/api/users/'+encodeURIComponent(user.id)+'/gifts'),api('/api/gifts/catalog')]).then(([giftData,catalogData])=>{
        if(!box.isConnected)return;
        if(giftData.hidden){box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">This user has hidden their gifts.</p></div>';return;}
        const gifts=giftData.gifts||[],catalog=catalogData.gifts||[];
        box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">Gifts received by @'+esc(user.username)+'.</p>'+
          
          (!isSelf?'<button class="primary gift-open-send" id="sendGiftFromProfile">🎁 Send a gift · Use gold</button>':'')+
          '<div class="gift-profile-grid">'+(gifts.length?(()=>{const grouped=new Map();gifts.forEach(g=>{const key=String(g.gift_name||'Gift')+'|'+String(g.gift_icon||'🎁');const item=grouped.get(key)||{name:g.gift_name||'Gift',icon:g.gift_icon||'🎁',quantity:0};item.quantity++;grouped.set(key,item);});return Array.from(grouped.values()).map(g=>'<article class="gift-profile-tile"><span class="gift-profile-art">'+esc(g.icon)+'</span><b>'+esc(g.name)+'</b><small>× '+g.quantity+'</small></article>').join('');})():'<p class="muted">No gifts yet. Send the first one! 💜</p>')+'</div></div>';
        mcGetById('giftVisibilityToggle')?.addEventListener('change',async e=>{try{await api('/api/users/me/gift-visibility',{method:'PATCH',body:JSON.stringify({showGifts:e.target.checked})});user.privacy={...(user.privacy||{}),showGifts:e.target.checked};if(state.user&&String(state.user.id)===String(user.id))state.user.privacy={...(state.user.privacy||{}),showGifts:e.target.checked};toast(e.target.checked?'Gifts are visible on your profile.':'Gifts are now hidden from your profile.');}catch(err){e.target.checked=!e.target.checked;toast(err.message)}});
        mcGetById('sendGiftFromProfile')?.addEventListener('click',()=>openGiftPicker(user,catalog));
      }).catch(e=>{if(box.isConnected)box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">'+esc(e.message||'Could not load gifts.')+'</p></div>';});
    }
    else box.innerHTML=`<div class="about-card profile-more-redesign">
      ${can('MOD')&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreWallet"><summary><span class="profile-more-icon">🪙</span><span class="profile-more-label"><b>Gold Wallet</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileWalletBox"><p class="muted">Open to load wallet balances.</p></div></details>`:''}
      ${can('MOD')&&!isSelf&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreInsights"><summary><span class="profile-more-icon">🔎</span><span class="profile-more-label"><b>View Insights</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileIpInsightsBox"><p class="muted">Open to load account insights.</p></div></details>`:''}
      ${can('MOD')&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreStaffHistory"><summary><span class="profile-more-icon">🛡️</span><span class="profile-more-label"><b>Staff Action History</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileHistoryBox"><p class="muted">Open to load history.</p></div></details>`:''}
      <div class="profile-actions">${can('COOWNER')&&canAccessStaffTarget(user)?'<button class="mini danger" id="profileDeleteAccountBtn">🗑️ Delete account</button>':''}${!isSelf?'<button class="mini danger" id="profileReportBtn">⚑ Report user</button>':''}</div></div>`;
    if(tab==='more'){
      const walletDetails=mcGetById('profileMoreWallet'),walletPanel=mcGetById('profileWalletBox');
      walletDetails?.addEventListener('toggle',async()=>{if(!walletDetails.open||walletPanel.dataset.loaded==='true')return;walletPanel.dataset.loaded='true';walletPanel.innerHTML='<p class="muted">Loading wallet balances…</p>';try{const result=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/wallet');walletPanel.innerHTML='<div class="profile-more-balance"><div><small>💎 Diamonds</small><b>'+Number(result.wallet?.diamonds||0).toLocaleString()+'</b></div><div><small>🪙 Gold</small><b>'+Number(result.wallet?.gold||0).toLocaleString()+'</b></div></div>';}catch(error){walletPanel.dataset.loaded='false';walletPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load wallet.')+'</p>'; }});
      const insightsDetails=mcGetById('profileMoreInsights'),insightsPanel=mcGetById('profileIpInsightsBox');
      insightsDetails?.addEventListener('toggle',async()=>{if(!insightsDetails.open||insightsPanel.dataset.loaded==='true')return;insightsPanel.dataset.loaded='true';insightsPanel.innerHTML='<p class="muted">Loading account insights…</p>';try{const d=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/ip-insights');const registered=d.user?.registeredAt?fmt(new Date(d.user.registeredAt).getTime()):'Unknown';const history=Array.isArray(d.user?.usernameHistory)?d.user.usernameHistory:[];const changes=history.map(h=>{const from=String(h.from||h.username||'').replace(/^@/,'');const to=String(h.to||'').replace(/^@/,'');if(!from||!to||from.toLowerCase()===to.toLowerCase())return '';return '<div class="profile-more-history-row"><span>@'+esc(from)+' → @'+esc(to)+'</span><small>'+esc(h.time||h.changedAt?fmt(h.time||h.changedAt):'Date unavailable')+'</small></div>';}).filter(Boolean).join('');const matches=d.matches||[];insightsPanel.innerHTML='<div class="profile-more-insight-row"><b>📅 Registration date</b><span>'+esc(registered)+'</span></div><div class="profile-more-insight-group"><b>📜 Previous usernames</b>'+(changes||'<p class="muted">No username changes recorded.</p>')+'</div><div class="profile-more-insight-group"><b>🔗 Accounts with matching IP ('+matches.length+')</b>'+(matches.length?matches.map(m=>'<div class="profile-more-history-row"><span>@'+esc(m.username)+'</span><small>'+Number(m.sharedIpEvents||0)+' matching event(s)</small></div>').join(''):'<p class="muted">No other accounts with a matching recorded IP were found.</p>')+'<p class="profile-more-note">Shared IP addresses can be used by families, schools, workplaces, mobile carriers, VPNs and public networks. A match alone does not establish that accounts belong to the same person.</p></div>'; }catch(error){insightsPanel.dataset.loaded='false';insightsPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load insights.')+'</p>'; }});
      const historyDetails=mcGetById('profileMoreStaffHistory'),historyPanel=mcGetById('profileHistoryBox');
      historyDetails?.addEventListener('toggle',async()=>{if(!historyDetails.open||historyPanel.dataset.loaded==='true')return;historyPanel.dataset.loaded='true';historyPanel.innerHTML='<p class="muted">Loading staff history…</p>';try{const result=await api('/api/users/'+encodeURIComponent(user.id)+'/action-history');const entries=result.history||[];historyPanel.innerHTML='<div class="profile-more-history-list">'+(entries.length?entries.map(h=>'<article class="profile-more-history-item"><div><b>'+esc(h.action)+'</b><small>'+esc(h.actorUsername||h.actor||'SYSTEM')+' · '+esc(fmt(h.time))+(h.expiresAt?' · expires '+esc(fmt(h.expiresAt)):'')+'</small><p>'+esc(h.reason||'No reason recorded')+'</p></div><button type="button" class="mini danger" data-more-history-delete="'+esc(h.id)+'">Delete</button></article>').join(''):'<p class="muted">No staff action history recorded.</p>')+'</div>'+(entries.length?'<button type="button" class="mini danger" id="profileMoreClearHistory">Clear history</button>':'');historyPanel.querySelectorAll('[data-more-history-delete]').forEach(button=>button.addEventListener('click',async()=>{if(!confirm('Delete this specific history action?'))return;try{await api('/api/users/'+encodeURIComponent(user.id)+'/action-history/'+encodeURIComponent(button.dataset.moreHistoryDelete),{method:'DELETE'});historyPanel.dataset.loaded='false';historyDetails.open=false;toast('History action deleted.');}catch(error){toast(error.message||'Could not delete history action.');}}));mcGetById('profileMoreClearHistory')?.addEventListener('click',async()=>{if(!confirm('Clear all staff-action history for this user? This will not delete their account or chat messages.'))return;try{await api('/api/users/'+encodeURIComponent(user.id)+'/action-history/clear',{method:'POST'});historyPanel.dataset.loaded='false';historyDetails.open=false;toast('Staff action history cleared.');}catch(error){toast(error.message||'Could not clear history.');}});}catch(error){historyPanel.dataset.loaded='false';historyPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load staff history.')+'</p>'; }});
    }
    if(tab==='info'&&!isSelf&&canFeature('profile_note'))api(`/api/staff/user/${encodeURIComponent(user.id)}/note`).then(n=>{if(mcGetById('profileNoteDot'))mcGetById('profileNoteDot').style.display=n.hasNote?'inline-block':'none';}).catch(()=>{});
    wireProfileTabActions();
  };
  async function renderProfilePhotos(){
    const box=mcGetById('profileTabContent');
    if(!box)return;
    const canStaffRemove=!isSelf&&can('MOD')&&canAccessStaffTarget(user);
    box.innerHTML='<div class="about-card profile-photos-card"><div class="profile-photos-heading"><div><h3>📷 Photos</h3><p class="muted">Up to 10 square photos on this profile.</p></div>'+(isSelf?'<button type="button" class="mini primary profile-photo-add" id="profilePhotoAddBtn">＋ Add photo</button>':'')+'</div>'+(isSelf?'<input id="profilePhotoUpload" class="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose a profile photo">':'')+'<div class="profile-photo-grid" id="profilePhotoGrid"><p class="muted">Loading photos…</p></div></div>';
    const grid=mcGetById('profilePhotoGrid');
    const load=async()=>{
      try{
        const result=await api('/api/users/'+encodeURIComponent(user.id)+'/profile-photos');
        if(!grid?.isConnected)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><h3>📷 Photos</h3><p class="muted">This user has hidden their photo gallery.</p></div>';return;}
        const photos=result.photos||[];
        grid.innerHTML=photos.length?photos.map(photo=>'<figure class="profile-photo-tile"><img src="'+esc(photo.url)+'" alt="Profile photo" loading="lazy">'+((isSelf||canStaffRemove)?'<button type="button" class="profile-photo-remove" data-remove-photo="'+esc(photo.id)+'" title="Remove photo" aria-label="Remove photo">×</button>':'')+'</figure>').join(''):'<div class="profile-photos-empty">No photos added yet.</div>';
        grid.querySelectorAll('.profile-photo-tile img').forEach(image=>image.addEventListener('click',()=>{
          const viewer=document.createElement('div');viewer.className='profile-photo-lightbox';viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');
          const full=document.createElement('img');full.src=image.currentSrc||image.src;full.alt='Profile photo';
          const close=document.createElement('button');close.type='button';close.className='profile-photo-lightbox-close';close.textContent='×';close.setAttribute('aria-label','Close photo');
          const dismiss=()=>{viewer.remove();document.removeEventListener('keydown',keyHandler);};const keyHandler=e=>{if(e.key==='Escape')dismiss();};
          close.addEventListener('click',dismiss);viewer.addEventListener('click',e=>{if(e.target===viewer)dismiss();});viewer.append(full,close);document.body.appendChild(viewer);document.addEventListener('keydown',keyHandler);
        }));
        grid.querySelectorAll('[data-remove-photo]').forEach(button=>button.addEventListener('click',async()=>{
          if(!confirm(isSelf?'Remove this photo from your profile?':'Remove this photo from the user profile?'))return;
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/profile-photos/'+encodeURIComponent(button.dataset.removePhoto),{method:'DELETE'});await load();toast('Photo removed.');}
          catch(error){toast(error.message||'Could not remove photo.');}
        }));
      }catch(error){if(grid?.isConnected)grid.innerHTML='<p class="muted">'+esc(error.message||'Could not load photos.')+'</p>';}
    };
    await load();
    const picker=mcGetById('profilePhotoUpload');
    mcGetById('profilePhotoAddBtn')?.addEventListener('click',()=>picker?.click());
    picker?.addEventListener('change',async()=>{
      const file=picker.files?.[0];if(!file)return;
      const form=new FormData();form.append('file',file);
      try{
        const result=await api('/api/users/me/profile-photos',{method:'POST',body:form,uploadProgress:true});
        user.profilePhotos=result.photos||user.profilePhotos||[];
        if(state.user&&String(state.user.id)===String(user.id))state.user.profilePhotos=user.profilePhotos;
        picker.value='';await load();toast('Photo added to your profile.');
      }catch(error){picker.value='';toast(error.message||'Could not upload photo.');}
    });
  }
  function openGiftPicker(target,catalog){
    if(!Array.isArray(catalog)||!catalog.length){toast('No gifts are available right now.');return;}
    modal('<div class="gift-picker"><h2>🎁 Send a gift</h2><p class="muted">Choose a gift for @'+esc(target.username)+'. Your gold balance: 🪙 '+Number(state.user?.gold||0).toLocaleString()+'</p><div class="gift-picker-grid">'+catalog.map(g=>'<button type="button" class="gift-choice" data-gift-id="'+esc(g.id)+'"><span>'+esc(g.icon||'🎁')+'</span><b>'+esc(g.name)+'</b><small>🪙 '+Number(g.price||0).toLocaleString()+'</small></button>').join('')+'</div><label for="giftMessage">Add a note (optional)</label><textarea id="giftMessage" maxlength="180" rows="2" placeholder="A little something for you…"></textarea><div class="toolbar"><button class="primary" id="giftSendConfirm" disabled>Send gift</button><button class="mini" id="giftSendCancel">Cancel</button></div><p id="giftPickerStatus" class="muted"></p></div>');
    let selected=null;
    document.querySelectorAll('.gift-choice').forEach(btn=>btn.addEventListener('click',()=>{selected=btn.dataset.giftId;document.querySelectorAll('.gift-choice').forEach(x=>x.classList.toggle('selected',x===btn));mcGetById('giftSendConfirm').disabled=false;}));
    mcGetById('giftSendCancel').onclick=closeModal;
    mcGetById('giftSendConfirm').onclick=async()=>{
      if(!selected)return;
      const btn=mcGetById('giftSendConfirm');btn.disabled=true;btn.textContent='Sending…';
      try{const result=await api('/api/users/'+encodeURIComponent(target.id)+'/gifts',{method:'POST',body:JSON.stringify({giftId:selected,message:mcGetById('giftMessage')?.value||''})});state.user.gold=result.gold;updateNav();closeModal();toast('Gift sent! 🎁');}
      catch(e){mcGetById('giftPickerStatus').textContent=e.message||'Could not send gift.';btn.disabled=false;btn.textContent='Send gift';}
    };
  }
  function wireProfileTabActions(){
    mcGetById('profileDeleteAccountBtn')?.addEventListener('click',async()=>{
      const expected=String(user.username||'');
      const entered=prompt('Permanently delete @'+expected+'? This cannot be undone. Type the exact username to confirm:');
      if(entered===null)return;
      if(entered.trim()!==expected){toast('Username confirmation did not match.');return;}
      try{
        await api('/api/staff/users/'+encodeURIComponent(user.id),{method:'DELETE',body:JSON.stringify({confirmUsername:entered.trim()})});
        closeModal();
        toast('Account @'+expected+' deleted.');
      }catch(e){toast(e.message||'Could not delete this account.');}
    });
    mcGetById('profileNoteBtn')?.addEventListener('click',()=>staffProfileNoteModal(user));
    mcGetById('profileFeatureBlockBtn')?.addEventListener('click',()=>staffFeatureBlockModal(user));
    mcGetById('profileLikeBtn')?.addEventListener('click',async(event)=>{
      const button=event.currentTarget;
      if(button.disabled)return;
      button.disabled=true;
      try{
        const r=await api(`/api/users/${encodeURIComponent(user.id)}/like`,{method:'POST'});
        data.likedByMe=!!r.liked;
        data.profileLikes=Number(r.likes||0);
        user.profileLikes=Number(r.likes||0);
        button.setAttribute('aria-pressed',r.liked?'true':'false');
        button.innerHTML=`❤️ <span class="profile-like-count">${Number(r.likes||0).toLocaleString()}</span>`;
        button.setAttribute('aria-label',r.liked?'Unlike profile':'Like profile');
        toast(r.liked?'Profile liked.':'Like removed.');
      }catch(error){
        toast(error?.message||'Could not update profile like.');
      }finally{
        button.disabled=false;
      }
    });
    mcGetById('profileMessageBtn')?.addEventListener('click',()=>{closeModal();openDM(user.id);});
    mcGetById('profileFriendBtn')?.addEventListener('click',async()=>{if(data.friendship==='ACCEPTED'){toast('Already friends.');return;}try{await friend(user.id);data.friendship='PENDING';renderTab('info');}catch(e){}});
    mcGetById('profileBlockBtn')?.addEventListener('click',async()=>{await block(user.id);closeModal();});
    mcGetById('profileGoldBtn')?.addEventListener('click',()=>shareWalletModal(user));
    mcGetById('profileNicknameBtn')?.addEventListener('click',()=>nicknameModal(user));
    mcGetById('profileModerateBtn')?.addEventListener('click',()=>moderate(user.id));

    mcGetById('profileCloseBtn')?.addEventListener('click',()=>closeModal());
    mcGetById('profileMenuBtn')?.addEventListener('click',()=>openProfileActionDrawer(user,data));
    mcGetById('profileRankBtn')?.addEventListener('click',()=>rankFromProfile(user));
    mcGetById('profileEditBtn')?.addEventListener('click',()=>{closeModal();state.view='profile';renderView();});
    mcGetById('staffProfileEditBtn')?.addEventListener('click',()=>openProfileEditMenu(user));

    mcGetById('editProfileFromModal')?.addEventListener('click',()=>{closeModal();state.view='profile';renderView();});
    mcGetById('editAboutBtn')?.addEventListener('click',()=>{modal(`<h2>Edit About Me</h2><textarea id="aboutEdit" rows="7">${esc(state.user.bio||'')}</textarea><div class="toolbar"><button class="primary" id="saveAbout">Save</button></div>`);mcGetById('saveAbout').onclick=async()=>{try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({bio:mcGetById('aboutEdit').value})});state.user=r.user;closeModal();toast('About Me saved.');}catch(e){toast(e.message)}};});
    mcGetById('viewFriendsBtn')?.addEventListener('click',()=>{closeModal();state.view='friends';renderView();});
    mcGetById('profileReportBtn')?.addEventListener('click',()=>{modal('<div class="profile-report-form"><div class="section-title"><div><h2>🚩 Report @'+esc(user.username||'User')+'</h2><p class="muted">Tell us why you are reporting this user.</p></div></div><form id="profileReportForm"><textarea id="profileReportReason" rows="6" maxlength="1000" placeholder="Write your report here…" required></textarea><div class="profile-report-counter muted" id="profileReportCounter">0/1000</div><div class="toolbar"><button type="button" class="mini" id="profileReportCancel">Cancel</button><button type="submit" class="mini primary">Submit Report</button></div></form></div>');const input=mcGetById('profileReportReason'),counter=mcGetById('profileReportCounter');input?.addEventListener('input',()=>{if(counter)counter.textContent=(input.value.length)+'/1000';});mcGetById('profileReportCancel')?.addEventListener('click',closeModal);mcGetById('profileReportForm')?.addEventListener('submit',async e=>{e.preventDefault();const reason=input?.value.trim();if(!reason)return toast('Please write your report.');const submit=e.currentTarget.querySelector('[type="submit"]');if(submit)submit.disabled=true;try{await api('/api/reports',{method:'POST',body:JSON.stringify({target:user.id,reason})});closeModal();toast('Report submitted to staff.');}catch(err){toast(err.message);if(submit)submit.disabled=false;}});});
  }
  document.querySelectorAll('.profile-tab').forEach(b=>b.addEventListener('click',()=>renderTab(b.dataset.tab)));
  renderTab('info');
}

async function friend(id) {
  try {
    await api(
      `/api/friends/${id}/request`,
      {
        method: "POST"
      }
    );

    toast("Friend request sent.");
  } catch (error) {
    toast(error.message);
  }
}

async function block(id) {
  try {
    await api(
      `/api/users/${id}/block`,
      {
        method: "POST"
      }
    );

    toast("User blocked.");
  } catch (error) {
    toast(error.message);
  }
}

/* ---------------- FRIENDS ---------------- */

async function loadFriends() {
  try {
    const data=await api("/api/friends");
    const friends=data.users||[], incoming=data.incoming||[], outgoing=data.outgoing||[];
    mcGetById("friends").innerHTML=`
      <div class="social-summary">
        <div><b>${friends.length}</b><span>Friends</span></div>
        <div><b>${incoming.length}</b><span>Requests</span></div>
        <div><b>${outgoing.length}</b><span>Pending</span></div>
      </div>
      ${incoming.length?`<section class="card social-section"><div class="section-title"><h3>Incoming requests</h3></div>${incoming.map(u=>`
        <div class="friend-row">${avatar(u)}<div class="friend-copy"><b>${esc(u.displayName)}</b><small>@${esc(u.username)} · ${rank(u.rank)}</small></div><div class="toolbar"><button class="mini primary" onclick="acceptFriend('${esc(u.id)}')">Accept</button><button class="mini danger" onclick="removeFriend('${esc(u.id)}')">Decline</button></div></div>`).join("")}</section>`:""}
      <section class="card social-section"><div class="section-title"><h3>Your friends</h3><button class="mini" onclick="state.view='users';document.querySelectorAll('.nav[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='users'));renderView()">Find people</button></div>
      ${friends.map(u=>`<div class="friend-row">${avatar(u)}<div class="friend-copy"><b>${esc(u.displayName)}</b><small>@${esc(u.username)} · ${u.online?"Online":"Offline"} · ${rank(u.rank)}</small></div><div class="toolbar"><button class="mini" onclick="openUser('${esc(u.id)}')">Profile</button><button class="mini" onclick="openDM('${esc(u.id)}')">Message</button><button class="mini danger" onclick="removeFriend('${esc(u.id)}')">Remove</button></div></div>`).join("")||`<div class="room-empty"><div>💜</div><b>No friends yet</b><span>Add people from the Users panel.</span></div>`}</section>
      ${outgoing.length?`<section class="card social-section"><div class="section-title"><h3>Pending requests</h3></div>${outgoing.map(u=>`<div class="friend-row">${avatar(u)}<div class="friend-copy"><b>${esc(u.displayName)}</b><small>@${esc(u.username)} · Waiting for response</small></div><button class="mini danger" onclick="removeFriend('${esc(u.id)}')">Cancel</button></div>`).join("")}</section>`:""}
    `;
  } catch (error) { toast(error.message); }
}

async function acceptFriend(id){
  try{await api(`/api/friends/${encodeURIComponent(id)}/accept`,{method:"POST"});toast("Friend request accepted.");if(!mcGetById("topFriendsDropdown")?.classList.contains("hidden"))await toggleFriendsDropdown(true);await loadNotifications();if(state.currentRoom)renderOnline("friends");}catch(e){toast(e.message)}
}
async function removeFriend(id){
  if(!confirm("Remove this friendship/request?")) return;
  try{await api(`/api/friends/${encodeURIComponent(id)}`,{method:"DELETE"});toast("Updated.");if(!mcGetById("topFriendsDropdown")?.classList.contains("hidden"))await toggleFriendsDropdown(true);await loadNotifications();if(state.currentRoom)renderOnline("friends");}catch(e){toast(e.message)}
}

/* ---------------- PRIVATE MESSAGES ---------------- */

function dmPrefs(){try{return JSON.parse(safeStorage.getItem("mc_dm_prefs_"+String(state.user?.id||"guest"))||"{}")}catch{return {}}}
function saveDMPrefs(p){safeStorage.setItem("mc_dm_prefs_"+String(state.user?.id||"guest"),JSON.stringify(p))}
function dmSetPref(kind,id,value){const p=dmPrefs();p[kind]=p[kind]||{};if(value)p[kind][String(id)]=true;else delete p[kind][String(id)];saveDMPrefs(p)}
async function loadDMList() {
  if(!mcGetById("dmList")){
    if(!mcGetById("topMessagesDropdown")?.classList.contains("hidden")) await toggleMessagesDropdown(true);
    return;
  }
  try {
    const data=await api("/api/dm/conversations");
    const conversations=data.conversations||[];
    const privateNicknames=(await api('/api/private-nicknames').catch(()=>({nicknames:{}}))).nicknames||{};
    const prefs=dmPrefs();
    const activeTab=safeStorage.getItem("mc_dm_tab_"+String(state.user?.id||""))||"all";
    const card=c=>{
      const id=String(c.user.id),nick=privateNicknames[id],name=nick||c.user.displayName||c.user.username;
      const last=c.lastMessage||{},lastStamp=last.time||last.createdAt||last.created_at;
      const unread=Number(c.unreadCount||0),pinned=!!prefs.pinned?.[id],archived=!!prefs.archived?.[id],muted=!!prefs.muted?.[id];
      return `<div class="user-card dm-contact-card dm-inbox-card ${pinned?'dm-is-pinned':''}" data-dm-user="${esc(id)}">
        ${avatar(c.user)}<div class="dm-contact-copy"><div class="dm-inbox-title"><b>${esc(name)}</b>${unread?'<span class="dm-unread-badge">'+unread+'</span>':''}</div>
        <small class="dm-inbox-handle">@${esc(c.user.username||"member")} · <i class="${c.user.online?'is-online':'is-offline'}"></i> ${c.user.online?'Online':'Offline'}</small>
        <div class="dm-inbox-preview">${esc(last.text||(last.attachment?'📎 Attachment':last.youtube?'▶ Shared video':'Start a conversation'))}</div>
        ${lastStamp?'<small class="dm-inbox-time">'+esc(fmt(lastStamp))+'</small>':''}
        </div><div class="dm-inbox-actions"><button class="mini" data-dm-pref="pinned" data-id="${esc(id)}" title="Pin conversation">${pinned?'📌':'＋'}</button><button class="mini" data-dm-pref="muted" data-id="${esc(id)}" title="Mute notifications">${muted?'🔕':'🔔'}</button><button class="mini" data-dm-pref="archived" data-id="${esc(id)}" title="Archive conversation">${archived?'↩':'▣'}</button><button class="primary" onclick="openDM('${esc(id)}')">Chat</button></div>
      </div>`;
    };
    const searchBox='<div class="dm-inbox-toolbar"><input id="dmInboxSearch" placeholder="Search conversations…" autocomplete="off"><div class="dm-inbox-tabs">'+[['all','All'],['unread','Unread'],['pinned','Pinned'],['archived','Archived']].map(([v,l])=>'<button class="mini '+(activeTab===v?'active':'')+'" data-dm-tab="'+v+'">'+l+'</button>').join('')+'</div></div>';
    const render=()=>{
      const q=(mcGetById("dmInboxSearch")?.value||"").trim().toLowerCase(),p=dmPrefs();
      let rows=conversations.filter(c=>{const id=String(c.user.id),name=(privateNicknames[id]||c.user.displayName||c.user.username)+" "+c.user.username,unread=Number(c.unreadCount||0)>0,pinned=!!p.pinned?.[id],archived=!!p.archived?.[id];
        if(activeTab==="unread"&&!unread)return false;if(activeTab==="pinned"&&!pinned)return false;if(activeTab==="archived"&&!archived)return false;if(activeTab!=="archived"&&activeTab!=="all"&&archived)return false;
        return name.toLowerCase().includes(q)||(c.lastMessage?.text||"").toLowerCase().includes(q);
      });
      const lastOpenedId=safeStorage.getItem("mc_dm_last_opened_"+String(state.user?.id||""))||"";
      const messageTime=c=>Number(c.lastMessage?.time||c.lastMessage?.createdAt||c.lastMessage?.created_at||0);
      // Inbox priority: unread first, then the conversation opened most recently,
      // then every other conversation by newest message. Pinning never pushes an
      // unread or recently opened conversation down the list.
      rows.sort((a,b)=>{
        const priority=c=>Number(Number(c.unreadCount||0)>0)?2:(String(c.user?.id)===lastOpenedId?1:0);
        return priority(b)-priority(a) || messageTime(b)-messageTime(a);
      });
      const list=rows.map(card).join('');
      mcGetById("dmList").innerHTML=searchBox+'<div class="dm-inbox-list">'+(list||'<p class="muted dm-empty">No conversations here yet.</p>')+'</div>';
      mcGetById("dmInboxSearch").value=q;
      mcGetById("dmInboxSearch").addEventListener("input",()=>{const val=mcGetById("dmInboxSearch").value;render();const el=mcGetById("dmInboxSearch");el.focus();el.setSelectionRange(val.length,val.length)});
      document.querySelectorAll("[data-dm-tab]").forEach(btn=>btn.addEventListener("click",()=>{safeStorage.setItem("mc_dm_tab_"+String(state.user?.id||""),btn.dataset.dmTab);loadDMList()}));
      document.querySelectorAll("[data-dm-pref]").forEach(btn=>btn.addEventListener("click",()=>{const kind=btn.dataset.dmPref,id=btn.dataset.id,p=dmPrefs();dmSetPref(kind,id,!p[kind]?.[id]);loadDMList()}));
    };
    render();
    const search=async()=>{const q=mcGetById("dmUserSearch").value.trim();if(!q){mcGetById("dmSearchResults").innerHTML='';return;}const u=await api(`/api/users?q=${encodeURIComponent(q)}`);mcGetById("dmSearchResults").innerHTML=(u.users||[]).filter(x=>x.id!==state.user.id&&x.username.toLowerCase().includes(q.toLowerCase())).map(x=>`<div class="user-card">${avatar(x)}<div style="flex:1"><b>${esc(x.displayName)}</b><small>@${esc(x.username)}</small></div><button class="primary" onclick="openDM('${esc(x.id)}')">Chat</button></div>`).join('')||'<p class="muted">No matching username.</p>';};
    if(mcGetById("dmSearchBtn"))mcGetById("dmSearchBtn").onclick=search;
    if(mcGetById("dmUserSearch"))mcGetById("dmUserSearch").onkeydown=e=>{if(e.key==='Enter')search()};
  } catch (error) { toast(error.message); }
}


// Media-aware previews for quotes and private-message media.
function quotedMessagePlainPreview(message){
  if(!message)return "Message";
  if(message.stickerEmoji)return "🩷 Sticker "+message.stickerEmoji;
  if(message.youtube?.videoId)return "▶️ YouTube · "+(message.youtube.title||"Video");
  if(message.gifUrl)return "🎞️ GIF";
  if(message.attachment?.type?.startsWith("image/"))return "🖼️ Image";
  if(message.attachment?.type?.startsWith("video/"))return "🎬 Video";
  if(message.attachment?.type?.startsWith("audio/"))return "🎵 Audio";
  const text=String(message.text||"").trim();
  if(/youtu(?:be\.com|\.be)\//i.test(text))return "▶️ YouTube video";
  if(/\.(gif)(?:\?|$)/i.test(text))return "🎞️ GIF";
  if(/\.(mp4|webm|mov)(?:\?|$)/i.test(text))return "🎬 Video";
  return text||(message.attachment?"📎 Attachment":"Message");
}
function quotedMessagePreviewHTML(message){
  if(!message)return "Message";
  const text=message.text?esc(String(message.text).slice(0,160)):"";
  const attachment=message.attachment||{},safeUrl=esc(attachment.url||"");
  if(message.stickerEmoji)return '<span class="mc-quote-sticker mc-animated-sticker" data-motion="'+Number(message.stickerMotion||1)+'"><span>'+esc(message.stickerEmoji)+'</span></span>';
  const doodle=message.doodle?.url||message.doodleUrl||message.doodle?.dataUrl||message.doodleDataUrl;
  if(doodle)return '<span class="mc-quote-media">✏️ Doodle</span><img class="mc-quote-thumb" src="'+esc(doodle)+'" alt="Doodle preview" loading="lazy">';
  if(message.youtube?.videoId)return '<span class="mc-quote-media">▶️ '+esc(message.youtube.title||"YouTube video")+'</span><img class="mc-quote-thumb" src="https://i.ytimg.com/vi/'+esc(message.youtube.videoId)+'/mqdefault.jpg" alt="YouTube thumbnail" loading="lazy">';
  if(message.gifUrl)return '<span class="mc-quote-media">🎞️ GIF</span><img class="mc-quote-thumb" src="'+esc(message.gifUrl)+'" alt="GIF preview" loading="lazy">';
  if(attachment.url&&String(attachment.type||"").startsWith("image/"))return '<span class="mc-quote-media">🖼️ Image</span><img class="mc-quote-thumb" src="'+safeUrl+'" alt="Image preview" loading="lazy">';
  if(attachment.url&&String(attachment.type||"").startsWith("video/"))return '<span class="mc-quote-media">📹 Video</span><video class="mc-quote-thumb mc-quote-video" controls playsinline preload="metadata" src="'+safeUrl+'"></video>';
  if(attachment.url&&String(attachment.type||"").startsWith("audio/"))return '<span class="mc-quote-media">🎵 Audio</span><audio class="mc-quote-audio" controls preload="metadata" src="'+safeUrl+'"></audio>';
  if(attachment.url)return '<span class="mc-quote-media">📎 '+esc(attachment.name||"Attachment")+'</span><a class="mc-quote-attachment" href="'+safeUrl+'" target="_blank" rel="noopener">📎 '+esc(attachment.name||"Open attachment")+'</a>';
  const raw=String(message.text||"").trim();
  const yt=raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if(yt)return '<span class="mc-quote-media">▶️ YouTube</span><img class="mc-quote-thumb" src="https://i.ytimg.com/vi/'+esc(yt[1])+'/mqdefault.jpg" alt="YouTube thumbnail" loading="lazy">';
  if(/\.gif(?:\?.*)?$/i.test(raw))return '<span class="mc-quote-media">🎞️ GIF</span><img class="mc-quote-thumb" src="'+esc(raw)+'" alt="GIF preview" loading="lazy">';
  if(/\.(mp4|webm|mov)(?:\?.*)?$/i.test(raw))return '<span class="mc-quote-media">📹 Video</span><video class="mc-quote-thumb mc-quote-video" controls playsinline preload="metadata" src="'+esc(raw)+'"></video>';
  if(/\.(mp3|wav|ogg|m4a|aac)(?:\?.*)?$/i.test(raw))return '<span class="mc-quote-media">🎵 Audio</span><audio class="mc-quote-audio" controls preload="metadata" src="'+esc(raw)+'"></audio>';
  if(/\.(png|jpe?g|webp)(?:\?.*)?$/i.test(raw))return '<span class="mc-quote-media">🖼️ Image</span><img class="mc-quote-thumb" src="'+esc(raw)+'" alt="Image preview" loading="lazy">';
  return text||esc(quotedMessagePlainPreview(message));
}
function dmMediaPreviewHTML(message){
 const attachment=message.attachment,raw=String(message.text||"").trim();
 if(message.stickerEmoji)return '<div class="mc-animated-sticker dm-sticker-preview" data-motion="'+Number(message.stickerMotion||1)+'" aria-label="Sticker"><span>'+esc(message.stickerEmoji)+'</span></div>';
 const doodle=message.doodle?.url||message.doodleUrl||message.doodle?.dataUrl||message.doodleDataUrl;
 if(doodle)return imageMediaPreviewHTML(doodle,"Doodle","dm-doodle-preview");
 if(message.youtube?.videoId)return youtubePreviewHTML(message.youtube.videoId,message.youtube.title||"YouTube video");
 if(message.gifUrl)return '<a class="chat-gif" href="'+esc(message.gifUrl)+'" target="_blank" rel="noopener"><img src="'+esc(message.gifUrl)+'" alt="GIF" loading="lazy"></a>';
 if(attachment?.url){
  const url=esc(attachment.url),type=String(attachment.type||"");
  if(type.startsWith("image/"))return message.stickerMedia?'<img class="mc-sent-sticker" src="'+url+'" alt="Sticker" loading="lazy">' : imageMediaPreviewHTML(attachment.url,attachment.name||"Image","dm-image-preview");
  if(type.startsWith("video/"))return '<video class="dm-inline-video mc-compact-video" controls playsinline preload="metadata" src="'+url+'"></video>';
  if(type.startsWith("audio/"))return '<audio class="dm-inline-audio mc-compact-audio" controls preload="metadata" src="'+url+'"></audio>';
  return '<a class="mc-file-preview" href="'+url+'" target="_blank" rel="noopener" download><span class="mc-file-icon">📎</span><span class="mc-file-info"><b>'+esc(attachment.name||"Attachment")+'</b><small>Download file</small></span><span class="mc-file-download">⬇</span></a>';
 }
 const yt=raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
 if(yt)return youtubePreviewHTML(yt[1],"YouTube video");
 if(/\.gif(?:\?.*)?$/i.test(raw))return '<a class="chat-gif" href="'+esc(raw)+'" target="_blank" rel="noopener"><img src="'+esc(raw)+'" alt="GIF" loading="lazy"></a>';
 if(/\.(mp4|webm|mov)(?:\?.*)?$/i.test(raw))return '<video class="dm-inline-video mc-compact-video" controls playsinline preload="metadata" src="'+esc(raw)+'"></video>';
 if(/\.(mp3|wav|ogg|m4a|aac)(?:\?.*)?$/i.test(raw))return '<audio class="dm-inline-audio mc-compact-audio" controls preload="metadata" src="'+esc(raw)+'"></audio>';
 if(/\.(png|jpe?g|webp)(?:\?.*)?$/i.test(raw))return imageMediaPreviewHTML(raw,"Shared image","dm-image-preview");
 return raw&&/^https?:\/\//i.test(raw)?'<a class="dm-media-link" href="'+esc(raw)+'" target="_blank" rel="noopener">'+esc(raw)+'</a>':"";
}
function dmTextIsMedia(text){
  const raw=String(text||"").trim();
  if(!raw)return false;
  return /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)/i.test(raw)
    || /\.(?:gif|png|jpe?g|webp|mp4|webm|mov|mp3|wav|ogg|m4a|aac)(?:\?.*)?$/i.test(raw)
    || /^https?:\/\/\S+$/i.test(raw) && /(?:\.(?:gif|png|jpe?g|webp|mp4|webm|mov|mp3|wav|ogg|m4a|aac)(?:\?.*)?$|youtube\.com|youtu\.be)/i.test(raw);
}

function dmMessageHTML(message, messages, user) {
  if(message?.deleted)return "";
  const deleteAction=String(message.from)===String(state.user?.id)&&!message.deleted
    ? '<button type="button" class="mini danger dm-delete-icon" data-dm-delete="'+esc(message.id)+'" title="Delete message" aria-label="Delete message">🗑</button>'
    : "";
  const quoted = message.replyTo
    ? messages.find(m => String(m.id) === String(message.replyTo))
    : null;

  const quoteAuthor = quoted
    ? (quoted.from === state.user.id ? "You" : user.displayName)
    : null;

  const quoteText = quoted
    ? (quoted.deleted ? "Deleted message" : quotedMessagePlainPreview(quoted))
    : null;

  const isMine=String(message.from)===String(state.user.id);
  const sender=isMine?state.user:user;
  const senderId=String(sender?.id||"");
  const senderAvatar=message.avatar||sender?.avatar||"";
  const senderProfile={...sender,id:senderId,avatar:senderAvatar};
  return `
    <div
      class="msg dm-msg ${isMine ? "mine" : "theirs"}"
      data-dmid="${esc(message.id)}"
    >
      <button type="button" class="message-avatar-button dm-message-avatar" onclick="openUser('${esc(senderId)}')" title="Open ${esc(sender?.displayName||"user")}'s profile" aria-label="Open ${esc(sender?.displayName||"user")}'s profile">${avatar(senderProfile)}</button>
      <div class="msg-body">
        ${
          message.replyTo
            ? `
              <div
                class="quoted dm-quoted"
                data-quote-jump="dm"
                data-quote-id="${esc(message.replyTo)}"
                role="button"
                tabindex="0"
                title="Jump to original message"
              >
                <div class="quoted-label">
                  ↪ ${esc(quoteAuthor || "Original message")}
                </div>
                <div class="quoted-text">
                  ${quoted&&!quoted.deleted?quotedMessagePreviewHTML(quoted):esc(quoteText || "Original message is no longer visible")}
                </div>
              </div>
            `
            : ""
        }

        ${
          !message.deleted && message.text && !message.youtube?.videoId && !dmTextIsMedia(message.text)
            ? `<div class="msg-text">${esc(message.text)}</div>`
            : ""
        }

        ${message.deleted ? '<div class="msg-text muted">This message was deleted.</div>' : ""}

        ${!message.deleted ? dmMediaPreviewHTML(message) : ""}

        <div class="msg-actions dm-message-actions">
          <button type="button" class="mini dm-action-icon" onclick="replyDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(user.id)}&quot;)" title="Reply" aria-label="Reply">↩</button>
          ${message.text && !message.deleted ? `<button type="button" class="mini dm-action-icon" onclick="forwardDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(user.id)}&quot;)" title="Forward" aria-label="Forward">↗</button>` : ""}
          ${deleteAction}
          ${!isMine && !message.deleted ? `<button type="button" class="mini dm-action-icon dm-report-icon" onclick="reportDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(senderId)}&quot;)" title="Report" aria-label="Report">⚑</button>` : ""}
        </div>
      </div>
    </div>
  `;
}


function openDMStickerPicker(peerId){
 modal(stickerPickerMarkup("dmStickerGrid",true));setupStickerPicker("dmStickerGrid",peerId);
}
function openRoomVoiceRecorder(roomId){
  if(!roomId){toast("Join a room before recording a voice note.");return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Voice recording is not supported in this browser.");return;}
  modal('<div class="dm-voice-modal"><h2>🎤 Voice note · Main Chat</h2><div id="roomVoiceStatus">Ready to record</div><div id="roomVoiceTimer" class="dm-voice-timer">00:00</div><div id="roomVoiceWave" class="dm-voice-wave" aria-hidden="true">▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆ ▂</div><div class="toolbar"><button type="button" class="primary" id="roomVoiceRecord">● Record</button><button type="button" class="mini" id="roomVoiceStop" disabled>■ Stop</button></div><div id="roomVoicePreview" class="dm-voice-preview hidden"></div><div class="toolbar hidden" id="roomVoiceActions"><button type="button" class="mini danger" id="roomVoiceDelete">🗑 Delete</button><button type="button" class="primary" id="roomVoiceSend">📤 Send voice note</button></div></div>');
  const status=mcGetById('roomVoiceStatus'),timer=mcGetById('roomVoiceTimer'),wave=mcGetById('roomVoiceWave'),record=mcGetById('roomVoiceRecord'),stop=mcGetById('roomVoiceStop'),preview=mcGetById('roomVoicePreview'),actions=mcGetById('roomVoiceActions');let stream=null,recorder=null,chunks=[],started=0,interval=null,blob=null,url=null;
  const stopTracks=()=>{if(interval)clearInterval(interval);stream?.getTracks().forEach(t=>t.stop());stream=null;};const cleanup=()=>{stopTracks();if(url){URL.revokeObjectURL(url);url=null;}};
  record.onclick=async()=>{record.disabled=true;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};recorder.onstop=()=>{blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});url=URL.createObjectURL(blob);preview.innerHTML='<audio controls preload="metadata" src="'+url+'"></audio><small>'+timer.textContent+' · Preview before sending</small>';preview.classList.remove('hidden');actions.classList.remove('hidden');status.textContent='Preview your recording';wave.classList.remove('recording');stopTracks();};recorder.start();started=Date.now();status.textContent='Recording…';stop.disabled=false;wave.classList.add('recording');interval=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);timer.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');},250);}catch(e){record.disabled=false;status.textContent='Microphone permission is required';toast(e.message||'Microphone access denied.');}};
  stop.onclick=()=>{if(recorder&&recorder.state==='recording'){recorder.stop();stop.disabled=true;record.disabled=true;}};
  mcGetById('roomVoiceDelete').onclick=()=>{cleanup();closeModal();};
  mcGetById('roomVoiceSend').onclick=async()=>{if(!blob)return;const send=mcGetById('roomVoiceSend');send.disabled=true;send.textContent='Sending…';try{const ext=blob.type.includes('ogg')?'ogg':blob.type.includes('mp4')?'m4a':'webm';const file=new File([blob],'voice-note-'+Date.now()+'.'+ext,{type:blob.type||'audio/webm'});const fd=new FormData();fd.append('text','');fd.append('file',file);const sent=await api('/api/rooms/'+encodeURIComponent(roomId)+'/messages',{method:'POST',body:fd,uploadProgress:true});if(sent.message&&String(state.currentRoom)===String(roomId))appendMessage(sent.message);cleanup();closeModal();}catch(e){send.disabled=false;send.textContent='📤 Send voice note';toast(e.message||'Could not send voice note.');}};
  const modalRoot=mcGetById('modal');modalRoot?.addEventListener('click',e=>{if(e.target.closest('.modal-close,.close-modal'))cleanup();},{once:true});
}

function openDMVoiceRecorder(peerId){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('Voice recording is not supported in this browser.');return;}
  modal('<div class="dm-voice-modal"><h2>🎤 Voice message</h2><div id="dmVoiceStatus">Ready to record</div><div id="dmVoiceTimer" class="dm-voice-timer">00:00</div><div id="dmVoiceWave" class="dm-voice-wave" aria-hidden="true">▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆ ▂</div><div class="toolbar"><button type="button" class="primary" id="dmVoiceRecord">● Record</button><button type="button" class="mini" id="dmVoiceStop" disabled>■ Stop</button></div><div id="dmVoicePreview" class="dm-voice-preview hidden"></div><div class="toolbar hidden" id="dmVoiceActions"><button type="button" class="mini danger" id="dmVoiceDelete">🗑 Delete</button><button type="button" class="primary" id="dmVoiceSend">📤 Send voice note</button></div></div>');
  const status=mcGetById('dmVoiceStatus'),timer=mcGetById('dmVoiceTimer'),wave=mcGetById('dmVoiceWave'),record=mcGetById('dmVoiceRecord'),stop=mcGetById('dmVoiceStop'),preview=mcGetById('dmVoicePreview'),actions=mcGetById('dmVoiceActions');let stream=null,recorder=null,chunks=[],started=0,interval=null,blob=null,url=null;
  const stopTracks=()=>{if(interval)clearInterval(interval);stream?.getTracks().forEach(t=>t.stop());stream=null;};const cleanup=()=>{stopTracks();if(url){URL.revokeObjectURL(url);url=null;}};
  record.onclick=async()=>{record.disabled=true;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};recorder.onstop=()=>{blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});url=URL.createObjectURL(blob);preview.innerHTML='<audio controls preload="metadata" src="'+url+'"></audio><small>'+timer.textContent+' · Preview before sending</small>';preview.classList.remove('hidden');actions.classList.remove('hidden');status.textContent='Preview your recording';wave.classList.remove('recording');stopTracks();};recorder.start();started=Date.now();status.textContent='Recording…';stop.disabled=false;wave.classList.add('recording');interval=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);timer.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');},250);}catch(e){record.disabled=false;status.textContent='Microphone permission is required';toast(e.message||'Microphone access denied.');}};
  stop.onclick=()=>{if(recorder&&recorder.state==='recording'){recorder.stop();stop.disabled=true;record.disabled=true;}};
  mcGetById('dmVoiceDelete').onclick=()=>{cleanup();closeModal();};
  mcGetById('dmVoiceSend').onclick=async()=>{if(!blob)return;const send=mcGetById('dmVoiceSend');send.disabled=true;send.textContent='Sending…';try{const ext=blob.type.includes('ogg')?'ogg':blob.type.includes('mp4')?'m4a':'webm';const file=new File([blob],'voice-note-'+Date.now()+'.'+ext,{type:blob.type||'audio/webm'});const fd=new FormData();fd.append('text','');fd.append('file',file);if(state.dmReplyTo)fd.append('replyTo',state.dmReplyTo);const sent=await api('/api/dm/'+encodeURIComponent(peerId),{method:'POST',body:fd,uploadProgress:true});if(sent.message){state.dmMessages=state.dmMessages||[];if(!state.dmMessages.some(m=>String(m.id)===String(sent.message.id)))state.dmMessages.push(sent.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(sent.message,state.dmMessages,state.dmPeerUser));list.scrollTop=list.scrollHeight;}}cleanup();closeModal();loadDMList().catch(()=>{});}catch(e){send.disabled=false;send.textContent='📤 Send voice note';toast(e.message||'Could not send voice note.');}};
  const modalRoot=mcGetById('modal');modalRoot?.addEventListener('click',e=>{if(e.target.closest('.modal-close,.close-modal'))cleanup();},{once:true});
}

async function openDM(id) {
  try {
    let user;
    if(String(id)==="system-bot"){
      user={id:"system-bot",username:"System",displayName:"System Bot",rank:"BOT",online:false,settings:{},avatar:null};
    }else{
      const users = await api("/api/users");
      user = (users.users || []).find(x => String(x.id) === String(id));
      // User lists may omit offline/hidden accounts; resolve the peer directly as fallback.
      if(!user){
        try{const profile=await api(`/api/users/${encodeURIComponent(id)}/profile`);user=profile.user||profile;}
        catch{}
      }
    }
    if (!user) {
      toast("User not found.");
      return;
    }

    const nextPeerId=String(id);
    if(String(state.dmUserId||"")!==nextPeerId){
      // Never let a recovery request for the newly selected peer merge with
      // the previous conversation's messages while the new history is loading.
      state.dmMessages=[];
    }
    state.dmUserId=nextPeerId;
    state.dmPeerUser=user;
    // Remember the most recently opened conversation for inbox ordering.
    if(state.user?.id)safeStorage.setItem("mc_dm_last_opened_"+String(state.user.id),String(id));

    const data = await api(`/api/dm/${id}`);
    const messages = data.messages || [];
    state.dmMessages = messages;

    const nickData=(await api('/api/private-nicknames').catch(()=>({nicknames:{}}))).nicknames||{};
    const privateNickname=nickData[String(user.id)]||'';
    modal(`
      <div class="dm-chat-header">
        <div class="dm-chat-person">
          <button type="button" class="dm-profile-link dm-profile-avatar" data-dm-open-profile="${esc(user.id)}" aria-label="Open ${esc(user.displayName)}'s profile">${avatar(user)}</button>
          <div class="dm-chat-person-copy">
            <button type="button" class="dm-profile-link dm-profile-name" data-dm-open-profile="${esc(user.id)}">${esc(privateNickname||user.displayName)}</button>
            <span><i class="${user.online?'is-online':'is-offline'}"></i> ${user.online?'Online':'Offline'}</span>
          </div>
        </div>
        <div class="dm-chat-actions">
          <button type="button" class="mini dm-settings-toggle" id="dmChatSettingsBtn" title="Conversation settings" aria-expanded="false">⚙️</button>
          <button type="button" class="mini dm-search-toggle" id="dmSearchToggle" title="Search conversation" aria-expanded="false" aria-controls="dmMessageSearchPanel">⌕</button>
          <button type="button" class="mini dm-minimize-button" id="dmChatMinimizeBtn" title="Minimize conversation" aria-label="Minimize conversation">−</button>
          <button type="button" class="mini dm-close-button" id="dmChatCloseBtn" title="Close conversation" aria-label="Close conversation">×</button>
          <div class="dm-settings-menu hidden" id="dmChatSettingsMenu">
<button type="button" data-dm-action="nickname">✏️ <span><b>Nickname</b><small>Set a private nickname</small></span></button>
<button type="button" data-dm-action="ignore">🚫 <span><b>Ignore</b><small>Block this user</small></span></button>
<button type="button" data-dm-action="mute">🔕 <span><b>Mute</b><small>Mute conversation notifications</small></span></button>
<button type="button" data-dm-action="archive">▣ <span><b>Archive</b><small>Move conversation to Archived</small></span></button>
<button type="button" data-dm-action="report">⚑ <span><b>Report</b><small>Report this conversation</small></span></button></div></div>
      </div>
      <div class="dm-message-search hidden" id="dmMessageSearchPanel"><span>⌕</span><input id="dmMessageSearch" placeholder="Search in this conversation…" autocomplete="off"><small id="dmSearchCount">${messages.length} messages</small></div>
      <div
        id="dmMessages"
        class="messages dm-message-list"
        style="height:45vh"
      >
        ${
          messages.length
            ? messages.map(message => dmMessageHTML(message, messages, user)).join("")
            : `<p class="muted">No private messages yet.</p>`
        }
      </div>

      ${
        state.dmReplyTo
          ? `
            <div class="dm-replybar">
              <div class="dm-reply-content">
                <div>
                  <strong>
                    ↪ Replying to ${esc(state.dmReplyAuthor || user.displayName)}
                  </strong>
                  <div class="dm-reply-preview">
                    ${state.dmReplyTo ? (()=>{const quotedMessage=(state.dmMessages||[]).find(m=>String(m.id)===String(state.dmReplyTo));return quotedMessage&&!quotedMessage.deleted?quotedMessagePreviewHTML(quotedMessage):esc(state.dmReplyText||"Original message");})() : esc(state.dmReplyText||"Original message")}
                  </div>
                </div>
                <button
                  type="button"
                  class="mini danger"
                  onclick="cancelDMReply()"
                >
                  ✕
                </button>
              </div>
            </div>
          `
          : ""
      }

      <form id="dmForm" class="composer dm-composer">
        <button type="button" class="dm-tools-toggle" id="dmToolsToggle" aria-expanded="false">＋</button><div class="dm-tools-drawer hidden" id="dmToolsDrawer"><button type="button" data-dm-tool="attach">📎 Upload</button><button type="button" data-dm-tool="voice">🎤 Voice message</button><button type="button" data-dm-tool="sticker">🩷 Stickers</button><button type="button" data-dm-tool="youtube">▶️ YouTube</button><button type="button" data-dm-tool="reels">🎬 Reels</button><button type="button" data-dm-tool="doodle">✏️ Doodle</button><button type="button" data-dm-tool="gif">🎞️ GIF</button><input id="dmFile" type="file" accept="image/*,audio/*" hidden></div>
        <span id="dmFileName" class="muted dm-file-name"></span>
        <input id="dmText" placeholder="Write a private message…" maxlength="4000" autocomplete="off">
        <button class="send" type="submit">Send ↗</button>
      </form>
    `);

    mcGetById('dmToolsToggle')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();const drawer=mcGetById('dmToolsDrawer'),button=mcGetById('dmToolsToggle');if(!drawer||!button)return;const opening=drawer.classList.contains('hidden');if(opening){drawer.classList.remove('hidden');drawer.classList.add('open');button.setAttribute('aria-expanded','true');positionChatTools(button,drawer,'grid');}else closeQuickActions(drawer,button);});
    mcGetById('dmToolsDrawer')?.addEventListener('click',event=>{const tool=event.target.closest('[data-dm-tool]');if(!tool)return;const kind=tool.dataset.dmTool;closeQuickActions(mcGetById('dmToolsDrawer'),mcGetById('dmToolsToggle'));if(kind==='attach'){mcGetById('dmFile')?.click();return;}if(kind==='voice'){openDMVoiceRecorder(id);return;}if(kind==='sticker'){openDMStickerPicker(id);return;}if(kind==='gif'){openGifPicker(id);return;}if(kind==='youtube'){openYoutubePanel(id);return;}if(kind==='doodle'){openDoodleComposer(id);return;}if(kind==='reels'){openReelSharePicker(id);return;}});
    const dmTargetId=String(user.id),dmSettings=mcGetById('dmChatSettingsMenu'),dmSettingsBtn=mcGetById('dmChatSettingsBtn');
    dmSettingsBtn?.addEventListener('click',()=>{dmSettings?.classList.toggle('hidden');dmSettingsBtn.setAttribute('aria-expanded',String(!dmSettings?.classList.contains('hidden')));});
    mcGetById('dmChatCloseBtn')?.addEventListener('click',closeModal);
    mcGetById('dmChatMinimizeBtn')?.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      minimizeActiveDM();
    });
    mcGetById('dmSearchToggle')?.addEventListener('click',()=>{
      const panel=mcGetById('dmMessageSearchPanel'),toggle=mcGetById('dmSearchToggle');
      panel?.classList.toggle('hidden');
      const opened=!!panel&&!panel.classList.contains('hidden');
      toggle?.setAttribute('aria-expanded',String(opened));
      if(opened)mcGetById('dmMessageSearch')?.focus();
      else if(mcGetById('dmMessageSearch')){mcGetById('dmMessageSearch').value='';mcGetById('dmMessageSearch').dispatchEvent(new Event('input',{bubbles:true}));}
    });
    mcGetById('dmMessages')?.addEventListener('click',event=>{
      const profile=event.target.closest('[data-dm-open-profile]');
      if(profile){event.preventDefault();openUser(profile.dataset.dmOpenProfile);return;}
      if(event.target.closest('.dm-message-actions'))return;
      const message=event.target.closest('.dm-msg');
      if(!message)return;
      const wasActive=message.classList.contains('dm-actions-open');
      mcGetById('dmMessages')?.querySelectorAll('.dm-msg.dm-actions-open').forEach(node=>node.classList.remove('dm-actions-open'));
      if(!wasActive)message.classList.add('dm-actions-open');
    });
    document.querySelectorAll('[data-dm-open-profile]').forEach(link=>link.addEventListener('click',event=>{
      event.preventDefault();openUser(link.dataset.dmOpenProfile);
    }));
    mcGetById('dmMessages')?.addEventListener("click",async event=>{
      const button=event.target?.closest?.("[data-dm-delete]");
      if(!button)return;
      const messageId=String(button.dataset.dmDelete||"");
      const message=(state.dmMessages||[]).find(item=>String(item.id)===messageId);
      if(!message||message.deleted||String(message.from)!==String(state.user?.id))return;
      if(!confirm("Delete this private message for both participants? This cannot be undone."))return;
      button.disabled=true;
      try{
        const result=await api("/api/dm/messages/"+encodeURIComponent(messageId),{method:"DELETE"});
        const updated=result.message||{...message,text:"",attachment:null,deleted:true,deletedAt:Date.now()};
        state.dmMessages=(state.dmMessages||[]).map(item=>String(item.id)===messageId?{...item,...updated}:item);
        const list=mcGetById("dmMessages");
        if(list&&state.dmPeerUser){list.innerHTML=state.dmMessages.map(item=>dmMessageHTML(item,state.dmMessages,state.dmPeerUser)).join("");list.scrollTop=list.scrollHeight;}
        toast("Private message deleted.");
        loadDMList().catch(()=>{});
      }catch(error){toast(error.message||"Could not delete the message.");button.disabled=false;}
    });
    dmSettings?.querySelectorAll('[data-dm-action]').forEach(btn=>btn.addEventListener('click',async()=>{
      const action=btn.dataset.dmAction;dmSettings.classList.add('hidden');
      if(action==='nickname'){modal(`<h2>Set nickname for this user</h2><p class="muted">Only you can see this nickname. Their username and account identity stay unchanged.</p><input id="privateNicknameInput" maxlength="50" value="${esc(privateNickname)}" placeholder="Private nickname"><div class="toolbar"><button class="primary" id="savePrivateNicknameBtn">Save</button></div>`);mcGetById('savePrivateNicknameBtn').onclick=async()=>{try{await api('/api/private-nickname',{method:'POST',body:JSON.stringify({targetId:user.id,nickname:mcGetById('privateNicknameInput').value.trim()})});closeModal();openDM(user.id);}catch(e){toast(e.message)}};return;}
      if(action==='ignore'){try{await block(user.id);closeModal();toast('User ignored.');}catch(e){toast(e.message)}return;}
      if(action==='mute'){const muted=!!dmPrefs().muted?.[dmTargetId];dmSetPref('muted',dmTargetId,!muted);toast(muted?'Conversation unmuted.':'Conversation muted.');return;}
      if(action==='archive'){const archived=!!dmPrefs().archived?.[dmTargetId];dmSetPref('archived',dmTargetId,!archived);closeModal();toast(archived?'Conversation unarchived.':'Conversation archived.');return;}
      if(action==='report'){const reason=prompt('Reason for reporting this private conversation:','Inappropriate private message');if(reason===null)return;try{await api('/api/report',{method:'POST',body:JSON.stringify({reportedUserId:user.id,conversationWithId:state.user.id,reason})});toast('Report submitted.');}catch(e){toast(e.message)}}
    }));
    const box = mcGetById("dmMessages");
    if (box) box.scrollTop = box.scrollHeight;
    // The conversation DOM now exists. Fetch again now so a message that arrived
    // while the contact list/modal was loading appears without reopening the DM.
    // The active conversation receives incoming messages directly via Socket.IO.
    const dmSearch=mcGetById("dmMessageSearch");
    dmSearch?.addEventListener("input",()=>{
      const q=dmSearch.value.trim().toLowerCase();
      let visible=0;
      box?.querySelectorAll(".dm-msg").forEach(node=>{
        const match=!q||node.textContent.toLowerCase().includes(q);
        node.hidden=!match;
        if(match) visible++;
      });
      if(mcGetById("dmSearchCount")) mcGetById("dmSearchCount").textContent=q?(`${visible} match${visible===1?"":"es"}`):(`${messages.length} messages`);
    });
    document.querySelectorAll("[data-dm-emoji]").forEach(button=>button.addEventListener("click",()=>{
      const input=mcGetById("dmText"); if(!input)return;
      const start=input.selectionStart??input.value.length, end=input.selectionEnd??input.value.length, emoji=button.dataset.dmEmoji;
      input.value=input.value.slice(0,start)+emoji+input.value.slice(end);
      input.focus(); input.setSelectionRange(start+emoji.length,start+emoji.length);
    }));

    try {
      await api(`/api/dm/${id}/read`, { method: "POST" });
      // Refresh badges/inbox only after the server confirms read receipts.
      refreshTopDMUnreadBadge().catch(()=>{});
      loadDMList().catch(()=>{});
    } catch (error) {
      console.warn("Could not mark opened conversation as read:",error?.message||error);
    }

    mcGetById("dmFile")?.addEventListener("change",()=>{
      const f=mcGetById("dmFile").files?.[0];
      if(mcGetById("dmFileName")) mcGetById("dmFileName").textContent=f?`📎 ${f.name}`:"";
    });

    const draftKey="mc_dm_draft_"+String(state.user?.id||"")+"_"+String(id);
    const dmInput=mcGetById("dmText");
    if(dmInput){dmInput.value=safeStorage.getItem(draftKey)||"";dmInput.addEventListener("input",()=>{if(dmInput.value)safeStorage.setItem(draftKey,dmInput.value);else safeStorage.removeItem(draftKey);if(state.socket?.connected)state.socket.emit("dm-typing",{userId:id,user:state.user?.displayName||state.user?.username,typing:!!dmInput.value.trim()});});}
    mcGetById("dmForm").onsubmit = async e => {
      e.preventDefault();
      const input = mcGetById("dmText");
      const file = mcGetById("dmFile")?.files?.[0];
      const text = input.value.trim();
      if (!text && !file) return;
      try {
        const fd = new FormData();
        fd.append("text", text);
        if (state.dmReplyTo) fd.append("replyTo", state.dmReplyTo);
        if (file) fd.append("file", file);
        const sent = await api(`/api/dm/${encodeURIComponent(id)}`, {method:"POST",body:fd,uploadProgress:!!file});
        // Reconcile only this private conversation after a successful send.
        // The refresh updates the open message list, not the website or modal.
        // Render the acknowledged message immediately instead of reloading users,
        // conversation history and nicknames after every send.
        if(sent.message){
          state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
          if(!state.dmMessages.some(item=>String(item.id)===String(sent.message.id))){
            state.dmMessages.push(sent.message);
            const list=mcGetById("dmMessages");
            if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(sent.message,state.dmMessages,state.dmPeerUser||user));list.scrollTop=list.scrollHeight;}
          }
        }
        input.value=""; safeStorage.removeItem(draftKey); if(state.socket?.connected)state.socket.emit("dm-typing",{userId:id,user:state.user?.displayName||state.user?.username,typing:false}); if(mcGetById("dmFile")) mcGetById("dmFile").value=""; if(mcGetById("dmFileName")) mcGetById("dmFileName").textContent="";
        state.dmReplyTo=null; state.dmReplyUser=null; state.dmReplyAuthor=null; state.dmReplyText=null;
        const count=mcGetById("dmSearchCount");if(count)count.textContent=(state.dmMessages||[]).length+" messages";
        // The API response renders the sender copy; Socket.IO delivers it to the recipient and other devices.
        loadDMList().catch(()=>{});
      } catch(error){ toast(error.message); }
    };
    mcGetById("reportDmBtn")?.addEventListener("click",async()=>{const reason=prompt("Reason for reporting this private conversation:","Inappropriate private message");if(reason===null)return;try{await api("/api/report",{method:"POST",body:JSON.stringify({reportedUserId:id,conversationWithId:state.user.id,reason})});toast("Report submitted.");}catch(e){toast(e.message)}});
    mcGetById("dmText")?.focus();
  } catch (error) {
    toast(error.message);
  }
}


async function forwardDMMsg(messageId,conversationUserId){
  const message=(state.dmMessages||[]).find(m=>String(m.id)===String(messageId));
  if(!message||message.deleted)return;
  if(!message.text){toast("Only text messages can be forwarded right now.");return;}
  const username=prompt("Forward this message to which username?");
  if(username===null||!username.trim())return;
  try{
    const users=await api("/api/users");
    const target=(users.users||[]).find(u=>String(u.id)!==String(state.user?.id)&&
      (String(u.username||"").toLowerCase()===username.trim().replace(/^@/,"").toLowerCase()||
       String(u.displayName||"").toLowerCase()===username.trim().toLowerCase()));
    if(!target){toast("User not found. Enter their exact username.");return;}
    const originalSender=String(message.from)===String(state.user?.id)?"you":(state.dmPeerUser?.username||state.dmPeerUser?.displayName||"the sender");
    const fd=new FormData();
    fd.append("text","↗ Forwarded message from "+originalSender+":\n\n"+message.text);
    await api("/api/dm/"+encodeURIComponent(target.id),{method:"POST",body:fd});
    toast("Message forwarded to @"+(target.username||target.displayName)+".");
    loadDMList().catch(()=>{});
  }catch(error){toast(error.message||"Could not forward message.");}
}
async function reportDMMsg(messageId,senderId){
  const message=(state.dmMessages||[]).find(m=>String(m.id)===String(messageId));
  if(!message||message.deleted||String(senderId)===String(state.user?.id))return;
  const reason=prompt("Why are you reporting this message?","");
  if(reason===null||!reason.trim())return;
  try{
    await api("/api/report",{method:"POST",body:JSON.stringify({
      reportedUserId:String(senderId),conversationWithId:String(state.user.id),
      reason:"Message report: "+String(message.text||"").slice(0,250)+" | Reason: "+reason.trim().slice(0,250)
    })});
    toast("Report submitted to staff.");
  }catch(error){toast(error.message||"Could not submit report.");}
}

function replyDMMsg(messageId, userId) {
  const message = state.dmMessages?.find(
    m => String(m.id) === String(messageId)
  );

  if (!message) {
    toast("Original message is no longer available.");
    return;
  }

  state.dmReplyTo = message.id;
  state.dmReplyUser = userId;
  state.dmReplyAuthor =
    String(message.from) === String(state.user.id)
      ? "You"
      : ((state.dmMessages.find(m => m.from === message.from)?.displayName) || "User");
  state.dmReplyText =
    message.text ||
    (message.attachment ? "📎 Attachment" : "Message");

  openDM(userId);
}

function cancelDMReply() {
  const userId = state.dmReplyUser || state.dmUserId;

  state.dmReplyTo = null;
  state.dmReplyUser = null;
  state.dmReplyAuthor = null;
  state.dmReplyText = null;

  if (userId) {
    openDM(userId);
  }
}

async function jumpToDMMessage(id) {
  const targetId=String(id);
  const findTarget=()=>Array.from(document.querySelectorAll("[data-dmid]")).find(node=>String(node.dataset.dmid)===targetId);
  let element=findTarget();
  const peerId=String(state.dmUserId||"");
  if(!element&&peerId){
    try{await refreshActiveDMMessageList(peerId);}catch(error){console.warn("DM quote target refresh failed",error);}
    element=findTarget();
  }
  if(!element&&peerId){
    try{
      const result=await api("/api/dm/"+encodeURIComponent(peerId)+"/messages/"+encodeURIComponent(targetId));
      if(result?.message&&String(state.dmUserId||"")===peerId){
        const merged=new Map((state.dmMessages||[]).map(m=>[String(m.id),m]));
        merged.set(targetId,result.message);
        state.dmMessages=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
        const list=mcGetById("dmMessages");if(list)list.innerHTML=state.dmMessages.map(m=>dmMessageHTML(m,state.dmMessages,state.dmPeerUser||{})).join("");
        element=findTarget();
      }
    }catch(error){console.warn("Targeted DM quote lookup failed",error);}
  }
  if(!element){toast("Original message could not be found or is no longer available.");return;}
  element.scrollIntoView({behavior:"smooth",block:"center"});
  element.classList.add("quote-highlight");
  setTimeout(()=>element.classList.remove("quote-highlight"),2200);
}

/* ---------------- SAVED / SEARCH ---------------- */

function messageResultHTML(message,opts={}){
  const room=state.rooms.find(r=>r.id===message.roomId);
  const text=message.deletedSnapshot?.text ?? message.text ?? '';
  return `<article class="card search-result" data-result-id="${esc(message.id)}">
    <div class="search-result-head">
      ${avatar(message)}
      <div><b>${esc(message.displayName||message.username||'Unknown')}</b> <span class="muted">@${esc(message.username||'')}</span><div class="muted">${esc(room?.name||message.roomId||'Unknown room')} · ${fmt(message.time)}</div></div>
    </div>
    <div class="search-result-text">${esc(text||'(no text)')}</div>
    ${message.attachment?.url?`<div class="muted">📎 ${esc(message.attachment.name||message.attachment.type||'Attachment')}</div>`:''}
    <div class="toolbar">${!opts.saved?`<button class="mini" onclick="openResultMessage('${esc(message.id)}','${esc(message.roomId||'')}')">Open message</button>`:''}${opts.saved?`<button class="mini danger" onclick="saveMsg('${esc(message.id)}')">Remove saved</button>`:''}</div>
  </article>`;
}

async function loadSavedMessages(){
  try{
    const data=await api('/api/saved-messages');
    const messages=data.messages||[];
    mcGetById('saved').innerHTML=messages.length?messages.map(m=>messageResultHTML(m,{saved:true})).join(''):`<div class="room-empty"><div>🔖</div><b>No saved messages yet</b><span>Use the 🔖 button on any message to save it here.</span></div>`;
  }catch(e){toast(e.message)}
}

async function loadSearchRooms(){
  try{
    const data=await api('/api/rooms');
    const rooms=data.rooms||[];
    const sel=mcGetById('sr');
    const old=sel.value;
    sel.innerHTML='<option value="">All rooms</option>'+rooms.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');
    sel.value=old;
  }catch(e){toast(e.message)}
}

mcGetById('searchForm').onsubmit=async e=>{
  e.preventDefault();
  try{
    const q=encodeURIComponent(mcGetById('sq').value.trim());
    const author=encodeURIComponent(mcGetById('sa').value.trim());
    const roomId=encodeURIComponent(mcGetById('sr').value);
    const data=await api(`/api/search/messages?q=${q}&author=${author}&roomId=${roomId}`);
    const messages=data.messages||[];
    mcGetById('searchResults').innerHTML=messages.length?messages.map(m=>messageResultHTML(m)).join(''):`<div class="room-empty"><div>🔎</div><b>No matching messages</b><span>Try a different keyword, author or room.</span></div>`;
  }catch(e){toast(e.message)}
};

async function openResultMessage(id,roomId){
  try{
    if(roomId){
      await joinRoom(roomId);
      const el=document.querySelector(`[data-mid="${CSS.escape(String(id))}"]`);
      if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('quote-highlight');setTimeout(()=>el.classList.remove('quote-highlight'),1400);}
    }else{
      toast('Room information is unavailable for this message.');
    }
  }catch(e){toast(e.message)}
}


/* ---------------- NEWS ---------------- */

async function loadNews() {
  try {
    const data=await api("/api/news");
    mcGetById("news").innerHTML=(data.news||[]).map(n=>{
      const comments=n.comments||[], likes=Array.isArray(n.likes)?n.likes.map(String):[];
      const liked=likes.includes(String(state.user?.id));
      const authorButton=n.authorId? `<button type="button" class="news-author-link" data-news-author="${esc(n.authorId)}"><span class="news-author-avatar">${n.avatar?`<img src="${esc(n.avatar)}" alt="">`:'📰'}</span><span><b>${esc(n.author||'Maleficent Chat')}</b><small>${fmt(n.time)}</small></span></button>`:`<div class="news-author-link"><span class="news-author-avatar">${n.avatar?`<img src="${esc(n.avatar)}" alt="">`:'📰'}</span><span><b>${esc(n.author||'Maleficent Chat')}</b><small>${fmt(n.time)}</small></span></div>`;
      return `<article class="card news-card news-card-premium" data-news-id="${esc(n.id)}">
        <header class="news-card-top">${authorButton}<button class="social-more" data-news-more="${esc(n.id)}" aria-label="Post options">•••</button></header>
        <div class="news-post-content"><div class="news-body">${esc(n.body||'')}</div></div>
        ${n.attachment?.type?.startsWith('image/')?`<img class="news-attachment" src="${esc(n.attachment.url)}" alt="News photo" loading="lazy">`:''}
        <div class="news-actions news-actions-clean"><button class="news-like-button news-like-icon ${liked?'is-liked':''}" type="button" data-news-like="${esc(n.id)}" aria-pressed="${liked}" aria-label="${liked?'Unlike':'Like'}" title="${liked?'Unlike':'Like'}">♥</button><button class="news-comments-action" type="button" data-news-comments="${esc(n.id)}">▢ <span>Comments</span></button></div>
        <div class="social-post-options hidden" id="newsOptions-${esc(n.id)}"><button type="button" data-news-likes="${esc(n.id)}">♥ Likes</button>${String(n.authorId)===String(state.user?.id)?`<button type="button" data-news-edit="${esc(n.id)}">✎ Edit</button>`:""}${canFeature('delete_news')?`<button type="button" data-news-delete="${esc(n.id)}">⌫ Delete</button>`:""}<button type="button" data-news-report="${esc(n.id)}">⚑ Report</button></div>
      </article>`;
    }).join("")||`<div class="news-empty-state"><span>✦</span><b>Nothing new just yet</b><p>Community announcements will appear here.</p></div>`;
    document.querySelectorAll('[data-news-more]').forEach(b=>b.onclick=()=>{mcGetById('newsOptions-'+b.dataset.newsMore)?.classList.toggle('hidden')});
    document.querySelectorAll('[data-news-delete]').forEach(b=>b.onclick=()=>deleteNews(b.dataset.newsDelete));
    document.querySelectorAll('[data-news-edit]').forEach(b=>b.onclick=()=>editNewsPost(b.dataset.newsEdit));
    document.querySelectorAll('[data-news-report]').forEach(b=>b.onclick=async()=>{const id=b.dataset.newsReport;try{await api('/api/news/'+encodeURIComponent(id)+'/report',{method:'POST',body:JSON.stringify({reason:'Reported by community member'})});toast('Report submitted.')}catch(e){toast(e.message||'Reporting is unavailable for this post.')}});
    document.querySelectorAll('[data-news-like]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api('/api/news/'+encodeURIComponent(b.dataset.newsLike)+'/like',{method:'POST',body:JSON.stringify({})});await loadNews()}catch(e){toast(e.message||'Could not like this post.')}finally{b.disabled=false}});
    document.querySelectorAll('[data-news-likes]').forEach(b=>b.onclick=()=>openNewsLikes(b.dataset.newsLikes));
    document.querySelectorAll('[data-news-comments]').forEach(b=>b.onclick=()=>openNewsComments(b.dataset.newsComments));
    document.querySelectorAll('[data-news-author]').forEach(b=>b.onclick=()=>openUser(b.dataset.newsAuthor));
  } catch (error) { toast(error.message); }
}
async function openNewsLikes(id){
  try{
    const data=await api('/api/news/'+encodeURIComponent(id)+'/likes');
    const users=data.users||[];
    modal(`<div class="news-likes-modal"><h2>People who liked this</h2><div class="news-likes-list">${users.map(u=>`<button type="button" class="news-liker-row" data-news-liker="${esc(u.id)}">${avatar(u)}<span><b>${esc(u.displayName||u.username)}</b><small>@${esc(u.username||'member')}</small></span></button>`).join('')||'<p class="muted">No likes yet.</p>'}</div></div>`);
    document.querySelectorAll('[data-news-liker]').forEach(b=>b.onclick=()=>{closeModal();openUser(b.dataset.newsLiker)});
  }catch(e){toast(e.message||'Could not load likes.')}
}


// News publishing — explicitly wired here so the control keeps working after
// the redesigned News view is rendered/re-rendered.
function openPublishNews(){
  if(!state.user){toast('Please log in before publishing.');return;}
  modal(`<div class="publish-news-modal instagram-publish-modal news-compose-v2">
    <div class="instagram-compose-head">
      <div><h2>＋ Create a News post</h2><p class="muted">Share an update with the Maleficent Chat community.</p></div>
      <span class="news-compose-mark">📰 NEWS</span>
    </div>
    <div class="instagram-compose-author">${avatar(state.user,'avatar')}<div><b>${esc(state.user?.displayName||state.user?.username||'You')}</b><small class="muted">Publishing to Community News</small></div></div>
    <form id="newsForm" novalidate>
      <div class="news-composer-shell">
        <textarea id="nb" rows="3" maxlength="3000" placeholder="What's happening? Share an update…" required></textarea>
        <div class="news-composer-tools">
          <button type="button" class="news-icon-button" id="newsAttach" aria-label="Attach photo" title="Attach photo">＋</button>
          <button type="submit" class="news-icon-button news-send-button" id="newsComposePublish" aria-label="Publish post" title="Publish">➤</button>
        </div>
      </div>
      <input id="nphoto" type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
      <div id="newsPhotoPreview" class="instagram-photo-preview hidden"><img id="newsPhotoPreviewImage" alt="Selected News photo preview"><button type="button" class="mini danger" id="newsPhotoRemove">Remove photo</button></div>
      <div class="news-compose-footer"><button type="button" class="news-compose-cancel" id="newsComposeCancel">Cancel</button><small class="muted">Your post will appear in the News feed.</small></div>
      <p id="newsComposeError" class="error" role="status" aria-live="polite"></p>
    </form>
  </div>`);
  const form=mcGetById('newsForm'),photo=mcGetById('nphoto'),preview=mcGetById('newsPhotoPreview'),previewImage=mcGetById('newsPhotoPreviewImage');
  const publish=mcGetById('newsComposePublish'),errorBox=mcGetById('newsComposeError');
  mcGetById('newsComposeCancel')?.addEventListener('click',closeModal);
  mcGetById('newsAttach')?.addEventListener('click',()=>photo?.click());
  photo?.addEventListener('change',()=>{
    const file=photo.files?.[0];
    if(!file){preview?.classList.add('hidden');return;}
    if(!file.type.startsWith('image/')){photo.value='';toast('Choose a supported image file.');return;}
    if(file.size>10*1024*1024){photo.value='';toast('News photos must be 10 MB or smaller.');return;}
    const reader=new FileReader();
    reader.onload=()=>{if(previewImage)previewImage.src=String(reader.result||'');preview?.classList.remove('hidden');};
    reader.onerror=()=>toast('Could not preview this image.');
    reader.readAsDataURL(file);
  });
  mcGetById('newsPhotoRemove')?.addEventListener('click',()=>{
    if(photo)photo.value='';
    if(previewImage)previewImage.removeAttribute('src');
    preview?.classList.add('hidden');
  });
  const publishPost=async()=>{
    if(publish?.disabled)return;
    const body=mcGetById('nb')?.value.trim()||'';
    const file=photo?.files?.[0];
    if(!body&&!file){if(errorBox)errorBox.textContent='Write an update or attach a photo before publishing.';return;}
    if(file&&(!file.type.startsWith('image/')||file.size>10*1024*1024)){
      if(errorBox)errorBox.textContent='Choose an image no larger than 10 MB.';return;
    }
    publish.disabled=true;
    publish.textContent='…';
    if(errorBox)errorBox.textContent='';
    try{
      const payload=new FormData();
      payload.append('body',body);
      if(file)payload.append('file',file);
      await api('/api/news',{method:'POST',body:payload,uploadProgress:true});
      closeModal();
      await loadNews();
      toast('Your News post is published.');
    }catch(err){
      const message=err.message||'Could not publish this News post.';
      if(errorBox)errorBox.textContent=message;
      toast(message);
      if(publish){publish.disabled=false;publish.textContent='➤';}
    }
  };
  // Keep the publish callback on the live button and route both touch/click
  // and form submission through one capture-phase handler. This survives modal
  // overlays and other document-level handlers that may stop bubbling events.
  if(publish){
    publish.__mcPublishAction=publishPost;
    publish.addEventListener('click',event=>{event.preventDefault();publishPost();});
  }
  form?.addEventListener('submit',event=>{event.preventDefault();publishPost();});
}

// Route News actions from mobile pointer/touch as well as ordinary clicks.
// Some Android WebViews can deliver pointer/touch activation without a dependable
// synthesized click when a modal is scrollable. publishPost disables the button
// synchronously, so pointerup + touchend + click cannot submit duplicates.
function handleNewsControlActivation(event){
  const target=event.target;
  const submitButton=target instanceof Element?target.closest('#newsComposePublish'):null;
  if(submitButton){
    event.preventDefault();
    event.stopImmediatePropagation();
    const action=submitButton.__mcPublishAction;
    if(typeof action!=='function'){toast('The News composer is not ready. Close it and open it again.');return;}
    action();
    return;
  }
  const button=target instanceof Element?target.closest('#publishNews'):null;
  if(!button)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(button.disabled||button.classList.contains('hidden'))return;
  try{openPublishNews();}
  catch(error){console.error('News composer failed to open:',error);toast(error?.message||'Could not open the News composer.');}
}
window.addEventListener('pointerup',handleNewsControlActivation,true);
window.addEventListener('touchend',handleNewsControlActivation,{capture:true,passive:false});
window.addEventListener('click',handleNewsControlActivation,true);


/* ---------------- OFFICIAL BRAND NEWS ----------------
   This is a separate editorial channel with its own records, API and composer.
   It intentionally does not reuse community News posts or their renderer. */
const BRAND_NEWS_CATEGORIES=["Product update","Community","Events","Service notice","Behind the scenes"];
function brandNewsCanPublish(){
  return !!state.user && canFeature("publish_news");
}
async function loadBrandNews(){
  const root=mcGetById("brandNewsFeed");if(!root)return;
  root.innerHTML='<div class="brand-news-empty">Gathering official updates…</div>';
  try{
    const result=await api("/api/brand-news");
    const items=Array.isArray(result.items)?result.items:[];
    if(!items.length){
      root.innerHTML='<div class="brand-news-empty"><span>✦</span><b>The next chapter is being written.</b><p>Official Maleficent Chat updates will appear here when they are announced.</p></div>';
      return;
    }
    root.innerHTML=items.map((item,index)=>{
      const category=BRAND_NEWS_CATEGORIES.includes(item.category)?item.category:"Official update";
      const image=item.image?.url?'<img class="brand-news-art" src="'+esc(item.image.url)+'" alt="Official update artwork" loading="lazy">':'';
      const link=item.linkUrl?'<a class="brand-news-link" href="'+esc(item.linkUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(item.linkLabel||"Explore update")+' <span>↗</span></a>':'';
      const remove=brandNewsCanPublish()?'<button type="button" class="brand-news-remove" data-brand-news-delete="'+esc(item.id)+'" aria-label="Delete official update">Delete</button>':'';
      return '<article class="brand-news-story" style="--story-index:'+index+'"><div class="brand-news-story-top"><span class="brand-news-category">'+esc(category)+'</span><time>'+esc(fmt(item.createdAt))+'</time></div><div class="brand-news-story-grid"><div class="brand-news-story-copy"><div class="brand-news-byline"><span class="brand-news-seal">✦</span><span>MALEFICENT CHAT <i>OFFICIAL</i></span></div><h2>'+esc(item.headline||"Official update")+'</h2>'+(item.summary?'<p class="brand-news-summary">'+esc(item.summary)+'</p>':'')+'<div class="brand-news-body">'+esc(item.body||"")+'</div>'+link+'</div>'+(image?'<div class="brand-news-story-media">'+image+'</div>':'')+'</div><footer class="brand-news-story-foot"><span>Published by '+esc(item.author||"Maleficent Chat Team")+'</span>'+remove+'</footer></article>';
    }).join("");
    root.querySelectorAll("[data-brand-news-delete]").forEach(button=>button.addEventListener("click",async()=>{
      if(!confirm("Remove this official Brand News update?"))return;
      button.disabled=true;
      try{await api("/api/brand-news/"+encodeURIComponent(button.dataset.brandNewsDelete),{method:"DELETE"});toast("Official update removed.");await loadBrandNews();}
      catch(error){toast(error.message||"Could not remove this update.");button.disabled=false;}
    }));
  }catch(error){
    root.innerHTML='<div class="brand-news-empty"><b>Brand News could not load.</b><p>'+esc(error.message||"Please try again.")+'</p><button type="button" class="mini" id="brandNewsRetry">Retry</button></div>';
    mcGetById("brandNewsRetry")?.addEventListener("click",loadBrandNews);
  }
}
function openBrandNewsComposer(){
  if(!brandNewsCanPublish()){toast("Brand News publishing requires Admin rank or higher.");return;}
  modal(`<section class="brand-news-composer">
    <div class="brand-news-compose-head"><span class="brand-news-compose-seal">✦</span><div><small>MALEFICENT CHAT · EDITORIAL DESK</small><h2>Publish an official update</h2><p>Write a clear announcement for the whole community.</p></div></div>
    <form id="brandNewsForm">
      <label>Update category<select id="brandNewsCategory">${BRAND_NEWS_CATEGORIES.map(value=>'<option>'+esc(value)+'</option>').join("")}</select></label>
      <label>Headline<input id="brandNewsHeadline" maxlength="120" placeholder="A title people will remember" required></label>
      <label>Short introduction<textarea id="brandNewsSummary" rows="2" maxlength="260" placeholder="A concise preview shown before the full update…" required></textarea></label>
      <label>Full announcement<textarea id="brandNewsBody" rows="7" maxlength="5000" placeholder="Share the details…" required></textarea></label>
      <div class="brand-news-compose-grid"><label>Button label <small>Optional</small><input id="brandNewsLinkLabel" maxlength="32" placeholder="Read more"></label><label>Destination URL <small>Optional</small><input id="brandNewsLinkUrl" type="url" maxlength="500" placeholder="https://…"></label></div>
      <label class="brand-news-art-picker">✧ Add editorial artwork <input id="brandNewsImage" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>
      <div id="brandNewsImageName" class="brand-news-file-name">No artwork selected</div>
      <p id="brandNewsError" class="error" role="status" aria-live="polite"></p>
      <div class="brand-news-compose-actions"><button type="button" class="mini" id="brandNewsCancel">Cancel</button><button type="submit" class="primary" id="brandNewsSubmit">Publish official update</button></div>
    </form>
  </section>`);
  const form=mcGetById("brandNewsForm"),file=mcGetById("brandNewsImage"),submit=mcGetById("brandNewsSubmit"),error=mcGetById("brandNewsError");
  file?.addEventListener("change",()=>{const selected=file.files?.[0];mcGetById("brandNewsImageName").textContent=selected?selected.name+" · "+(selected.size/1024/1024).toFixed(1)+" MB":"No artwork selected";});
  mcGetById("brandNewsCancel")?.addEventListener("click",closeModal);
  form?.addEventListener("submit",async event=>{
    event.preventDefault();if(submit.disabled)return;
    const headline=mcGetById("brandNewsHeadline").value.trim(),summary=mcGetById("brandNewsSummary").value.trim(),body=mcGetById("brandNewsBody").value.trim(),image=file.files?.[0];
    const linkLabel=mcGetById("brandNewsLinkLabel").value.trim(),linkUrl=mcGetById("brandNewsLinkUrl").value.trim();
    if(!headline||!summary||!body){error.textContent="Add a headline, short introduction and full announcement.";return;}
    if(linkUrl){try{const parsed=new URL(linkUrl);if(!["http:","https:"].includes(parsed.protocol))throw new Error();}catch{error.textContent="Enter a valid https:// or http:// destination.";return;}}
    if(image&&(!image.type.startsWith("image/")||image.size>10*1024*1024)){error.textContent="Choose an image up to 10 MB.";return;}
    submit.disabled=true;submit.textContent="Publishing…";error.textContent="";
    try{
      const payload=new FormData();payload.append("category",mcGetById("brandNewsCategory").value);payload.append("headline",headline);payload.append("summary",summary);payload.append("body",body);payload.append("linkLabel",linkLabel);payload.append("linkUrl",linkUrl);if(image)payload.append("file",image);
      await api("/api/brand-news",{method:"POST",body:payload,uploadProgress:true});
      closeModal();await loadBrandNews();toast("Official Brand News update published.");
    }catch(err){error.textContent=err.message||"Could not publish this update.";toast(error.textContent);submit.disabled=false;submit.textContent="Publish official update";}
  });
}
mcGetById("publishBrandNews")?.addEventListener("click",openBrandNewsComposer);

async function openNewsComments(id){
  try{
    const n=(await api("/api/news")).news.find(x=>x.id===id);
    if(!n) return;
    const data=await api(`/api/news/${encodeURIComponent(id)}/comments`);
    const render=comments=>{
      const all=comments||[];
      const children=pid=>all.filter(c=>String(c.parentId||'')===String(pid));
      const renderOne=c=>{
        const liked=(c.likes||[]).map(String).includes(String(state.user?.id));
        return '<div class="news-comment-thread '+(c.parentId?'is-reply':'')+'" data-comment-id="'+esc(c.id)+'"><div class="news-comment">'+
          '<button type="button" class="news-comment-profile-link" data-news-comment-user="'+esc(c.userId||'')+'">'+avatar({displayName:c.displayName,username:c.username,avatar:c.avatar})+'</button>'+
          '<div class="news-comment-main"><div class="news-comment-head"><button type="button" class="news-comment-name-link" data-news-comment-user="'+esc(c.userId||'')+'">'+esc(c.displayName||c.username)+'</button><span class="muted">'+(c.time?esc(new Date(c.time).toLocaleDateString()):'')+'</span></div><p>'+esc(c.text)+'</p>'+
          '<div class="news-comment-actions"><button type="button" class="news-comment-like '+(liked?'is-liked':'')+'" data-comment-like="'+esc(c.id)+'">♥ <span>'+((c.likes||[]).length||'')+'</span></button><button type="button" class="news-comment-reply" data-comment-reply="'+esc(c.id)+'">Reply</button></div></div>'+
          ((c.userId===state.user.id||can('MOD'))?'<button class="mini danger news-comment-delete" onclick="deleteNewsComment(\''+esc(id)+'\',\''+esc(c.id)+'\')">×</button>':'')+'</div>'+children(c.id).map(renderOne).join('')+'</div>';
      };
      const roots=all.filter(c=>!c.parentId);
      return roots.map(renderOne).join('')||'<div class="news-empty-comments">No comments yet. Be the first to comment.</div>';
    };
    const host=mcGetById("newsCommentsPanel");
    if(!host)throw new Error("News comments panel is unavailable.");
    host.innerHTML=`<div class="news-comments-panel-head"><div><h2>Comments</h2><p class="muted">Join the conversation</p></div><div class="news-comments-panel-actions"><span class="news-count">💬 ${(data.comments||[]).length}</span><button type="button" class="news-comments-panel-close" id="closeNewsComments" aria-label="Close comments">×</button></div></div><div class="news-comments-panel-content"><div class="news-comments-list" id="commentsList">${render(data.comments)}</div><form id="commentForm" class="news-comment-form"><input id="commentText" maxlength="1000" placeholder="Write a comment…" required><button class="primary" aria-label="Send comment" title="Send">➤</button></form></div>`;
    host.classList.remove("hidden");
    host.onclick=event=>{const profileLink=event.target.closest("[data-news-comment-user]");if(profileLink){const userId=profileLink.dataset.newsCommentUser;if(userId){event.preventDefault();openUser(userId);return;}}const likeButton=event.target.closest("[data-comment-like]");if(likeButton){api("/api/news/"+encodeURIComponent(id)+"/comments/"+encodeURIComponent(likeButton.dataset.commentLike)+"/like",{method:"POST",body:JSON.stringify({})}).then(()=>openNewsComments(id)).catch(e=>toast(e.message));return;}const replyButton=event.target.closest("[data-comment-reply]");if(replyButton){const form=mcGetById("commentForm"),input=mcGetById("commentText");if(form&&input){form.dataset.replyTo=replyButton.dataset.commentReply;const c=(data.comments||[]).find(x=>String(x.id)===String(replyButton.dataset.commentReply));input.placeholder="Reply to "+(c?.displayName||c?.username||"comment")+"…";input.focus();}}};
    mcGetById("closeNewsComments")?.addEventListener("click",()=>{host.classList.add("hidden");host.innerHTML="";});
    mcGetById("commentForm").onsubmit=async e=>{
      e.preventDefault();
      const input=mcGetById("commentText"),text=input?.value.trim(); if(!text)return;
      const submit=e.submitter||mcGetById("commentForm").querySelector("button");if(submit){submit.disabled=true;submit.textContent="…";}
      try{await api(`/api/news/${encodeURIComponent(id)}/comments`,{method:"POST",body:JSON.stringify({text,parentId:mcGetById("commentForm")?.dataset.replyTo||null})});input.value="";mcGetById("commentForm").dataset.replyTo="";input.placeholder="Write a comment…";const r=await api(`/api/news/${encodeURIComponent(id)}/comments`);mcGetById("commentsList").innerHTML=render(r.comments);host.querySelector(".news-count").textContent="💬 "+(r.comments||[]).length;await loadNews();}
      catch(err){toast(err.message);}
      finally{if(submit){submit.disabled=false;submit.textContent="➤";}}
    };
  }catch(e){toast(e.message)}
}
async function editNewsPost(id){
  const post=(await api('/api/news')).news.find(n=>String(n.id)===String(id));
  if(!post)return;
  modal(`<div class="news-edit-modal"><h2>Edit News post</h2><textarea id="newsEditBody" maxlength="3000" rows="5">${esc(post.body||'')}</textarea><div class="news-edit-actions"><button type="button" class="mini" id="newsEditCancel">Cancel</button><button type="button" class="primary" id="newsEditSave">Save</button></div></div>`);
  mcGetById('newsEditCancel')?.addEventListener('click',closeModal);
  mcGetById('newsEditSave')?.addEventListener('click',async()=>{
    const body=mcGetById('newsEditBody')?.value.trim()||'';
    if(!body){toast('News post cannot be empty.');return;}
    const saveButton=mcGetById('newsEditSave');if(saveButton)saveButton.disabled=true;
    try{await api('/api/news/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({body})});closeModal();await loadNews();toast('News post updated.');}
    catch(e){toast(e.message||'Could not update News post.');if(saveButton)saveButton.disabled=false;}
  });
}
async function deleteNews(id){
  if(!canFeature('delete_news')){toast('You do not have permission to delete news.');return;}
  if(!confirm('Delete this news post?')) return;
  try{await api(`/api/news/${encodeURIComponent(id)}`,{method:'DELETE'});toast('News deleted successfully.');await loadNews();}catch(e){toast(e.message)}
}
async function deleteNewsComment(newsId,commentId){
  try{await api(`/api/news/${encodeURIComponent(newsId)}/comments/${encodeURIComponent(commentId)}`,{method:"DELETE"});toast("Comment deleted.");await openNewsComments(newsId);await loadNews();}catch(e){toast(e.message)}
}

/* ---------------- LEADERBOARD ---------------- */

async function loadLeaderboard() {
  try {
    const data =
      await api("/api/leaderboard");

    const users =
      data.users || [];

    mcGetById("leaderboard").innerHTML = `
      <section class="card leaderboard-category">

        <h3>Top XP</h3>

        ${
          users.map((user, i) => `
            <div class="user-card">

              ${avatar(user)}

              <div style="flex:1">
                <b>${esc(user.displayName)}</b>
                ${rank(user.rank)}
              </div>

              <b>
                Lv ${user.level || 1}
                · ${user.xp || 0} XP
              </b>

            </div>
          `).join("")
        }

      </section>

      <section class="card leaderboard-category">

        <h3>Gold</h3>

        ${
          users
            .slice()
            .sort(
              (a, b) =>
                (b.gold || 0) -
                (a.gold || 0)
            )
            .map(user => `
              <div class="user-card">

                ${avatar(user)}

                <div style="flex:1">
                  ${esc(user.displayName)}
                </div>

                <b>
                  🪙 ${user.gold || 0}
                </b>

              </div>
            `)
            .join("")
        }

      </section>

      <section class="card leaderboard-category">
        <h3>Diamonds</h3>
        ${users.slice().sort((a,b)=>(Number(b.diamonds)||0)-(Number(a.diamonds)||0)).map(user=>`
          <div class="user-card">
            ${avatar(user)}
            <div style="flex:1">${esc(user.displayName)}</div>
            <b>💎 ${Number(user.diamonds||0).toLocaleString()}</b>
          </div>
        `).join("")}
      </section>
    `;
  } catch (error) {
    toast(error.message);
  }
}

/* ---------------- PROFILE ---------------- */

async function staffProfileNoteModal(user){try{const d=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/note');const note=d.note||'';modal('<div class="staff-note-modal"><h2>📝 Staff Profile Note</h2><p class="muted">Confidential staff-only context for @'+esc(user.username)+'. Do not record passwords or unnecessary sensitive personal information.</p>'+(note?'<article class="staff-note-entry"><div class="staff-note-entry-head"><b>Latest note</b><span class="muted">'+esc(d.updatedAt?new Date(d.updatedAt).toLocaleString():'Date unavailable')+'</span></div><div class="staff-note-author">Added by <b>@'+esc(d.updatedBy||'Unknown staff member')+'</b></div><p class="staff-note-message">'+esc(note)+'</p></article>':'<div class="staff-note-empty">No staff note has been added for this account.</div>')+'<label>Add a new note<textarea id="staffProfileNote" rows="5" maxlength="4000" placeholder="Write clear, factual staff context…"></textarea></label><div class="toolbar"><button class="primary" id="saveStaffProfileNote">Add note</button><button class="mini" type="button" onclick="closeModal()">Close</button></div></div>');mcGetById('saveStaffProfileNote').onclick=async()=>{const value=mcGetById('staffProfileNote').value.trim();if(!value){toast('Write a note before saving.');return;}try{await api('/api/staff/user/'+encodeURIComponent(user.id)+'/note',{method:'PATCH',body:JSON.stringify({note:value})});closeModal();toast('Staff note added.');}catch(e){toast(e.message)}};}catch(e){toast(e.message)}}

async function staffFeatureBlockModal(user){
  try{
    const data=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/feature-blocks');
    const features=data.features||[],blocked=data.blocked||{};
    const categories=[...new Set(features.map(f=>f.category||'Other'))];
    const featureRows=categories.map(category=>{
      const rows=features.filter(f=>(f.category||'Other')===category);
      return '<section class="feature-block-category"><h3>'+esc(category)+'</h3>'+rows.map(f=>'<label class="feature-block-row"><span><b>'+esc(f.name)+'</b><small>'+(blocked[f.key]?'Blocked for this user':'Available to this user')+'</small></span><input class="feature-block-toggle" type="checkbox" data-feature="'+esc(f.key)+'" '+(blocked[f.key]?'checked':'')+'><i></i></label>').join('')+'</section>';
    }).join('');
    modal('<div class="staff-feature-block-modal"><h2>🚫 Feature Block</h2><p class="muted">Choose which site features @'+esc(user.username)+' can use. Turning a feature off blocks its supported server actions for this account; other users are not affected.</p><div class="feature-block-list">'+featureRows+'</div><div class="toolbar"><button class="primary" id="saveFeatureBlocks">Save changes</button><button class="mini" type="button" onclick="closeModal()">Cancel</button></div></div>');
    mcGetById('saveFeatureBlocks').onclick=async()=>{
      const next={};
      document.querySelectorAll('.feature-block-toggle').forEach(el=>{if(el.checked)next[el.dataset.feature]=true;});
      const btn=mcGetById('saveFeatureBlocks');if(btn){btn.disabled=true;btn.textContent='Saving…';}
      try{
        await api('/api/staff/user/'+encodeURIComponent(user.id)+'/feature-blocks',{method:'PUT',body:JSON.stringify({blocked:next})});
        closeModal();toast('Feature blocks saved for @'+user.username+'.');
      }catch(e){if(btn){btn.disabled=false;btn.textContent='Save changes';}toast(e.message);}
    };
    document.querySelectorAll('.feature-block-toggle').forEach(el=>el.addEventListener('change',()=>{
      const label=el.closest('.feature-block-row')?.querySelector('small');
      if(label)label.textContent=el.checked?'Blocked for this user':'Available to this user';
    }));
  }catch(e){toast(e.message);}
}

function rankFromProfile(user){
  const actorRank=rankSystem.normalize(state.user?.rank);
  const isDeveloperActor=actorRank==="DEVELOPER"&&state.user?.username==="Maleficent";
  const isOwner=isDeveloperActor || (state.user?.username==="Maleficent" && actorRank==="OWNER");
  const isCoowner=actorRank==="COOWNER";
  const isElite=actorRank==="ELITE";
  const isStaff=canFeature("staff_rank_assignment");
  if(!isOwner && !isStaff){toast("You do not have permission to change ranks.");return;}
  if(user.username==="Maleficent" && !isOwner){toast("The permanent owner is protected.");return;}
  const ceiling=isOwner?rankOrder.OWNER:(isElite?rankOrder.COOWNER:(isCoowner?rankOrder.ELITE:rankOrder.MOD));
  const allowed=isDeveloperActor ? ranks.filter(r=>rankOrder[r]<=rankOrder.DEVELOPER) : (isOwner ? ranks.filter(r=>rankOrder[r]<=rankOrder.OWNER) : ranks.filter(r=>rankOrder[r]<=ceiling && rankOrder[r]<rankOrder[actorRank]));
  const grantCopy=isDeveloperActor?"Developer control: you may assign any rank, including Developer.":(isOwner?"Owner control: you may assign any rank up to OWNER.":(isElite?"Elite control: you may assign CoOwner or below.":(isCoowner?"Co-owner control: you may assign Elite or below.":"Staff control: you may assign Mod or below.")));
  modal(`<h2>🏅 Change rank for @${esc(user.username)}</h2><p class="muted">${grantCopy}</p><select id="profileRankSelect">${allowed.map(r=>`<option value="${r}" ${rankSystem.normalize(r)===rankSystem.normalize(user.rank)?'selected':''}>${rankIcon[r]||''} ${rankLabel(r)}</option>`).join('')}</select><div class="toolbar"><button class="primary" id="saveProfileRank">Save rank</button></div>`);
  mcGetById('saveProfileRank').onclick=async()=>{
    try{
      const endpoint=isOwner?`/api/owner/user/${encodeURIComponent(user.id)}/rank`:`/api/staff/user/${encodeURIComponent(user.id)}/rank`;
      const r=await api(endpoint,{method:"PATCH",body:JSON.stringify({rank:mcGetById('profileRankSelect').value})});
      closeModal(); toast(`@${user.username} is now ${r.user.rank}.`);
    }catch(e){toast(e.message)}
  };
}

function nicknameModal(user){
  modal(`<h2>Personalized nickname</h2><p class="muted">Only you and @${esc(user.username)} can see this nickname.</p><input id="nicknameInput" maxlength="40" placeholder="Nickname"><div class="toolbar"><button class="primary" id="saveNickname">Save</button><button class="mini danger" id="removeNickname">Remove</button></div>`);
  api('/api/friends/'+encodeURIComponent(user.id)+'/nickname').then(r=>mcGetById('nicknameInput').value=r.nickname||'');
  mcGetById('saveNickname').onclick=async()=>{try{await api('/api/friends/'+encodeURIComponent(user.id)+'/nickname',{method:'PUT',body:JSON.stringify({nickname:mcGetById('nicknameInput').value.trim()})});closeModal();toast('Nickname saved.');}catch(e){toast(e.message)}};
  mcGetById('removeNickname').onclick=async()=>{try{await api('/api/friends/'+encodeURIComponent(user.id)+'/nickname',{method:'DELETE'});closeModal();toast('Nickname removed.');}catch(e){toast(e.message)}};
}
function shareWalletModal(user){
  const balances={DIAMONDS:Number(state.user?.diamonds||0),GOLD:Number(state.user?.gold||0)};
  modal("<div class='wallet-transfer-modal'><h2>💝 Share Wallet</h2><p class='muted'>Send currency to @"+esc(user.username||"member")+".</p><label>Currency<select id='walletShareCurrency'><option value='DIAMONDS'>💎 Diamonds</option><option value='GOLD'>🪙 Gold</option></select></label><div class='wallet-share-balance' id='walletShareBalance'></div><label>Amount<input id='walletShareAmount' type='number' min='1' step='1' placeholder='Enter amount'></label><label>Message (optional)<input id='walletShareNote' maxlength='160' placeholder='A little gift for you…'></label><p class='wallet-transfer-limit'>Daily limit: 100 Diamonds or 10,000 Gold.</p><button class='primary' id='sendWalletBtn'>Send</button></div>");
  const currency=mcGetById("walletShareCurrency"),amount=mcGetById("walletShareAmount"),balance=mcGetById("walletShareBalance");
  const sync=()=>{const key=currency.value,unit=key==="DIAMONDS"?"Diamonds":"Gold",available=balances[key];balance.textContent="Available: "+available.toLocaleString()+" "+unit;amount.max=String(available);amount.placeholder="Up to "+available.toLocaleString();};
  currency.onchange=sync;sync();
  mcGetById("sendWalletBtn").onclick=async()=>{const selected=currency.value,value=Number(amount.value);if(!Number.isSafeInteger(value)||value<1){toast("Enter a whole positive amount.");return;}try{const result=await api("/api/users/"+encodeURIComponent(user.id)+"/wallet/share",{method:"POST",body:JSON.stringify({currency:selected,amount:value,note:mcGetById("walletShareNote").value.trim()})});if(result.from){state.user.diamonds=Number(result.from.diamonds||0);state.user.gold=Number(result.from.gold||0);}updateNav();closeModal();toast(value.toLocaleString()+" "+(selected==="DIAMONDS"?"Diamonds":"Gold")+" sent to @"+user.username+".");if(state.view==="wallet")loadWallet();}catch(error){toast(error.message)}};
}
function openWalletShareByUsername(){
  modal("<div class='wallet-transfer-modal'><h2>💝 Share Wallet</h2><p class='muted'>Find a member to send Diamonds or Gold.</p><input id='walletRecipientSearch' maxlength='26' placeholder='Search username…'><div id='walletRecipientResults' class='wallet-recipient-results'></div></div>");
  const input=mcGetById("walletRecipientSearch"),results=mcGetById("walletRecipientResults");let version=0;
  input.oninput=async()=>{const q=input.value.trim(),request=++version;if(q.length<2){results.innerHTML="<p class='muted'>Enter at least 2 characters.</p>";return;}results.innerHTML="<p class='muted'>Searching…</p>";try{const data=await api("/api/wallet/recipients?q="+encodeURIComponent(q));if(request!==version)return;results.innerHTML=(data.users||[]).map(user=>"<button type='button' class='wallet-recipient' data-wallet-recipient='"+esc(user.id)+"'><span>👤</span><b>@"+esc(user.username)+"</b><i>›</i></button>").join("")||"<p class='muted'>No members found.</p>";results.querySelectorAll("[data-wallet-recipient]").forEach(button=>button.onclick=()=>{const user=(data.users||[]).find(item=>String(item.id)===button.dataset.walletRecipient);if(user)shareWalletModal(user);});}catch(error){results.innerHTML="<p class='error'>"+esc(error.message)+"</p>";}};
}
function openWalletConvertModal(){
  modal("<div class='wallet-transfer-modal'><h2>🔄 Convert Diamonds</h2><p class='muted'>1 Diamond = 100 Gold.</p><div class='wallet-share-balance'>Available: "+Number(state.user?.diamonds||0).toLocaleString()+" 💎</div><label>Diamonds to convert<input id='walletConvertAmount' type='number' min='1' step='1' placeholder='Enter whole Diamonds'></label><div class='wallet-convert-preview' id='walletConvertPreview'>You will receive 0 Gold.</div><button class='primary' id='walletConvertSubmit'>Convert</button></div>");
  const amount=mcGetById("walletConvertAmount"),preview=mcGetById("walletConvertPreview");amount.max=String(Math.max(1,Number(state.user?.diamonds||0)));amount.oninput=()=>{const value=Number(amount.value);preview.textContent="You will receive "+(Number.isSafeInteger(value)&&value>0?(value*100).toLocaleString():"0")+" Gold.";};
  mcGetById("walletConvertSubmit").onclick=async()=>{const value=Number(amount.value);if(!Number.isSafeInteger(value)||value<1){toast("Enter a whole positive Diamond amount.");return;}try{const result=await api("/api/wallet/convert",{method:"POST",body:JSON.stringify({amount:value})});state.user.diamonds=result.wallet.diamonds;state.user.gold=result.wallet.gold;updateNav();closeModal();toast("Converted "+value+" Diamonds into "+(value*100).toLocaleString()+" Gold.");if(state.view==="wallet")loadWallet();}catch(error){toast(error.message)}};
}
async function loadWallet(){
  const root=mcGetById("walletRoot");if(!root)return;root.innerHTML="<div class='wallet-loading'>Loading wallet…</div>";
  try{
    const data=await api("/api/wallet"),transactions=data.transactions||[],rank=rankSystem.normalize(state.user?.rank),canReward=["COOWNER","OWNER","DEVELOPER"].includes(rank);
    state.user.diamonds=Number(data.wallet?.diamonds||0);state.user.gold=Number(data.wallet?.gold||0);updateNav();
    const txHtml=transactions.map(tx=>{const outgoing=String(tx.sender_id)===String(state.user.id),currency=tx.currency==="DIAMONDS"?"💎":"🪙",unit=tx.currency==="DIAMONDS"?"Diamonds":"Gold";let title=tx.type==="TRANSFER"?(outgoing?"Sent to @"+(tx.recipient_username||"member"):"Received from @"+(tx.sender_username||"member")):tx.type==="DAILY_REWARD"?"Daily reward":tx.type==="STAFF_REWARD"?"Staff reward":tx.type==="CONVERT"?"Diamond conversion":String(tx.type||"Transaction").replaceAll("_"," ").toLowerCase();let sign=(tx.type==="TRANSFER"&&outgoing)||tx.type==="CONVERT"?"−":"+";return "<div class='wallet-transaction'><span class='wallet-transaction-icon'>"+currency+"</span><div class='wallet-transaction-copy'><b>"+esc(title)+"</b>"+(tx.note?"<small>"+esc(tx.note)+"</small>":"")+"<small>"+fmt(tx.created_at)+"</small></div><strong class='"+(sign==="−"?"wallet-negative":"wallet-positive")+"'>"+sign+Number(tx.amount||0).toLocaleString()+" "+unit+"</strong></div>";}).join("")||"<p class='muted'>Your wallet activity will appear here.</p>";
    const staffPanel=canReward?"<details class='wallet-panel wallet-staff-panel wallet-collapse'><summary class='wallet-collapse-summary'><span class='wallet-collapse-icon'>🛡️</span><span class='wallet-collapse-copy'><b>Staff Treasury</b><small>Currency management</small></span><span class='wallet-collapse-chevron'>⌄</span></summary><div class='wallet-collapse-content'><form id='walletStaffRewardForm' class='wallet-staff-form'><label>Recipient<div class='wallet-recipient-search-wrap'><input id='walletRewardUser' maxlength='26' placeholder='Search username…' autocomplete='off' required><div id='walletStaffRecipientSuggestions' class='wallet-staff-recipient-suggestions hidden'></div></div></label><label>Currency<div class='wallet-currency-toggle'><button type='button' class='active' data-wallet-currency='DIAMONDS'>💎 Diamonds</button><button type='button' data-wallet-currency='GOLD'>🪙 Gold</button></div><input id='walletRewardCurrency' type='hidden' value='DIAMONDS'></label><label>Amount<input id='walletRewardAmount' type='number' min='1' max='"+(rank==="COOWNER"?10:rank==="OWNER"?100:Number.MAX_SAFE_INTEGER)+"' step='1' placeholder='Enter amount' required></label><label>Reason<input id='walletRewardReason' maxlength='240' placeholder='Why are you granting this reward?' required></label><button class='primary wallet-grant-button' type='submit'>🎁 Grant Reward</button></form></div></details>":"";
    root.innerHTML="<section class='wallet-redesign'><div class='wallet-redesign-heading'><h2>💎 My Treasure</h2><button type='button' class='wallet-refresh' id='walletRefresh' aria-label='Refresh wallet' title='Refresh'>↻</button></div><div class='wallet-balance-grid wallet-compact-balances'><article class='wallet-balance-card wallet-diamond-card'><span>💎 Diamonds</span><strong>"+state.user.diamonds.toLocaleString()+"</strong></article><article class='wallet-balance-card wallet-gold-card'><span>🪙 Gold</span><strong>"+state.user.gold.toLocaleString()+"</strong></article></div><button type='button' class='primary wallet-share-button' id='walletShareOpen'><span class='wallet-share-symbol' aria-hidden='true'>⇄</span> Share Wallet</button></section>"+staffPanel+"<details class='wallet-panel wallet-history-panel wallet-collapse wallet-history-details'><summary class='wallet-collapse-summary'><span class='wallet-collapse-icon'>🧾</span><span class='wallet-collapse-copy'><b>Your Activity</b><small>Transaction history</small></span><span class='wallet-collapse-chevron'>⌄</span></summary><div class='wallet-collapse-content wallet-transactions'>"+txHtml+"</div></details>";
    mcGetById("walletShareOpen").onclick=openWalletShareByUsername;mcGetById("walletRefresh").onclick=loadWallet;
    const currencyInput=mcGetById("walletRewardCurrency");
    root.querySelectorAll("[data-wallet-currency]").forEach(button=>button.onclick=()=>{root.querySelectorAll("[data-wallet-currency]").forEach(b=>b.classList.toggle("active",b===button));currencyInput.value=button.dataset.walletCurrency;});
    const recipientInput=mcGetById("walletRewardUser"),suggestions=mcGetById("walletStaffRecipientSuggestions");let searchVersion=0,selectedRecipient="";
    recipientInput?.addEventListener("input",async()=>{selectedRecipient="";const q=recipientInput.value.trim().replace(/^@/,""),version=++searchVersion;if(q.length<2){suggestions.classList.add("hidden");suggestions.innerHTML="";return;}suggestions.innerHTML="<div class='wallet-suggestion-loading'>Searching…</div>";suggestions.classList.remove("hidden");try{const response=await api("/api/wallet/recipients?q="+encodeURIComponent(q));if(version!==searchVersion)return;const users=response.users||[];suggestions.innerHTML=users.map(user=>{const photo=user.avatarUrl||user.avatar||user.profilePicture||user.profilePic||"",image=photo?"<img src='"+esc(photo)+"' alt='' loading='lazy'>":"<span class='wallet-suggestion-avatar'>👤</span>";return "<button type='button' class='wallet-staff-suggestion' data-wallet-staff-user='"+esc(user.username)+"'>"+image+"<span>@"+esc(user.username)+"</span></button>";}).join("")||"<div class='wallet-suggestion-loading'>No members found.</div>";suggestions.querySelectorAll("[data-wallet-staff-user]").forEach(button=>button.onclick=()=>{recipientInput.value=button.dataset.walletStaffUser;selectedRecipient=button.dataset.walletStaffUser;suggestions.classList.add("hidden");});}catch(error){suggestions.innerHTML="<div class='wallet-suggestion-loading'>Search unavailable.</div>";}});
    root.addEventListener("click",event=>{if(!event.target.closest(".wallet-recipient-search-wrap"))suggestions?.classList.add("hidden");});
    mcGetById("walletStaffRewardForm")?.addEventListener("submit",async event=>{event.preventDefault();const button=event.currentTarget.querySelector("button[type='submit']");if(button){button.disabled=true;button.textContent="Granting…";}try{const result=await api("/api/wallet/reward",{method:"POST",body:JSON.stringify({username:(selectedRecipient||recipientInput.value).trim().replace(/^@/,""),currency:currencyInput.value,amount:Number(mcGetById("walletRewardAmount").value),reason:mcGetById("walletRewardReason").value.trim()})});toast("Granted "+result.amount+" "+(result.currency==="GOLD"?"gold":"Diamonds")+" to @"+result.recipient.username+".");await loadWallet();}catch(error){toast(error.message);if(button){button.disabled=false;button.textContent="🎁 Grant Reward";}}});
  }catch(error){root.innerHTML="<section class='wallet-panel'><p class='error'>Could not load your wallet: "+esc(error.message)+"</p><button class='mini' id='walletRetry'>Retry</button></section>";mcGetById("walletRetry")?.addEventListener("click",loadWallet);}
}
async function openDailyRewardsPanel(){
  try{
    const daily=await api("/api/daily/status"),schedule=daily.schedule||[2,3,4,5,6,8,15],streak=Number(daily.streak||0),nextDay=daily.claimed?Math.max(1,streak):Math.max(1,streak+1);
    const days=schedule.map((value,index)=>"<div class='daily-reward-day "+(index<streak?"claimed":index===((nextDay-1)%7)?"today":"")+"'><small>DAY "+(index+1)+"</small><span>💎</span><b>"+value+"</b>"+(index<streak?"<i>✓</i>":"")+"</div>").join("");
    modal("<section class='mc-daily-rewards'><header><div><h2>🎁 Daily Rewards</h2><p>Come back every day for Diamonds!</p></div></header><div class='daily-streak-banner'><small>YOUR STREAK</small><strong>🔥 "+streak+" "+(streak===1?"Day":"Days")+"</strong><span>Keep it going to unlock bigger rewards!</span></div><div class='daily-reward-grid'>"+days+"</div><button type='button' class='primary daily-claim-button' id='dailyRewardsClaim' "+(daily.claimed?"disabled":"")+">"+(daily.claimed?"✓ Already claimed today":"🎁 Claim Today's Reward")+"</button><small class='daily-reward-footnote'>Miss a day and your streak resets.</small></section>");
    mcGetById("dailyRewardsClaim")?.addEventListener("click",async()=>{const button=mcGetById("dailyRewardsClaim");if(button){button.disabled=true;button.textContent="Claiming…";}const result=await claimDailyReward();if(result){closeModal();toast("Daily reward claimed!");if(state.view==="wallet")loadWallet();}});
  }catch(error){modal("<div class='mc-daily-rewards'><h2>🎁 Daily Rewards</h2><p class='error'>"+esc(error.message)+"</p><button class='mini' onclick='closeModal()'>Close</button></div>");}
}

document.addEventListener('click',event=>{const button=event.target.closest('#topDailyRewards');if(!button)return;event.preventDefault();openDailyRewardsPanel();});

async function openProfileActionDrawer(user,data={}){
  const mountProfileActionDrawer=(markup)=>{
    const profile=document.querySelector('#modal .profile-modal');
    if(!profile){modal(markup);return null;}
    profile.querySelector('.profile-action-drawer-layer')?.remove();
    const layer=document.createElement('div');
    layer.className='profile-action-drawer-layer';
    layer.innerHTML=markup;
    const drawer=layer.querySelector('.profile-drawer');
    if(drawer){
      const close=document.createElement('button');
      close.type='button';close.className='profile-action-drawer-close';
      close.setAttribute('aria-label','Close user actions');close.textContent='×';
      close.addEventListener('click',()=>layer.remove());
      drawer.prepend(close);
    }
    layer.addEventListener('pointerdown',event=>{if(event.target===layer)layer.remove();});
    profile.appendChild(layer);
    return layer;
  };
  const isSelf=String(user.id)===String(state.user.id);
  const actorRank=rankSystem.normalize(state.user?.rank),canEditStaffPoints=['OWNER','DEVELOPER'].includes(actorRank),actorIsStaff=(rankOrder[actorRank]??-1)>=(rankOrder.MOD??4);
  let staffPointInfo=null;
  if(isSelf||actorIsStaff){try{staffPointInfo=await api('/api/staff-points/'+encodeURIComponent(user.id));}catch{}}
  if(isSelf){
    mountProfileActionDrawer(`<div class="profile-drawer"><h2>Account actions</h2><button class="quick-user-row" id="drawerEdit">✏️ Edit profile</button><button class="quick-user-row" id="drawerBlocked">🚫 Blocked users</button><div class="staff-points-action-row" style="display:flex;gap:8px;align-items:center"><button class="quick-user-row" id="drawerStaffPoints" style="flex:1"><span>🏅</span><b>Staff Points</b><i>›</i></button>${canEditStaffPoints?'<button class="mini" id="drawerEditStaffPoints" type="button" aria-label="Edit staff points" title="Edit staff points">✏️</button>':''}</div></div>`);
    mcGetById('drawerEdit')?.addEventListener('click',()=>{closeModal();state.view='profile';renderView()});mcGetById('drawerBlocked')?.addEventListener('click',showBlockedUsers);
    mcGetById('drawerStaffPoints')?.addEventListener('click',()=>modal(`<div class="profile-drawer"><h2>🏅 Staff Points</h2><div class="profile-info-row"><b>Your points</b><strong>${Number(staffPointInfo?.staffPoints||0).toLocaleString()}</strong></div><p class="muted">Points are earned when your suggestions are accepted or approved.</p></div>`));
    mcGetById('drawerEditStaffPoints')?.addEventListener('click',()=>openStaffPointsEditor(user,staffPointInfo?.staffPoints||0));return;
  }
  const prefs=dmPrefs(),id=String(user.id),muted=!!prefs.muted?.[id],archived=!!prefs.archived?.[id],blocked=(state.user.blocked||[]).map(String).includes(id);
  const isOwner=rankSystem.normalize(state.user?.rank)==='DEVELOPER' || (state.user?.username==='Maleficent' && rankSystem.normalize(state.user?.rank)==='OWNER');
  const actorIsDeveloper=rankSystem.normalize(state.user?.rank)==='DEVELOPER'||String(state.user?.username||'').toLowerCase()==='maleficent';
  const targetIsDeveloper=rankSystem.normalize(user.rank)==='DEVELOPER'||String(user.username||'').toLowerCase()==='maleficent';
  const canActOnTarget=!targetIsDeveloper||actorIsDeveloper;
  const canShareWallet=!blocked;
  const roomRole=String(state.currentRoomRole||'USER').toUpperCase();
  const targetIsStaff=(rankOrder[rankSystem.normalize(user.rank)]??-1)>=(rankOrder.MOD??4)||String(user.username||'').toLowerCase()==='maleficent';
  const hierarchyAllowsRoomActions=canActOnTarget&&(!targetIsStaff||canAccessStaffTarget(user));
  const canGiveRank=hierarchyAllowsRoomActions&&(isOwner||canFeature('staff_rank_assignment'));
  const canRoomRank=hierarchyAllowsRoomActions&&(canFeature('room_rank_assign')||['ROOM_OWNER','ROOM_ADMIN'].includes(roomRole));
  const canRoomModerate=hierarchyAllowsRoomActions&&(canFeature('room_moderate')||['ROOM_OWNER','ROOM_ADMIN','ROOM_MODERATOR'].includes(roomRole));
  const canModerate=canActOnTarget&&(canFeature('moderate_user')||canFeature('moderate_users'))&&canAccessStaffTarget(user);
  const canHistory=canActOnTarget&&canFeature('view_user_history')&&canAccessStaffTarget(user);
  const canSeeStaffPoints=!!staffPointInfo,canEditTargetPoints=canEditStaffPoints&&canSeeStaffPoints;
  let friendship={friends:[],incoming:[],outgoing:[]};
  try{const fr=await api('/api/friends');friendship={friends:fr.users||[],incoming:fr.incoming||[],outgoing:fr.outgoing||[]};}catch{}
  const friendIds=new Set(friendship.friends.map(x=>String(x.id)));
  const incomingIds=new Set(friendship.incoming.map(x=>String(x.id)));
  const outgoingIds=new Set(friendship.outgoing.map(x=>String(x.id)));
  const friendAction=friendIds.has(id)?'<button class="quick-user-row" id="drawerRemoveFriend"><span>👥</span><b>Remove Friend</b><i>›</i></button>':incomingIds.has(id)?'<button class="quick-user-row" id="drawerAcceptFriend"><span>👥</span><b>Accept Friend Request</b><i>›</i></button>':outgoingIds.has(id)?'<button class="quick-user-row" disabled><span>⏳</span><b>Friend Request Pending</b></button>':'<button class="quick-user-row" id="drawerAddFriend"><span>👥</span><b>Add Friend</b><i>›</i></button>';
  mountProfileActionDrawer(`<div class="profile-drawer quick-action-menu"><h2>Actions · @${esc(user.username||'user')}</h2>
     <button class="quick-user-row" id="drawerSendPM"><span>✉️</span><b>Send PM</b><i>›</i></button>${friendAction}
     ${canShareWallet?'<button class="quick-user-row" id="drawerWallet"><span>🏧</span><b>Share Wallet</b><i>›</i></button>':''}
     <button class="quick-user-row" id="drawerBlock"><span>🚫</span><b>Block</b><i>›</i></button>
     ${canModerate?'<button class="quick-user-row" id="drawerModerateUser"><span>🛡️</span><b>Moderate user</b><i>›</i></button>':''}
     ${canRoomRank||canRoomModerate?'<button class="quick-user-row" id="drawerRoomAction"><span>✨</span><b>Room Action</b><i>›</i></button>':''}
      ${canSeeStaffPoints?`<div class="staff-points-action-row" style="display:flex;gap:8px;align-items:center"><button class="quick-user-row" id="drawerStaffPoints" style="flex:1"><span>🏅</span><b>Staff Points</b><i>›</i></button>${canEditTargetPoints?'<button class="mini" id="drawerEditStaffPoints" type="button" aria-label="Edit staff points" title="Edit staff points">✏️</button>':''}</div>`:''}
   </div>`);
  mcGetById('drawerSendPM')?.addEventListener('click',()=>{closeModal();openDM(id);});
  mcGetById('drawerAddFriend')?.addEventListener('click',async()=>{try{await friend(id);closeModal();}catch(e){toast(e.message)}});
  mcGetById('drawerAcceptFriend')?.addEventListener('click',async()=>{try{await api(`/api/friends/${encodeURIComponent(id)}/accept`,{method:'POST'});toast('Friend request accepted.');closeModal();await loadNotifications();if(state.currentRoom)renderOnline('friends');}catch(e){toast(e.message)}});
  mcGetById('drawerRemoveFriend')?.addEventListener('click',async()=>{try{await api(`/api/friends/${encodeURIComponent(id)}`,{method:'DELETE'});toast('Friend removed.');closeModal();await loadNotifications();if(state.currentRoom)renderOnline('friends');}catch(e){toast(e.message)}});
  mcGetById('drawerBlock')?.addEventListener('click',async()=>{try{await block(id);closeModal();}catch(e){toast(e.message)}});
  mcGetById('drawerWallet')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();shareWalletModal(user);});
  mcGetById('drawerRoomAction')?.addEventListener('click',()=>roomActionModal(user,{canRoomRank,canRoomModerate}));
  mcGetById('drawerModerateUser')?.addEventListener('click',()=>moderate(id));
  mcGetById('drawerStaffPoints')?.addEventListener('click',()=>modal(`<div class="profile-drawer"><h2>🏅 Staff Points · @${esc(user.username)}</h2><div class="profile-info-row"><b>Total points</b><strong>${Number(staffPointInfo?.staffPoints||0).toLocaleString()}</strong></div></div>`));
   mcGetById('drawerEditStaffPoints')?.addEventListener('click',()=>openStaffPointsEditor(user,staffPointInfo?.staffPoints||0));
}


/* Dismiss only the in-profile action layer; keep the public profile open. */
if(!window.__mcAccountDrawerOutsideCloseBound){
  window.__mcAccountDrawerOutsideCloseBound=true;
  document.addEventListener("pointerdown",event=>{
    const overlay=mcGetById("modal"),layer=overlay?.querySelector(".profile-action-drawer-layer");
    if(!overlay||overlay.classList.contains("hidden")||!layer)return;
    if(layer.contains(event.target))return;
    layer.remove();
  },true);
}

function openStaffPointsEditor(user,currentPoints=0){
  modal(`<h2>✏️ Edit Staff Points</h2><p class="muted">Set the total staff points for @${esc(user.username||'user')}.</p><label>Points<input id="staffPointsValue" type="number" min="0" max="1000000" step="1" value="${Number(currentPoints)||0}"></label><button class="primary" id="saveStaffPoints">Save points</button>`);
  mcGetById('saveStaffPoints')?.addEventListener('click',async()=>{const points=Number(mcGetById('staffPointsValue')?.value);if(!Number.isInteger(points)||points<0||points>1000000){toast('Enter a whole number from 0 to 1,000,000.');return;}try{await api('/api/staff-points/'+encodeURIComponent(user.id),{method:'PATCH',body:JSON.stringify({points})});toast('Staff points updated.');closeModal();}catch(e){toast(e.message||'Could not update points.');}});
}
function roomActionModal(user,permissions){
  const actions=[];
  if(permissions.canRoomRank)actions.push('<button type="button" class="quick-user-row" id="roomActionRank"><span>✨</span><b>Room rank</b><i>›</i></button>');
  if(permissions.canRoomModerate)actions.push('<button type="button" class="quick-user-row" id="roomActionModerate"><span>🛡️</span><b>Room moderation</b><i>›</i></button>');
  modal('<div class="profile-drawer quick-action-menu"><h2>Room Action · @'+esc(user.username||'user')+'</h2>'+actions.join('')+'</div>');
  mcGetById('roomActionRank')?.addEventListener('click',()=>roomRankModal(user));
  mcGetById('roomActionModerate')?.addEventListener('click',()=>roomModerationModal(user));
}
async function roomModerationModal(user){
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room){toast('Join a room first.');return;}
  modal(`<h2>🛡️ Room moderation</h2><p class="muted">Action applies to @${esc(user.username)} in <b>${esc(room.name)}</b> only.</p>
    <label>Action<select id="roomModAction"><option value="MUTE">Mute in room</option><option value="BLOCK">Block from room</option><option value="KICK">Remove from room for 1 minute</option><option value="UNBLOCK">Unblock from room</option></select></label>
    <label>Mute duration (minutes)<input id="roomModMinutes" type="number" min="1" max="60" value="5"></label>
    <label>Reason<textarea id="roomModReason" maxlength="240" placeholder="Explain the room rule violation"></textarea></label>
    <button class="primary" id="submitRoomMod">Apply action</button>`);
  mcGetById('submitRoomMod').onclick=async()=>{const action=mcGetById('roomModAction').value,reason=mcGetById('roomModReason').value.trim();if(!reason){toast('Please provide a reason.');return;}try{await api(`/api/rooms/${encodeURIComponent(room.id)}/staff-action`,{method:'POST',body:JSON.stringify({userId:user.id,action,minutes:Number(mcGetById('roomModMinutes').value)||5,reason})});closeModal();toast('Room moderation action recorded.');}catch(e){toast(e.message)}};
}
async function editCurrentRoomRules(){const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));if(!room)return toast("Join a room first.");try{const d=await api("/api/rooms/"+encodeURIComponent(room.id)+"/rules");const rules=prompt("Room rules for "+room.name,d.rules||"");if(rules===null)return;await api("/api/rooms/"+encodeURIComponent(room.id)+"/rules",{method:"PUT",body:JSON.stringify({rules})});toast("Room rules saved.");}catch(e){toast(e.message);}}
async function viewCurrentRoomModerationLog(){const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));if(!room)return toast("Join a room first.");try{const d=await api("/api/rooms/"+encodeURIComponent(room.id)+"/moderation-log");const rows=(d.logs||[]).map(x=>esc(x.action||"ACTION")+" · "+esc(x.actorUsername||"Staff")+" → "+esc(x.targetUsername||"User")+" · "+fmt(x.time)+" · "+esc(x.reason||x.role||"")).join("\n");alert(room.name+" moderation log\n\n"+(rows||"No room moderation actions recorded."));}catch(e){toast(e.message);}}
async function roomRankModal(user){
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room){toast('Join a room first.');return;}
  const roleOptions=[['USER','User'],['ROOM_MODERATOR','🛡️ Room Moderator'],['ROOM_ADMIN','👑 Room Admin']];
  let current='USER';
  try{const d=await api(`/api/rooms/${encodeURIComponent(room.id)}/staff`);current=d.staff?.find(x=>String(x.user.id)===String(user.id))?.role||'USER';}catch(e){toast(e.message);return;}
  modal(`<h2>✨ Room rank</h2><p class="muted">Set @${esc(user.username)}'s rank in <b>${esc(room.name)}</b> only. Their global rank is unchanged.</p><label>Room rank<select id="roomRankChoice">${roleOptions.map(([v,label])=>`<option value="${v}" ${current===v?'selected':''}>${label}</option>`).join('')}</select></label><button class="primary" id="saveRoomRank">Save room rank</button>`);
  mcGetById('saveRoomRank').onclick=async()=>{try{const role=mcGetById('roomRankChoice').value;await api(`/api/rooms/${encodeURIComponent(room.id)}/staff/${encodeURIComponent(user.id)}`,{method:'PUT',body:JSON.stringify({role})});closeModal();toast('Room rank updated.');await loadRooms();}catch(e){toast(e.message)}};
}
async function showBlockedUsers(){
  try{const r=await api('/api/users/blocked'); modal(`<h2>🚫 Blocked users</h2><div class="stack">${(r.users||[]).map(u=>`<div class="card blocked-user-row">${avatar(u)}<div><b>${esc(u.displayName)}</b><small>@${esc(u.username)}</small></div><button class="mini" onclick="unblockFromList('${esc(u.id)}')">Unblock</button></div>`).join('')||'<p class="muted">You have not blocked anyone.</p>'}</div>`);}catch(e){toast(e.message)}}
async function unblockFromList(id){try{await api(`/api/users/${id}/block`,{method:'DELETE'});showBlockedUsers();toast('User unblocked.')}catch(e){toast(e.message)}}

function countryFlagFor(country){
  const key=String(country||'').trim().toLowerCase();
  const flags={'india':'🇮🇳','united states':'🇺🇸','united states of america':'🇺🇸','usa':'🇺🇸','uk':'🇬🇧','united kingdom':'🇬🇧','canada':'🇨🇦','australia':'🇦🇺','new zealand':'🇳🇿','pakistan':'🇵🇰','bangladesh':'🇧🇩','nepal':'🇳🇵','sri lanka':'🇱🇰','uae':'🇦🇪','united arab emirates':'🇦🇪','saudi arabia':'🇸🇦','singapore':'🇸🇬','malaysia':'🇲🇾','indonesia':'🇮🇩','philippines':'🇵🇭','japan':'🇯🇵','south korea':'🇰🇷','china':'🇨🇳','russia':'🇷🇺','ukraine':'🇺🇦','germany':'🇩🇪','france':'🇫🇷','italy':'🇮🇹','spain':'🇪🇸','portugal':'🇵🇹','brazil':'🇧🇷','mexico':'🇲🇽','south africa':'🇿🇦','nigeria':'🇳🇬','egypt':'🇪🇬','turkey':'🇹🇷','ireland':'🇮🇪','netherlands':'🇳🇱','switzerland':'🇨🇭','sweden':'🇸🇪','norway':'🇳🇴','denmark':'🇩🇰','poland':'🇵🇱','argentina':'🇦🇷','thailand':'🇹🇭','vietnam':'🇻🇳'};
  return flags[key]||'🌐';
}
async function loadProfile(user){
  if(!user) return;
  const cosmetics=Array.isArray(user.equippedCosmetics)?user.equippedCosmetics:[];
  const frame=cosmetics.find(x=>x.category==='frame');
  const profileTheme=cosmetics.find(x=>x.category==='theme');
  const profileBadge=cosmetics.find(x=>x.category==='badge');
  const banner=user.banner?`style="background-image:linear-gradient(180deg,rgba(0, 0, 0, .05),rgba(0, 0, 0, .72)),url('${esc(user.banner)}')"`:'';
  mcGetById('profile').innerHTML=`<div class="my-profile-wrap"><div class="profile-settings-card ${profileTheme?esc(profileTheme.id):''} profile-theme-${['obsidian','midnight','rose','emerald'].includes(user.theme)?esc(user.theme):'obsidian'}">
    <div class="profile-settings-head" ${banner}>
      ${user.banner?'<img class="profile-cover-image" src="'+esc(user.banner)+'" alt="" aria-hidden="true" loading="eager">':''}
      <div class="profile-settings-top"><span>⭐ ${user.level||1}</span><span>❤️ ${user.profileLikes||0}</span><button class="mini profile-public-preview" id="profilePublicPreviewBtn" type="button" title="View public profile" aria-label="View public profile">👁️</button><button class="mini profile-edit-launch" onclick="openProfileEditMenu()" title="Edit account" aria-label="Edit account">✏️</button><button class="mini" id="myProfileMenuBtn" title="More">☰</button></div>
      <div class="profile-media-actions"><button class="mini profile-media-action" type="button" onclick="uploadAvatar()">📷 Change picture</button>${user.avatar?'<button class="mini danger profile-media-action" type="button" onclick="deleteAvatar()">Remove picture</button>':''}<button class="mini profile-media-action" type="button" onclick="uploadBanner()">🖼️ Change background</button>${user.banner?'<button class="mini danger profile-media-action" type="button" onclick="deleteBanner()">Remove background</button>':''}</div>
      ${avatar(user,'big-avatar')}
      <div class="profile-rank">${rank(user.rank)}${user.verified?' · ✓ Verified':''}</div>
      <div class="profile-name" style="color:${esc(user.profileColor||user.settings?.usernameColor||'')}" >${esc(user.displayName)}</div><div class="profile-handle">@${esc(user.username)}${user.privacy?.pronouns!==false&&user.pronouns?` · ${esc(user.pronouns)}`:''}</div><div class="profile-extra">${user.privacy?.country!==false&&user.country?`<span class="profile-country">${esc(countryFlagFor(user.country))} ${esc(user.country)}</span>`:''}${user.privacy?.mood!==false&&user.mood?`<span>☻ ${esc(user.mood)}</span>`:''}${user.privacy?.relationship!==false&&user.relationship?`<span>♥ ${esc(user.relationship)}</span>`:''}${user.privacy?.location!==false&&user.location?`<span>📍 ${esc(user.location)}</span>`:''}${user.privacy?.website!==false&&user.website?`<span>🔗 <a href="${esc(safeProfileUrl(user.website))}" target="_blank" rel="noopener noreferrer">Website</a></span>`:''}</div>
      
    </div>
    <div class="settings-tabs"><button class="settings-tab active" data-st="account">Account</button><button class="settings-tab" data-st="more">More</button></div>
    <div id="myProfileSettings"></div>
  </div></div>`;
  const content=mcGetById('myProfileSettings');
  api('/api/daily/status').then(d=>{const b=document.querySelector('[data-daily-reward]');if(b){b.disabled=!!d.claimed;b.querySelector('small').textContent=d.claimed?'Already claimed today':`Claim ${d.nextDiamonds||2} Diamonds + daily Gold and XP`;}}).catch(()=>{});
  const render=(tab)=>{
    document.querySelectorAll('.settings-tab').forEach(b=>b.classList.toggle('active',b.dataset.st===tab));
    if(tab==='account'){content.innerHTML=`<div class="settings-list">
      <button class="settings-row" onclick="editProfileInfo()"><span>🪪</span><b>Edit info</b><small>Display name, pronouns and profile details</small><strong>›</strong></button>
      <button class="settings-row" onclick="editRelationship()"><span>♥</span><b>Edit relationship</b><small>${esc(user.relationship||'Not set')}</small><strong>›</strong></button>
      <button class="settings-row" onclick="editUsername()"><span>✎</span><b>Edit username</b><small>@${esc(user.username)}</small><strong>›</strong></button>
      <button class="settings-row" onclick="openProfileEffects()"><span>✨</span><b>Profile Effects</b><small>Customize profile rings and full-card borders</small><strong>›</strong></button>
      <button class="settings-row" onclick="editAboutMe()"><span>?</span><b>Edit about me</b><small>${esc(user.bio||'Not set')}</small><strong>›</strong></button>
      <button class="settings-row" onclick="editMood()"><span>☻</span><b>Edit mood</b><small>${esc(user.mood||'Not set')}</small><strong>›</strong></button>
      <button class="settings-row" onclick="editEmail()"><span>✉</span><b>Edit email</b><small>Email is optional</small><strong>›</strong></button><button class="settings-row" onclick="showBlockedUsers()"><span>🚫</span><b>Blocked users</b><small>View and unblock people you blocked</small><strong>›</strong></button>
      <button class="settings-row" onclick="changePasswordModal()"><span>🔑</span><b>Change password</b><small>Update your login password</small><strong>›</strong></button><button class="settings-row" data-daily-reward onclick="claimDailyReward()"><span>💎</span><b>Daily Diamond Reward</b><small>Claim Diamonds, Gold and XP once per day</small><strong>›</strong></button>
    </div>`;}else{content.innerHTML=`<div class="settings-list">
      <button class="settings-row" onclick="privacyModal()"><span>🔒</span><b>Privacy Control</b><small>Choose which profile details other members can see</small><strong>›</strong></button>
      
      <button class="settings-row" onclick="editProfileMusic()"><span>🎵</span><b>Profile music</b><small>${esc(user.profileMusicTitle||'Choose a song for your profile')}</small><strong>›</strong></button>
      <button class="settings-row" onclick="usernameHistory()"><span>📜</span><b>Username history</b><small>${(user.usernameHistory||[]).length} recorded changes</small><strong>›</strong></button>
      <button class="settings-row danger-row" onclick="deleteAccount()"><span>⊘</span><b>Delete account</b><small>This action is permanent</small><strong>›</strong></button>
    </div>`;}
  };
  document.querySelectorAll('.settings-tab').forEach(b=>b.addEventListener('click',()=>render(b.dataset.st))); mcGetById('myProfileMenuBtn')?.addEventListener('click',()=>openProfileActionDrawer(state.user,{})); mcGetById('profilePublicPreviewBtn')?.addEventListener('click',()=>renderUserProfileModal(state.user,{})); render('account');
}

async function saveMyProfile(fields,message){try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify(fields)});state.user=r.user;applyTheme(state.user?.settings?.theme||state.user?.theme||'obsidian');renderMessages();closeModal();updateNav();await loadProfile(state.user);toast(message||'Saved.');}catch(e){toast(e.message)}}
function editProfileMusic(){
 const u=state.user||{};
 modal(`<div class="profile-music-upload"><h2>🎵 Profile music</h2><p class="muted">Choose an audio file from your device. It will be uploaded to your profile so visitors can play it there.</p>${u.profileMusicUrl?`<div class="profile-music-current">Current: <b>${esc(u.profileMusicTitle||'Profile music')}</b></div>`:''}<label class="profile-music-file-label" for="profileMusicFile">🎧 Choose music file</label><input id="profileMusicFile" type="file" accept=".mp3,.m4a,.aac,.ogg,.oga,.wav,.webm,.opus,.flac,audio/*"><small class="muted">MP3, M4A, AAC, OGG, WAV, WebM, OPUS or FLAC · maximum 15 MB</small><div class="toolbar"><button class="mini danger" id="clearProfileMusic" type="button">Remove music</button><button class="primary" id="uploadProfileMusic" type="button">Upload music</button></div></div>`);
 mcGetById('clearProfileMusic')?.addEventListener('click',async()=>{try{const result=await api('/api/me/profile-music',{method:'DELETE'});state.user=result.user;closeModal();updateNav();await loadProfile(state.user);toast('Profile music removed.');}catch(error){toast(error.message)}});
 mcGetById('uploadProfileMusic')?.addEventListener('click',()=>sendUpload('/api/me/profile-music','profileMusicFile'));
}
function editProfileInfo(){
 const u=state.user||{},birth=String(u.birthDate||u.dateOfBirth||u.birth_date||u.birthday||'').slice(0,10);
 modal(`<div class="profile-info-editor"><h2>Edit info</h2>
 <label>Display name<input id="piName" maxlength="40" value="${esc(u.displayName||'')}" placeholder="Display name"></label>
 <label>Gender<select id="piGender"><option value="">Prefer not to say</option><option value="Woman">Woman</option><option value="Man">Man</option><option value="Non-binary">Non-binary</option><option value="Other">Other</option></select></label>
 <label>Birthday<input id="piBirthday" type="date" max="${new Date().toISOString().slice(0,10)}" value="${esc(birth)}"></label>
 <small class="muted" id="piAgePreview">Age is calculated from your birthday.</small>
 <label>Pronouns<input id="piPronouns" maxlength="40" value="${esc(u.pronouns||'')}" placeholder="Pronouns"></label>
 <label>Country<input id="piCountry" maxlength="80" value="${esc(u.country||'')}" placeholder="Country (e.g. India)"></label>
 <label>City / location<input id="piLocation" maxlength="100" value="${esc(u.location||'')}" placeholder="City / location"></label>
 <label>Website<input id="piWebsite" maxlength="180" value="${esc(u.website||'')}" placeholder="Website URL"></label>
 <label>Interests<input id="piInterests" value="${esc((u.interests||[]).join(', '))}" placeholder="Interests, separated by commas"></label>
 <button class="primary" id="savePI">Save details</button></div>`);
 mcGetById('piGender').value=u.gender||'';
 const updateAge=()=>{const value=mcGetById('piBirthday').value;if(!value){mcGetById('piAgePreview').textContent='Age is calculated from your birthday.';return;}const d=new Date(value+'T00:00:00'),now=new Date();let age=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))age--;mcGetById('piAgePreview').textContent=age>=0&&age<=120?'Age: '+age+' years old':'Please enter a valid birthday.';};
 mcGetById('piBirthday').addEventListener('change',updateAge);updateAge();
 mcGetById('savePI').onclick=()=>saveMyProfile({displayName:mcGetById('piName').value.trim(),gender:mcGetById('piGender').value,birthDate:mcGetById('piBirthday').value,pronouns:mcGetById('piPronouns').value.trim(),country:mcGetById('piCountry').value.trim(),location:mcGetById('piLocation').value.trim(),website:mcGetById('piWebsite').value.trim(),interests:mcGetById('piInterests').value.split(',').map(x=>x.trim()).filter(Boolean)},'Profile details saved.');
}
function editRelationship(){modal(`<h2>Edit relationship</h2><select id="rel"><option value="">Not set</option><option>Single</option><option>In a relationship</option><option>Complicated</option><option>Prefer not to say</option></select><button class="primary" id="saveRel">Save</button>`);mcGetById('rel').value=state.user.relationship||'';mcGetById('saveRel').onclick=()=>saveMyProfile({relationship:mcGetById('rel').value},'Relationship saved.');}
function editUsername(){modal(`<h2>Edit username</h2><input id="newUsername" maxlength="24" value="${esc(state.user.username)}"><p class="muted">3–24 letters, numbers and underscores.</p><button class="primary" id="saveUsername">Save</button>`);mcGetById('saveUsername').onclick=()=>saveMyProfile({username:mcGetById('newUsername').value.trim()},'Username saved.');}
function editAboutMe(){modal(`<h2>Edit about me</h2><textarea id="aboutMeEdit" rows="7" maxlength="500">${esc(state.user.bio||'')}</textarea><button class="primary" id="saveAboutMe">Save</button>`);mcGetById('saveAboutMe').onclick=()=>saveMyProfile({bio:mcGetById('aboutMeEdit').value},'About Me saved.');}
function editMood(){
  const presets=[["😊","Happy"],["😌","Chill"],["🥰","Loved"],["⚡","Energetic"],["🎧","Listening to music"],["🎮","Gaming"],["🌙","Quiet mode"],["🧠","Focused"],["☕","Taking a break"],["🥱","Sleepy"],["✨","Feeling magical"],["🚫","Do not disturb"]];
  modal(`<div class="mood-status-editor"><h2>☻ Your mood</h2><p class="muted">Pick a vibe or write your own status. It appears on your public profile and on your user card in the right-side people panel.</p><div class="mood-status-grid">${presets.map(([emoji,label])=>`<button type="button" class="mood-preset" data-mood="${esc(label)}"><span>${emoji}</span><b>${esc(label)}</b></button>`).join('')}</div><label class="mood-custom-label">Custom status<input id="moodEdit" maxlength="80" value="${esc(state.user.mood||'')}" placeholder="What's your vibe today?"></label><div class="toolbar"><button class="primary" id="saveMood">Save mood</button><button class="mini" id="clearMood">Clear</button></div></div>`);
  document.querySelectorAll(".mood-preset").forEach(btn=>{btn.onclick=()=>{document.querySelectorAll(".mood-preset").forEach(x=>x.classList.remove("selected"));btn.classList.add("selected");mcGetById("moodEdit").value=btn.dataset.mood;};});
  mcGetById("clearMood").onclick=()=>{mcGetById("moodEdit").value="";};
  mcGetById("saveMood").onclick=async()=>{const button=mcGetById("saveMood");button.disabled=true;try{await saveMyProfile({mood:mcGetById("moodEdit").value.trim()},'Mood saved.');}finally{if(button.isConnected)button.disabled=false;}};
}
window.__mcRoomContext=()=>({userId:String(state.user?.id||''),roomId:String(state.currentRoom||''),socket:state.socket});
function addProfileEditPanelClose(){
  const body=mcGetById('modalBody');
  if(!body||body.querySelector(':scope > .profile-edit-panel-close'))return;
  const close=document.createElement('button');
  close.type='button';
  close.className='profile-edit-panel-close';
  close.setAttribute('aria-label','Close this edit panel');
  close.title='Close panel';
  close.textContent='×';
  close.addEventListener('click',()=>closeModal());
  body.appendChild(close);
}
function openProfileEditMenu(targetUser=null){
  const self=!targetUser||String(targetUser.id)===String(state.user?.id);
  const user=self?(state.user||{}):targetUser;
  const canModify=self||canFeature('account_modifications');
  const canEditUsername=self||canFeature('manage_staff_accounts');
  const canEditEmail=self||canFeature('edit_email');
  const canChangePassword=self||canFeature('change_password');
  const canViewAccount=self||canFeature('manage_staff_accounts');
  const canDelete=self?(!['OWNER','DEVELOPER'].includes(rankSystem.normalize(user.rank))):(can('COOWNER')&&canAccessStaffTarget(user));
  const sections=[
    {id:'editUpload',icon:'📤',title:'Upload',desc:'Profile picture or profile background',show:self||canModify},
    {id:'removeProfilePicture',icon:'🗑️',title:'Remove profile picture',desc:self?'Clear your current profile photo':'Remove this member\'s profile photo',show:self||(!self&&canModify&&canAccessStaffTarget(user))},
    {id:'removeProfileBackground',icon:'🗑️',title:'Remove background',desc:self?'Clear your current profile background':'Remove this member\'s profile background',show:self||(!self&&canModify&&canAccessStaffTarget(user))},
    {id:'profileMusic',icon:'🎵',title:'Profile music',desc:'Upload or remove the music on your profile',show:self},
    {id:'editName',icon:'✏️',title:'Edit Name',desc:'Username and display name',show:canEditUsername||canModify},
    {id:'profileBorders',icon:'🖼️',title:'Profile Effects',desc:'Profile effects are temporarily disabled',show:false},
    {id:'usernameStudio',icon:'✨',title:'Username Studio',desc:'Customize display name colors, effects and decorations',show:self||(can('SUPER_ADMIN')&&canAccessStaffTarget(user))},
    {id:'animatedNameStickers',icon:'🎀',title:'Animated Name Stickers',desc:self?'Browse, buy and equip name stickers':'Manage this user’s equipped animated sticker',show:self||(!self&&(can('SUPER_ADMIN')||can('DEVELOPER'))&&canAccessStaffTarget(user))},
    
    {id:'editEmail',icon:'✉️',title:'Edit email',desc:'Change account email address',show:canEditEmail},
    {id:'editPassword',icon:'🔒',title:'Edit password',desc:'Set a new account password',show:canChangePassword},
    {id:'editDetails',icon:'🪪',title:'Edit details',desc:'Gender, birthday, location, website and more',show:self||canModify},
    {id:'viewAccount',icon:'👁️',title:'View account',desc:'Registration and account details',show:canViewAccount},
    {id:'deleteAccount',icon:'🗑️',title:'Delete account',desc:'Permanently delete this account',show:canDelete}
  ].filter(x=>x.show);
  modal(`<div class="profile-edit-menu"><h2>✏️ ${self?'Edit account':`Edit @${esc(user.username||'member')}`}</h2><p class="muted">Only actions you are allowed to use are shown here.</p><div class="profile-edit-menu-grid">${sections.map(x=>`<button class="settings-row" id="${x.id}" type="button"><span>${x.icon}</span><b>${x.title}</b><small>${x.desc}</small><strong>›</strong></button>`).join('')}</div></div>`);
  addProfileEditPanelClose();
  mcGetById('editUpload')?.addEventListener('click',()=>openAccountUploadMenu(self?null:user));
  mcGetById('removeProfilePicture')?.addEventListener('click',()=>self?deleteAvatar():deleteStaffProfileMedia(user,'avatar'));
  mcGetById('removeProfileBackground')?.addEventListener('click',()=>self?deleteBanner():deleteStaffProfileMedia(user,'banner'));
  mcGetById('profileMusic')?.addEventListener('click',openAccountProfileMusicMenu);
  mcGetById('editName')?.addEventListener('click',()=>openAccountNameEditor(self?null:user));
  mcGetById('usernameStudio')?.addEventListener('click',()=>openUsernameStudio(self?null:user));
  mcGetById('animatedNameStickers')?.addEventListener('click',()=>self?openAnimatedNameStickers():openStaffNameStickerManager(user));
  mcGetById('profileBorders')?.addEventListener('click',()=>self?openProfileEffects():openProfileEffects(user));
  mcGetById('editEmail')?.addEventListener('click',()=>openAccountEmailEditor(self?null:user));
  mcGetById('editPassword')?.addEventListener('click',()=>openAccountPasswordEditor(self?null:user));
  mcGetById('editDetails')?.addEventListener('click',()=>openAccountDetailsEditor(self?null:user));
  mcGetById('viewAccount')?.addEventListener('click',()=>viewAccountDetails(self?null:user));
  mcGetById('deleteAccount')?.addEventListener('click',()=>confirmAccountDeletion(self?null:user));
}
function openAccountUploadMenu(targetUser=null){
  const self=!targetUser;
  modal(`<div class="profile-edit-menu"><h2>📤 Upload</h2><div class="profile-edit-menu-grid">
    <button class="settings-row" id="uploadAccountAvatar"><span>🖼️</span><b>Profile picture</b><small>Upload or replace the avatar</small><strong>›</strong></button>
    <button class="settings-row" id="uploadAccountBackground"><span>🌌</span><b>Background</b><small>Upload a profile background image</small><strong>›</strong></button>
    ${self&&state.user?.avatar?'<button class="settings-row danger-row" id="removeAccountAvatar"><span>🗑️</span><b>Remove profile picture</b><small>Clear your current profile photo</small><strong>›</strong></button>':''}
    ${self&&state.user?.banner?'<button class="settings-row danger-row" id="removeAccountBackground"><span>🗑️</span><b>Remove background</b><small>Clear your current profile background or banner</small><strong>›</strong></button>':''}
  </div></div>`);
  addProfileEditPanelClose();
  mcGetById('uploadAccountAvatar')?.addEventListener('click',()=>self?uploadAvatar():pickStaffAccountImage(targetUser,'avatar'));
  mcGetById('uploadAccountBackground')?.addEventListener('click',()=>self?uploadBanner():pickStaffAccountImage(targetUser,'banner'));
  mcGetById('removeAccountAvatar')?.addEventListener('click',deleteAvatar);
  mcGetById('removeAccountBackground')?.addEventListener('click',deleteBanner);
}
function openAccountProfileMusicMenu(){
  const hasMusic=!!state.user?.profileMusicUrl;
  modal(`<div class="profile-edit-menu"><h2>🎵 Profile music</h2><div class="profile-edit-menu-grid">
    <button class="settings-row" id="uploadProfileMusic"><span>📤</span><b>Upload profile music</b><small>Add or replace the music on your profile</small><strong>›</strong></button>
    ${hasMusic?'<button class="settings-row danger-row" id="removeProfileMusic"><span>🗑️</span><b>Remove profile music</b><small>Clear your current profile music</small><strong>›</strong></button>':''}
  </div></div>`);
  addProfileEditPanelClose();
  mcGetById('uploadProfileMusic')?.addEventListener('click',()=>{
    const picker=document.createElement('input');picker.type='file';picker.accept='.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,.weba,audio/*';
    picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;
      if(file.size>15*1024*1024){toast('Profile music must be 15 MB or smaller.');return;}
      const form=new FormData();form.append('file',file);
      try{const result=await api('/api/me/profile-music',{method:'POST',body:form,uploadProgress:true});state.user=result.user;closeModal();updateNav();await loadProfile(state.user);toast('Profile music uploaded.');}
      catch(error){toast(error.message||'Could not upload profile music.');}
    };picker.click();
  });
  mcGetById('removeProfileMusic')?.addEventListener('click',async()=>{
    if(!confirm('Remove your profile music?'))return;
    try{const result=await api('/api/me/profile-music',{method:'DELETE'});state.user=result.user;closeModal();updateNav();await loadProfile(state.user);toast('Profile music removed.');}
    catch(error){toast(error.message||'Could not remove profile music.');}
  });
}
function pickStaffAccountImage(user,kind){
  const picker=document.createElement('input');picker.type='file';picker.accept='image/png,image/jpeg,image/gif,image/webp,image/avif';
  picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;const fd=new FormData();fd.append('file',file);
    try{
      if(kind==='avatar'){const r=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/avatar',{method:'POST',body:fd,uploadProgress:true});Object.assign(user,r.user||{});}
      else {const r=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/banner',{method:'POST',body:fd,uploadProgress:true});Object.assign(user,r.user||{});}
      closeModal();await openUser(user.id);toast(kind==='avatar'?'Profile picture updated.':'Profile background updated.');
    }catch(e){toast(e.message);}
  };picker.click();
}
function openAccountNameEditor(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  const canUsername=self||canFeature('manage_staff_accounts'),canDisplay=self||canFeature('account_modifications');
  modal(`<h2>✏️ Edit Name</h2>${canUsername?`<label>Username<input id="accountUsername" maxlength="24" value="${esc(u.username||'')}"></label>`:''}${canDisplay?`<label>Display name<input id="accountDisplayName" maxlength="32" value="${esc(u.displayName||'')}"></label>`:''}<p class="muted">Username: 3–24 letters, numbers or underscores.</p><div class="toolbar"><button class="primary" id="saveAccountName">Save</button></div>`);
  addProfileEditPanelClose();
  mcGetById('saveAccountName').onclick=async()=>{try{
    if(canUsername){const username=mcGetById('accountUsername')?.value.trim();if(!/^[A-Za-z0-9_]{3,24}$/.test(username||''))throw new Error('Username must be 3–24 letters, numbers or underscores.');if(self)await api('/api/profile',{method:'PUT',body:JSON.stringify({username})});else await api('/api/staff/user/'+encodeURIComponent(u.id)+'/account',{method:'PATCH',body:JSON.stringify({username})});}
    if(canDisplay){const displayName=mcGetById('accountDisplayName')?.value.trim();if(!displayName)throw new Error('Display name cannot be empty.');if(self){const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({displayName})});state.user=r.user;}else{const r=await api('/api/staff/user/'+encodeURIComponent(u.id)+'/profile',{method:'PATCH',body:JSON.stringify({displayName})});Object.assign(u,r.user||{});}}
    closeModal();if(self){await loadProfile(state.user);updateNav();}else await openUser(u.id);toast('Name updated.');
  }catch(e){toast(e.message);}};
}
function openAccountEmailEditor(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  (async()=>{try{const currentEmail=self?(await api('/api/me/email')).email:(await api('/api/staff/user/'+encodeURIComponent(u.id)+'/email-history')).email;
    modal(`<h2>✉️ Edit email</h2><label>Email address<input id="accountEmail" type="email" maxlength="160" value="${esc(currentEmail||'')}" placeholder="name@example.com"></label><div class="toolbar"><button class="primary" id="saveAccountEmail">Save email</button></div>`);
  addProfileEditPanelClose();
    mcGetById('saveAccountEmail').onclick=async()=>{try{const email=mcGetById('accountEmail').value.trim();if(self)await api('/api/me/email',{method:'PUT',body:JSON.stringify({email})});else await api('/api/staff/user/'+encodeURIComponent(u.id)+'/email',{method:'PATCH',body:JSON.stringify({email})});closeModal();if(self){await loadProfile(state.user);}else await openUser(u.id);toast('Email updated.');}catch(e){toast(e.message);}};
  }catch(e){toast(e.message);}})();
}
function openAccountPasswordEditor(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  modal(`<h2>🔒 Edit password</h2>${self?'<label>Current password<input id="accountCurrentPassword" type="password" autocomplete="current-password"></label>':''}<label>New password<input id="accountNewPassword" type="password" minlength="8" autocomplete="new-password"></label><label>Confirm new password<input id="accountConfirmPassword" type="password" minlength="8" autocomplete="new-password"></label><p class="muted">Use at least 8 characters. The existing password is never displayed.</p><button class="primary" id="saveAccountPassword">Change password</button>`);
  addProfileEditPanelClose();
  mcGetById('saveAccountPassword').onclick=async()=>{const password=mcGetById('accountNewPassword').value;if(password.length<8){toast('Password must be at least 8 characters.');return;}if(password!==mcGetById('accountConfirmPassword').value){toast('Passwords do not match.');return;}try{if(self)await api('/api/password/change',{method:'POST',body:JSON.stringify({currentPassword:mcGetById('accountCurrentPassword').value,newPassword:password})});else await api('/api/staff/user/'+encodeURIComponent(u.id)+'/password',{method:'PATCH',body:JSON.stringify({password})});closeModal();toast('Password changed.');}catch(e){toast(e.message);}};
}
function openAccountDetailsEditor(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  modal(`<div class="profile-edit-menu"><h2>🪪 Edit details</h2>
    <label>Gender<input id="detailGender" maxlength="50" value="${esc(u.gender||'')}"></label>
    <label>Date of birth<input id="detailDob" type="date" value="${esc(u.dateOfBirth||u.birthDate||'')}" disabled></label>
    <p class="muted">Date-of-birth changes require staff verification. Your current date of birth stays unchanged until approved.</p>
    <label>Location<input id="detailLocation" maxlength="120" value="${esc(u.location||'')}"></label>
    <label>Website<input id="detailWebsite" maxlength="240" value="${esc(u.website||'')}" placeholder="https://…"></label>
    <label>Pronouns<input id="detailPronouns" maxlength="60" value="${esc(u.pronouns||'')}"></label>
    <label>Country<input id="detailCountry" maxlength="80" value="${esc(u.country||'')}"></label>
    <label>About me<textarea id="detailBio" maxlength="500" rows="3">${esc(u.bio||'')}</textarea></label>
    <label>Interests<input id="detailInterests" value="${esc(Array.isArray(u.interests)?u.interests.join(', '):(u.interests||''))}"></label>
    <label>Relationship<input id="detailRelationship" maxlength="80" value="${esc(u.relationship||'')}" placeholder="Relationship status"></label>
    <label>Mood<input id="detailMood" maxlength="80" value="${esc(u.mood||'')}"></label>
    <div class="toolbar"><button class="primary" id="saveAccountDetails">Save details</button></div></div>`);
  addProfileEditPanelClose();
  mcGetById('saveAccountDetails').onclick=async()=>{const changes={gender:mcGetById('detailGender').value.trim(),location:mcGetById('detailLocation').value.trim(),website:mcGetById('detailWebsite').value.trim(),pronouns:mcGetById('detailPronouns').value.trim(),country:mcGetById('detailCountry').value.trim(),bio:mcGetById('detailBio').value,interests:mcGetById('detailInterests').value.split(',').map(x=>x.trim()).filter(Boolean),relationship:mcGetById('detailRelationship').value.trim(),mood:mcGetById('detailMood').value.trim()};
    try{if(self){const r=await api('/api/profile',{method:'PUT',body:JSON.stringify(changes)});state.user=r.user;await loadProfile(state.user);}else{const r=await api('/api/staff/user/'+encodeURIComponent(u.id)+'/profile',{method:'PATCH',body:JSON.stringify(changes)});Object.assign(u,r.user||{});await openUser(u.id);}closeModal();toast('Account details saved.');}catch(e){toast(e.message);}};
}
async function viewAccountDetails(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  try{
    const [account,email]=self?await Promise.all([api('/api/me/account'),api('/api/me/email')]):await Promise.all([api('/api/users/'+encodeURIComponent(u.id)+'/profile'),canFeature('edit_email')?api('/api/staff/user/'+encodeURIComponent(u.id)+'/email-history').catch(()=>({email:''})):Promise.resolve({email:''})]);
    const x=self?(account.account||{}):(account.user||u);
    const rows=[['Username',x.username||u.username],['Display name',x.displayName||u.displayName],['Email',email.email||'Not available'],['Date of birth',x.dateOfBirth||x.birthDate||x.birth_date||'Not provided'],['Gender',x.gender||'Not provided'],['Country',x.country||'Not provided'],['Location',x.location||'Not provided'],['Pronouns',x.pronouns||'Not provided'],['Website',x.website||'Not provided'],['Joined',x.createdAt?new Date(x.createdAt).toLocaleString():(x.created_at?new Date(x.created_at).toLocaleString():'Not available')],['Rank',x.rank||u.rank],['User ID',x.id||u.id]];
    modal(`<div class="profile-edit-menu"><h2>👁️ Account details</h2><div class="profile-account-details">${rows.map(([k,v])=>`<div class="profile-info-row"><b>${esc(k)}</b><span>${esc(String(v??'Not provided'))}</span></div>`).join('')}</div></div>`);
  addProfileEditPanelClose();
  }catch(e){toast(e.message);}
}
async function confirmAccountDeletion(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  const name=self?'your account':('@'+(u.username||'member'));
  if(!confirm(`Permanently delete ${name}? This cannot be undone.`))return;
  if(!confirm('Final confirmation: delete this account and its private account data?'))return;
  try{if(self)await api('/api/me',{method:'DELETE'});else{const typed=prompt('Type the exact username to confirm deletion: '+u.username);if(typed!==u.username){toast('Username did not match. Account was not deleted.');return;}await api('/api/staff/users/'+encodeURIComponent(u.id),{method:'DELETE',body:JSON.stringify({confirmUsername:typed})});}location.reload();}
  catch(e){toast(e.message);}
}
async function editEmail(){try{const r=await api('/api/me/email');modal(`<h2>Edit email</h2><p class="muted">Email is optional. It is not required on the registration screen.</p><input id="emailEdit" type="email" value="${esc(r.email||'')}" placeholder="Email address"><div class="toolbar"><button class="primary" id="saveEmail">Save</button></div>`);mcGetById('saveEmail').onclick=async()=>{try{await api('/api/me/email',{method:'PUT',body:JSON.stringify({email:mcGetById('emailEdit').value.trim()})});closeModal();toast('Email saved.');}catch(e){toast(e.message)}}}catch(e){toast(e.message)}}
function changePasswordModal(){modal(`<h2>Change password</h2><input id="oldPassword" type="password" placeholder="Current password"><input id="newPassword" type="password" placeholder="New password (8+ characters)"><button class="primary" id="savePassword">Change password</button>`);mcGetById('savePassword').onclick=async()=>{try{await api('/api/password/change',{method:'POST',body:JSON.stringify({currentPassword:mcGetById('oldPassword').value,newPassword:mcGetById('newPassword').value})});closeModal();toast('Password changed.');}catch(e){toast(e.message)}}}

function uploadAvatar() {
  const hasAvatar=!!state.user?.avatar;
  modal(`
    <h2>Profile photo</h2>
    <p class="muted">Upload a new photo or remove your current profile picture.</p>
    ${hasAvatar?`<div class="photo-preview">${avatar(state.user,'big-avatar')}</div>`:''}
    <input type="file" id="av" accept="image/*">
    <div class="toolbar">
      <button class="primary" type="button" onclick="sendUpload('/api/me/avatar','av')">Upload</button>
      ${hasAvatar?`<button class="mini danger" type="button" onclick="deleteAvatar()">🗑 Delete profile picture</button>`:''}
      
    </div>
  `);
  addProfileEditPanelClose();
}

async function deleteStaffProfileMedia(user,kind){
  const label=kind==='avatar'?'profile picture':'profile background';
  if(!user?.id||!confirm(`Remove this member's ${label}?`))return;
  try{
    const result=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/'+(kind==='avatar'?'avatar':'banner'),{method:'DELETE'});
    Object.assign(user,result.user||{});
    closeModal();
    await loadProfile(user);
    toast(kind==='avatar'?'Member profile picture removed.':'Member profile background removed.');
  }catch(error){toast(error.message||'Could not remove profile media.');}
}

async function deleteAvatar(){
  if(!confirm('Delete your profile picture?')) return;
  try{
    const data=await api('/api/me/avatar',{method:'DELETE'});
    state.user=data.user;
    closeModal();
    updateNav();
    await loadProfile(state.user);
    toast('Profile picture deleted.');
  }catch(e){toast(e.message)}
}

function uploadBanner() {
  modal(`
    <h2>Profile background</h2>
    <p class="muted">Upload a new background or remove the current one.</p>
    <input type="file" id="bn" accept="image/*">
    <div class="toolbar">
      <button class="primary" type="button" onclick="sendUpload('/api/me/banner','bn')">Upload</button>
      ${state.user?.banner?'<button class="mini danger" type="button" id="removeProfileBanner">Remove background</button>':''}
    </div>
  `);
  addProfileEditPanelClose();
  mcGetById('removeProfileBanner')?.addEventListener('click',deleteBanner);
}
async function deleteBanner(){
  if(!confirm("Remove your profile background?"))return;
  try{
    const data=await api('/api/me/banner',{method:'DELETE'});
    state.user=data.user;closeModal();updateNav();await loadProfile(state.user);
    toast('Profile background removed.');
  }catch(error){toast(error.message);}
}

async function sendUpload(url, id) {
  const file = mcGetById(id).files[0];

  if (!file) {
    toast("Choose a file first.");
    return;
  }

  const form = new FormData();

  form.append("file", file);

  try {
    const data=await api(url,{method:"POST",body:form,uploadProgress:true});

    state.user = data.user;

    closeModal();

    updateNav();

    await loadProfile(
      state.user
    );

    toast("Uploaded successfully.");
  } catch (error) {
    toast(error.message);
  }
}

function privacyModal() {
  const u=state.user||{},p={lastSeen:true,online:true,country:true,location:true,website:true,bio:true,pronouns:true,relationship:true,mood:true,interests:true,photos:true,friends:true,showGuestbook:true,showGifts:true,...(u.privacy||{})};
  const options=[['country','🌍 Country and flag','Show my country and its flag on my profile'],['location','📍 City / location','Show the location field'],['website','🔗 Website','Show my website link'],['bio','📝 About Me','Show my bio'],['pronouns','🪪 Pronouns','Show my pronouns'],['relationship','♥ Relationship','Show relationship status'],['mood','☻ Mood','Show my mood'],['interests','✨ Interests','Show my interests'],['photos','📷 Photos','Show my profile photo gallery'],['friends','👥 Friends','Show your friends list on your profile'],['showGuestbook','📖 Guestbook','Show your guestbook to other members'],['showGifts','🎁 Gifts','Show gifts received on your profile'],['online','🟢 Online status','Let others see when I am online'],['lastSeen','◉ Last seen','Show my last-seen time']];
  modal(`<div class="privacy-control-modal"><h2>🔒 Privacy Control</h2><p class="muted">Choose exactly which details appear to other members. Changes are saved to your account.</p><div class="privacy-control-list">${options.map(([key,title,desc])=>`<label class="privacy-control-row"><span><b>${title}</b><small>${desc}</small></span><input type="checkbox" data-privacy-key="${key}" ${p[key]!==false?'checked':''}></label>`).join('')}</div><div class="toolbar"><button class="mini" id="privacyCancel">Cancel</button><button class="primary" id="privacySave">Save privacy</button></div></div>`);
  mcGetById('privacyCancel').onclick=closeModal;
  mcGetById('privacySave').onclick=async()=>{const privacy={};document.querySelectorAll('[data-privacy-key]').forEach(el=>privacy[el.dataset.privacyKey]=el.checked);try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({privacy})});state.user=r.user;closeModal();await loadProfile(state.user);toast('Privacy settings saved.');}catch(e){toast(e.message)}};
}

function usernameHistory() {
  const user=state.user||{};
  const entries=[];
  (Array.isArray(user.usernameHistory)?user.usernameHistory:[]).forEach(h=>{
    const from=String(h.from||h.username||"").replace(/^@/,"").trim();
    const to=String(h.to||"").replace(/^@/,"").trim();
    if(!from||!to||from.toLowerCase()===to.toLowerCase())return;
    entries.push({type:"Username",from:"@"+from,to:"@"+to,time:Number(h.time||h.changedAt||0)});
  });
  const displayHistory=Array.isArray(user.displayNameHistory)?user.displayNameHistory:[];
  displayHistory.forEach((h,i)=>{
    const to=String(h.value||h.displayName||"").trim();
    if(!to)return;
    const from=String(displayHistory[i-1]?.value||"").trim();
    if(from&&from===to)return;
    entries.push({type:"Display Name",from:from||"Previous name",to,time:Number(h.time||h.changedAt||0)});
  });
  entries.sort((a,b)=>(b.time||0)-(a.time||0));
  const rows=entries.map(h=>{
    const date=h.time?fmt(h.time):"Date unavailable";
    return '<div class="mc-name-history-row"><div class="mc-name-history-meta"><span class="mc-name-history-type">'+esc(h.type)+'</span><span class="mc-name-history-date">'+esc(date)+'</span></div><div class="mc-name-history-change"><span class="mc-name-history-old">'+esc(h.from)+'</span><span class="mc-name-history-arrow" aria-hidden="true">→</span><strong>'+esc(h.to)+'</strong></div></div>';
  }).join('<div class="mc-name-history-divider"></div>');
  modal('<div class="mc-name-history"><h2>Name History</h2><p class="muted">History of username and display name changes.</p><div class="mc-name-history-list">'+(rows||'<p class="muted">No name changes recorded yet.</p>')+'</div></div>');
}

async function deleteAccount() {
  if (
    !confirm(
      "Permanently delete your account?"
    )
  ) {
    return;
  }

  try {
    await api("/api/me", {
      method: "DELETE"
    });

    location.reload();
  } catch (error) {
    toast(error.message);
  }
}

/* ---------------- MODERATION ---------------- */

async function moderate(id) {
  try{
    const d=await api(`/api/users/${encodeURIComponent(id)}/profile`),target=d.user||{};
    const now=Date.now(),activeMute=Number(target.mutedUntil)>now,activeKick=Number(target.kickedUntil)>now,activeBan=!!target.banned;
    const actions=[
      ["WARN","⚠️","Warn","WARN"],
      [activeMute?"UNMUTE":"MUTE","🔇",activeMute?"Unmute":"Mute",activeMute?"UNMUTE":"MUTE"],
      [activeKick?"REVOKE_KICK":"KICK","👢",activeKick?"Unkick":"Kick",activeKick?"REVOKE_KICK":"KICK"],
      [activeBan?"REVOKE_BAN":"BAN","🚫",activeBan?"Unban":"Ban",activeBan?"REVOKE_BAN":"BAN"]
    ].map(([action,icon,label])=>`<button type="button" class="mc-moderation-choice ${action.startsWith("REVOKE")||action==="UNMUTE"?"mc-moderation-reversal":""}" data-mod-action="${action}"><span class="mc-moderation-choice-icon">${icon}</span><b>${label}</b></button>`).join("");
    modal(`<section class="mc-moderation-menu"><h2>⚖️ Moderate · @${esc(target.username||"user")}</h2><div class="mc-moderation-actions">${actions}</div></section>`);
    mcGetById("modalBody")?.querySelectorAll("[data-mod-action]").forEach(button=>button.addEventListener("click",()=>{
      const action=button.dataset.modAction;
      if(["UNMUTE","REVOKE_KICK","REVOKE_BAN"].includes(action)){
        const label={UNMUTE:"unmute",REVOKE_KICK:"unkick",REVOKE_BAN:"unban"}[action];
        if(!confirm("Apply "+label+" to @"+(target.username||"this user")+"?"))return;
        button.disabled=true;
        api("/api/moderation/"+action,{method:"POST",body:JSON.stringify({userId:id,reason:"Reversed from Moderate User panel"})})
          .then(()=>{toast({UNMUTE:"User unmuted.",REVOKE_KICK:"Kick removed; user can rejoin.",REVOKE_BAN:"User unbanned."}[action]);moderate(id);})
          .catch(error=>{toast(error.message||"Could not reverse moderation.");button.disabled=false;});
      }else openModerationAction(id,target,action);
    }));
  }catch(error){toast(error.message||"Could not open moderation.");}
}
function openModerationAction(id,target,action){
  const username=esc(target?.username||"user");
  const titles={WARN:"⚠️ Issue Warning",MUTE:"🔇 Mute User",KICK:"👢 Kick User",BAN:"🚫 Ban User"};
  const durations={MUTE:[1,2,5,10,15],KICK:[2,5,15,30,60,180,300,1440]};
  const labels={1:"1 minute",2:"2 minutes",5:"5 minutes",10:"10 minutes",15:"15 minutes",30:"30 minutes",60:"1 hour",180:"3 hours",300:"5 hours",1440:"1 day"};
  const durationLabel=action==="MUTE"?"Mute duration":"Kick duration";
  const durationField=action==="MUTE"||action==="KICK"?`<label>${durationLabel}<select id="modMinutes" class="mc-mod-duration" required><option value="">Select duration</option>${durations[action].map(minutes=>`<option value="${minutes}">${labels[minutes]}</option>`).join("")}</select></label>`:"";
  const reasonLabel=action==="WARN"?"Warning message":"Reason"+(action==="BAN"?"":" (optional)");
  const placeholder=action==="WARN"?"Enter warning reason...":action==="MUTE"?"Reason for mute...":action==="KICK"?"Reason for kicking...":"Reason for ban...";
  const reasonRequired=action==="WARN"||action==="BAN";
  modal(`<section class="mc-moderation-form"><h2>${titles[action]}</h2><p class="muted">${action==="WARN"?"Issue a warning to":action==="MUTE"?"Mute":action==="KICK"?"Temporarily remove":"Permanently ban"} <b>@${username}</b>${action==="KICK"?" from chat?":action==="BAN"?" from Maleficent Chat?":"?"}</p>${durationField}<label>${reasonLabel}<textarea id="modReason" maxlength="240" rows="3" placeholder="${placeholder}" ${reasonRequired?"required":""}></textarea></label><div class="mc-moderation-form-actions"><button type="button" class="mini" id="modCancel">Cancel</button><button type="button" class="primary" id="modConfirm">${action==="WARN"?"Issue Warning":action==="MUTE"?"Mute":action==="KICK"?"Kick User":"Confirm Ban"}</button></div></section>`);
  mcGetById("modCancel")?.addEventListener("click",()=>moderate(id));
  mcGetById("modConfirm")?.addEventListener("click",async()=>{
    const reason=mcGetById("modReason")?.value.trim()||"";
    const minutes=Number(mcGetById("modMinutes")?.value||0);
    if(reasonRequired&&!reason){toast("Please enter a reason.");return;}
    if(durationField&&!minutes){toast("Please select a duration.");return;}
    await doModerate(id,action,reason,minutes);
  });
}
async function doModerate(id,action,reason="",minutes=0){
  try{
    await api(`/api/moderation/${action.toLowerCase()}`,{method:"POST",body:JSON.stringify({userId:id,reason,minutes})});
    closeModal();toast(action==="WARN"?"Warning issued.":action==="MUTE"?"User muted.":action==="KICK"?"User kicked.":"User banned.");
  }catch(error){toast(error.message||"Moderation action failed.");}
}

function auditActionLabel(action) {
  const labels = { FEATURE_ACCESS_BULK_SAVE:"Feature permissions updated", INVISIBLE_MODE:"Invisible mode changed", LOGIN:"User logged in", LOGOUT:"User logged out", USER_REGISTER:"New account registered", REGISTER:"New account registered", GOLD_SHARE:"Gold transferred", GOLD_TRANSFER:"Gold transferred", USER_BAN:"User banned", BAN:"User banned", USER_UNBAN:"User unbanned", UNBAN:"User unbanned", USER_MUTE:"User muted", MUTE:"User muted", USER_KICK:"User kicked", KICK:"User kicked", MESSAGE_DELETE:"Chat message deleted", DELETE_MESSAGE:"Chat message deleted", ROOM_CLEAR:"Room messages cleared", ROOM_CREATE:"Room created", ROOM_DELETE:"Room deleted", REPORT_RESOLVE:"Report resolved", RANK_CHANGE:"Account rank changed", ACCOUNT_MODIFY:"Account details changed", SETTINGS_UPDATE:"Site settings updated" };
  const key = String(action || "EVENT").toUpperCase();
  return labels[key] || key.toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
function auditMediaPreview(media, label="Deleted media") {
  if (!media) return "";
  const item = typeof media === "string" ? {url:media} : media;
  const url = String(item.url || item.mediaUrl || "");
  if (!url || !(url.startsWith("/uploads/") || url.startsWith("https://"))) return '<div class="audit-detail-empty">Media reference unavailable</div>';
  const type = String(item.type || item.mimeType || "").toLowerCase();
  const name = String(item.name || item.filename || label);
  const safeUrl = esc(url);
  let preview = "";
  if (type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(url)) {
    preview = '<img src="' + safeUrl + '" alt="' + esc(name) + '" loading="lazy" style="display:block;max-width:min(100%,420px);max-height:320px;object-fit:contain;border-radius:12px;margin:8px 0">';
  } else if (type.startsWith("video/") || /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(url)) {
    preview = '<video controls preload="metadata" style="display:block;max-width:min(100%,420px);max-height:320px;border-radius:12px;margin:8px 0"><source src="' + safeUrl + '" type="' + esc(type) + '"></video>';
  } else if (type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|opus)(?:[?#]|$)/i.test(url)) {
    preview = '<audio controls preload="metadata" style="display:block;max-width:100%;margin:8px 0"><source src="' + safeUrl + '" type="' + esc(type) + '"></audio>';
  }
  return '<div class="audit-media-evidence"><b>' + esc(label) + ': ' + esc(name) + '</b>' + preview + '<a href="' + safeUrl + '" target="_blank" rel="noopener noreferrer">Open original media</a></div>';
}
function formatAuditDetail(value) {
  if (value == null || value === "") return '<span class="audit-detail-empty">No extra details recorded</span>';
  let parsed = value;
  if (typeof value === "string") { try { parsed = JSON.parse(value); } catch (_) { return '<div class="audit-detail-text">' + esc(value) + '</div>'; } }
  if (typeof parsed !== "object" || parsed === null) {
    if (typeof parsed === "boolean") return '<span class="audit-detail-value">' + (parsed ? "Enabled" : "Disabled") + '</span>';
    return '<div class="audit-detail-text">' + esc(String(parsed)) + '</div>';
  }
  const entries = Array.isArray(parsed) ? [["items", parsed]] : Object.entries(parsed);
  if (!entries.length) return '<span class="audit-detail-empty">No additional details recorded</span>';
  const pretty = key => String(key).replace(/([A-Z])/g, " $1").replace(/[_-]+/g, " ").replace(/^./, c => c.toUpperCase());
  return '<div class="audit-detail-list">' + entries.map(([key, val]) => {
    const label = pretty(key);
    if (key === "attachment" && val) return '<div class="audit-detail-item">' + auditMediaPreview(val, "Attachment") + '</div>';
    if (key === "mediaUrl" && val) return '<div class="audit-detail-item">' + auditMediaPreview({url:val,type:parsed.mediaType||""}, "Deleted media") + '</div>';
    if (Array.isArray(val)) {
      if (key.toLowerCase() === "features" || val.some(item => item && typeof item === "object" && (item.key || item.minimumRank || item.minimum_rank))) {
        const items = val.map(item => {
          if (!item || typeof item !== "object") return '<li>' + esc(String(item)) + '</li>';
          const name = item.key || item.name || item.feature || "Feature";
          const rankValue = item.minimumRank || item.minimum_rank || item.rank || "";
          return '<li><span>' + esc(pretty(name)) + '</span>' + (rankValue ? '<small>Minimum rank: ' + esc(pretty(rankValue)) + '</small>' : '') + '</li>';
        }).join("");
        return '<div class="audit-detail-item audit-feature-group"><b>' + esc(label) + ' (' + val.length + ')</b><ul class="audit-feature-list">' + items + '</ul></div>';
      }
      if (key === "comments") return '<div class="audit-detail-item"><b>' + esc(label) + ' (' + val.length + ')</b><div class="audit-detail-nested">' + val.map(item => '<div><b>@' + esc(item.username || item.author || "Unknown") + '</b><p>' + esc(item.text || item.content || "") + '</p></div>').join("") + '</div></div>';
      return '<div class="audit-detail-item"><b>' + esc(label) + ':</b> ' + esc(val.map(item => typeof item === "object" ? JSON.stringify(item) : String(item)).join(", ")) + '</div>';
    }
    if (val && typeof val === "object") return '<div class="audit-detail-item"><b>' + esc(label) + ':</b><div class="audit-detail-nested">' + Object.entries(val).map(([k,v]) => '<div><span>' + esc(pretty(k)) + '</span><b>' + esc(v == null || v === "" ? "—" : typeof v === "boolean" ? (v ? "Enabled" : "Disabled") : String(v)) + '</b></div>').join("") + '</div></div>';
    const display = typeof val === "boolean" ? (val ? "Enabled" : "Disabled") : val == null || val === "" ? "—" : String(val);
    return '<div class="audit-detail-item"><b>' + esc(label) + ':</b> ' + esc(display) + '</div>';
  }).join("") + '</div>';
}
function renderAuditRow(x) {
  const meta=x.meta&&typeof x.meta==="object"&&!Array.isArray(x.meta)?x.meta:{};
  const action=String(x.action||"").toUpperCase();
  const actor=x.actorUsername||x.actorName||x.actor||"System";
  const target=x.targetUsername||x.targetName||x.target||"Site";
  const pick=(...keys)=>{for(const key of keys){const value=meta[key];if(value!==undefined&&value!==null&&value!=="")return value;}return "";};
  const name=value=>String(value||"Unknown").replace(/^@/,"");
  const room=pick("room","roomName","room_name");
  const oldRank=pick("previousRank","oldRank","fromRank"),newRank=pick("newRank","rank","toRank");
  const oldName=pick("previousUsername","oldUsername","fromUsername"),newName=pick("newUsername","username","toUsername");
  const snapshot=meta.deletedSnapshot&&typeof meta.deletedSnapshot==="object"?meta.deletedSnapshot:{};
  const deletedText=pick("text","deletedText","messageText","content")||snapshot.text||"";
  const attachment=pick("attachment","media","mediaUrl")||snapshot.attachment||"";
  let sentence="",detail=null,detailHtmlOverride="";
  if(/MESSAGE.*DELETE|DELETE.*MESSAGE/.test(action)){
    sentence=name(actor)+" has deleted the message of "+name(target)+(room?" in room "+name(room):"");
    detail={};
    if(deletedText)detail.Message=String(deletedText);
    if(attachment)detail.Media=attachment;
    if(deletedText)detailHtmlOverride+='<div class="audit-detail-item"><b>Deleted message</b><div class="audit-detail-text">'+esc(String(deletedText))+'</div></div>';
    if(attachment){const mediaValue=typeof attachment==="string"?{url:attachment}:attachment;detailHtmlOverride+=auditMediaPreview(mediaValue,"Deleted media");}
    if(!deletedText&&!attachment)detail.Evidence="The original message content is not available.";
  }else if(/RANK_CHANGE/.test(action)){
    sentence=name(actor)+" has changed rank of "+name(target)+" to "+String(newRank||"Unknown").replaceAll("_"," ");
    detail={"Previous rank":oldRank||"Not recorded"};
  }else if(action==="PROFILE_EDIT"&&(oldName||newName)){
    sentence=name(oldName||actor)+" has changed name to "+name(newName||target);
  }else if(/USERNAME_CHANGE|ACCOUNT_USERNAME/.test(action)){
    sentence=name(actor)+" has changed name of "+name(target)+" to "+name(newName||pick("username"));
    detail=oldName?{"Previous username":oldName}:null;
  }else if(/ACCOUNT_AVATAR_MODIFY/.test(action)){
    sentence=name(actor)+" has "+(String(pick("operation")).toLowerCase()==="remove"?"removed":"updated")+" profile picture of "+name(target);
  }else if(/ACCOUNT_BANNER_MODIFY/.test(action)){
    sentence=name(actor)+" has "+(String(pick("operation")).toLowerCase()==="remove"?"removed":"updated")+" profile background of "+name(target);
  }else if(action==="ROOM_EDIT"){
    sentence=name(actor)+" has edited room "+name(target);detail=pick("changes")||null;
  }else if(action==="ROOM_CREATE")sentence=name(actor)+" has created room "+name(target);
  else if(action==="ROOM_DELETE")sentence=name(actor)+" has deleted room "+name(target);
  else if(action==="ROOM_PIN"||action==="ROOM_UNPIN")sentence=name(actor)+" has "+(action==="ROOM_PIN"?"pinned":"unpinned")+" room "+name(target);
  else if(action==="ROOM_THEME_UPDATE"){sentence=name(actor)+" has changed the theme of room "+name(target);detail={Theme:pick("theme")};}
  else if(action==="ACCOUNT_PROFILE_MODIFY"){sentence=name(actor)+" has edited profile of "+name(target);detail=pick("fields")?{"Edited fields":pick("fields")}:null;}
  else if(/STAFF_ACCOUNT_DELETE|ACCOUNT_DELETE/.test(action))sentence=name(actor)+" has deleted account "+name(target);
  else if(action==="ROOM_CLEAR"){sentence=name(actor)+" has cleared messages in room "+name(target);detail=pick("removed")?{"Messages removed":pick("removed")}:null;}
  else if(action==="ROOM_RULES_UPDATE")sentence=name(actor)+" has edited rules of room "+name(target);
  else if(action==="ROOM_STAFF_ACTION"){sentence=name(actor)+" has performed "+String(pick("action")||"a staff action").toLowerCase()+" on "+name(target);detail=pick("reason")?{Reason:pick("reason")}:null;}
  else if(action==="EMAIL_CHANGE")sentence=name(actor)+" has changed their email address";
  else if(action==="PASSWORD_CHANGE")sentence=name(actor)+" has changed their password";
  else if(/USER_BAN|^BAN$/.test(action))sentence=name(actor)+" has banned "+name(target);
  else if(/USER_UNBAN|^UNBAN$/.test(action))sentence=name(actor)+" has unbanned "+name(target);
  else if(/USER_MUTE|^MUTE$/.test(action)){sentence=name(actor)+" has muted "+name(target);detail=pick("duration","minutes")?{Duration:pick("duration","minutes")+" minutes"}:null;}
  else if(/USER_KICK|^KICK$/.test(action))sentence=name(actor)+" has kicked "+name(target);
  else{
    sentence=name(actor)+" has "+auditActionLabel(action).toLowerCase()+" · "+name(target);
    const ignored=new Set(["id","userId","targetId","actorId","roomId","evidenceId","deletedSnapshot","ip","ipAddress","device","userAgent","reason"]);
    const safe={};Object.entries(meta).forEach(([key,value])=>{if(!ignored.has(key)&&value!=null&&value!==""&&typeof value!=="object")safe[key.replace(/([A-Z])/g," $1").replace(/[_-]+/g," ")]=value;});
    detail=Object.keys(safe).length?safe:null;
  }
  const detailHtml=detailHtmlOverride||(detail?(typeof detail==="object"&&(detail.url||detail.mediaUrl)?auditMediaPreview(detail,"Attachment"):formatAuditDetail(detail)):"");
  const when=x.time?fmt(x.time):"";
  return '<article class="system-audit-row"><div class="audit-sentence">'+esc(sentence)+'</div>'+
    (detail?'<details class="audit-evidence-details"><summary>Details</summary><div class="audit-evidence-content">'+detailHtml+'</div></details>':'')+
    '<time class="audit-source">'+esc(when)+'</time></article>';
}

/* ---------------- STAFF APPLICATION ---------------- */
async function loadStaffApplication(){
  const root=mcGetById("staffApplicationFormRoot"); if(!root)return;
  root.innerHTML='<section class="card staff-application-card"><p class="muted">Loading your application…</p></section>';
  try{
    const data=await api('/api/staff-applications/mine');
    const existing=data.application;
    const locked=!!existing&&['PENDING','APPROVED'].includes(String(existing.status).toUpperCase());
    const rankOptions=['MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER'];
    root.innerHTML=`<section class="card staff-application-card">
      <div class="staff-application-heading"><span class="staff-application-icon">🛡️</span><div><h3>Join the Staff Team</h3><p class="muted">Answer every question thoughtfully. Staff applications are reviewed by the team.</p></div></div>
      ${existing?`<div class="staff-application-status"><b>Latest application: ${esc(existing.status||'PENDING')}</b><span>${esc(existing.status==='REJECTED'?'You may submit a new application.':existing.status==='APPROVED'?'Your application was approved.':'Your application is waiting for review.')}</span></div>`:''}
      ${locked?'<p class="muted">You already have an application awaiting review or have been approved. You cannot submit another right now.</p>':`
      <form id="staffApplicationForm" class="staff-application-form">
        <label>1. Which rank are you applying for?
          <select id="staffAppRank" required><option value="">Choose a rank</option>${rankOptions.map(r=>`<option value="${r}">${r.replace(/_/g,' ')}</option>`).join('')}</select>
        </label>
        <label>2. How much time can you stay active each day?
          <input id="staffAppActivity" maxlength="180" placeholder="e.g. 2–3 hours daily, mostly evenings" required>
        </label>
        <label>3. Why should we choose you for this role?
          <textarea id="staffAppWhy" rows="5" maxlength="2500" placeholder="Tell us about your strengths, judgement and how you would help the community…" required></textarea>
        </label>
        <label>4. Do you have past moderation experience?
          <textarea id="staffAppExperience" rows="4" maxlength="2000" placeholder="Describe previous roles, responsibilities, or write “No previous experience”." required></textarea>
        </label>
        <button class="primary" type="submit">Submit Staff Application</button>
        <p id="staffAppMessage" class="muted" aria-live="polite"></p>
      </form>`}
    </section>`;
    mcGetById('staffApplicationForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const button=e.currentTarget.querySelector('button[type="submit"]'),message=mcGetById('staffAppMessage');
      button.disabled=true;message.textContent='Submitting…';
      try{await api('/api/staff-applications',{method:'POST',body:JSON.stringify({requestedRank:mcGetById('staffAppRank').value,activity:mcGetById('staffAppActivity').value.trim(),reason:mcGetById('staffAppWhy').value.trim(),experience:mcGetById('staffAppExperience').value.trim()})});toast('Staff application submitted.');await loadStaffApplication();}
      catch(err){message.textContent=err.message||'Could not submit your application.';button.disabled=false;}
    });
  }catch(e){root.innerHTML='<section class="card"><p class="error">'+esc(e.message||'Could not load staff application.')+'</p></section>';}
}

/* ---------------- STAFF ---------------- */


async function renderStaffApplications(){
  try{
  // Staff applications: compact applicant rows with a separate full-form viewer.
  const staffApps=await api('/api/staff/applications').catch(()=>({applications:[]}));
  const appRows=staffApps.applications||[];
  const appList=mcGetById('staffApplicationsList'),appCount=mcGetById('staffApplicationCount');
  if(appCount)appCount.textContent=String(appRows.filter(x=>x.status==='PENDING').length)+' pending · '+appRows.length+' total';
  const developerCanDelete=rankSystem.normalize(state.user?.rank)==="DEVELOPER";
  if(appList)appList.innerHTML=appRows.map(x=>`<div class="staff-application-row"><div class="staff-application-user"><div class="staff-application-avatar">${esc((x.displayName||x.username||'?').slice(0,1).toUpperCase())}</div><div><b>${esc(x.displayName||x.username)}</b><div class="muted">@${esc(x.username)} · ${esc(x.requestedRank.replace(/_/g,' '))}</div><small class="staff-application-status-text">${esc(x.status)} · ${fmt(x.createdAt)}</small></div></div><div class="toolbar"><button class="mini primary" type="button" data-staff-app-form="${esc(x.id)}">Form</button>${developerCanDelete?`<button class="mini danger" type="button" data-staff-app-delete="${esc(x.id)}" title="Permanently delete this application">Delete</button>`:""}</div></div>`).join('')||'<p class="muted">No staff applications yet.</p>';
  appList?.querySelectorAll('[data-staff-app-delete]').forEach(btn=>btn.onclick=async()=>{
    if(rankSystem.normalize(state.user?.rank)!=="DEVELOPER"){toast("Developer rank required.");return;}
    const id=btn.dataset.staffAppDelete;
    const application=appRows.find(v=>String(v.id)===String(id));
    if(!application||!confirm("Permanently delete the staff application from @"+application.username+"? This cannot be undone."))return;
    btn.disabled=true;
    try{await api('/api/staff/applications/'+encodeURIComponent(id),{method:'DELETE'});toast("Staff application deleted.");await loadStaff();}
    catch(e){toast(e.message||"Could not delete this application.");btn.disabled=false;}
  });
  appList?.querySelectorAll('[data-staff-app-form]').forEach(btn=>btn.onclick=()=>{
    const x=appRows.find(v=>String(v.id)===String(btn.dataset.staffAppForm));if(!x)return;
    modal(`<div class="staff-application-review"><h2>📝 Staff Application</h2><p class="muted">@${esc(x.username)} · Submitted ${fmt(x.createdAt)} · Status: ${esc(x.status)}</p>
    <div class="staff-application-answer"><small>REQUESTED RANK</small><b>${esc(x.requestedRank.replace(/_/g,' '))}</b></div>
    <div class="staff-application-answer"><small>DAILY ACTIVE TIME</small><p>${esc(x.activity)}</p></div>
    <div class="staff-application-answer"><small>WHY SHOULD WE HIRE YOU?</small><p>${esc(x.reason)}</p></div>
    <div class="staff-application-answer"><small>PAST MODERATION EXPERIENCE</small><p>${esc(x.experience)}</p></div>
    ${x.status==='PENDING'?'<label>Rank to grant<select id="staffAppGrantRank"><option value="MOD">Moderator</option><option value="ADMIN">Admin</option><option value="SUPER_ADMIN">Super Admin</option><option value="ELITE">Elite</option>'+(rankSystem.normalize(state.user?.rank)==="COOWNER"?'<option value="GUARDIAN">Guardian</option>':'')+'<option value="COOWNER">CoOwner</option></select></label><div class="toolbar staff-application-review-actions"><button class="mini danger" id="staffAppReject">Reject</button><button class="primary" id="staffAppGrant">Grant Rank</button></div><p id="staffAppReviewMessage" class="muted"></p>':'<p class="muted">This application has already been reviewed.</p>'}
    </div>`);
    mcGetById('staffAppReject')?.addEventListener('click',async()=>{const b=mcGetById('staffAppReject');b.disabled=true;try{await api('/api/staff/applications/'+encodeURIComponent(x.id)+'/reject',{method:'POST'});closeModal();toast('Application rejected.');await loadStaff();}catch(e){mcGetById('staffAppReviewMessage').textContent=e.message;b.disabled=false;}});
    mcGetById('staffAppGrant')?.addEventListener('click',async()=>{const b=mcGetById('staffAppGrant');b.disabled=true;try{await api('/api/staff/applications/'+encodeURIComponent(x.id)+'/grant',{method:'POST',body:JSON.stringify({rank:mcGetById('staffAppGrantRank').value})});closeModal();toast('Rank granted and application approved.');await loadStaff();}catch(e){mcGetById('staffAppReviewMessage').textContent=e.message;b.disabled=false;}});
  });
  }catch(e){const list=mcGetById('staffApplicationsList');if(list)list.innerHTML='<p class="muted">'+esc(e.message||'Could not load applications.')+'</p>';}
}

async function renewSiteContent(){
  const details="This permanently deletes:\\n• All room messages and private messages\\n• Cleared-room message archives\\n• All reports (open, resolved, dismissed, and archived)\\n• Shadow Feed / wall posts, friends posts and Reels\\n• Comments, reactions and saves attached to those posts\\n• Uploaded media attached to those deleted messages/posts\\n• Wall-report history entries\\n\\nIt preserves accounts, profile/avatar media, ranks, gold/diamonds, settings, rules, filter words, staff records, audit logs, friends lists, personal media vault and scrapbook.";
  if(!confirm("RENEW SITE — permanently clear content?\\n\\n"+details+"\\n\\nThis cannot be undone."))return;
  const phrase=prompt("Type RENEW SITE to confirm permanent deletion:");
  if(String(phrase||"").trim()!=="RENEW SITE"){toast("Site renewal cancelled.");return;}
  const button=mcGetById("siteRenewButton");
  if(button){button.disabled=true;button.textContent="♻️ Renewing…";}
  try{
    const result=await api("/api/owner/site-renew",{method:"POST",body:JSON.stringify({confirmation:"RENEW SITE"})});
    toast("Site content renewed. Deleted "+Object.values(result.counts||{}).reduce((sum,n)=>sum+Number(n||0),0)+" records/items. Reloading…");
    window.location.reload();
  }catch(error){
    toast(error.message||"Site renewal failed; no database changes were committed.");
    if(button){button.disabled=false;button.textContent="♻️ Renew Site";}
  }
}

async function hardRefreshSiteCache(){
  const savedAuthToken=safeStorage.getItem("mc_token");
  if(!confirm("Hard refresh Maleficent Chat on this device?\n\nThis clears cached website files and reloads the site. It does NOT delete room messages, private messages, accounts, profiles, ranks, gold, settings, or saved records. Your notification subscription will be kept."))return;
  const button=mcGetById("hardRefreshSiteButton");
  if(button){button.disabled=true;button.textContent="⟳ Clearing cache…";}
  try{
    if("caches" in window){
      const keys=await caches.keys();
      await Promise.all(keys.map(key=>caches.delete(key)));
    }
    if(savedAuthToken)safeStorage.setItem("mc_token",savedAuthToken);
    toast("Site cache cleared. Keeping your login and reloading Maleficent Chat…");
    const url=new URL(window.location.href);
    url.searchParams.set("site_refresh",String(Date.now()));
    window.location.replace(url.toString());
  }catch(error){
    console.error("Site cache refresh failed:",error);
    toast("Could not clear the site cache: "+(error?.message||"unknown error"));
    if(button){button.disabled=false;button.textContent="⟳ Site Refresh";}
  }
}

async function loadClearedRoomEvidence(query=''){
  const target=mcGetById('clearedRoomEvidenceList');if(!target)return;
  target.innerHTML='<p class="muted">Loading cleared-room evidence…</p>';
  try{
    const data=await api('/api/staff/cleared-room-evidence?q='+encodeURIComponent(String(query||'').trim()));
    const rows=data.evidence||[];
    target.innerHTML=rows.map(row=>`<details class="cleared-room-evidence-entry" data-cleared-evidence="${esc(row.id)}"><summary><b>🗃️ ${esc(row.room_name||'Unknown room')}</b> · ${Number(row.message_count||0)} message(s)<small style="display:block">${esc(row.cleared_by_username||'Unknown staff')} · ${esc(row.cleared_at?new Date(row.cleared_at).toLocaleString():'Unknown date')}</small></summary><div class="toolbar" style="margin-top:10px"><button type="button" class="mini primary" data-inspect-cleared-evidence="${esc(row.id)}">🔎 Inspect messages</button><button type="button" class="mini danger" data-delete-cleared-evidence="${esc(row.id)}">🗑 Delete evidence</button></div></details>`).join('')||'<p class="muted">No cleared-room evidence found. Evidence is created for room clears performed after this feature deploys.</p>';
    target.querySelectorAll('[data-inspect-cleared-evidence]').forEach(button=>button.addEventListener('click',()=>inspectClearedRoomEvidence(button.dataset.inspectClearedEvidence)));
    target.querySelectorAll('[data-delete-cleared-evidence]').forEach(button=>button.addEventListener('click',()=>deleteClearedRoomEvidence(button.dataset.deleteClearedEvidence)));
  }catch(error){target.innerHTML='<p class="muted">'+esc(error.message||'Could not load cleared-room evidence.')+'</p>';}
}
async function inspectClearedRoomEvidence(id){
  try{
    const data=await api('/api/staff/cleared-room-evidence/'+encodeURIComponent(id));
    const evidence=data.evidence||{},messages=Array.isArray(evidence.messages)?evidence.messages:[];
    const messageRows=messages.map(message=>{
      const author=message.username||message.displayName||message.authorName||message.user?.username||message.senderUsername||'Unknown user';
      const text=message.text||message.message||message.content||'';
      const time=message._evidenceCreatedAt||message.time||message.createdAt||message.created_at;
      const attachment=message.attachment||message.media||null;
      const body=text?'<div class="cleared-evidence-message-text">'+esc(text)+'</div>':'';
      const media=attachment?(typeof attachment==='string'?'<a href="'+esc(attachment)+'" target="_blank" rel="noopener">Open attachment</a>':(attachment.url?'<a href="'+esc(attachment.url)+'" target="_blank" rel="noopener">Open attachment</a>':'')):'';
      return '<article class="cleared-evidence-message"><div class="toolbar" style="justify-content:space-between"><b>@'+esc(author)+'</b><small>'+esc(time?new Date(time).toLocaleString():'Time unavailable')+'</small></div>'+body+media+'</article>';
    }).join('');
    modal('<div class="cleared-evidence-viewer"><h2>🗃️ '+esc(evidence.room_name||'Cleared room')+' — message evidence</h2><p class="muted">Cleared by @'+esc(evidence.cleared_by_username||'Unknown')+' · '+esc(evidence.cleared_at?new Date(evidence.cleared_at).toLocaleString():'Unknown date')+' · '+messages.length+' message(s)</p><div class="cleared-evidence-message-list">'+(messageRows||'<p class="muted">This clear record has no messages stored.</p>')+'</div><div class="toolbar"><button type="button" class="mini" onclick="closeModal()">Close</button></div></div>');
  }catch(error){toast(error.message||'Could not inspect this evidence record.');}
}
async function deleteClearedRoomEvidence(id){
  if(!confirm('Permanently delete this cleared-room evidence record and its archived messages? This does not restore or delete any current room messages.'))return;
  try{
    await api('/api/staff/cleared-room-evidence/'+encodeURIComponent(id),{method:'DELETE'});
    toast('Cleared-room evidence deleted.');
    await loadClearedRoomEvidence(mcGetById('clearedRoomEvidenceQuery')?.value||'');
  }catch(error){toast(error.message||'Could not delete evidence.');}
}

async function loadStaffFilterManagement(){
  const host=mcGetById("staffFilterManagement");if(!host)return;
  let words=[];
  const render=()=>{
    const q=String(mcGetById("staffFilterSearch")?.value||"").trim().toLowerCase();
    const shown=words.filter(x=>String(x.word||"").toLowerCase().includes(q));
    host.innerHTML='<p class="muted"><label>Add entries<textarea id="staffFilterBulkWords" rows="3" placeholder="ordinaryword&#10;r: reportword&#10;u: restrictedname&#10;p: restricted text inside images"></textarea></label><div class="toolbar"><button type="button" class="primary" id="staffAddFilterEntries">＋ Add entries</button><input id="staffFilterSearch" type="search" placeholder="Search entries…" value="'+esc(q)+'"></div><p class="muted">Total: '+words.length+' · Showing: '+shown.length+'</p>'+shown.map(x=>'<div class="card toolbar" style="justify-content:space-between"><div><b>'+esc(/^r\s*:/i.test(x.word)?'Auto System Report Words':(/^u\s*:/i.test(x.word)?'Restricted Usernames & Display Names':(/^p\s*:/i.test(x.word)?'Restricted Media OCR Phrases':'Filter Words')))+'</b><br><code>'+esc(x.word)+'</code></div><button type="button" class="mini danger" data-staff-filter-delete="'+esc(x.id)+'">Delete</button></div>').join("");
    mcGetById("staffFilterSearch")?.addEventListener("input",()=>render());
    mcGetById("staffAddFilterEntries")?.addEventListener("click",async()=>{const input=mcGetById("staffFilterBulkWords"),text=String(input?.value||"").trim();if(!text){toast("Enter at least one filter entry.");return;}try{await api("/api/filter-words/bulk",{method:"POST",body:JSON.stringify({text})});toast("Filter entries saved.");await refresh();}catch(e){toast(e.message||"Could not save filter entries.");}});
    host.querySelectorAll("[data-staff-filter-delete]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Delete this filter entry?"))return;try{await api("/api/filter-words/"+encodeURIComponent(b.dataset.staffFilterDelete),{method:"DELETE"});toast("Filter entry deleted.");await refresh();}catch(e){toast(e.message||"Could not delete filter entry.");}}));
  };
  const refresh=async()=>{try{const d=await api("/api/filter-words");words=Array.isArray(d.words)?d.words:[];render();}catch(e){host.innerHTML='<p class="muted">'+esc(e.message||"Could not load filter management.")+'</p>';}};
  await refresh();
}
async function loadStaff() {
  try {
    const data=await api('/api/staff/dashboard');
    const staffRank=rankSystem.normalize(state.user?.rank);

    // Moderators are intentionally limited to the Statistics card in their staff space.
    // Return before requesting Admin-only endpoints, which previously rejected MOD and
    // caused the entire dashboard to stay blank.
    if(staffRank==='MOD'){
      const stats=data.stats||{};
      mcGetById('staff').innerHTML=`
        <section class="card moderator-statistics-card">
          <h3>📊 Moderator Statistics</h3>
          <p class="muted">Read-only community overview for Moderators.</p>
          <div class="grid2">
            <div class="card"><h3>👥 Users</h3><p>${Number(stats.users||0)}</p></div>
            <div class="card"><h3>🟢 Online</h3><p>${Number(stats.online||0)}</p></div>
            <div class="card"><h3>💬 Messages</h3><p>${Number(stats.messages||0)}</p></div>
            <div class="card"><h3>🚩 Open Reports</h3><p>${Number(stats.reportsOpen||0)}</p></div>
          </div>
        </section>`;
      mcGetById('owner')?.classList.add('hidden');
      return;
    }

    const bootstrapData=await api('/api/bootstrap');
    const filterWords=await api('/api/staff/filter-word');
    const systemCenter=await api('/api/staff/system-center').catch(()=>null);
    const canUseAdminPanel=['ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(staffRank);
    const staffRankOrder=['MEMBER','VIP','VERIFIED','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'];
    const canHardRefreshSite=staffRankOrder.indexOf(rankSystem.normalize(state.user?.rank))>=staffRankOrder.indexOf('GUARDIAN');



    mcGetById('staff').innerHTML=`
      ${['GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank)) ? '<details class="staff-compact-dropdown"><summary>🗃️ Cleared Room Messages Inspection</summary><section class="card cleared-room-evidence-card"><div class="toolbar" style="justify-content:space-between;align-items:flex-start"><div><h3>Cleared Room Messages Inspection</h3></div><button class="mini" type="button" id="refreshClearedRoomEvidence">↻ Refresh</button></div><form id="clearedRoomEvidenceSearch" class="toolbar"><input id="clearedRoomEvidenceQuery" maxlength="100" placeholder="Filter by room name or staff username"><button class="mini primary" type="submit">Search</button></form><div id="clearedRoomEvidenceList"><p class="muted">Loading cleared-room evidence…</p></div></section></details>' : ''}
      ${canHardRefreshSite ? '<section class="site-hard-refresh-card"><button class="primary" type="button" id="hardRefreshSiteButton">⟳ Hard Refresh</button></section>' : ''}
      ${['OWNER','DEVELOPER'].includes(staffRank) ? '<section class="site-renew-card"><button class="danger" type="button" id="siteRenewButton">♻️ Renew Site</button><small class="muted">Clear site content while preserving accounts, settings, rules and audit logs.</small></section>' : ''}
      ${(rankSystem.normalize(state.user?.rank)==='DEVELOPER'||rankSystem.normalize(state.user?.rank)==='OWNER') ? '<details class="staff-compact-dropdown"><summary>🚧 Under Construction</summary><section class="card under-construction-admin-card"><div class="under-construction-admin-heading"><div><h3>🚧 Under Construction</h3></div><span class="construction-status-pill" id="staffConstructionStatus" aria-live="polite">Checking status…</span></div><div class="construction-switch-row"><span><b>Maintenance mode</b></span><span class="construction-switch"><input type="checkbox" id="staffUnderConstructionToggle" role="switch" aria-label="Under Construction mode" aria-checked="false" onchange="toggleUnderConstruction(this.checked)"><span class="construction-switch-track" aria-hidden="true"></span></span></div><div class="construction-message-box"><label for="staffConstructionMessage">Maintenance Message</label><textarea id="staffConstructionMessage" maxlength="1000" rows="3" placeholder="Write the message users should see above the shutdown code box"></textarea></div><div class="construction-code-box"><label for="staffConstructionCode" id="staffConstructionCodeLabel">Create Shutdown Code<input type="password" id="staffConstructionCode" minlength="4" maxlength="128" autocomplete="new-password" placeholder="Create shutdown code" aria-describedby="staffConstructionCodeHelp"></label></div><p class="muted construction-last-result" id="staffConstructionResult" aria-live="polite"></p></section></details>' : ''}
      ${["GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)) ? '<details class="staff-compact-dropdown"><summary>🔎 Personalized IP Inspection</summary><section class="card ip-inspection-card"><div><h3 hidden>🔎 Personalized IP Inspection</h3><p class="muted">Your rank: <b>'+esc(rankSystem.normalize(state.user?.rank))+'</b> · </p><div class="ip-access-profile" role="status">'+(rankSystem.normalize(state.user?.rank)==="GUARDIAN"?"⚔️ Instructor access · Email + approximate location only":rankSystem.normalize(state.user?.rank)==="COOWNER"?"👻 Co-owner access · IP and network details, without browser/device details":"🛠️ Developer access · Full recorded IP and network details")+'</div></div><form id="ipInspectionForm" class="ip-inspection-form"><input id="ipInspectionSearch" placeholder="Search an account by @username" maxlength="100" autocomplete="off"><button class="primary" type="submit">🔎 Inspect</button></form><div id="ipInspectionSuggestions" class="ip-inspection-suggestions" hidden></div><div id="ipInspectionResults"></div><details class="staff-compact-dropdown developer-network-security-dropdown" id="developerNetworkConsole"><summary>🛡️ Developer Network Security</summary><section class="card developer-network-console" style="margin-top:10px"><details><summary>🚫 IP Ban / Range Ban</summary><form id="devIpRuleForm" class="stack" style="margin-top:10px"><label>IP, wildcard, or IPv4 CIDR<input id="devIpRulePattern" maxlength="64" required placeholder="45.67.1.* or 45.67.0.0/16"></label><label>Reason<input id="devIpRuleReason" maxlength="240" placeholder="Spam / ban evasion"></label><button class="primary" type="submit">Add IP / range ban</button></form><div id="devIpRulesList" class="stack"></div></details><details><summary>🌐 VPN, country and region restrictions</summary><form id="devNetworkPolicyForm" class="stack" style="margin-top:10px"><label class="check-row"><input type="checkbox" id="devBlockVpn"> Automatically block detected VPN / proxy / Tor / hosting IPs</label><label>Allowed countries (leave blank to allow all)<textarea id="devAllowedCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked countries<textarea id="devBlockedCountries" rows="2" placeholder="COUNTRY CODE or country name"></textarea></label><label>Block VPN / proxy only from these countries<textarea id="devBlockedVpnCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked states / regions<textarea id="devBlockedRegions" rows="2" placeholder="MAHARASHTRA"></textarea></label><button class="primary" type="submit">Save network restrictions</button></form></details><details><summary>🧭 IP history timeline and risk signals</summary><form id="devNetworkAccountForm" class="toolbar" style="margin-top:10px"><input id="devNetworkAccountSearch" maxlength="80" placeholder="Search username"><button class="primary" type="submit">Inspect timeline</button></form><div id="devNetworkAccountResults"></div></details><details><summary>🗺️ One-click IP lookup</summary><form id="devIpLookupForm" class="toolbar" style="margin-top:10px"><input id="devIpLookupAddress" maxlength="64" required placeholder="Public IPv4 address"><button class="primary" type="submit">Look up IP</button></form><div id="devIpLookupResults"></div></details></section></details></section></details>' : ''}
      ${["ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(staffRank) ? '<details class="filter-words-details staff-applications-dropdown" id="staffApplicationsDropdown"><summary>📝 Staff Applications <span class="staff-app-count" id="staffApplicationCount">Loading…</span></summary><div class="staff-applications-content" id="staffApplicationsList"><p class="muted">Loading applications…</p></div></details>' : ''}
      ${["COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)) ? `<details class="filter-words-details system-notifications-dropdown" id="systemNotificationsDropdown">
        <summary>🔔 System Notification</summary>
        <div class="system-notifications-content">
          
          <form id="systemNotificationForm" class="system-notification-form">
            <label>Notification title<input id="systemNotificationTitle" maxlength="100" required placeholder="e.g. Scheduled maintenance"></label>
            <label>Recipients<select id="systemNotificationRank" required>
              <option value="ALL">All users</option><option value="MEMBER">Member</option><option value="VIP">VIP</option><option value="PREMIUM">Premium</option><option value="MOD">Moderator</option><option value="ADMIN">Admin</option><option value="SUPER_ADMIN">Super Admin</option><option value="ELITE">Elite</option><option value="COOWNER">CoOwner</option><option value="OWNER">Owner</option><option value="DEVELOPER">Developer</option>
            </select></label>
            <label>Send to<select id="systemNotificationRange" required><option value="EXACT">Selected rank only</option><option value="AND_ABOVE">Selected rank and above</option><option value="AND_BELOW">Selected rank and below</option></select></label>
            
            <label>Message<textarea id="systemNotificationMessage" maxlength="2000" rows="3" required placeholder="Write notification..."></textarea></label>
            <div class="toolbar"><button class="primary" id="sendSystemNotification" type="submit">📣 Send Notification</button><span id="systemNotificationStatus" class="muted" aria-live="polite"></span></div>
          </form>
        </div>
      </details>` : ''}
      <div class="grid2">
        <div class="card developer-statistics-card"><h3 hidden>Statistics</h3><p>Users: ${data.stats.users}<br>Online: ${data.stats.online}<br>Messages: ${data.stats.messages}<br>Open reports: ${data.stats.reportsOpen}</p></div>
        <div class="card filtered-words-card"><div class="filtered-words-head"><h3>Filtered Words</h3><button class="mini" onclick="addFilterWord()">＋ Add Word</button></div><details class="filter-words-details"><summary>Filter Words (${(filterWords.words||[]).length})</summary><div class="filter-word-list">${(filterWords.words||[]).map(w=>`<div class="filter-word-row"><span class="muted">${/^p\s*:/i.test(w)?'Restricted Media':(/^r\s*:/i.test(w)?'Auto Report':(/^u\s*:/i.test(w)?'Restricted Username':'Filter'))}</span> <code>${esc(w)}</code><button class="mini danger" onclick="deleteFilterWord(decodeURIComponent('${encodeURIComponent(w)}'))">×</button></div>`).join('')||'<span class="muted">No filter words configured.</span>'}</div></details></div>
      ${canUseAdminPanel ? `<details class="staff-compact-dropdown admin-activity-logs" id="adminActivityLogsDropdown">
        <summary>📋 Admin Logs</summary>
        <section class="card admin-activity-logs-card">
          
          <form id="systemAuditSearchForm" class="toolbar">
            <input id="systemAuditSearch" type="search" maxlength="100" placeholder="Search staff, action, target or details">
            <button class="mini primary" type="submit">Search</button>
            <button class="mini" type="button" id="showAllAuditRows">↻ Refresh all</button>
          </form>
          <div id="systemAuditRows" class="stack"><p class="muted">Loading admin activity logs…</p></div>
        </section>
      </details>` : ''}
      ${canUseAdminPanel ? `<details class="staff-compact-dropdown active-moderation-actions-dropdown" id="activeModerationActionsDropdown">
        <summary>🛡️ Active Moderation <span class="muted" id="activeModerationCount">${(data.activeActions||[]).length} active</span></summary>
        <section class="card active-moderation-actions-card">
          <p class="muted">Review accounts with active mutes, kicks, or bans. Actions are reversible here when your rank has permission.</p>
          <label>Filter active actions<select id="staffActionFilter"><option value="">All active actions</option><option value="MUTED">Muted</option><option value="KICKED">Kicked</option><option value="BANNED">Banned</option></select></label>
          <div id="activeActionUsers" class="stack"><p class="muted">Loading active actions…</p></div>
        </section>
      </details>` : ''}

      </div>

      
`;

    // Developer-only storage monitor; the server enforces access independently.
    const databaseUsageCard=mcGetById("developerDatabaseUsageCard");
    if(databaseUsageCard&&rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"").toLowerCase()==="maleficent"){
      const fmtBytes=value=>{const n=Math.max(0,Number(value)||0);if(!n)return "0 B";const units=["B","KB","MB","GB","TB"];let v=n,i=0;while(v>=1024&&i<units.length-1){v/=1024;i++;}return v.toFixed(i===0?0:2)+" "+units[i];};
      const refreshDatabaseUsage=async()=>{
        try{
          const usage=await api("/api/developer/database-usage");
          mcGetById("databaseUsageUsed").textContent=fmtBytes(usage.databaseBytes);
          mcGetById("databaseUsageTables").textContent=fmtBytes(usage.tableBytes);
          mcGetById("databaseUsageMedia").textContent=fmtBytes(usage.mediaBytes)+" · "+Number(usage.mediaCount||0)+" files";
          const limit=Number(usage.limitBytes||0);
          mcGetById("databaseUsageLimit").textContent=limit?fmtBytes(limit):"Not configured";
          const bar=mcGetById("databaseUsageBar");
          if(limit){const pct=Math.min(100,Math.max(0,Number(usage.databaseBytes||0)/limit*100));bar.style.width=pct.toFixed(1)+"%";bar.setAttribute("aria-valuenow",pct.toFixed(1));}
          else{bar.style.width="0%";bar.removeAttribute("aria-valuenow");}
          mcGetById("databaseUsageFootnote").textContent=limit?((Number(usage.remainingBytes||0)>0?fmtBytes(usage.remainingBytes)+" remaining · ":"")+"Usage "+(Number(usage.databaseBytes||0)/limit*100).toFixed(1)+"% · Updated "+new Date(usage.updatedAt).toLocaleTimeString()):"Live size is shown. Set DATABASE_STORAGE_LIMIT_BYTES to display quota and remaining capacity.";
        }catch(e){mcGetById("databaseUsageFootnote").textContent="Could not retrieve live storage metrics. "+(e?.message||"");}
      };
      void refreshDatabaseUsage();
      // The database-usage panel is no longer part of the Developer UI; don't keep a background polling timer for it.
    }

    // Put staff dashboard sections in the numbered order requested in the mobile screenshot.
    const staffRoot=mcGetById("staff");
    if(!["COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)))staffRoot?.querySelector("#systemNotificationsDropdown")?.remove();
    const developerNetworkConsole=mcGetById("developerNetworkConsole");
    if(developerNetworkConsole&&!(rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"")==="Maleficent"))developerNetworkConsole.remove();
    staffRoot?.querySelector("#staffFilterManagementDropdown")?.remove();
    const canManageGuidesAndFilters=["ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(staffRank);
    if(canManageGuidesAndFilters&&staffRoot){
      const clearedSection=staffRoot.querySelector(".cleared-room-evidence-card")?.closest("details");
      const filterDropdown=document.createElement("details");
      filterDropdown.id="staffFilterManagementDropdown";filterDropdown.className="staff-compact-dropdown filter-words-details";
      filterDropdown.innerHTML='<summary>🧩 Filter Management <span class="muted">— click to open</span></summary><div class="owner-filter-management-content" id="staffFilterManagement"></div>';
      if(clearedSection)staffRoot.insertBefore(filterDropdown,clearedSection);else staffRoot.append(filterDropdown);
      loadStaffFilterManagement();
    }
    const statsGrid=staffRoot?.querySelector(".grid2");
    const statsCard=statsGrid?.children[0], filterCard=statsGrid?.children[1];
    const orderedStaffSections=[
      [statsCard,"staff-order-1"],
      [staffRoot?.querySelector("#systemNotificationsDropdown"),"staff-order-2"],
      [staffRoot?.querySelector(".ip-inspection-card")?.closest("details"),"staff-order-3"],
      [filterCard,"staff-order-4"],
      [staffRoot?.querySelector("#staffFilterManagementDropdown"),"staff-order-6"],
      [staffRoot?.querySelector(".cleared-room-evidence-card")?.closest("details"),"staff-order-7"],
      [staffRoot?.querySelector(".under-construction-admin-card")?.closest("details"),"staff-order-8"],
      [staffRoot?.querySelector("#staffApplicationsDropdown"),"staff-order-9"],
      [staffRoot?.querySelector(".site-hard-refresh-card"),"staff-order-10"]
    ];
    orderedStaffSections.forEach(([node,cls])=>{if(node){node.classList.add(cls);staffRoot.appendChild(node);}});
    if(statsGrid&&!statsGrid.children.length)statsGrid.remove();
    mcGetById("hardRefreshSiteButton")?.addEventListener("click",hardRefreshSiteCache);
   mcGetById("siteRenewButton")?.addEventListener("click",renewSiteContent);
    if(['GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank))){
      mcGetById('refreshClearedRoomEvidence')?.addEventListener('click',()=>loadClearedRoomEvidence());
      mcGetById('clearedRoomEvidenceSearch')?.addEventListener('submit',e=>{e.preventDefault();loadClearedRoomEvidence(mcGetById('clearedRoomEvidenceQuery')?.value||'');});
      loadClearedRoomEvidence();
    }
    document.querySelectorAll("[data-assign-report]").forEach(button=>button.onclick=()=>assignReport(button.dataset.assignReport));
    await renderStaffApplications();
    mcGetById('systemNotificationForm')?.addEventListener('submit',async e=>{
      e.preventDefault();
      const button=mcGetById('sendSystemNotification'),status=mcGetById('systemNotificationStatus');
      const title=mcGetById('systemNotificationTitle')?.value.trim()||'';
      const message=mcGetById('systemNotificationMessage')?.value.trim()||'';
      const targetRank=mcGetById('systemNotificationRank')?.value||'ALL';
      const targetRange=mcGetById('systemNotificationRange')?.value||'EXACT';
      if(!title||!message){if(status)status.textContent='Enter a title and message.';return;}
      const rangeLabel=targetRank==='ALL'?'all users':(targetRank.replace(/_/g,' ')+(targetRange==='AND_ABOVE'?' and higher ranks':targetRange==='AND_BELOW'?' and lower ranks':''));
      if(!confirm('Send this notification to '+rangeLabel+'?'))return;
      button.disabled=true;if(status)status.textContent='Sending…';
      try{
        const result=await api('/api/staff/system-notifications',{method:'POST',body:JSON.stringify({title,message,targetRank,targetRange})});
        if(status)status.textContent='Sent to '+result.sent+' account'+(result.sent===1?'':'s')+'.';
        mcGetById('systemNotificationTitle').value='';mcGetById('systemNotificationMessage').value='';
        toast('System notification sent to '+result.sent+' account'+(result.sent===1?'':'s')+'.');
      }catch(err){if(status)status.textContent=err.message||'Could not send notification.';toast(err.message||'Could not send notification.');}
      finally{button.disabled=false;}
    });
    const ipSearch=mcGetById('ipInspectionSearch'), ipSuggestions=mcGetById('ipInspectionSuggestions');
    let ipSuggestTimer;
    ipSearch?.addEventListener('input',()=>{
      clearTimeout(ipSuggestTimer);
      const term=(ipSearch.value||'').trim().replace(/^@/,'');
      if(!ipSuggestions)return;
      if(!term){ipSuggestions.hidden=true;ipSuggestions.innerHTML='';return;}
      ipSuggestTimer=setTimeout(async()=>{
        try{
          const d=await api('/api/staff/ip-inspection/users?q='+encodeURIComponent(term));
          const users=d.users||[];
          ipSuggestions.innerHTML=users.length?users.map(u=>'<button type="button" class="ip-inspection-suggestion" data-ip-user="'+esc(u.username)+'"><b>@'+esc(u.username)+'</b><small>'+esc(u.email||'No email recorded')+'</small></button>').join(''):'<div class="muted ip-suggestion-empty">No matching accounts</div>';
          ipSuggestions.hidden=false;
        }catch(e){ipSuggestions.innerHTML='<div class="muted ip-suggestion-empty">'+esc(e.message||'Could not load accounts')+'</div>';ipSuggestions.hidden=false;}
      },180);
    });
    ipSuggestions?.addEventListener('click',e=>{const btn=e.target.closest('[data-ip-user]');if(!btn)return;ipSearch.value='@'+btn.dataset.ipUser;ipSuggestions.hidden=true;loadIpInspection(btn.dataset.ipUser);});
    ipSearch?.addEventListener('focus',()=>{if(ipSearch.value.trim())ipSearch.dispatchEvent(new Event('input'));});
    mcGetById('ipInspectionForm')?.addEventListener('submit',e=>{e.preventDefault();loadIpInspection((ipSearch?.value||'').trim().replace(/^@/,''));});

    const developerOnly=rankSystem.normalize(state.user?.rank)==="DEVELOPER";
    if(!developerOnly)mcGetById('developerNetworkConsole')?.remove();
    async function loadDeveloperNetworkConfig(){
      if(!developerOnly)return;
      try{
        const d=await api('/api/developer/network-security'),c=d.config||{};
        const list=mcGetById('devIpRulesList');
        if(list)list.innerHTML=(c.ipRules||[]).map(r=>'<div class="about-card"><b>'+esc(r.pattern)+'</b><small>'+esc(r.reason||'No reason')+'</small><button type="button" class="secondary" data-remove-ip-rule="'+esc(r.id)+'">Remove rule</button></div>').join('')||'<p class="muted">No IP/range bans configured.</p>';
        if(mcGetById('devBlockVpn'))mcGetById('devBlockVpn').checked=!!c.blockVpn;
        if(mcGetById('devAllowedCountries'))mcGetById('devAllowedCountries').value=(c.allowedCountries||[]).join(', ');
        if(mcGetById('devBlockedCountries'))mcGetById('devBlockedCountries').value=(c.blockedCountries||[]).join(', ');
        if(mcGetById('devBlockedRegions'))mcGetById('devBlockedRegions').value=(c.blockedRegions||[]).join(', ');
      }catch(e){const list=mcGetById('devIpRulesList');if(list)list.innerHTML='<p class="muted">'+esc(e.message||'Developer security settings unavailable')+'</p>';}
    }
    mcGetById('devIpRuleForm')?.addEventListener('submit',async e=>{
      e.preventDefault();
      try{await api('/api/developer/network-security/rules',{method:'POST',body:JSON.stringify({pattern:mcGetById('devIpRulePattern')?.value,reason:mcGetById('devIpRuleReason')?.value})});if(mcGetById('devIpRulePattern'))mcGetById('devIpRulePattern').value='';if(mcGetById('devIpRuleReason'))mcGetById('devIpRuleReason').value='';toast('IP/range rule added');await loadDeveloperNetworkConfig();}
      catch(err){toast(err.message||'Could not add IP rule');}
    });
    mcGetById('devIpRulesList')?.addEventListener('click',async e=>{
      const btn=e.target.closest('[data-remove-ip-rule]');if(!btn)return;
      try{await api('/api/developer/network-security/rules/'+encodeURIComponent(btn.dataset.removeIpRule),{method:'DELETE'});toast('IP/range rule removed');await loadDeveloperNetworkConfig();}catch(err){toast(err.message||'Could not remove IP rule');}
    });
    mcGetById('devNetworkPolicyForm')?.addEventListener('submit',async e=>{
      e.preventDefault();
      try{await api('/api/developer/network-security/policy',{method:'PUT',body:JSON.stringify({blockVpn:mcGetById('devBlockVpn')?.checked,allowedCountries:mcGetById('devAllowedCountries')?.value||'',blockedCountries:mcGetById('devBlockedCountries')?.value||'',blockedRegions:mcGetById('devBlockedRegions')?.value||''})});toast('Network restrictions saved');}
      catch(err){toast(err.message||'Could not save network restrictions');}
    });
    mcGetById('devNetworkAccountForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const out=mcGetById('devNetworkAccountResults');if(!out)return;
      out.innerHTML='<p class="muted">Loading IP history and risk signals…</p>';
      try{const d=await api('/api/developer/network-security/timeline?q='+encodeURIComponent(mcGetById('devNetworkAccountSearch')?.value||''));out.innerHTML='<div class="about-card"><h4>@'+esc(d.username)+' · Local risk score '+esc(d.riskScore)+'/100</h4><p>'+esc((d.riskSignals||[]).join(' · ')||'No heuristic risk signals detected')+'</p><p class="muted">'+esc(d.distinctIpCount)+' distinct IP addresses recorded. Device fingerprint registered: '+(d.deviceFingerprintRegistered?'Yes':'No')+'.</p><div class="ip-inspection-table-wrap"><table class="ip-inspection-table"><thead><tr><th>IP</th><th>Approx. location / ISP</th><th>Event</th><th>Time</th><th>Map</th></tr></thead><tbody>'+(d.events||[]).map(r=>{const n=r.network||{},ip=esc(r.ip_address||'Unavailable'),xy=String(n.coordinates||'').split(','),map=xy.length===2&&xy.every(v=>Number.isFinite(Number(v)))?'https://www.openstreetmap.org/?mlat='+encodeURIComponent(xy[0])+'&mlon='+encodeURIComponent(xy[1])+'#map=10/'+encodeURIComponent(xy[0])+'/'+encodeURIComponent(xy[1]):'';return '<tr><td><code>'+ip+'</code></td><td>'+esc([n.city,n.region,n.country,n.networkProvider].filter(Boolean).join(', ')||'Unavailable')+(n.vpnDetected?'<small>⚠ VPN/proxy signal</small>':'')+'</td><td>'+esc(r.event_type||'Unknown')+'</td><td>'+esc(r.recorded_at?fmt(new Date(r.recorded_at).getTime()):'Unknown')+'</td><td>'+(map?'<a href="'+esc(map)+'" target="_blank" rel="noopener">Open map</a>':'Unavailable')+'</td></tr>';}).join('')+'</tbody></table></div><p class="muted">'+esc(d.disclaimer||'IP location is approximate.')+'</p></div>';}
      catch(err){out.innerHTML='<p class="muted">'+esc(err.message||'Could not load timeline')+'</p>';}
    });
    mcGetById('devIpLookupForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const out=mcGetById('devIpLookupResults');if(!out)return;out.innerHTML='<p class="muted">Looking up network…</p>';
      try{const d=await api('/api/developer/network-security/lookup?ip='+encodeURIComponent(mcGetById('devIpLookupAddress')?.value||'')),n=d.network||{};out.innerHTML='<div class="about-card"><h4>'+esc(d.ip)+' · Local risk '+esc(d.riskScore)+'/100</h4><p>'+esc([n.city,n.region,n.country].filter(Boolean).join(', ')||'Location unavailable')+'</p><p>ISP / organization: '+esc(n.networkProvider||n.organization||'Unavailable')+' · ASN: '+esc(n.asn||'Unavailable')+'</p><p>Signals: '+esc((d.riskSignals||[]).join(', ')||'No local risk signals')+'</p>'+(d.mapUrl?'<p><a href="'+esc(d.mapUrl)+'" target="_blank" rel="noopener">🗺️ Open approximate map pin</a></p>':'<p class="muted">No map coordinates returned by the provider.</p>')+'<p class="muted">Provider results can be inaccurate. This is not a global blacklist lookup.</p></div>';}
      catch(err){out.innerHTML='<p class="muted">'+esc(err.message||'IP lookup failed')+'</p>';}
    });
    if(developerOnly)loadDeveloperNetworkConfig();

    if(rankSystem.normalize(state.user?.rank)==='DEVELOPER'&&String(state.user?.username||'')==='Maleficent'){
      loadDeveloperNetworkSecurity('',true);
      mcGetById('devIpRuleForm')?.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/developer/network-security/ip-rules',{method:'POST',body:JSON.stringify({pattern:mcGetById('devIpRulePattern').value.trim(),reason:mcGetById('devIpRuleReason').value.trim()})});mcGetById('devIpRulePattern').value='';mcGetById('devIpRuleReason').value='';toast('IP / range ban added.');await loadDeveloperNetworkSecurity();}catch(err){toast(err.message);}});
      mcGetById('devIpRulesList')?.addEventListener('click',async e=>{const btn=e.target.closest('[data-dev-delete-ip-rule]');if(!btn)return;try{await api('/api/developer/network-security/ip-rules/'+encodeURIComponent(btn.dataset.devDeleteIpRule),{method:'DELETE'});toast('IP / range ban removed.');await loadDeveloperNetworkSecurity();}catch(err){toast(err.message);}});
      mcGetById('devNetworkPolicyForm')?.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/developer/network-security',{method:'PUT',body:JSON.stringify({blockVpn:mcGetById('devBlockVpn').checked,allowedCountries:mcGetById('devAllowedCountries').value,blockedCountries:mcGetById('devBlockedCountries').value,blockedVpnCountries:mcGetById('devBlockedVpnCountries').value,blockedRegions:mcGetById('devBlockedRegions').value})});toast('Network restrictions saved.');await loadDeveloperNetworkSecurity('',true);}catch(err){toast(err.message);}});
      mcGetById('devNetworkAccountForm')?.addEventListener('submit',e=>{e.preventDefault();loadDeveloperNetworkSecurity((mcGetById('devNetworkAccountSearch').value||'').trim().replace(/^@/,''));});
      mcGetById('devIpLookupForm')?.addEventListener('submit',e=>{e.preventDefault();lookupDeveloperIp((mcGetById('devIpLookupAddress').value||'').trim());});
    }

    if(canUseAdminPanel){
      const auditTarget=mcGetById('systemAuditRows');
      const loadAdminActivityLogs=async(query='')=>{
        if(!auditTarget)return;
        auditTarget.innerHTML='<p class="muted">Loading admin activity logs…</p>';
        try{
          const d=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));
          auditTarget.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';
        }catch(error){auditTarget.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      const logsDropdown=mcGetById('adminActivityLogsDropdown');
      if(logsDropdown&&!logsDropdown.dataset.auditLoaded){
        logsDropdown.addEventListener('toggle',()=>{if(logsDropdown.open&&!logsDropdown.dataset.auditLoaded){logsDropdown.dataset.auditLoaded='1';loadAdminActivityLogs();}}, {once:false});
      }
    }
    mcGetById('refreshSystemCenter')?.addEventListener('click',()=>loadStaff());
    mcGetById('showAllAuditRows')?.addEventListener('click',async()=>{try{const d=await api('/api/staff/system-center/audit');const target=mcGetById('systemAuditRows');target.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events recorded.</p>';if(mcGetById('systemAuditSearch'))mcGetById('systemAuditSearch').value='';}catch(err){toast(err.message);}});
    mcGetById('staffAdminSearchForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const target=mcGetById('staffAdminUsers');target.innerHTML='<p class="muted">Searching…</p>';
      try{const d=await api('/api/staff/admin/users?q='+encodeURIComponent((mcGetById('staffAdminSearch').value||'').trim()));
      target.innerHTML=(d.users||[]).map(u=>`<div class="user-card system-admin-user" data-admin-user="${esc(u.id)}"><div style="flex:1;min-width:0"><b>${esc(u.displayName||u.username)}</b> @${esc(u.username)}<div class="muted">${esc(u.rank)} · ${u.online?'Online':'Offline'} ${u.banned?'· BANNED':''}</div></div><select class="system-admin-action"><option>WARN</option><option>MUTE</option><option>KICK</option><option>BAN</option></select><label class="system-admin-duration-label">Duration (min)<input class="system-admin-duration" type="number" min="1" max="10080" value="10" aria-label="Duration minutes"></label><input class="system-admin-reason" maxlength="240" placeholder="Reason"><button class="mini primary system-admin-apply">Apply</button></div>`).join('')||'<p class="muted">No matching accounts.</p>';
      target.querySelectorAll('[data-admin-user]').forEach(row=>{const select=row.querySelector('.system-admin-action'),input=row.querySelector('.system-admin-duration'),label=row.querySelector('.system-admin-duration-label');const sync=()=>{const needed=['MUTE','KICK'].includes(select.value);input.disabled=!needed;label.firstChild.nodeValue=needed?'Duration (min)':'No duration needed';};select.addEventListener('change',sync);sync();});
      target.querySelectorAll('.system-admin-apply').forEach(btn=>btn.onclick=async()=>{const row=btn.closest('[data-admin-user]'),action=row.querySelector('.system-admin-action').value,needsDuration=['MUTE','KICK'].includes(action),minutes=Number(row.querySelector('.system-admin-duration').value),reason=row.querySelector('.system-admin-reason').value.trim();if(!reason){toast('Enter a reason.');return;}if(needsDuration&&(!Number.isFinite(minutes)||minutes<1||minutes>10080)){toast('Duration must be 1–10080 minutes for mute/kick.');return;}btn.disabled=true;try{await api('/api/moderation/'+action,{method:'POST',body:JSON.stringify({userId:row.dataset.adminUser,minutes:needsDuration?minutes:0,reason})});toast(action+' applied.');await loadStaff();}catch(err){toast(err.message);btn.disabled=false;}});
      }catch(err){target.innerHTML='<p class="muted">'+esc(err.message)+'</p>';}
    });
    mcGetById('systemAuditSearchForm')?.addEventListener('submit',async e=>{e.preventDefault();const target=mcGetById('systemAuditRows');target.innerHTML='<p class="muted">Loading…</p>';try{const d=await api('/api/staff/system-center/audit?q='+encodeURIComponent((mcGetById('systemAuditSearch').value||'').trim()));target.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No matches.</p>';}catch(err){target.innerHTML='<p class="muted">'+esc(err.message)+'</p>';}});
    const renderActiveActions=()=>{
      const filter=mcGetById("staffActionFilter")?.value||"";
      const rows=(data.activeActions||[]).filter(x=>!filter||(filter==="BANNED"&&x.banned)||(filter==="MUTED"&&x.mutedUntil)||(filter==="KICKED"&&x.kickedUntil));
      const activeActionTarget=mcGetById("activeActionUsers");
      if(!activeActionTarget)return;
      const count=mcGetById("activeModerationCount");if(count)count.textContent=rows.length+" shown · "+(data.activeActions||[]).length+" active";
      activeActionTarget.innerHTML=rows.map(x=>{
        const states=[];
        if(x.banned)states.push("Banned");
        if(x.kickedUntil)states.push("Kicked until "+fmt(x.kickedUntil));
        if(x.mutedUntil)states.push("Muted until "+fmt(x.mutedUntil));
        const actions=[];
        if(x.banned)actions.push('<button class="mini danger" type="button" data-reverse-moderation="REVOKE_BAN" data-user-id="'+esc(x.id)+'">Unban</button>');
        if(x.kickedUntil)actions.push('<button class="mini" type="button" data-reverse-moderation="REVOKE_KICK" data-user-id="'+esc(x.id)+'">Unkick</button>');
        if(x.mutedUntil)actions.push('<button class="mini" type="button" data-reverse-moderation="UNMUTE" data-user-id="'+esc(x.id)+'">Unmute</button>');
        return '<div class="user-card active-moderation-user"><div style="flex:1;min-width:0"><b>'+esc(x.displayName||x.username)+'</b> @'+esc(x.username)+'<div class="muted">'+rank(x.rank)+' · '+states.join(' · ')+'</div><div class="muted">'+esc(x.reason||"")+'</div></div><div class="toolbar active-moderation-actions">'+actions.join("")+'<button class="mini" type="button" data-open-moderation-user="'+esc(x.id)+'">Profile</button></div></div>';
      }).join("")||'<p class="muted">No users currently have this action.</p>';
    };
    mcGetById("staffActionFilter")?.addEventListener("change",renderActiveActions);
    mcGetById("activeActionUsers")?.addEventListener("click",async e=>{
      const reverse=e.target.closest("[data-reverse-moderation]");
      const open=e.target.closest("[data-open-moderation-user]");
      if(open){openUser(open.dataset.openModerationUser);return;}
      if(!reverse)return;
      const action=reverse.dataset.reverseModeration,userId=reverse.dataset.userId;
      const actionLabel={REVOKE_BAN:"unban",REVOKE_KICK:"unkick",UNMUTE:"unmute"}[action]||action;
      if(!confirm("Apply "+actionLabel+" to this account?"))return;
      reverse.disabled=true;
      try{await api("/api/moderation/"+action,{method:"POST",body:JSON.stringify({userId,reason:"Removed from Active Moderation list"})});toast({REVOKE_BAN:"Account unbanned.",REVOKE_KICK:"Kick removed; account can rejoin.",UNMUTE:"Account unmuted."}[action]||"Moderation action reversed.");await loadStaff();}
      catch(err){toast(err.message||"Could not reverse moderation action.");reverse.disabled=false;}
    });
    renderActiveActions();
  }catch(e){toast(e.message)}
}

async function loadDeveloperNetworkSecurity(query='',populatePolicy=false){
  const root=mcGetById('developerNetworkConsole');
  if(!root||rankSystem.normalize(state.user?.rank)!=='DEVELOPER'||String(state.user?.username||'')!=='Maleficent')return;
  try{
    const url='/api/developer/network-security'+(query?'?q='+encodeURIComponent(query):'');
    const d=await api(url),cfg=d.config||{};
    if(populatePolicy){
      mcGetById('devBlockVpn').checked=!!cfg.blockVpn;
      mcGetById('devAllowedCountries').value=(cfg.allowedCountries||[]).join('\n');
      mcGetById('devBlockedCountries').value=(cfg.blockedCountries||[]).join('\n');
      mcGetById('devBlockedVpnCountries').value=(cfg.blockedVpnCountries||[]).join('\n');
      mcGetById('devBlockedRegions').value=(cfg.blockedRegions||[]).join('\n');
    }
    const rules=cfg.ipRules||[];
    mcGetById('devIpRulesList').innerHTML=rules.length?rules.map(rule=>'<div class="about-card" style="margin-top:8px"><div class="profile-info-row"><b><code>'+esc(rule.pattern)+'</code></b><button class="mini danger" type="button" data-dev-delete-ip-rule="'+esc(rule.id)+'">Remove</button></div><p class="muted">'+esc(rule.reason||'Blocked by Developer')+' · '+esc(rule.createdBy||'Developer')+'</p></div>').join(''):'<p class="muted">No IP or range bans configured.</p>';
    if(d.account){
      const risk=d.risk||{score:0,level:'Low',reasons:[]};
      const deviceRows=(d.deviceSignals||[]).map(item=>'<div class="profile-info-row"><b>'+esc(item.label)+'</b><span>'+esc(item.value)+'</span></div>').join('');
      const timeline=(d.timeline||[]).map(row=>{
        const n=row.network||{},coords=String(n.coordinates||''),hasCoords=/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(coords);
        const map=hasCoords?'<a href="https://www.openstreetmap.org/?mlat='+encodeURIComponent(coords.split(',')[0])+'&mlon='+encodeURIComponent(coords.split(',')[1])+'&zoom=10" target="_blank" rel="noopener">Open map pin</a>':'';
        return '<tr><td><code>'+esc(row.ip_address||'Unavailable')+'</code></td><td>'+esc([n.city,n.region,n.country].filter(Boolean).join(', ')||'Unavailable')+(map?'<small>'+map+'</small>':'')+'</td><td>'+esc([n.networkProvider,n.asn].filter(Boolean).join(' · ')||'Unavailable')+'</td><td>'+esc(n.vpnDetected?((n.vpnSignals||[]).join(', ')||'Possible VPN / proxy'):'No VPN signal')+'</td><td>'+esc(row.event_type||'event')+'<small>'+esc(row.recorded_at?fmt(new Date(row.recorded_at).getTime()):'Unknown')+'</small></td></tr>';
      }).join('');
      mcGetById('devNetworkAccountResults').innerHTML='<div class="about-card" style="margin-top:10px"><div class="profile-info-row"><b>@'+esc(d.account.username)+'</b><span>Registered '+esc(d.account.registeredAt?fmt(new Date(d.account.registeredAt).getTime()):'Unknown')+'</span></div><div class="profile-info-row"><b>Local IP risk score</b><span>'+esc(risk.score)+'/100 · '+esc(risk.level)+'</span></div><p class="muted">'+esc((risk.reasons||[]).join(' · ')||'No strong local risk signals found.')+'</p><p class="muted">'+esc(d.disclaimer||'Local signals only; not a global reputation feed.')+'</p><h4>Device + IP correlation</h4>'+deviceRows+'</div><div class="ip-inspection-table-wrap" style="margin-top:10px"><table class="ip-inspection-table"><thead><tr><th>IP / time</th><th>Approximate location</th><th>ISP / ASN</th><th>VPN signal</th><th>Event</th></tr></thead><tbody>'+timeline+'</tbody></table></div>'+(timeline?'':'<p class="muted">No IP history is recorded for this account yet.</p>');
    }else if(query){
      mcGetById('devNetworkAccountResults').innerHTML='<p class="muted">No matching account was found.</p>';
    }
  }catch(e){const target=mcGetById('devNetworkAccountResults');if(target)target.innerHTML='<p class="muted">'+esc(e.message||'Could not load Developer network security data.')+'</p>';toast(e.message||'Developer network security load failed.');}
}
async function lookupDeveloperIp(ip){
  const out=mcGetById('devIpLookupResults');if(!out)return;
  out.innerHTML='<p class="muted">Looking up network details…</p>';
  try{
    const d=await api('/api/developer/network-security/lookup?ip='+encodeURIComponent(ip));
    const n=d.network||{};
    out.innerHTML='<div class="about-card" style="margin-top:10px"><div class="profile-info-row"><b>'+esc(d.ip)+'</b><span>'+esc(n.lookupStatus||'Unavailable')+'</span></div><p><b>Approximate location:</b> '+esc([n.city,n.region,n.country].filter(Boolean).join(', ')||'Unavailable')+'</p><p><b>ISP / ASN:</b> '+esc([n.networkProvider,n.asn,n.organization].filter(Boolean).join(' · ')||'Unavailable')+'</p><p><b>VPN / proxy:</b> '+esc(n.vpnDetected?((n.vpnSignals||[]).join(', ')||'Possible VPN / proxy'):'No provider signal')+'</p>'+(d.mapUrl?'<p><a href="'+esc(d.mapUrl)+'" target="_blank" rel="noopener">Open approximate map pin</a></p>':'<p class="muted">No map coordinates were returned for this IP.</p>')+'</div>';
  }catch(e){out.innerHTML='<p class="muted">'+esc(e.message||'IP lookup failed.')+'</p>';}
}

async function loadIpInspection(query=''){
  const results=mcGetById('ipInspectionResults'); if(!results)return;
  results.innerHTML='<p class="muted">Loading IP history and approximate network details…</p>';
  try{
    const d=await api('/api/staff/ip-inspection?q='+encodeURIComponent(query));
    const rows=d.records||[], matches=d.sameIpAccounts||[], viewerRank=rankSystem.normalize(state.user?.rank);
    if(!rows.length){results.innerHTML='<p class="muted">No accounts matched that search, or your rank cannot inspect those accounts.</p>';return;}
    const rowHtml=rows.map(r=>{
      const n=r.network||{};
      const location=[n.city,n.region,n.country].filter(Boolean).join(', ');
      if(viewerRank==='GUARDIAN')return '<tr><td><b>@'+esc(r.username||'Unknown')+'</b></td><td>'+esc(r.email||'No email recorded')+'</td><td>'+esc(location||'Unavailable')+'</td></tr>';
      const network=[n.networkProvider,n.asn,n.organization&&n.organization!==n.networkProvider?n.organization:''].filter(Boolean).join(' · ');
      const technical=[n.timezone?'TZ: '+n.timezone:'',n.coordinates?'Approx. coordinates: '+n.coordinates:'',n.hostname?'Host: '+n.hostname:'',viewerRank==='OWNER'||viewerRank==='DEVELOPER'?(n.postalCode?'Pincode: '+n.postalCode:''):''].filter(Boolean).join(' · ');
      return '<tr><td><b>@'+esc(r.username||'Unknown')+'</b><small>'+esc(r.email||'No email recorded')+'</small><small>Registered: '+(r.registered_at?fmt(new Date(r.registered_at).getTime()):'Unknown')+'</small></td><td><code>'+esc(r.ip_address||'Unavailable')+'</code></td><td>'+esc(location||'Unavailable')+(n.networkType?'<small>'+esc(n.networkType)+'</small>':'')+'</td><td>'+esc(network||'Unavailable')+'</td><td>'+esc(technical||'Unavailable')+'</td><td><span class="ip-lookup-status">'+esc(n.lookupStatus||'Unavailable')+'</span>'+(n.lookupSource?'<small>Source: '+esc(n.lookupSource)+'</small>':'')+'</td><td>'+esc(r.event_type||'No event')+'<small>'+(r.recorded_at?fmt(new Date(r.recorded_at).getTime()):'No IP event recorded')+'</small></td>'+(viewerRank==='OWNER'||viewerRank==='DEVELOPER'?'<td class="ip-user-agent">'+esc(r.user_agent||'Unavailable')+'</td><td>'+esc(r.login_status||'Unknown')+'</td>':'')+'</tr>';
    }).join('');
    const matchRows=matches.map(r=>{
      const n=r.network||{};
      return '<tr><td><b>@'+esc(r.username||'Unknown')+'</b><small>'+esc(r.email||'No email recorded')+'</small><small>Registered: '+(r.created_at?fmt(new Date(r.created_at).getTime()):'Unknown')+'</small></td><td><code>'+esc(r.ip_address||'Unavailable')+'</code></td><td>'+esc([n.city,n.region,n.country].filter(Boolean).join(', ')||'Unavailable')+'</td><td>'+esc([n.networkProvider,n.asn,n.organization&&n.organization!==n.networkProvider?n.organization:''].filter(Boolean).join(' · ')||'Unavailable')+'</td><td>'+esc(r.event_type||'login')+'<small>'+(r.recorded_at?fmt(new Date(r.recorded_at).getTime()):'Unknown')+'</small></td></tr>';
    }).join('');
    const sameIpSection='<section class="about-card" style="margin-top:16px"><h3>🔗 Accounts with matching IP addresses ('+matches.length+')</h3><p class="muted">Accounts below have at least one recorded IP address matching an account in the search results. A shared IP can be caused by shared Wi-Fi, schools, workplaces, mobile carriers or VPNs; it does not prove the same person owns the accounts.</p>'+(matches.length?'<div class="ip-inspection-table-wrap"><table class="ip-inspection-table"><thead><tr><th>Matching account</th><th>Matching IP</th><th>Approx. location</th><th>ISP / ASN</th><th>Event / time</th></tr></thead><tbody>'+matchRows+'</tbody></table></div>':'<p class="muted">No other accounts with matching recorded IP addresses were found.</p>')+'</section>';
    const vpnUsers=d.vpnAccounts||[];
    const vpnSection='<section class="about-card vpn-using-section" style="margin-top:16px"><h3>🛡️ VPN using ('+vpnUsers.length+')</h3><p class="muted">Accounts with VPN/proxy provider flags or network-name signals in the IP history currently shown. Detection is approximate: some VPNs will not be detected, and hosting networks can be false positives.</p>'+(vpnUsers.length?'<div class="ip-inspection-table-wrap"><table class="ip-inspection-table"><thead><tr><th>Account</th><th>Rank</th><th>Network / country</th><th>Detection signal</th><th>Event / time</th></tr></thead><tbody>'+vpnUsers.map(u=>'<tr><td><b>@'+esc(u.username)+'</b></td><td>'+esc(u.rank||'Unknown')+'</td><td>'+esc([u.networkProvider,u.country].filter(Boolean).join(' · ')||'Unavailable')+'</td><td>'+esc((u.signals||[]).join(', ')||u.method||'Possible VPN / proxy')+'</td><td>'+esc(u.event_type||'Unknown')+'<small>'+(u.recorded_at?fmt(new Date(u.recorded_at).getTime()):'Unknown')+'</small></td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No VPN/proxy signals were detected in the IP records loaded for this search.</p>')+'</section>';
    const instructor=viewerRank==='GUARDIAN', owner=viewerRank==='OWNER'||viewerRank==='DEVELOPER';
    const tableHead=instructor?'<tr><th>Account</th><th>Email</th><th>Approximate location</th></tr>':'<tr><th>Account / email</th><th>IP address</th><th>Approx. location</th><th>ISP / ASN / organization</th><th>Timezone / coordinates / host</th><th>Lookup status</th><th>Event / time</th>'+(owner?'<th>Browser</th><th>Login status</th>':'')+'</tr>';
    results.innerHTML=(instructor?'':sameIpSection+vpnSection)+'<div class="ip-inspection-table-wrap" style="margin-top:16px"><table class="ip-inspection-table"><thead>'+tableHead+'</thead><tbody>'+rowHtml+'</tbody></table></div><p class="muted">'+esc(d.geolocationNote||'IP location is approximate and may be unavailable.')+'</p>';
  }catch(e){results.innerHTML='<p class="muted">'+esc(e.message||'Could not load IP history.')+'</p>';}
}
async function showIpInsights(user){
  modal('<div class="about-card"><h2>🔎 Account insights</h2><p class="muted">Loading shared-IP matches and identity history…</p></div>');
  try{
    const d=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/ip-insights');
    const fmtDate=value=>value?fmt(new Date(value).getTime()):'Unknown';
    const identityEntries=account=>{
      const entries=[];
      (account?.usernameHistory||[]).forEach(h=>{
        const from=String(h.from||h.username||'').replace(/^@/,'').trim(),to=String(h.to||'').replace(/^@/,'').trim();
        if(!from||!to||from.toLowerCase()===to.toLowerCase())return;
        entries.push({type:'Username',from:'@'+from,to:'@'+to,time:Number(h.time||h.changedAt||0),changedBy:h.changedBy||''});
      });
      const dh=Array.isArray(account?.displayNameHistory)?account.displayNameHistory:[];
      dh.forEach((h,index)=>{
        const from=String(h.from??dh[index-1]?.value??'').trim();
        const to=String(h.to??h.value??h.displayName??'').trim();
        if(!to||from&&from===to)return;
        entries.push({type:'Display Name',from:from||'Previous name',to,time:Number(h.time||h.changedAt||0),changedBy:''});
      });
      entries.sort((x,y)=>(y.time||0)-(x.time||0));
      return entries;
    };
    const identityHtml=account=>{
      const entries=identityEntries(account);
      return entries.length?entries.map(h=>'<div class="profile-info-row"><div><b>'+esc(h.type)+'</b><div style="margin-top:4px">'+esc(h.from)+' → '+esc(h.to)+'</div></div><span>'+esc(fmtDate(h.time))+(h.changedBy?' · changed by @'+esc(h.changedBy):'')+'</span></div>').join(''):'<p class="muted">No identity changes recorded.</p>';
    };
    const matches=d.matches||[];
    const matchHtml=matches.length?matches.map(m=>{
      const names=identityHtml(m);
      return '<div class="about-card" style="margin-top:10px"><div class="profile-info-row"><b>👤 @'+esc(m.username)+'</b><span>Registered '+esc(fmtDate(m.registeredAt))+'</span></div><div class="profile-info-row"><b>Shared-IP events</b><span>'+esc(m.sharedIpEvents)+'</span></div><h4 style="margin-top:10px">📜 Previous identity history</h4>'+names+'</div>';
    }).join(''):'<p class="muted">No other accounts with a matching recorded IP were found.</p>';
    modal('<div class="profile-drawer"><h2>🔎 View insights · @'+esc(d.user?.username||user.username)+'</h2><div class="about-card"><div class="profile-info-row"><b>📅 Registration date</b><span>'+esc(fmtDate(d.user?.registeredAt))+'</span></div><h3>📜 Previous identity history</h3>'+identityHtml(d.user)+'</div><h3 style="margin-top:16px">🔗 Accounts with matching IP ('+matches.length+')</h3>'+matchHtml+'<div class="toolbar"><button class="primary" id="closeIpInsights">Close</button></div></div>');
    mcGetById('closeIpInsights')?.addEventListener('click',closeModal);
  }catch(e){modal('<div class="about-card"><h2>🔎 Account insights</h2><p class="muted">'+esc(e.message||'Could not load insights.')+'</p><button class="primary" id="closeIpInsightsError">Close</button></div>');mcGetById('closeIpInsightsError')?.addEventListener('click',closeModal);}
}
function findUserName(id){
  return state.allUsers?.find(u=>u.id===id)?.username || (id?String(id).slice(0,12):'Unknown');
}
function logDetails(log){
  if(!log?.meta) return '';
  if(log.action==='MESSAGE_DELETE') return log.meta.text||log.meta.deletedSnapshot?.text||'';
  if(log.action==='NEWS_DELETE') return log.meta.title||'';
  if(log.action==='FEATURE_PERMISSION_CHANGE') return `${log.meta.rank||''}`;
  return typeof log.meta==='string'?log.meta:JSON.stringify(log.meta);
}

async function deleteReportedMessage(id){
  if(!confirm('Delete the reported message?')) return;
  try{await api(`/api/messages/${encodeURIComponent(id)}`,{method:'DELETE'});toast('Reported message deleted.');await loadStaff();}catch(e){toast(e.message)}}

async function addFilterWord() {
  const word =
    prompt(
      "Word or phrase to auto-filter:"
    );

  if (!word) return;

  try {
    await api(
      "/api/staff/filter-word",
      {
        method: "POST",
        body: JSON.stringify({ word })
      }
    );

    toast("Filter word added.");

    await loadStaff();
  } catch (error) {
    toast(error.message);
  }
}

async function deleteFilterWord(word){
  if(!confirm(`Delete filter word "${word}"?`)) return;
  try{await api('/api/staff/filter-word',{method:'DELETE',body:JSON.stringify({word})});toast('Filter word deleted.');await loadStaff();}catch(e){toast(e.message)}}

async function viewPrivateMessageReport(id){
  try{
    const data=await api("/api/staff/reports/"+encodeURIComponent(id)+"/private-messages");
    const messages=Array.isArray(data.messages)?data.messages:[],report=data.report||{};
    const messageText=m=>m.text||m.message||m.content||m.body||m.messageText||"Message content unavailable";
    const senderName=m=>m.senderUsername||m.sender_username||m.username||m.senderName||(String(m.senderId||m.sender_id||m.from||"")===String(report.reportedUserId)?report.reportedUserUsername:String(m.senderId||m.sender_id||m.from||"")===String(report.conversationUserId)?report.conversationUsername:"")||m.sender||"Conversation participant";
    const stamp=m=>{const v=m.time||m.createdAt||m.created_at;return v?fmt(v):"Time not recorded";};
    const rows=[...messages].sort((a,b)=>Number(a.time||a.createdAt||a.created_at||0)-Number(b.time||b.createdAt||b.created_at||0)).map(m=>'<article class="private-report-message"><div><b>@'+esc(senderName(m)) + '</b><time>'+esc(stamp(m))+'</time></div><p>'+esc(messageText(m))+'</p>'+(m.attachment&&m.attachment.url?'<a href="'+esc(m.attachment.url)+'" target="_blank" rel="noopener">Open attachment</a>':'')+'</article>').join("");
    modal('<div class="private-report-modal"><div class="section-title"><div><h2>🔒 Reported private-message evidence</h2><p class="muted">Evidence attached to this report.</p></div></div><div class="private-report-meta"><div><small>Reported by</small><b>@'+esc(report.reporterUsername||"Unknown")+'</b></div><div><small>Reported account</small><b>@'+esc(report.reportedUserUsername||"Unknown")+'</b></div><div><small>Reason</small><b>'+esc(report.reason||"No reason supplied")+'</b></div></div><div class="private-report-transcript">'+(rows||'<p class="muted">No message snapshots were saved with this report.</p>')+'</div></div>');
  }catch(e){toast(e.message||"Could not load private-message evidence.");}
}
async function resolveReport(id) {
  const resolutionNote=prompt("Add a resolution note (optional):","Reviewed by staff.");
  if(resolutionNote===null)return;
  try {
    await api(`/api/staff/reports/${encodeURIComponent(id)}/resolve`,{method:"POST",body:JSON.stringify({status:"RESOLVED",resolutionNote})});
    toast("Report resolved and note saved.");
    if(state.view==="management") await loadStaff();
    const box=mcGetById("reportDropdown");
    if(box&&!box.classList.contains("hidden")) await toggleReportDropdown(true);
    await loadNotifications();
  } catch (error) { toast(error.message); }
}
async function dismissReport(id){if(!confirm("Dismiss this report without taking action against the user?"))return;try{await api(`/api/staff/reports/${encodeURIComponent(id)}/resolve`,{method:"POST",body:JSON.stringify({status:"DISMISSED",resolutionNote:"Dismissed by staff."})});toast("Report dismissed.");if(state.view==="management")await loadStaff();}catch(error){toast(error.message||"Could not dismiss report.");}}
async function assignReport(id){
  const username=prompt("Enter the username of the site staff member to assign this report to (you can include @):");
  if(!username)return;
  try{
    await api(`/api/staff/reports/${encodeURIComponent(id)}/assign`,{method:"POST",body:JSON.stringify({username:username.trim().replace(/^@/,"")})});
    toast("Report assigned.");
    if(state.view==="management")await loadStaff();
  }catch(error){toast(error.message||"Could not assign report.");}
}

async function showUserActionHistory(userId){
  try{
    const r=await api('/api/users/'+encodeURIComponent(userId)+'/action-history');
    const entries=r.history||[];
    const rows=entries.map(h=>'<div class="card user-history-entry"><div class="user-history-entry-copy"><b>'+esc(h.action)+'</b> · '+esc(h.actorUsername||h.actor||'SYSTEM')+'<br><small>'+fmt(h.time)+(h.expiresAt?' · expires '+fmt(h.expiresAt):'')+'</small><br>'+esc(h.reason||'No reason recorded')+'</div><button class="mini danger" type="button" onclick="deleteUserActionHistory(\''+esc(userId)+'\',\''+esc(h.id)+'\')">Delete</button></div>').join('');
    modal('<div class="user-history-modal"><h2>📜 User history</h2><div class="toolbar"><button class="mini danger" type="button" onclick="clearUserActionHistory(\''+esc(userId)+'\')">🧹 Clear History</button></div><p class="muted">Delete removes one selected action. Clear History removes this user’s staff-action history only.</p><div class="stack user-history-entries">'+(rows||'<p class="muted">No user history recorded.</p>')+'</div></div>');
  }catch(e){toast(e.message)}
}
async function deleteUserActionHistory(userId,actionId){
  if(!confirm('Delete this specific history action?'))return;
  try{await api('/api/users/'+encodeURIComponent(userId)+'/action-history/'+encodeURIComponent(actionId),{method:'DELETE'});toast('History action deleted.');await showUserActionHistory(userId)}catch(e){toast(e.message)}
}
async function clearUserActionHistory(userId){
  if(!confirm('Clear all staff-action history for this user? This will not delete their account or chat messages.'))return;
  try{const r=await api('/api/users/'+encodeURIComponent(userId)+'/action-history/clear',{method:'POST'});toast('Cleared '+Number(r.removed||0)+' history action(s).');await showUserActionHistory(userId)}catch(e){toast(e.message)}
}
/* ---------------- OWNER ---------------- */


function isOwnerExempt(){
  // The server is authoritative for permission checks. Do not hard-code the owner username here:
  // OWNER_USERNAME may be configured differently in Render, which otherwise disables the UI toggle.
  const r=rankSystem.normalize(state.user?.rank);
  return r==="DEVELOPER"||r==="OWNER";
}
function hideConstructionPanel(){
  if(constructionTimer)clearTimeout(constructionTimer);
  constructionTimer=null;
  document.getElementById("underConstructionOverlay")?.remove();
}
function showConstructionPanel(until,message=""){
  if(isOwnerExempt()){hideConstructionPanel();return;}
  let panel=document.getElementById("underConstructionOverlay");
  if(!panel){
    panel=document.createElement("div");
    panel.id="underConstructionOverlay";
    panel.className="under-construction-overlay";
    document.body.appendChild(panel);
    panel.innerHTML='<div class="under-construction-card"><div class="under-construction-icon">🚧</div><h1>THE SITE IS UNDER CONSTRUCTION</h1><p>We’ll be back when the work is complete.</p><div id="constructionManualMessage" class="construction-manual-message hidden" role="status"></div><form id="constructionShutdownForm" class="construction-owner-login"><h2>Reopen Maleficent Chat</h2><label for="constructionShutdownCode">Shutdown code</label><input id="constructionShutdownCode" name="code" type="password" autocomplete="current-password" required minlength="4" maxlength="128" placeholder="Enter your shutdown code"><button type="submit" id="constructionShutdownSubmit">Turn OFF maintenance</button><p id="constructionLoginMessage" role="status" aria-live="polite">Enter the code saved when maintenance was enabled.</p></form></div>';
    const form=panel.querySelector("#constructionShutdownForm");
    form?.addEventListener("submit",async event=>{
      event.preventDefault();
      const button=panel.querySelector("#constructionShutdownSubmit");
      const message=panel.querySelector("#constructionLoginMessage");
      const code=String(panel.querySelector("#constructionShutdownCode")?.value||"");
      if(button)button.disabled=true;
      if(message)message.textContent="Verifying shutdown code…";
      try{
        const result=await api("/api/under-construction/disable",{method:"POST",body:JSON.stringify({code})});
        if(result.enabled===false){
          if(message)message.textContent="Maintenance disabled. Reopening the site…";
          hideConstructionPanel();
          window.location.reload();
        }
      }catch(error){
        if(message)message.textContent=error?.message||"Could not disable maintenance.";
      }finally{
        if(button)button.disabled=false;
      }
    });
  }
  const manualMessage=panel.querySelector("#constructionManualMessage");
  const cleanMessage=String(message||"").trim();
  if(manualMessage){manualMessage.textContent=cleanMessage;manualMessage.classList.toggle("hidden",!cleanMessage);}
  if(constructionTimer){clearTimeout(constructionTimer);constructionTimer=null;}
  panel.classList.remove("hidden");
}
async function checkUnderConstruction(){
  try{
    const status=await api("/api/under-construction/status");
    // A status poll can finish after a switch write began; never let it overwrite
    // the more recent state while the save is still in progress.
    if(constructionWriteInFlight)return;
    const configured=Boolean(status.configuredEnabled??status.enabled);
    if(status.enabled&&!status.exempt)showConstructionPanel(status.until,status.message||"");
    else hideConstructionPanel();
    const toggle=mcGetById("staffUnderConstructionToggle");
    if(toggle&&isOwnerExempt()){
      toggle.checked=configured;
      toggle.setAttribute("aria-checked",configured?"true":"false");
    }
    const label=mcGetById("staffConstructionStatus");
    if(label){
      label.textContent=configured?"ON · Maintenance enabled":"OFF · Site open";
      label.classList.toggle("is-on",configured);
    }
    const codeInput=mcGetById("staffConstructionCode");
    const codeLabel=mcGetById("staffConstructionCodeLabel");
    const codeHelp=mcGetById("staffConstructionCodeHelp");
    if(codeInput){
      codeInput.placeholder=configured?"Enter the code to switch OFF":"Create a code to switch ON";
      codeInput.autocomplete=configured?"current-password":"new-password";
    }
    if(codeLabel)codeLabel.firstChild.textContent=configured?"Code required to turn OFF":"Create shutdown code";
    if(codeHelp)codeHelp.textContent=configured?"Enter the exact code used when you enabled maintenance mode.":"Use 4–128 characters. You will need this exact code to turn maintenance mode OFF.";
    const result=mcGetById("staffConstructionResult");
    if(result)result.textContent="Server status verified: "+(configured?"ON · regular users are blocked; shutdown code required":"OFF · site is open")+" · "+new Date().toLocaleTimeString();
  }catch(error){
    console.warn("Under Construction status check failed:",error?.message||error);
    const label=mcGetById("staffConstructionStatus");if(label)label.textContent="Status unavailable";
    const result=mcGetById("staffConstructionResult");if(result)result.textContent="Could not read the saved status: "+(error?.message||"Unknown server error");
  }
}
async function toggleUnderConstruction(requestedEnabled){
  if(constructionWriteInFlight)return;
  const toggle=mcGetById("staffUnderConstructionToggle");
  const codeInput=mcGetById("staffConstructionCode");
  const enabled=Boolean(requestedEnabled);
  const code=String(codeInput?.value||"");
  const manualMessage=String(mcGetById("staffConstructionMessage")?.value||"").trim();
  if(code.length<1 || (enabled&&code.length<4) || code.length>128){
    if(toggle)toggle.checked=!enabled;
    if(toggle)toggle.setAttribute("aria-checked",enabled?"false":"true");
    toast(enabled?"Create a shutdown code with at least 4 characters first.":"Enter the shutdown code before switching maintenance OFF.");
    codeInput?.focus();
    return;
  }
  constructionWriteInFlight=true;
  if(toggle)toggle.disabled=true;
  if(codeInput)codeInput.disabled=true;
  try{
    const result=await api("/api/staff/under-construction",{method:"POST",body:JSON.stringify({enabled,code,message:manualMessage})});
    const active=Boolean(result.enabled);
    if(toggle){toggle.checked=active;toggle.setAttribute("aria-checked",active?"true":"false");}
    if(codeInput&&!result.codeConfigured)codeInput.value="";
    const resultLabel=mcGetById("staffConstructionResult");
    if(resultLabel)resultLabel.textContent=result.codeConfigured?"Legacy maintenance session secured. The code is ready; switch OFF again to confirm it.":active?"Server saved ON. A shutdown code is now required to turn it OFF. Verifying the persisted setting…":"Server saved OFF after code verification. Verifying the persisted setting…";
    const statusLabel=mcGetById("staffConstructionStatus");
    if(statusLabel){
      statusLabel.textContent=active?"ON · Maintenance enabled":"OFF · Site open";
      statusLabel.classList.toggle("is-on",active);
    }
    toast(result.codeConfigured?"Shutdown code saved. Toggle OFF again to finish.":active?"Under Construction enabled. Save your code securely; it is not displayed again.":"Shutdown code accepted. Under Construction disabled.");
  }catch(e){
    if(toggle)toggle.checked=!enabled;
    if(toggle)toggle.setAttribute("aria-checked",enabled?"false":"true");
    const resultLabel=mcGetById("staffConstructionResult");
    if(resultLabel)resultLabel.textContent="Save failed: "+(e.message||"Unknown server error");
    toast(e.message||"Could not change Under Construction mode.");
  }finally{
    constructionWriteInFlight=false;
    if(toggle)toggle.disabled=false;
    if(codeInput)codeInput.disabled=false;
    await checkUnderConstruction();
  }
}


async function loadGuide(){
  const host=mcGetById("guideContent");if(!host)return;
  host.innerHTML='<div class="card"><p class="muted">Loading your rank guide…</p></div>';
  try{
    const data=await api("/api/guide");
    const entries=Array.isArray(data.guides)?data.guides:[];
    host.innerHTML='<div class="card guide-intro"><h3>'+esc(rankIcon[state.user?.rank]||"📘")+' '+esc(state.user?.rank||"MEMBER")+' Guide</h3><p class="muted">Guidance published for your current rank.</p></div>'+
      (entries.length?entries.map(item=>'<article class="card guide-entry"><h3>'+esc(item.title||"Guide")+'</h3><div class="guide-entry-content">'+esc(item.content||"").replace(/\n/g,"<br>")+'</div></article>').join(""):'<div class="card"><p class="muted">No guide content has been published for your rank yet.</p></div>');
  }catch(e){host.innerHTML='<div class="card"><p class="muted">Could not load the guide: '+esc(e.message||"Request failed")+'</p></div>';}
}

async function loadCommunityRules(){
 const host=mcGetById('communityRules');if(!host)return;
 const owner=['GUARDIAN','ELITE','COOWNER','OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank));
 try{
  const data=await api('/api/community-rules');let rules=(data.rules||[]).map(r=>({id:String(r.id),text:String(r.text||'')}));
  let editMode=false;const editing=new Set();const drafts=new Map();
  const render=()=>{
   const toolbar=owner?'<div class="community-rules-toolbar"><div><b>📜 Community Rules</b><p class="muted">Keep the published rules clear and easy to read.</p></div><div class="toolbar"><button type="button" class="mini '+(editMode?'':'primary')+'" id="toggleCommunityRuleEdit">'+(editMode?'✕ Done editing':'✏️ Edit rules')+'</button>'+(editMode?'<button type="button" class="mini primary" id="addCommunityRule">＋ Add rule</button>':'')+'</div></div>':'';
   const cards=rules.map((r,i)=>{const isEditing=editMode&&editing.has(r.id),text=isEditing?(drafts.get(r.id)??r.text):r.text;return '<article class="community-rule-card"><div class="community-rule-head"><h3>MC RULE '+(i+1)+'</h3>'+(editMode?'<div class="toolbar">'+(isEditing?'<button type="button" class="mini primary" data-save-rule="'+esc(r.id)+'">Save</button><button type="button" class="mini" data-cancel-rule="'+esc(r.id)+'">Cancel</button>':'<button type="button" class="mini" data-edit-rule="'+esc(r.id)+'">✏️ Edit</button>')+'<button type="button" class="mini danger" data-remove-rule="'+esc(r.id)+'">Remove</button></div>':'')+'</div>'+(isEditing?'<textarea rows="4" maxlength="2000" data-community-rule="'+esc(r.id)+'" placeholder="Write the rule…">'+esc(text)+'</textarea>':'<p class="community-rule-text">'+(r.text.trim()?esc(r.text):'<span class="muted">This rule is empty. Use Edit rules to add its text.</span>')+'</p>')+'</article>';}).join('');
   host.innerHTML=toolbar+(cards||'<div class="card"><p class="muted">No community rules have been published yet.</p>'+(owner?'<button type="button" class="primary" id="addCommunityRule">＋ Add the first rule</button>':'')+'</div>');
   if(!owner)return;
   mcGetById('toggleCommunityRuleEdit')?.addEventListener('click',()=>{editMode=!editMode;editing.clear();drafts.clear();render();});
   mcGetById('addCommunityRule')?.addEventListener('click',()=>{const id='draft-'+Date.now()+'-'+Math.random().toString(36).slice(2);rules.push({id,text:''});editMode=true;editing.add(id);drafts.set(id,'');render();host.querySelector('[data-community-rule="'+CSS.escape(id)+'"]')?.focus();});
   host.querySelectorAll('[data-edit-rule]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.editRule;editing.add(id);drafts.set(id,rules.find(r=>r.id===id)?.text||'');render();});
   host.querySelectorAll('[data-community-rule]').forEach(area=>area.addEventListener('input',()=>drafts.set(area.dataset.communityRule,area.value)));
   host.querySelectorAll('[data-cancel-rule]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.cancelRule,rule=rules.find(r=>r.id===id);if(id.startsWith('draft-')&&!rule?.text)rules=rules.filter(r=>r.id!==id);editing.delete(id);drafts.delete(id);render();});
   host.querySelectorAll('[data-save-rule]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.saveRule,area=host.querySelector('[data-community-rule="'+CSS.escape(id)+'"]'),text=(area?.value??drafts.get(id)??'').trim();if(!text){toast('Write the rule before saving.');area?.focus();return;}const next=rules.map(r=>r.id===id?{...r,text}:r);btn.disabled=true;btn.textContent='Saving…';try{const out=await api('/api/owner/community-rules',{method:'PUT',body:JSON.stringify({rules:next})});rules=(out.rules||[]).map(r=>({id:String(r.id),text:String(r.text||'')}));editing.clear();drafts.clear();toast('Rule saved.');render();}catch(e){toast(e.message||'Could not save rule.');btn.disabled=false;btn.textContent='Save';}});
   host.querySelectorAll('[data-remove-rule]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.removeRule;if(!confirm('Remove this rule from the published Rules section?'))return;try{const out=await api('/api/owner/community-rules',{method:'PUT',body:JSON.stringify({rules:rules.filter(r=>r.id!==id)})});rules=(out.rules||[]).map(r=>({id:String(r.id),text:String(r.text||'')}));editing.delete(id);drafts.delete(id);toast('Rule removed.');render();}catch(e){toast(e.message||'Could not remove rule.');}});
  };
  render();
 }catch(e){host.innerHTML='<div class="card"><p class="muted">Could not load community rules: '+esc(e.message)+'</p></div>';}
}

async function loadOwner() {
  try {
    const data =
      await api("/api/owner/overview");
    const premiumRequests = await api("/api/owner/premium-requests").catch(()=>({requests:[]}));

    mcGetById("owner").innerHTML = `
        <section class="card owner-inspect-dms-card" style="margin-top:14px">
          
          <button class="primary" type="button" onclick="inspectDMs()">💬 Inspect private messages</button>
        </section>
        <section class="card owner-message-refresh-card" style="margin-top:14px;border-color:var(--danger,#646464)">
          
          <button class="danger" type="button" id="ownerClearAllMessages">🧹 Clear Messages</button>
          <p class="muted" id="ownerClearAllMessagesStatus" aria-live="polite"></p>
        </section>


      <details class="staff-compact-dropdown premium-requests-dropdown"><summary>💎 Premium Requests</summary><div class="premium-requests-content">${(premiumRequests.requests||[]).map(r=>`<div class="hub-row"><span>@${esc(r.username||'Unknown')} · ${esc(r.created_at||'')}</span><button class="mini" data-grant-premium="${r.id}">Grant Premium</button><button class="mini danger" data-cancel-premium="${r.user_id||r.id}">Cancel Premium</button></div>`).join('')||'<p class="muted">No requests.</p>'}</div></details><div class="card owner-settings-card">
        <h3>⚙️ Site Settings</h3>
        <details class="filter-words-details owner-settings-dropdown">
          <summary hidden>Site settings</summary>
          <div class="owner-settings-content">
            <div class="owner-settings-grid">
<label>Gold cost per GIF<input id="ownerGifCost" type="number" min="0" value="${Number(data.settings?.gif_cost??10)}"></label><label>Gold per message<input id="ownerGoldPerMessage" type="number" min="0" value="${Number(data.settings?.gold_per_message??data.settings?.goldPerMessage??0)}"></label>
<label>XP per message<input id="ownerXpPerMessage" type="number" min="0" value="${Number(data.settings?.xp_per_message??data.settings?.xpPerMessage??5)}"></label>
<label>Daily XP limit<input id="ownerDailyXp" type="number" min="1" value="${Number(data.settings?.daily_xp_limit??data.settings?.dailyXpLimit??500)}"></label><label>Daily reward gold<input id="ownerDailyRewardGold" type="number" min="0" value="${Number(data.settings?.daily_reward_gold??25)}"></label><label>Daily reward XP<input id="ownerDailyRewardXp" type="number" min="0" value="${Number(data.settings?.daily_reward_xp??15)}"></label>
<label>Filter mute duration (minutes)<input id="ownerFilterDuration" type="number" min="1" value="${Number(data.settings?.filter_mute_duration??data.settings?.filterMuteDurationMinutes??5)}"></label>
</div><div class="owner-filter-ranks"><label class="owner-filter-ranks-label">Filter word affected ranks</label><details id="ownerFilterRanksDropdown" class="owner-filter-ranks-dropdown"><summary><span id="ownerFilterRanksSummary">${(data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).map(r=>({MEMBER:'Member',VIP:'VIP',PREMIUM:'Premium',VERIFIED:'Verified',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'}[r]||r)).join(', ')||'Select affected ranks'}</span><span aria-hidden="true">▾</span></summary><div class="owner-filter-ranks-list">${['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].map(r=>`<button type="button" class="owner-filter-rank-option ${((data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).includes(r)?'selected':'')}" data-filter-rank="${r}" aria-pressed="${(data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).includes(r)}">${({MEMBER:'Member',VIP:'VIP',PREMIUM:'Premium',VERIFIED:'Verified',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'}[r]||r)}</button>`).join('')}</div></details></div><button class="primary" onclick="saveOwnerSiteState()">Save Site Settings</button>
          </div>
        </details>
      </div>

      <div class="card owner-user-controls-card">
        <h3>👥 User controls</h3>
        <details class="filter-words-details owner-user-controls-dropdown">
          <summary>Manage accounts</summary>
          <div class="owner-user-controls-content">
            <div class="owner-user-search">
              <input id="ownerUserSearch" type="search" placeholder="🔎 Search users by username, display name, or rank…" autocomplete="off" aria-label="Search user controls">
              <span id="ownerUserSearchCount" class="muted">${(data.users||[]).length} users</span>
            </div>
        ${
          (data.users || [])
            .map(user => `
              <div class="user-card owner-user-control-row" data-user-search="${esc([user.username,user.displayName,user.rank,user.id].filter(Boolean).join(" ").toLowerCase())}">

                ${avatar(user)}

                <div style="flex:1">

                  <b>
                    ${esc(user.displayName)}
                  </b>

                  @${esc(user.username)}

                  <br>

                  ${rank(user.rank)}

                  · 🪙 ${user.gold || 0}

                  · 💎 ${user.diamonds || 0}

                  · Lv ${user.level || 1}

                </div>

                ${user.username === "Maleficent" || rankSystem.normalize(user.rank) === "DEVELOPER"
                  ? '<button class="mini" type="button" disabled title="Permanent Developer account is protected">Protected</button>'
                  : '<button class="mini" type="button" onclick="ownerEdit(\''+esc(user.id)+'\')">Manage</button>'}

              </div>
            `)
            .join("")
        }
          </div>
        </details>
      </div>


    `;

    
    
    // Keep these management tools exclusively in Staff Dashboard, never Owner Space.
    const ownerRoot=mcGetById("owner");
    ownerRoot?.querySelectorAll("details").forEach(section=>{
      const heading=String(section.querySelector("summary")?.textContent||"").toLowerCase();
      if(heading.includes("guide management")||heading.includes("filter management"))section.remove();
    });
    ownerRoot?.querySelector(".owner-filter-management")?.remove();
    mcGetById("ownerClearAllMessages")?.addEventListener("click",async()=>{
      const confirmation="PERMANENTLY DELETE EVERY ROOM CHAT MESSAGE AND EVERY PRIVATE MESSAGE FOR ALL USERS?\n\nThis cannot be undone. Accounts, passwords, ranks, gold, settings, rooms, reports, and moderation/audit history will remain. Type CLEAR in the next prompt to continue.";
      if(!window.confirm(confirmation))return;
      if(window.prompt("Type CLEAR to permanently remove all room and private messages:")!=="CLEAR")return;
      const button=mcGetById("ownerClearAllMessages"),status=mcGetById("ownerClearAllMessagesStatus");
      if(button){button.disabled=true;button.textContent="⏳ Clearing messages…";}
      if(status)status.textContent="Deleting stored chat messages…";
      try{
        const result=await api("/api/owner/refresh-site-messages",{method:"POST"});
        state.messages=[];state.privateMessages=[];
        if(mcGetById("messages"))mcGetById("messages").innerHTML="";
        if(mcGetById("dmMessages"))mcGetById("dmMessages").innerHTML="";
        toast("Cleared "+Number(result.roomMessagesRemoved||0)+" room messages and "+Number(result.privateMessagesRemoved||0)+" private messages.");
        if(status)status.textContent="All room and private messages were permanently cleared.";
      }catch(error){
        if(status)status.textContent=error.message||"Could not clear messages.";
        toast(error.message||"Could not clear messages.");
      }finally{if(button){button.disabled=false;button.textContent="🧹 Clear Messages";}}
    });

    // Owner controls are injected dynamically; sync the toggle with persisted server state after rendering.
    await checkUnderConstruction();
    for(const key of ['multi_account','ban_evasion','spam_flood','vpn_proxy']){const actionSelect=mcGetById('sm_'+key+'_action'),durationInput=mcGetById('sm_'+key+'_duration'),label=durationInput?.closest('label');const sync=()=>{const needed=['MUTE','KICK'].includes(actionSelect?.value);if(durationInput)durationInput.disabled=!needed;if(label)label.firstChild.nodeValue=needed?'Duration (minutes)':'No duration required';};actionSelect?.addEventListener('change',sync);sync();}
    if(mcGetById('saveSystemModeration')) mcGetById('saveSystemModeration').onclick=async()=>{
      const rules={};
      for(const key of ['multi_account','ban_evasion','spam_flood','vpn_proxy']){
        const action=mcGetById('sm_'+key+'_action').value;
        const needsDuration=['MUTE','KICK'].includes(action);
        const duration=needsDuration?Number(mcGetById('sm_'+key+'_duration').value):0;
        const reason=mcGetById('sm_'+key+'_reason').value.trim();
        if(!['WARN','MUTE','KICK','BAN'].includes(action)){toast('Choose a valid action.');return;}
        if(needsDuration&&(!Number.isFinite(duration)||duration<1||duration>10080)){toast('Duration must be between 1 and 10080 minutes for mute/kick.');return;}
        if(!reason){toast('Enter a reason for each System Moderation rule.');return;}
        rules[key]={enabled:mcGetById('sm_'+key+'_enabled').checked,action,durationMinutes:needsDuration?duration:0,reason};
      }
      try{await api('/api/owner/settings',{method:'PATCH',body:JSON.stringify({systemModeration:rules})});toast('System Moderation settings saved.');}
      catch(e){toast(e.message);}
    };
    const auditTypes = [
      ["deleted_messages","Deleted messages","MESSAGE_DELETE, DELETE_MESSAGE, MESSAGE_DELETED"],
      ["rank_changes","Rank changes","RANK_CHANGE, USER_RANK, RANK_UPDATE"],
      ["account_changes","Account changes & registrations","ACCOUNT_MODIFY, USER_UPDATE, ACCOUNT_UPDATE, USER_REGISTER"],
      ["feature_permissions","Feature permission changes","FEATURE_ACCESS_BULK_SAVE, FEATURE_ACCESS"],
      ["moderation_actions","Bans, mutes and kicks","BAN, UNBAN, MUTE, KICK, MODERATION"],
      ["reports","Reports and report resolution","REPORT"],
      ["room_changes","Room creation / edits / deletion","ROOM_CREATE, ROOM_EDIT, ROOM_DELETE, ROOM_CLEAR"],
      ["gold_transactions","Gold and currency changes","GOLD, GOLD_SHARE, GOLD_TRANSFER"],
      ["site_settings","Site settings changes","SETTINGS_UPDATE, SITE_SETTINGS"],
      ["private_messages","Private message moderation","PRIVATE_MESSAGE, DM_"],
      ["file_uploads","Uploads and attachments","UPLOAD, ATTACHMENT"],
      ["profile_changes","Profile and avatar changes","PROFILE, AVATAR, BIO"],
      ["staff_actions","Staff dashboard actions","STAFF_"]
    ];
    const auditRanks = ["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
    const defaultAuditVisibility = Object.fromEntries(auditTypes.map(([key])=>[key,{enabled:true,minimumRank:"ADMIN"}]));
    const auditVisibility = {...defaultAuditVisibility,...(data.settings?.audit_log_visibility||{})};
    const renderOwnerAuditVisibility = (query="") => {
      const host=mcGetById("ownerAuditVisibilityRows"); if(!host)return;
      const q=query.trim().toLowerCase();
      host.innerHTML=auditTypes.filter(([key,label,actions])=>!q||(key+" "+label+" "+actions).toLowerCase().includes(q)).map(([key,label,actions])=>{
        const rule={...defaultAuditVisibility[key],...(auditVisibility[key]||{})};
        return '<div class="owner-audit-rule" data-audit-rule="'+esc(key)+'"><div class="owner-audit-rule-main"><b>'+esc(label)+'</b><small>Events: '+esc(actions.split(", ").join(" · "))+'</small></div><label class="owner-audit-toggle"><input type="checkbox" data-audit-enabled="'+esc(key)+'" '+(rule.enabled!==false?'checked':'')+'><span>Visible</span></label><label class="owner-audit-rank-label">Minimum rank<select data-audit-rank="'+esc(key)+'">'+auditRanks.map(rankName=>'<option value="'+rankName+'" '+(String(rule.minimumRank||"ADMIN").toUpperCase()===rankName?'selected':'')+'>'+rankName.replace(/_/g," ")+'</option>').join("")+'</select></label></div>';
      }).join("")||'<p class="muted">No event types match your search.</p>';
      host.querySelectorAll("[data-audit-enabled]").forEach(el=>el.addEventListener("change",()=>{auditVisibility[el.dataset.auditEnabled]={...(auditVisibility[el.dataset.auditEnabled]||{}),enabled:el.checked};mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";}));
      host.querySelectorAll("[data-audit-rank]").forEach(el=>el.addEventListener("change",()=>{auditVisibility[el.dataset.auditRank]={...(auditVisibility[el.dataset.auditRank]||{}),minimumRank:el.value};mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";}));
    };
    renderOwnerAuditVisibility();
    mcGetById("ownerAuditTypeSearch")?.addEventListener("input",e=>renderOwnerAuditVisibility(e.target.value));
    mcGetById("ownerAuditAllOn")?.addEventListener("click",()=>{auditTypes.forEach(([key])=>auditVisibility[key]={...(auditVisibility[key]||{}),enabled:true});renderOwnerAuditVisibility(mcGetById("ownerAuditTypeSearch")?.value||"");mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";});
    mcGetById("ownerAuditAllOff")?.addEventListener("click",()=>{auditTypes.forEach(([key])=>auditVisibility[key]={...(auditVisibility[key]||{}),enabled:false});renderOwnerAuditVisibility(mcGetById("ownerAuditTypeSearch")?.value||"");mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";});
    mcGetById("saveOwnerAuditVisibility")?.addEventListener("click",async()=>{
      const btn=mcGetById("saveOwnerAuditVisibility");btn.disabled=true;
      try{const result=await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({auditLogVisibility:auditVisibility})});Object.assign(auditVisibility,result.settings?.audit_log_visibility||{});mcGetById("ownerAuditSaveStatus").textContent="Saved successfully.";toast("Audit log visibility settings saved.");}
      catch(error){mcGetById("ownerAuditSaveStatus").textContent="Save failed: "+(error.message||"Unknown error");toast(error.message||"Could not save audit settings.");}
      finally{btn.disabled=false;}
    });
    if(mcGetById('ownerUserSearch')) mcGetById('ownerUserSearch').oninput=()=>{const q=mcGetById('ownerUserSearch').value.trim().toLowerCase();const rows=[...document.querySelectorAll('.owner-user-control-row')];let showing=0;rows.forEach(row=>{const match=(row.dataset.userSearch||'').includes(q);row.style.display=match?'':'none';if(match)showing++});if(mcGetById('ownerUserSearchCount'))mcGetById('ownerUserSearchCount').textContent=q?(`${showing} of ${rows.length} users`):(`${rows.length} users`)};
    if(mcGetById('addBulkFilter')) mcGetById('addBulkFilter').onclick=async()=>{try{await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:mcGetById('bulkFilterWords').value})});mcGetById('bulkFilterWords').value='';toast('Filter entries saved.');await loadOwner();}catch(e){toast(e.message)}};
    const addQuickFilterEntry=async(inputId,prefix,label)=>{const input=mcGetById(inputId),value=String(input?.value||'').trim();if(!value){toast('Enter a word or phrase first.');input?.focus();return;}const entry=prefix+value;const button=input?.parentElement?.nextElementSibling;try{if(button){button.disabled=true;button.textContent='Saving…';}await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:entry})});toast(label+' saved.');await loadOwner();}catch(e){toast(e.message||'Could not save filter entry.');}finally{if(button){button.disabled=false;button.textContent=label;}}};
    if(mcGetById('filterSearch')) mcGetById('filterSearch').oninput=()=>{const q=mcGetById('filterSearch').value.toLowerCase();const rows=[...document.querySelectorAll('.filter-table-row')];let showing=0;rows.forEach(r=>{const show=r.dataset.word.toLowerCase().includes(q);r.style.display=show?'':'none';if(show)showing++});mcGetById('filterCounts').textContent=`Total: ${rows.length} | Showing: ${showing}`};

    const commandKeys=["rose","bread","brain","welcome","ship","bank","steal","roast","aura","anonymous","abrakadabra","clear"],rankChoices=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"],commandLabels={rose:"Rose",bread:"Bread",brain:"Brain",welcome:"Welcome",ship:"Ship",bank:"Bank",steal:"Steal",roast:"Roast",aura:"Aura",anonymous:"Anonymous message",abrakadabra:"Abrakadabra",clear:"Clear room"};
    const commandData=(await api("/api/owner/command-management").catch(()=>({commands:{}}))).commands||{},commandHost=mcGetById("ownerCommandManagementRows");
    if(commandHost)commandHost.innerHTML=commandKeys.map(key=>{const item=commandData[key]||{name:key,ranks:rankChoices},chosen=Array.isArray(item.ranks)?item.ranks:rankChoices;return '<div class="card" style="margin:8px 0"><b>'+esc(commandLabels[key]||key)+'</b><label>Command name<input data-command-name="'+key+'" maxlength="24" value="'+esc(item.name||key)+'"></label><div class="rank-check-grid">'+rankChoices.map(rank=>'<label><input type="checkbox" data-command-rank="'+key+'" value="'+rank+'" '+(chosen.includes(rank)?'checked':'')+'> '+rank+'</label>').join('')+'</div></div>';}).join('');
    mcGetById("saveOwnerCommandManagement")?.addEventListener("click",async()=>{const commands={};commandKeys.forEach(key=>commands[key]={name:mcGetById('[data-command-name="'+key+'"]')?.value||key,ranks:[...document.querySelectorAll('[data-command-rank="'+key+'"]:checked')].map(x=>x.value)});const status=mcGetById("ownerCommandManagementStatus");try{await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({commandManagement:commands})});if(status)status.textContent="Saved.";toast("Command settings saved.");}catch(e){if(status)status.textContent=e.message;toast(e.message);}});
    const modeData=(await api("/api/owner/mode-management").catch(()=>({modes:{}}))).modes||{},modeLabels={ghost:"👻 Ghost Mode",dead:"💀 Dead Mode",invisible:"😈 Invisible Mode"},modeHost=mcGetById("ownerModeManagementRows");
    if(modeHost)modeHost.innerHTML=Object.keys(modeLabels).map(key=>{const chosen=Array.isArray(modeData[key])?modeData[key]:(key==="invisible"?["OWNER"]:["OWNER"]);return '<div class="card" style="margin:8px 0"><b>'+modeLabels[key]+'</b><div class="rank-check-grid">'+rankChoices.map(rank=>'<label><input type="checkbox" data-mode-rank="'+key+'" value="'+rank+'" '+(chosen.includes(rank)?'checked':'')+'> '+rank+'</label>').join('')+'</div></div>';}).join('');
    mcGetById("saveOwnerModeManagement")?.addEventListener("click",async()=>{const modes={};Object.keys(modeLabels).forEach(key=>{modes[key]=[...document.querySelectorAll('[data-mode-rank="'+key+'"]:checked')].map(x=>x.value);});const status=mcGetById("ownerModeManagementStatus");try{await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({modeManagement:modes})});if(status)status.textContent="Saved.";toast("Mode settings saved.");}catch(e){if(status)status.textContent=e.message;toast(e.message);}});
    document.querySelectorAll('[data-filter-delete]').forEach(b=>b.onclick=async()=>{try{await api('/api/filter-words/'+b.dataset.filterDelete,{method:'DELETE'});loadOwner()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-grant-premium]').forEach(b=>b.onclick=async()=>{try{await api('/api/owner/premium-requests/'+b.dataset.grantPremium+'/grant',{method:'POST'});toast('Premium granted.');loadOwner()}catch(e){toast(e.message)}});
document.querySelectorAll('[data-cancel-premium]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/premium/cancel',{method:'POST',body:JSON.stringify({userId:b.dataset.cancelPremium})});b.closest('.hub-row')?.remove();toast('Premium cancelled.');}catch(e){toast(e.message)}});
    organizeOwnerSpace();
  } catch (error) {
    toast(error.message);
  }
}

async function ownerEdit(id) {
  try {
    const data =
      await api("/api/owner/overview");

    const user = (data.users || []).find(u => String(u.id) === String(id));
    if (!user) {
      toast("This account could not be found. Refresh Owner Space and try again.");
      return;
    }

    const editableRanks = [
      "MEMBER",
      "VIP",
      "PREMIUM",
      "MOD",
      "ADMIN",
      "SUPER_ADMIN",
      "ELITE",
      "COOWNER",
      "OWNER"
    ];

    modal(`
      <h2>Manage @${esc(user.username)}</h2>
      <p class="muted">${user.username==="Maleficent" ? "Permanent Developer account. Its identity and rank are protected." : "Manage this account’s rank, Gold, Diamonds, XP and level."}</p>

      <p class="muted">Birth date: ${esc(user.birth_date||'—')} · Gender: ${esc(user.gender||'—')}</p>
      <select id="orank">

        ${
          editableRanks
            .map(r => `
              <option
                value="${r}"
                ${
                  r === user.rank
                    ? "selected"
                    : ""
                }
              >
                ${r}
              </option>
            `)
            .join("")
        }

      </select>

      <label>Gold<input id="ogold" type="number" min="0" value="${user.gold || 0}" placeholder="Gold"></label>
      <label>Diamonds<input id="odiamonds" type="number" min="0" value="${Number(user.diamonds||0)}" placeholder="Diamonds"></label>
      <label>XP<input id="oxp" type="number" min="0" value="${Number(user.xp||0)}"></label>
      <label>Level<input id="olevel" type="number" min="1" value="${Number(user.level||1)}"></label>

      <div class="toolbar">

        <button
          class="primary"
          onclick="saveOwnerUser(
            '${esc(user.id)}'
          )"
        >
          Save
        </button>

        ${
          user.username !== "Maleficent"
            ? `
              <button
                class="mini danger"
                onclick="ownerDelete(
                  '${esc(user.id)}'
                )"
              >
                Delete account
              </button>
            `
            : ""
        }

      </div>
    `);
  } catch (error) {
    toast(error.message);
  }
}

async function saveOwnerUser(id) {
  try {
    if(!(id===state.user?.id && state.user?.username==="Maleficent" && state.user?.rank==="OWNER")){
      await api(`/api/owner/user/${id}/rank`,{method:"PATCH",body:JSON.stringify({rank:mcGetById("orank").value})});
    }

    await api(
      `/api/owner/user/${id}/gold`,
      {
        method: "PATCH",
        body: JSON.stringify({
          amount: mcGetById("ogold").value
        })
      }
    );

    await api(`/api/owner/user/${id}/diamonds`,{method:"PATCH",body:JSON.stringify({amount:mcGetById("odiamonds").value})});
    if(mcGetById("oxp") && mcGetById("olevel")) await api(`/api/owner/user/${id}/progress`,{method:"PATCH",body:JSON.stringify({xp:mcGetById("oxp").value,level:mcGetById("olevel").value})});

    if(id===state.user?.id){const refreshed=await api("/api/me");if(refreshed.user){state.user=refreshed.user;updateNav();}}
    closeModal();
    await loadOwner();
    toast("User updated.");
  } catch (error) {
    toast(error.message);
  }
}

async function ownerDelete(id) {
  if (
    !confirm(
      "Delete this account permanently?"
    )
  ) {
    return;
  }

  try {
    await api(
      `/api/owner/user/${id}`,
      {
        method: "DELETE"
      }
    );

    closeModal();

    await loadOwner();
  } catch (error) {
    toast(error.message);
  }
}

async function inspectDMs(){
  try{
    modal(`<h2>Private-message inspection</h2><p class="muted">Restricted to Owner and Developer. Owner can inspect their own conversations and users below Owner. Developer can inspect their own conversations and users below Developer. Equal- and higher-rank accounts are protected.</p><div class="dm-inspection-fields"><div class="dm-inspection-picker"><label for="dmSearch1">Account 1</label><input id="dmSearch1" value="${esc(state.user?.username||'')}" placeholder="Type @ or username" autocomplete="off"><div id="dmSuggestions1" class="ip-inspection-suggestions" hidden></div></div><div class="dm-inspection-picker"><label for="dmSearch2">Account 2 (optional)</label><input id="dmSearch2" placeholder="Optional: second user" autocomplete="off"><div id="dmSuggestions2" class="ip-inspection-suggestions" hidden></div></div><div class="dm-inspection-picker"><label for="dmKeyword">Search message text</label><input id="dmKeyword" type="search" placeholder="Search for a particular word or phrase…" autocomplete="off"></div><button class="primary" id="dmSearchBtn" type="button">Inspect messages</button></div><div id="ownerDmResults" class="stack" aria-live="polite"><p class="muted">Loading your conversations…</p></div>`);
    const wirePicker=(inputId,suggestId)=>{
      const input=mcGetById(inputId),suggestions=mcGetById(suggestId);let timer;
      input?.addEventListener('input',()=>{
        clearTimeout(timer);const term=(input.value||'').trim().replace(/^@/,'');
        if(!term){suggestions.hidden=true;suggestions.innerHTML='';return;}
        timer=setTimeout(async()=>{try{
          const d=await api('/api/staff/ip-inspection/users?q='+encodeURIComponent(term));
          const users=d.users||[];
          suggestions.innerHTML=users.length?users.map(u=>'<button type="button" class="ip-inspection-suggestion" data-dm-username="'+esc(u.username)+'"><b>@'+esc(u.username)+'</b><small>'+esc(u.email||'Account')+'</small></button>').join(''):'<div class="muted ip-suggestion-empty">No matching accounts</div>';
          suggestions.hidden=false;
        }catch(e){suggestions.innerHTML='<div class="muted ip-suggestion-empty">'+esc(e.message||'Could not load accounts')+'</div>';suggestions.hidden=false;}},180);
      });
      suggestions?.addEventListener('click',e=>{const option=e.target.closest('[data-dm-username]');if(!option)return;input.value='@'+option.dataset.dmUsername;suggestions.hidden=true;suggestions.innerHTML='';});
      input?.addEventListener('focus',()=>{if(input.value.trim())input.dispatchEvent(new Event('input'));});
    };
    wirePicker('dmSearch1','dmSuggestions1');wirePicker('dmSearch2','dmSuggestions2');
    const load=async()=>{
      const user1=(mcGetById('dmSearch1')?.value||'').trim().replace(/^@/,'');
      const user2=(mcGetById('dmSearch2')?.value||'').trim().replace(/^@/,'');
      const keyword=(mcGetById('dmKeyword')?.value||'').trim();
      const target=mcGetById('ownerDmResults'),button=mcGetById('dmSearchBtn');if(!target)return;
      if(!user1){target.innerHTML='<p class="error">Select or enter the first username.</p>';return;}
      if(button){button.disabled=true;button.textContent='Inspecting…';}
      target.innerHTML='<p class="muted">Loading private messages…</p>';
      try{
        const d=await api('/api/admin/private-search',{method:'POST',body:JSON.stringify({user1,user2,keyword})});
        const messages=Array.isArray(d.messages)?d.messages:[];
        target.innerHTML='<p class="muted">'+messages.length+' message(s) found'+(user2?' between @'+esc(user1)+' and @'+esc(user2):' involving @'+esc(user1))+'.</p>'+
          (messages.map(m=>{
            const body=m.text??m.message??m.data?.text??m.data?.message??m.data?.content??'';
            const attachment=m.attachment||m.data?.attachment;
            const sender=m.sender_username||m.senderUsername||(String(m.from)==='system-bot'?'System Bot':'Unknown');
            const receiver=m.receiver_username||m.receiverUsername||'Unknown';
            return '<div class="card dm-inspection-message"><b>'+esc(sender==='System Bot'?'System Bot':'@'+sender)+' → '+esc(receiver==='Unknown'?receiver:'@'+receiver)+'</b><div class="dm-inspection-body">'+(String(body).trim()?esc(body).replace(/\n/g,'<br>'):'<span class="muted">'+(attachment?'Attachment message (text is empty).':'Message has no text content.')+'</span>')+'</div>'+(attachment?'<div class="muted">📎 '+esc(attachment.name||attachment.type||'Attachment')+(attachment.url?' · <a href="'+esc(attachment.url)+'" target="_blank" rel="noopener">Open attachment</a>':'')+'</div>':'')+'<small class="muted">'+esc(fmt(m.created_at||m.time||m.data?.time))+'</small></div>';
          }).join('')||'<p class="muted">No private messages were found for this account. Check the username or choose a second account to inspect a specific conversation.</p>');
      }catch(e){target.innerHTML='<p class="error">Inspection failed: '+esc(e.message||'Could not inspect private messages.')+'</p>';}
      finally{if(button){button.disabled=false;button.textContent='Inspect messages';}}
    };
    mcGetById('dmSearchBtn')?.addEventListener('click',load);
    mcGetById('dmSearch1')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();load();}});
    mcGetById('dmSearch2')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();load();}});
    mcGetById('dmKeyword')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();load();}});
    // Show the signed-in Owner/Developer's own conversation history immediately.
    // The user no longer has to discover that a prefilled username still needs a click.
    load();
  }catch(e){toast(e.message)}
}

async function openBotManagementBot(botId){
  try{
    const d=await api('/api/bots'); const bot=(d.bots||[]).find(x=>String(x.id)===String(botId));
    if(bot){
      modal(`<div class="bot-management"><h2>🤖 ${esc(bot.name)} Management</h2><label>Name<input id="editBotName" value="${esc(bot.name)}"></label><label>Avatar<input id="editBotAvatar" value="${esc(bot.avatar||'')}"></label><label>Auto reply<textarea id="editBotReply">${esc(bot.auto_reply||'')}</textarea></label><label class="check-row"><input id="editBotActive" type="checkbox" ${bot.is_active?'checked':''}> Active</label><div class="toolbar"><button class="primary" id="saveBotEdit">Save</button><button class="mini danger" id="deleteBotEdit">Delete</button></div></div>`);
      mcGetById('saveBotEdit').onclick=async()=>{try{await api('/api/bots/'+bot.id,{method:'PUT',body:JSON.stringify({name:mcGetById('editBotName').value,avatar:mcGetById('editBotAvatar').value,auto_reply:mcGetById('editBotReply').value,is_active:mcGetById('editBotActive').checked})});closeModal();loadOwner();toast('Bot updated.')}catch(e){toast(e.message)}};
      mcGetById('deleteBotEdit').onclick=async()=>{if(!confirm('Delete this bot?'))return;try{await api('/api/bots/'+bot.id,{method:'DELETE'});closeModal();loadOwner();toast('Bot deleted.')}catch(e){toast(e.message)}};
      return;
    }
  }catch(e){toast(e.message)}
}

function openCommandGuide(){
  const groups=[
    {title:"🪄 Gold",items:[
      ["/Abrakadabra","Randomly changes your Gold balance, within the site's balance limits."],
      ["/welcome @username","Post a glowing WELCOME BACK bubble for the named user."],
      ["/bank [username]","Show a Bot bank card with the account XP, level, and Gold. Leave username blank to check your own."],
      ["/steal username","Try to steal Gold. Outcomes can be a successful heist, a bail fee, or reverse loot."],
      ["/ship @username","Show Bot’s compatibility score and glowing percentage bar for you and that user."]
    ]},
    {title:"🛡️ Room controls",items:[
      ["/clear","Clear messages from the current room (subject to your configured rank permission)."]
    ]}
  ];
  const html='<div class="command-guide"><h2>Aurora Command Guide</h2><p class="muted">Enter commands in the room message box. Replace example usernames with real usernames. Some commands require a minimum rank set by the site owner.</p>'+groups.map((group,i)=>'<details class="command-guide-group" '+(i===0?'open':'')+'><summary>'+esc(group.title)+'</summary><div class="command-guide-list">'+group.items.map(item=>'<div class="command-guide-item"><code>'+esc(item[0])+'</code><span>'+esc(item[1])+'</span></div>').join('')+'</div></details>').join('')+'<div class="toolbar"><button class="primary" onclick="closeModal()">Got it</button></div></div>';
  modal(html);
}

async function openBotsManagement(){
  try{const d=await api('/api/bots');modal(`<div class="bot-management"><h2>🤖 Bots Management</h2><p class="muted">Create and manage community bots. Active bots can reply when their configured name is mentioned.</p><div class="card"><h3>➕ Add Bot</h3><input id="newBotName" placeholder="Bot name"><input id="newBotAvatar" placeholder="Avatar URL or emoji"><textarea id="newBotReply" placeholder="Automatic reply text"></textarea><button class="primary" id="addBotBtn">Add Bot</button></div><div class="card"><h3>Current bots</h3><div class="stack">${(d.bots||[]).map(b=>`<div class="hub-row"><span>🤖 <b>${esc(b.name)}</b> · ${b.is_active?'Active':'Disabled'}</span><div class="toolbar"><button class="mini" data-bot-edit="${b.id}">Edit</button><button class="mini" data-bot-toggle="${b.id}">${b.is_active?'Disable':'Enable'}</button><button class="mini danger" data-bot-delete="${b.id}">Delete</button></div></div>`).join('')||'<p class="muted">No bots yet.</p>'}</div></div></div>`);mcGetById('addBotBtn').onclick=async()=>{try{const name=mcGetById('newBotName').value.trim();if(!name)throw Error('Bot name required.');await api('/api/bots',{method:'POST',body:JSON.stringify({name,avatar:mcGetById('newBotAvatar').value,auto_reply:mcGetById('newBotReply').value})});openBotsManagement()}catch(e){toast(e.message)}};document.querySelectorAll('[data-bot-edit]').forEach(b=>b.onclick=()=>openBotManagementBot(b.dataset.botEdit));document.querySelectorAll('[data-bot-toggle]').forEach(b=>b.onclick=async()=>{try{await api('/api/bots/'+b.dataset.botToggle+'/toggle',{method:'POST'});openBotsManagement()}catch(e){toast(e.message)}});document.querySelectorAll('[data-bot-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this bot?'))return;try{await api('/api/bots/'+b.dataset.botDelete,{method:'DELETE'});openBotsManagement()}catch(e){toast(e.message)}});}catch(e){toast(e.message)}}

function updateOwnerFilterRanksSummary(){const selected=[...document.querySelectorAll("#ownerFilterRanksDropdown [data-filter-rank].selected")].map(x=>x.textContent.trim());const summary=mcGetById("ownerFilterRanksSummary");if(summary)summary.textContent=selected.length?selected.join(", "):"Select affected ranks";}
document.addEventListener("click",event=>{const option=event.target.closest("#ownerFilterRanksDropdown [data-filter-rank]");if(!option)return;option.classList.toggle("selected");option.setAttribute("aria-pressed",option.classList.contains("selected"));updateOwnerFilterRanksSummary();});
async function saveOwnerSiteState(){
  try{
    await api("/api/settings/save",{method:"POST",body:JSON.stringify({gifCost:mcGetById("ownerGifCost")?.value||10,goldPerMessage:mcGetById("ownerGoldPerMessage")?.value||0,xpPerMessage:mcGetById("ownerXpPerMessage")?.value||5,dailyXpLimit:mcGetById("ownerDailyXp")?.value||500,filterAffectedRanks:[...document.querySelectorAll('[data-filter-rank].selected')].map(x=>x.dataset.filterRank),filterMuteDuration:mcGetById("ownerFilterDuration")?.value||5,dailyRewardGold:mcGetById("ownerDailyRewardGold")?.value||25,dailyRewardXp:mcGetById("ownerDailyRewardXp")?.value||15})});
    toast("Site settings saved.");
  }catch(e){toast(e.message)}
}

async function ownerFeatureGrants(){
  try{
    const d=await api('/api/owner/feature-grants');
    const labels={
      send_messages:'Send messages',private_messages:'Private messages',create_rooms:'Create rooms',edit_rooms:'Edit rooms',delete_rooms:'Delete rooms',join_rooms:'Join rooms',delete_own_room:'Delete own room',
      friend_wall_posting:'Post on Friends Wall',wall_commenting:'Comment on Friends Wall',wall_liking:'Like Friends Wall posts',wall_upload:'Upload to Friends Wall',news_posting:'Publish news',
      change_avatar:'Change own avatar',change_bio:'Edit own bio',account_modifications:'Edit other accounts',profile_note:'Staff profile notes',emojis_stickers:'Use emojis and stickers',
      chat_file_upload:'Upload chat files',gif_sending:'Send GIFs',clear_history_button:'Clear personal history',view_online_users:'View online users',
      manage_filter_words:'Manage filtered words',premium_granting:'Grant Premium',reports_management:'Manage reports',moderate_users:'Moderate users',
      bypass_filter_words:'Bypass filtered words',bypass_mute:'Bypass mute',change_password:'Change another user password',edit_email:'Edit another user email',
      manage_xp_level:'Manage XP and levels',invisible_mode:'Invisible mode',share_gold:'Share gold',delete_message:'Delete chat messages',view_ips:'View IP inspection',
      view_emails:'View account emails',manage_ranks:'Manage ranks',manage_settings:'Manage site settings',manage_clubs:'Manage clubs',manage_bots:'Manage bots',
      manage_mal_ai:'Manage Mal AI',manage_aurora:'Manage Aurora bot',manage_feature_lab:'Manage Feature Lab',report_message:'Report messages',
      moderate_user:'Moderate users',clear_room:'Clear room messages',edit_message:'Edit own messages',pin_message:'Pin messages',save_message:'Save messages',
      react_message:'React to messages',use_youtube:'Share YouTube videos and YouTube Music',
      room_announcement:'Post room announcements',view_pinned:'View pinned messages',manage_filters:'Manage filtered words',delete_news:'Delete news',
      manage_staff_accounts:'Manage staff account details',staff_rank_assignment:'Assign staff ranks',manage_gold:'Manage user gold',manage_diamonds:'Manage user Diamonds',profile_like:'Like profiles',
      enter_private_club:'Enter private clubs',wall_post:'Friends Wall posting',manage_news:'Manage news'
    };
    const descriptions={
      send_messages:'Send text in public rooms.',private_messages:'Start and reply to private conversations.',create_rooms:'Create new chat rooms.',edit_rooms:'Change room details.',delete_rooms:'Delete rooms.',join_rooms:'Enter rooms.',delete_own_room:'Delete rooms created by this account.',
      friend_wall_posting:'Create posts on the Friends Wall.',wall_commenting:'Comment on wall posts.',wall_liking:'React to wall posts.',wall_upload:'Attach uploads to wall posts.',news_posting:'Publish site news.',
      change_avatar:'Change this account’s avatar.',change_bio:'Edit this account’s bio.',account_modifications:'Edit another user’s account details.',profile_note:'View or add staff notes.',emojis_stickers:'Send emojis and stickers.',
      chat_file_upload:'Attach files in chat.',gif_sending:'Send GIFs.',clear_history_button:'Clear personal chat history.',view_online_users:'View the online user list.',
      manage_filter_words:'Edit blocked-word settings.',premium_granting:'Grant Premium status.',reports_management:'Review and resolve reports.',moderate_users:'Warn, mute, kick or ban users.',
      bypass_filter_words:'Bypass filtered-word restrictions.',bypass_mute:'Bypass mute restrictions.',change_password:'Change another user’s password.',edit_email:'Edit another user’s email address.',
      manage_xp_level:'Change another user’s XP or level.',invisible_mode:'Use invisible presence mode.',share_gold:'Send gold to another user.',delete_message:'Delete chat messages.',
      view_ips:'Access IP inspection details.',view_emails:'View registered email addresses.',manage_ranks:'Change account ranks.',manage_settings:'Change site-wide settings.',
      manage_clubs:'Manage clubs.',manage_bots:'Manage community bots.',manage_mal_ai:'Edit Mal AI commands.',manage_aurora:'Manage Aurora bot.',manage_feature_lab:'Manage Feature Lab.',
      report_message:'Submit reports about messages.',moderate_user:'Access moderation actions.',clear_room:'Clear room messages.',edit_message:'Edit messages you sent.',pin_message:'Pin chat messages.',
      save_message:'Save messages.',react_message:'React to messages.',use_youtube:'Share YouTube videos and YouTube Music.',
      room_announcement:'Post room announcements.',view_pinned:'View pinned messages.',manage_filters:'Manage filtered-word settings.',delete_news:'Delete published news.',
      manage_staff_accounts:'Edit staff account details.',staff_rank_assignment:'Assign eligible staff ranks.',manage_gold:'Adjust user gold.',manage_diamonds:'Adjust user Diamond balances.',profile_like:'Like user profiles.',enter_private_club:'Enter private clubs.',
      account_register:'Register accounts',account_login:'Log in',account_settings:'Access account settings',change_own_password:'Change own password',change_own_email:'Change own email',account_export:'Export account data',manage_sessions:'Manage all sessions',view_login_history:'View login history',manage_device_sessions:'Manage device sessions',manage_push_notifications:'Manage push notifications',
      search_users:'Search users',view_profiles:'View profiles',friend_requests:'Send and manage friend requests',manage_friends:'Manage friends',block_users:'Block users',nickname_users:'Set user nicknames',profile_status:'Set profile status',profile_frames:'Use profile frames',profile_backgrounds:'Use profile backgrounds',profile_colors:'Customize profile colors',profile_pronouns:'Set profile pronouns',profile_showcase:'Customize profile showcase',presence_modes:'Change presence mode',ghost_mode:'Use Ghost Mode',dead_mode:'Use Dead Mode',
      search_rooms:'Search rooms',leave_rooms:'Leave rooms',room_passwords:'Use room passwords',room_member_limits:'Configure room member limits',room_rank_restrictions:'Restrict rooms by rank',room_friends_only:'Use friends-only rooms',room_topics:'Edit room topics',room_rules:'View room rules',room_staff_list:'View room staff list',room_mute_users:'Mute users in rooms',room_kick_users:'Kick users from rooms',room_block_users:'Block users from rooms',room_edit_rules:'Edit room rules',room_persistence:'Use persistent rooms',room_themes:'Apply room themes',room_message_search:'Search room messages',
      reply_messages:'Reply to messages',quote_messages:'Quote messages',delete_own_messages:'Delete own messages',copy_messages:'Copy messages',hide_messages:'Hide messages',mention_users:'Mention users',chat_unread_counts:'View chat unread counts',chat_attachments:'Send chat attachments',chat_image_upload:'Upload chat images',chat_video_upload:'Upload chat videos',chat_audio_upload:'Upload chat audio',chat_youtube_music:'Share YouTube Music',chat_message_search:'Search chat messages',chat_message_expiry:'Use expiring messages',chat_scheduled_messages:'Schedule messages',chat_doodle_share:'Share doodles',chat_doodle_save:'Save doodles',chat_aurora_announcements:'Post Aurora announcements',
      dm_search:'Search private conversations',dm_unread_counts:'View private-message unread counts',dm_previews:'View private-message previews',dm_reply:'Reply to private messages',dm_pin:'Pin private conversations',dm_mute:'Mute private conversations',dm_archive:'Archive private conversations',dm_filters:'Filter private conversations',dm_nicknames:'Set private nicknames',dm_preferences:'Manage private-message preferences',dm_report:'Report private messages',inspect_private_messages:'Inspect private messages',manage_dm_reports:'Manage private-message reports',
      news_read:'Read news',news_comment:'Comment on news',news_react:'React to news',news_report:'Report news',news_pin:'Pin news',wall_read:'Read Friends Wall',wall_comment:'Comment on wall posts',wall_react:'React to wall posts',wall_report:'Report wall posts',wall_pin:'Pin wall posts',suggestions_submit:'Submit suggestions',suggestions_review:'Review suggestions',suggestions_set_status:'Set suggestion status',suggestions_notify_submitter:'Notify suggestion submitter',
      games_access:'Access games',gravity_run:'Play Gravity Run',doodle_studio_save:'Save Doodle Studio drawings',doodle_studio_share:'Share Doodle Studio drawings',gif_search:'Search GIF library',media_embeds:'Use media embeds',
      premium_access:'Access Premium features',vip_access:'Access VIP features',gold_wallet:'View gold wallet',gold_catalogue:'Browse gold catalogue',gold_purchase:'Purchase catalogue items',gold_equip:'Equip owned items',gold_transaction_history:'View gold transaction history',daily_rewards:'Claim daily rewards',achievement_access:'View achievements',premium_requests:'Submit Premium requests',grant_premium:'Grant Premium status',
      view_rules:'View site rules',submit_reports:'Submit reports',manage_reports:'Manage reports',report_assign:'Assign reports',report_resolve:'Resolve reports',edit_site_rules:'Edit site rules',edit_room_rules:'Edit room rules',leaderboard_access:'View leaderboards',saved_messages:'Access saved messages',advanced_search:'Use advanced search',staff_application_submit:'Submit staff applications',staff_application_review:'Review staff applications',staff_dashboard_access:'Access staff dashboard',staff_notifications:'Manage staff notifications',system_notifications:'Send system notifications',audit_log_access:'View audit logs',audit_log_settings:'Configure audit logs',under_construction_control:'Toggle Under Construction mode',site_hard_refresh:'Use staff site refresh',
      inspect_ip_details:'Inspect IP details',inspect_similar_ips:'Inspect similar-IP insights',view_user_history:'View user history',view_username_history:'View username history',manage_profile_notes:'Manage profile notes',manage_account_locks:'Manage account locks',manage_avatar:'Manage user avatars',delete_accounts:'Delete user accounts',manage_bans:'Ban and unban users',manage_mutes:'Mute and unmute users',manage_kicks:'Kick users',manage_warnings:'Warn users',manage_automated_filters:'Manage automated filters',manage_vpn_proxy_rules:'Manage VPN/proxy rules',manage_multi_account_rules:'Manage multi-account rules',manage_spam_flood_rules:'Manage spam/flood rules',manage_user_feature_exceptions:'Manage individual-user permissions',manage_rank_feature_grants:'Manage rank-based feature grants',manage_individual_feature_grants:'Manage individual feature grants',manage_owner_space:'Access Owner Space',manage_site_refresh:'Manage site refresh',view_system_diagnostics:'View system diagnostics',manage_site_themes:'Manage site themes',manage_economy_settings:'Manage economy settings',manage_premium_settings:'Manage Premium settings',manage_notifications_settings:'Manage notification settings',manage_room_permissions:'Manage room permissions',manage_room_themes:'Manage room themes',manage_room_staff:'Manage room staff',manage_suggestions_settings:'Manage suggestion settings',manage_feature_granting:'Manage Feature Granting'
    };
    const categoryFor={
      send_messages:'Chat & media',emojis_stickers:'Chat & media',chat_file_upload:'Chat & media',gif_sending:'Chat & media',private_messages:'Chat & media',edit_message:'Chat & media',pin_message:'Chat & media',save_message:'Chat & media',react_message:'Chat & media',use_youtube:'Chat & media',
      create_rooms:'Rooms',edit_rooms:'Rooms',delete_rooms:'Rooms',join_rooms:'Rooms',delete_own_room:'Rooms',clear_room:'Rooms',room_announcement:'Rooms',view_pinned:'Rooms',
      friend_wall_posting:'Social & community',wall_post:'Social & community',wall_commenting:'Social & community',wall_liking:'Social & community',wall_upload:'Social & community',profile_like:'Social & community',manage_clubs:'Social & community',enter_private_club:'Social & community',share_gold:'Gold & rewards',
      news_posting:'News & content',manage_news:'News & content',delete_news:'News & content',
      change_avatar:'Accounts & profiles',change_bio:'Accounts & profiles',account_modifications:'Accounts & profiles',change_password:'Accounts & profiles',edit_email:'Accounts & profiles',profile_note:'Accounts & profiles',view_emails:'Accounts & profiles',
      view_online_users:'Staff & moderation',manage_filter_words:'Staff & moderation',manage_filters:'Staff & moderation',premium_granting:'Staff & moderation',reports_management:'Staff & moderation',moderate_users:'Staff & moderation',moderate_user:'Staff & moderation',bypass_filter_words:'Staff & moderation',bypass_mute:'Staff & moderation',delete_message:'Staff & moderation',view_ips:'Staff & moderation',manage_staff_accounts:'Staff & moderation',staff_rank_assignment:'Staff & moderation',invisible_mode:'Staff & moderation',
      manage_xp_level:'Owner tools',manage_ranks:'Owner tools',manage_settings:'Owner tools',manage_gold:'Owner tools',manage_diamonds:'Owner tools',manage_bots:'Owner tools',manage_mal_ai:'Owner tools',manage_aurora:'Owner tools',manage_feature_lab:'Owner tools',clear_history_button:'Owner tools',
       account_register:'Accounts & profiles',account_login:'Accounts & profiles',account_settings:'Accounts & profiles',change_own_password:'Accounts & profiles',change_own_email:'Accounts & profiles',account_export:'Accounts & profiles',manage_sessions:'Security & privacy',view_login_history:'Security & privacy',manage_device_sessions:'Security & privacy',manage_push_notifications:'Notifications',search_users:'Social & community',view_profiles:'Social & community',friend_requests:'Social & community',manage_friends:'Social & community',block_users:'Social & community',nickname_users:'Social & community',profile_status:'Accounts & profiles',profile_frames:'Accounts & profiles',profile_backgrounds:'Accounts & profiles',profile_colors:'Accounts & profiles',profile_pronouns:'Accounts & profiles',profile_showcase:'Accounts & profiles',presence_modes:'Accounts & profiles',ghost_mode:'Accounts & profiles',dead_mode:'Accounts & profiles',
       search_rooms:'Rooms',leave_rooms:'Rooms',room_passwords:'Rooms',room_member_limits:'Rooms',room_rank_restrictions:'Rooms',room_friends_only:'Rooms',room_topics:'Rooms',room_rules:'Rooms',room_staff_list:'Rooms',room_mute_users:'Room staff & moderation',room_kick_users:'Room staff & moderation',room_block_users:'Room staff & moderation',room_edit_rules:'Room staff & moderation',room_persistence:'Rooms',room_themes:'Rooms',room_message_search:'Chat & media',reply_messages:'Chat & media',quote_messages:'Chat & media',delete_own_messages:'Chat & media',copy_messages:'Chat & media',hide_messages:'Chat & media',mention_users:'Chat & media',chat_unread_counts:'Chat & media',chat_attachments:'Chat & media',chat_image_upload:'Chat & media',chat_video_upload:'Chat & media',chat_audio_upload:'Chat & media',chat_youtube_music:'Chat & media',chat_message_search:'Chat & media',chat_message_expiry:'Chat & media',chat_scheduled_messages:'Chat & media',chat_doodle_share:'Games & media',chat_doodle_save:'Games & media',chat_aurora_announcements:'Rooms',
       dm_search:'Private messages',dm_unread_counts:'Private messages',dm_previews:'Private messages',dm_reply:'Private messages',dm_pin:'Private messages',dm_mute:'Private messages',dm_archive:'Private messages',dm_filters:'Private messages',dm_nicknames:'Private messages',dm_preferences:'Private messages',dm_report:'Private messages',inspect_private_messages:'Private messages',manage_dm_reports:'Private messages',
       news_read:'News & content',news_comment:'News & content',news_react:'News & content',news_report:'News & content',news_pin:'News & content',wall_read:'Social & community',wall_comment:'Social & community',wall_react:'Social & community',wall_report:'Social & community',wall_pin:'Social & community',suggestions_submit:'Suggestions & community',suggestions_review:'Suggestions & community',suggestions_set_status:'Suggestions & community',suggestions_notify_submitter:'Suggestions & community',
       games_access:'Games & media',gravity_run:'Games & media',doodle_studio_save:'Games & media',doodle_studio_share:'Games & media',gif_search:'Games & media',media_embeds:'Games & media',premium_access:'Gold & rewards',vip_access:'Gold & rewards',gold_wallet:'Gold & rewards',gold_catalogue:'Gold & rewards',gold_purchase:'Gold & rewards',gold_equip:'Gold & rewards',gold_transaction_history:'Gold & rewards',daily_rewards:'Gold & rewards',achievement_access:'Gold & rewards',premium_requests:'Gold & rewards',grant_premium:'Staff & moderation',view_rules:'Safety & reports',submit_reports:'Safety & reports',manage_reports:'Safety & reports',report_assign:'Safety & reports',report_resolve:'Safety & reports',edit_site_rules:'Safety & reports',edit_room_rules:'Safety & reports',leaderboard_access:'Social & community',saved_messages:'Chat & media',advanced_search:'Social & community',staff_application_submit:'Staff & moderation',staff_application_review:'Staff & moderation',staff_dashboard_access:'Staff & moderation',staff_notifications:'Notifications',system_notifications:'Notifications',audit_log_access:'Staff & moderation',audit_log_settings:'Owner tools',under_construction_control:'Owner tools',site_hard_refresh:'Staff & moderation',
       inspect_ip_details:'Security & privacy',inspect_similar_ips:'Security & privacy',view_user_history:'Security & privacy',view_username_history:'Security & privacy',manage_profile_notes:'Staff & moderation',manage_account_locks:'Security & privacy',manage_avatar:'Accounts & profiles',delete_accounts:'Owner tools',manage_bans:'Staff & moderation',manage_mutes:'Staff & moderation',manage_kicks:'Staff & moderation',manage_warnings:'Staff & moderation',manage_automated_filters:'Staff & moderation',manage_vpn_proxy_rules:'Security & privacy',manage_multi_account_rules:'Security & privacy',manage_spam_flood_rules:'Staff & moderation',manage_user_feature_exceptions:'Owner tools',manage_rank_feature_grants:'Owner tools',manage_individual_feature_grants:'Owner tools',manage_owner_space:'Owner tools',manage_site_refresh:'Owner tools',view_system_diagnostics:'Owner tools',manage_site_themes:'Owner tools',manage_economy_settings:'Owner tools',manage_premium_settings:'Owner tools',manage_notifications_settings:'Owner tools',manage_room_permissions:'Owner tools',manage_room_themes:'Owner tools',manage_room_staff:'Owner tools',manage_suggestions_settings:'Owner tools',manage_feature_granting:'Owner tools'
    };
    const ranks=d.ranks||['MEMBER','VIP','PREMIUM','MOD','ADMIN','SUPER_ADMIN','ELITE','COOWNER','OWNER'];
    const rankLabels={MEMBER:'User',VIP:'VIP',VERIFIED:'Verified',PREMIUM:'Premium',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'};
    const keys=Object.keys(d.features||{}).filter(key=>!['schedule_message','expire_message'].includes(key)), categories={};
    keys.forEach(key=>{const category=categoryFor[key]||'Other site features';if(!categories[category])categories[category]=[];categories[category].push(key);});
    function renderRow(key){
      const allowed=d.grants?.[key]||[];
      const name=labels[key]||key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
      const description=descriptions[key]||'Select exactly which ranks can use this feature.';
      return '<div class="feature-grant-row" data-feature-row="'+esc(key)+'" data-feature-search="'+esc((name+' '+key+' '+description).toLowerCase())+'"><div><b>'+esc(name)+'</b><small>'+esc(description)+'</small></div><div class="feature-grant-rank-checks">'+ranks.map(rank=>'<label><input type="checkbox" data-grant-rank="'+esc(key)+'" value="'+rank+'" '+(allowed.includes(rank)?'checked':'')+'> '+esc(rankLabels[rank]||rank)+'</label>').join('')+'</div></div>';
    }
    const grouped=Object.entries(categories).map(([name,items])=>'<details class="grant-category" '+(name==='Chat & media'?'open':'')+'><summary>'+esc(name)+' <span class="muted">('+items.length+')</span></summary>'+items.map(renderRow).join('')+'</details>').join('');
    modal('<div class="feature-grant-modal feature-grant-simple"><h2>🧩 Feature Access</h2><p class="muted">Choose the exact ranks allowed to use each feature. Select multiple ranks when needed. Developer and the protected owner account keep built-in access.</p><label class="feature-grant-search-label">🔎 Find a feature<input id="featureGrantSearch" type="search" placeholder="Search messages, rooms, gold, reports…"></label><div class="feature-grant-summary">'+keys.length+' feature controls · Changes are saved together</div><div id="featureGrantCategories">'+(grouped||'<p class="muted">No feature controls are available.</p>')+'</div><div class="toolbar feature-grant-footer"><button class="primary" id="saveAllFeatureGrants">Save all changes</button><button class="mini" id="closeFeatureGrants">Close</button></div><p class="muted feature-grant-note">These are exact rank permissions. Individual account exceptions are managed separately in User Permissions.</p></div>');
    const search=mcGetById('featureGrantSearch');
    search?.addEventListener('input',()=>{
      const query=search.value.trim().toLowerCase();
      document.querySelectorAll('[data-feature-row]').forEach(el=>{el.hidden=!!query&&!el.dataset.featureSearch.includes(query);});
      document.querySelectorAll('#featureGrantCategories .grant-category').forEach(el=>{const visible=el.querySelectorAll('[data-feature-row]:not([hidden])').length;el.hidden=visible===0;if(query&&visible)el.open=true;});
    });
    mcGetById('closeFeatureGrants')?.addEventListener('click',()=>mcGetById('modal')?.classList.add('hidden'));
    mcGetById('saveAllFeatureGrants')?.addEventListener('click',async event=>{
      const button=event.currentTarget;button.disabled=true;button.textContent='Saving…';
      try{
        const grants={};keys.forEach(key=>{grants[key]=[...document.querySelectorAll('[data-grant-rank="'+key+'"]:checked')].map(input=>input.value);});
        await api('/api/owner/feature-grants',{method:'PUT',body:JSON.stringify({grants})});
        toast('All feature access settings saved.');await ownerFeatureGrants();
      }catch(error){toast(error.message||'Could not save feature access.');button.disabled=false;button.textContent='Save all changes';}
    });
  }catch(error){toast(error.message||'Could not load feature access.');}
}
async function toggleFriendsDropdown(refresh=false){
  const box=mcGetById("topFriendsDropdown");if(!box)return;
  if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
  mcGetById("topMessagesDropdown")?.classList.add("hidden");mcGetById("notificationDropdown")?.classList.add("hidden");mcGetById("reportDropdown")?.classList.add("hidden");
  try{
    const d=await api("/api/friends");
    const incoming=d.incoming||[],outgoing=d.outgoing||[];
    const activeTab=box.dataset.activeTab==="outgoing"?"outgoing":"incoming";
    const searchOpen=box.dataset.searchOpen==="true";
    const person=(u,kind)=>`<article class="friend-request-card" data-friend-hub-row data-search="${esc([u.displayName,u.username,u.rank].join(" ").toLowerCase())}">
      <div class="friend-request-person">${avatar(u)}<div class="friend-request-identity"><b>${esc(u.displayName||u.username)}</b><span>@${esc(u.username)}</span><div class="friend-request-meta"><span class="friend-request-rank">${rank(u.rank)}</span><span class="friend-request-presence"><i class="${u.online?"is-online":""}"></i>${u.online?"Online":"Offline"}</span></div></div></div>
      <div class="friend-request-actions">${kind==="incoming"?`<button class="mini primary" data-friend-accept="${esc(u.id)}">Accept</button><button class="mini danger" data-friend-decline="${esc(u.id)}">Decline</button>`:`<span class="friend-request-pending">⌛ Pending</span><button class="mini" data-friend-cancel="${esc(u.id)}">Cancel request</button>`}</div>
    </article>`;
    const list=activeTab==="incoming"?incoming:outgoing;
    box.innerHTML=`<div class="notification-dropdown-head friend-request-head"><div><b>Friends</b><small class="notification-unread-summary">Manage your requests</small></div><div class="dm-header-tools"><button class="mini" id="refreshFriendsHub" type="button" title="Refresh" aria-label="Refresh">↻</button><button class="mini" id="toggleFriendHubSearch" type="button" title="Search requests" aria-label="Search requests" aria-expanded="${searchOpen}">⌕</button></div></div>
      <div class="friend-request-tabs" role="tablist" aria-label="Friend requests"><button type="button" role="tab" data-friend-tab="incoming" aria-selected="${activeTab==="incoming"}">Incoming <span>${incoming.length}</span></button><button type="button" role="tab" data-friend-tab="outgoing" aria-selected="${activeTab==="outgoing"}">Outgoing <span>${outgoing.length}</span></button></div>
      <input class="friend-hub-search" id="friendHubSearch" type="search" style="display:${searchOpen?"block":"none"}" placeholder="Search requests…" aria-label="Search friend requests">
      <div class="friend-request-list">${list.length?list.map(u=>person(u,activeTab)).join(""):`<div class="friend-request-empty"><span>${activeTab==="incoming"?"✉":"↗"}</span><b>No ${activeTab} requests</b><small>${activeTab==="incoming"?"New friend requests will appear here.":"Requests you send will appear here."}</small></div>`}</div>`;
    box.dataset.activeTab=activeTab;box.dataset.searchOpen=String(searchOpen);
    box.classList.remove("hidden");
    const applySearch=()=>{const q=(box.querySelector("#friendHubSearch")?.value||"").trim().toLowerCase();box.querySelectorAll("[data-friend-hub-row]").forEach(el=>el.classList.toggle("hidden",!el.dataset.search.includes(q)));};
    box.querySelector("#friendHubSearch")?.addEventListener("input",applySearch);
    box.querySelectorAll("[data-friend-tab]").forEach(b=>b.addEventListener("click",()=>{box.dataset.activeTab=b.dataset.friendTab;toggleFriendsDropdown(true);}));
    box.querySelector("#toggleFriendHubSearch")?.addEventListener("click",()=>{
      const input=box.querySelector("#friendHubSearch"),open=input?.style.display==="none";
      if(input){input.style.display=open?"block":"none";input.classList.toggle("hidden",!open);}
      box.dataset.searchOpen=String(open);box.querySelector("#toggleFriendHubSearch")?.setAttribute("aria-expanded",String(open));
      if(open)input?.focus();else if(input){input.value="";applySearch();}
    });
    box.querySelector("#refreshFriendsHub")?.addEventListener("click",()=>toggleFriendsDropdown(true));
    box.querySelectorAll("[data-friend-accept]").forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api("/api/friends/"+encodeURIComponent(b.dataset.friendAccept)+"/accept",{method:"POST"});toast("Friend request accepted.");await toggleFriendsDropdown(true);await loadNotifications();}catch(e){b.disabled=false;toast(e.message)}});
    box.querySelectorAll("[data-friend-decline],[data-friend-cancel]").forEach(b=>b.onclick=async()=>{b.disabled=true;const id=b.dataset.friendDecline||b.dataset.friendCancel;try{await api("/api/friends/"+encodeURIComponent(id),{method:"DELETE"});toast(b.hasAttribute("data-friend-cancel")?"Friend request cancelled.":"Request declined.");await toggleFriendsDropdown(true);await loadNotifications();}catch(e){b.disabled=false;toast(e.message)}});
  }catch(e){box.innerHTML=`<div class="notification-dropdown-head"><b>Friends</b></div><p class="muted">${esc(e.message||"Could not load friends.")}</p>`;box.classList.remove("hidden");}
}
async function toggleMessagesDropdown(refresh=false){
  const box=mcGetById("topMessagesDropdown");if(!box)return;
  if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
  mcGetById("topFriendsDropdown")?.classList.add("hidden");mcGetById("notificationDropdown")?.classList.add("hidden");mcGetById("reportDropdown")?.classList.add("hidden");
  try{
    const d=await api("/api/dm/conversations");
    const prefs=dmPrefs();
    const filterKey="mc_dm_header_filter_"+String(state.user?.id||"");
    const activeFilter=safeStorage.getItem(filterKey)||"all";
    const lastOpenedId=safeStorage.getItem("mc_dm_last_opened_"+String(state.user?.id||""))||"";
    const messageTime=c=>Number(c.lastMessage?.time||c.lastMessage?.createdAt||c.lastMessage?.created_at||0);
    const all=(d.conversations||[]).slice().sort((a,b)=>{
      const priority=c=>Number(Number(c.unreadCount||0)>0)?2:(String(c.user?.id)===lastOpenedId?1:0);
      return priority(b)-priority(a) || messageTime(b)-messageTime(a);
    });
    const nicknames=(await api('/api/private-nicknames').catch(()=>({nicknames:{}}))).nicknames||{};
    const filters=[["all","▤","All"],["unread","●","Unread"],["pinned","📌","Pinned"],["archived","▣","Archived"],["muted","🔕","Muted"]];
    const visible=all.filter(c=>{
      const id=String(c.user?.id),unread=Number(c.unreadCount||0)>0,archived=!!prefs.archived?.[id];
      if(activeFilter==="archived")return archived;
      if(archived)return false;
      if(activeFilter==="unread")return unread;
      if(activeFilter==="pinned")return !!prefs.pinned?.[id];
      if(activeFilter==="muted")return !!prefs.muted?.[id];
      return true;
    }).slice(0,20);
    const unreadCount=all.reduce((n,c)=>n+Number(c.unreadCount||0),0);
    const filtersOpen=box.dataset.filtersOpen==="true";
    box.innerHTML=`<div class="notification-dropdown-head"><div><b>✉ Messages</b><small class="notification-unread-summary">${unreadCount} unread</small></div><div class="dm-header-tools"><button class="mini" id="refreshHeaderDM" type="button" title="Refresh conversations">↻</button><button class="mini" id="toggleHeaderDMFilters" type="button" title="Conversation filters" aria-label="Conversation filters" aria-expanded="${filtersOpen}">⚙</button></div></div>
      <div class="dm-header-filters ${filtersOpen?'':'hidden'}" id="dmHeaderFilters" role="group" aria-label="Filter conversations">${filters.map(([key,icon,label])=>`<button type="button" class="dm-header-filter ${activeFilter===key?'active':''}" data-header-filter="${key}" title="${label}" aria-label="${label}" aria-pressed="${activeFilter===key}"><span>${icon}</span><small>${label}</small></button>`).join("")}</div>
      <div class="dm-header-conversations">${visible.map(c=>{
        const u=c.user||{},id=String(u.id),last=c.lastMessage||{},preview=c.lastMessage?"Private message":"Start a conversation";
        const pinned=!!prefs.pinned?.[id],muted=!!prefs.muted?.[id],archived=!!prefs.archived?.[id];
        return `<article class="dm-header-row">
          <button type="button" class="dm-header-avatar" data-header-profile="${esc(id)}" title="Open ${esc(u.displayName||u.username||'user')}'s profile" aria-label="Open profile of ${esc(u.displayName||u.username||'user')}">${avatar(u)}</button>
          <button type="button" class="notification-dropdown-item dm-header-item ${Number(c.unreadCount||0)?'unread':''}" data-header-dm="${esc(id)}"><b>${esc(nicknames[id]||u.displayName||u.username||'User')} ${Number(c.unreadCount||0)?'<span class="dm-unread-badge">'+Number(c.unreadCount)+'</span>':''}</b>${last.time||last.createdAt||last.created_at?'<small>'+esc(fmt(last.time||last.createdAt||last.created_at))+'</small>':''}</button>
          <div class="dm-header-actions"><button type="button" class="mini" data-header-pref="pinned" data-id="${esc(id)}" title="${pinned?'Unpin':'Pin'} conversation" aria-label="${pinned?'Unpin':'Pin'} conversation">${pinned?'📌':'＋'}</button><button type="button" class="mini" data-header-pref="muted" data-id="${esc(id)}" title="${muted?'Unmute':'Mute'} notifications" aria-label="${muted?'Unmute':'Mute'} notifications">${muted?'🔕':'🔔'}</button><button type="button" class="mini" data-header-pref="archived" data-id="${esc(id)}" title="${archived?'Unarchive':'Archive'} conversation" aria-label="${archived?'Unarchive':'Archive'} conversation">${archived?'↩':'▣'}</button></div>
        </article>`;
      }).join("")||'<p class="muted notification-empty">No conversations in this filter.</p>'}</div>`;
    box.classList.remove("hidden");
    box.dataset.filtersOpen=String(filtersOpen);
    box.querySelector("#refreshHeaderDM")?.addEventListener("click",()=>toggleMessagesDropdown(true));
    box.querySelector("#toggleHeaderDMFilters")?.addEventListener("click",()=>{
      const panel=box.querySelector("#dmHeaderFilters"),button=box.querySelector("#toggleHeaderDMFilters");
      const open=panel?.classList.toggle("hidden")===false;
      box.dataset.filtersOpen=String(open);
      button?.setAttribute("aria-expanded",String(open));
    });
    box.querySelectorAll("[data-header-profile]").forEach(b=>b.addEventListener("click",event=>{
      event.stopPropagation();openUser(b.dataset.headerProfile);
    }));
    box.querySelectorAll("[data-header-filter]").forEach(b=>b.addEventListener("click",()=>{safeStorage.setItem(filterKey,b.dataset.headerFilter);toggleMessagesDropdown(true);}));
    box.querySelectorAll("[data-header-dm]").forEach(b=>b.onclick=()=>{box.classList.add("hidden");openDM(b.dataset.headerDm)});
    box.querySelectorAll("[data-header-pref]").forEach(b=>b.addEventListener("click",()=>{const kind=b.dataset.headerPref,id=b.dataset.id,p=dmPrefs();dmSetPref(kind,id,!p[kind]?.[id]);toggleMessagesDropdown(true);}));
  }catch(e){box.innerHTML=`<div class="notification-dropdown-head"><b>✉ Messages</b></div><p class="muted">${esc(e.message||"Could not load private messages.")}</p>`;box.classList.remove("hidden");}
}

async function toggleReportDropdown(refresh=false){
  const box=mcGetById("reportDropdown"); if(!box)return;
  if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
  try{
    const d=await api("/api/staff/dashboard");
    const allReports=d.reports||[];
    const openCount=allReports.filter(r=>String(r.status||"OPEN").toUpperCase()==="OPEN").length;
    const renderReports=(query="",status="OPEN")=>{
      const q=String(query||"").trim().toLowerCase();
      const filtered=allReports.filter(r=>{
        const st=String(r.status||"OPEN").toUpperCase();
        if(status!=="ALL"&&st!==status)return false;
        const snap=r.messageSnapshot||{};
        const hay=[r.category,r.reporterUsername,r.reportedUserUsername,r.reason,r.messagePreview,snap.text,r.assignedToUsername].join(" ").toLowerCase();
        return !q||hay.includes(q);
      }).slice(0,100);
      const rows=filtered.map(r=>{
        const snap=r.messageSnapshot||{};
        if(r.kind==="profile"){const st=String(r.status||"OPEN").toUpperCase();return `<article class="report-dropdown-item report-manager-item profile-report-card"><div class="profile-report-card-head"><b>🚩 User Report · @${esc(r.reportedUserUsername||"Unknown")}</b><span class="report-status-pill">${esc(st)}</span></div><div class="profile-report-card-meta"><span><small>Reported by</small><b>@${esc(r.reporterUsername||"Unknown")}</b></span><span><small>Date</small><b>${esc(fmt(r.time))}</b></span></div><div class="profile-report-card-reason"><small>REPORT DETAILS</small><p>${esc(r.reason||"No details provided")}</p></div><div class="toolbar report-manager-actions">${r.reportedUserId?`<button class="mini" data-report-moderate="${esc(r.reportedUserId)}">Moderate</button>`:""}<button class="mini" data-report-evidence-message="${esc(r.id)}">Evidence</button><button class="mini" data-report-assign="${esc(r.id)}">Assign Staff</button>${st!=="RESOLVED"&&st!=="DISMISSED"?`<button class="mini primary" data-report-resolve="${esc(r.id)}">Resolve</button>`:""}</div></article>`;}

        const who=r.reportedUserUsername||snap.username||"Unknown";
        const category=r.category||(r.conversationUserId?"Private message":r.messageId?"Message":"Profile");
        const st=String(r.status||"OPEN").toUpperCase();
        return `<article class="report-dropdown-item report-manager-item">
          <div class="report-dropdown-copy"><b>${esc(category)} · @${esc(who)}</b><span>${esc(snap.text||r.messagePreview||r.reason||"No report text supplied")}</span>
          <small>Reported by @${esc(r.reporterUsername||"Unknown")} · ${fmt(r.time)} · ${esc(st)}</small>
          <small>Reason: ${esc(r.reason||"No reason supplied")}${r.assignedToUsername?' · Assigned to @'+esc(r.assignedToUsername):''}</small>
          ${r.conversationUserId?'<small class="report-evidence-hint"></small>':""}</div>
          <div class="toolbar report-manager-actions">
          ${r.conversationUserId?`<button class="mini" data-report-evidence="${esc(r.id)}">Evidence</button>`:`<button class="mini" data-report-evidence-message="${esc(r.id)}">Evidence</button>`}
          ${r.reportedUserId?`<button class="mini" data-report-moderate="${esc(r.reportedUserId)}">Moderate</button>`:""}
          <button class="mini" data-report-assign="${esc(r.id)}">Assign Staff</button>
          
          ${st!=="RESOLVED"?`<button class="mini primary" data-report-resolve="${esc(r.id)}">Resolve</button>`:""}
          </div></article>`;
      }).join("");
      const list=box.querySelector("#reportManagerList");
      if(list)list.innerHTML=rows||'<p class="muted notification-empty">No reports match these filters.</p>';
      const count=box.querySelector("#reportManagerCount");
      if(count)count.textContent=`Showing ${filtered.length} of ${allReports.length} reports`;
      box.querySelectorAll("[data-report-moderate]").forEach(b=>b.onclick=()=>{box.classList.add("hidden");moderate(b.dataset.reportModerate);});
      box.querySelectorAll("[data-report-evidence]").forEach(b=>b.onclick=()=>{box.classList.add("hidden");viewPrivateMessageReport(b.dataset.reportEvidence);});
      box.querySelectorAll("[data-report-evidence-message]").forEach(b=>b.onclick=()=>{box.classList.add("hidden");viewReportEvidence(b.dataset.reportEvidenceMessage);});
      box.querySelectorAll("[data-report-resolve]").forEach(b=>b.onclick=async()=>{await resolveReport(b.dataset.reportResolve);await toggleReportDropdown(true);});
      box.querySelectorAll("[data-report-assign]").forEach(b=>b.onclick=async()=>{await assignReport(b.dataset.reportAssign);await toggleReportDropdown(true);});
    };
    const filtersOpen=box.dataset.filtersOpen==="true";
    box.innerHTML=`<div class="notification-dropdown-head"><div><b>⚑ Report Management</b><small class="notification-unread-summary">${openCount} open · ${allReports.length} total</small></div><div class="dm-header-tools"><button class="mini" id="refreshReportManager" title="Refresh reports" aria-label="Refresh reports">↻</button><button class="mini" id="toggleReportFilters" title="Report filters and search" aria-label="Report filters and search" aria-expanded="${filtersOpen}">⚙</button></div></div>
      <div class="report-manager-tools" id="reportManagerTools" style="display:${filtersOpen?'grid':'none'}"><input type="search" id="reportManagerSearch" placeholder="Search reports, users, reasons…" aria-label="Search reports"><select id="reportManagerStatus" aria-label="Filter report status"><option value="OPEN">Open reports</option><option value="ALL">All reports</option><option value="RESOLVED">Resolved</option><option value="DISMISSED">Dismissed</option></select><small id="reportManagerCount"></small></div>
      <div id="reportManagerList" class="report-manager-list"></div>`;
    box.dataset.filtersOpen=String(filtersOpen);
    box.classList.remove("hidden");
    box.querySelector("#reportManagerSearch")?.addEventListener("input",e=>renderReports(e.target.value,box.querySelector("#reportManagerStatus")?.value||"OPEN"));
    box.querySelector("#reportManagerStatus")?.addEventListener("change",e=>renderReports(box.querySelector("#reportManagerSearch")?.value||"",e.target.value));
    box.querySelector("#toggleReportFilters")?.addEventListener("click",()=>{
      const panel=box.querySelector("#reportManagerTools"),open=panel?.style.display==="none";
      if(panel){panel.style.display=open?"grid":"none";panel.classList.toggle("hidden",!open);}
      box.dataset.filtersOpen=String(open);box.querySelector("#toggleReportFilters")?.setAttribute("aria-expanded",String(open));
    });
    box.querySelector("#refreshReportManager")?.addEventListener("click",()=>toggleReportDropdown(true));
    renderReports();
  }catch(e){box.innerHTML=`<div class="notification-dropdown-head"><b>⚑ Report Management</b></div><p class="muted">${esc(e.message||"Reports are available to authorized staff only.")}</p>`;box.classList.remove("hidden");}
}

function notificationCategory(n){const t=String(n?.type||"").toLowerCase();if(["message","mention","reply","dm","private-message"].some(x=>t.includes(x)))return "messages";if(["friend","profile","wall","visit","social","request"].some(x=>t.includes(x)))return "social";return "system";}
function notificationFilterMarkup(scope){return `<div class="notification-filters" role="tablist" aria-label="Filter notifications"><button type="button" class="active" data-notif-filter="all" data-filter-scope="${scope}">All</button><button type="button" data-notif-filter="unread" data-filter-scope="${scope}">Unread</button><button type="button" data-notif-filter="messages" data-filter-scope="${scope}">Messages</button><button type="button" data-notif-filter="social" data-filter-scope="${scope}">Social</button><button type="button" data-notif-filter="system" data-filter-scope="${scope}">System</button></div>`;}
function bindNotificationFilters(root,scope){root?.querySelectorAll('[data-notif-filter]').forEach(btn=>btn.addEventListener('click',()=>{root.querySelectorAll('[data-notif-filter]').forEach(x=>x.classList.toggle('active',x===btn));const filter=btn.dataset.notifFilter;root.querySelectorAll('[data-notif-row]').forEach(row=>{const show=filter==='all'||(filter==='unread'&&row.dataset.unread==='true')||row.dataset.category===filter;row.classList.toggle('filter-hidden',!show);});}));}
function notificationActorLabel(n){return n?.system?(String(n.type||"").toLowerCase()==="system-announcement"?"Maleficent Chat":"System"):String(n?.actorName||n?.title||n?.type||"Notification");}
function notificationAvatarMarkup(n,small=false){const size=small?"notification-avatar-sm":"notification-avatar";if(n?.avatar)return `<span class="notification-avatar-wrap ${small?'compact':''}"><img class="${size}" src="${esc(n.avatar)}" alt="" loading="lazy" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('avatar-fallback');this.parentElement.textContent='${esc((notificationActorLabel(n)||'?').slice(0,1).toUpperCase())}'"></span>`;const glyph=n?.system?"🤖":esc((notificationActorLabel(n)||"?").slice(0,1).toUpperCase());return `<span class="notification-avatar-wrap ${small?'compact':''} ${n?.system?'notification-system-avatar':'notification-default-avatar'}"><span class="${size} notification-avatar-fallback">${glyph}</span></span>`;}
function notificationKindIcon(n){return ({warning:"⚠️",moderation:"🛡️",gold:"💎",gift:"🎁",level:"⬆️",achievement:"🏆",wall:"📝",profile:"👤","profile-visit":"👁️",message:"💌",mention:"@","system-announcement":"📢"}[String(n?.type||"").toLowerCase()]||"🔔");}

/* ---------------- NOTIFICATIONS ---------------- */

let topDMUnreadRefreshBusy=false;
async function refreshTopDMUnreadBadge(){
  if(!state.user||topDMUnreadRefreshBusy)return;
  topDMUnreadRefreshBusy=true;
  try{
    // The conversations endpoint already powers the inbox dropdown; use its
    // per-conversation unread counts so the header badge matches what users see.
    const data=await api("/api/dm/conversations");
    const conversations=Array.isArray(data.conversations)?data.conversations:[];
    const count=conversations.reduce((total,conversation)=>total+Math.max(0,Number(conversation.unreadCount)||0),0);
    for(const id of ["topDmDot","dmDot"]){
      const el=mcGetById(id);if(!el)continue;
      el.textContent=count>99?"99+":String(count);
      el.classList.toggle("count-badge",count>0);
      el.style.setProperty("display",count>0?"inline-flex":"none","important");
      el.setAttribute("aria-label",count+" unread private messages");
    }
  }catch(error){console.warn("Private-message badge refresh failed:",error?.message||error);}
  finally{topDMUnreadRefreshBusy=false;}
}
let notificationRefreshPromise=null;
let pendingWarningFetch=null;
async function loadPendingWarning(){
  if(!state.user||activeWarningNotificationId)return;
  if(pendingWarningFetch)return pendingWarningFetch;
  pendingWarningFetch=(async()=>{
    try{
      const data=await api("/api/warnings/pending");
      const warnings=Array.isArray(data.warnings)?data.warnings:[];
      if(!activeWarningNotificationId&&warnings.length)showPersistentWarning(warnings[0]);
    }finally{pendingWarningFetch=null;}
  })();
  return pendingWarningFetch;
}
// Re-check after browser restores the page from cache/background and periodically
// while signed in. The server's unread warning row is the source of truth.
if(!window.__mcWarningPersistenceBound){
  window.__mcWarningPersistenceBound=true;
  window.addEventListener("pageshow",()=>{if(state.user)loadPendingWarning().catch(()=>{});});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&state.user)loadPendingWarning().catch(()=>{});});
}

async function loadNotifications() {
  // This runs on a timer and socket reconnects. Do not hit authenticated APIs
  // while the login screen is active, or start duplicate sets of requests.
  if (!state.user) return;
  if(notificationRefreshPromise)return notificationRefreshPromise;
  notificationRefreshPromise=(async()=>{
  try {
    const [data,unreadData,dm,staffCounts,friendsData]=await Promise.all([
      api("/api/notifications"),
      api("/api/notifications/unread").catch(()=>null),
      api("/api/dm/unread-count").catch(()=>({count:0})),
      api("/api/staff/unread-count").catch(()=>({reports:0,staffNotifications:0,total:0})),
      api("/api/friends").catch(()=>({incoming:[]}))
    ]);
    // Fall back to the main notification response if the unread-only endpoint is unavailable.
    const unread=unreadData?.notifications || (data.notifications||[]).filter(n=>!n.read);
    const pendingWarnings=unread.filter(n=>String(n.type||"").toLowerCase()==="warning").sort((x,y)=>new Date(x.time||0)-new Date(y.time||0));
    if(!activeWarningNotificationId&&pendingWarnings.length)showPersistentWarning(pendingWarnings[0]);
    const notificationStaffCount=unread.filter(n=>["report","moderation","staff"].includes(n.type)).length;
    const reportCount=Math.max(Number(staffCounts.reports||0),notificationStaffCount);
    const counts={dm:Number(dm.count||0),report:reportCount,all:unread.length,friends:(friendsData.incoming||[]).length};
    const setBubble=(id,count)=>{
      const el=mcGetById(id);
      if(!el)return;
      el.textContent=count>99?'99+':String(count);
      el.classList.toggle('count-badge',count>0);
      el.style.setProperty('display',count>0?'inline-flex':'none','important');
      el.setAttribute('aria-label',`${count} unread notifications`);
    };
    setBubble("notifDot",counts.all);
    setBubble("topNotifDot",counts.all);
    setBubble("topDmDot",counts.dm);
    setBubble("topFriendDot",counts.friends);
    setBubble("dmDot",counts.dm);
    setBubble("reportDot",counts.report);
    setBubble("topReportDot",counts.report);
    if(mcGetById("topNotifDot")) mcGetById("topNotifDot").classList.toggle("green",counts.all>0);
  } catch(error) {
    console.warn("Notification refresh failed",error);
    // Keep the last known badge if a transient request fails; retry on resume.
  } finally {
    notificationRefreshPromise=null;
  }
  })();
  return notificationRefreshPromise;
}
// Refresh counts immediately when the app returns to the foreground.
if(!window.__mcNotificationBadgeResumeBound){
  window.__mcNotificationBadgeResumeBound=true;
  window.addEventListener("pageshow",()=>{if(state.user)loadNotifications().catch(()=>{});});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&state.user)loadNotifications().catch(()=>{});});
}
// Notification counters are a background convenience, not a live chat
// transport. Polling five APIs every 5 seconds was creating needless load.
// Opening notification views and socket reconnects refresh immediately.
setInterval(()=>{if(state.user&&!document.hidden)loadNotifications();},30000);
setInterval(()=>{if(state.user&&!document.hidden)refreshTopDMUnreadBadge();},30000);
setTimeout(()=>{if(state.user){loadNotifications();refreshTopDMUnreadBadge();}},1200);

async function toggleNotificationDropdown(){
  const box=mcGetById('notificationDropdown');if(!box)return;
  if(!box.classList.contains('hidden')){box.classList.add('hidden');return;}
  box.innerHTML='<div class="notification-dropdown-head"><b>🔔 Notifications</b></div><p class="muted notification-empty">Loading notifications…</p>';
  box.classList.remove('hidden');
  try{
    const data=await api('/api/notifications');
    const rows=Array.isArray(data.notifications)?data.notifications.slice(0,20):[];
    const unreadCount=rows.filter(n=>!n.read).length;
    box.innerHTML=`<div class="notification-dropdown-head"><div><b>🔔 Notifications</b><small class="notification-unread-summary">${unreadCount} unread</small></div><div class="notification-dropdown-tools"><button class="mini" id="dropdownMarkAll" type="button" ${unreadCount?'':'disabled'}>Mark all read</button><button class="mini danger" id="dropdownClearAll" type="button" ${rows.length?'':'disabled'}>Clear all</button></div></div><div class="notification-dropdown-list">${rows.map(n=>`<div class="notification-dropdown-card ${n.read?'':'unread'}" data-notif-row data-category="${notificationCategory(n)}" data-unread="${!n.read}" data-notification-row="${esc(n.id)}">${notificationAvatarMarkup(n,true)}<span class="notification-dropdown-copy"><b>${esc(notificationActorLabel(n))}</b><span>${esc(n.text||n.message||n.title||'')}</span><small>${fmt(n.time)}</small></span><i class="notification-dropdown-kind">${notificationKindIcon(n)}</i><div class="notification-dropdown-actions"><button class="mini" data-dropdown-read="${esc(n.id)}" type="button" title="Mark as read">${n.read?'✓':'○'}</button><button class="mini danger" data-dropdown-delete="${esc(n.id)}" type="button" title="Delete">×</button></div></div>`).join('')||'<p class="muted notification-empty">✨ You’re all caught up.</p>'}</div>`;

    box.querySelectorAll('[data-dropdown-read]').forEach(button=>button.addEventListener('click',async event=>{event.stopPropagation();try{await api('/api/notifications/'+encodeURIComponent(button.dataset.dropdownRead)+'/read',{method:'PATCH'});await loadNotifications();await toggleNotificationDropdown();}catch(e){toast(e.message||'Could not mark notification read.');}}));
    box.querySelectorAll('[data-dropdown-delete]').forEach(button=>button.addEventListener('click',async event=>{event.stopPropagation();try{await api('/api/notifications/'+encodeURIComponent(button.dataset.dropdownDelete),{method:'DELETE'});await loadNotifications();await toggleNotificationDropdown();}catch(e){toast(e.message||'Could not delete notification.');}}));
    box.querySelectorAll('[data-notification-row]').forEach(row=>row.addEventListener('click',async event=>{if(event.target.closest('.notification-dropdown-actions'))return;try{await api('/api/notifications/'+encodeURIComponent(row.dataset.notificationRow)+'/read',{method:'PATCH'});await loadNotifications();box.classList.add('hidden');}catch(e){toast(e.message||'Could not open notification.');}}));
    mcGetById('dropdownMarkAll')?.addEventListener('click',async event=>{event.stopPropagation();try{await api('/api/notifications/read',{method:'POST'});await loadNotifications();await toggleNotificationDropdown();toast('All notifications marked as read.');}catch(err){toast(err.message||'Could not update notifications.');}});
    mcGetById('dropdownClearAll')?.addEventListener('click',async event=>{event.stopPropagation();if(!confirm('Clear all notifications?'))return;try{await api('/api/notifications',{method:'DELETE'});await loadNotifications();await toggleNotificationDropdown();toast('Notifications cleared.');}catch(err){toast(err.message||'Could not clear notifications.');}});
  }catch(error){box.innerHTML='<div class="notification-dropdown-head"><b>🔔 Notifications</b></div><p class="muted notification-empty">'+esc(error.message||'Could not load notifications.')+'</p>';box.classList.remove('hidden');}
}

async function showPinnedMessages(){
  try{ const data=await api(`/api/rooms/${encodeURIComponent(state.currentRoom)}/pinned`); const pinned=data.messages||[]; modal(`<h2>📌 Pinned messages</h2><p class="muted">Pinned messages in ${esc(state.rooms.find(r=>String(r.id)===String(state.currentRoom))?.name||'this room')}.</p><div class="pinned-list">${pinned.map(m=>`<button class="pinned-result" onclick="closeModal();jumpToMessage('${esc(m.id)}')"><b>${esc(m.displayName||m.username)}</b><small>${fmt(m.time)}</small><span>${esc(m.text||'📎 Attachment')}</span></button>`).join('')||'<p class="muted">No pinned messages in this room.</p>'}</div>`); }catch(e){toast(e.message)}
}
function extractYoutubeVideoId(value){
  const raw=String(value||"").trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(raw))return raw;
  try{
    const url=new URL(/^https?:\/\//i.test(raw)?raw:"https://"+raw);
    const host=url.hostname.toLowerCase().replace(/^www\./,"");
    if(!["youtu.be","m.youtube.com","music.youtube.com","youtube.com","youtube-nocookie.com"].includes(host))return "";
    const id=host==="youtu.be"?url.pathname.split("/").filter(Boolean)[0]:
      (url.searchParams.get("v")||url.pathname.match(/\/(?:embed|shorts|live|v)\/([^/?]+)/i)?.[1]);
    return /^[A-Za-z0-9_-]{11}$/.test(String(id||""))?String(id):"";
  }catch{return "";}
}
function openYoutubePanel(dmTarget=null){
  const roomId=dmTarget?null:state.currentRoom;
  modal(`<div class="youtube-panel"><h2>▶️ YouTube</h2><p class="muted">Search for a video or paste a YouTube video, Shorts or live link.</p><div class="toolbar"><input id="ytQuery" placeholder="Search or paste YouTube URL…" autocomplete="off"><button class="primary" id="ytSearch" type="button">Search</button></div><div id="ytResults" class="youtube-results"><p class="muted">Choose a video to preview it before sharing.</p></div><div id="ytSelected" class="youtube-selected" aria-live="polite"></div></div>`);
  const query=mcGetById("ytQuery"),searchButton=mcGetById("ytSearch"),results=mcGetById("ytResults"),selected=mcGetById("ytSelected");
  let chosen=null;
  const selectVideo=(video)=>{
    if(!video||! /^[A-Za-z0-9_-]{11}$/.test(String(video.id||"")))return;
    chosen={id:String(video.id),title:String(video.title||"YouTube video").slice(0,200)};
    selected.innerHTML=`<div class="youtube-selection-preview"><img src="https://i.ytimg.com/vi/${chosen.id}/hqdefault.jpg" alt=""><div><b>${esc(chosen.title)}</b><small>Ready to share ${dmTarget?"in this private chat":"in this room"}</small></div><button type="button" class="primary" id="ytShare">Share video</button></div>`;
    selected.querySelector("#ytShare")?.addEventListener("click",async()=>{if(dmTarget){try{const fd=new FormData();fd.append("text",`https://www.youtube.com/watch?v=${chosen.id}`);const result=await api(`/api/dm/${encodeURIComponent(dmTarget)}`,{method:"POST",body:fd});if(result.message&&String(state.dmUserId)===String(dmTarget)){state.dmMessages=state.dmMessages||[];state.dmMessages.push(result.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser||{}));list.scrollTop=list.scrollHeight;}}closeModal();toast("YouTube link sent in private message.");}catch(error){toast(error.message||"Could not send YouTube link.");}}else sendYoutube(chosen.id,chosen.title,roomId);});
  };
  const addResult=(video)=>{
    const button=document.createElement("button");
    button.type="button";button.className="youtube-result";
    const img=document.createElement("img");img.src=video.thumbnail||("https://i.ytimg.com/vi/"+video.id+"/mqdefault.jpg");img.alt="";
    const span=document.createElement("span"),title=document.createElement("b"),channel=document.createElement("small");
    title.textContent=video.title||"YouTube video";channel.textContent=video.channel||"YouTube";
    span.append(title,channel);button.append(img,span);button.addEventListener("click",()=>selectVideo(video));results.append(button);
  };
  const search=async()=>{
    const q=query.value.trim();if(!q)return;
    chosen=null;selected.replaceChildren();results.innerHTML='<p class="muted">Looking for your video…</p>';
    const directId=extractYoutubeVideoId(q);
    if(directId){results.replaceChildren();selectVideo({id:directId,title:"YouTube video"});return;}
    searchButton.disabled=true;searchButton.textContent="Searching…";
    try{
      const response=await api("/api/youtube/search?q="+encodeURIComponent(q));
      results.replaceChildren();
      const videos=(response.results||[]).filter(v=>/^[A-Za-z0-9_-]{11}$/.test(String(v.id||"")));
      videos.forEach(addResult);
      if(!videos.length){const note=document.createElement("p");note.className="muted";note.textContent=response.notice||"No videos found. Try pasting a YouTube link.";results.append(note);}
    }catch(error){results.textContent=error.message||"YouTube search failed. Try a video link instead.";}
    finally{searchButton.disabled=false;searchButton.textContent="Search";}
  };
  searchButton.addEventListener("click",search);
  query.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();search();}});
  query.focus();
}
async function sendYoutube(videoId,title,roomId=state.currentRoom){
  try{
    if(!roomId)throw new Error("Choose a room before sharing a video.");
    const result=await api(`/api/rooms/${encodeURIComponent(roomId)}/youtube`,{method:"POST",body:JSON.stringify({videoId,title,music:false})});
    if(String(state.currentRoom)===String(roomId)&&result.message&&!document.querySelector(`[data-mid="${CSS.escape(String(result.message.id))}"]`))appendMessage(result.message);
    closeModal();toast("YouTube video shared in chat.");
  }catch(error){toast(error.message||"Could not share this video.");}
}
/* ---------------- ROOM MENU ---------------- */

// Use capture-phase delegation so taps still work if the chat header is
// re-rendered, or another component stops bubbling before the button handler.
document.addEventListener("click", async event => {
  const trigger = event.target instanceof Element ? event.target.closest("#roomMenu, [data-room-card-menu]") : null;
  if (!trigger) return;
  const targetRoomId=trigger.dataset.roomCardMenu||state?.currentRoom;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  try {
    const rooms = Array.isArray(state?.rooms) ? state.rooms : [];
    const room = rooms.find(r => String(r.id) === String(targetRoomId));
    if (room && state.user) {
      try {
        const roomStaffInfo = await api(`/api/rooms/${encodeURIComponent(room.id)}/staff`);
        room.myRole=roomStaffInfo.myRole||"USER";
      } catch (_) {}
    }
    const roomName = esc(room?.name || "Current room");
    // Keep the dashboard and chat-header menus in sync, with permissions evaluated for this room.
    const actions=[];
    const pinRank=rankSystem.normalize(state.user?.rank);
    const canPin=["COOWNER","OWNER","DEVELOPER"].includes(pinRank);
    const canEdit=canEditRoomFromMenu(room);
    const canDelete=canFeature("delete_room");
    if(canPin)actions.push(["pin",room?.pinned?"📌 Unpin room":"📌 Pin room"]);
    if(canDelete)actions.push(["delete","🗑 Delete room"]);
    if(canEdit)actions.push(["edit","✏️ Edit room"]);
    if(canFeature("clear_room"))actions.push(["clear","🧹 Clear messages"]);
    if((rankOrder[pinRank]??-1)>=(rankOrder.ELITE??7))actions.push(["announcement","📢 Room announcement"]);
    actions.push(["pinned","📌 Pinned messages"],["youtube","▶️ YouTube"],["invite","🔐 Room code"]);
    if(["ghost","dead","invisible"].some(mode=>canUsePresenceMode(mode)))actions.push(["presence-settings","⚙️ Presence mode settings"]);

    const panel = document.getElementById("modal");
    const body = document.getElementById("modalBody");
    if (!panel || !body) throw new Error("The menu dialog elements are missing.");
    body.innerHTML = '<div class="room-menu-panel"><h2>'+roomName+' · Room options</h2><div class="room-menu-actions">'+
      actions.map(([key,label]) => '<button type="button" class="room-menu-action" data-room-menu-action="'+key+'">'+label+'</button>').join("")+
      '</div></div>';
    panel.classList.remove("hidden");
    panel.setAttribute("aria-hidden","false");
    body.querySelectorAll("[data-room-menu-action]").forEach(button => {
      button.addEventListener("click", () => {
        const action = button.dataset.roomMenuAction;
        try {
          if (action==="clear") withRoomOptionsContext(targetRoomId,clearRoom);
          else if (action==="edit") editRoomById(targetRoomId);
          else if (action==="pin") toggleRoomPinById(targetRoomId);
          else if (action==="delete") deleteRoomById(targetRoomId);
          else if (action==="announcement") postRoomAnnouncementForRoom(targetRoomId);
          else if (action==="pinned") withRoomOptionsContext(targetRoomId,showPinnedMessages);
          else if (action==="youtube") openYoutubePanel(targetRoomId);
          else if (action==="invite") showInvite(room);
          else if (action==="presence-settings") openPresenceModes();
        } catch (error) {
          console.error("Room menu action failed:", error);
          toast("That room option could not be opened. Please try again.");
        }
      });
    });
  } catch (error) {
    console.error("Room menu failed to open:", error);
    toast("Room options could not open: "+(error?.message || "unknown error"));
  }
}, true);
function withRoomOptionsContext(roomId,callback){
  const previous=state.currentRoom;
  state.currentRoom=String(roomId);
  try{
    const result=callback();
    if(result&&typeof result.then==="function")return result.finally(()=>{state.currentRoom=previous;});
    state.currentRoom=previous;
    return result;
  }catch(error){state.currentRoom=previous;throw error;}
}
function canRoomCardPin(room){
  const rank=rankSystem.normalize(state.user?.rank).replace(/[\\s_-]/g,"");
  return ["COOWNER","OWNER","DEVELOPER"].includes(rank);
}
window.openRoomCardOptions=function(roomId,gear){
  const card=gear?.closest(".discover-room-card");
  if(!card)return;
  const actions=card.querySelector("[data-room-card-actions]");
  if(!actions)return;
  const willOpen=actions.classList.contains("hidden");
  document.querySelectorAll("[data-room-card-actions]").forEach(node=>node.classList.add("hidden"));
  document.querySelectorAll(".room-card-gear[aria-expanded]").forEach(node=>node.setAttribute("aria-expanded","false"));
  if(willOpen){
    actions.classList.remove("hidden");
    gear.setAttribute("aria-expanded","true");
  }
};
window.__MC_ROOM_MENU_HANDLER_READY__ = true;

function applyRoomTheme(){
 const root=mcGetById("viewRooms");if(root){root.removeAttribute("data-room-theme");root.style.removeProperty("--room-theme-bg");root.style.removeProperty("--room-theme-bubble");root.style.removeProperty("--room-theme-accent");}
}
async function openRoomThemePicker(){
 const selected=String(state.user?.settings?.theme||state.user?.theme||"obsidian").toLowerCase();
 modal(`<div class="room-theme-picker"><h2>🎨 Site Theme</h2><p class="muted">Choose your personal site appearance. It applies across every section and chat room for your account only.</p><div class="room-theme-grid">${ROOM_THEMES.filter(t=>["obsidian","midnight","forest","rose","lavender","sunset","ocean"].includes(t.id)).map(t=>`<article class="room-theme-card ${t.id===selected?"selected":""}"><div class="room-theme-preview" style="--preview-bg:${t.bg};--preview-bubble:${t.bubble};--preview-accent:${t.accent}"><span>${t.emoji} ${esc(t.name)}</span><i></i><i></i><b></b></div><div class="room-theme-card-footer"><strong>${esc(t.name)}</strong><button type="button" class="mini" data-apply-site-theme="${t.id}">${t.id===selected?"Selected":"Select"}</button></div></article>`).join("")}</div></div>`);
 document.querySelectorAll("[data-apply-site-theme]").forEach(button=>button.addEventListener("click",async()=>{
  const themeId=button.dataset.applySiteTheme;button.disabled=true;
  try{const result=await api("/api/settings",{method:"PUT",body:JSON.stringify({theme:themeId})});state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{}),theme:themeId};state.user.theme=themeId;applyTheme(themeId);applyRoomTheme();closeModal();toast("Site theme saved for your account.");}
  catch(e){toast(e.message||"Could not save site theme.");button.disabled=false;}
 }));
}

async function clearRoom() {
  if (!confirm("Clear this room?")) {
    return;
  }

  try {
    const result=await api(
      `/api/rooms/${encodeURIComponent(state.currentRoom)}/clear`,
      {
        method: "POST"
      }
    );
    state.messages=(state.messages||[]).filter(m=>String(m.roomId)!==String(state.currentRoom));
    mcGetById("messages").innerHTML="";
    closeModal();
    toast("Room cleared. "+Number(result.removed||0)+" messages removed.");
  } catch (error) {
    toast(error.message);
  }
}

function canEditRoomFromMenu(room){
  if(!room||!state.user)return false;
  const role=String(state.currentRoomRole||room.myRole||room.my_role||"USER").toUpperCase();
  const ownerId=room.ownerId??room.owner_id??room.createdBy??room.created_by;
  return ["ROOM_OWNER","ROOM_ADMIN"].includes(role)||
    (ownerId!=null&&String(ownerId)===String(state.user.id))||
    canFeature("edit_room");
}
async function toggleRoomPinById(roomId){
  const rank=rankSystem.normalize(state.user?.rank);
  if(!["COOWNER","OWNER","DEVELOPER"].includes(rank)){toast("Only Co-owner, Owner, or Developer can pin rooms.");return;}
  const room=(state.rooms||[]).find(r=>String(r.id)===String(roomId));
  if(!room){toast("Room not found. Refresh the room list and try again.");return;}
  try{const result=await api("/api/rooms/"+encodeURIComponent(room.id)+"/pin",{method:"PUT",body:JSON.stringify({pinned:!room.pinned})});room.pinned=!!result.pinned;await loadRooms();renderRooms();toast(room.pinned?"Room pinned at the top of your staff room list.":"Room unpinned.");}
  catch(error){toast(error.message||"Could not update room pin.");}
}
async function toggleCurrentRoomPin(){return toggleRoomPinById(state.currentRoom);}

function editRoom() {
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room)return;
  if(!canEditRoomFromMenu(room)){toast("You do not have permission to edit this room.");return;}
  if(room.isDefault || /^main room$/i.test(String(room.name||"").trim())){toast("Main Room is protected.");return;}
  const ranks=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  const rankLabels={MEMBER:"User",VIP:"VIP",VERIFIED:"Verified",PREMIUM:"Premium",EMERALD:"Emerald",MOD:"Mod",ADMIN:"Admin",SUPER_ADMIN:"Super Admin",ELITE:"Elite",GUARDIAN:"Guardian",COOWNER:"CoOwner",OWNER:"Owner",DEVELOPER:"Developer"};
  const savedRequiredRank=rankSystem.normalize(room.rankRequired||"MEMBER");
  const rankChoices=ranks.includes(savedRequiredRank)?ranks:[savedRequiredRank,...ranks];
  const savedAgeCriteria=Number(room.minAge??0)>=20?"adult":Number(room.maxAge??120)<=19?"teen":"global";
  const initialPhoto=String(room.banner||"");
  modal(`
    <div class="room-editor room-editor-edit">
      <header class="room-editor-edit-head">
        <p class="room-editor-eyebrow">ROOM CONTROL</p>
        <h2>Manage your room settings.</h2>
      </header>
      <div class="room-editor-fields">
        <label>Room name<input id="rn" maxlength="50" required value="${esc(room.name||"")}" placeholder="Room name"></label>
        <div class="room-editor-photo-field">
          <span class="room-editor-photo-label">Room profile photo</span>
          <div class="room-editor-photo-row">
            <div class="room-editor-photo-preview" id="roomPhotoPreview">${initialPhoto?`<img src="${esc(initialPhoto)}" alt="Room profile photo">`:'<span aria-hidden="true">▧</span>'}</div>
            <input id="roomPictureEdit" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>
            <div class="room-editor-photo-actions">
              <button type="button" class="mini" id="addRoomPhoto">Add photo</button>
              <button type="button" class="mini danger" id="deleteRoomPhoto" ${initialPhoto?'':'hidden'}>Delete photo</button>
            </div>
          </div>
        </div>
        <label>Description<textarea id="rd" maxlength="300" rows="3" placeholder="What is this room for?">${esc(room.description||"")}</textarea></label>
        <label>Who can discover this room<select id="rPublic"><option value="true" ${room.public!==false?"selected":""}>Public — listed for everyone</option><option value="false" ${room.public===false?"selected":""}>Private — not publicly listed</option></select></label>
        <label>Allowed age criteria<select id="rAgeCriteria"><option value="teen" ${savedAgeCriteria==="teen"?"selected":""}>Teen — 19 and younger</option><option value="adult" ${savedAgeCriteria==="adult"?"selected":""}>Adult — 20 and older</option><option value="global" ${savedAgeCriteria==="global"?"selected":""}>Global — all ages</option></select></label>
        <label>Minimum rank to join<select id="rRankRequired">${rankChoices.map(r=>'<option value="'+r+'" '+(savedRequiredRank===r?'selected':'')+'>'+(rankLabels[r]||r.replaceAll("_"," "))+'</option>').join("")}</select></label>
        <label>Member access<select id="rFriendsOnly"><option value="false" ${room.friendsOnly?'':'selected'}>Anyone who meets the rank requirement</option><option value="true" ${room.friendsOnly?'selected':''}>Accepted friends only</option></select></label>
        <label>Room password<input id="rp" type="password" autocomplete="new-password" placeholder="${room.locked?'••••••••':'Enter password'}"></label>
      </div>
      <footer class="room-editor-footer">
        <span class="room-editor-owner">Owner: @${esc(room.creator||"Unknown")}</span>
        <button type="button" class="mini" id="cancelRoomChanges">Cancel</button>
        <button type="button" class="primary" id="saveRoomChanges">Save changes</button>
      </footer>
    </div>`);
  const pictureInput=mcGetById("roomPictureEdit");
  const picturePreview=mcGetById("roomPhotoPreview");
  const deletePhotoButton=mcGetById("deleteRoomPhoto");
  const renderPhoto=(url)=>{
    if(picturePreview)picturePreview.innerHTML=url?`<img src="${esc(url)}" alt="Room profile photo">`:'<span aria-hidden="true">▧</span>';
  };
  mcGetById("addRoomPhoto")?.addEventListener("click",()=>pictureInput?.click());
  pictureInput?.addEventListener("change",()=>{
    const file=pictureInput.files?.[0];
    if(!file)return;
    renderPhoto(URL.createObjectURL(file));
    if(picturePreview)picturePreview.dataset.removeExisting="false";
    if(deletePhotoButton)deletePhotoButton.hidden=false;
  });
  deletePhotoButton?.addEventListener("click",()=>{
    if(pictureInput?.files?.length){
      pictureInput.value="";
      renderPhoto(initialPhoto);
      if(picturePreview)picturePreview.dataset.removeExisting="false";
      deletePhotoButton.hidden=!initialPhoto;
      return;
    }
    if(initialPhoto){
      renderPhoto("");
      if(picturePreview)picturePreview.dataset.removeExisting="true";
      deletePhotoButton.hidden=true;
    }
  });
  mcGetById("cancelRoomChanges").onclick=closeModal;
  mcGetById("saveRoomChanges").onclick=saveRoom;
}

async function saveRoom() {
  const saveButton=mcGetById("saveRoomChanges");
  if(saveButton?.disabled)return;
  if(saveButton){saveButton.disabled=true;saveButton.textContent="Saving…";}
  try {
    const roomId=String(state.currentRoom);
    const pictureInput=mcGetById("roomPictureEdit");
    const picturePreview=mcGetById("roomPhotoPreview");
    const selectedPhoto=pictureInput?.files?.[0];
    if(selectedPhoto){
      const form=new FormData();
      form.append("roomPicture",selectedPhoto);
      await api(`/api/rooms/${encodeURIComponent(roomId)}/picture`,{method:"PUT",body:form,uploadProgress:true});
    }else if(picturePreview?.dataset.removeExisting==="true"){
      await api(`/api/rooms/${encodeURIComponent(roomId)}/picture`,{method:"DELETE"});
    }
    const changes={
      name:mcGetById("rn").value,
      description:mcGetById("rd").value,
      public:mcGetById("rPublic").value==="true",
      rankRequired:mcGetById("rRankRequired").value,
      ageCriteria:mcGetById("rAgeCriteria").value,
      friendsOnly:mcGetById("rFriendsOnly").value==="true"
    };
    const newPassword=mcGetById("rp").value;
    if(newPassword)changes.password=newPassword;
    await api(`/api/rooms/${encodeURIComponent(roomId)}`,{method:"PUT",body:JSON.stringify(changes)});
    await loadRooms();
    closeModal();
    renderRooms();
    toast("Room updated.");
  } catch (error) {
    toast(error.message||"Could not update this room.");
    if(saveButton){saveButton.disabled=false;saveButton.textContent="Save changes";}
  }
}

async function deleteRoom() {
  if (!confirm("Delete this room?")) {
    return;
  }

  try {
    await api(
      `/api/rooms/${state.currentRoom}`,
      {
        method: "DELETE"
      }
    );

    if (state.socket) {
      state.socket.emit(
        "leave-room",
        state.currentRoom
      );
    }

    state.currentRoom = null;
    mcGetById("viewRooms")?.classList.remove("chatting");

    mcGetById("chatWrap").classList.add(
      "hidden"
    );

    await loadRooms();

    closeModal();

    renderRooms();
  } catch (error) {
    toast(error.message);
  }
}

async function showInvite(roomOrId=state.currentRoom) {
  const room=roomOrId&&typeof roomOrId==="object"?roomOrId:state.rooms.find(r=>String(r.id)===String(roomOrId));
  if(!room)return;
  if(room.public!==false){modal("<h2>Public room</h2><p class=\"muted\">This room is public and does not need an access code.</p>");return;}
  if(String(room.ownerId||"")!==String(state.user?.id)&&!["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))){toast("Only the room owner, Owner, or Developer can view this room code.");return;}
  const code=String(room.roomCode||"").trim();
  if(!/^\d{5} \d{5}$/.test(code)){toast("Room code is not available yet. Refresh the room list and try again.");return;}
  modal("<div class=\"room-code-share\"><h2>🔐 Room code</h2><p class=\"muted\">Share this 10-digit code. They can enter it in the code bar above the room list.</p><div class=\"room-code-display\" id=\"roomCodeDisplay\">"+esc(code)+"</div><div class=\"toolbar\"><button type=\"button\" class=\"primary\" id=\"copyRoomCode\">Copy room code</button></div></div>");
  mcGetById("copyRoomCode")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code);toast("Room code copied.");}catch{toast("Room code: "+code);}});
}
/* ---------------- CREATE ROOM ---------------- */

function openRoomCreationModal() {
  const ranks=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  const rankLabels={MEMBER:"User",VIP:"VIP",VERIFIED:"Verified",PREMIUM:"Premium",EMERALD:"Emerald",MOD:"Mod",ADMIN:"Admin",SUPER_ADMIN:"Super Admin",ELITE:"Elite",GUARDIAN:"Guardian",COOWNER:"CoOwner",OWNER:"Owner",DEVELOPER:"Developer"};
  modal(`
    <div class="room-editor room-editor-create">
      <div class="room-create-heading">
        <h2>Create Room</h2>
        <p>Create your own space in Maleficent Chat.</p>
      </div>
      <form id="roomForm">
        <div class="room-create-group">
          <h3>Room details</h3>
          <label>Room name<input id="rn" maxlength="50" required placeholder="Enter room name"></label>
          <div class="room-picture-field">
            <span class="room-picture-label">Room profile picture</span>
            <div class="room-picture-picker">
              <input id="roomPicture" name="roomPicture" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>
              <label for="roomPicture" class="room-picture-choose"><span aria-hidden="true">▧</span> Choose a picture</label>
              <span class="room-picture-optional">Optional</span>
              <span id="roomPictureName" class="room-picture-filename" aria-live="polite"></span>
            </div>
          </div>
          <label>Description<textarea id="rd" maxlength="300" rows="3" placeholder="Describe your room..."></textarea></label>
        </div>
        <div class="room-create-group">
          <h3>Access settings</h3>
          <label>Room visibility<select id="rVisibility"><option value="public">Public — listed for everyone</option><option value="secret">Secret Society — hidden, invitation key required</option></select></label>
          <label>Minimum rank<select id="rr">${ranks.map(r=>'<option value="'+r+'" '+(r==="MEMBER"?"selected":"")+'>'+rankLabels[r]+'</option>').join("")}</select></label>
          <label>Member access<select id="rFriendsOnlyCreate"><option value="false">Anyone who meets the rank requirement</option><option value="true">Accepted friends only</option></select></label>
          <label>Room password<input id="rp" type="password" autocomplete="new-password" placeholder="Enter room password" maxlength="72"></label>
        </div>
        <footer class="room-editor-footer"><button type="button" class="mini" onclick="closeModal()">Cancel</button><button class="primary" type="submit">＋ Create room</button></footer>
      </form>
    </div>`);
  const pictureInput=mcGetById("roomPicture");
  pictureInput?.addEventListener("change",()=>{
    const file=pictureInput.files?.[0];
    const name=mcGetById("roomPictureName");
    if(name)name.textContent=file?file.name:"";
  });
  mcGetById("roomForm").onsubmit=async e=>{
    e.preventDefault();
    const submit=e.currentTarget.querySelector('[type="submit"]');
    if(submit){submit.disabled=true;submit.textContent="Creating…";}
    try{
      const form=new FormData();
      form.append("name",mcGetById("rn").value.trim());
      form.append("description",mcGetById("rd").value.trim());
      form.append("public",String(mcGetById("rVisibility").value!=="secret"));
      form.append("rankRequired",mcGetById("rr").value);
      form.append("friendsOnly",String(mcGetById("rFriendsOnlyCreate").value==="true"));
      form.append("password",mcGetById("rp").value);
      if(pictureInput?.files?.[0])form.append("roomPicture",pictureInput.files[0]);
      const created=await api("/api/rooms",{method:"POST",body:form});
      await loadRooms();closeModal();renderRooms();toast("Room created.");
      if(created.room?.public===false&&created.room?.id)await showInvite(created.room);
    }catch(error){toast(error.message);if(submit){submit.disabled=false;submit.textContent="＋ Create room";}}
  };
}

/* ---------------- V3 SETTINGS / FEATURE CENTER ---------------- */

function applyTheme(theme){
  const allowedThemes=['obsidian','midnight','forest','rose','lavender','sunset','ocean'];
  theme=String(theme||state.user?.settings?.theme||state.user?.theme||'obsidian').toLowerCase();
  theme=allowedThemes.includes(theme)?theme:'obsidian';
  document.documentElement.dataset.theme=theme;
  document.body.dataset.theme=theme;
  const st=state.user?.settings||{}; document.documentElement.style.setProperty('--username-color',st.usernameColor||'#757575');
  document.documentElement.style.setProperty('--profile-color',state.user?.profileColor||'#757575');
  document.documentElement.style.setProperty('--profile-accent',state.user?.profileAccentColor||st.profileAccentColor||'#7e7e7e'); document.documentElement.style.setProperty('--bubble-color',st.bubbleColor||'#2a2a2a'); document.documentElement.style.setProperty('--chat-font',st.chatFont||'Inter'); document.documentElement.style.setProperty('--chat-size',st.fontSize==='large'?'1.08em':st.fontSize==='small'?'.94em':'1em'); document.documentElement.classList.toggle('compact-chat',!!st.compactMode); document.documentElement.dataset.effects=st.messageEffects||'none';
}

async function loadSettings(){
  const r=await api('/api/settings');
  const s=r.settings||{};
  const np=s.notificationPrefs||{};
  const sessions=(await api('/api/security/sessions').catch(()=>({sessions:[]}))).sessions||[];
  mcGetById('settings').innerHTML=`
    <div class="grid2">
      <div class="panel"><h3>👤 Account</h3><p class="muted">Manage the information connected to your account.</p><div class="settings-list">
        <button class="settings-row" onclick="editProfileInfo()"><span>🪪</span><b>Profile information</b><small>Display name, pronouns and basic details</small><strong>›</strong></button>
        <button class="settings-row" onclick="editAboutMe()"><span>💬</span><b>About Me</b><small>Update your profile description</small><strong>›</strong></button>
        <button class="settings-row" onclick="editEmail()"><span>✉</span><b>Email</b><small>Optional recovery/contact email</small><strong>›</strong></button>
        <button class="settings-row" onclick="changePasswordModal()"><span>🔑</span><b>Change password</b><small>Update your login password</small><strong>›</strong></button>
      </div></div>
      <div class="panel"><h3>🔒 Privacy & visibility</h3><label><input type="checkbox" id="setLastSeen" ${s.lastSeen!==false?'checked':''}> Show last seen</label><label><input type="checkbox" id="setOnline" ${s.online!==false?'checked':''}> Show online status</label><button class="primary" id="savePrivacy">Save privacy</button></div>
    </div>
    <div class="panel"><h3>🔔 Notifications</h3><p class="muted">Turn off notification types you do not want to receive.</p><label><input type="checkbox" id="nMessages" ${np.messages!==false?'checked':''}> Private messages</label><label><input type="checkbox" id="nMentions" ${np.mentions!==false?'checked':''}> Mentions</label><label><input type="checkbox" id="nReplies" ${np.replies!==false?'checked':''}> Replies</label><label><input type="checkbox" id="nSecurity" ${np.security!==false?'checked':''}> Security alerts</label><label><input type="checkbox" id="nStaff" ${np.staff!==false?'checked':''}> Staff / reports</label><label><input type="checkbox" id="nGamification" ${np.gamification!==false?'checked':''}> Gold / level</label><label><input type="checkbox" id="nOther" ${np.other!==false?'checked':''}> Other notifications</label><button class="primary" id="saveNotifications">Save notifications</button></div>
    <div class="panel"><h3>🛡️ Security & sessions</h3><p class="muted">${sessions.length} active session record${sessions.length===1?'':'s'}.</p><button class="mini" id="viewLoginHistory">View login history</button><button class="mini danger" id="logoutAllDevices">Log out all other devices</button></div>
<div class="panel danger-panel"><h3>⚠️ Account actions</h3><p class="muted">Deleting your account removes your account and personal conversations permanently.</p><button class="mini danger" onclick="deleteAccount()">Delete my account</button></div>
`;
  applyTheme(s.theme||state.user?.theme||'obsidian');
   mcGetById('savePrivacy').onclick=async()=>{try{await api('/api/profile',{method:'PUT',body:JSON.stringify({privacy:{lastSeen:mcGetById('setLastSeen').checked,online:mcGetById('setOnline').checked}})});toast('Privacy saved.');}catch(e){toast(e.message)}};
  mcGetById('saveNotifications').onclick=async()=>{await api('/api/notifications/preferences',{method:'PUT',body:JSON.stringify({messages:mcGetById('nMessages').checked,mentions:mcGetById('nMentions').checked,replies:mcGetById('nReplies').checked,security:mcGetById('nSecurity').checked,staff:mcGetById('nStaff').checked,gamification:mcGetById('nGamification').checked,other:mcGetById('nOther').checked})});toast('Notification preferences saved.');};
  mcGetById('viewLoginHistory').onclick=async()=>{const h=await api('/api/security/login-history');modal(`<h2>Login history</h2>${(h.history||[]).map(x=>`<div class="card"><b>${fmt(x.time)}</b><div class="muted">${esc(x.ip||'Unknown device')}</div></div>`).join('')||'<p class="muted">No login history.</p>'}`);};
  mcGetById('logoutAllDevices').onclick=async()=>{if(!confirm('Log out all sessions?'))return;try{await api('/api/security/logout-all',{method:'POST'});location.reload();}catch(e){toast(e.message)}};
}



// Check maintenance mode before login as well as after authentication, so visitors see the construction panel.
checkUnderConstruction();
if(constructionPoll)clearInterval(constructionPoll);
constructionPoll=setInterval(()=>{if(!document.hidden)checkUnderConstruction();},60000);

if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/service-worker.js").catch(()=>{}));}

function toggleReactionPicker(id){document.getElementById("reactionPicker-"+id)?.classList.toggle("hidden");}

// Restore an existing authenticated session on ordinary refreshes and new visits.
// The saved token is sent by api() as X-Auth-Token; if it is valid, bootstrap()
// restores the user and starts the app without asking them to log in again.
bootstrap();


/* Midnight Live Hub: shared daily prompt and quick navigation. */
(function(){
  const prompts=[["Today's conversation starter","If you could visit any fictional world, where would you go?"],["A little nostalgia","What's one memory that always makes you smile?"],["Choose your adventure","Would you rather explore space or the deepest ocean?"],["Creative minds","If you could instantly master one skill, what would it be?"],["Community question","What's a song that matches your mood today?"],["Imagine this","If you could host a themed party, what would the theme be?"],["Quick question","What's one small thing that made your day better?"]];
  const root=document.querySelector(".midnight-live-hub");
  if(!root||root.dataset.initialized)return;
  root.dataset.initialized="true";
  const day=Math.floor(Date.now()/86400000);
  const prompt=prompts[((day%prompts.length)+prompts.length)%prompts.length];
  const title=root.querySelector("#midnightDailyQuestionTitle");
  const question=root.querySelector("#midnightDailyQuestion");
  if(title)title.textContent=prompt[0];
  if(question)question.textContent=prompt[1];
  const ticker=root.querySelector("#midnightLiveTickerText");
  const messages=[
    "✦ Welcome — make yourself at home, meet someone new and enjoy the moment.",
    "♜ Your community is waiting. Explore a room and start a conversation.",
    "★ Take a break, try a game and see where the leaderboard takes you.",
    "✧ Be kind, be curious and make someone's day a little brighter."
  ];
  let index=0;
  root.querySelectorAll("[data-midnight-view]").forEach(button=>button.addEventListener("click",()=>{
    const view=button.getAttribute("data-midnight-view");
    const nav=document.querySelector('.nav[data-view="'+view+'"]');
    if(nav)nav.click();
  }));
  if(ticker){ticker.textContent=messages[0];window.setInterval(()=>{index=(index+1)%messages.length;ticker.textContent=messages[index];},60000);}
})();


if(new URLSearchParams(location.search).get("parallelEmbed")==="1")startParallelEmbed();

// Maleficent Chat moderation UI refresh: site-theme panels and in-chat notices.
let mcMuteCountdownTimer=null;
function showMuteBanner(until,reason=""){
  const expiry=typeof until==="number"?until:(Number(until)||Date.parse(until));
  if(!Number.isFinite(expiry)||expiry<=Date.now()){clearMuteBanner();return;}
  if(mcMuteCountdownTimer)clearInterval(mcMuteCountdownTimer);
  const composer=mcGetById("composer"),messages=mcGetById("messages");
  let banner=mcGetById("mcMuteNotice");
  if(!banner){banner=document.createElement("aside");banner.id="mcMuteNotice";banner.className="mc-mute-notice";banner.setAttribute("role","status");}
  if(composer?.parentNode)composer.parentNode.insertBefore(banner,composer);
  const safeReason=esc(reason||"No reason provided.");
  const update=()=>{
    const left=Math.max(0,expiry-Date.now());
    if(left<=0){clearMuteBanner();return;}
    const seconds=Math.ceil(left/1000),mins=Math.floor(seconds/60),secs=seconds%60;
    banner.innerHTML=`<div class="mc-mute-notice-head"><span>🔇</span><b>YOU ARE MUTED</b><strong>${mins}:${String(secs).padStart(2,"0")}</strong></div><div class="mc-mute-notice-reason">Reason: ${safeReason}</div>`;
    banner.classList.remove("hidden");
    if(composer){composer.classList.add("mc-composer-muted");composer.querySelectorAll("input,textarea,button").forEach(control=>{if(control.id==="chatToolsToggle")return;control.disabled=true;});}
  };
  update();mcMuteCountdownTimer=setInterval(update,1000);
}
function clearMuteBanner(){
  if(mcMuteCountdownTimer)clearInterval(mcMuteCountdownTimer);mcMuteCountdownTimer=null;
  mcGetById("mcMuteNotice")?.remove();
  const composer=mcGetById("composer");composer?.classList.remove("mc-composer-muted");
  composer?.querySelectorAll("input,textarea,button").forEach(control=>{control.disabled=false;});
}
function showPersistentWarning(notification){
  if(!notification||!notification.id)return;
  const id=String(notification.id);activeWarningNotificationId=id;
  const reason=String(notification.text||notification.message||notification.reason||"Please review the community rules.");
  mcGetById("persistentWarningOverlay")?.remove();
  mcGetById("mcInlineWarning")?.remove();
  const messages=mcGetById("messages");
  const warning=document.createElement("aside");warning.id="mcInlineWarning";warning.className="mc-inline-warning";warning.setAttribute("role","alert");
  warning.innerHTML=`<div class="mc-inline-warning-head"><span>⚠️</span><b>STAFF WARNING</b></div><strong>You have received a warning.</strong><p>${esc(reason)}</p><button type="button" class="primary" id="warningUnderstand">Dismiss</button>`;
  if(messages?.parentNode)messages.parentNode.insertBefore(warning,messages);else modal(`<div class="mc-inline-warning"><div class="mc-inline-warning-head">⚠️ STAFF WARNING</div><p>${esc(reason)}</p><button class="primary" id="warningUnderstand">Dismiss</button></div>`);
  mcGetById("warningUnderstand")?.addEventListener("click",acknowledgePersistentWarning);
}
async function acknowledgePersistentWarning(){
  const id=activeWarningNotificationId;if(!id)return;
  const button=mcGetById("warningUnderstand");if(button){button.disabled=true;button.textContent="Saving…";}
  try{
    await api("/api/notifications/"+encodeURIComponent(id)+"/acknowledge-warning",{method:"POST"});
    activeWarningNotificationId=null;mcGetById("mcInlineWarning")?.remove();mcGetById("persistentWarningOverlay")?.remove();await loadNotifications();
  }catch(error){if(button){button.disabled=false;button.textContent="Dismiss";}toast(error.message||"Could not acknowledge warning.");}
}

function showBanLock(reason="Community rules"){
  const box=mcGetById("actionLock");if(!box)return;if(actionLockTimer)clearTimeout(actionLockTimer);box.dataset.lockType="ban";
  box.innerHTML=`<div class="action-lock-card action-lock-full mc-lock-themed"><div class="action-lock-icon">🚫</div><h1>Access Restricted</h1><p class="mc-lock-subtitle">Your account has been banned from Maleficent Chat.</p><div class="action-lock-reason"><b>Ban reason</b><br>${esc(reason||"Community rules")}</div><p class="mc-lock-contact">Contact administration if you believe this was issued in error.</p></div>`;box.classList.remove("hidden");
}
async function viewReportEvidence(reportId){
  try{
    const data=await api("/api/staff/dashboard"),report=(data.reports||[]).find(item=>String(item.id)===String(reportId));
    if(!report){toast("Report evidence could not be found.");return;}
    const snap=report.messageSnapshot||{},attachment=snap.attachment||{},url=String(attachment.url||"");
    let media="";
    if((url.startsWith("http://")||url.startsWith("https://")||url.startsWith("/uploads/"))){
      const safe=esc(url),type=String(attachment.type||"").toLowerCase();
      if(type.startsWith("image/"))media=`<img class="mc-report-evidence-media" src="${safe}" alt="Reported media">`;
      else if(type.startsWith("video/"))media=`<video class="mc-report-evidence-media" controls preload="metadata" src="${safe}"></video>`;
      else if(type.startsWith("audio/"))media=`<audio controls src="${safe}"></audio>`;
      else media=`<a href="${safe}" target="_blank" rel="noopener">Open reported attachment</a>`;
    }
    modal(`<section class="mc-report-evidence"><h2>📎 Report Evidence</h2><div class="mc-report-evidence-meta"><b>@${esc(report.reportedUserUsername||snap.username||"Unknown")}</b><small>${esc(report.category||"Reported message")} · ${esc(fmt(report.time))}</small></div><div class="mc-report-evidence-message">${esc(snap.text||report.messagePreview||"Message content unavailable")}</div>${media}<p><b>Report reason</b><br>${esc(report.reason||"No reason provided")}</p>${report.assignedToUsername?'<small>Assigned to @'+esc(report.assignedToUsername)+'</small>':''}</section>`);
  }catch(error){toast(error.message||"Could not load report evidence.");}
}
function showKickLock(until,reason="Community rules"){
  const box=mcGetById("actionLock");if(!box)return;if(actionLockTimer)clearTimeout(actionLockTimer);box.dataset.lockType="kick";
  const expiry=typeof until==="number"?until:(Number(until)||Date.parse(until));
  const safeReason=esc(reason||"Community rules");
  const refresh=()=>{
    const remaining=expiry-Date.now();
    if(remaining<=0){
      box.innerHTML=`<div class="action-lock-card action-lock-full mc-lock-themed"><div class="action-lock-icon">👢</div><h1>Restriction expired</h1><p class="mc-lock-subtitle">You may log back in and return to chat.</p><div class="action-lock-reason"><b>Reason</b><br>${safeReason}</div><button type="button" class="primary mc-lock-button" id="mcKickLogin">Log in to return</button></div>`;
      box.classList.remove("hidden");mcGetById("mcKickLogin")?.addEventListener("click",()=>{clearActionLock();mcGetById("app")?.classList.add("hidden");mcGetById("auth")?.classList.remove("hidden");});return;
    }
    const total=Math.floor(remaining/1000),days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60,pad=n=>String(n).padStart(2,"0");
    box.innerHTML=`<div class="action-lock-card action-lock-full mc-lock-themed"><div class="action-lock-icon">👢</div><h1>You've been kicked</h1><p class="mc-lock-subtitle">You cannot join the chat right now.</p><h2>Time until you can rejoin</h2><div class="action-lock-countdown">${days}:${pad(hours)}:${pad(minutes)}:${pad(seconds)}</div><small>Days : Hours : Minutes : Seconds</small><div class="action-lock-reason"><b>Reason</b><br>${safeReason}</div><div class="mc-lock-button disabled">Rejoin unavailable</div></div>`;
    box.classList.remove("hidden");actionLockTimer=setTimeout(refresh,1000);
  };refresh();
}
