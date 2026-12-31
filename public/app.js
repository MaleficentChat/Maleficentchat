const mcQuotedProfileCache = new Map();
const mcQuotedProfileLoads = new Map();

const mcGetById = id => document.getElementById(id);

// Retry at most once for remote images. Uploaded chat media is served by
// our own database route; retrying its 404s generated extra DB reads for every
// broken avatar/sticker and could amplify a temporary database slowdown.
document.addEventListener("error",event=>{
  const img=event.target;
  if(!(img instanceof HTMLImageElement))return;
  const attempt=Number(img.dataset.mcMediaRetry||0);
  if(attempt>=1)return;
  const source=img.dataset.mcMediaOriginal||img.currentSrc||img.src;
  if(!source)return;
  let retryUrl;
  try{
    retryUrl=new URL(source,window.location.href);
    if(retryUrl.origin===window.location.origin&&retryUrl.pathname.startsWith("/uploads/"))return;
  }catch{return;}
  img.dataset.mcMediaOriginal=source;
  img.dataset.mcMediaRetry="1";
  event.stopImmediatePropagation();
  window.setTimeout(()=>{
    if(!img.isConnected||img.dataset.mcMediaOriginal!==source)return;
    retryUrl.searchParams.set("mc_retry",String(Date.now()));
    img.src=retryUrl.href;
  },700);
},true);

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


// PM message actions are opened only by tapping the visible ⋯ control.
// A normal tap on the message body never opens the action row.
document.addEventListener("click",event=>{
 const target=event.target instanceof Element?event.target:event.target?.parentElement;
 if(!target)return;
 const trigger=target.closest("#dmMessages .dm-actions-trigger");
 if(trigger){
  event.preventDefault();event.stopPropagation();
  const message=trigger.closest(".dm-msg[data-dmid]");
  if(!message)return;
  const wasOpen=message.classList.contains("dm-actions-open");
  document.querySelectorAll("#dmMessages .dm-msg.dm-actions-open").forEach(node=>node.classList.remove("dm-actions-open"));
  if(!wasOpen)message.classList.add("dm-actions-open");
  return;
 }
 if(!target.closest("#dmMessages .dm-message-actions")){
  document.querySelectorAll("#dmMessages .dm-msg.dm-actions-open").forEach(node=>node.classList.remove("dm-actions-open"));
 }
},true);
if(!document.getElementById("mcDMActionTriggerStyle")){
 const style=document.createElement("style");
 style.id="mcDMActionTriggerStyle";
 style.textContent="#dmMessages .dm-msg{position:relative;display:flex;align-items:flex-end;gap:5px;width:100%;box-sizing:border-box}#dmMessages .dm-actions-trigger{display:inline-flex;align-items:center;justify-content:center;position:static;flex:0 0 25px;width:25px;height:28px;margin:0;padding:0;border:0;border-radius:8px;background:transparent;color:var(--text,inherit);font-size:19px;line-height:1;cursor:pointer;order:2}#dmMessages .dm-msg.theirs .dm-message-avatar{order:1}#dmMessages .dm-msg.theirs .dm-actions-trigger{order:2}#dmMessages .dm-msg.theirs .msg-body{order:3}#dmMessages .dm-msg.mine .dm-message-receipt{position:absolute;left:0;bottom:0;order:0;margin:0;align-self:auto}#dmMessages .dm-msg.mine .msg-body{order:2;margin-left:auto}#dmMessages .dm-msg.mine .dm-actions-trigger{order:3}#dmMessages .dm-msg.mine .dm-message-avatar{order:4}#dmMessages .dm-msg .msg-body{padding-right:0;min-width:0}#dmMessages .dm-msg.dm-actions-open .dm-actions-trigger{background:var(--surface-3,rgba(255,255,255,.17))}#dmMessages .dm-message-receipt{font-size:12px;line-height:1;white-space:nowrap;opacity:.78;padding:0 2px 5px}";
 document.head.appendChild(style);
}

// Keep the Customised Text shortcut reliable across profile-menu rerenders and nested click handlers.
document.addEventListener("click", event => {
  const button = event.target instanceof Element ? event.target.closest("#profileCustomisedText") : null;
  if (!button || button.disabled || button.classList.contains("hidden")) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  mcGetById("topProfileDropdown")?.classList.add("hidden");
  try {
    openCustomisedText();
  } catch (error) {
    console.error("Customised Text shortcut failed:", error);
    toast(error?.message || "Could not open Customised Text.");
  }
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
{id:"obsidian",name:"Obsidian",emoji:"🌑",bg:"#101114",bubble:"#292c33",accent:"#a7aab4",palette:{bg:"#101114",deep:"#090a0d",panel:"#17191f",panel2:"#20232b",panel3:"#2a2e38",text:"#f4f5f8",muted:"#a4a8b3",accent:"#858b9a",accent2:"#c0c5d0",soft:"rgba(133,139,154,.18)",border:"rgba(192,197,208,.15)",borderStrong:"rgba(192,197,208,.27)",bubble:"#292c33",mine:"#424958"}},
{id:"dark",name:"Dark",emoji:"🌑",bg:"#050505",bubble:"#171717",accent:"#dedede",palette:{bg:"#050505",deep:"#000000",panel:"#0b0b0b",panel2:"#121212",panel3:"#1b1b1b",text:"#f5f5f5",muted:"#a1a1a1",accent:"#bdbdbd",accent2:"#eeeeee",soft:"rgba(238,238,238,.09)",border:"rgba(238,238,238,.10)",borderStrong:"rgba(238,238,238,.20)",bubble:"#171717",mine:"#292929"}},
{id:"midnight",name:"Midnight",emoji:"🌌",bg:"#0b1424",bubble:"#1d2b43",accent:"#78a9e8",palette:{bg:"#0b1424",deep:"#060d19",panel:"#111e32",panel2:"#172740",panel3:"#203451",text:"#edf4ff",muted:"#9eafc8",accent:"#6198df",accent2:"#9bc4f5",soft:"rgba(97,152,223,.2)",border:"rgba(155,196,245,.16)",borderStrong:"rgba(155,196,245,.3)",bubble:"#1d2b43",mine:"#31547e"}},
{id:"forest",name:"Forest",emoji:"🌲",bg:"#0d1b16",bubble:"#1e382b",accent:"#70c49a",palette:{bg:"#0d1b16",deep:"#07110d",panel:"#13251c",panel2:"#1a3024",panel3:"#254332",text:"#effaf3",muted:"#a2c1ad",accent:"#58ad7d",accent2:"#91d7ae",soft:"rgba(88,173,125,.2)",border:"rgba(145,215,174,.16)",borderStrong:"rgba(145,215,174,.3)",bubble:"#1e382b",mine:"#2f6447"}},
{id:"rose",name:"Rose",emoji:"🌹",bg:"#211018",bubble:"#452332",accent:"#e28aa8",palette:{bg:"#211018",deep:"#13090e",panel:"#2c1721",panel2:"#3a202d",panel3:"#4b2a39",text:"#fff1f5",muted:"#d0a6b4",accent:"#cf6f91",accent2:"#f0a9bf",soft:"rgba(207,111,145,.2)",border:"rgba(240,169,191,.16)",borderStrong:"rgba(240,169,191,.3)",bubble:"#452332",mine:"#754057"}},
{id:"lavender",name:"Lavender",emoji:"💜",bg:"#171326",bubble:"#302746",accent:"#b39ae8",palette:{bg:"#171326",deep:"#0d0919",panel:"#201a32",panel2:"#2a2240",panel3:"#382d52",text:"#f6f1ff",muted:"#b9aecf",accent:"#9b7bd5",accent2:"#c7b4f2",soft:"rgba(155,123,213,.2)",border:"rgba(199,180,242,.16)",borderStrong:"rgba(199,180,242,.3)",bubble:"#302746",mine:"#55417b"}},
{id:"sunset",name:"Sunset",emoji:"🌇",bg:"#21150f",bubble:"#432a1c",accent:"#e5a05e",palette:{bg:"#21150f",deep:"#130b07",panel:"#2c1b12",panel2:"#3a2417",panel3:"#4c301e",text:"#fff5ec",muted:"#d1b09a",accent:"#d88a43",accent2:"#f2bd83",soft:"rgba(216,138,67,.2)",border:"rgba(242,189,131,.16)",borderStrong:"rgba(242,189,131,.3)",bubble:"#432a1c",mine:"#754625"}},
{id:"ocean",name:"Ocean",emoji:"🌊",bg:"#0b1b22",bubble:"#173641",accent:"#62c3d6",palette:{bg:"#0b1b22",deep:"#061116",panel:"#102630",panel2:"#17343f",panel3:"#204652",text:"#edfbff",muted:"#9fc4cd",accent:"#45aabd",accent2:"#86d8e5",soft:"rgba(69,170,189,.2)",border:"rgba(134,216,229,.16)",borderStrong:"rgba(134,216,229,.3)",bubble:"#173641",mine:"#276071"}},
{id:"cyberpunk",name:"Cyberpunk",emoji:"⚡",bg:"#170d20",bubble:"#351b3d",accent:"#ed5ce6",palette:{bg:"#170d20",deep:"#0c0612",panel:"#21122c",panel2:"#30183d",panel3:"#41204f",text:"#fff0ff",muted:"#c9a5ce",accent:"#df4fd6",accent2:"#ff8af4",soft:"rgba(223,79,214,.2)",border:"rgba(255,138,244,.17)",borderStrong:"rgba(255,138,244,.32)",bubble:"#351b3d",mine:"#672b70"}},
{id:"aurora",name:"Aurora",emoji:"✨",bg:"#0c1c20",bubble:"#1d3538",accent:"#65d5bd",palette:{bg:"#0c1c20",deep:"#061114",panel:"#12272b",panel2:"#1a3438",panel3:"#25474a",text:"#effffc",muted:"#a5c9c5",accent:"#4dbda7",accent2:"#8ce6d3",soft:"rgba(77,189,167,.2)",border:"rgba(140,230,211,.16)",borderStrong:"rgba(140,230,211,.3)",bubble:"#1d3538",mine:"#2b625c"}},
{id:"sakura",name:"Sakura",emoji:"🌸",bg:"#24151e",bubble:"#49303e",accent:"#f19abd",palette:{bg:"#24151e",deep:"#150b11",panel:"#301d29",panel2:"#402737",panel3:"#533447",text:"#fff3f8",muted:"#d2adbd",accent:"#e582aa",accent2:"#f7b9d0",soft:"rgba(229,130,170,.2)",border:"rgba(247,185,208,.16)",borderStrong:"rgba(247,185,208,.3)",bubble:"#49303e",mine:"#79445f"}},
{id:"ember",name:"Ember",emoji:"🔥",bg:"#21110e",bubble:"#45221a",accent:"#ed795b",palette:{bg:"#21110e",deep:"#130805",panel:"#2d1712",panel2:"#3c1e17",panel3:"#50271d",text:"#fff3ef",muted:"#d1a69b",accent:"#df6749",accent2:"#f69a7f",soft:"rgba(223,103,73,.2)",border:"rgba(246,154,127,.16)",borderStrong:"rgba(246,154,127,.3)",bubble:"#45221a",mine:"#793b2c"}},
{id:"ice",name:"Ice Palace",emoji:"🧊",bg:"#101d2a",bubble:"#20384d",accent:"#8ac8f2",palette:{bg:"#101d2a",deep:"#08121c",panel:"#172838",panel2:"#20374b",panel3:"#2b465e",text:"#f1f9ff",muted:"#a9c1d4",accent:"#6bb4e6",accent2:"#a9dcfa",soft:"rgba(107,180,230,.2)",border:"rgba(169,220,250,.16)",borderStrong:"rgba(169,220,250,.3)",bubble:"#20384d",mine:"#355f80"}}
];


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

  // Private-message quote
 dmReplyTo: null,
dmReplyUser: null,
dmReplyAuthor: null,
dmReplyText: null,

  socket: null,
  view: "home",

  featureGrants: {},
  roomListMode: "all",
  showHiddenRoomsOnly: false,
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
    "'": "&#39;"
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

const RANK_BADGE_SYMBOLS={MEMBER:"👤",VIP:"💎",VERIFIED:"💠",PREMIUM:"🌟",EMERALD:"💚",MOD:"🛡️",ADMIN:"⚔️",SUPER_ADMIN:"🔥",ELITE:"🔱",GUARDIAN:"🪽",COOWNER:"♛",OWNER:"👑",DEVELOPER:"⚒️"};
Object.assign(rankIcon,RANK_BADGE_SYMBOLS);
const EMERALD_BADGE_IMAGE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAAwFBMVEUAAAADJB0IWSj9/v0TYlQPmCsWnVqb6d/e+fZh2atj5dUgopdXqZ4Z2lcj0qIY1TGX6KZZ4mMTaWlMnmtpcW0VbCSt9+4x4dEKNkc4vDjd/fIcMy8uX1BYql1R4DR28XmNta8uYVIkdZCu/KvP/LL1/v4RrNNNa10gWToA/wBLdGhKmlZ48vKXjKAlOTs/v383lU8wpE8A//9MmG5xuLiL7HaN8uUftLRHtcNj2Zv/av/M/7glOEIweTc/f78rgifwaAAUAAAAQHRSTlMA/f0D/P39/Pz8/f39/f3+9/cE/RIKFf75A16kWwX+C/2a/BD+k/1WlwH+qgIRbQRsmAFuA+5hA/6hBCuwRQSqb8mMogAABNlJREFUeNrtVmlX4zgQlGVJti4fOBcBAgnhHhhmgbn2+v//aqvbNuEIEJi336bfw3nY6lJ19SGJ9BdN/DLAb/sf7Y/00+GI7AOCD7c+fztb8z693drAu1+TpqPRFHY0PYJNpz2DwQZEhrvih7U2y7L8kR2JIXtvvUAk3cNjb/dUSlPArHXOPQEJyfxkxPTW+B/i72pHGmOkVKYwHiAtRPskA0Ki5jdgMHjmvyfSC5nge6XwTKRSDDGG93jMEHkOCF7SVCnv94i/mFZKqpDlWdIZeABjTOEULsuZgkpkIqVe5ujCJ/vfNI064E1UB6CNMrUxhfeFpTgIAN5AMM0dODyMYiSmgThjnzzH3rrUxJUECchH6ATNz/GJJMLPRTpc1conkQYlbaYUSX0QGghJXGM0JiIdgVAyZwPYg0FCLKQQ2/fx/5NmCziHRHVJy7KAJaYBUmMakFNwM8EbXdVMjSKkwHsCwqvkgBQynX/mjORVMlEqTFpRlA0mbySjwUwv5K346pWaZIaCrzp/5ygKGQEQQkhkh2CRZPDxLPS833+0mKgkOArOFL2/g5fRCLlA7IXsODgDV6Vcm+srwSU18srgnTJcPAeULRJ+0gHYzAagdQgKDI79uM21HECGWyECIggAMdEUSjFAsOckNgCUdR5JSFYIBDDuypVzkGV+svAGAN7nlE1mgM8F9YVx3kMFxc6Saxz7FR0AddYoc8ceUSAMn+dSE4WKKSpIoi3qMJCOBEAVgLdYCRCCuKQBcqr8An3D/gfYI8A/cK6l9Hg9BsB355NJHwVACudJzr9SHg079NZ7Rw0/SSYeDCiFvLoBXYe2DmGh+mQCHR1CanQNcdm+P0cvOfA4dnm/dqJMhRion78H32ECVJLahRq0/lti0O1HoGrhjykQKAYFY6wqz53kkAkpuzqGDIkf794PULFL8XKLtEjndQ3uGBw19SKy0GDEKdkDcEP51QBeIUjf1bku+SlVX4Ley44ANyMSMX88kXZaau0waTs26YUkgIJmQPs/pdKrSbqVPkOgJPcIfeGtfsWMQdGgKCZUwJO5etn6qccApp9vFNBM48NME0QyeOqPVLQaklS67AN4AMAayabWROFk3ZE24BU0SGSpeSLey97CUW/FWbneHwea+Fsbo03TJQFFYB4CEAZGZA2C11i8xrbFdYxFjLQe22iaR6vEcYAaX3Up1vsTwhdtc/ailNEI1roF0F14JTDqdPulE3oIhKoyEpNXk5VamzYBkBWuhFjWqdh/6Vw/G4pT6CBVpaGjLstYm5ZPWUhjrQFAPLyf5uvuNeLnDgWLZJVlaet6WWmai0ClIx+TWu+vzpP195MBx1zHWJZVvsyzspzBH12B8sfcPXndnxF48kVCWOZ5BSZa17adh/L6pQQ8uiNhWqHfoEG1XFaUOl0aUlPK3U3uaJ/F14wPVyRsNqv5iAUHqoSdzW55QEAiEs1RUDnFaKtmc38hvgkh2Y8BAGQynBfy9O34VzqcUN1FHamcIt3alPySIsub2xVittQ91P506F2su5m9ZvO2lzVfSqL9Ic4G77xtz/sJqFHFfI97nw3FjezmkL4Tb9Xfettt+1rfHb7cf69zEDR+tEg/5k+0/8QIvXh+rX0Pgv7350f3J9sXH5D/OcJve8P+Ay5uRchIh2QMAAAAAElFTkSuQmCC';
const CUSTOM_RANK_BADGE_IMAGES={VERIFIED:"/rank-badges/verified-custom.svg",PREMIUM:"/rank-badges/premium-custom.svg",DEVELOPER:"/rank-badges/developer-custom.svg",OWNER:"/rank-badges/owner-custom.svg",GUARDIAN:"/rank-badges/guardian-custom.svg",ELITE:"/rank-badges/elite-custom.svg"};
const rankBadgeVisual = normalized => RANK_BADGE_SYMBOLS[normalized]||rankIcon[normalized]||"👤";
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
function clearUploadFileSelection(file){
  if(!file)return;
  document.querySelectorAll('input[type="file"]').forEach(input=>{
    const selected=input.files?.[0];
    if(!selected)return;
    const sameFile=selected===file||(selected.name===file.name&&selected.size===file.size&&selected.lastModified===file.lastModified);
    if(!sameFile)return;
    input.value="";
    input.dispatchEvent(new Event("change",{bubbles:true}));
  });
}
let uploadProgressUI=null;
function updateUploadProgressUI(){
  if(!uploadProgressUI)return;
  let loaded=0,total=0;const items=[...activeUploadCards.values()];
  for(const item of items){loaded+=Number(item.loaded)||0;total+=Number(item.total)||0;}
  const transferred=total>0?Math.min(100,Math.round(loaded/total*100)):0;
  const serverAcknowledged=items.length>0&&items.every(item=>item.completed===true);
  uploadProgressUI.fill.style.width=(serverAcknowledged?100:Math.min(97,Math.round(transferred*.97)))+"%";
}
function uploadProgressCard(id,fileName){
  const root=ensureUploadProgressRoot();
  if(!uploadProgressUI){
    const card=document.createElement("article");card.className="mc-upload-item";
    const track=document.createElement("div");track.className="mc-upload-track";
    const fill=document.createElement("div");fill.className="mc-upload-fill";track.appendChild(fill);
    const cancel=document.createElement("button");cancel.type="button";cancel.className="mc-upload-cancel";cancel.textContent="Cancel";
    card.append(track,cancel);root.appendChild(card);uploadProgressUI={card,fill,cancel};
    cancel.addEventListener("click",()=>{for(const item of [...activeUploadCards.values()])if(item.xhr&&!item.cancelled){item.cancelled=true;item.xhr.abort();}});
  }
  const item={...uploadProgressUI,xhr:null,cancelled:false,file:null,loaded:0,total:0};activeUploadCards.set(id,item);return item;
}
function uploadWithProgress(url,options={}){
  return new Promise((resolve,reject)=>{
    const id="upload-"+Date.now()+"-"+Math.random().toString(36).slice(2);
    const file=options.body instanceof FormData?[...options.body.values()].find(value=>value instanceof File):null;
    const item=uploadProgressCard(id,file?.name||"Uploading attachment");
    item.file=file||null;
    const xhr=new XMLHttpRequest();item.xhr=xhr;
    xhr.open(options.method||"POST",url,true);
    xhr.withCredentials=true;
    Object.entries(options.headers||{}).forEach(([key,value])=>{if(value!=null)xhr.setRequestHeader(key,String(value));});
    const setProgress=(loaded,total)=>{item.loaded=loaded;item.total=total;item.fill.style.width=(total>0?Math.min(97,Math.round(loaded/total*97)):0)+"%";updateUploadProgressUI();};
    xhr.upload.addEventListener("progress",event=>{if(event.lengthComputable)setProgress(event.loaded,event.total);});
    xhr.addEventListener("load",()=>{
      let data={};try{data=JSON.parse(xhr.responseText||"{}");}catch{}
      if(data.restrictedMedia===true)clearUploadFileSelection(file);
      if(xhr.status>=200&&xhr.status<300){
        item.completed=true;item.loaded=Number(file?.size)||item.total;item.total=Number(file?.size)||item.total;updateUploadProgressUI();
        setTimeout(()=>{activeUploadCards.delete(id);if(!activeUploadCards.size){item.card.remove();uploadProgressRoot?.remove();uploadProgressRoot=null;uploadProgressUI=null;}else updateUploadProgressUI();},1800);
        resolve({ok:true,status:xhr.status,json:async()=>data});
      }else{
        item.fill.style.opacity=".45";
        setTimeout(()=>{activeUploadCards.delete(id);if(!activeUploadCards.size){item.card.remove();uploadProgressRoot?.remove();uploadProgressRoot=null;uploadProgressUI=null;}else updateUploadProgressUI();},6000);
        resolve({ok:false,status:xhr.status,json:async()=>data});
      }
    });
    xhr.addEventListener("error",()=>{
      item.fill.style.opacity=".45";
      setTimeout(()=>{activeUploadCards.delete(id);if(!activeUploadCards.size){item.card.remove();uploadProgressRoot?.remove();uploadProgressRoot=null;uploadProgressUI=null;}else updateUploadProgressUI();},6000);
      reject(new Error("Network error while uploading. Please try again."));
    });
    xhr.addEventListener("abort",()=>{
      item.fill.style.opacity=".45";
      setTimeout(()=>{activeUploadCards.delete(id);if(!activeUploadCards.size){item.card.remove();uploadProgressRoot?.remove();uploadProgressRoot=null;uploadProgressUI=null;}else updateUploadProgressUI();},1600);
      reject(new Error("Upload cancelled."));
    });
    xhr.send(options.body);
  });
}

async function mcPreparePhotoUpload(file){
  if(!file||!String(file.type||"").startsWith("image/")||/\.gif$/i.test(file.name||""))return file;
  try{
    if(typeof createImageBitmap!=="function"||typeof File!=="function")return file;
    const bitmap=await createImageBitmap(file);
    const maxEdge=1600,scale=Math.min(1,maxEdge/Math.max(bitmap.width,bitmap.height));
    const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
    if(scale===1&&file.size<700*1024){bitmap.close?.();return file;}
    const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
    const context=canvas.getContext("2d",{alpha:true});if(!context){bitmap.close?.();return file;}
    context.drawImage(bitmap,0,0,width,height);bitmap.close?.();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.78));
    if(!blob||blob.size>=file.size)return file;
    const base=String(file.name||"photo").replace(/\.[^.]+$/,"");
    return new File([blob],base+".webp",{type:"image/webp",lastModified:file.lastModified||Date.now()});
  }catch(error){console.warn("Photo optimization skipped:",error?.message||error);return file;}
}
async function mcMapConcurrent(items,limit,worker){const results=new Array(items.length);let next=0;const runners=Array.from({length:Math.min(limit,items.length)},async()=>{while(true){const index=next++;if(index>=items.length)return;results[index]=await worker(items[index],index);}});await Promise.all(runners);return results;}
function setupMultiPhotoPicker(inputId,labelId){
  if(!document.getElementById("mc-multi-preview-style")){const style=document.createElement("style");style.id="mc-multi-preview-style";style.textContent=".mc-multi-preview{display:flex;align-items:center;gap:6px;max-width:100%;overflow-x:auto;padding:5px 2px;margin:3px 0}.mc-multi-thumb{position:relative;flex:none;width:43px;height:43px;border-radius:8px;overflow:hidden;border:1px solid var(--border);background:var(--panel-2)}.mc-multi-thumb img{width:100%;height:100%;object-fit:cover;display:block}.mc-multi-remove{position:absolute;right:2px;top:2px;width:16px;height:16px;min-height:16px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.75);color:#fff;font-size:12px;line-height:16px}.mc-multi-add{flex:none;width:43px;height:43px;border:1px dashed var(--border-strong);border-radius:8px;background:transparent;color:var(--text);font-size:19px}.mc-multi-count{font-size:11px;color:var(--muted);white-space:nowrap}";document.head.appendChild(style);}
  const input=mcGetById(inputId);if(!input||input.dataset.multiPickerBound)return;input.dataset.multiPickerBound="true";input.multiple=true;
  const label=mcGetById(labelId),preview=document.createElement("div");preview.className="mc-multi-preview";preview.hidden=true;
  (label?.parentElement||input.parentElement)?.insertBefore(preview,label?.nextSibling||input.nextSibling);
  let files=[];
  const sync=()=>{const transfer=new DataTransfer();files.forEach(file=>transfer.items.add(file));input.files=transfer.files;preview.replaceChildren();preview.hidden=!files.length;if(label)label.textContent=files.length?files.length+" photo"+(files.length===1?"":"s"):"";
    files.forEach((file,index)=>{const url=URL.createObjectURL(file),tile=document.createElement("div");tile.className="mc-multi-thumb";const img=document.createElement("img");img.src=url;img.alt="Selected photo "+(index+1);img.onload=()=>URL.revokeObjectURL(url);tile.appendChild(img);const remove=document.createElement("button");remove.type="button";remove.className="mc-multi-remove";remove.textContent="×";remove.setAttribute("aria-label","Remove photo");remove.addEventListener("click",()=>{files.splice(index,1);sync();});tile.appendChild(remove);preview.appendChild(tile);});
    if(files.length){const add=document.createElement("button");add.type="button";add.className="mc-multi-add";add.textContent="+";add.setAttribute("aria-label","Add more photos");add.addEventListener("click",()=>input.click());preview.appendChild(add);const count=document.createElement("span");count.className="mc-multi-count";count.textContent=files.length+"/10";preview.appendChild(count);}
  };
  input.addEventListener("change",()=>{const incoming=Array.from(input.files||[]);if(!incoming.length){files=[];sync();return;}if(incoming.some(file=>!String(file.type||"").startsWith("image/"))){files=incoming.slice(0,1);const transfer=new DataTransfer();files.forEach(file=>transfer.items.add(file));input.files=transfer.files;preview.hidden=true;if(label)label.textContent=files[0]?.name||"";return;}const combined=[...files,...incoming.filter(file=>!files.some(old=>old.name===file.name&&old.size===file.size&&old.lastModified===file.lastModified))];files=combined.slice(0,10);if(combined.length>10)toast("You can send up to 10 photos at once.");sync();});
  input.addEventListener("mc-clear-multi",()=>{files=[];sync();});
}

// Share overlapping reads and briefly reuse panel data so reopening social panels is instant.
const mcInflightGetRequests = new Map();
const mcPanelReadCache = new Map();
const mcPanelReadTtl = 45000;
const mcPanelPersistentTtl = 10 * 60 * 1000;
const mcPanelPersistentStorageKey = "mc_panel_cache_v2";
function mcPanelCacheKey(url,headers){return String(url)+"|"+JSON.stringify(Object.entries(headers).sort(([a],[b])=>a.localeCompare(b)));}
function mcPanelHash(value){let h=2166136261;for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function mcPanelPersistentKey(url,token){return mcPanelHash(String(token||"guest"))+"|"+String(url);}
function mcPanelCanPersist(url){
  // Persist only low-sensitivity reference content. Never persist DMs, wallet,
  // notifications, account settings, sessions, staff toolss or moderation data.
  return /^\/api\/(?:community-rules|shop|name-stickers|leaderboard)(?:[/?#]|$)/.test(String(url));
}
function mcReadPersistentPanelCache(key){
  try{
    const store=JSON.parse(localStorage.getItem(mcPanelPersistentStorageKey)||"{}");
    const entry=store[key];
    if(!entry||Date.now()-entry.at>mcPanelPersistentTtl){if(entry){delete store[key];localStorage.setItem(mcPanelPersistentStorageKey,JSON.stringify(store));}return null;}
    return entry;
  }catch{return null;}
}
function mcWritePersistentPanelCache(key,body){
  try{
    const store=JSON.parse(localStorage.getItem(mcPanelPersistentStorageKey)||"{}");
    store[key]={at:Date.now(),body};
    const entries=Object.entries(store).sort((a,b)=>b[1].at-a[1].at).slice(0,12);
    const compact=Object.fromEntries(entries);
    let serialized=JSON.stringify(compact);
    // Keep browser storage bounded; large responses remain memory-cached only.
    if(serialized.length>900000)return;
    localStorage.setItem(mcPanelPersistentStorageKey,serialized);
  }catch{}
}
function mcInvalidatePanelReadCache(){
  mcPanelReadCache.clear();
  try{localStorage.removeItem(mcPanelPersistentStorageKey);}catch{}
}

async function api(url, opt = {}) {
  const headers = { ...(opt.headers || {}) };

  // GET/HEAD requests have no body, so omit Content-Type rather than sending
  // an unnecessary header on every read-only action.
  if (opt.body != null && !(opt.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  try{const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;if(timezone)headers["x-client-timezone"]=timezone;}catch{}
  const token=safeStorage.getItem("mc_token");
  if(token) headers["x-auth-token"]=token;
  // Attach the room access token to every room-scoped API call that needs it,
  // including YouTube sharing. Previously the token was only sent for messages
  // and pinned messages, so the YouTube endpoint always rejected the request.
  const roomMatch=String(url).match(/\/api\/rooms\/([^/?#]+)(?:\/|$)/);
  if(roomMatch&&window.__mcRoomJoinTokens?.[String(roomMatch[1])])headers['x-room-join-token']=window.__mcRoomJoinTokens[String(roomMatch[1])];
  if(roomMatch){try{const roomAccess=JSON.parse(safeStorage.getItem('mc_room_join')||'null');if(roomAccess?.roomId!=null&&String(roomAccess.roomId)===String(roomMatch[1])&&roomAccess.joinToken)headers['x-room-join-token']=roomAccess.joinToken;}catch{}}
  // The AI Tone endpoint is not nested under /api/rooms/:id, so forward the active room join token explicitly.
  if(String(url).split(/[?#]/,1)[0]==="/api/ai/tone"){
    try{
      const toneBody=typeof opt.body==="string"?JSON.parse(opt.body):opt.body;
      if(toneBody?.channel==="room"&&toneBody?.roomId!=null){
        const toneRoomId=String(toneBody.roomId),memoryToken=window.__mcRoomJoinTokens?.[toneRoomId];
        if(memoryToken)headers["x-room-join-token"]=memoryToken;
        else{const roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(roomAccess?.roomId||"")===toneRoomId&&roomAccess?.joinToken)headers["x-room-join-token"]=roomAccess.joinToken;}
      }
    }catch{}
  }
  const messageMatch=String(url).match(/\/api\/messages\/[^/?#]+(?:\/|$)/);
  if(!roomMatch&&messageMatch){const activeRoomId=String(state.currentRoom||"");const memoryToken=window.__mcRoomJoinTokens?.[activeRoomId];if(memoryToken)headers["x-room-join-token"]=memoryToken;else{try{const roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(roomAccess?.roomId!=null&&String(roomAccess.roomId)===activeRoomId&&roomAccess.joinToken)headers["x-room-join-token"]=roomAccess.joinToken;}catch{}}}
  if(!roomMatch&&/\/api\/messages\/[^/?#]+\/forward(?:[?#]|$)/.test(String(url))){
    try{const body=typeof opt.body==="string"?JSON.parse(opt.body):opt.body;const memoryToken=body?.roomId!=null?window.__mcRoomJoinTokens?.[String(body.roomId)]:null;const roomAccess=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(memoryToken)headers["x-room-join-token"]=memoryToken;else if(body?.roomId!=null&&String(roomAccess?.roomId)===String(body.roomId)&&roomAccess?.joinToken)headers["x-room-join-token"]=roomAccess.joinToken;}catch{}
  }
  // API responses must never be read from or written to the browser HTTP cache.
  // In particular, chat history must be fetched fresh after reloads.
  // Attach the selected visual effect only to room and private-message sends.
  // The server validates rank access and persists the effect ID with each message.
  if(String(opt.method||"GET").toUpperCase()==="POST"){
    const target=String(url);
    const cleanTarget=target.split(/[?#]/,1)[0];
    const isRoomMessage=cleanTarget.startsWith("/api/rooms/")&&["/messages","/sticker","/gif","/youtube"].some(suffix=>cleanTarget.endsWith(suffix));
    const isMessageEndpoint=isRoomMessage;
    if(isMessageEndpoint){
      const effectId=window.MCMessageEffects?.getSelectedEffect?.()||"";
      if(opt.body instanceof FormData){
        if(effectId)opt.body.set("effectId",effectId);
        else opt.body.delete("effectId");
      }else if(typeof opt.body==="string"){
        try{
          const payload=JSON.parse(opt.body);
          if(payload&&typeof payload==="object"&&!Array.isArray(payload)){
            if(effectId)payload.effectId=effectId;
            else delete payload.effectId;
            opt.body=JSON.stringify(payload);
          }
        }catch{}
      }
    }
  }
  const {uploadProgress=false,...cleanOpt}=opt;
  const requestOptions={...cleanOpt,cache:"no-store",headers,credentials:"same-origin"};
  const requestMethod=String(requestOptions.method||"GET").toUpperCase();
  const runRequest=async()=>{
    const response=uploadProgress && opt.body instanceof FormData
      ? await uploadWithProgress(url,requestOptions)
      : await fetch(url,requestOptions);
    const responseBody=await response.json().catch(()=>({}));
    return {res:response,body:responseBody};
  };
  let responseData;
  if(requestMethod!=="GET")mcInvalidatePanelReadCache();
  if(requestMethod==="GET"){
    const requestKey=mcPanelCacheKey(url,headers);
    const panelRead=/^\/api\/(?:dm\/conversations|private-nicknames|friends|notifications|staff\/dashboard|staff\/unread-count|community-rules|shop|name-stickers|leaderboard|wallet|settings|security\/sessions)(?:[/?#]|$)/.test(String(url));
    const cached=panelRead?mcPanelReadCache.get(requestKey):null;
    if(cached&&Date.now()-cached.at<mcPanelReadTtl){return JSON.parse(JSON.stringify(cached.body));}
    const persistentAllowed=panelRead&&mcPanelCanPersist(url);
    const persistentKey=persistentAllowed?mcPanelPersistentKey(url,token):"";
    if(persistentAllowed){
      const saved=mcReadPersistentPanelCache(persistentKey);
      if(saved){mcPanelReadCache.set(requestKey,{at:Date.now(),body:saved.body});return JSON.parse(JSON.stringify(saved.body));}
    }
    let pending=mcInflightGetRequests.get(requestKey);
    if(!pending){
      pending=runRequest();
      mcInflightGetRequests.set(requestKey,pending);
    }
    try{responseData=await pending;}
    finally{if(mcInflightGetRequests.get(requestKey)===pending)mcInflightGetRequests.delete(requestKey);}
    if(panelRead&&responseData.res.ok){
      mcPanelReadCache.set(requestKey,{at:Date.now(),body:responseData.body});
      if(persistentAllowed)mcWritePersistentPanelCache(persistentKey,responseData.body);
    }
  }else responseData=await runRequest();
  const {res,body}=responseData;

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

  return requestMethod==="GET" ? JSON.parse(JSON.stringify(body)) : body;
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
async function showSiteNotification(title,body,targetView,targetUrl,notificationTag){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const options={body,icon:"/favicon.svg",badge:"/favicon.svg",tag:String(notificationTag||("mc-"+String(title).slice(0,32))).slice(0,100),renotify:false,data:{url:targetUrl||("/"+(targetView==="messages"?"#messages":"#rooms"))},actions:targetView==="messages"?[{action:"reply",title:"Reply"},{action:"open",title:"Open chat"}]:[]};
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

  // Keep the room menu, minimized private-chat avatars, and People toggle together.
  const roomOptions=mcGetById("roomMenu");
  const feedShortcut=mcGetById("malFeedShortcut");
  let spacer=mcGetById("mainChatMinimizedSpacer");
  if(!spacer){spacer=document.createElement("div");spacer.id="mainChatMinimizedSpacer";spacer.setAttribute("aria-hidden","true");}
  const peopleToggle=mcGetById("openOnlinePanel");
  if(roomOptions&&roomOptions.parentNode!==mainDock)mainDock.appendChild(roomOptions);
  if(feedShortcut&&feedShortcut.parentNode!==mainDock){
    if(roomOptions&&roomOptions.parentNode===mainDock)roomOptions.after(feedShortcut);
    else mainDock.appendChild(feedShortcut);
  }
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
      const unread=Math.max(0,Number(item.unreadCount)||0);
      if(unread){
        const badge=document.createElement("span");
        badge.className="dm-minimized-unread";
        badge.textContent=unread>99?"99+":String(unread);
        badge.setAttribute("aria-label",unread+" unread messages");
        button.appendChild(badge);
      }
      button.addEventListener("click",()=>{
        restoreMinimizedDM(item.id);
        if(mcGetById("dmList"))loadDMList().catch(()=>{});
        refreshTopDMUnreadBadge();
      });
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
  const item={id,user:state.dmPeerUser||{},unreadCount:0,nodes:Array.from(body.childNodes)};
  // Only one private conversation may be minimized at a time. Replacing it
  // releases the previous conversation's detached DOM and media nodes.
  minimizedDMWindows.length=0;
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
  requestAnimationFrame(()=>{const list=mcGetById("dmMessages");if(list)scrollDMToBottom(list,true);});
  refreshActiveDMMessageList(item.id).catch(error=>console.warn("Restored private-message refresh failed:",error?.message||error));
  refreshTopDMUnreadBadge();
}

function scrollDMToBottom(list,immediate=false){
  if(!list||!list.isConnected)return;
  const run=()=>{
    if(!list.isConnected)return;
    const top=Math.max(0,list.scrollHeight-list.clientHeight);
    if(immediate){list.scrollTop=top;return;}
    if(typeof list.scrollTo==="function")list.scrollTo({top,behavior:"smooth"});
    else list.scrollTop=top;
  };
  requestAnimationFrame(()=>requestAnimationFrame(run));
}
function dmScrollAfterAppend(list){
  if(!list||!list.isConnected)return;
  const gap=list.scrollHeight-list.scrollTop-list.clientHeight;
  // Follow new messages when the reader was already at the bottom, without
  // pulling someone away from older messages while they are scrolling.
  if(gap<180)scrollDMToBottom(list,false);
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
function mcApplyUsernameEffect(effectId){
  const id=MC_USERNAME_EFFECTS.some(x=>x.id===effectId)?effectId:"";
  const nameSelector=".instagram-user-name,.online-user-heading b,.profile-name,.message-author,.mc-display-name";
  const decorate=(root=document)=>{
    const ownName=String(state.user?.username||"").trim().toLowerCase(),ownId=String(state.user?.id||"");
    const names=[];if(root?.matches?.(nameSelector))names.push(root);root?.querySelectorAll?.(nameSelector).forEach(el=>names.push(el));
    const targets=[];
    for(const el of names){if(el.matches(".mc-name-color-target,.mc-username-effect-target"))continue;const card=el.closest("[data-user-id],.online-user,.user-card,.instagram-user-card,.profile-card");const uid=el.dataset.userId||card?.dataset.userId||card?.dataset.id||"",uname=el.dataset.username||card?.dataset.username||card?.dataset.userName||"";if(uid)el.dataset.userId=uid;if(uname)el.dataset.username=uname;el.classList.add("mc-name-color-target","mc-username-effect-target");targets.push(el);}
    if(root?.matches?.(".mc-username-effect-target"))targets.push(root);root?.querySelectorAll?.(".mc-username-effect-target").forEach(el=>targets.push(el));
    for(const el of new Set(targets)){const isOwn=(ownId&&String(el.dataset.userId||"")===ownId)||(ownName&&String(el.dataset.username||"").trim().toLowerCase()===ownName),saved=String(el.dataset.decorationEffect||el.dataset.mcEffect||""),chosen=isOwn?id:saved;if(chosen)el.dataset.mcEffect=chosen;else delete el.dataset.mcEffect;}
    applyUsernameColor(root);
  };
  decorate();
  if(!window.__mcUsernameEffectObserver&&document.body){window.__mcUsernameEffectObserver=new MutationObserver(records=>{const roots=new Set();for(const record of records){if(record.type==="attributes"){if(record.target?.nodeType===1)roots.add(record.target);continue;}for(const node of record.addedNodes||[])if(node.nodeType===1&&(node.matches?.(nameSelector)||node.querySelector?.(nameSelector)))roots.add(node);}if(roots.size&&!window.__mcUsernameEffectFrame){window.__mcUsernameEffectFrame=requestAnimationFrame(()=>{window.__mcUsernameEffectFrame=0;for(const root of roots)if(root.isConnected)decorate(root);});}});for(const root of [document.getElementById("app"),document.getElementById("modal")])if(root)window.__mcUsernameEffectObserver.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:["data-username","data-user-id","data-decoration-effect"]});}
  try{safeStorage.setItem("mc_username_effect",id);}catch{}
}
function openAnimatedNameStickers(){const profileOpen=!!(mcGetById("modal")&&!mcGetById("modal").classList.contains("hidden")&&mcGetById("modal").classList.contains("profile-open"));showCompactActionPanel('<section id="mcNameStickerShop" class="name-sticker-shop"></section>',profileOpen);loadNameStickerShop("mcNameStickerShop");}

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


async function openProfileEffects(targetUser=null){
 const self=!targetUser,target=self?(state.user||{}):targetUser;
 if(!self&&!canFeature("manage_profile_borders")){toast("No permission to edit effects.");return;}
 const items=[
  {id:"default",name:"Classic",color:"#8995a8",icon:"◯"},
  {id:"frame-azure",name:"Sapphire Neon",color:"#61dcff",icon:"💎"},
  {id:"frame-violet",name:"Amethyst Royale",color:"#df8cff",icon:"👑"},
  {id:"frame-emerald",name:"Emerald Luxe",color:"#61ffb1",icon:"🌙"},
  {id:"frame-gold",name:"Golden Prestige",color:"#ffbf57",icon:"🌹"},
  {id:"frame-orange",name:"Orange Glow",color:"#ff9d4d",icon:"✨"},
  {id:"frame-crimson",name:"Royal Blaze",color:"#ff718e",icon:"🦋"},
  {id:"frame-silver",name:"Silver Sovereign",color:"#f2f5ff",icon:"❄️"}
 ];
 let selected=String(target.profileFrameId||target.profile_data?.profileFrameId||"default");
 const owned=Array.isArray(target.ownedProfileBorders)?target.ownedProfileBorders.slice():Array.isArray(target.profile_data?.ownedProfileBorders)?target.profile_data.ownedProfileBorders.slice():[];
 let frame=selected;
 const avatarMarkup=()=>{const src=String(target.avatar||"").trim();return src?'<img src="'+esc(src)+'" alt="">':esc((target.displayName||target.username||"You").slice(0,1).toUpperCase());};
 const draw=()=>{
  const chosen=items.find(x=>x.id===selected)||items[0];
  const preview='<div class="mc-border-clean-avatar" style="--border-color:'+chosen.color+'">'+avatarMarkup()+'</div>';
  const tiles=items.map(x=>'<button type="button" class="mc-border-clean-tile '+(selected===x.id?'selected':'')+'" data-fx="'+x.id+'" aria-label="'+esc(x.name)+'" style="--border-color:'+x.color+'"><span>'+x.icon+'</span></button>').join("");
  const panelLayer=showCompactActionPanel('<section class="mc-border-clean-panel"><h2>🖼️ Profile Border</h2><div class="mc-border-clean-preview">'+preview+'</div><div class="mc-border-clean-grid">'+tiles+'</div><button id="mcBorderApply" class="primary mc-border-clean-apply" type="button" '+(frame===chosen.id?'disabled':'')+'>'+(frame===chosen.id?'Equipped':chosen.id==="default"?'Remove':'Apply')+'</button></section>',false);
  if(panelLayer){
    panelLayer.classList.add("mc-profile-border-layer");
    panelLayer.style.setProperty("position","fixed","important");
    panelLayer.style.setProperty("top","calc(env(safe-area-inset-top, 0px) + var(--mc-site-header-height, 64px) + 7px)","important");
    panelLayer.style.setProperty("left","50%","important");
    panelLayer.style.setProperty("right","auto","important");
    panelLayer.style.setProperty("bottom","auto","important");
    panelLayer.style.setProperty("transform","translateX(-50%)","important");
    panelLayer.style.setProperty("z-index","1000000","important");
    panelLayer.style.setProperty("max-height","calc(100dvh - var(--mc-site-header-height, 64px) - 84px)","important");
  }
  const profileModal=mcGetById("modal");
  if(profileModal){profileModal.classList.add("hidden");profileModal.classList.remove("profile-open","warning-modal");profileModal.setAttribute("aria-hidden","true");}
  document.querySelectorAll("#mcCompactActionPanel .mc-border-clean-tile").forEach(b=>b.onclick=()=>{selected=b.dataset.fx;draw();});
  const apply=async id=>{
   const button=mcGetById("mcBorderApply");if(button)button.disabled=true;
   try{
    const endpoint=self?"/api/profile-borders/equip":"/api/staff/user/"+encodeURIComponent(target.id||target.userId||target._id)+"/profile-borders";
    const result=await api(endpoint,{method:"POST",body:JSON.stringify({borderId:id,effectSlot:"frame"})});
    if(result?.equipped&&result.equipped!==id)throw Error("Border change was not confirmed.");
    frame=id;target.profileFrameId=id;target.profile_data={...(target.profile_data||{}),profileFrameId:id};
    if(self){if(id!=="default"&&!owned.includes(id))owned.push(id);state.user.profileFrameId=frame;state.user.ownedProfileBorders=owned;state.user.profile_data={...(state.user.profile_data||{}),profileFrameId:frame,ownedProfileBorders:owned};}
    closeCompactActionPanel();
    const uid=target.id||target.userId||target._id;if(uid)await openUser(uid);
    else toast(id==="default"?"Profile border removed.":"Profile border applied.");
   }catch(error){toast(error.message||"Could not save profile border.");if(button)button.disabled=false;}
  };
  mcGetById("mcBorderApply").onclick=()=>apply(chosen.id);
 };
 try{draw();}catch(error){console.error("Profile Border render:",error);toast("Could not open Profile Border.");}
}

document.addEventListener("DOMContentLoaded",()=>mcApplyUsernameEffect(mcUsernameEffectSaved()));

let activeDMOverlayElementReturn=null;
function restoreDMOverlayElement(){
  const saved=activeDMOverlayElementReturn;
  if(!saved)return;
  const {element,parent,next}=saved;
  if(parent?.isConnected){
    parent.insertBefore(element,next&&next.parentNode===parent?next:null);
  }
  element.classList.remove("dm-overlay-mounted","mobile-open");
  activeDMOverlayElementReturn=null;
}
function getDMOverlayLayer(card){
  let layer=card.querySelector(":scope > .dm-panel-layer");
  if(!layer){
    layer=document.createElement("div");
    layer.className="dm-panel-layer";
    layer.setAttribute("role","dialog");
    layer.setAttribute("aria-modal","true");
    layer.setAttribute("aria-hidden","true");
    layer.addEventListener("click",event=>{if(event.target===layer)closeModal();});
    card.appendChild(layer);
  }
  return layer;
}
function openDMOverlayLayer(html, className="dm-overlay-content"){
  const overlay=mcGetById("modal"),body=mcGetById("modalBody");
  if(!overlay||!body||!body.querySelector(".dm-chat-header"))return false;
  const card=overlay.querySelector(".modal-card")||overlay;
  const layer=getDMOverlayLayer(card);
  // Restore the live People DOM before replacing an overlay opened from inside it.
  restoreDMOverlayElement();
  layer.innerHTML='<div class="dm-panel-card '+className+'"><button type="button" class="dm-panel-close" aria-label="Close panel">✕</button>'+html+'</div>';
  layer.querySelector(".dm-panel-close")?.addEventListener("click",closeModal);
  layer.classList.add("is-open");
  layer.setAttribute("aria-hidden","false");
  return true;
}
function openDMOverlayElement(element){
  const overlay=mcGetById("modal"),body=mcGetById("modalBody");
  if(!element||!overlay||!body||!body.querySelector(".dm-chat-header")||!element.parentNode)return false;
  const card=overlay.querySelector(".modal-card")||overlay;
  const layer=getDMOverlayLayer(card);
  const panelCard=document.createElement("div");
  panelCard.className="dm-panel-card dm-people-overlay";
  const close=document.createElement("button");
  close.type="button";close.className="dm-panel-close";
  close.setAttribute("aria-label","Close panel");close.textContent="✕";
  close.addEventListener("click",closeModal);
  panelCard.appendChild(close);

  // Mount the original Main Chat People panel as-is. Do not split its header,
  // tabs, list, or controls into a newly composed PM-specific panel.
  activeDMOverlayElementReturn={element,parent:element.parentNode,next:element.nextSibling};
  panelCard.appendChild(element);
  element.classList.add("mobile-open","dm-overlay-mounted");
  layer.replaceChildren(panelCard);
  layer.classList.add("is-open");
  layer.setAttribute("aria-hidden","false");
  return true;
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









function applyFeatureVisibility(){
  const root=arguments[0]||document;
  const profileViewsTab=document.querySelector('#onlineTabs [data-online-tab="profileviews"]');
  if(profileViewsTab)profileViewsTab.hidden=!canFeature("profile_views");
  if(!state.user)return;
  const scope=root&&typeof root.querySelectorAll==="function"?root:document;
  const labelRules=[
    ["staff_application_submit",/staff application/i],["view_staff_dashboard",/staff tools|management space/i],
    ["media_access",/^upload$/i],["doodle_studio",/^doodle$/i],["gif_search|gif_sending",/^gif$/i],
    ["audit_log_access",/admin logs|audit logs/i],["media_access",/^media$/i],
    ["fireworks_wish",/fireworks wish/i],["use_youtube",/^youtube$/i],
    ["emojis_stickers",/^stickers?$/i],["snow_effect",/snow effect/i],["voice_note",/voice (note|message)/i],
    ["private_messages",/private messages|send pm|message privately/i],
    ["profile_frames",/profile border|choose your profile border/i],["username_studio",/username studio/i],
    ["animated_name_stickers",/animated name stickers/i],
    ["account_modifications",/edit name|edit username|edit display name|username and display name/i],
    ["ghost_mode",/ghost mode/i],["dead_mode",/dead mode/i],["invisible_mode",/invisible mode/i],
    ["party_mode",/party mode/i],["manage_reports",/^reports?$/i],
    ["manage_filter_words",/filter management|filter words/i],["audit_log_settings",/clear logs|audit log settings/i],
    ["pin_rooms",/pin room/i],["create_rooms",/create (a )?room/i],
    ["publish_news",/publish( brand)? news|create update/i],
    ["friend_requests|manage_friends",/^friends?( & requests| requests)?$/i],
    ["block_users",/blocked users/i],["suggestions_submit|suggestions_review",/^suggestions$/i],
    ["games_access",/^games$/i],["leaderboard_access",/leaderboards?/i],
    ["view_rules",/^rules$/i],["saved_messages",/saved messages/i],["advanced_search",/advanced search/i]
  ];
  const candidates=[];
  if(scope.matches&&scope.matches("button,a,[role='button'],.quick-user-row,.nav[data-view]"))candidates.push(scope);
  scope.querySelectorAll("button,a,[role='button'],.quick-user-row,.nav[data-view]").forEach(el=>candidates.push(el));
  candidates.forEach(el=>{
    const label=String(el.getAttribute("aria-label")||el.title||el.textContent||"").replace(/\\s+/g," ").trim();
    if(!label||el.dataset.mcFeature)return;
    const rule=labelRules.find(([,pattern])=>pattern.test(label));
    if(rule)el.dataset.mcFeature=rule[0];
  });
  const featureNodes=[];
  if(scope.matches&&scope.matches("[data-mc-feature]"))featureNodes.push(scope);
  scope.querySelectorAll("[data-mc-feature]").forEach(el=>featureNodes.push(el));
  featureNodes.forEach(el=>{
    const keys=String(el.dataset.mcFeature||"").split(",").map(key=>key.trim()).filter(Boolean);
    if(!keys.length)return;
    // Commas mean every listed capability is required; "|" means any one
    // capability in that group is sufficient (e.g. a Suggestions entry).
    const allowed=keys.every(group=>group.split("|").map(key=>key.trim()).filter(Boolean).some(canFeature));
    el.classList.toggle("hidden",!allowed);
    el.setAttribute("aria-hidden",String(!allowed));
    if(!allowed)el.style.setProperty("display","none","important");
    else el.style.removeProperty("display");
    if("disabled" in el)el.disabled=!allowed;
  });
  const pmAllowed=canFeature("private_messages");
  const pmButton=mcGetById("topMessages");
  if(pmButton){
    pmButton.classList.toggle("hidden",!pmAllowed);
    pmButton.setAttribute("aria-hidden",String(!pmAllowed));
    if(!pmAllowed)mcGetById("topMessagesDropdown")?.classList.add("hidden");
  }
  if(!pmAllowed){
    mcGetById("modalBody")?.querySelectorAll("#drawerSendPM").forEach(el=>el.remove());
    if(state.dmUserId){closeModal();state.dmUserId=null;}
  }
}

// Batch rank-visibility work: a single UI render can insert many nested nodes.
// Scanning each insertion independently repeatedly walks the same subtrees.
if(!window.__mcFeatureVisibilityObserver&&document.body){
  let featureVisibilityFrame=0;
  const pendingFeatureRoots=new Set();
  const flushFeatureVisibility=()=>{
    featureVisibilityFrame=0;
    if(!state.user){pendingFeatureRoots.clear();return;}
    const roots=[...pendingFeatureRoots];
    pendingFeatureRoots.clear();
    // Keep only top-level inserted roots; their descendants are scanned once.
    const topLevel=roots.filter(node=>node.isConnected&&!roots.some(other=>other!==node&&other.contains(node)));
    topLevel.forEach(node=>{
      if(node.closest?.("#messages .msg,#messages .message-actions-menu"))return;
      applyFeatureVisibility(node);
    });
  };
  const observer=new MutationObserver(records=>{
    for(const record of records){
      for(const node of record.addedNodes){
        if(node.nodeType!==1)continue;
        if(node.closest?.("#messages .msg,#messages .message-actions-menu"))continue;
        pendingFeatureRoots.add(node);
      }
    }
    if(pendingFeatureRoots.size&&!featureVisibilityFrame){
      featureVisibilityFrame=requestAnimationFrame(flushFeatureVisibility);
    }
  });
  for(const root of [document.getElementById("app"),document.getElementById("modal")])if(root)observer.observe(root,{childList:true,subtree:true});
  window.__mcFeatureVisibilityObserver=observer;
}

let actionLockTimer=null;


function clearActionLock(){if(actionLockTimer)clearTimeout(actionLockTimer);actionLockTimer=null;const box=mcGetById("actionLock");if(box){box.classList.add("hidden");box.innerHTML="";box.dataset.lockType="";}}

// Socket.IO provides instant delivery; REST reconciliation is the safety net
// for missed events, background suspension, and transient connection failures.
let roomMessageSyncTimer=null;
// Index active-room IDs so live arrivals avoid scanning the whole document.
let roomMessageIdSet=new Set();
let roomMessageIdSetRoom="";
let roomMessageScrollFrame=0;
function resetRoomMessageIdSet(roomId,messages=state.messages||[]){
  roomMessageIdSetRoom=String(roomId||"");
  roomMessageIdSet=new Set((Array.isArray(messages)?messages:[]).map(message=>String(message?.id||"")).filter(Boolean));
}
function scheduleRoomMessageScroll(list,shouldFollow=false){
  if(!list||!shouldFollow||roomMessageScrollFrame)return;
  roomMessageScrollFrame=requestAnimationFrame(()=>{
    roomMessageScrollFrame=0;
    if(list.isConnected)scrollDMToBottom(list,false);
  });
}
let roomMessageSyncInFlight=false;
let roomMessageSyncSignature="";
let roomMessageSyncEpoch=0;
let roomMessageSyncItemSignatures=new Map();
let activeDMSyncTimer=null;
let activeDMSyncInFlight=false;
let activeDMSyncSignature="";
let activeDMSyncItemSignatures=new Map();
const CHAT_HISTORY_PAGE_SIZE=50;
const CHAT_RENDER_WINDOW_SIZE=80;
const MC_ROOM_HISTORY_DB="mc-room-history-v1";
let mcRoomHistoryDbPromise=null;
function mcOpenRoomHistoryDb(){
  if(!window.indexedDB)return Promise.resolve(null);
  if(mcRoomHistoryDbPromise)return mcRoomHistoryDbPromise;
  mcRoomHistoryDbPromise=new Promise(resolve=>{
    const request=window.indexedDB.open(MC_ROOM_HISTORY_DB,1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains("roomMessages")){
        const store=db.createObjectStore("roomMessages",{keyPath:["scope","roomId","id"]});
        store.createIndex("roomTime",["scope","roomId","time"],{unique:false});
      }
      if(!db.objectStoreNames.contains("roomMeta"))db.createObjectStore("roomMeta",{keyPath:["scope","roomId"]});
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{mcRoomHistoryDbPromise=null;resolve(null);};
    request.onblocked=()=>{mcRoomHistoryDbPromise=null;resolve(null);};
  });
  return mcRoomHistoryDbPromise;
}
function mcRoomHistoryScope(){return String(state.user?.id||"guest");}
function mcRoomHistoryRange(scope,roomId){
  return window.IDBKeyRange.bound([scope,String(roomId),0],[scope,String(roomId),Number.MAX_SAFE_INTEGER]);
}
async function mcReadRoomMeta(roomId){
  const db=await mcOpenRoomHistoryDb();if(!db)return null;
  const scope=mcRoomHistoryScope();
  return new Promise(resolve=>{
    try{
      const tx=db.transaction("roomMeta","readonly");
      const request=tx.objectStore("roomMeta").get([scope,String(roomId)]);
      request.onsuccess=()=>resolve(request.result||null);
      request.onerror=()=>resolve(null);
    }catch{resolve(null);}
  });
}
async function mcReadRoomHistory(roomId,limit=50){
  const db=await mcOpenRoomHistoryDb();if(!db)return {messages:[],meta:null};
  const scope=mcRoomHistoryScope();
  return new Promise(resolve=>{
    try{
      const tx=db.transaction(["roomMessages","roomMeta"],"readonly");
      const messages=[],range=mcRoomHistoryRange(scope,roomId);
      const cursorRequest=tx.objectStore("roomMessages").index("roomTime").openCursor(range,"prev");
      const metaRequest=tx.objectStore("roomMeta").get([scope,String(roomId)]);
      cursorRequest.onsuccess=()=>{
        const cursor=cursorRequest.result;
        if(cursor&&messages.length<limit){messages.push(cursor.value.message);cursor.continue();}
      };
      tx.oncomplete=()=>{
        const valid=messages.reverse().filter(message=>message&&!message.deleted&&true);
        resolve({messages:valid,meta:metaRequest.result||null});
      };
      tx.onerror=()=>resolve({messages:[],meta:null});
      tx.onabort=()=>resolve({messages:[],meta:null});
    }catch{resolve({messages:[],meta:null});}
  });
}
async function mcSaveRoomHistory(roomId,messages=[],metaPatch={},deletedIds=[],prune=false){
  const db=await mcOpenRoomHistoryDb();if(!db)return false;
  const scope=mcRoomHistoryScope(),keyRoom=String(roomId);
  return new Promise(resolve=>{
    try{
      const tx=db.transaction(["roomMessages","roomMeta"],"readwrite");
      const store=tx.objectStore("roomMessages");
      for(const message of messages||[]){
        if(!message?.id)continue;
        store.put({scope,roomId:keyRoom,id:String(message.id),time:Number(message.time||0),message});
      }
      for(const messageId of deletedIds||[])store.delete([scope,keyRoom,String(messageId)]);
      const metaStore=tx.objectStore("roomMeta"),metaRequest=metaStore.get([scope,keyRoom]);
      metaRequest.onsuccess=()=>{
        const next={...(metaRequest.result||{}),scope,roomId:keyRoom,...metaPatch,savedAt:Date.now()};
        metaStore.put(next);
      };
      if(prune){
        const allRequest=store.index("roomTime").getAll(mcRoomHistoryRange(scope,keyRoom));
        allRequest.onsuccess=()=>{
          const records=allRequest.result||[];
          if(records.length>2000){
            records.sort((a,b)=>Number(a.time||0)-Number(b.time||0));
            records.slice(0,records.length-2000).forEach(record=>store.delete([scope,keyRoom,record.id]));
          }
        };
      }
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>resolve(false);
      tx.onabort=()=>resolve(false);
    }catch{resolve(false);}
  });
}
async function mcReadCachedOlderRoomMessages(roomId,beforeId,limit=50){
  const db=await mcOpenRoomHistoryDb();if(!db)return [];
  const scope=mcRoomHistoryScope(),keyRoom=String(roomId);
  return new Promise(resolve=>{
    try{
      const tx=db.transaction("roomMessages","readonly");
      const store=tx.objectStore("roomMessages"),anchorRequest=store.get([scope,keyRoom,String(beforeId)]);
      const older=[];
      anchorRequest.onsuccess=()=>{
        const anchor=anchorRequest.result;
        if(!anchor)return;
        const range=window.IDBKeyRange.bound([scope,keyRoom,0],[scope,keyRoom,Number(anchor.time||0)]);
        const cursorRequest=store.index("roomTime").openCursor(range,"prev");
        cursorRequest.onsuccess=()=>{
          const cursor=cursorRequest.result;
          if(!cursor||older.length>=limit)return;
          const record=cursor.value;
          const isBefore=Number(record.time||0)<Number(anchor.time||0)||(Number(record.time||0)===Number(anchor.time||0)&&String(record.id)<String(anchor.id));
          if(isBefore&&record.message&&!record.message.deleted&&true)older.push(record.message);
          cursor.continue();
        };
      };
      tx.oncomplete=()=>resolve(older.reverse());
      tx.onerror=()=>resolve([]);
      tx.onabort=()=>resolve([]);
    }catch{resolve([]);}
  });
}
async function mcClearRoomHistory(roomId){
  const db=await mcOpenRoomHistoryDb();if(!db)return false;
  const scope=mcRoomHistoryScope(),keyRoom=String(roomId);
  return new Promise(resolve=>{
    try{
      const tx=db.transaction(["roomMessages","roomMeta"],"readwrite");
      const request=tx.objectStore("roomMessages").index("roomTime").openCursor(mcRoomHistoryRange(scope,keyRoom));
      request.onsuccess=()=>{const cursor=request.result;if(cursor){cursor.delete();cursor.continue();}};
      tx.objectStore("roomMeta").delete([scope,keyRoom]);
      tx.oncomplete=()=>resolve(true);tx.onerror=()=>resolve(false);tx.onabort=()=>resolve(false);
    }catch{resolve(false);}
  });
}
async function mcPersistRoomMessage(message){
  if(!message?.roomId||!message?.id)return;
  if(message.deleted){
    await mcSaveRoomHistory(message.roomId,[],{},[message.id]);
    return;
  }
  await mcSaveRoomHistory(message.roomId,[message]);
}
let roomHistoryState={roomId:"",oldestId:"",hasMore:false,loading:false};
let dmHistoryState={peerId:"",oldestId:"",hasMore:false,loading:false,loadingAll:false};

// Keep the active DOM bounded while older messages remain available through the existing pager.
function pruneRoomMessageWindow(list=mcGetById("messages")){
  if(!list)return 0;
  const nodes=Array.from(list.children).filter(node=>node?.matches?.(".msg[data-mid]"));
  const excess=nodes.length-CHAT_RENDER_WINDOW_SIZE;
  if(excess<=0)return 0;
  const removedIds=new Set(nodes.slice(0,excess).map(node=>String(node.dataset.mid||"")).filter(Boolean));
  nodes.slice(0,excess).forEach(node=>node.remove());
  state.messages=(state.messages||[]).filter(message=>!removedIds.has(String(message.id)));
  const first=list.querySelector(":scope > .msg[data-mid]");
  if(first){roomHistoryState.roomId=String(state.currentRoom||"");roomHistoryState.oldestId=String(first.dataset.mid||roomHistoryState.oldestId);roomHistoryState.hasMore=true;}
  return removedIds.size;
}
function pruneDMMessageWindow(list=mcGetById("dmMessages")){
  if(!list)return 0;
  const nodes=Array.from(list.children).filter(node=>node?.matches?.(".dm-msg[data-dmid]"));
  const excess=nodes.length-CHAT_RENDER_WINDOW_SIZE;
  if(excess<=0)return 0;
  const removedIds=new Set(nodes.slice(0,excess).map(node=>String(node.dataset.dmid||"")).filter(Boolean));
  nodes.slice(0,excess).forEach(node=>node.remove());
  state.dmMessages=(state.dmMessages||[]).filter(message=>!removedIds.has(String(message.id)));
  const first=list.querySelector(":scope > .dm-msg[data-dmid]");
  if(first){dmHistoryState.peerId=String(state.dmUserId||"");dmHistoryState.oldestId=String(first.dataset.dmid||dmHistoryState.oldestId);dmHistoryState.hasMore=true;}
  return removedIds.size;
}
function isOnlinePanelActive(){
  const panel=mcGetById("onlinePanel"),chat=mcGetById("chatWrap");
  if(!panel||!chat||chat.classList.contains("hidden"))return false;
  return window.matchMedia("(min-width: 761px)").matches||panel.classList.contains("mobile-open")||!!panel.closest(".dm-panel-layer.is-open");
}
function isRoomDirectoryActive(){
  const chat=mcGetById("chatWrap"),panel=mcGetById("roomsMorePanel");
  return !chat||chat.classList.contains("hidden")||!!(panel&&!panel.classList.contains("hidden"));
}
function replaceExistingMessageNode(existing,html){
  if(!existing)return false;
  if(html){
    const holder=document.createElement("div");
    holder.innerHTML=html;
    const replacement=holder.firstElementChild;
    if(replacement)existing.replaceWith(replacement);
    else existing.remove();
  }else existing.remove();
  return true;
}

async function refreshRoomMessageList(roomId,{force=false}={}){
  if(!state.user||!roomId||String(state.currentRoom)!==String(roomId))return false;
  const requestedRoom=String(roomId),requestEpoch=roomMessageSyncEpoch;
  const cachedMeta=await mcReadRoomMeta(requestedRoom);
  if(requestEpoch!==roomMessageSyncEpoch||String(state.currentRoom)!==requestedRoom)return false;
  let useIncremental=!force&&!!cachedMeta?.syncCursor;
  let data;
  if(useIncremental){
    let cursor=String(cachedMeta.syncCursor),cursorId=String(cachedMeta.syncCursorId||"");
    const changes=[];
    do{
      data=await api("/api/rooms/"+encodeURIComponent(requestedRoom)+"/messages?limit=500&since="+encodeURIComponent(cursor)+"&sinceId="+encodeURIComponent(cursorId));
      if(requestEpoch!==roomMessageSyncEpoch||String(state.currentRoom)!==requestedRoom||!Array.isArray(data.messages))return false;
      changes.push(...data.messages);
      cursor=String(data.syncCursor||cursor);
      cursorId=String(data.syncCursorId||"");
    }while(data.hasMore&&!data.historyReset);
    data={...data,messages:changes};
    if(data.historyReset){
      useIncremental=false;
      state.messages=[];
      roomHistoryState={roomId:requestedRoom,oldestId:data.nextCursor||data.messages[0]?.id||"",hasMore:!!data.hasMore,loading:false};
      roomMessageSyncSignature="";
      roomMessageSyncItemSignatures=new Map();
      resetRoomMessageIdSet(requestedRoom,[]);
      if(mcGetById("messages"))mcGetById("messages").innerHTML="";
    }
  }else{
    data=await api("/api/rooms/"+encodeURIComponent(requestedRoom)+"/messages?limit="+CHAT_HISTORY_PAGE_SIZE);
  }
  if(requestEpoch!==roomMessageSyncEpoch||String(state.currentRoom)!==requestedRoom||!Array.isArray(data.messages))return false;
  const list=mcGetById("messages");if(!list)return false;
  const incoming=data.messages;
  if(!useIncremental){
    if(roomHistoryState.roomId!==requestedRoom){
      roomHistoryState={roomId:requestedRoom,oldestId:data.nextCursor||incoming[0]?.id||"",hasMore:!!data.hasMore,loading:false};
    }else{
      if(!roomHistoryState.oldestId)roomHistoryState.oldestId=data.nextCursor||incoming[0]?.id||"";
      roomHistoryState.hasMore=!!data.hasMore;
    }
  }
  const previousMessages=new Map((Array.isArray(state.messages)?state.messages:[]).map(message=>[String(message.id),message]));
  const merged=useIncremental
    ?new Map(previousMessages)
    :new Map(incoming.map(message=>[String(message.id),message]));
  if(useIncremental){
    const newestLoadedTime=Number((Array.isArray(state.messages)?state.messages:[]).at(-1)?.time||0);
    for(const changedMessage of incoming){
      const key=String(changedMessage.id);
      if(changedMessage.deleted){
        merged.delete(key);
      }else if(merged.has(key)||Number(changedMessage.time||0)>=newestLoadedTime){
        // Update loaded cards in place; don't append an old edited message to
        // the bottom of the live chat just because its row changed in storage.
        merged.set(key,{...(merged.get(key)||{}),...changedMessage});
      }
    }
  }else{
    // Preserve Socket.IO deliveries that raced the initial/full REST request.
    for(const liveMessage of (Array.isArray(state.messages)?state.messages:[])){
      if(String(liveMessage.roomId)!==requestedRoom)continue;
      const key=String(liveMessage.id),serverMessage=merged.get(key);
      merged.set(key,serverMessage?{...liveMessage,...serverMessage}:liveMessage);
    }
  }
  const reconciled=[...merged.values()]
    .filter(message=>!message.deleted&&!state.deletedRoomMessageIds?.has(String(message.id)))
    .sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const deletedIds=incoming.filter(message=>message.deleted).map(message=>String(message.id));
  state.deletedRoomMessageIds=state.deletedRoomMessageIds||new Set();
  for(const deletedId of deletedIds)state.deletedRoomMessageIds.add(deletedId);
  const cacheMeta={
    syncCursor:String(data.syncCursor||cachedMeta?.syncCursor||""),
    syncCursorId:String(data.syncCursorId||""),
    oldestId:roomHistoryState.oldestId||data.nextCursor||reconciled[0]?.id||"",
    hasMore:roomHistoryState.hasMore
  };
  await mcSaveRoomHistory(requestedRoom,incoming,cacheMeta,deletedIds,!useIncremental);
  if(requestEpoch!==roomMessageSyncEpoch){
    await mcClearRoomHistory(requestedRoom).catch(()=>false);
    const clearNotice=state.lastRoomClearNotice;
    if(clearNotice&&String(clearNotice.roomId)===requestedRoom)await mcPersistRoomMessage(clearNotice).catch(()=>{});
    return false;
  }
  const knownIds=new Set(previousMessages.keys());
  for(const message of reconciled){
    if(isFireworksWishMessage(message)&&!knownIds.has(String(message.id)))showFireworksWishPopup(message);
  }
  const messageSignatures=new Map();
  const ownStyleKey=JSON.stringify([state.user?.settings?.bubbleColor||"",state.user?.settings?.messageTextColor||"",state.user?.settings?.messageFont||"",state.user?.settings?.messageTextEffect||""]);
  const signature=requestedRoom+":"+ownStyleKey+":"+reconciled.map(m=>{
    const itemSignature=JSON.stringify([m.id,m.text,m.edited,m.deleted,m.pinned,m.reactions,m.attachment,m.messageTextColor,m.messageFont,m.messageFontSize,m.messageTextEffect]);
    messageSignatures.set(String(m.id),itemSignature);
    return itemSignature;
  }).join("|");
  if(!force&&signature===roomMessageSyncSignature){
    state.messages=reconciled;
    resetRoomMessageIdSet(requestedRoom,reconciled);
    return true;
  }
  const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
  const existingNodes=new Map(Array.from(list.children)
    .filter(node=>node?.dataset?.mid)
    .map(node=>[String(node.dataset.mid),node]));
  state.messages=reconciled;
  resetRoomMessageIdSet(requestedRoom,reconciled);
  for(const message of reconciled){
    const messageId=String(message.id);
    const existing=existingNodes.get(messageId);
    const previous=previousMessages.get(messageId);
    const previousSignature=roomMessageSyncItemSignatures.get(messageId)??(previous?JSON.stringify([previous.id,previous.text,previous.edited,previous.deleted,previous.pinned,previous.reactions,previous.attachment,previous.messageTextColor,previous.messageFont,previous.messageFontSize,previous.messageTextEffect]):null);
    const changed=previousSignature!==messageSignatures.get(messageId);
    if(existing&&!changed){existingNodes.delete(messageId);continue;}
    const html=messageHTML(message);
    if(existing){
      replaceExistingMessageNode(existing,html);
      existingNodes.delete(messageId);
    }else if(html)list.insertAdjacentHTML("beforeend",html);
  }
  for(const node of existingNodes.values())node.remove();
  roomMessageSyncItemSignatures=messageSignatures;
  roomMessageSyncSignature=signature;
  if(nearBottom){pruneRoomMessageWindow(list);dmScrollAfterAppend(list);}
  return true;
}
function startRoomMessageBackgroundSync(){
  if(roomMessageSyncTimer)clearInterval(roomMessageSyncTimer);
  roomMessageSyncTimer=setInterval(async()=>{
    const roomId=String(state.currentRoom||"");
    if(!state.user||!roomId||roomMessageSyncInFlight||document.hidden||state.socket?.connected)return;
    roomMessageSyncInFlight=true;
    try{await refreshRoomMessageList(roomId);}
    catch(error){console.warn("Background room-message sync failed:",error?.message||error);}
    finally{roomMessageSyncInFlight=false;}
  },8000);
}

async function loadOlderRoomMessages(){
  const roomId=String(state.currentRoom||"");
  const cursor=roomHistoryState;
  const list=mcGetById("messages");
  if(!roomId||!list||cursor.roomId!==roomId||!cursor.hasMore||cursor.loading||!cursor.oldestId)return false;
  cursor.loading=true;
  const previousHeight=list.scrollHeight,previousTop=list.scrollTop;
  try{
    let page=await mcReadCachedOlderRoomMessages(roomId,cursor.oldestId,CHAT_HISTORY_PAGE_SIZE);
    let fromNetwork=false,data=null;
    if(!page.length){
      data=await api("/api/rooms/"+encodeURIComponent(roomId)+"/messages?limit="+CHAT_HISTORY_PAGE_SIZE+"&before="+encodeURIComponent(cursor.oldestId));
      if(String(state.currentRoom)!==roomId||mcGetById("messages")!==list)return false;
      page=Array.isArray(data.messages)?data.messages:[];
      fromNetwork=true;
    }
    if(String(state.currentRoom)!==roomId||mcGetById("messages")!==list)return false;
    const known=new Set((state.messages||[]).map(message=>String(message.id)));
    const older=page.filter(message=>!known.has(String(message.id)));
    if(older.length){
      const merged=new Map(older.concat(state.messages||[]).map(message=>[String(message.id),message]));
      state.messages=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
      list.insertAdjacentHTML("afterbegin",older.map(messageHTML).join(""));
      requestAnimationFrame(()=>{if(mcGetById("messages")===list)list.scrollTop=previousTop+(list.scrollHeight-previousHeight);});
    }
    if(page.length){
      cursor.oldestId=fromNetwork?(data.nextCursor||page[0].id||cursor.oldestId):page[0].id||cursor.oldestId;
      if(fromNetwork)cursor.hasMore=!!data.hasMore;
      await mcSaveRoomHistory(roomId,fromNetwork?page:[],{oldestId:cursor.oldestId,hasMore:cursor.hasMore},[],fromNetwork);
    }
    return older.length>0;
  }catch(error){
    console.warn("Could not load older room messages:",error?.message||error);
    return false;
  }finally{cursor.loading=false;}
}
mcGetById("messages")?.addEventListener("scroll",()=>{
  const list=mcGetById("messages");
  if(!list)return;
  if(list.scrollTop<80)loadOlderRoomMessages().catch(()=>{});
  else if(list.scrollHeight-list.scrollTop-list.clientHeight<120)pruneRoomMessageWindow(list);
},{passive:true});

async function refreshActiveDMMessageList(peerId){
  if(!state.user||!peerId||String(state.dmUserId)!==String(peerId))return false;
  const requestedPeer=String(peerId);
  const data=await api("/api/dm/"+encodeURIComponent(requestedPeer)+"?limit="+CHAT_HISTORY_PAGE_SIZE);
  if(String(state.dmUserId)!==requestedPeer||!Array.isArray(data.messages))return false;
  const list=mcGetById("dmMessages");
  const incoming=data.messages;
  if(dmHistoryState.peerId!==requestedPeer){
    dmHistoryState={peerId:requestedPeer,oldestId:data.nextCursor||incoming[0]?.id||"",hasMore:!!data.hasMore,loading:false,loadingAll:false};
  }else{
    if(!dmHistoryState.oldestId)dmHistoryState.oldestId=data.nextCursor||incoming[0]?.id||"";
  }
  // Keep Socket.IO messages that arrived while this history request was in flight.
  const merged=new Map(incoming.map(message=>[String(message.id),message]));
  for(const liveMessage of (Array.isArray(state.dmMessages)?state.dmMessages:[])){
    const key=String(liveMessage.id),serverMessage=merged.get(key);
    merged.set(key,serverMessage
      ?{...liveMessage,...serverMessage,read:!!(serverMessage.read||liveMessage.read),deleted:!!(serverMessage.deleted||liveMessage.deleted)}
      :liveMessage);
  }
  const reconciled=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));
  const previousMessages=new Map((Array.isArray(state.dmMessages)?state.dmMessages:[]).map(message=>[String(message.id),message]));
  const messageSignatures=new Map();
  const changedIds=new Set();
  const signature=requestedPeer+":"+reconciled.map(m=>{
    const messageId=String(m.id);
    const itemSignature=JSON.stringify([m.id,m.message,m.text,m.edited,m.deleted,m.read,m.reactions,m.attachment,m.data]);
    messageSignatures.set(messageId,itemSignature);
    const previous=previousMessages.get(messageId);
    const previousSignature=activeDMSyncItemSignatures.get(messageId)??(previous?JSON.stringify([previous.id,previous.message,previous.text,previous.edited,previous.deleted,previous.read,previous.reactions,previous.attachment,previous.data]):null);
    if(previousSignature!==itemSignature)changedIds.add(messageId);
    return itemSignature;
  }).join("|");
  state.dmMessages=reconciled;
  if(list){
    if(signature===activeDMSyncSignature&&list.childElementCount>0)return true;
    const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<180;
    const hasNewMessage=reconciled.some(message=>!previousMessages.has(String(message.id)));
    const existingNodes=new Map(Array.from(list.children)
      .filter(node=>node?.dataset?.dmid)
      .map(node=>[String(node.dataset.dmid),node]));
    if(!reconciled.length){
      list.innerHTML='<p class="muted">No private messages yet.</p>';
    }else{
      const emptyState=list.querySelector(":scope > .muted");
      if(emptyState?.textContent.trim()==="No private messages yet.")emptyState.remove();
      for(const message of reconciled){
        const messageId=String(message.id);
        const existing=existingNodes.get(messageId);
        // A changed original also refreshes any reply preview that quotes it.
        const needsRender=!existing||changedIds.has(messageId)||changedIds.has(String(message.replyTo||""));
        if(!needsRender){existingNodes.delete(messageId);continue;}
        const html=dmMessageHTML(message,reconciled,state.dmPeerUser||{});
        if(existing){
          replaceExistingMessageNode(existing,html);
          existingNodes.delete(messageId);
        }else if(html){
          list.insertAdjacentHTML("beforeend",html);
        }
      }
      for(const node of existingNodes.values())node.remove();
    }
    if(nearBottom||hasNewMessage){pruneDMMessageWindow(list);requestAnimationFrame(()=>{if(mcGetById("dmMessages")===list)scrollDMToBottom(list);});}
    activeDMSyncItemSignatures=messageSignatures;
    activeDMSyncSignature=signature;
  }
  return true;
}

async function loadOlderDMMessages(peerId=state.dmUserId){
 const requestedPeer=String(peerId||""),cursor=dmHistoryState,list=mcGetById("dmMessages");
 if(!requestedPeer||!list||String(state.dmUserId)!==requestedPeer||cursor.peerId!==requestedPeer||!cursor.hasMore||cursor.loading||!cursor.oldestId)return false;
 cursor.loading=true;const previousHeight=list.scrollHeight,previousTop=list.scrollTop;
 try{const data=await api("/api/dm/"+encodeURIComponent(requestedPeer)+"?limit="+CHAT_HISTORY_PAGE_SIZE+"&before="+encodeURIComponent(cursor.oldestId));if(String(state.dmUserId)!==requestedPeer||mcGetById("dmMessages")!==list)return false;
 const page=Array.isArray(data.messages)?data.messages:[],known=new Set((state.dmMessages||[]).map(m=>String(m.id))),older=page.filter(m=>!known.has(String(m.id)));
 if(older.length){const merged=new Map(older.concat(state.dmMessages||[]).map(m=>[String(m.id),m]));state.dmMessages=[...merged.values()].sort((a,b)=>Number(a.time||0)-Number(b.time||0));list.insertAdjacentHTML("afterbegin",older.map(m=>dmMessageHTML(m,state.dmMessages,state.dmPeerUser||{})).join(""));requestAnimationFrame(()=>{if(mcGetById("dmMessages")===list)list.scrollTop=previousTop+(list.scrollHeight-previousHeight);});}
 if(page.length)cursor.oldestId=data.nextCursor||page[0].id||cursor.oldestId;cursor.hasMore=!!data.hasMore;return older.length>0;
 }catch(error){console.warn("Could not load older private messages:",error?.message||error);return false;}finally{cursor.loading=false;}
}

// Socket.IO is the instant delivery path. This low-frequency, single-flight
// recovery catches messages missed during mobile background suspension or a
// transient socket gap, without reloading the page or touching session state.
function startActiveDMMessageBackgroundSync(){
  if(activeDMSyncTimer)clearInterval(activeDMSyncTimer);
  activeDMSyncTimer=setInterval(async()=>{
    const peerId=String(state.dmUserId||"");
    if(!state.user||!peerId||activeDMSyncInFlight||document.hidden||state.socket?.connected)return;
    activeDMSyncInFlight=true;
    try{await refreshActiveDMMessageList(peerId);}
    catch(error){console.warn("Background private-message recovery failed:",error?.message||error);}
    finally{activeDMSyncInFlight=false;}
  },8000);
}

async function performSocketRoomAuthentication(socket=state.socket, syncHistory=true) {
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
          await refreshRoomMessageList(roomId);
          if(socket!==state.socket || !socket.connected || String(state.currentRoom)!==roomId){resolve(false);return;}
        }catch(error){
          console.warn("Room message resync failed:",error?.message||error);
        }
        resolve(true);
      });
    });
  });
}

/* Share overlapping socket auth/join work for the same socket and room. */
const mcSocketRoomAuthPromises=new WeakMap();
function authenticateSocketAndJoinRoom(socket=state.socket,syncHistory=true){
  if(!socket)return Promise.resolve(false);
  const roomId=String(state.currentRoom||"");
  let byRoom=mcSocketRoomAuthPromises.get(socket);
  if(!byRoom){byRoom=new Map();mcSocketRoomAuthPromises.set(socket,byRoom);}
  const existing=byRoom.get(roomId);
  if(existing)return existing;
  const pending=performSocketRoomAuthentication(socket,syncHistory).finally(()=>{
    if(byRoom.get(roomId)===pending)byRoom.delete(roomId);
  });
  byRoom.set(roomId,pending);
  return pending;
}

/* ---------------- START ---------------- */

/* ---------------- START ---------------- */

function mcApplyTurnChat(until){
  const expires=Number(until)||0;if(!state.user)return;state.user.turnChatUntil=expires;
  if(!document.getElementById("mc-turn-chat-style")){const style=document.createElement("style");style.id="mc-turn-chat-style";style.textContent=".mc-turn-chat-active #chatWrap .chat-card{transform:rotate(180deg)!important;transform-origin:center center!important;}";document.head.appendChild(style);}
  if(window.__mcTurnChatTimer)clearTimeout(window.__mcTurnChatTimer);
  const active=expires>Date.now();document.body.classList.toggle("mc-turn-chat-active",active);
  if(active)window.__mcTurnChatTimer=setTimeout(()=>{if(!state.user)return;state.user.turnChatUntil=0;document.body.classList.remove("mc-turn-chat-active");},Math.max(0,expires-Date.now()));
}
async function start() {
  mcGetById("auth").classList.add("hidden");
  mcGetById("app").classList.remove("hidden");

  // Restore the saved device push subscription after every login/session restore.
  syncSiteNotificationState().catch(error=>console.warn("Push notification state restore failed:",error?.message||error));
  // Restore any outstanding warning immediately on login, independent of socket state.
  loadPendingWarning().catch(error=>console.warn("Pending warning restore failed:",error?.message||error));
  mcLoadDueReminders().catch(()=>{});
  if(window.__mcReminderRecoveryTimer)clearInterval(window.__mcReminderRecoveryTimer);
  window.__mcReminderRecoveryTimer=setInterval(()=>mcLoadDueReminders().catch(()=>{}),60000);
  updateNav();
  applyTheme(state.user?.settings?.theme||state.user?.theme||'obsidian');
  mcApplyTurnChat(state.user?.turnChatUntil||0);
  if(state.user?.banned) showBanLock(state.user.banReason||"Community rules"); else if(state.user?.kickedUntil&&state.user.kickedUntil>Date.now()) showKickLock(state.user.kickedUntil,state.user.kickReason||"Community rules"); else clearActionLock();

  if (state.socket) {
    try {
      state.socket.disconnect();
    } catch {}
  }

  state.socket = io();
  mcBindVoiceSocket(state.socket);
  state.socket.on("chat:turn",payload=>{mcApplyTurnChat(Number(payload?.until)||0);});
  state.socket.on("reminder:due",payload=>mcShowReminderPopup(payload));
  // Reconcile the open room every 2 seconds. Socket.IO remains the instant path;
  // this catches any event missed by a sleeping or temporarily disconnected client.
  startRoomMessageBackgroundSync();
  startActiveDMMessageBackgroundSync();
  state.socket.io.opts.reconnection = true;
  state.socket.io.opts.reconnectionAttempts = Infinity;
  state.socket.io.opts.reconnectionDelay = 500;
  state.socket.io.opts.reconnectionDelayMax = 5000;
  // Socket.IO handles all live room and private-message delivery.
  state.socket.on("feature-grants:update",payload=>{
    if(!state.user||!payload?.grants||typeof payload.grants!=="object")return;
    state.featureGrants=payload.grants;
    applyFeatureVisibility();
    // If the staff tools is currently open, rebuild its grant-controlled sections.
    const staffView=mcGetById("staff")?.closest(".view");
    if(staffView&&!staffView.classList.contains("hidden")&&typeof window.loadStaffPanels==="function"){
      window.loadStaffPanels().catch(error=>console.warn("Live feature-grant panel refresh failed:",error?.message||error));
    }
    toast("Your feature permissions were updated.");
  });
  state.socket.on("profile:update",user=>{
    if(!user?.id)return;
    const userId=String(user.id);
    const color=String(user.settings?.messageTextColor||"");
    const fontSize=Math.max(12,Math.min(32,Number(user.settings?.messageFontSize)||12));
    const font=String(user.settings?.messageFont||"");
    const effect=String(user.settings?.messageTextEffect||"");
    if(state.user&&String(state.user.id)===userId)state.user=user;
    const list=mcGetById("messages");
    const visibleNodes=new Map(Array.from(list?.children||[])
      .filter(node=>node?.dataset?.mid)
      .map(node=>[String(node.dataset.mid),node]));
    for(const message of state.messages||[]){
      if(String(message.userId)!==userId||message.system||message.isBot)continue;
      message.messageTextColor=color;
      message.messageFont=font;
      message.messageFontSize=fontSize;
      message.messageTextEffect=effect;
      const existing=visibleNodes.get(String(message.id));
      if(!existing)continue;
      const html=messageHTML(message);
      if(!html){existing.remove();visibleNodes.delete(String(message.id));continue;}
      const holder=document.createElement("div");
      holder.innerHTML=html;
      const replacement=holder.firstElementChild;
      if(replacement)existing.replaceWith(replacement);
      else existing.remove();
      visibleNodes.delete(String(message.id));
    }
    // The profile:update payload already contains the new message styling.
    // Re-render only this sender's visible messages; never refetch room history.
    if(state.user&&String(state.user.id)===userId)updateNav();
  });
  state.socket.on("gold:update",data=>{ if(state.user&&data?.gold!==undefined){state.user.gold=data.gold; updateNav();}});
  state.socket.on("wallet:update",data=>{if(!state.user||String(data?.userId)!==String(state.user.id))return;if(data.diamonds!==undefined)state.user.diamonds=Number(data.diamonds)||0;if(data.gold!==undefined)state.user.gold=Number(data.gold)||0;updateNav();if(state.view==="wallet")loadWallet().catch(()=>{});});

  // Socket.IO is the primary delivery path. Keep HTTP recovery timers stopped
  // while it is healthy; restart them only during a disconnect/reconnect gap.
  state.socket.on("connect", () => {
    if(roomMessageSyncTimer){clearInterval(roomMessageSyncTimer);roomMessageSyncTimer=null;}
    if(activeDMSyncTimer){clearInterval(activeDMSyncTimer);activeDMSyncTimer=null;}
  });
  state.socket.on("disconnect", () => {
    if(state.currentRoom)startRoomMessageBackgroundSync();
    if(state.dmUserId)startActiveDMMessageBackgroundSync();
  });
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
      mcGetById("topSummarizeRoom")?.classList.add("hidden");
      mcCloseRoomSummary();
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

  state.socket.on('rooms_updated', async()=>{try{await loadRooms({renderDirectory:isRoomDirectoryActive()});}catch{}});
  state.socket.on("connect",()=>{loadRooms({renderDirectory:isRoomDirectoryActive()}).catch(()=>{});});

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
  state.socket.on("user:rank:update",payload=>{
    const userId=String(payload?.userId||""),nextRank=String(payload?.rank||"");
    if(!userId||!nextRank)return;
    state.messages=(state.messages||[]).map(message=>{
      if(String(message.userId||"")!==userId)return message;
      return {...message,rank:nextRank};
    });
    const messageById=new Map((state.messages||[]).map(message=>[String(message.id),message]));
    mcGetById("messages")?.querySelectorAll("[data-mid]").forEach(node=>{
      const message=messageById.get(String(node.dataset.mid));
      if(message){const html=messageHTML(message);if(html)node.outerHTML=html;else node.remove();}
    });
    const cached=mcCachedOnlineUserById(userId);
    if(cached)cached.rank=nextRank;
    if(isOnlinePanelActive())renderOnline(onlinePanelTab);
  });
  state.socket.on("presence", () => {
    // Presence changes must invalidate the People panel's 15-second user cache.
    // Otherwise this render can reuse stale online flags even though the server
    // has already emitted the live presence event.
    const peopleCache=window.__mcPeoplePanelCache;
    if(peopleCache?.users){
      peopleCache.users.data=null;
      peopleCache.users.at=0;
      peopleCache.users.promise=null;
    }
    // Refresh the visible public profile's status and room without closing the profile.
    const profileModal=document.querySelector("#modal .profile-modal");
    const profileUserId=profileModal?.getAttribute("data-sf-user-id");
    if(profileUserId){
      api("/api/users/"+encodeURIComponent(profileUserId)+"/profile").then(data=>{
        const liveUser=data?.user;if(!liveUser)return;
        const status=profileModal.querySelector(".profile-live-status");
        const room=profileModal.querySelector(".profile-live-room");
        if(status)status.textContent=liveUser.online?"Online":"Offline";
        const displayedRoom=liveUser.online&&liveUser.currentRoom?liveUser.currentRoom:liveUser.lastRoom;
        if(room)room.textContent=displayedRoom
          ?((displayedRoom.icon?displayedRoom.icon+" ":"")+(displayedRoom.name||"Chat"))
          :"No room visited yet";
        if(typeof refreshProfileAccountStateRows==="function")refreshProfileAccountStateRows(liveUser);
      }).catch(()=>{});
    }
    // Room occupancy affects both the room list and the horizontal room shortcuts,
    // including while the user is already chatting inside a room.
    clearTimeout(window.__mcRoomPresenceTimer);
    window.__mcRoomPresenceTimer=setTimeout(async()=>{
      // Presence can fire in bursts (especially during reconnects). Refresh the
      // room directory at most once every 2.5 seconds while keeping socket
      // presence itself immediate.
      const now=Date.now();
      const lastRefresh=Number(window.__mcLastRoomPresenceFetchAt||0);
      if(now-lastRefresh<2500){renderRoomQuickNav();return;}
      window.__mcLastRoomPresenceFetchAt=now;
      try{
        const data=await api("/api/rooms");
        if(Array.isArray(data.rooms)){
          state.rooms=sanitizeRoomList(data.rooms);
          if(isRoomDirectoryActive())renderRooms();
          renderSidebarRoomList();
          renderRoomQuickNav();
        }else renderRoomQuickNav();
      }catch{renderRoomQuickNav();}
    },450);
    const onlinePanel=mcGetById("onlinePanel");
    if(isOnlinePanelActive()) renderOnline(onlinePanelTab);
    // The People panel owns its cached room-user refresh; avoid a second full users request on every presence event.
  });

  state.socket.on("message", message => {
    if(String(message.userId||"")!==String(state.user?.id)){mcPlayChatSound("chat");if(String(message.text||"").toLowerCase().includes("@"+String(state.user?.username||"").toLowerCase()))mcPlayChatSound("username");}
    if (String(message.roomId) === String(state.currentRoom)) {
      const messageId=String(message.id||"");
      const alreadyRendered=messageId&&roomMessageIdSetRoom===String(state.currentRoom)&&roomMessageIdSet.has(messageId);
      appendMessage(message);
      mcPersistRoomMessage(message).catch(()=>{});
      if(!alreadyRendered&&document.hidden&&String(message.userId||"")!==String(state.user?.id))showSiteNotification(message.displayName||message.username||"New message",String(message.text||"New room message").slice(0,180),"rooms");
    }
  });

  state.socket.on("system-message", notice => {
    // Room IDs can arrive as numbers from one path and strings from another.
    // Normalize before comparing so Aurora/system notices are not silently dropped.
    if(!notice?.roomId || String(notice.roomId)===String(state.currentRoom)) {
      appendMessage({...notice,system:true});
      if(notice.roomId)mcPersistRoomMessage({...notice,system:true}).catch(()=>{});
    }
  });

  state.socket.on("message:update", message => {
    if(message?.deleted){
      roomMessageSyncEpoch++;
      const deletedId=String(message.id);
      state.deletedRoomMessageIds=state.deletedRoomMessageIds||new Set();
      state.deletedRoomMessageIds.add(deletedId);
      if(message.roomId)mcSaveRoomHistory(message.roomId,[],{},[deletedId]).catch(()=>{});
      state.messages=(state.messages||[]).filter(item=>String(item.id)!==deletedId);
      roomMessageIdSet.delete(deletedId);
      const list=mcGetById("messages");
      list?.querySelectorAll(`.quoted[data-quote-id="${CSS.escape(deletedId)}"]`).forEach(quote=>quote.remove());
      const element=list?.querySelector(`[data-mid="${CSS.escape(deletedId)}"]`);
      if(element)element.remove();
      if(String(state.replyTo||"")===deletedId&&typeof cancelReply==="function")cancelReply();
      return;
    }
    if(message?.roomId)mcPersistRoomMessage(message).catch(()=>{});
    const index=(state.messages||[]).findIndex(item=>String(item.id)===String(message.id));
    if(index>=0)state.messages[index]={...state.messages[index],...message};
    const list=mcGetById("messages");
    const current=state.messages?.find(item=>String(item.id)===String(message.id))||message;
    const element=list?.querySelector(`[data-mid="${CSS.escape(String(message.id))}"]`);
    if(element)element.outerHTML=messageHTML(current);
    // Refresh every already-rendered reply that quotes this edited original.
    (state.messages||[]).filter(item=>String(item.replyTo||"")===String(message.id)).forEach(reply=>{
      const replyNode=list?.querySelector(`[data-mid="${CSS.escape(String(reply.id))}"]`);
      if(replyNode)replyNode.outerHTML=messageHTML(reply);
    });
  });

  state.socket.on("message:delete", data => {
    roomMessageSyncEpoch++;
    const deletedId=String(data?.id||"");
    if(!deletedId)return;
    state.deletedRoomMessageIds=state.deletedRoomMessageIds||new Set();
    state.deletedRoomMessageIds.add(deletedId);
    if(state.currentRoom)mcSaveRoomHistory(state.currentRoom,[],{},[deletedId]).catch(()=>{});
    state.messages=(state.messages||[]).filter(message=>String(message.id)!==deletedId);
    roomMessageIdSet.delete(deletedId);
    const list=mcGetById("messages");
    list?.querySelectorAll(`.quoted[data-quote-id="${CSS.escape(deletedId)}"]`).forEach(quote=>quote.remove());
    const element=list?.querySelector(`[data-mid="${CSS.escape(deletedId)}"]`);
    if(element)element.remove();
    if(String(state.replyTo||"")===deletedId&&typeof cancelReply==="function")cancelReply();
  });

  state.socket.on("room:kicked", data => {
    if(String(data?.roomId)!==String(state.currentRoom))return;
    try{const access=JSON.parse(safeStorage.getItem("mc_room_join")||"null");if(String(access?.roomId)===String(data.roomId))safeStorage.removeItem("mc_room_join");}catch{}
    state.currentRoom=null;state.currentRoomRole="USER";
    mcGetById("viewRooms")?.classList.remove("chatting","main-room-chat");mcGetById("chatWrap")?.classList.add("hidden");
    state.messages=[];
    if(mcGetById("messages"))mcGetById("messages").innerHTML="";
    toast("You were removed from this room. Reason: "+String(data?.reason||"Room moderation"));
    try{const fallbackRoom=roomForAgeRouting();if(String(fallbackRoom.id)!==String(state.currentRoom))joinRoom(fallbackRoom.id).catch(()=>renderRooms());}catch{renderRooms();}
  });
  state.socket.on("room:clear", async notice => {
    if (!state.currentRoom) return;
    const roomId=String(state.currentRoom);
    if(!notice||String(notice.roomId)!==roomId)return;
    roomMessageSyncEpoch++;
    // Remove visible content synchronously so no stale messages remain on screen
    // while IndexedDB cleanup is still running.
    state.deletedRoomMessageIds=state.deletedRoomMessageIds||new Set();
    for(const message of state.messages||[])state.deletedRoomMessageIds.add(String(message.id));
    state.messages=[];
    roomHistoryState={roomId,oldestId:"",hasMore:false,loading:false};
    roomMessageSyncSignature="";
    roomMessageSyncItemSignatures=new Map();
    resetRoomMessageIdSet(roomId,[]);
    const list=mcGetById("messages");
    if(list)list.replaceChildren();
    state.lastRoomClearNoticeId=String(notice.id||"");
    state.lastRoomClearNotice={...notice,system:true};
    appendMessage({...notice,system:true});
    await mcClearRoomHistory(roomId).catch(()=>false);
    await mcPersistRoomMessage({...notice,system:true}).catch(()=>{});
    toast("Room cleared by staff.");
  });
  state.socket.on("site:messages-cleared",()=>{roomMessageSyncEpoch++;if(state.currentRoom)mcClearRoomHistory(state.currentRoom).catch(()=>{});state.messages=[];roomHistoryState={roomId:String(state.currentRoom||""),oldestId:"",hasMore:false,loading:false};roomMessageSyncSignature="";roomMessageSyncItemSignatures=new Map();resetRoomMessageIdSet(state.currentRoom,[]);if(mcGetById("messages"))mcGetById("messages").innerHTML="";if(state.dmUserId)openDM(state.dmUserId);if(state.currentRoom)toast("Owner cleared all site chat messages.");});

  state.socket.on("typing", data => {
    if(String(data?.roomId||"")!==String(state.currentRoom||""))return;
    const indicator=mcGetById("typing");
    if(!indicator)return;
    clearTimeout(state.roomTypingResetTimer);
    indicator.textContent=data?.typing? `${esc(data?.isBotBot||String(data?.userId||"")==="bot-bot"?"Bot":data.user)} is typing…`:"";
    if(data?.typing)state.roomTypingResetTimer=setTimeout(()=>{if(indicator.isConnected)indicator.textContent="";},35000);
  });

  state.socket.on("notification", data => {
    mcPlayChatSound("notification");
    loadNotifications();
    if(document.hidden)showSiteNotification(data?.title||"Maleficent Chat",String(data?.message||data?.body||"You have a new notification").slice(0,180),"notifications",undefined,data?.id!=null?"mc-notification-"+String(data.id):undefined);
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
  state.socket.on("mute-cleared", data => {
    if(Number(data?.until)>Date.now())showMuteBanner(data.until,data.reason||"");else clearMuteBanner();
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
    const messageId=String(updated.id);
    state.dmMessages=(state.dmMessages||[]).map(message=>messageId===String(message.id)?{...message,...updated}:message).filter(message=>!message.deleted);
    const peer=String(state.dmUserId||""),from=String(updated.from??""),to=String(updated.to??"");
    if(peer&&(from===peer||to===peer)){
      const list=mcGetById("dmMessages");
      if(updated.deleted&&String(state.dmReplyTo||"")===messageId){
        state.dmReplyTo=null;state.dmReplyText=null;state.dmReplyUser=null;state.dmReplyAuthor=null;
      }
      if(list&&state.dmPeerUser){
        // Re-render the active conversation so previews quoting an edited
        // original update immediately, as well as the edited message itself.
        const scrollTop=list.scrollTop,wasNearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<80;
        list.innerHTML=(state.dmMessages||[]).map(message=>dmMessageHTML(message,state.dmMessages,state.dmPeerUser)).join("");
        updateDMPinnedBanner();
        if(wasNearBottom){pruneDMMessageWindow(list);dmScrollAfterAppend(list);}else list.scrollTop=scrollTop;
      }
    }
    loadDMList().catch(()=>{});
  });
  state.socket.on("dm:cleared",notice=>{
    if(String(notice?.peerId||"")!==String(state.dmUserId||""))return;
    state.dmMessages=[];dmHistoryState={peerId:String(state.dmUserId),oldestId:"",hasMore:false,loading:false,loadingAll:false};
    const list=mcGetById("dmMessages");if(list)list.innerHTML='<p class="muted">No private messages yet.</p>';
    const pins=mcGetById("dmPinnedMessages");if(pins){pins.innerHTML="";pins.classList.add("hidden");}
    loadDMList().catch(()=>{});
  });
  state.socket.on("dm", message => {
    if(String(message?.from??message?.senderId??"")!==String(state.user?.id??""))mcPlayChatSound("private");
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
          // Keep the active conversation pinned to the newest message on arrival.
          pruneDMMessageWindow(list);
          requestAnimationFrame(()=>{if(mcGetById("dmMessages")===list)dmScrollAfterAppend(list);});
        }
      }
      if(from!==myId) api("/api/dm/"+encodeURIComponent(from)+"/read",{method:"POST"}).catch(()=>{});
      scheduleDMListRefresh();
    }else{
      scheduleDMListRefresh();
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
      for(const message of state.dmMessages){
        if(String(message.from)!==from||String(message.to)!==to)continue;
        const existing=Array.from(list.children).find(node=>String(node.dataset?.dmid||"")===String(message.id));
        if(!existing)continue;
        const holder=document.createElement("div");holder.innerHTML=dmMessageHTML(message,state.dmMessages,state.dmPeerUser);
        if(holder.firstElementChild)existing.replaceWith(holder.firstElementChild);
      }
    }
  });

  // Keep the room directory completely out of view during sign-in. Members should
  // land straight in their age-appropriate room, without an intermediate room-picker
  // screen flashing while the room list and join request are loading.
  state.view = "rooms";
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  mcGetById("viewRooms")?.classList.add("hidden");
  document.querySelectorAll(".nav[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === "rooms"));

  await loadRooms({renderDirectory:false});

  // Resolve the destination from a fresh server room list and join it in the
  // same login flow. Never expose the room directory as a required intermediate step.
  const bootParams=new URL(window.location.href).searchParams;
  state.returnRoomId=bootParams.get("returnRoomId")||safeStorage.getItem("mc_last_room_"+(state.user?.id||"guest"))||state.user?.lastRoomId||null;
  let joined=false;
  let lastJoinError="";
  for(let attempt=0;attempt<6&&!joined;attempt++){
    try{
      if(!state.rooms.length||attempt>0){
        const latest=await api("/api/rooms");
        if(Array.isArray(latest.rooms)&&latest.rooms.length)state.rooms=sanitizeRoomList(latest.rooms);
      }
      state.roomListMode="all";
      renderRooms();
      const requestedRoom=attempt===0&&state.returnRoomId?state.rooms.find(room=>String(room.id)===String(state.returnRoomId)):null;
      const targetRoom=requestedRoom||roomForAgeRouting();
      window.__mcLastRoomJoinError="";
      joined=await joinRoom(String(targetRoom.id),{silent:true});
      if(!joined)lastJoinError=window.__mcLastRoomJoinError||"The server did not complete the room join.";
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
  loadNotifications().catch(error=>console.warn("Initial notification refresh failed:",error?.message||error));
  if(bootParams.get("staffTools")==="1"){
    state.view="staffTools";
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
      await loadRooms({renderDirectory:false});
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

    state.featureGrants=data.settings?.feature_grants||{};
    applyFeatureVisibility();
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
  const identity=mcGetById("profileQuickIdentity");
  if(identity){
    const picture=mcGetById("profileQuickAvatar");
    if(picture)picture.innerHTML=avatar(state.user,"mc-space-avatar");
    const display=mcGetById("profileQuickDisplayName");
    const username=mcGetById("profileQuickUsername");
    const rankLabel=mcGetById("profileQuickRank");
    if(display)display.textContent=state.user.displayName||state.user.username||"Member";
    if(username)username.textContent="@"+String(state.user.username||"");
    if(rankLabel)rankLabel.textContent=String(state.user.rank||"User").replace(/[-_]/g," ").replace(/\\b\\w/g,ch=>ch.toUpperCase())+" · Level "+String(state.user.level||1);
  }

  const currentStaffRank=rankSystem.normalize(state.user?.rank);
  const staffSpaceFeatureKeys=["view_staff_dashboard","manage_reports","report_resolve","report_assign","manage_log_management","manage_filter_words","manage_filter_reports","manage_filter_usernames","manage_filter_media","manage_filter_links","manage_filter_emails","view_user_history","delete_user_history","view_system_center","audit_log_access","audit_log_delete","audit_log_settings","manage_site_refresh","site_hard_refresh","view_cleared_room_messages","delete_cleared_room_evidence","manage_owner_space","manage_feature_granting","manage_rank_feature_grants","inspect_ip_details","inspect_similar_ips","staff_application_review","delete_staff_applications","system_notifications","staff_notifications","manage_mutes","manage_kicks","manage_bans","manage_warnings","moderation_actions","manage_settings","inspect_private_messages","premium_granting","grant_premium","manage_gold","manage_diamonds","manage_xp_level","manage_ranks","manage_staff_accounts","staff_rank_assignment","manage_economy_settings","manage_premium_settings","manage_notifications_settings","manage_community_features","manage_push_notifications","manage_news","delete_news","news_pin","manage_profile_photos","manage_profile_borders","manage_name_stickers","manage_username_studio"];
  const isStaffToolsController=rankSystem.normalize(state.user?.rank)==="DEVELOPER" || (rankSystem.normalize(state.user?.rank)==="OWNER" && String(state.user?.username||"")==="Maleficent");
  const canAccessStaffTools=isStaffToolsController || staffSpaceFeatureKeys.some(canFeature);
  document.querySelectorAll(".staff-only").forEach(el =>
    el.classList.toggle("hidden", !canAccessStaffTools)
  );
  const staffPanelGrantMap={
    overview:["view_staff_dashboard"],reports:["manage_reports","report_resolve","report_assign"],
    moderation:["manage_bans","manage_kicks","manage_mutes","moderation_actions"],
    applications:["staff_application_review"],logs:["audit_log_access","manage_log_management"],
    "log-management":["manage_log_management"],
    filters:["manage_filter_words","manage_filter_reports","manage_filter_usernames","manage_filter_media","manage_filter_links","manage_filter_emails"],
    cleared:["view_cleared_room_messages"],ip:["inspect_ip_details"],network:[],
    notifications:["system_notifications"],"private-messages":["inspect_private_messages"],
    "clear-messages":["manage_owner_space"],"user-control":["manage_owner_space"],
    "feature-grants":["manage_feature_granting"],premium:["premium_granting"],
    settings:["manage_settings"],refresh:["manage_site_refresh","site_hard_refresh"],renew:["manage_owner_space"]
  };
  document.querySelectorAll("[data-mc-staff-panel]").forEach(button=>{
    const key=button.dataset.mcStaffPanel;
    const allowed=key==="network"
      ?rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"").toLowerCase()==="maleficent"
      :(staffPanelGrantMap[key]||[]).some(canFeature);
    button.hidden=!allowed;
    button.classList.toggle("hidden",!allowed);
  });
  const reportButton=mcGetById("topFlag");
  if(reportButton) reportButton.classList.toggle("hidden", !canFeature("manage_reports"));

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

  const canManageFeatureGrants = canFeature("manage_feature_granting");
  document.querySelectorAll(".owner-developer-only").forEach(el => {
    el.classList.toggle("hidden", !canManageFeatureGrants);
    el.setAttribute("aria-hidden", canManageFeatureGrants ? "false" : "true");
  });

  document
    .querySelectorAll(".admin-only")
    .forEach(el =>
      el.classList.toggle("hidden", !canFeature("view_system_center"))
    );

  // News publishing follows the actual feature-grant policy, not a hard-coded
  // ADMIN class. This keeps the button in sync with staff tools grants.
  const newsPublishButton=mcGetById("publishNews");
  if(newsPublishButton)newsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));
  const brandNewsPublishButton=mcGetById("publishBrandNews");
  if(brandNewsPublishButton)brandNewsPublishButton.classList.toggle("hidden",!canFeature("publish_news"));

  // Visibility follows the same owner-configured grant used by the server.
  const mayCreateRooms=canFeature("create_room")||canFeature("create_rooms");
  document.querySelectorAll("#newRoom, .room-create-button").forEach(el=>el.classList.toggle("hidden",!mayCreateRooms));
  document.querySelectorAll(".coowner-only").forEach(el=>{
    if(el.id==="newRoom"||el.classList.contains("room-create-button")) el.classList.toggle("hidden",!mayCreateRooms);
  });
}

function renderSidebarRoomList(){
  const root=mcGetById("roomsNavList");
  if(!root)return;
  const isPrivileged=["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank));
  const rooms=sortRoomsForNavigation((Array.isArray(state.rooms)?state.rooms:[]).filter(room=>{
    if(state.showHiddenRoomsOnly)return room.public===false&&(isPrivileged||String(room.ownerId||"")===String(state.user?.id||""));
    return room.public!==false;
  }));
  const roomItems=rooms.map(room=>{
    const active=String(state.currentRoom)===String(room.id);
    const locked=room.locked??!!room.passwordHash;
    return `<button type="button" class="rooms-nav-item ${active?'active':''}" data-sidebar-room-id="${esc(room.id)}" title="${esc(room.name)}">
      <span class="rooms-nav-item-icon">${room.banner?`<img src="${esc(room.banner)}" alt="" loading="lazy">`:esc(room.icon||"💬")}</span>
      <span class="rooms-nav-item-name">${esc((/^(main room|main chat)$/i.test(String(room.name||"").trim()))?"Main Chat":(room.name||"Chat"))}</span>
      ${locked?'<span class="rooms-nav-item-lock">🔒</span>':''}
      <span class="rooms-nav-join-label">${active?"✓ Joined":"Join"}</span>
      <span class="rooms-nav-item-count">${Number(room.onlineCount||0)}</span>
    </button>`;
  }).join("");
  root.innerHTML=roomItems||(state.showHiddenRoomsOnly
    ?'<div class="rooms-nav-empty">No hidden rooms available to your account</div>'
    :'<div class="rooms-nav-empty">No rooms available</div>');
  // Give every room its own compact gear and icon-only action strip.
  root.querySelectorAll(".rooms-nav-item").forEach(item=>{
    const roomId=String(item.dataset.sidebarRoomId||"");
    const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
    if(!room)return;
    const canPin=canFeature("pin_rooms");
    const protectedMain=!!room.isDefault||/^(main room|main chat)$/i.test(String(room.name||"").trim());
    // Match the exact permission keys used by the room-header options menu.
    const canEdit=!protectedMain&&canEditRoomFromMenu(room);
    const canDelete=!protectedMain&&canFeature("delete_room");
    if(!canPin&&!canEdit&&!canDelete)return;
    const card=document.createElement("div");card.className="rooms-nav-card";
    item.parentNode.insertBefore(card,item);card.appendChild(item);
    const gear=document.createElement("button");gear.type="button";gear.className="rooms-nav-gear";gear.textContent="⋯";gear.title="More room options";gear.setAttribute("aria-label","More room options");gear.dataset.roomGear=roomId;gear.setAttribute("aria-expanded",String(String(window.__mcRoomActionOpen||"")===roomId));card.appendChild(gear);
    if(String(window.__mcRoomActionOpen||"")===roomId){
      const bar=document.createElement("div");bar.className="rooms-nav-actions";
      const add=(icon,action,title)=>{const b=document.createElement("button");b.type="button";b.className="rooms-nav-action-button"+(action==="delete"?" danger":"");b.textContent=icon+" "+title;b.title=title;b.setAttribute("aria-label",title);b.dataset.roomAction=action;b.dataset.roomId=roomId;bar.appendChild(b);};
      if(canEdit)add("✏️","edit","Edit room");
      if(canDelete)add("🗑️","delete","Delete room");
      if(canPin)add("📌","pin",room.pinned?"Unpin room":"Pin room");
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
    dashboard.innerHTML='<button type="button" data-room-dashboard-action="refresh">⟳ Refresh</button><button type="button" data-room-dashboard-action="create">＋ Create Room</button><button type="button" data-room-dashboard-action="code">⌨️ Enter Room Code</button><button type="button" data-room-dashboard-action="hidden">🔒 Hidden Rooms</button>';
    content.insertBefore(dashboard,content.firstChild);
    dashboard.addEventListener("click",async event=>{
      const btn=event.target.closest("[data-room-dashboard-action]");
      if(!btn)return;
      const action=btn.dataset.roomDashboardAction;
      if(action==="code"){const access=mcGetById("mcRoomAccess");if(access){access.classList.remove("hidden");const toggle=mcGetById("hiddenRoomsToggle");toggle?.setAttribute("aria-expanded","true");toggle?.setAttribute("aria-pressed","true");mcGetById("roomCodeSearch")?.focus({preventScroll:true});}return;}
      if(action==="hidden"){const isPrivileged=["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank));if(isPrivileged){toggleHiddenRoomsView();return;}const toggle=mcGetById("hiddenRoomsToggle");if(toggle){toggle.click();mcGetById("roomCodeSearch")?.focus({preventScroll:true});}return;}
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
  // The room directory is populated only when this panel is opened.
  renderRooms();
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
// Rooms opens one continuous, independently scrolling panel beside the navigation.
let mcRoomsPanelState=null;
function closeRoomsSidePanel(){
  const stateRef=mcRoomsPanelState;
  if(!stateRef)return;
  mcRoomsPanelState=null;
  if(stateRef.roomAccess&&stateRef.roomAccessPlaceholder?.parentNode){
    stateRef.roomAccessPlaceholder.parentNode.insertBefore(stateRef.roomAccess,stateRef.roomAccessPlaceholder);
    stateRef.roomAccessPlaceholder.remove();
    stateRef.roomAccess.classList.add("hidden");
    stateRef.roomAccess.classList.remove("mc-rooms-side-panel-code");
  }
  if(stateRef.placeholder?.parentNode)stateRef.placeholder.parentNode.insertBefore(stateRef.list,stateRef.placeholder);
  stateRef.placeholder?.remove();
  stateRef.list.classList.remove("mc-rooms-panel-list");
  stateRef.list.classList.add("hidden");
  stateRef.panel.remove();
  document.body.classList.remove("mc-rooms-panel-open");
  stateRef.toggle.setAttribute("aria-expanded","false");
  stateRef.toggle.classList.remove("expanded","active");
}
async function openRoomsSidePanel(toggle){
  if(mcRoomsPanelState){closeRoomsSidePanel();return;}
  const list=mcGetById("roomsNavList"),sidebar=mcGetById("sidebar");
  if(!list||!sidebar)return;
  state.showHiddenRoomsOnly=false;
  const placeholder=document.createComment("rooms-list-origin");
  list.parentNode.insertBefore(placeholder,list);
  const roomAccess=mcGetById("mcRoomAccess");
  const roomAccessPlaceholder=roomAccess?document.createComment("room-code-origin"):null;
  if(roomAccess&&roomAccess.parentNode)roomAccess.parentNode.insertBefore(roomAccessPlaceholder,roomAccess);
  const panel=document.createElement("section");
  panel.className="mc-rooms-side-panel";
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-label","Rooms");
  const head=document.createElement("header");
  head.className="mc-rooms-side-panel-head";
  const title=document.createElement("strong");
  title.textContent="Rooms";
  const close=document.createElement("button");
  close.type="button";close.className="mc-rooms-side-panel-close";
  close.setAttribute("aria-label","Close rooms panel");close.textContent="×";
  head.append(title,close);
  const toolbar=document.createElement("div");
  toolbar.className="mc-rooms-side-panel-toolbar";
  const addRoom=document.createElement("button");
  addRoom.type="button";
  addRoom.className="mc-rooms-side-panel-tab mc-rooms-side-panel-add";
  addRoom.textContent="＋ Add Room";
  addRoom.hidden=!(canFeature("create_room")||canFeature("create_rooms"));
  const hiddenRooms=document.createElement("button");
  hiddenRooms.type="button";
  hiddenRooms.className="mc-rooms-side-panel-tab";
  hiddenRooms.textContent="🔒 Hidden Rooms";
  hiddenRooms.setAttribute("aria-pressed","false");
  toolbar.append(addRoom,hiddenRooms);
  const hint=document.createElement("div");
  hint.className="mc-rooms-side-panel-hint";
  hint.textContent="Available Rooms";
  if(roomAccess){
    roomAccess.classList.add("hidden");
    roomAccess.classList.add("mc-rooms-side-panel-code");
  }
  panel.append(head,toolbar,hint);
  if(roomAccess)panel.appendChild(roomAccess);
  panel.appendChild(list);
  panel.style.setProperty("--mc-rooms-panel-left","0px");
  document.body.appendChild(panel);
  document.body.classList.add("mc-rooms-panel-open");
  list.classList.remove("hidden");
  list.classList.add("mc-rooms-panel-list");
  mcRoomsPanelState={panel,list,placeholder,toggle,roomAccess,roomAccessPlaceholder,hint,hiddenRooms};
  addRoom.addEventListener("click",()=>{
    const create=mcGetById("newRoom");
    if(create&&!create.classList.contains("hidden"))create.click();
    else toast("Room creation is unavailable for this account.");
  });
  hiddenRooms.addEventListener("click",()=>{
    state.showHiddenRoomsOnly=!state.showHiddenRoomsOnly;
    hiddenRooms.setAttribute("aria-pressed",state.showHiddenRoomsOnly?"true":"false");
    hiddenRooms.classList.toggle("active",state.showHiddenRoomsOnly);
    hint.textContent=state.showHiddenRoomsOnly?"Hidden Rooms":"Available Rooms";
    if(roomAccess)roomAccess.classList.toggle("hidden",!state.showHiddenRoomsOnly);
    if(state.showHiddenRoomsOnly)mcGetById("roomCodeSearch")?.focus({preventScroll:true});
    renderSidebarRoomList();
  });
  toggle.setAttribute("aria-expanded","true");
  toggle.classList.add("expanded","active");
  close.addEventListener("click",closeRoomsSidePanel);
  document.addEventListener("keydown",function onKey(event){
    if(event.key==="Escape"&&mcRoomsPanelState?.panel===panel){
      document.removeEventListener("keydown",onKey);closeRoomsSidePanel();
    }
    if(mcRoomsPanelState?.panel!==panel)document.removeEventListener("keydown",onKey);
  });
  // Refresh from the server when the panel opens; subsequent room updates
  // continue to flow through renderSidebarRoomList().
  try{
    const data=await api("/api/rooms");
    if(mcRoomsPanelState?.panel!==panel)return;
    if(Array.isArray(data.rooms))state.rooms=sanitizeRoomList(data.rooms);
  }catch(error){console.warn("Could not refresh navigation rooms:",error?.message||error);}
  if(mcRoomsPanelState?.panel===panel)renderSidebarRoomList();
}
(function installRoomsPanelStyles(){
  if(document.getElementById("mc-rooms-side-panel-styles"))return;
  const style=document.createElement("style");style.id="mc-rooms-side-panel-styles";
  style.textContent=`
    .mc-rooms-side-panel{position:fixed;z-index:1600;top:var(--header-h,52px);bottom:0;left:0;width:min(360px,100vw);min-width:0;display:flex;flex-direction:column;overflow:hidden;background:var(--panel-bg,#101b29)!important;background-color:var(--panel-bg,#101b29)!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;color:var(--text,#f4f4f4);border-right:1px solid rgba(255,255,255,.16);box-shadow:12px 0 30px rgba(0,0,0,.16)}
    body.mc-rooms-panel-open #sidebar{transform:translateX(-105%)!important;visibility:hidden!important;pointer-events:none!important;transition:transform .2s ease,visibility .2s ease}
    body.mc-rooms-panel-open .sidebar-backdrop{display:none!important}
    .mc-rooms-side-panel-head{height:56px;flex:0 0 56px;display:flex;align-items:center;justify-content:space-between;padding:0 15px;border-bottom:1px solid rgba(255,255,255,.12);background:var(--surface-secondary,var(--panel-bg,#101b29))!important}
    .mc-rooms-side-panel-head strong{font-size:16px;font-weight:800}
    .mc-rooms-side-panel-close{width:36px;height:36px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:10px;background:var(--surface-bg,rgba(255,255,255,.06));color:inherit;font-size:24px;line-height:1}
    .mc-rooms-side-panel-hint{padding:10px 14px 6px;color:var(--muted,#aaa);font-size:11px}
     .mc-rooms-side-panel-toolbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:12px 12px 4px}
    .mc-rooms-side-panel-tab{min-width:0;min-height:42px;padding:9px 8px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:10px;background:var(--surface-bg,rgba(255,255,255,.05));color:var(--text,#f4f4f4);font:inherit;font-size:13px;font-weight:700;cursor:pointer}
    .mc-rooms-side-panel-tab.active,.mc-rooms-side-panel-add{background:var(--accent-soft,rgba(120,150,200,.18));border-color:var(--accent-2,var(--border))}
    .mc-rooms-side-panel-code{margin:5px 12px 8px!important}
    .mc-rooms-side-panel #roomsNavList.mc-rooms-panel-list{display:flex!important;flex:1 1 auto!important;flex-direction:column!important;gap:7px!important;min-height:0!important;width:100%!important;padding:8px 10px 18px!important;margin:0!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;box-sizing:border-box!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-item{display:flex!important;align-items:center!important;justify-content:flex-start!important;flex:0 0 auto!important;width:100%!important;min-height:48px!important;gap:9px!important;padding:8px 10px!important;border:1px solid var(--border,rgba(255,255,255,.12))!important;border-radius:10px!important;background:var(--surface-bg,rgba(255,255,255,.035))!important;color:var(--text,#eee)!important;text-align:left!important;box-sizing:border-box!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-item.active{background:var(--accent-soft,rgba(120,150,200,.14))!important;border-color:var(--accent-2,var(--border))!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-item-icon{display:inline-flex!important;flex:0 0 24px!important;width:24px!important;align-items:center!important;justify-content:center!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-item-name{flex:1 1 auto!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;font-size:13px!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-item-count{margin-left:auto!important;color:var(--muted,#aaa)!important;font-size:11px!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-card{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;flex:0 0 auto!important;gap:4px!important;padding:4px!important;border:1px solid var(--border,rgba(255,255,255,.12))!important;border-radius:12px!important;background:var(--surface-bg,rgba(255,255,255,.025))!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-card .rooms-nav-item{border:0!important;background:transparent!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-actions{grid-column:1/-1;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:6px!important;padding:6px 4px 4px!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-action-button{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;width:100%!important;min-height:38px!important;padding:8px 11px!important;border:1px solid var(--border,rgba(255,255,255,.14))!important;border-radius:9px!important;background:var(--surface-bg,rgba(255,255,255,.05))!important;color:var(--text,inherit)!important;text-align:left!important;font:inherit!important;font-size:13px!important;cursor:pointer!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-action-button.danger{color:#ff7777!important;border-color:rgba(255,80,80,.28)!important}
    .mc-rooms-side-panel #roomsNavList .rooms-nav-action-button:hover{background:var(--accent-soft,rgba(120,150,200,.14))!important}

    .mc-rooms-side-panel #roomsNavList .rooms-nav-empty{padding:18px 12px;color:var(--muted,#aaa);text-align:center}
    @media(max-width:700px){.mc-rooms-side-panel{left:0;width:min(360px,100vw);min-width:0}.mc-rooms-side-panel #roomsNavList.mc-rooms-panel-list{padding:8px 9px 18px!important}}
    @media(prefers-reduced-motion:no-preference){.mc-rooms-side-panel{animation:mcRoomsPanelIn .18s ease-out}@keyframes mcRoomsPanelIn{from{transform:translateX(-12px);opacity:.75}to{transform:translateX(0);opacity:1}}}
  `;
  style.textContent += "#topProfileDropdown.mc-chat-options-mode{height:auto!important;max-height:min(52dvh,460px)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important}#topProfileDropdown.mc-chat-options-mode #mccoContent{min-height:0!important}#topProfileDropdown.mc-chat-options-mode #mccoContent{padding:10px!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-item{min-height:40px!important;height:40px!important;padding:9px 10px!important;margin:0 0 6px!important;border-radius:9px!important;gap:9px!important;box-sizing:border-box!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-item:last-child{margin-bottom:0!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-icon{width:22px!important;height:22px!important;flex:0 0 22px!important;border-radius:6px!important;font-size:15px!important;background:transparent!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-copy{display:block!important;flex:1!important;min-width:0!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-copy b{font-size:13px!important;line-height:1.2!important;font-weight:700!important}#topProfileDropdown.mc-chat-options-mode .mcco-chevron{font-size:20px!important}#topProfileDropdown.mc-chat-options-mode .mcco-menu-item:hover{border-color:var(--accent,rgba(120,180,230,.4))!important;background:var(--surface-tertiary,rgba(255,255,255,.07))!important}";
  document.head.appendChild(style);
  const dockStyle=document.createElement("style");dockStyle.id="mcDMLiveLocationDockStyle";
  dockStyle.textContent="#modalBody:has(#dmForm){position:relative!important}#modalBody:has(#dmForm)>.mc-dm-live-panel{position:absolute!important;left:10px!important;right:10px!important;bottom:calc(86px + env(safe-area-inset-bottom,0px))!important;max-height:min(42dvh,280px)!important;overflow-y:auto!important;overscroll-behavior:contain!important;z-index:40!important;margin:0!important;box-sizing:border-box!important}";
  document.head.appendChild(dockStyle);
})();
document.addEventListener("click",event=>{
  const toggle=event.target instanceof Element?event.target.closest("#roomsNavToggle"):null;
  if(!toggle)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  openRoomsSidePanel(toggle);
},true);
mcGetById("roomsNavList")?.addEventListener("click",async event=>{
  const target=event.target instanceof Element?event.target:null;
  const gear=target?.closest("[data-room-gear]");
  if(gear){
    event.preventDefault();event.stopPropagation();
    const roomId=String(gear.dataset.roomGear||"");
    window.__mcRoomActionOpen=roomId===String(window.__mcRoomActionOpen||"")?"":roomId;
    if(window.__mcRoomActionOpen){
      const room=(state.rooms||[]).find(r=>String(r.id)===roomId);
      if(room&&state.user){
        try{const info=await api("/api/rooms/"+encodeURIComponent(roomId)+"/staff");room.myRole=info.myRole||"USER";}
        catch(_){room.myRole=room.myRole||"USER";}
      }
    }
    renderSidebarRoomList();
    return;
  }
  const action=target?.closest("[data-room-action]");
  if(action){event.preventDefault();event.stopPropagation();const id=String(action.dataset.roomId||"");window.__mcRoomActionOpen="";if(action.dataset.roomAction==="pin")toggleRoomPinById(id);else if(action.dataset.roomAction==="edit")editRoomById(id);else if(action.dataset.roomAction==="delete")deleteRoomById(id);return;}
  const more=event.target instanceof Element?event.target.closest("#roomsNavMore"):null;
  if(more){event.preventDefault();event.stopPropagation();openRoomsMorePanel();return;}
  const button=event.target instanceof Element?event.target.closest("[data-sidebar-room-id]"):null;
  if(!button)return;
  const roomId=button.dataset.sidebarRoomId;
  if(!roomId)return;
  mcGetById("sidebar")?.classList.remove("open");
  closeRoomsSidePanel();
  joinRoom(roomId);
});
mcGetById("closeRoomsMore")?.addEventListener("click",closeRoomsMorePanel);
mcGetById("roomsMorePanel")?.addEventListener("click",event=>{if(event.target===mcGetById("roomsMorePanel"))closeRoomsMorePanel();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!mcGetById("roomsMorePanel")?.classList.contains("hidden"))closeRoomsMorePanel();});

// Individual staff tools shortcuts reuse the existing staff panels and permission checks.
if(!window.__mcStaffPanelNavBound){
  window.__mcStaffPanelNavBound=true;
  document.addEventListener("click",event=>{
    const button=event.target instanceof Element?event.target.closest("[data-mc-staff-panel]"):null;
    if(!button)return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    const key=button.dataset.mcStaffPanel;
    const grants={
      overview:["view_staff_dashboard"],
      reports:["manage_reports","report_resolve","report_assign"],
      moderation:["manage_bans","manage_kicks","manage_mutes","moderation_actions"],
      applications:["staff_application_review"],
      logs:["audit_log_access","manage_log_management"],
      "log-management":["manage_log_management"],
      filters:["manage_filter_words","manage_filter_reports","manage_filter_usernames","manage_filter_media","manage_filter_links","manage_filter_emails"],
      cleared:["view_cleared_room_messages"],
      ip:["inspect_ip_details"],
      network:[],
      notifications:["system_notifications"],
      "private-messages":["inspect_private_messages"],
      "clear-messages":["manage_owner_space"],
      "user-control":["manage_owner_space"],
      "feature-grants":["manage_feature_granting"],
      premium:["premium_granting"],
      settings:["manage_settings"],
      refresh:["manage_site_refresh","site_hard_refresh"],
      renew:["manage_owner_space"]
    };
    const developer=rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"").toLowerCase()==="maleficent";
    const allowed=key==="network"?developer:((grants[key]||[]).some(canFeature));
    if(key==="log-management"){if(!allowed){toast("This staff option is not available to your rank.");return;}mcGetById("sidebar")?.classList.remove("open");openLogManagement();return;}
    if(!allowed){toast("This staff option is not available to your rank.");return;}
    const view=mcGetById("viewStaffTools"),staffRoot=mcGetById("staff");
    if(!view||!staffRoot){toast("staff tools could not be found. Please refresh and try again.");return;}
    state.view="staffTools";
    document.querySelectorAll(".view").forEach(item=>item.classList.toggle("hidden",item!==view));
    mcGetById("sidebar")?.classList.remove("open");
    const ownerKeys=["manage_owner_space","manage_settings","inspect_private_messages","premium_granting","manage_gold","manage_diamonds","manage_xp_level","manage_ranks","manage_staff_accounts","staff_rank_assignment","manage_economy_settings","manage_premium_settings","manage_notifications_settings","manage_community_features","manage_push_notifications","manage_news","delete_news","news_pin","manage_profile_photos","manage_profile_borders","manage_name_stickers","manage_username_studio"];
    const ownerEligible=ownerKeys.some(canFeature);
    (async()=>{
      try{
        mcGetById("owner")?.classList.toggle("hidden",!ownerEligible);
        await loadStaff();
        if(ownerEligible)await loadAdditionalStaffTools();
        window.refreshStaffPanelShortcuts?.();
        if(typeof window.openStaffPanel==="function")await window.openStaffPanel(key);
        else toast("Staff panel did not initialize. Please refresh and try again.");
      }catch(error){console.error("Staff panel shortcut failed:",error);toast(error?.message||"Could not open this staff panel.");}
    })();
  },true);
}

document
  .querySelectorAll(".nav[data-view]")
  .forEach(button => {
    button.onclick = async event => {
      event.preventDefault();
      event.stopPropagation();
      const requestedView = button.dataset.view;
      if(requestedView==="leaderboard"){event.preventDefault();event.stopPropagation();mcOpenLeadershipPanel();return;}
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

      const targetView=`view${state.view[0].toUpperCase()}${state.view.slice(1)}`;
      const target=mcGetById(targetView);
      let loadingIndicator=null;
      if(target){
        loadingIndicator=document.createElement("div");
        loadingIndicator.className="mc-view-loading-indicator";
        loadingIndicator.setAttribute("role","status");
        loadingIndicator.textContent="Loading…";
        target.prepend(loadingIndicator);
      }
      try{
        await renderView();
      }finally{
        loadingIndicator?.remove();
      }
      if(openingAdminLogs)return;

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
            if (profileRoot) profileRoot.innerHTML = '<section class="card profile-load-message" style="display:block!important;padding:20px"><h2>My Profile could not load</h2><p>Please refresh the page and try again. If this message remains, the browser console has the loading error.</p><button class="primary" type="button" onclick="location.reload()">Refresh profile</button></section>';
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

// Mal Feed Home must return through the app router so state.view cannot remain "malFeed".
window.mcReturnToRooms = function(){
  state.view="rooms";
  document.querySelectorAll(".nav[data-view]").forEach(el=>el.classList.toggle("active",el.dataset.view==="rooms"));
  mcGetById("sidebar")?.classList.remove("open");
  mcGetById("viewRooms")?.classList.remove("chatting");
  mcGetById("chatWrap")?.classList.add("hidden");
  return renderView();
};

async function renderView() {
  if(state.view==="staffApplications"&&!canFeature("staff_application_submit")){state.view="rooms";toast("Staff applications are not available for your rank.");return renderView();}
  // The authenticated /api/staff/dashboard endpoint is the authority for this view.
  // Do not reject from a possibly stale client-side grant snapshot before the server can decide.
  if(state.view==="adminLogs"&&!canFeature("audit_log_access")&&!canFeature("manage_log_management")){state.view="rooms";toast("Admin logs are not available for your rank.");return renderView();}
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

  const view = mcGetById(id);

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
    case "suggestions":
      return loadSuggestions();
    case "malFeed":
      return window.MalFeed?.open();

    case "games":
      return renderArcade();
    case "shop":
      return loadRankShop();

    case "rules":
      return loadCommunityRules();

    case "guide":
      return loadGuide();
    case "leaderboard":
      return loadLeaderboard();

    case "profile": {
      // The standalone My Profile page is retired. Use the shared public-profile editor.
      renderUserProfileModal(state.user||{},{});
      requestAnimationFrame(()=>mcGetById("profileEditBtn")?.click());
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
      host.innerHTML=`<section class="card admin-activity-logs-card"><h2>📋 Admin Logs</h2>${canFeature("manage_log_management")?'<button class="mini" type="button" id="openLogManagement">⚙️ Log Management</button>':""}<form id="systemAuditSearchForm" class="toolbar"><input id="systemAuditSearch" type="search" maxlength="100" placeholder="Search staff, action, target or details"><button class="mini primary" type="submit">Search</button><button class="mini" type="button" id="showAllAuditRows">↻ Refresh</button>${canFeature("audit_log_settings")?'<button class="mini danger" type="button" id="clearAuditLogs">🗑️ Clear logs</button>':""}</form><div id="systemAuditRows" class="stack"><p class="muted">Loading admin activity logs…</p></div></section>`;
      const target=mcGetById("systemAuditRows");
      const loadAudit=async(query="")=>{
        if(!target)return;
        target.innerHTML='<p class="muted">Loading…</p>';
        try{const result=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));target.innerHTML=(result.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';}
        catch(error){target.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      target?.addEventListener("click",async event=>{
        const evidenceButton=event.target instanceof Element?event.target.closest("[data-toggle-audit-evidence]"):null;
        if(evidenceButton){
          const content=evidenceButton.nextElementSibling;
          if(content?.classList.contains("audit-evidence-content")){
            const expanded=evidenceButton.getAttribute("aria-expanded")==="true";
            evidenceButton.setAttribute("aria-expanded",String(!expanded));
            evidenceButton.textContent=expanded?"Evidence ▾":"Evidence ▴";
            content.hidden=expanded;
          }
          return;
        }
        const button=event.target instanceof Element?event.target.closest("[data-delete-audit]"):null;
        if(!button)return;
        if(!canFeature("audit_log_delete")){toast("You do not have permission to delete audit entries.");return;}
        const id=button.dataset.deleteAudit;
        if(!id||!confirm("Permanently delete this one audit entry?"))return;
        button.disabled=true;
        try{await api("/api/staff/system-center/audit/"+encodeURIComponent(id),{method:"DELETE"});button.closest(".system-audit-row")?.remove();toast("Audit entry deleted.");}
        catch(error){button.disabled=false;toast(error.message||"Could not delete this audit entry.");}
      });
      loadAudit();
      mcGetById("openLogManagement")?.addEventListener("click",openLogManagement);
      mcGetById("systemAuditSearchForm")?.addEventListener("submit",event=>{event.preventDefault();loadAudit((mcGetById("systemAuditSearch")?.value||"").trim());});
      mcGetById("showAllAuditRows")?.addEventListener("click",()=>{if(mcGetById("systemAuditSearch"))mcGetById("systemAuditSearch").value="";loadAudit();});
      mcGetById("clearAuditLogs")?.addEventListener("click",async()=>{if(!canFeature("audit_log_settings")){toast("Audit log management has not been granted to your rank.");return;}if(!confirm("Permanently clear all existing audit logs? New logs will continue appearing normally."))return;const button=mcGetById("clearAuditLogs");if(button){button.disabled=true;button.textContent="Clearing…";}try{await api("/api/staff/system-center/audit/clear",{method:"POST",body:JSON.stringify({confirmation:"CLEAR AUDIT LOGS"})});toast("All existing audit logs cleared.");loadAudit();}catch(error){toast(error.message||"Could not clear logs.");}finally{if(button){button.disabled=false;button.textContent="🗑️ Clear logs";}}});
      return;
    }

    case "staffTools": {
      const rank=rankSystem.normalize(state.user?.rank);
      const staffRanks=["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
      if(!staffRanks.includes(rank)){
        toast("These staff tools are available only to authorized staff ranks.");
        state.view="rooms";
        return loadRooms();
      }
      const ownerToolFeatureKeys=["manage_owner_space","manage_settings","inspect_private_messages","premium_granting","manage_gold","manage_diamonds","manage_xp_level","manage_ranks","manage_staff_accounts","staff_rank_assignment","manage_economy_settings","manage_premium_settings","manage_notifications_settings","manage_community_features","manage_push_notifications","manage_news","delete_news","news_pin","manage_profile_photos","manage_profile_borders","manage_name_stickers","manage_username_studio"];
      const ownerEligible=ownerToolFeatureKeys.some(canFeature);
      mcGetById("owner")?.classList.toggle("hidden",!ownerEligible);
      // Load the shared staff tools and its extra owner/developer tools together.
      // Keep the selected staff tools view visible while its tools load.
      // Hiding the whole view here leaves the previously joined Main Chat showing
      // until every staff API request resolves (and can look like navigation failed).
      try{
        await loadStaff();
        if(ownerEligible) await loadAdditionalStaffTools();
      }catch(error){
        console.error("staff tools view initialization failed:",error);
        const staffRoot=mcGetById("staff");
        if(staffRoot)staffRoot.innerHTML='<section class="card" role="alert"><h3>staff tools could not load</h3><p class="error">'+esc(error?.message||"Please refresh and try again.")+'</p><button class="mini primary" type="button" onclick="loadStaff()">↻ Retry</button></section>';
      }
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
// Snow Effect is a real room-level visual toggle; keep it decorative and click-through.
function mcSnowEffectStorageKey(){
  return "mc_snow_effect_enabled:"+String(state.user?.id||"guest");
}
function mcSetSnowEffect(enabled,persist=true){
  const button=mcGetById("snowEffectBtn");
  let layer=mcGetById("mcSnowEffectLayer");
  if(persist){
    try{localStorage.setItem(mcSnowEffectStorageKey(),enabled?"1":"0");}catch(error){console.warn("Could not save Snow Effect preference:",error?.message||error);}
  }
  if(enabled){
    if(!layer){
      layer=document.createElement("div");layer.id="mcSnowEffectLayer";layer.setAttribute("aria-hidden","true");
      layer.style.cssText="position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden";
      const style=document.getElementById("mc-snow-effect-style")||document.createElement("style");style.id="mc-snow-effect-style";
      style.textContent="@keyframes mcSnowFall{0%{transform:translate3d(0,-8vh,0) rotate(0);opacity:0}10%{opacity:.8}90%{opacity:.7}100%{transform:translate3d(var(--drift),110vh,0) rotate(360deg);opacity:0}}#mcSnowEffectLayer i{position:absolute;top:-12px;left:var(--left);font-style:normal;font-size:var(--size);opacity:0;color:#fff;text-shadow:0 0 7px rgba(190,230,255,.8);animation:mcSnowFall var(--duration) linear var(--delay) infinite}@media(prefers-reduced-motion:reduce){#mcSnowEffectLayer{display:none!important}}";
      if(!style.isConnected)document.head.appendChild(style);
      for(let i=0;i<24;i++){const flake=document.createElement("i");flake.textContent="❄";flake.style.setProperty("--left",(Math.random()*100)+"%");flake.style.setProperty("--size",(8+Math.random()*10)+"px");flake.style.setProperty("--duration",(9+Math.random()*11)+"s");flake.style.setProperty("--delay",(-Math.random()*18)+"s");flake.style.setProperty("--drift",(-35+Math.random()*70)+"px");layer.appendChild(flake);}
      document.body.appendChild(layer);
    }
    if(button){button.setAttribute("aria-pressed","true");button.classList.add("active");}
  }else{
    layer?.remove();
    if(button){button.setAttribute("aria-pressed","false");button.classList.remove("active");}
  }
}
document.addEventListener("click",event=>{
  const button=event.target instanceof Element?event.target.closest("#snowEffectBtn"):null;
  if(!button)return;
  event.preventDefault();event.stopPropagation();
  if(!canFeature("snow_effect")){toast("Snow Effect has not been granted to your rank.");return;}
  mcSetSnowEffect(button.getAttribute("aria-pressed")!=="true");
});
// Snow Effect is a personal device preference. Restore it after app startup so
// a refresh or browser restart does not silently turn the snowfall off.
try{
  if(state.user&&localStorage.getItem(mcSnowEffectStorageKey())==="1"&&canFeature("snow_effect")){
    mcSetSnowEffect(true,false);
  }
}catch(error){console.warn("Could not restore Snow Effect preference:",error?.message||error);}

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
setupMultiPhotoPicker("file","fileName");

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
mcGetById("profileQuickIdentity")?.addEventListener("click",()=>{
  const user=state.user;
  mcGetById("topProfileDropdown")?.classList.add("hidden");
  if(user?.id)openUser(user.id);
});
document.addEventListener("click",e=>{if(!e.target.closest("#topProfile")&&!e.target.closest("#topProfileDropdown"))mcGetById("topProfileDropdown")?.classList.add("hidden");});
function openMyProfileFromHeader(){ mcGetById("topProfileDropdown")?.classList.add("hidden"); renderUserProfileModal(state.user||{},{}); requestAnimationFrame(()=>mcGetById("profileEditBtn")?.click()); }
// Customised Text uses delegated capture-phase handling below so the shortcut remains clickable after menu rerenders.
mcGetById("profileUsernameColor")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openUsernameStudio(); });
mcGetById("profileEdit")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); openProfileEditMenu(); });
mcGetById("profileInstallMC")?.addEventListener("click",async()=>{
 mcGetById("topProfileDropdown")?.classList.add("hidden");
 const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
 if(mcDeferredInstallPrompt){try{await mcDeferredInstallPrompt.prompt();const choice=await mcDeferredInstallPrompt.userChoice;if(choice?.outcome==="accepted"&&typeof toast==="function")toast("Maleficent Chat is installing.");}catch(error){console.warn("MC install prompt failed",error);}finally{mcDeferredInstallPrompt=null;}return;}
 alert(isIOS?"To install MC: tap Share, then choose Add to Home Screen.":"To install MC: open the browser menu (⋮) and choose Install app or Add to Home screen.");
});
mcGetById("profileLogout")?.addEventListener("click",()=>{ mcGetById("topProfileDropdown")?.classList.add("hidden"); mcGetById("logout")?.click(); });

// Chat options: account-level sound preferences and the sender's own bubble colour.
const mcChatSoundDefaults={chat:true,private:true,notification:true,username:true};
function mcPlayChatSound(kind){
 const prefs=state.user?.settings?.chatSoundPrefs||mcChatSoundDefaults;
 if(prefs[kind]===false)return;
 try{
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)return;
  const ctx=new AudioContextClass();
  const patterns={chat:[[520,0,.075]],private:[[660,0,.09],[820,.11,.1]],notification:[[740,0,.08],[980,.12,.12]],username:[[880,0,.07],[1175,.1,.13]]};
  for(const [frequency,delay,duration] of (patterns[kind]||patterns.chat)){
   const oscillator=ctx.createOscillator(),gain=ctx.createGain();
   oscillator.type="sine";oscillator.frequency.value=frequency;
   gain.gain.setValueAtTime(.0001,ctx.currentTime+delay);
   gain.gain.exponentialRampToValueAtTime(.075,ctx.currentTime+delay+.012);
   gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+delay+duration);
   oscillator.connect(gain);gain.connect(ctx.destination);
   oscillator.start(ctx.currentTime+delay);oscillator.stop(ctx.currentTime+delay+duration+.02);
  }
  window.setTimeout(()=>ctx.close().catch(()=>{}),650);
 }catch(error){console.warn("MC sound playback unavailable:",error?.message||error);}
}
let mcProfileDropdownOriginalNodes=null;
function openMcChatOptions(){
 const panel=mcGetById("topProfileDropdown");if(!panel)return;
 if(mcProfileDropdownOriginalNodes===null)mcProfileDropdownOriginalNodes=Array.from(panel.childNodes);
 const prefs={...mcChatSoundDefaults,...(state.user?.settings?.chatSoundPrefs||{})};
 const colors=[["Default",""],["Sky Blue","#60A5FA"],["Cyan","#38D9FF"],["Purple","#B78AFF"],["Pink","#FF78B7"],["Rose","#FB7185"],["Red","#F87171"],["Orange","#FB923C"],["Yellow","#FACC15"],["Green","#4ADE80"],["Emerald","#34D399"],["White","#FFFFFF"]];
 let selected=String(state.user?.settings?.bubbleColor||"");
 if(!mcGetById("mcChatOptionsStyles")){
  const style=document.createElement("style");style.id="mcChatOptionsStyles";
  style.textContent="#topProfileDropdown.mc-chat-options-mode{max-height:min(52dvh,460px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain}#topProfileDropdown.mc-chat-options-mode .mcco-theme-list{display:grid;gap:7px}#topProfileDropdown.mc-chat-options-mode .mcco-theme-row{display:flex;align-items:center;gap:8px;padding:7px 2px;border-bottom:1px solid var(--border,rgba(150,190,225,.14))}#topProfileDropdown.mc-chat-options-mode .mcco-theme-preview{width:43px;height:32px;flex:0 0 43px;position:relative;border:1px solid;border-radius:8px;overflow:hidden}#topProfileDropdown.mc-chat-options-mode .mcco-theme-preview span{position:absolute;left:4px;right:4px;bottom:5px;height:8px;border-radius:4px}#topProfileDropdown.mc-chat-options-mode .mcco-theme-preview i{position:absolute;top:5px;left:5px;width:9px;height:4px;border-radius:3px}#topProfileDropdown.mc-chat-options-mode .mcco-theme-name{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}#topProfileDropdown.mc-chat-options-mode .mcco-theme-name b{font-size:12px}#topProfileDropdown.mc-chat-options-mode .mcco-theme-name small{font-size:10px;opacity:.65}#topProfileDropdown.mc-chat-options-mode .mcco-theme-apply{border:1px solid var(--border,rgba(150,190,225,.2));border-radius:8px;background:var(--panel-2,transparent);color:inherit;padding:6px 8px;font-size:10px;font-weight:750}#topProfileDropdown.mc-chat-options-mode .mcco-close{border:0;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer}#topProfileDropdown.mc-chat-options-mode .mcco-back{border:0;background:transparent;color:inherit;font-size:13px;font-weight:700;padding:0 8px 0 0;cursor:pointer}#topProfileDropdown.mc-chat-options-mode .mcco-sound-row{display:flex;align-items:center;gap:9px;padding:10px 2px;border-bottom:1px solid var(--border,rgba(150,190,225,.13))}#topProfileDropdown.mc-chat-options-mode .mcco-sound-copy{flex:1;min-width:0}#topProfileDropdown.mc-chat-options-mode .mcco-sound-copy b{display:block;font-size:13px}#topProfileDropdown.mc-chat-options-mode .mcco-sound-copy small{display:block;opacity:.68;font-size:11px;margin-top:2px}#topProfileDropdown.mc-chat-options-mode .mcco-preview{border:1px solid var(--border,rgba(150,190,225,.25));border-radius:9px;padding:6px 9px;background:transparent;color:inherit;cursor:pointer;font-size:11px}#topProfileDropdown.mc-chat-options-mode .mcco-toggle{position:relative;width:42px;height:24px;flex:0 0 42px;border:0;border-radius:20px;background:#64748b;padding:3px;cursor:pointer}#topProfileDropdown.mc-chat-options-mode .mcco-toggle:after{content:'';display:block;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .16s}#topProfileDropdown.mc-chat-options-mode .mcco-toggle[aria-pressed=true]{background:#16a36a}#topProfileDropdown.mc-chat-options-mode .mcco-toggle[aria-pressed=true]:after{transform:translateX(18px)}#topProfileDropdown.mc-chat-options-mode .mcco-palette{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}#topProfileDropdown.mc-chat-options-mode .mcco-color{display:flex;align-items:center;gap:6px;min-width:0;border:1px solid var(--border,rgba(150,190,225,.2));border-radius:9px;padding:7px 5px;background:transparent;color:inherit;font-size:11px;cursor:pointer}#topProfileDropdown.mc-chat-options-mode .mcco-color.selected{outline:2px solid var(--accent,#60a5fa);outline-offset:1px}#topProfileDropdown.mc-chat-options-mode .mcco-dot{width:17px;height:17px;flex:0 0 17px;border-radius:50%;background:var(--swatch,transparent);border:1px solid rgba(255,255,255,.35)}#topProfileDropdown.mc-chat-options-mode .mcco-live-preview{display:flex;justify-content:flex-end;padding:12px 8px;margin:9px 0 4px;border:1px solid var(--border,rgba(150,190,225,.16));border-radius:11px;background:var(--surface-secondary,rgba(255,255,255,.035))}#topProfileDropdown.mc-chat-options-mode .mcco-live-bubble{max-width:85%;padding:8px 11px;border-radius:13px;background:var(--surface-tertiary,rgba(100,140,180,.2));overflow-wrap:anywhere;font-size:13px}#topProfileDropdown.mc-chat-options-mode .mcco-save{width:100%;margin-top:8px;padding:10px;border:0;border-radius:10px;background:var(--accent,#347fae);color:white;font-weight:800;cursor:pointer}#topProfileDropdown.mc-chat-options-mode .mcco-save:disabled{opacity:.65;cursor:wait}";
  style.textContent += "#topProfileDropdown.mc-chat-options-mode{padding:0!important;border-radius:18px!important;background:var(--panel-bg,var(--card-bg,rgba(18,27,40,.97)))!important;box-shadow:0 18px 48px rgba(0,0,0,.38),inset 0 1px rgba(255,255,255,.06)!important;backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)}#topProfileDropdown.mc-chat-options-mode .notification-dropdown-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 15px 12px;border-bottom:1px solid var(--border,rgba(150,190,225,.16));background:var(--panel-bg,var(--card-bg,rgba(18,27,40,.97)))}#topProfileDropdown.mc-chat-options-mode #mccoContent{padding:12px 14px 15px}#topProfileDropdown.mc-chat-options-mode .mcco-section-label{font-size:9px;font-weight:850;letter-spacing:1.15px;opacity:.58;padding:2px 3px 8px}#topProfileDropdown.mc-chat-options-mode .mcco-menu-item{display:flex!important;align-items:center!important;gap:8px!important;width:100%!important;min-height:38px!important;height:38px!important;padding:8px 11px!important;margin:0 0 6px!important;border:1px solid var(--border,rgba(150,190,225,.14))!important;border-radius:11px!important;background:var(--surface-secondary,rgba(255,255,255,.035))!important;text-align:left!important;transition:background .15s,border-color .15s,transform .15s}#topProfileDropdown.mc-chat-options-mode .mcco-menu-item:active{transform:scale(.99)}#topProfileDropdown.mc-chat-options-mode .mcco-menu-icon{width:22px;height:22px;flex:0 0 22px;display:grid;place-items:center;border-radius:6px;background:transparent;font-size:15px}#topProfileDropdown.mc-chat-options-mode .mcco-menu-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}#topProfileDropdown.mc-chat-options-mode .mcco-menu-copy b{font-size:13px;font-weight:760;line-height:1.2}#topProfileDropdown.mc-chat-options-mode .mcco-menu-copy small{font-size:10px;line-height:1.25;opacity:.62}#topProfileDropdown.mc-chat-options-mode .mcco-chevron{font-size:20px;line-height:1;opacity:.48}#topProfileDropdown.mc-chat-options-mode .mcco-sound-row,#topProfileDropdown.mc-chat-options-mode .mcco-theme-row{padding:11px 10px;margin:0 0 6px;border:1px solid var(--border,rgba(150,190,225,.14));border-radius:12px;background:var(--surface-secondary,rgba(255,255,255,.035))}#topProfileDropdown.mc-chat-options-mode .mcco-live-preview{border-radius:13px;background:var(--surface-secondary,rgba(255,255,255,.04))}";
  document.head.appendChild(style);
 }
 panel.classList.add("mc-chat-options-mode");
 const head=document.createElement("div");head.className="notification-dropdown-head";
 const content=document.createElement("div");content.id="mccoContent";
 panel.replaceChildren(head,content);
 const restore=hide=>{panel.replaceChildren(...mcProfileDropdownOriginalNodes);panel.classList.remove("mc-chat-options-mode");document.removeEventListener("keydown",escape);document.removeEventListener("pointerdown",outside,true);if(hide)panel.classList.add("hidden");};
 const escape=e=>{if(e.key==="Escape")restore(true);};
 const outside=e=>{if(!panel.contains(e.target)&&!e.target.closest?.("#topProfile"))restore(true);};
 const setHeader=(title,back)=>{head.innerHTML=(back?'<button type="button" class="mcco-back" aria-label="Back to chat options">‹ Back</button>':'')+'<div><b>'+title+'</b></div><button type="button" class="mcco-close" aria-label="'+(back?'Back to chat options':'Close panel')+'">×</button>';head.querySelector(".mcco-close").addEventListener("click",()=>back?render("home"):restore(true));head.querySelector(".mcco-back")?.addEventListener("click",()=>render("home"));};
 const getContent=()=>content;
 const render=tab=>{
  const body=getContent();
  if(tab==="home"){
   setHeader("💬 Chat options",false);
   body.innerHTML='<button type="button" class="profile-quick-item mcco-menu-item" data-open="font-size" data-mc-feature="font_size"><span class="mcco-menu-icon">🔠</span><span class="mcco-menu-copy"><b>Font Size</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="sounds"><span class="mcco-menu-icon">🔊</span><span class="mcco-menu-copy"><b>Sounds</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="bubble"><span class="mcco-menu-icon">💬</span><span class="mcco-menu-copy"><b>Chat bubble</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="profile-border"><span class="mcco-menu-icon">🖼️</span><span class="mcco-menu-copy"><b>Profile border</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="username-studio"><span class="mcco-menu-icon">✨</span><span class="mcco-menu-copy"><b>Username studio</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="name-sticker"><span class="mcco-menu-icon">🎀</span><span class="mcco-menu-copy"><b>Animated name sticker</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="theme"><span class="mcco-menu-icon">🎨</span><span class="mcco-menu-copy"><b>Theme</b></span><span class="mcco-chevron">›</span></button><button type="button" class="profile-quick-item mcco-menu-item" data-open="customised-text"><span class="mcco-menu-icon">✏️</span><span class="mcco-menu-copy"><b>Customised text</b></span><span class="mcco-chevron">›</span></button>';
   body.querySelectorAll("[data-open]").forEach(button=>button.addEventListener("click",()=>{const destination=button.dataset.open;if(destination==="font-size"){if(!canFeature("font_size")){toast("Font Size is not available for your rank.");return;}render("font-size");return;}if(destination==="theme"){render("theme");return;}if(destination==="customised-text"){restore(true);openCustomisedText();return;}if(["profile-border","username-studio","name-sticker"].includes(destination)){restore(true);if(destination==="profile-border")openProfileEffects();else if(destination==="username-studio")openUsernameStudio();else openAnimatedNameStickers();return;}render(destination);}));
   return;
  }
  if(tab==="font-size"){
   setHeader("🔠 Font Size",true);
   let selected=Math.max(12,Math.min(32,Number(state.user?.settings?.messageFontSize)||12));
   body.innerHTML='<div class="mcco-font-size-preview" id="mccoFontSizePreview" aria-label="Font size preview">Aa</div><input class="mcco-font-size-range" id="mccoFontSizeRange" type="range" min="12" max="32" step="1" value="'+selected+'" aria-label="Font size">';
   const preview=body.querySelector("#mccoFontSizePreview"),range=body.querySelector("#mccoFontSizeRange");
   const paint=()=>{preview.style.fontSize=selected+"px";};paint();
   range.addEventListener("input",()=>{selected=Math.max(12,Math.min(32,Number(range.value)||12));paint();});
   range.addEventListener("change",async()=>{range.disabled=true;try{const result=await api("/api/profile",{method:"PUT",body:JSON.stringify({messageFontSize:selected})});if(!result?.user)throw new Error("The server did not confirm the saved font size.");state.user=result.user;for(const message of state.messages||[])if(String(message.userId)===String(state.user.id)&&!message.system&&!message.isBot&&!message.isQuizBot)message.messageFontSize=selected;refreshRoomMessageList(state.currentRoom,{force:true}).catch(()=>{});toast("Font size saved.");}catch(error){toast(error.message||"Could not save font size.");range.value=String(Number(state.user?.settings?.messageFontSize)||12);selected=Number(range.value);paint();}finally{range.disabled=false;}});
   return;
  }
  if(tab==="theme"){
   setHeader("🎨 Theme",true);
   const current=String(state.user?.settings?.theme||state.user?.theme||"obsidian").toLowerCase();
   body.innerHTML='<div class="mcco-theme-list">'+ROOM_THEMES.map(t=>'<div class="mcco-theme-row"><div class="mcco-theme-preview" style="background:'+t.palette.bg+';border-color:'+t.palette.accent+'"><span style="background:'+t.palette.bubble+'"></span><i style="background:'+t.palette.accent+'"></i></div><div class="mcco-theme-name"><b>'+t.emoji+' '+esc(t.name)+'</b><small>'+(t.id===current?'Currently selected':'')+'</small></div><button type="button" class="mcco-theme-apply" data-theme="'+t.id+'">'+(t.id===current?'✓':'Apply')+'</button></div>').join("")+'</div>';
   body.querySelectorAll("[data-theme]").forEach(button=>button.addEventListener("click",async()=>{
    const themeId=button.dataset.theme;button.disabled=true;
    try{
     const result=await api("/api/settings",{method:"PUT",body:JSON.stringify({theme:themeId})});
     state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{}),theme:themeId};state.user.theme=themeId;
     applyTheme(themeId);applyRoomTheme();
     const currentLabel=mcGetById("siteThemeCurrent");if(currentLabel)currentLabel.textContent=ROOM_THEMES.find(t=>t.id===themeId)?.name||"Obsidian";
     restore(true);toast("Your full-site theme has been saved.");
    }catch(error){toast(error.message||"Could not save site theme.");button.disabled=false;}
   }));
   return;
  }
  if(tab==="sounds"){
   setHeader("🔊 Sounds",true);
   const rows=[["chat","Chat sounds","When a message is received in the site."],["private","Private sounds","When someone sends you a private message."],["notification","Notification sounds","When a notification appears."],["username","Username sounds","When someone tags you."]];
   body.innerHTML=rows.map(([key,name,description])=>'<div class="mcco-sound-row"><div class="mcco-sound-copy"><b>'+name+'</b><small>'+description+'</small></div><button type="button" class="mcco-preview" data-preview="'+key+'">▶ Test</button><button type="button" class="mcco-toggle" data-toggle="'+key+'" aria-label="Toggle '+name+'" aria-pressed="'+(prefs[key]!==false)+'"></button></div>').join("");
   body.querySelectorAll("[data-preview]").forEach(button=>button.addEventListener("click",()=>mcPlayChatSound(button.dataset.preview)));
   body.querySelectorAll("[data-toggle]").forEach(button=>button.addEventListener("click",async()=>{const key=button.dataset.toggle;prefs[key]=!prefs[key];button.setAttribute("aria-pressed",String(prefs[key]));try{await api("/api/settings",{method:"PUT",body:JSON.stringify({chatSoundPrefs:prefs})});state.user.settings=state.user.settings||{};state.user.settings.chatSoundPrefs={...prefs};}catch(error){prefs[key]=!prefs[key];button.setAttribute("aria-pressed",String(prefs[key]));toast(error.message||"Could not save sound preference.");}}));
   return;
  }
  setHeader("💬 Chat bubble",true);
  body.innerHTML='<p class="muted" style="font-size:12px;margin:2px 0 8px">Choose the colour of messages you send. This changes only your own outgoing message bubbles.</p><div class="mcco-live-preview"><div class="mcco-live-bubble" id="mccoLiveBubble">Hey! How are you? 😊</div></div><div class="muted" style="font-size:11px;text-align:right">Live preview · Your message</div><div class="mcco-palette">'+colors.map(([name,color])=>'<button type="button" class="mcco-color'+(selected===color?" selected":"")+'" data-color="'+esc(color)+'" aria-pressed="'+(selected===color)+'"><span class="mcco-dot" style="--swatch:'+(color||"transparent")+'"></span><span>'+name+'</span></button>').join("")+'</div><button type="button" class="mcco-save" id="mccoSave">Save bubble colour</button>';
  const updatePreview=()=>{const preview=body.querySelector("#mccoLiveBubble");if(preview){preview.style.backgroundColor=selected||"";preview.style.color=selected==="#FFFFFF"?"#172033":"";}};updatePreview();
  body.querySelectorAll("[data-color]").forEach(button=>button.addEventListener("click",()=>{selected=button.dataset.color;body.querySelectorAll("[data-color]").forEach(item=>{const active=item.dataset.color===selected;item.classList.toggle("selected",active);item.setAttribute("aria-pressed",String(active));});updatePreview();}));
  body.querySelector("#mccoSave")?.addEventListener("click",async event=>{const button=event.currentTarget;button.disabled=true;button.textContent="Saving…";try{await api("/api/settings",{method:"PUT",body:JSON.stringify({bubbleColor:selected})});state.user.settings=state.user.settings||{};state.user.settings.bubbleColor=selected;refreshRoomMessageList(state.currentRoom,{force:true}).catch(()=>{});restore(true);toast("Your chat bubble colour was saved.");}catch(error){toast(error.message||"Could not save bubble colour.");button.disabled=false;button.textContent="Save bubble colour";}});
 };
 panel.classList.remove("hidden");document.addEventListener("keydown",escape);document.addEventListener("pointerdown",outside,true);render("home");
}
document.addEventListener("click",event=>{const button=event.target instanceof Element?event.target.closest("#profileMyRelationships"):null;if(!button)return;event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();mcGetById("topProfileDropdown")?.classList.add("hidden");openMyRelationships();},true);
document.addEventListener("click",event=>{const button=event.target instanceof Element?event.target.closest("#profileChatOptions"):null;if(!button)return;event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();openMcChatOptions();},true);

function openCustomisedText(){
 if(!canFeature("customised_text")){toast("Customised Text is not available for your rank.");return;}
 const presets=[["Default",""],["Cyan","#38D9FF"],["Sky Blue","#60A5FA"],["Purple","#B78AFF"],["Pink","#FF78B7"],["Rose","#FB7185"],["Red","#F87171"],["Orange","#FB923C"],["Yellow","#FACC15"],["Green","#4ADE80"],["Emerald","#34D399"],["White","#FFFFFF"]];
 const fonts=[["Default",""],["Inter","Inter,Arial,sans-serif"],["Arial","Arial,sans-serif"],["Verdana","Verdana,sans-serif"],["Georgia","Georgia,serif"],["Trebuchet MS","'Trebuchet MS',sans-serif"],["Courier New","'Courier New',monospace"]];
 const effects=[["None",""],["Neon Glow","glow"],["Shimmer","shimmer"],["Pulse","pulse"],["Rainbow","rainbow"],["Shadow Aura","shadow-aura"]];
 let selected=String(state.user?.settings?.messageTextColor||"");
 let selectedFont=String(state.user?.settings?.messageFont||"");
 let selectedEffect=String(state.user?.settings?.messageTextEffect||"");
 mcGetById("mcCustomisedTextPanel")?.remove();
 if(!mcGetById("mcCustomisedTextPanelStyles")){
  const style=document.createElement("style");style.id="mcCustomisedTextPanelStyles";
  style.textContent=[
   "#mcCustomisedTextPanel{position:fixed;z-index:1600;top:var(--mc-custom-text-top,64px);right:12px;width:min(360px,calc(100vw - 20px));max-height:min(68dvh,540px);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;padding:14px;border:1px solid var(--border,rgba(150,190,225,.25));border-radius:17px;background:var(--panel-bg,var(--card-bg,rgba(18,27,40,.97)));color:var(--text,var(--text-primary,#f3f7ff));box-shadow:0 16px 44px rgba(0,0,0,.42),inset 0 1px rgba(255,255,255,.05);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);animation:mcCustomTextIn .16s ease-out}",
   "#mcCustomisedTextPanel *{box-sizing:border-box}",
   "#mcCustomisedTextPanel .mcct-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px}",
   "#mcCustomisedTextPanel .mcct-head h2{font-size:16px;line-height:1.25;margin:0;font-weight:800}",
   "#mcCustomisedTextPanel .mcct-close{width:29px;height:29px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:9px;background:rgba(255,255,255,.06);color:inherit;font-size:18px;cursor:pointer}",
   "#mcCustomisedTextPanel .mcct-preview{min-height:48px;display:flex;align-items:center;padding:11px 12px;margin-bottom:12px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:12px;background:rgba(255,255,255,.055);font-size:15px;font-weight:650;overflow-wrap:anywhere}",
   ".mc-message-text-content[class*='mc-text-effect-']{display:inline-block;max-width:100%;}",
   ".mc-message-text-content.mc-text-effect-glow{text-shadow:0 0 5px currentColor,0 0 11px currentColor;animation:mcTextGlow 2.4s ease-in-out infinite alternate}",
   ".mc-message-text-content.mc-text-effect-shimmer{background-image:linear-gradient(100deg,currentColor 0%,currentColor 35%,#fff 50%,currentColor 65%,currentColor 100%);background-size:250% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextShimmer 2.8s linear infinite}",
   ".mc-message-text-content.mc-text-effect-pulse{animation:mcTextPulse 2.1s ease-in-out infinite}",
   ".mc-message-text-content.mc-text-effect-rainbow{background:linear-gradient(90deg,#ff5d8f,#ffc857,#5ee6a8,#59c7ff,#b58cff,#ff5d8f);background-size:300% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextRainbow 5s linear infinite}",
   ".mc-message-text-content.mc-text-effect-shadow-aura{text-shadow:0 0 4px currentColor,0 0 9px #9b5cff,0 0 17px #7c3aed;animation:mcTextAura 3s ease-in-out infinite alternate}",
   "#mcctPreview{display:inline-block;max-width:100%;}",
   "#mcctPreview.mc-text-effect-glow{text-shadow:0 0 5px currentColor,0 0 11px currentColor;animation:mcTextGlow 2.4s ease-in-out infinite alternate}",
   "#mcctPreview.mc-text-effect-shimmer{background-image:linear-gradient(100deg,currentColor 0%,currentColor 35%,#fff 50%,currentColor 65%,currentColor 100%);background-size:250% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextShimmer 2.8s linear infinite}",
   "#mcctPreview.mc-text-effect-pulse{animation:mcTextPulse 2.1s ease-in-out infinite}",
   "#mcctPreview.mc-text-effect-rainbow{background:linear-gradient(90deg,#ff5d8f,#ffc857,#5ee6a8,#59c7ff,#b58cff,#ff5d8f);background-size:300% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextRainbow 5s linear infinite}",
   "#mcctPreview.mc-text-effect-shadow-aura{text-shadow:0 0 4px currentColor,0 0 9px #9b5cff,0 0 17px #7c3aed;animation:mcTextAura 3s ease-in-out infinite alternate}",
   "@keyframes mcTextGlow{from{text-shadow:0 0 3px currentColor,0 0 7px currentColor}to{text-shadow:0 0 7px currentColor,0 0 15px currentColor}}",
   "@keyframes mcTextShimmer{from{background-position:100% 50%}to{background-position:-150% 50%}}",
   "@keyframes mcTextPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.68;transform:scale(1.035)}}",
   "@keyframes mcTextRainbow{to{background-position:300% 50%}}",
   "@keyframes mcTextAura{from{text-shadow:0 0 4px currentColor,0 0 9px #9b5cff,0 0 17px #7c3aed}to{text-shadow:0 0 8px currentColor,0 0 16px #a78bfa,0 0 24px #6d28d9}}",
   "@media(prefers-reduced-motion:reduce){#mcctPreview[class*=mc-text-effect-]{animation:none!important}}",
   "#mcCustomisedTextPanel .mcct-label{display:block;margin:11px 0 7px;font-size:12px;font-weight:750;letter-spacing:.2px}",
   "#mcCustomisedTextPanel .mcct-palette{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}",
   "#mcCustomisedTextPanel .mcct-color{position:relative;display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;min-height:34px;padding:4px;border:1px solid rgba(160,180,205,.2);border-radius:9px;background:rgba(255,255,255,.045);color:inherit;font-size:10px;cursor:pointer}",
   "#mcCustomisedTextPanel .mcct-color-dot{width:13px;height:13px;flex:none;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:var(--mcct-swatch)}",
   "#mcCustomisedTextPanel .mcct-color.selected{border-color:var(--accent,#72b6ee);box-shadow:0 0 0 1px var(--accent,#72b6ee)}",
   "#mcCustomisedTextPanel .mcct-select{width:100%;height:39px;padding:0 11px;border:1px solid var(--border,rgba(150,190,225,.24));border-radius:10px;background:rgba(255,255,255,.055);color:inherit;font:inherit;font-size:13px;outline:none}",
   "#mcCustomisedTextPanel .mcct-select option{background:#172233;color:#f3f7ff}",
   "#mcCustomisedTextPanel .mcct-save{width:100%;margin-top:13px;min-height:39px;border:0;border-radius:10px;background:var(--accent,#347fae);color:white;font-weight:800;cursor:pointer}",
   "#mcCustomisedTextPanel .mcct-save:disabled{opacity:.65;cursor:wait}",
   "@keyframes mcCustomTextIn{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:translateY(0)}}",
   "@media(max-width:480px){#mcCustomisedTextPanel{right:10px;width:min(360px,calc(100vw - 20px));max-height:62dvh}}"
  ].join("");
  document.head.appendChild(style);
 }
 const panel=document.createElement("section");panel.id="mcCustomisedTextPanel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Customised Text");
 const header=document.querySelector(".top-header");
 const positionPanel=()=>{const bottom=header?.getBoundingClientRect().bottom??56;panel.style.top=Math.max(8,bottom+7)+"px";};
 panel.innerHTML='<div class="mcct-head"><h2>🎨 Customised Text</h2><button type="button" class="mcct-close" aria-label="Close">×</button></div><div class="mcct-preview" id="mcctPreview">Hello everyone! 😹✨</div><label class="mcct-label">Message colour</label><div class="mcct-palette" id="mcctPalette"></div><label class="mcct-label" for="mcctFont">Aa Font style</label><select class="mcct-select" id="mcctFont"></select><label class="mcct-label" for="mcctEffect">✨ Message animation</label><select class="mcct-select" id="mcctEffect"></select><button type="button" class="mcct-save" id="mcctSave">Save changes</button>';
 document.body.appendChild(panel);positionPanel();
 const palette=mcGetById("mcctPalette");
 palette.innerHTML=presets.map(([name,color])=>'<button type="button" class="mcct-color'+(selected===color?' selected':'')+'" data-color="'+esc(color)+'" aria-label="'+esc(name)+'" aria-pressed="'+(selected===color)+'" title="'+esc(name)+'"><span class="mcct-color-dot" style="--mcct-swatch:'+(color||'var(--text,#fff)')+'"></span><span>'+esc(name)+'</span></button>').join("");
 const fontSelect=mcGetById("mcctFont"),effectSelect=mcGetById("mcctEffect");
 fontSelect.innerHTML=fonts.map(([name,value])=>'<option value="'+esc(value)+'">'+esc(name)+'</option>').join("");
 effectSelect.innerHTML=effects.map(([name,value])=>'<option value="'+esc(value)+'">'+esc(name)+'</option>').join("");
 fontSelect.value=selectedFont;effectSelect.value=selectedEffect;
 const updatePreview=()=>{const preview=mcGetById("mcctPreview");if(!preview)return;preview.style.color=selected||"var(--text)";preview.style.fontFamily=selectedFont||"inherit";preview.className="mcct-preview"+(selectedEffect?" mc-text-effect-"+selectedEffect:"");};
 palette.querySelectorAll("[data-color]").forEach(button=>button.addEventListener("click",()=>{selected=button.dataset.color;palette.querySelectorAll("[data-color]").forEach(item=>{const active=item.dataset.color===selected;item.classList.toggle("selected",active);item.setAttribute("aria-pressed",String(active));});updatePreview();}));
 fontSelect.addEventListener("change",()=>{selectedFont=fontSelect.value;updatePreview();});
 effectSelect.addEventListener("change",()=>{selectedEffect=effectSelect.value;updatePreview();});
 updatePreview();
 const close=()=>{window.removeEventListener("resize",positionPanel);window.removeEventListener("scroll",positionPanel,true);document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape);panel.remove();};
 const outside=event=>{if(!panel.contains(event.target)&&!event.target.closest?.("#profileCustomisedText"))close();};
 const escape=event=>{if(event.key==="Escape")close();};
 panel.querySelector(".mcct-close").addEventListener("click",close);
 document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape);
 window.addEventListener("resize",positionPanel);window.addEventListener("scroll",positionPanel,true);
 mcGetById("mcctSave")?.addEventListener("click",async event=>{
  const button=event.currentTarget;button.disabled=true;button.textContent="Saving…";
  try{
   const result=await api("/api/profile",{method:"PUT",body:JSON.stringify({messageTextColor:selected,messageFont:selectedFont,messageTextEffect:selectedEffect})});
   if(!result?.user)throw new Error("The server did not confirm the saved settings. Please try again.");
   state.user=result.user;
   for(const message of state.messages||[])if(String(message.userId)===String(state.user.id)&&!message.system&&!message.isBot&&!message.isQuizBot){message.messageTextColor=selected;message.messageFont=selectedFont;message.messageTextEffect=selectedEffect;}
   refreshRoomMessageList(state.currentRoom,{force:true}).catch(error=>console.warn("Could not refresh messages after text style save:",error?.message||error));
   updateNav();close();toast("Message text style saved.");
  }catch(error){console.error("Customised Text save failed:",error);toast(error.message||"Could not save message text style.");}
  finally{if(button.isConnected){button.disabled=false;button.textContent="Save changes";}}
 });
}
async function loadSuggestions(){
  const list=mcGetById('suggestionsList'),form=mcGetById('suggestionForm');
  if(!list||!form)return;
  const canReview=canFeature('suggestions_review'),canSubmit=canFeature('suggestions_submit'),canSetStatus=canFeature('suggestions_set_status');
  try{
    const data=await api('/api/suggestions');
    const items=data.suggestions||[];
    list.innerHTML=items.length?items.map(s=>{
      const status=String(s.status||'Pending');
      const statusClass=status==='Rejected'?'suggestion-status-rejected':status==='Feature added'?'suggestion-status-added':status==='Approved'?'suggestion-status-approved':'suggestion-status-pending';
      return '<article class="card suggestion-card"><div class="news-card-top"><div><h3>'+esc(s.category||'Suggestion')+'</h3><div class="muted">'+(canReview?'@'+esc(s.username||'Unknown')+' · ':'')+esc(fmt(s.created_at||s.createdAt))+'</div></div><span class="pill '+statusClass+'">'+esc(status)+'</span></div><p class="suggestion-description">'+esc(s.description||'')+'</p>'+(s.review_note?'<p class="muted">Developer note: '+esc(s.review_note)+'</p>':'')+(canSetStatus?'<div class="toolbar suggestion-actions"><button type="button" data-suggestion-status="Rejected" data-suggestion-id="'+esc(s.id)+'">Reject · 0 points</button><button type="button" data-suggestion-status="Feature added" data-suggestion-id="'+esc(s.id)+'">Feature added · +5 points</button><button type="button" data-suggestion-status="Approved" data-suggestion-id="'+esc(s.id)+'">Approve · +10 points</button></div>':'')+((canReview||String(s.user_id)===String(state.user?.id))?'<div class="toolbar suggestion-actions"><button type="button" class="mini danger" data-suggestion-delete="'+esc(s.id)+'">Delete suggestion</button></div>':'')+'</article>';
    }).join(''):'<div class="card"><p class="muted">'+(canReview?'No suggestions have been submitted yet.':'You have not submitted any suggestions yet.')+'</p></div>';
    form.classList.toggle('hidden',!canSubmit);
    form.onsubmit=async e=>{
      e.preventDefault();
      const category=mcGetById('suggestionCategory')?.value||'',description=(mcGetById('suggestionDescription')?.value||'').trim();
      if(!description){toast('Please describe your suggestion.');return;}
      const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
      try{await api('/api/suggestions',{method:'POST',body:JSON.stringify({category,description})});mcGetById('suggestionDescription').value='';toast('Suggestion submitted to the Developer.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not submit suggestion.');}
      finally{if(button)button.disabled=false;}
    };
    list.querySelectorAll('[data-suggestion-delete]').forEach(button=>button.onclick=async()=>{if(!confirm('Delete this suggestion permanently?'))return;button.disabled=true;try{await api('/api/suggestions/'+encodeURIComponent(button.dataset.suggestionDelete),{method:'DELETE'});toast('Suggestion deleted.');await loadSuggestions();}catch(err){toast(err.message||'Could not delete suggestion.');button.disabled=false;}});
    list.querySelectorAll('[data-suggestion-status]').forEach(button=>button.onclick=async()=>{
      button.disabled=true;
      try{await api('/api/suggestions/'+encodeURIComponent(button.dataset.suggestionId),{method:'PATCH',body:JSON.stringify({status:button.dataset.suggestionStatus})});toast(canFeature('suggestions_notify_submitter')?'Suggestion status updated and user notified.':'Suggestion status updated.');await loadSuggestions();}
      catch(err){toast(err.message||'Could not update suggestion.');}
      finally{button.disabled=false;}
    });
  }catch(e){list.innerHTML='<div class="card"><p class="error">'+esc(e.message||'Could not load suggestions.')+'</p></div>';}
}



async function loadNameStickerShop(rootId="nameStickerShop",staffTarget=null){
  const root=mcGetById(rootId);if(!root)return;
  if(!document.getElementById("mc-name-sticker-shop-style")){const style=document.createElement("style");style.id="mc-name-sticker-shop-style";style.textContent=".mc-compact-action-layer:has(#mcNameStickerShop){width:min(560px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:74dvh;overflow:hidden;overscroll-behavior:contain;padding:0 2px 5px;box-sizing:border-box;align-items:stretch;touch-action:pan-y}.mc-compact-action-layer:has(#mcNameStickerShop) .mc-compact-action-card{width:100%;max-width:100%;min-width:0;box-sizing:border-box}.mc-compact-action-layer:has(#mcNameStickerShop) #mcNameStickerShop{width:100%;min-width:0;box-sizing:border-box}.mc-compact-action-layer:has(#mcNameStickerShop) .mc-compact-action-card{padding:8px!important;border:1px solid var(--border-strong,rgba(177,194,218,.42));border-radius:12px;background:var(--panel-bg,var(--card-bg,rgba(13,20,31,.985)));box-shadow:0 8px 24px rgba(0,0,0,.32),inset 0 1px rgba(255,255,255,.055)}.mc-compact-action-layer:has(#mcNameStickerShop) .mc-compact-action-close{top:6px;right:6px;width:22px;height:22px}.mc-compact-action-layer:has(#mcNameStickerShop) #mcNameStickerShop{gap:6px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-shop-heading{padding-right:25px;font-size:12px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-tabs button{padding:5px 1px;font-size:9px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-preview{padding:6px 6px 3px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-preview-name{font-size:16px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-preview-name img{width:25px;height:25px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-card{min-height:54px;padding:4px 2px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-card img{width:24px;height:24px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-grid{gap:4px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-preview-action{display:block!important;width:100%!important;min-width:0;min-height:38px;box-sizing:border-box;padding:8px 12px;border:1px solid var(--accent-border,var(--border-strong,rgba(177,194,218,.55)))!important;border-radius:7px!important;background:var(--accent,var(--accent-2,#8d713b))!important;color:#fff!important;font-size:12px;font-weight:850;letter-spacing:.04em;text-align:center;box-shadow:0 2px 7px rgba(0,0,0,.2),inset 0 1px rgba(255,255,255,.16)}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-preview-action:disabled{opacity:1!important;filter:saturate(.85);cursor:default}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:58px;gap:5px;width:100%;max-height:247px;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:var(--accent,var(--accent-2,#9b8453)) transparent;padding:2px 3px 4px;box-sizing:border-box}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-card{min-height:48px}.mc-compact-action-layer:has(#mcNameStickerShop) .name-sticker-card img{width:22px;height:22px}.name-sticker-shop{display:flex;flex-direction:column;gap:10px;min-width:0}.name-sticker-shop-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px}.name-sticker-shop-heading span{font-size:12px;font-weight:750;color:var(--accent-2,var(--accent,#e1c16e))}.name-sticker-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:3px;border:1px solid var(--border,rgba(160,190,225,.2));border-radius:10px;background:rgba(255,255,255,.035)}.name-sticker-tabs button{min-width:0;padding:7px 2px;border:0;border-radius:7px;background:transparent;color:var(--muted,#aab6c7);font-size:10px;font-weight:700;white-space:nowrap}.name-sticker-tabs button.active{background:var(--accent,var(--accent-2,#8d713b));color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.16)}.name-sticker-preview{display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 8px 4px;border:1px solid var(--border,rgba(160,190,225,.18));border-radius:11px;background:rgba(255,255,255,.035)}.name-sticker-preview-name{display:flex;align-items:center;justify-content:center;gap:5px;font-size:19px;font-weight:800}.name-sticker-preview-name img{width:30px;height:30px;object-fit:contain}.name-sticker-preview-handle{font-size:10px;color:var(--muted,#aab6c7)}.name-sticker-preview-action{width:100%;min-height:33px;padding:7px 12px;border:1px solid var(--accent-border,var(--border,rgba(160,190,225,.25)));border-radius:9px;background:var(--accent,var(--accent-2,#8d713b));color:#fff;font-size:11px;font-weight:800;letter-spacing:.04em}.name-sticker-preview-action:disabled{opacity:.78;cursor:default}.name-sticker-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.name-sticker-card{display:flex;min-width:0;min-height:66px;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px 3px;border:1px solid var(--border,rgba(160,190,225,.16));border-radius:9px;background:rgba(255,255,255,.035);color:inherit}.name-sticker-card.selected{border-color:var(--accent,var(--accent-2,#8d713b));background:var(--accent-soft,rgba(180,150,85,.12));box-shadow:inset 0 0 0 1px var(--accent,var(--accent-2,#8d713b))}.name-sticker-card img{width:28px;height:28px;object-fit:contain}.name-sticker-card span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:9px;font-weight:650}.name-sticker-more{width:100%;min-height:30px;padding:5px 8px;font-size:11px}";document.head.appendChild(style);}
  let data;try{data=await (staffTarget?api("/api/staff/user/"+encodeURIComponent(staffTarget.id??staffTarget.userId??staffTarget._id)+"/name-stickers"):api("/api/name-stickers"));}catch(e){root.innerHTML="<div class=\"name-sticker-shop-error\">Sticker shop unavailable.</div>";return;}
  const catalog=data.catalog||[],owned=new Set(data.owned||[]);let equipped=data.equipped||"";const user=staffTarget||state.user||{};
  let selected=equipped||catalog[0]?.id||"",tab="all";
  const labels={"1f600":"Grin","1f602":"Laugh","1f60d":"Heart Eyes","1f618":"Kiss","1f44d":"Thumbs Up","1f64f":"Pray","1f389":"Party","1f525":"Fire","1f496":"Sparkling Heart","1f680":"Rocket","1f431":"Cat","1f415":"Dog","1f984":"Unicorn","1f47b":"Ghost","1f480":"Skull","1f923":"Rolling Laugh","1f62d":"Crying","1f621":"Angry","1f914":"Thinking","1f929":"Star Eyes","1f970":"Smiling Heart","1f979":"Pleading","1f61c":"Tongue","1f92a":"Zany","1f643":"Upside Down","1f62e":"Surprised","1f631":"Scream","1f633":"Blushing","1f622":"Sad","1f62b":"Tired","1f634":"Sleepy","1f60e":"Cool","1f60f":"Smirk","1f917":"Hug","1f92b":"Shush","1f92c":"Cursing","1f92d":"Peek","1f440":"Eyes","1f44f":"Clap","1f4aa":"Strong","1f3c6":"Trophy","1f38a":"Confetti","1f381":"Gift","1f47e":"Alien","1f916":"Robot","1f47d":"UFO","1f43b":"Bear","1f43c":"Panda","1f98a":"Fox","1f436":"Dog Face","1f437":"Pig","1f438":"Frog","1f435":"Monkey","1f412":"Monkey","1f427":"Penguin","1f426":"Bird","1f414":"Chicken","1f989":"Owl","1f98b":"Butterfly","1f40d":"Snake","1f422":"Turtle","1f419":"Octopus","1f41a":"Shell","1f420":"Fish","1f433":"Whale","1f42c":"Dolphin","1f988":"Shark","1f99a":"Peacock","1f9a9":"Flamingo","1f98c":"Deer","1f99d":"Orangutan","1f43e":"Paw","1f33a":"Flower","1f338":"Cherry Blossom","1f339":"Rose","1f340":"Clover","1f344":"Mushroom","1f34a":"Orange","1f353":"Strawberry","1f355":"Pizza","1f354":"Burger","1f36d":"Lollipop","1f369":"Donut","1f370":"Cake","1f382":"Birthday Cake","1f37c":"Baby Bottle","1f95c":"Peanuts","1f9cb":"Bubble Tea","1f4a5":"Boom","1f4ab":"Dizzy","1f4a8":"Dash","1f31f":"Star","1f308":"Rainbow","1f30a":"Wave","1f319":"Moon","1f4a1":"Light Bulb","1f3b5":"Music","1f3b6":"Notes","1f3b8":"Guitar","1f3ae":"Game","1f3af":"Target","1f6a8":"Siren","1f48c":"Love Letter","1f48b":"Kiss","1f49d":"Heart","1f49e":"Heart","1f49f":"Heart","1f4af":"100","1f4ac":"Speech","1f4ad":"Thought"};
  const name=id=>labels[id]||("Sticker "+(catalog.findIndex(x=>x.id===id)+1));
  const url=id=>"https://fonts.gstatic.com/s/e/notoemoji/latest/"+id+"/512.webp";
  const renderPreview=()=>{return '<div class="name-sticker-preview"><div class="name-sticker-preview-name">'+esc(user.displayName||user.username||"Maleficent")+' <img src="'+url(selected)+'" alt="" loading="lazy" decoding="async" width="36" height="36"></div><div class="name-sticker-preview-handle">@'+esc(user.username||"username")+'</div></div>';};
  const renderCards=()=>{const full=tab==="owned"?catalog.filter(x=>owned.has(x.id)):tab==="equipped"?catalog.filter(x=>x.id===equipped):tab==="featured"?catalog.slice(0,24):catalog;const items=full;return items.map(item=>'<button type="button" class="name-sticker-card '+(selected===item.id?"selected":"")+'" data-name-sticker-select="'+item.id+'"><img src="'+url(item.id)+'" alt="" loading="lazy" decoding="async" width="32" height="32"><span>'+esc(name(item.id))+'</span></button>').join("")||'<div class="name-sticker-empty">No stickers here yet.</div>';};
  const draw=()=>{root.innerHTML='<div class="name-sticker-shop-heading"><strong>✨ Animated Name Stickers</strong><span>'+(staffTarget?("🎀 "+owned.size+" owned"):"💎 "+Number(state.user?.diamonds||data.diamonds||0).toLocaleString())+'</span></div><div class="name-sticker-tabs" role="tablist">'+["all","owned","equipped"].map(t=>'<button type="button" role="tab" aria-selected="'+(tab===t)+'" data-name-sticker-tab="'+t+'" class="'+(tab===t?"active":"")+'">'+({all:"All",owned:"Owned",equipped:"Equipped"}[t])+'</button>').join("")+'</div>'+renderPreview()+'<div class="name-sticker-action-slot"><button type="button" class="name-sticker-preview-action">'+(staffTarget?(equipped===selected?"REMOVE":"APPLY"):(equipped===selected?"UNEQUIP":owned.has(selected)?"EQUIP":"BUY"))+'</button></div><div class="name-sticker-grid">'+renderCards()+'</div>';
    root.querySelectorAll("[data-name-sticker-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.nameStickerTab;draw();});
    root.querySelectorAll("[data-name-sticker-select]").forEach(b=>b.onclick=()=>{selected=b.dataset.nameStickerSelect;draw();});
    const action=root.querySelector(".name-sticker-preview-action");if(action)action.onclick=async()=>{if(action.disabled)return;action.disabled=true;try{if(staffTarget){const stickerId=equipped===selected?null:selected;const result=await api("/api/staff/user/"+encodeURIComponent(staffTarget.id??staffTarget.userId??staffTarget._id)+"/name-stickers",{method:"POST",body:JSON.stringify({stickerId})});if(!result||result.ok!==true)throw new Error("Server did not confirm the sticker change.");equipped=result.equipped||"";staffTarget.nameSticker=equipped;staffTarget.equippedNameSticker=equipped;staffTarget.equipped_name_sticker=equipped;toast(equipped?"Sticker changed for @"+(staffTarget.username||"user")+".":"Sticker removed from @"+(staffTarget.username||"user")+".");closeModal();await renderOnline(onlinePanelTab);if(state.view==="profile")await loadProfile(state.user);return;}if(owned.has(selected)){if(equipped===selected){const result=await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:null})});if(result?.equipped)throw new Error("Server did not confirm the sticker was removed. Please retry.");equipped="";state.user.nameSticker="";state.user.equippedNameSticker="";state.user.equipped_name_sticker="";toast("Sticker removed.");}else{const result=await api("/api/name-stickers/equip",{method:"POST",body:JSON.stringify({stickerId:selected})});if(result.equipped!==selected)throw new Error("Server did not confirm the equipped sticker. Please retry.");equipped=selected;state.user.nameSticker=equipped;state.user.equippedNameSticker=equipped;toast("Sticker equipped!");}}else{const result=await api("/api/name-stickers/buy",{method:"POST",body:JSON.stringify({stickerId:selected})});owned.add(selected);state.user.diamonds=Number(result.diamonds);toast("Sticker purchased!");}draw();updateNav();}catch(e){toast(e.message);}finally{action.disabled=false;}};
  };draw();
}async function openStaffNameStickerManager(targetUser){
  const targetId=targetUser?.id??targetUser?.userId??targetUser?._id;
   if(!targetUser||!targetId||!canFeature("manage_name_stickers")||!canAccessStaffTarget(targetUser)){toast("No permission to manage this sticker.");return;}
  const profileOpen=!!(mcGetById("modal")&&!mcGetById("modal").classList.contains("hidden")&&mcGetById("modal").classList.contains("profile-open"));showCompactActionPanel('<section id="mcNameStickerShop" class="name-sticker-shop panel"></section>',profileOpen);
  loadNameStickerShop("mcNameStickerShop",targetUser);
}



function openUsernameStudio(targetUser=null){
 const self=!targetUser,target=self?(state.user||{}):targetUser,st=target?.settings||{};
 let color=st.usernameColor||target?.profileColor||"#b56cff",effect=st.usernameColorEffect||"none",strength=Number(st.usernameColorIntensity||65),speed=Number(st.usernameColorSpeed||50),selected=st.usernameDecorationEffect||"";
 const colors=["#ff69b4","#b56cff","#55dcff","#b8f2ff","#ffd166","#55e6a5","#ff5c70","#65a9ff","#ff9d4d","#ffffff","#d2b4ff","#ff3cac"];
 const effects={none:"◯ None",glow:"✨ Soft Glow",pulse:"💓 Pulse",rainbow:"🌈 Rainbow",shimmer:"💫 Shimmer",sparkle:"✧ Sparkle",stardust:"🌌 Stardust",electric:"⚡ Electric",fire:"🔥 Flame Aura",frost:"❄ Frost Aura",heartbeat:"💗 Heartbeat",orbit:"🪐 Orbit Glow",glitch:"👾 Glitch",aurora:"🌈 Aurora Flow",gold:"👑 Golden Shine",shadow:"🌑 Shadow Aura"};
 const profileOpen=!!(mcGetById("modal")&&!mcGetById("modal").classList.contains("hidden")&&mcGetById("modal").classList.contains("profile-open"));
 if(!document.getElementById("mc-username-studio-style")){
  const style=document.createElement("style");style.id="mc-username-studio-style";
  style.textContent=[
   "#mcCompactActionPanel.mc-username-studio-layer{width:min(560px,calc(100vw - 24px));max-height:min(76dvh,620px);overflow:hidden;pointer-events:none}",
   "#mcCompactActionPanel.mc-username-studio-layer .mc-compact-action-card{display:flex;flex-direction:column;gap:9px;max-height:min(76dvh,620px);overflow:hidden;padding:12px}",
   ".mc-username-studio{display:flex;flex-direction:column;gap:9px;min-height:0;overflow:hidden}",
   ".mc-username-studio h2{margin:0!important;font-size:15px!important;padding-right:26px}",
   ".mc-username-studio .mc-studio-preview{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:58px;padding:8px 10px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:10px;background:var(--surface-2,rgba(255,255,255,.045))}",
   ".mc-username-studio .mc-studio-preview small{font-size:9px;letter-spacing:.08em;color:var(--muted,#9aa8ba)}",
   ".mc-username-studio .mc-studio-preview strong{font-size:20px;line-height:1.2;font-weight:850}",
   ".mc-username-studio .mc-studio-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}",
   ".mc-username-studio .mc-studio-tabs button{min-width:0;min-height:34px;padding:6px 4px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:9px;background:rgba(255,255,255,.035);color:inherit;font-size:11px;font-weight:750;cursor:pointer}",
   ".mc-username-studio .mc-studio-tabs button.active{background:var(--accent-soft,rgba(120,160,220,.18));border-color:var(--accent,var(--primary,#8ba9d8))}",
   ".mc-username-studio .mc-studio-tab-panel{min-height:0;max-height:210px;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:1px 2px 4px}",
   ".mc-username-studio .mc-studio-tab-panel h3{font-size:11px;margin:2px 0 8px;font-weight:750}",
   ".mc-username-studio .mc-color-palette{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;padding:5px 2px}",
   ".mc-username-studio .mc-color-dot{display:grid;place-items:center;width:100%;aspect-ratio:1;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:50%;background:transparent;padding:4px;cursor:pointer}",
   ".mc-username-studio .mc-color-dot.active{outline:2px solid var(--accent,#8ba9d8);outline-offset:2px}",
   ".mc-username-studio .mc-color-swatch{display:block;width:100%;height:100%;border-radius:50%}",
   ".mc-username-studio .mc-custom-color{display:flex!important;align-items:center;justify-content:space-between;gap:10px;margin:7px 0 0!important;font-size:11px!important}",
   ".mc-username-studio .mc-custom-color input{width:42px!important;min-width:42px;height:30px;min-height:30px!important;margin:0!important;padding:2px!important}",
   ".mc-username-studio .mc-color-effects{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}",
   ".mc-username-studio .mc-color-effect{min-width:0;min-height:31px;padding:5px 4px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:8px;background:rgba(255,255,255,.035);color:inherit;font-size:10px;line-height:1.2;cursor:pointer;overflow-wrap:anywhere}",
   ".mc-username-studio .mc-color-effect.active{border-color:var(--accent,var(--primary,#8ba9d8));background:var(--accent-soft,rgba(120,160,220,.18))}",
   ".mc-username-studio .mc-studio-style-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}",
   ".mc-username-studio .mc-studio-style{min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:8px;background:rgba(255,255,255,.035);text-align:center}",
   ".mc-username-studio .mc-studio-style.selected{border-color:var(--accent,var(--primary,#8ba9d8));background:var(--accent-soft,rgba(120,160,220,.18))}",
   ".mc-username-studio .mc-studio-style-preview{width:100%;min-height:27px;display:grid;place-items:center;border-radius:5px;font-size:12px;font-weight:800;overflow:hidden}",
   ".mc-username-studio .mc-studio-style b{font-size:10px;line-height:1.2}",
   ".mc-username-studio .mc-studio-style .mc-studio-select{min-height:24px;padding:3px 7px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:6px;background:rgba(255,255,255,.06);color:inherit;font-size:9px;line-height:1.1}",
   ".mc-username-studio .mc-studio-footer{display:flex;justify-content:flex-end;padding-top:2px;border-top:1px solid var(--border,rgba(255,255,255,.1))}",
   ".mc-username-studio .mc-studio-footer button{min-height:34px;padding:7px 16px;border-radius:9px;font-size:11px}",
   "@media(max-width:600px){#mcCompactActionPanel.mc-username-studio-layer{width:calc(100vw - 20px);max-height:calc(76dvh)}#mcCompactActionPanel.mc-username-studio-layer .mc-compact-action-card{max-height:76dvh}.mc-username-studio .mc-studio-tab-panel{max-height:190px}}"
  ].join("");
  document.head.appendChild(style);
 }
 const layer=showCompactActionPanel('<section class="mc-username-studio"><h2>✨ Username Studio'+(!self?' · @'+esc(target.username||'member'):'')+'</h2><div class="mc-studio-preview"><small>LIVE PREVIEW</small><strong id="mcStudioSample">'+esc(target?.displayName||target?.username||"Your name")+'</strong></div><div class="mc-studio-tabs" role="tablist"><button class="active" data-tab="colors" role="tab" aria-selected="true">🎨 Color</button><button data-tab="effects" role="tab" aria-selected="false">✨ Effects</button><button data-tab="decorations" role="tab" aria-selected="false">🪽 Decorations</button></div><div class="mc-studio-tab-panel" id="mcStudioTabPanel"></div><footer class="mc-studio-footer"><button type="button" class="primary" id="mcStudioSave">Save Style</button></footer></section>',profileOpen);
 layer.classList.add("mc-username-studio-layer");
 const panel=mcGetById("mcStudioTabPanel");
 const sampleName=esc(target?.displayName||target?.username||"Your name");
 const effectButtons=Object.entries(effects).map(([id,label])=>'<button type="button" class="mc-color-effect'+(effect===id?' active':'')+'" data-effect="'+id+'">'+label+'</button>').join("");
 const colorButtons=colors.map(c=>'<button type="button" class="mc-color-dot'+(color===c?' active':'')+'" data-color="'+c+'" aria-label="'+c+'" title="'+c+'" aria-pressed="'+(color===c)+'"><span class="mc-color-swatch" style="background-color:'+c+' !important"></span></button>').join("");
 const styles=MC_USERNAME_EFFECTS.map(x=>'<article class="mc-studio-style'+(selected===x.id?' selected':'')+'" data-style="'+x.id+'"><div class="mc-studio-style-preview" style="color:'+x.color+';background:'+x.bg+'">'+esc(x.preview)+'</div><b>'+esc(x.name)+'</b><button type="button" class="mc-studio-select">'+(selected===x.id?'✓ Selected':'Select')+'</button></article>').join("");
 function preview(){
  const sample=layer.querySelector("#mcStudioSample");if(!sample)return;
  sample.classList.add("mc-name-color-target","mc-username-effect-target");
  sample.dataset.username="__mc_username_preview__";sample.dataset.userId="__mc_username_preview__";
  sample.dataset.nameColor=color;sample.dataset.mcEffect=selected;sample.dataset.decorationEffect=selected;
  sample.dataset.nameAnimation=effect;sample.dataset.colorEffect=effect;
  sample.style.setProperty("--mc-color",color);sample.style.setProperty("--mc-strength",strength/100);sample.style.setProperty("--mc-speed",speed/100);
  sample.style.setProperty("color",color);sample.style.removeProperty("background-image");sample.style.removeProperty("background-clip");sample.style.removeProperty("-webkit-background-clip");
  if(effect==="rainbow"||effect==="shimmer"||effect==="gold")sample.style.removeProperty("color");
 }
 function showTab(tab){
  layer.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));});
  if(tab==="colors"){
   panel.innerHTML='<h3>Choose a username color</h3><div class="mc-color-palette">'+colorButtons+'</div><label class="mc-custom-color">Custom color <input id="mcStudioCustom" type="color" value="'+color+'"></label>';
   panel.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{color=b.dataset.color;panel.querySelectorAll("[data-color]").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-pressed",String(x===b));});panel.querySelector("#mcStudioCustom").value=color;preview();});
   panel.querySelector("#mcStudioCustom").oninput=e=>{color=e.target.value;panel.querySelectorAll("[data-color]").forEach(x=>{x.classList.toggle("active",x.dataset.color===color);x.setAttribute("aria-pressed",String(x.dataset.color===color));});preview();};
  }else if(tab==="effects"){
   panel.innerHTML='<h3>Choose one animation</h3><div class="mc-color-effects">'+effectButtons+'</div>';
   panel.querySelectorAll("[data-effect]").forEach(b=>b.onclick=()=>{effect=b.dataset.effect;panel.querySelectorAll("[data-effect]").forEach(x=>x.classList.toggle("active",x===b));preview();});
  }else{
   panel.innerHTML='<h3>Choose a decoration</h3><div class="mc-studio-style-grid">'+styles+'</div>';
   panel.querySelectorAll("[data-style]").forEach(card=>card.querySelector("button").onclick=()=>{selected=card.dataset.style;panel.querySelectorAll("[data-style]").forEach(x=>{x.classList.toggle("selected",x.dataset.style===selected);x.querySelector("button").textContent=x.dataset.style===selected?"✓ Selected":"Select";});preview();});
  }
  preview();panel.scrollTop=0;
 }
 layer.querySelectorAll(".mc-studio-tabs [data-tab]").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
 showTab("colors");
 layer.querySelector("#mcStudioSave").onclick=async function(){
  this.disabled=true;
  try{
   const payload={usernameColor:color,profileColor:color,usernameColorGradient:"",usernameColorEffect:effect,usernameColorIntensity:strength,usernameColorSpeed:speed,usernameDecorationEffect:selected};
   const r=self?await api("/api/settings",{method:"PUT",body:JSON.stringify(payload)}):await api("/api/staff/user/"+encodeURIComponent(target.id)+"/username-style",{method:"PATCH",body:JSON.stringify(payload)});
   if(self){state.user.settings={...(state.user.settings||{}),...(r.settings||{}),...payload};state.user.profileColor=color;mcApplyUsernameEffect(selected);applyUsernameColor();}
   else Object.assign(target,r.user||{});
   closeCompactActionPanel();
   if(!self)await openUser(target.id);
   toast(self?"Username style saved!":"Username style saved for @"+target.username+"!");
  }catch(e){toast(e.message||"Couldn't save style.");this.disabled=false;}
 };
}
function applyUsernameColor(root=document){const st=state.user?.settings||{},color=st.usernameColor||state.user?.profileColor||"#b56cff",own=String(state.user?.username||"").trim().toLowerCase(),ownId=String(state.user?.id||"");const targets=[];if(root?.matches?.(".mc-name-color-target"))targets.push(root);root?.querySelectorAll?.(".mc-name-color-target").forEach(el=>targets.push(el));targets.forEach(el=>{const isOwn=(ownId&&String(el.dataset.userId||"")===ownId)||(own&&String(el.dataset.username||"").trim().toLowerCase()===own);const c=isOwn?color:(el.dataset.nameColor||""),fx=isOwn?(st.usernameColorEffect||"none"):(el.dataset.nameAnimation||"none");el.style.removeProperty("background-image");el.style.removeProperty("background-clip");el.style.removeProperty("-webkit-background-clip");if(c&&fx!=="rainbow"&&fx!=="shimmer")el.style.setProperty("color",c,"important");else el.style.removeProperty("color");el.style.setProperty("--mc-color",c||color);el.style.setProperty("--mc-strength",Number(st.usernameColorIntensity||65)/100);el.style.setProperty("--mc-speed",Number(st.usernameColorSpeed||50)/100);el.dataset.colorEffect=fx;el.dataset.nameAnimation=fx;if(isOwn){delete el.dataset.nameGradient;el.dataset.mcEffect=mcUsernameEffectSaved()||"";}});}
document.addEventListener("DOMContentLoaded",()=>mcApplyUsernameEffect(mcUsernameEffectSaved()));

function closeModal() {
  if(document.getElementById("mcCompactActionPanel")){closeCompactActionPanel();return;}
  const dmLayer=mcGetById("modal")?.querySelector(".modal-card > .dm-panel-layer");
  if(dmLayer?.classList.contains("is-open")){
    stopModalMedia(dmLayer);
    dmLayer.classList.remove("is-open");
    dmLayer.setAttribute("aria-hidden","true");
    restoreDMOverlayElement();
    dmLayer.replaceChildren();
    return;
  }
  if(activeWarningNotificationId)return;
  const overlay=mcGetById("modal");
  const body=mcGetById("modalBody");
  if(!overlay)return;
  stopModalMedia(body);
  if(modalHistory.length&&body){
    const previousNodes=modalHistory.pop();
    body.replaceChildren(...previousNodes);
    const floatingProfileEditor=document.getElementById("mcProfileEditFloatingPanel");
    if(floatingProfileEditor)floatingProfileEditor.style.zIndex="999999";
    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden","false");
    return;
  }
  const closingContent=body?.firstElementChild||null;
  overlay.classList.remove("warning-modal","profile-open");
  overlay.classList.add("hidden");
  overlay.setAttribute("aria-hidden","true");
  requestAnimationFrame(()=>{
    if(overlay.classList.contains("hidden")&&body&&body.firstElementChild===closingContent){
      body.replaceChildren();
      modalHistory.length=0;
    }
  });
}



function modal(html) {
  if(activeWarningNotificationId&&!renderingPersistentWarning)return;
  if(openDMOverlayLayer(html))return;
  // These account tools share the compact floating-panel treatment used by Grant Rank.
  // Keep the chat visible instead of opening the full-screen modal backdrop.
  const compactTemplate=document.createElement("template");
  compactTemplate.innerHTML=String(html||"");
  const compactTitle=String(compactTemplate.content.querySelector("h2")?.textContent||"").toLowerCase().replace(/[^a-z]+/g," ").trim();
  const compactAccountTitles=["profile music","blocked users","edit relationship","edit password","change password","edit name","edit info","edit email","pinned messages","privacy control","name history","account details","view account","private message evidence","send a gift"];
  if(compactTemplate.content.querySelector(".mcuc-compact,.avatar-crop-editor,.mc-reaction-users")||compactAccountTitles.some(title=>compactTitle.includes(title))){
    const profileOverlay=mcGetById("modal");
    const preserveProfile=!!(profileOverlay&&!profileOverlay.classList.contains("hidden")&&profileOverlay.classList.contains("profile-open"));
    showCompactActionPanel(html,preserveProfile);
    return;
  }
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
  const accountEditTitle=String(body.querySelector("h2")?.textContent||"").toLowerCase().replace(/[^a-z]+/g," ").trim();
  overlay.classList.toggle("account-edit-panel",["edit name","change password","edit password","edit email","edit relationship"].some(title=>accountEditTitle.includes(title)));
  const isDailyRewards=!!body.querySelector(".mc-daily-rewards");
  overlay.classList.toggle("daily-rewards-open",isDailyRewards);
  if(isDailyRewards&&!overlay.dataset.dailyBackdropDismissBound){
    overlay.dataset.dailyBackdropDismissBound="1";
    const dismissDailyRewards=event=>{
      if(event.target!==overlay||!overlay.classList.contains("daily-rewards-open"))return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      // Daily rewards is a standalone floating panel, not a nested modal.
      // Clear its content directly so stale modal-history nodes cannot reopen
      // or trap the page when the transparent backdrop is tapped.
      const body=mcGetById("modalBody");
      stopModalMedia(body);
      modalHistory.length=0;
      overlay.classList.remove("daily-rewards-open","account-edit-panel","profile-open","warning-modal");
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden","true");
      if(body)body.replaceChildren();
    };
    overlay.addEventListener("pointerdown",dismissDailyRewards,true);
    overlay.addEventListener("click",dismissDailyRewards,true);
  }
  overlay.classList.toggle("profile-open",!!body.querySelector(".profile-modal"));
  // Keep shortcut dialogs self-contained: remove legacy navigation actions if an
  // older template or extension injects them into these compact summaries.
  const shortcutRoot=body.querySelector(".profile-level-info, .profile-wallet-shortcut");
  if(shortcutRoot){
    const forbiddenLabels=shortcutRoot.matches(".profile-level-info")?["view leaderboard"]:["open full wallet"];
    shortcutRoot.querySelectorAll("button,a").forEach(control=>{
      const label=String(control.textContent||control.getAttribute("aria-label")||control.title||"").trim().toLowerCase();
      if(forbiddenLabels.some(forbidden=>label===forbidden||label.includes(forbidden)))control.remove();
    });
  }
  // Public profiles dismiss from the backdrop; no close button is shown
  // inside the profile itself. Clicks inside the profile remain untouched.
  if(body.querySelector(".profile-modal")&&!overlay.dataset.profileBackdropDismissBound){
    overlay.dataset.profileBackdropDismissBound="1";
    overlay.addEventListener("click",event=>{
      if(event.target===overlay&&overlay.querySelector("#modalBody .profile-modal"))closeModal();
    });
  }
  if(!body.querySelector(".profile-modal")&&!body.querySelector(".quick-user-card")&&!body.querySelector(".dm-chat-header")&&!body.querySelector(".doodle-modal")&&!body.querySelector(".mc-profile-border-shop")) addProfileEditPanelClose();
  overlay.classList.remove("hidden");
  overlay.setAttribute("aria-hidden","false");
}

function nameStickerAccessory(user){const sticker=String(user?.nameSticker||"").replace(/[^a-f0-9]/gi,"");return sticker?'<img class="mc-name-sticker-accessory" width="20" height="20" style="width:20px!important;height:20px!important;min-width:20px!important;max-width:20px!important;min-height:20px!important;max-height:20px!important;object-fit:contain!important;display:inline-block!important;flex:0 0 20px!important;vertical-align:middle!important" src="https://fonts.gstatic.com/s/e/notoemoji/latest/'+sticker+'/512.webp" alt="" title="Equipped name sticker" loading="lazy" decoding="async">':"";}
function nameStickerAccessoryForMessage(message){const sticker=message?.nameSticker||mcCachedOnlineUserById(message?.userId)?.nameSticker||"";return nameStickerAccessory({nameSticker:sticker});}
function avatar(u, cls = "avatar") {
  const name = u?.displayName || u?.username || "?";
  const initial = u?.isAuroraBot?"🤖":esc(name.slice(0, 1).toUpperCase());
  const src = String(u?.avatar || "").trim();
  const cachedUser=(u?.id!=null?mcCachedOnlineUserById(u.id):null)||(String(u?.id)===String(state.user?.id)?state.user:null)||{};
  const savedBorderId=(u?.isBotBot||u?.anonymous)?"default":String(u?.profileBorderId||u?.profile_data?.profileBorderId||cachedUser.profileBorderId||cachedUser.profile_data?.profileBorderId||"default").replace(/[^a-z0-9-]/gi,"");
  const borderId=/^ring-/.test(savedBorderId)?"default":savedBorderId;
  const borderClass=borderId&&borderId!=="default"?" mc-profile-border-"+borderId:"";
  const image=src
    ? `<img src="${esc(src)}" alt="" loading="${/(top-avatar|dm-peer-avatar|message-avatar)/.test(cls)?"eager":"lazy"}" decoding="async" fetchpriority="${/(top-avatar|dm-peer-avatar)/.test(cls)?"high":"auto"}" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('avatar-image-failed');this.previousElementSibling.textContent='${initial}'">`
    : "";
  return `<div class="${cls}${borderClass}" data-user-id="${esc(u?.id||"")}">${src?image:initial}</div>`;
}
function canAccessStaffTarget(user){
  if(!state.user||!user||String(state.user.id)===String(user.id))return false;
  const knownRank=value=>{
    const raw=String(value??"").trim().toUpperCase().replace(/[\s-]+/g,"_");
    return Object.prototype.hasOwnProperty.call(rankSystem.aliases,raw)||Object.prototype.hasOwnProperty.call(rankSystem.order,raw);
  };
  if(!knownRank(state.user.rank)||!knownRank(user.rank))return false;
  const actorRank=rankSystem.normalize(state.user.rank),targetRank=rankSystem.normalize(user.rank);
  if(targetRank==="DEVELOPER"||user.username==="Maleficent")return false;
  return (rankOrder[targetRank]??999)<(rankOrder[actorRank]??-1);
}
function canFeature(key){
  if(!state.user)return false;
  const rawRank=String(state.user.rank??"").trim().toUpperCase().replace(/[\s-]+/g,"_");
  if(!Object.prototype.hasOwnProperty.call(rankSystem.aliases,rawRank)&&!Object.prototype.hasOwnProperty.call(rankSystem.order,rawRank))return false;
  const currentRank=rankSystem.normalize(rawRank);
  const roomRole=String(state.currentRoomRole||"USER").toUpperCase();
  const hasRoomRankGrant=featureKey=>Array.isArray(state.featureGrants?.[featureKey])&&state.featureGrants[featureKey].map(x=>rankSystem.normalize(x)).includes(currentRank);
  const roomOwnedFeature={
    edit_room:["ROOM_OWNER","ROOM_ADMIN"].includes(roomRole)&&hasRoomRankGrant("room_edit_own"),
    edit_rooms:roomRole==="ROOM_OWNER"&&hasRoomRankGrant("room_edit_own"),
    delete_room:roomRole==="ROOM_OWNER"&&hasRoomRankGrant("room_edit_own"),
    delete_rooms:roomRole==="ROOM_OWNER"&&hasRoomRankGrant("room_edit_own"),
    clear_room:roomRole==="ROOM_OWNER"&&hasRoomRankGrant("room_clear_own"),
    delete_message:roomRole==="ROOM_OWNER"&&hasRoomRankGrant("room_delete_messages")
  };
  if(roomOwnedFeature[key])return true;
  const grantAliases={publish_news:"news_posting",create_room:"create_rooms",edit_room:"edit_rooms",delete_room:"delete_rooms",manage_filters:"manage_filter_words",staff_dashboard_access:"view_staff_dashboard",moderate_users:"moderate_users"};
  const grantKey=grantAliases[String(key||"").toLowerCase()]||key;
  const grantedRanks=state.featureGrants?.[grantKey]||state.featureGrants?.[key];
  return Array.isArray(grantedRanks)&&grantedRanks.map(x=>rankSystem.normalize(x)).includes(currentRank);
}
// Backwards-compatible public name used by legacy inline UI handlers.
// Keep it delegated to the same central rank-grant policy.
window.hasFeatureGrant = function(featureKey){ return canFeature(featureKey); };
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

    state.featureGrants = {};
    try {
      const boot = await api("/api/bootstrap");
      state.user = boot.user || result.user;

      state.settings = boot.settings || {};
      state.featureGrants = boot.settings?.feature_grants || {};
          } catch (bootstrapError) {
      console.warn("Login succeeded but bootstrap failed; continuing with the authenticated user.", bootstrapError);
    }
    applyFeatureVisibility();

    await startAuthenticatedAppSafely();
  } catch (error) {
    mcGetById("authMsg").textContent = error.message;
    if(/you have been banned/i.test(String(error.message||""))){showBanLock(error.reason||String(error.message).replace(/^.*you have been banned\s*/i,"").replace(/^[:.\-]\s*/,"")||"Community rules");}
    else if(/you have been kicked/i.test(String(error.message||"")) && error.kickedUntil){showKickLock(error.kickedUntil,error.reason||"Community rules");}
  }
};

// Mark the bundle ready only after the login handler has been registered.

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

const MC_STICKER_PACK_WEBP={
 "chibi-common":["1f600","1f602","1f60d","1f618","1f44d","1f64f","1f389","1f525","1f496","1f680","1f431","1f415","1f984","1f47b","1f480","1f923"],
 "sweet-rare":["1f622","1f62b","1f634","1f60e","1f60f","1f917","1f92b","1f92c","1f92d","1f440","1f44f","1f4aa","1f3c6","1f38a","1f381","1f47e"],
 "magic-epic":["1f414","1f989","1f98b","1f40d","1f422","1f419","1f41a","1f420","1f433","1f42c","1f988","1f99a","1f9a9","1f98c","1f99d","1f43e"],
 "royal-legendary":["1f370","1f382","1f37c","1f95c","1f9cb","1f4a5","1f4ab","1f4a8","1f31f","1f308","1f30a","1f319","1f4a1","1f3b5","1f3b6","1f3b8"],
 "yellow-angel":["reference","sleep","heart","wave","flower","sparkle","kiss","blush","cloud"]
};
function mcStickerPackAsset(packId,index){
 const code=MC_STICKER_PACK_WEBP[String(packId||"")]?.[Number(index)||0];
 return !code?"":String(packId)==="yellow-angel"?(code==="reference"?"/sticker-assets/yellow-angel-reference.webp":"/sticker-assets/yellow-angel-"+code+"-animated.svg"):"https://fonts.gstatic.com/s/e/notoemoji/latest/"+code+"/512.webp";
}
function mcStickerPackEmoji(){return "";}
const MC_STICKERS=[
"🤠","😎","🥳","😂","🤣","😊","😍","🥰","😘","🤗","🤩","😜","😝","🤪","😏","🙃","🥹","😭","😤","😡","🤯","😱","😴","🤔","🫡","🤭","🫣","🤫","🤓","👻","💀","🤖","👽","🎃","😈","👑","🧙","🦄","🐸","🐵","🐶","🐱","🐼","🐻","🐨","🐯","🦁","🐮","🐷","🐰","🦊","🐹","🐭","🐔","🐧","🦋","🐝","🐞","🦖","🐢","🐙","🦀","🐬","🐳","🦈","🦩","🦚","🦜","🦔","🐣","🐥","🐾","🌈","☀️","🌙","⭐","✨","💫","⚡","🔥","💥","🎉","🎊","🎈","🎁","🎀","💎","💍","👗","👠","👜","💅","💄","🧸","🍓","🍒","🍉","🍍","🍕","🍟","🍔","🍩","🍪","🍰","🧁","☕","🥤","🍿","🧋","🌹","🌻","🌷","💐","❤️","🩷","💜","💙","💚","🫶"
];
function stickerPickerMarkup(gridId,dm=false){
 const balance=Number(state.user?.diamonds||0).toLocaleString();
 return '<section class="mc-sticker-picker"><header class="mc-sticker-picker-head mc-sticker-picker-head-compact"><button type="button" class="mc-sticker-close" onclick="mcCloseComposerInlinePanel()" aria-label="Close stickers">×</button></header><nav class="mc-sticker-tabs" role="tablist" aria-label="Sticker sections"><button type="button" class="mc-sticker-tab active" data-sticker-section="recent" aria-selected="true">Recent</button><button type="button" class="mc-sticker-tab" data-sticker-section="collections" aria-selected="false">Collections</button><button type="button" class="mc-sticker-tab" data-sticker-section="shop" aria-selected="false">Shop</button></nav><div class="mc-sticker-balance">💎 <b>'+balance+'</b> Diamonds</div><div class="mc-sticker-content" id="'+gridId+'"></div>'+(dm?'<footer class="mc-sticker-footer"><label><input id="mcStickerSound" type="checkbox"> Reaction sound</label><span class="muted">ON</span></footer>':'')+'</section>';
}
const MC_IMAGE_STICKERS=["1f600","1f602","1f60d","1f618","1f44d","1f64f","1f389","1f525","1f496","1f680","1f431","1f415","1f984","1f47b","1f480","1f923","1f62d","1f621","1f914","1f929","1f970","1f979","1f61c","1f92a","1f643","1f62e","1f631","1f633","1f622","1f62b","1f634","1f60e","1f60f","1f917","1f92b","1f92c","1f92d","1f440","1f44f","1f4aa","1f3c6","1f38a","1f381","1f47e","1f916","1f47d","1f43b","1f43c","1f98a","1f436","1f437","1f438","1f435","1f412","1f427","1f426","1f414","1f989","1f98b","1f40d","1f422","1f419","1f41a","1f420","1f433","1f42c","1f988","1f99a","1f9a9","1f98c","1f99d","1f43e","1f33a","1f338","1f339","1f340","1f344","1f34a","1f353","1f355","1f354","1f36d","1f369","1f370","1f382","1f37c","1f95c","1f9cb","1f4a5","1f4ab","1f4a8","1f31f","1f308","1f30a","1f319","1f4a1","1f3b5","1f3b6","1f3b8","1f3ae","1f3af","1f6a8","1f48c","1f48b","1f49d","1f49e","1f49f","1f4af","1f4ac","1f4ad"];
const MC_ANIMATED_STICKERS=[
 {name:"Rumi — Hop & Wave",url:"https://fahswetools.com/emoji3d/originals/rumi-hello.webp?v=269b26a487"},
 {name:"Pakhi — Wing-flap Laugh",url:"https://fahswetools.com/emoji3d/originals/pakhi-lol.webp?v=8e5fd01c7b"},
 {name:"Rumi & Pakhi — Spinning Hug",url:"https://fahswetools.com/emoji3d/originals/rumi-pakhi-hug.webp?v=f91d1042bd"},
 {name:"Mishu — Thinking to Idea",url:"https://fahswetools.com/emoji3d/originals/mishu-thinking.webp?v=4403d3edb8"}
];
function setupStickerPicker(gridId,peerId=null){
 const grid=mcGetById(gridId);if(!grid)return;
 let busy=false,activeCollectionPack="",collectionLimit=16,recentLimit=8,shopPreviewPack="",shopPreviewLimit=16,activeSection="recent";
 const picker=grid.closest(".mc-sticker-picker"),sound=mcGetById("mcStickerSound");
 // Make the actual content node the sole vertical scroller (including Android WebView).
 if(picker){
  picker.style.display="flex";picker.style.flexDirection="column";picker.style.flex="1 1 0";
  picker.style.height="100%";picker.style.minHeight="0";picker.style.overflow="hidden";
 }
 grid.style.display="block";grid.style.flex="1 1 0";grid.style.flexShrink="1";
 grid.style.height="0";grid.style.minHeight="0";grid.style.maxHeight="none";
 grid.style.overflowY="auto";grid.style.overflowX="hidden";
 grid.style.webkitOverflowScrolling="touch";grid.style.touchAction="pan-y";
 grid.style.overscrollBehaviorY="contain";
 const recent=()=>{try{return JSON.parse(safeStorage.getItem("mc_recent_stickers")||"[]").slice(0,24);}catch{return[];}};
 const remember=item=>{const items=[item,...recent().filter(x=>!(x.type===item.type&&x.value===item.value))].slice(0,24);safeStorage.setItem("mc_recent_stickers",JSON.stringify(items));};
 if(sound){sound.checked=safeStorage.getItem("mc_sticker_sound")!=="off";picker.querySelector(".mc-sticker-footer .muted").textContent=sound.checked?"ON":"OFF";sound.addEventListener("change",()=>{safeStorage.setItem("mc_sticker_sound",sound.checked?"on":"off");picker.querySelector(".mc-sticker-footer .muted").textContent=sound.checked?"ON":"OFF";});}
 const imageButton=(url,title,packId="",stickerId="",owned=true)=>'<button type="button" class="mc-sticker-choice mc-media-sticker mc-pack-sticker" data-sticker-media="'+esc(url)+'" data-sticker-type="' + (url.toLowerCase().endsWith(".svg")?"image/svg+xml":"image/webp") + '" data-sticker-title="'+esc(title)+'" '+(packId?'data-sticker-pack-id="'+esc(packId)+'" data-sticker-id="'+esc(stickerId)+'" ':'')+(owned?'':'disabled')+' aria-label="'+esc(title)+'"><img src="'+esc(url)+'" alt="" loading="lazy" decoding="async" fetchpriority="low" width="64" height="64"></button>';
 const showRecent=()=>{grid.classList.remove("mc-sticker-collections-view");grid.style.overflowY="auto";const items=recent();grid.innerHTML=items.length?'<div class="mc-sticker-grid">'+items.slice(0,recentLimit).map(item=>item.type==="webp"?imageButton(item.value,"Recent sticker"):'<button type="button" class="mc-sticker-choice mc-emoji-only" data-sticker="'+esc(item.value)+'"><span class="mc-emoji-only-art">'+esc(item.value)+'</span></button>').join("")+'</div>'+(items.length>recentLimit?'<button type="button" class="mini mc-sticker-load-more" data-recent-more>Load 8 more</button>':''):'<p class="muted mc-sticker-empty">Your recently used stickers will appear here.</p>';};
 let shopPacks=[];
 const fetchPacks=async()=>{const data=await api("/api/sticker-packs/shop");shopPacks=Array.isArray(data.packs)?data.packs:[];if(state.user)state.user.diamonds=Number(data.diamonds||0);const balance=picker.querySelector(".mc-sticker-balance b");if(balance)balance.textContent=Number(data.diamonds||0).toLocaleString();return shopPacks;};
 const packItems=pack=>{const id=String(pack.id),codes=MC_STICKER_PACK_WEBP[id]||[];return codes.map((code,index)=>({url:mcStickerPackAsset(id,index),stickerId:(pack.stickers||[])[index]||"",index})).filter(item=>item.url);};
 const renderPackGrid=(target,pack,owned,limit,moreAttr)=>{const items=packItems(pack),shown=items.slice(0,limit);target.innerHTML='<div class="mc-sticker-grid">'+shown.map(item=>imageButton(item.url,pack.name+" sticker",String(pack.id),item.stickerId,owned)).join("")+'</div>'+(items.length>limit?'<button type="button" class="mini mc-sticker-load-more" '+moreAttr+'="'+esc(String(pack.id))+'">Load 8 more · '+(items.length-limit)+' left</button>':'');};
 const showCollections=async()=>{grid.classList.add("mc-sticker-collections-view");grid.style.overflowY="hidden";grid.innerHTML='<p class="muted mc-sticker-empty">Loading collections…</p>';try{await fetchPacks();const owned=shopPacks.filter(pack=>!!pack.owned);if(!owned.length){grid.innerHTML='<p class="muted mc-sticker-empty">You have not collected any sticker packs yet. Visit Shop to collect one!</p>';return;}if(!owned.some(pack=>String(pack.id)===String(activeCollectionPack)))activeCollectionPack=String(owned[0].id);const selected=owned.find(pack=>String(pack.id)===String(activeCollectionPack));const tabs=owned.map(pack=>'<button type="button" role="tab" aria-selected="'+(String(pack.id)===activeCollectionPack?'true':'false')+'" class="'+(String(pack.id)===activeCollectionPack?'active':'')+'" data-collection-pack="'+esc(String(pack.id))+'">'+esc(pack.name)+'</button>').join("");grid.innerHTML='<div class="mc-owned-pack-tabs" role="tablist" aria-label="Sticker collections">'+tabs+'</div><section class="mc-owned-pack-content"><div id="mcStickerCollectionItems"></div></section>';const target=mcGetById("mcStickerCollectionItems");if(target)renderPackGrid(target,selected,true,16,"data-collection-more");}catch(error){grid.innerHTML='<p class="muted mc-sticker-empty">'+esc(error.message||"Could not load sticker collections.")+'</p>';}}; 
 const renderShop=()=>{const cards=shopPacks.map(pack=>{const id=String(pack.id),owned=!!pack.owned,codes=MC_STICKER_PACK_WEBP[id]||[],items=packItems(pack),expanded=shopPreviewPack===id,shown=expanded?items.slice(0,shopPreviewLimit):items.slice(0,4);const cover=shown.slice(0,4).map(item=>'<img src="'+esc(item.url)+'" alt="" loading="lazy" decoding="async" width="48" height="48">').join("");const preview=expanded?'<div class="mc-sticker-pack-preview"><div class="mc-sticker-grid">'+shown.map(item=>imageButton(item.url,pack.name+" sticker",id,item.stickerId,owned)).join("")+'</div>'+(items.length>shopPreviewLimit?'<button type="button" class="mini mc-sticker-load-more" data-shop-more="'+esc(id)+'">Load 8 more · '+(items.length-shopPreviewLimit)+' left</button>':'')+'</div>':'';const action=owned?'<button type="button" class="mc-sticker-buy-button is-owned" disabled>✓ Collected</button>':'<button type="button" class="mc-sticker-buy-button" data-pack-buy="'+esc(id)+'">💎 Collect · '+Number(pack.price)+' Diamonds</button>';return '<article class="mc-sticker-pack-card"><div class="mc-sticker-pack-art mc-sticker-pack-cover">'+cover+'</div><div class="mc-sticker-pack-info"><b>'+esc(pack.name)+'</b><small>'+esc(pack.rarity)+'</small><span>'+codes.length+' stickers · '+Number(pack.price)+' Diamonds</span><button type="button" class="mc-sticker-preview-button" data-shop-preview="'+esc(id)+'">'+(expanded?'Hide preview':'Preview pack')+'</button>'+action+'</div>'+preview+'</article>';}).join("");grid.innerHTML='<div class="mc-sticker-shop"><div class="mc-sticker-shop-feature"><small>✨ Sticker collections</small><b>Discover sticker packs</b></div><div class="mc-sticker-pack-list">'+(cards||'<p class="muted mc-sticker-empty">No sticker packs are available right now.</p>')+'</div></div>';};
 const showYellowAngel=async()=>{grid.classList.remove("mc-sticker-collections-view");grid.style.overflowY="auto";grid.innerHTML='<p class="muted mc-sticker-empty">Loading Yellow Angel stickers…</p>';try{await fetchPacks();const pack=shopPacks.find(item=>String(item.id)==="yellow-angel");if(!pack){grid.innerHTML='<p class="muted mc-sticker-empty">Yellow Angel stickers are unavailable.</p>';return;}const items=packItems(pack);const preview=items.map(item=>imageButton(item.url,"Yellow Angel sticker",String(pack.id),item.stickerId,!!pack.owned)).join("");const action=pack.owned?'<span class="mc-sticker-buy-button is-owned">✓ Collected</span>':'<button type="button" class="mc-sticker-buy-button" data-pack-buy="yellow-angel">✨ Add pack · Free</button>';grid.innerHTML='<div class="mc-yellow-angel-pack"><div class="mc-yellow-angel-intro"><span class="mc-yellow-angel-halo">😇</span><div><b>Yellow Angel</b><small>Your original sticker plus eight matching angel variations.</small></div><span class="mc-yellow-angel-new">NEW</span></div><div class="mc-sticker-grid mc-yellow-angel-grid">'+preview+'</div><div class="mc-yellow-angel-action">'+action+'</div></div>';}catch(error){grid.innerHTML='<p class="muted mc-sticker-empty">'+esc(error.message||"Could not load Yellow Angel stickers.")+'</p>';}};
 const showShop=async()=>{grid.classList.remove("mc-sticker-collections-view");grid.style.overflowY="auto";grid.innerHTML='<p class="muted mc-sticker-empty">Loading sticker shop…</p>';try{await fetchPacks();renderShop();}catch(error){grid.innerHTML='<p class="muted mc-sticker-empty">'+esc(error.message||"Could not load sticker packs.")+'</p>';}}; 
 const activate=section=>{activeSection=section;picker.querySelectorAll("[data-sticker-section]").forEach(btn=>{const active=btn.dataset.stickerSection===section;btn.classList.toggle("active",active);btn.setAttribute("aria-selected",active?"true":"false");});if(section==="recent")showRecent();else if(section==="collections")showCollections();else showShop();};
 activate("recent");
 picker.querySelector(".mc-sticker-tabs").addEventListener("click",event=>{const tab=event.target.closest("[data-sticker-section]");if(tab)activate(tab.dataset.stickerSection);});
 grid.addEventListener("click",async event=>{
  const collectionTab=event.target.closest("[data-collection-pack]");if(collectionTab){activeCollectionPack=collectionTab.dataset.collectionPack;collectionLimit=8;showCollections();return;}
  if(event.target.closest("[data-recent-more]")){recentLimit+=8;showRecent();return;}
  
  const shopPreview=event.target.closest("[data-shop-preview]");if(shopPreview){shopPreviewPack=shopPreviewPack===shopPreview.dataset.shopPreview?"":shopPreview.dataset.shopPreview;shopPreviewLimit=8;renderShop();return;}
  
  const buy=event.target.closest("[data-pack-buy]");if(buy){buy.disabled=true;try{const data=await api("/api/sticker-packs/shop/purchase",{method:"POST",body:JSON.stringify({packId:buy.dataset.packBuy})});if(state.user)state.user.diamonds=Number(data.diamonds);shopPacks=shopPacks.map(pack=>String(pack.id)===String(data.packId)?{...pack,owned:true}:pack);const balance=picker.querySelector(".mc-sticker-balance b");if(balance)balance.textContent=Number(data.diamonds||0).toLocaleString();toast("Sticker pack collected! ✨");if(activeSection==="yellow-angel")showYellowAngel();else renderShop();updateNav();}catch(error){toast(error.message||"Could not collect this pack.");buy.disabled=false;}return;}
 });
 grid.addEventListener("click",async event=>{
  const choice=event.target.closest("[data-sticker], [data-sticker-media]");if(!choice||busy||choice.disabled)return;
  busy=true;grid.querySelectorAll("button").forEach(button=>{if(button.matches("[data-sticker], [data-sticker-media]"))button.disabled=true;});
  try{
   const mediaUrl=choice.dataset.stickerMedia,emoji=choice.dataset.sticker,packId=choice.dataset.stickerPackId||"",stickerId=choice.dataset.stickerId||"",packFields=packId?{stickerPackId:packId,stickerId}:{},payload=mediaUrl?{stickerMedia:{url:mediaUrl,type:choice.dataset.stickerType,name:choice.dataset.stickerTitle||"Sticker"},...packFields}:{stickerEmoji:emoji,...packFields};
   const result=peerId?await api("/api/dm/"+encodeURIComponent(peerId),{method:"POST",body:JSON.stringify(payload)}):await api("/api/rooms/"+encodeURIComponent(String(state.currentRoom||""))+"/sticker",{method:"POST",body:JSON.stringify(mediaUrl?payload:{emoji,...packFields})});
   if(result.message){if(peerId){state.dmMessages=state.dmMessages||[];const alreadyDelivered=state.dmMessages.some(m=>String(m.id)===String(result.message.id));if(!alreadyDelivered){state.dmMessages.push(result.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser));dmScrollAfterAppend(list);}}}else if(String(state.currentRoom)===String(result.message.roomId))appendMessage(result.message);remember(mediaUrl?{type:"webp",value:mediaUrl}:{type:"emoji",value:emoji});}
   mcCloseComposerInlinePanel();if(peerId)loadDMList().catch(()=>{});toast("Sticker sent!");
  }catch(error){busy=false;grid.querySelectorAll("button").forEach(button=>{if(button.matches("[data-sticker], [data-sticker-media]"))button.disabled=!!button.dataset.stickerPackId&&!shopPacks.find(pack=>String(pack.id)===String(button.dataset.stickerPackId))?.owned;});toast(error.message||"Could not send sticker.");}
 });
}
function openStickerPicker(){
  if(!canFeature("emojis_stickers")){toast("Stickers are not available for your rank.");return;}
 if(!state.currentRoom){toast("Join a room before sending a sticker.");return;}
 const panel=mcOpenComposerInlinePanel(stickerPickerMarkup("mcStickerGrid"),"stickers");
 if(!panel)return;
 // Match the GIF picker: fixed and centered directly below the site header.
 // CSS gives the tray 50% of the viewport height and keeps sticker content scrollable.
 setupStickerPicker("mcStickerGrid");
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
  const gifMarkup=`<div class="gif-picker"><h2>🎞️ GIFs${dmTargetId?" · Private message":" · 🪙 "+initialCost+" gold each"}</h2><input id="gifSearch" placeholder="Search GIFs…" autocomplete="off" aria-label="Search GIFs"><div id="gifRecent" class="gif-recent"></div><div id="gifSelected" class="gif-selected hidden"></div><div id="gifResults" class="gif-results" aria-live="polite"><p class="muted">Loading GIFs…</p></div><div class="gif-more-wrap"><button type="button" id="gifLoadMore" class="mini hidden">Load more GIFs</button></div><p id="gifBalance" class="muted">Your balance: 🪙 ${Number(state.user?.gold||0)}</p></div>`;
  if(dmTargetId)modal(gifMarkup);else mcOpenComposerInlinePanel(gifMarkup,"gif");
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
      if(dmTargetId){const fd=new FormData();fd.append("text",selectedGif.url);const r=await api(`/api/dm/${encodeURIComponent(dmTargetId)}`,{method:"POST",body:fd});if(r.message&&String(state.dmUserId)===dmTargetId){state.dmMessages=state.dmMessages||[];state.dmMessages.push(r.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(r.message,state.dmMessages,state.dmPeerUser||{}));dmScrollAfterAppend(list);}}closeModal();toast("GIF link sent in private message.");}else{const r=await api(`/api/rooms/${encodeURIComponent(roomIdAtOpen)}/gif`,{method:"POST",body:JSON.stringify({url:selectedGif.url})});if(state.user&&r.gold!==undefined){state.user.gold=r.gold;updateNav();}const balance=mcGetById("gifBalance");if(balance)balance.textContent=`Your balance: 🪙 ${Number(state.user?.gold||0)}`;if(r.message&&String(state.currentRoom)===String(r.message.roomId))appendMessage(r.message);mcCloseComposerInlinePanel();toast("GIF sent successfully.");}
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
      const seenGifUrls=new Set(append?[...results.querySelectorAll("[data-gif-url]")].map(node=>String(node.dataset.gifUrl||"").split("?")[0]):[]);
      const uniqueGifs=gifs.filter(g=>{const key=String(g?.url||"").split("?")[0];if(!key||seenGifUrls.has(key))return false;seenGifUrls.add(key);return true;});
      const markup=uniqueGifs.map(g=>`<button type="button" class="gif-choice" data-gif-url="${esc(g.url)}" data-gif-preview="${esc(g.preview||g.url)}" data-gif-title="${esc(g.title||"GIF")}"><img src="${esc(g.preview||g.url)}" alt="" loading="lazy"><span>${esc(g.title||"GIF")}</span></button>`).join('');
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
  if(!canFeature("fireworks_wish")){toast("Fireworks Wish is not available for your rank.");return;}
  const roomId=String(state.currentRoom||"");
  if(!roomId){toast("Join a room before using Fireworks.");return;}
  modal(`<div class="fireworks-wish-panel" style="max-width:420px;margin:0 auto;padding:4px">
    <section class="fireworks-wish-feature-card" style="text-align:center;padding:12px;border-radius:14px;margin-bottom:14px">
      <div style="font-size:28px;letter-spacing:6px">🎆 ✨ 🎇</div>
      <h2 style="margin:6px 0">Send a Firework Wish</h2>
    </section>
    <label for="fireworksRecipient">Recipient username</label>
    <input id="fireworksRecipient" maxlength="32" autocomplete="off" placeholder="Enter username">
    <label for="fireworksMessage" style="display:block;margin-top:12px">Your wish</label>
    <textarea id="fireworksMessage" rows="3" maxlength="240" placeholder="Write your own wish…"></textarea>
    <button type="button" id="sendFireworksWish" class="primary" style="width:100%;margin-top:12px">🎆 Send Firework Wish</button>
    <div style="margin:16px 0 12px;border-top:1px solid rgba(255,255,255,.12)"></div>
    <section class="fireworks-only-panel" style="padding:12px;border-radius:14px;text-align:center">
      <h2 style="margin:2px 0 8px">🎇 Fireworks</h2>
      <p style="font-size:12px;opacity:.78;margin:0 0 12px">Just the celebration — no wish, no popup.</p>
      <button type="button" id="launchFireworksOnly" class="primary" style="width:100%">🎇 START FIREWORKS</button>
    </section>
    <section class="fireworks-holi-panel" style="margin-top:14px;padding:13px;border-radius:14px;text-align:center">
      <h2 style="margin:2px 0 8px">🎈 Holi Color Balloons</h2>
      <p style="font-size:12px;opacity:.82;margin:0 0 12px">Tap anywhere on the screen to throw a color balloon!</p>
      <button type="button" id="startHoliMode" class="primary" style="width:100%">🎨 START HOLI</button>
    </section>
  </div>`);
  mcGetById("modalBody")?.querySelector("#fireworksRecipient")?.focus();
}

// Fireworks-only action toggles a continuous celebration. The floating stop control
// remains available after the panel closes so the user can end it at any time.
// Holi paint overlay: clicks pass through, only the wash control is interactive.
let mcHoliActive=false,mcHoliCanvas=null,mcHoliContext=null,mcHoliRAF=0,mcHoliSplashes=[],mcHoliBalloons=[],mcHoliResize=null,mcHoliLastFrame=0,mcHoliAudio=null;let mcHoliResumeFrame=null;
const mcHoliColors=["#ff36a5","#ffdf32","#36e8ff","#7dff49","#a855ff","#ff713b","#2b73ff","#ff4d56"];
function stopMCHoliMode(){mcHoliActive=false;if(mcHoliRAF)cancelAnimationFrame(mcHoliRAF);mcHoliRAF=0;if(mcHoliResize)window.removeEventListener("resize",mcHoliResize);mcHoliResize=null;mcHoliCanvas?.remove();mcHoliCanvas=null;mcHoliContext=null;mcHoliBoard?.remove();mcHoliBoard=null;mcHoliSplashes=[];mcHoliBalloons=[];document.getElementById("mcHoliWashControl")?.remove();["pointerdown","pointerup","pointermove","click","touchstart","touchmove","touchend","wheel","contextmenu","keydown"].forEach(type=>document.removeEventListener(type,mcHoliInputBlock,true));document.body.style.overflow=mcHoliPreviousOverflow||"";document.body.style.touchAction=mcHoliPreviousTouchAction||"";mcHoliPreviousOverflow="";mcHoliPreviousTouchAction="";}
function mcHoliSplashSound(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;mcHoliAudio=mcHoliAudio||new AC();if(mcHoliAudio.state==="suspended")mcHoliAudio.resume();const t=mcHoliAudio.currentTime,n=mcHoliAudio.createBuffer(1,Math.floor(mcHoliAudio.sampleRate*.18),mcHoliAudio.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const src=mcHoliAudio.createBufferSource(),filter=mcHoliAudio.createBiquadFilter(),gain=mcHoliAudio.createGain();src.buffer=n;filter.type="lowpass";filter.frequency.setValueAtTime(1700,t);filter.frequency.exponentialRampToValueAtTime(420,t+.16);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.13,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.18);src.connect(filter);filter.connect(gain);gain.connect(mcHoliAudio.destination);src.start(t);src.stop(t+.19);}catch{}}
function mcHoliPointer(e){if(!mcHoliActive)return;const x=e.clientX,y=e.clientY,color=mcHoliColors[Math.floor(Math.random()*mcHoliColors.length)],fromX=Math.max(28,Math.min(innerWidth-28,x+(Math.random()-.5)*innerWidth*.32)),fromY=innerHeight+35;mcHoliBalloons.push({x:fromX,y:fromY,tx:x,ty:y,color,start:performance.now(),duration:520+Math.random()*180,r:12+Math.random()*5});}
let mcHoliBoard=null,mcHoliPreviousOverflow="",mcHoliPreviousTouchAction="";function mcHoliInputBlock(e){if(!mcHoliActive||e.target.closest?.("#mcHoliWashControl"))return;if(e.type==="pointerdown"&&e.target===mcHoliBoard)mcHoliPointer(e);if(e.cancelable)e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();}
function startMCHoliMode(){stopMCHoliMode();mcHoliActive=true;mcHoliSplashes=[];mcHoliBalloons=[];mcHoliLastFrame=0;mcHoliPreviousOverflow=document.body.style.overflow;mcHoliPreviousTouchAction=document.body.style.touchAction;document.body.style.overflow="hidden";document.body.style.touchAction="none";mcHoliCanvas=document.createElement("canvas");mcHoliCanvas.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;z-index:10000;pointer-events:none";mcHoliCanvas.setAttribute("aria-hidden","true");document.body.appendChild(mcHoliCanvas);mcHoliContext=mcHoliCanvas.getContext("2d",{alpha:true});if(!mcHoliContext){stopMCHoliMode();return;}
mcHoliResize=()=>{if(!mcHoliCanvas)return;const d=Math.min(window.devicePixelRatio||1,1);mcHoliCanvas.width=innerWidth*d;mcHoliCanvas.height=innerHeight*d;mcHoliContext.setTransform(d,0,0,d,0,0);};mcHoliResize();window.addEventListener("resize",mcHoliResize);mcHoliBoard=document.createElement("div");mcHoliBoard.id="mcHoliThrowBoard";mcHoliBoard.style.cssText="position:fixed;inset:0;z-index:10001;background:transparent;touch-action:none;pointer-events:auto;cursor:crosshair";document.body.appendChild(mcHoliBoard);["pointerdown","pointerup","pointermove","click","touchstart","touchmove","touchend","wheel","contextmenu","keydown"].forEach(type=>document.addEventListener(type,mcHoliInputBlock,true));
const wash=document.createElement("button");wash.id="mcHoliWashControl";wash.textContent="💦 WASH · STOP HOLI";wash.style.cssText="position:fixed;z-index:10002;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));padding:12px 17px;border-radius:999px;border:1px solid rgba(140,240,255,.7);background:linear-gradient(135deg,#126b91,#15345d);color:white;font-weight:900;box-shadow:0 0 14px rgba(70,200,255,.35);cursor:pointer";wash.onclick=stopMCHoliMode;document.body.appendChild(wash);
function paint(now){if(!mcHoliActive||!mcHoliContext)return;if(document.hidden){mcHoliRAF=0;return;}if(now-mcHoliLastFrame<32){mcHoliRAF=requestAnimationFrame(paint);return;}mcHoliLastFrame=now;const ctx=mcHoliContext;ctx.clearRect(0,0,innerWidth,innerHeight);
mcHoliBalloons=mcHoliBalloons.filter(b=>{const p=Math.min(1,(now-b.start)/b.duration),ease=1-Math.pow(1-p,3);b.x=b.x+(b.tx-b.x)*Math.min(.13,ease*.13);b.y=b.y+(b.ty-b.y)*Math.min(.13,ease*.13);ctx.save();ctx.globalAlpha=1-p*.18;ctx.fillStyle=b.color;ctx.shadowBlur=7;ctx.shadowColor=b.color;ctx.beginPath();ctx.ellipse(b.x,b.y-b.r*.15,b.r*.82,b.r,Math.sin(now/80)*.12,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=b.color;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(b.x,b.y+b.r*.8);ctx.lineTo(b.x+2,b.y+b.r+6);ctx.stroke();ctx.restore();if(p>=1){mcHoliSplashSound();mcHoliSplashes.push({x:b.tx,y:b.ty,color:b.color,r:24+Math.random()*28,stamp:now,drops:Array.from({length:14},()=>({a:Math.random()*Math.PI*2,r:.5+Math.random(),s:2+Math.random()*4}))});return false;}return true;});
mcHoliSplashes=mcHoliSplashes.filter(p=>now-p.stamp<8500);mcHoliSplashes.forEach(p=>{const fade=Math.max(0,1-(now-p.stamp)/8500);ctx.globalAlpha=.48*fade;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();p.drops.forEach(d=>{ctx.beginPath();ctx.arc(p.x+Math.cos(d.a)*p.r*d.r,p.y+Math.sin(d.a)*p.r*d.r,d.s,0,Math.PI*2);ctx.fill();});});ctx.globalAlpha=1;mcHoliRAF=requestAnimationFrame(paint);}mcHoliResumeFrame=paint;mcHoliRAF=requestAnimationFrame(paint);window.addEventListener("keydown",e=>{if(e.key==="Escape")stopMCHoliMode();},{once:true});}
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
  const raw=user?.birthDate||user?.dateOfBirth||user?.birth_date||user?.birthday||user?.birthday_date||user?.profile_data?.birthDate||user?.profile_data?.dateOfBirth||user?.profile_data?.birth_date||user?.profile_data?.birthday||"";
  if(!raw)return null;
  const birth=new Date(String(raw).slice(0,10)+"T00:00:00");
  if(Number.isNaN(birth.getTime()))return null;
  const today=new Date();
  let age=today.getFullYear()-birth.getFullYear();
  if(today.getMonth()<birth.getMonth()||(today.getMonth()===birth.getMonth()&&today.getDate()<birth.getDate()))age--;
  return age>=0&&age<=120?age:null;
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
  const age=maleficentUserAge();
  const ageBypass=canFeature("age_restriction_bypass");
  if(!ageBypass&&age===null)throw new Error("Your date of birth is unavailable. Please update your account details before choosing an age-based chat.");
  const teen=!ageBypass&&age<=19;
  const configuredName=String(teen?(state.settings?.default_teen_room||"Teen Chat"):(state.settings?.default_adult_room||"Adult Chat")).trim();
  const rooms=Array.isArray(state.rooms)?state.rooms:[];
  const normalizeName=value=>String(value||"").replace("🏠","").trim().toLowerCase();
  // Honor a valid configured room name first, but don't let a stale setting
  // strand members at login when the canonical age room still exists.
  let room=rooms.find(item=>normalizeName(item?.name)===configuredName.toLowerCase());
  if(!room){
    const minAge=Number(teen?0:20),maxAge=Number(teen?19:120);
    room=rooms.find(item=>Number(item?.minAge??item?.min_age)===minAge&&Number(item?.maxAge??item?.max_age)===maxAge);
  }
  if(!room){
    const canonicalName=teen?"Teen Chat":"Adult Chat";
    room=rooms.find(item=>normalizeName(item?.name)===canonicalName.toLowerCase());
  }
  if(!room)throw new Error("The "+(teen?"Teen Chat (ages 19 and under)":"Adult Chat (ages 20 and above)")+" room is missing from the room list. Please ask staff to check its age range and visibility.");
  return room;
}

async function loadRooms({renderDirectory=true}={}) {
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
  if(renderDirectory)renderRooms();
  renderSidebarRoomList();
  renderRoomQuickNav();
  if (!state.rooms.length && lastError) toast("Rooms could not load: " + lastError.message);
  requestAnimationFrame(()=>{if(renderDirectory)renderRooms();renderSidebarRoomList();renderRoomQuickNav();});
  if (!state.rooms.length) {
    setTimeout(async()=>{try{const retry=await api("/api/rooms");if(Array.isArray(retry.rooms)&&retry.rooms.length){state.rooms=sanitizeRoomList(retry.rooms);state.roomListMode="all";if(renderDirectory)renderRooms();renderSidebarRoomList();renderRoomQuickNav();}}catch(e){console.warn("Room list retry failed:",e.message)}},1500);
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

// Parallel-room support is intentionally absent from this rollback build.
// Keep ordinary rooms visible without introducing or enabling that feature.
function isParallelSplitRoom(_room) {
  return false;
}

let roomRenderLimit=30,roomRenderSignature='';
function renderRooms() {
  const search=((mcGetById('roomSearch')?.value)||'').trim().toLowerCase();
  const visited=joinedRoomIds();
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
  const signature=search+"|"+filter+"|"+(state.showHiddenRoomsOnly?"hidden":"all");
  if(signature!==roomRenderSignature){roomRenderSignature=signature;roomRenderLimit=30;}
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
        <button class="room-card-gear" type="button" title="Quick room actions" aria-label="Show pin, delete and edit actions for ${esc(room.name)}" aria-expanded="false" onclick="event.stopPropagation();openRoomCardOptions('${esc(room.id)}',this)">⋯</button>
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
  if(roomsRoot)roomsRoot.innerHTML=directory.slice(0,roomRenderLimit).map(renderCard).join("")||(
    search?'<div class="room-empty"><b>No matching rooms</b><span>Try a different search.</span></div>':
    filter==="mine"?'<div class="room-empty"><b>No rooms in My rooms yet</b><span>Join a room to keep it in this list.</span></div>':
    filter==="active"?'<div class="room-empty"><b>No active rooms right now</b><span>Check All rooms to discover a conversation.</span></div>':
    '<div class="room-empty"><b>No other rooms available</b><span>New community rooms will appear here.</span></div>'
  );
  if(roomsRoot&&directory.length>roomRenderLimit){roomsRoot.insertAdjacentHTML("beforeend",'<button type="button" class="mini" id="roomsLoadMore">Load 30 more rooms</button>');mcGetById("roomsLoadMore")?.addEventListener("click",()=>{roomRenderLimit+=30;renderRooms();});}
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
    if(feedback)feedback.textContent="Found: "+String(room.name||"Hidden room")+" · shown below";
    renderRooms();
    if(mcRoomsPanelState)renderSidebarRoomList();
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
  state.showHiddenRoomsOnly=!state.showHiddenRoomsOnly;
  if(mcGetById("roomSearch"))mcGetById("roomSearch").value="";
  renderRooms();
  renderSidebarRoomList();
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
    const canDelete=canFeature("room_announcement");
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
function openRoomAnnouncementPanel(roomId){
  if(!canFeature("room_announcement")){toast("Room announcements have not been granted to your rank.");return;}
  if(!roomId){toast("Join a room before posting an announcement.");return;}
  const layer=showCompactActionPanel('<div class="mc-room-announcement-compose"><h2>📢 Room Announcement</h2><textarea id="mcRoomAnnouncementText" rows="3" maxlength="2000" placeholder="Write your announcement..." aria-label="Announcement message"></textarea><div class="toolbar"><button type="button" class="primary" id="mcRoomAnnouncementPost">📢 Post</button></div></div>');
  const input=layer.querySelector("#mcRoomAnnouncementText");
  const post=layer.querySelector("#mcRoomAnnouncementPost");
  if(input){input.style.minHeight="76px";input.style.marginTop="0";input.style.resize="vertical";}
  post?.addEventListener("click",async()=>{
    const text=String(input?.value||"").trim();
    if(!text){toast("Write an announcement first.");input?.focus();return;}
    post.disabled=true;post.textContent="Posting…";
    try{
      await api(`/api/rooms/${encodeURIComponent(roomId)}/announcements`,{method:"POST",body:JSON.stringify({text})});
      closeCompactActionPanel();toast("Room announcement shared.");await loadRoomAnnouncements(roomId);
    }catch(error){post.disabled=false;post.textContent="📢 Post";toast(error.message||"Could not post an announcement.");}
  });
  input?.focus();
}
function postRoomAnnouncementForRoom(roomId){openRoomAnnouncementPanel(roomId);}
function postRoomAnnouncement(){
  if(!state.currentRoom){toast("Join a room before posting an announcement.");return;}
  openRoomAnnouncementPanel(state.currentRoom);
}
window.canPostRoomAnnouncement=()=>canFeature("room_announcement");

async function performRoomJoin(id, options = {}) {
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

    // Enter the chat immediately. Ancillary room data must never block message history.
    state.currentRoom=id;
    window.mcApplyRoomChatWallpaper?.();
    state.messages=[];
    roomHistoryState={roomId:id,oldestId:"",hasMore:false,loading:false};
    roomMessageSyncSignature="";
    roomMessageSyncItemSignatures=new Map();
    applyRoomTheme();
    state.currentRoomRole="USER";
    rememberMyRoom(id);

    mcGetById("chatWrap").classList.remove("hidden");
    mcGetById("topSummarizeRoom")?.classList.remove("hidden");
    mcCloseRoomSummary();
    mcGetById("viewRooms").classList.remove("hidden");
    document.querySelectorAll(".view").forEach(view=>{if(view.id!=="viewRooms")view.classList.add("hidden");});
    mcGetById("viewRooms").classList.add("chatting");
    mcGetById("viewRooms").classList.add("main-room-chat");
    mcGetById("viewRooms").classList.toggle("quiz-room-chat",/^quiz room$/i.test(String(room.name||"").trim()));
    const displayRoomName=/^(main room|main chat)$/i.test(String(room.name||"").trim())?"Main Chat":String(room.name||"");
    if(mcGetById("roomName"))mcGetById("roomName").innerHTML=(room.banner?'<img class="room-title-picture" src="'+esc(room.banner)+'" alt="" loading="lazy">':esc(room.icon||"💬"))+' <span>'+esc(displayRoomName)+'</span>';
    if(mcGetById("roomDesc"))mcGetById("roomDesc").textContent=room.description||"";
    if(mcGetById("announcement"))mcGetById("announcement").textContent=room.announcement||"";
    mcGetById("announcement")?.classList.toggle("hidden",!room.announcement);
    if(mcGetById("messages"))mcGetById("messages").innerHTML='<div class="mc-chat-loading" role="status">Loading messages…</div>';

    // Independent room data is fetched in parallel and never blocks the chat history.
    const staffTask=api(`/api/rooms/${encodeURIComponent(id)}/staff`).then(info=>{if(String(state.currentRoom)===id)state.currentRoomRole=info.myRole||"USER";}).catch(()=>{});
    const announcementTask=loadRoomAnnouncements(id).catch(()=>{});
    if(state.socket?.connected){
      const roomSocket=state.socket;
      authenticateSocketAndJoinRoom(roomSocket,false).then(ok=>{if(!ok)console.warn("Room socket subscription was not confirmed; reconnect recovery will retry.");}).catch(error=>console.warn("Room socket join failed:",error?.message||error));
    }

    const cachedHistory=await mcReadRoomHistory(id,CHAT_HISTORY_PAGE_SIZE);
    if(String(state.currentRoom)!==id)return false;
    if(cachedHistory.messages.length){
      state.messages=cachedHistory.messages;
      resetRoomMessageIdSet(id,state.messages);
      const renderedOldestId=String(state.messages[0]?.id||"");
      const olderPageIsCached=!!(cachedHistory.meta?.oldestId&&String(cachedHistory.meta.oldestId)!==renderedOldestId);
      roomHistoryState={
        roomId:id,
        oldestId:renderedOldestId,
        hasMore:!!cachedHistory.meta?.hasMore||olderPageIsCached,
        loading:false
      };
      roomMessageSyncSignature="";
      roomMessageSyncItemSignatures=new Map();
      if(mcGetById("messages"))mcGetById("messages").innerHTML=state.messages.map(messageHTML).join("");
      if(mcGetById("messages"))mcGetById("messages").scrollTop=mcGetById("messages").scrollHeight;
    }
    try{
      await refreshRoomMessageList(id);
    }catch(syncError){
      if(!cachedHistory.messages.length)throw syncError;
      console.warn("Using saved room history while network sync retries:",syncError?.message||syncError);
    }
    void staffTask;
    void announcementTask;
    if(isOnlinePanelActive())renderOnline();
    // The room directory is hidden while a conversation is open. Its cards are
    // rendered when the Rooms view is actually opened, not during room entry.
    // Reconcile against the server immediately after the room UI is ready;
    // do not rely solely on a Socket.IO event that may have raced the join.
    // The confirmed Socket.IO room subscription now receives new messages live.
    return true;
  } catch (error) {
    window.__mcLastRoomJoinError=String(error?.message||error||"Room join failed.");
    if(!options.silent)toast(window.__mcLastRoomJoinError);
    else console.warn("Automatic room join attempt failed:",window.__mcLastRoomJoinError);
    return false;
  }
}


/* Prevent duplicate room-entry requests from startup/recovery paths. */
const mcRoomJoinPromises=window.__mcRoomJoinPromises||(window.__mcRoomJoinPromises=new Map());
function joinRoom(id,options={}){
  const key=String(id||"");
  if(!key)return Promise.resolve(false);
  if(String(state.currentRoom||"")===key&&state.__mcRoomJoinReady===key)return Promise.resolve(true);
  if(mcRoomJoinPromises.has(key))return mcRoomJoinPromises.get(key);
  const pending=performRoomJoin(key,options).then(ok=>{
    if(ok)state.__mcRoomJoinReady=key;
    return ok;
  }).finally(()=>{
    if(mcRoomJoinPromises.get(key)===pending)mcRoomJoinPromises.delete(key);
  });
  mcRoomJoinPromises.set(key,pending);
  return pending;
}

let onlinePanelTab="users";
let onlinePanelCache=[];
let mcOnlinePanelIndexSource=null;
let mcOnlinePanelById=new Map();
let mcOnlinePanelByUsername=new Map();
function refreshOnlinePanelIndexes(){
  if(mcOnlinePanelIndexSource===onlinePanelCache)return;
  mcOnlinePanelIndexSource=onlinePanelCache;
  mcOnlinePanelById=new Map();
  mcOnlinePanelByUsername=new Map();
  for(const user of Array.isArray(onlinePanelCache)?onlinePanelCache:[]){
    if(user?.id!=null)mcOnlinePanelById.set(String(user.id),user);
    const username=String(user?.username||"").trim().toLocaleLowerCase();
    if(username)mcOnlinePanelByUsername.set(username,user);
  }
}
function mcCachedOnlineUserById(id){
  if(id==null)return null;
  refreshOnlinePanelIndexes();
  return mcOnlinePanelById.get(String(id))||null;
}
function mcCachedOnlineUserByUsername(username){
  const key=String(username||"").replace(/^@/,"").trim().toLocaleLowerCase();
  if(!key)return null;
  refreshOnlinePanelIndexes();
  return mcOnlinePanelByUsername.get(key)||null;
}

let mentionUsersLoaded=false,mentionUsersLoadPromise=null;
function refreshVisibleMentionHighlights(){
  // Room mentions are recipient-only; private messages never render tag highlights.
  const roomById=new Map((state.messages||[]).map(message=>[String(message.id),message]));
  document.querySelectorAll("#messages .msg[data-mid] .msg-text").forEach(node=>{
    const messageNode=node.closest(".msg"),id=String(messageNode?.dataset.mid||"");
    const message=roomById.get(id);
    if(message?.text)node.innerHTML=formatMentions(message.text,true,message);
  });
}
function ensureMentionUsersLoaded(){
  if(mentionUsersLoaded||mentionUsersLoadPromise)return;
  mentionUsersLoadPromise=api("/api/users").then(data=>{
    state.mentionUsers=Array.isArray(data?.users)?data.users:[];
    mentionUsersLoaded=true;
    refreshVisibleMentionHighlights();
  }).catch(error=>console.warn("Mention user list unavailable:",error?.message||error)).finally(()=>{mentionUsersLoadPromise=null;});
}

function isStaffUser(user){
  return ["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(user?.rank));
}

let onlineSortMode="online-rank";
let profileViewsRange="1h";
async function renderProfileViewsPanel(){
  const target=mcGetById("onlineUsers");
  const title=mcGetById("onlinePanelTitle");
  if(!target)return;
  if(title)title.textContent="Profile views";
  target.innerHTML='<div class="online-empty"><div>👁️</div><b>Loading profile views…</b></div>';
  try{
    const data=await api("/api/profile-views?range="+encodeURIComponent(profileViewsRange));
    if(onlinePanelTab!=="profileviews")return;
    const visitors=data.visitors||[];
    const ranges=[["1h","Last hour"],["3h","Last 3 hours"],["6h","Last 6 hours"],["24h","Last 24 hours"]];
    const filters='<label class="profile-views-range-control"><select class="profile-views-range-select" aria-label="Filter profile views">'+ranges.map(([value,label])=>'<option value="'+value+'" '+(profileViewsRange===value?'selected':'')+'>'+label+'</option>').join("")+'</select></label>';
    const rows=visitors.map(item=>{
      const user=item.user||{},last=item.lastViewedAt?new Date(item.lastViewedAt):null;
      const lastLabel=last&&!Number.isNaN(last.getTime())?last.toLocaleString(): "Recently";
      const count=Number(item.visitCount)||1;
      return '<button type="button" class="online-user profile-view-visitor" style="width:100%;text-align:left;cursor:pointer" data-profile-view-user="'+esc(user.id)+'">'+avatar(user)+'<span class="online-user-copy"><b>'+esc(user.displayName||user.username||"Member")+'</b><small style="display:block;opacity:.72;margin-top:3px">'+esc(lastLabel)+'</small></span><span class="profile-view-count" style="margin-left:auto;white-space:nowrap">'+count+' '+(count===1?'visit':'visits')+'</span></button>';
    }).join("");
    target.innerHTML=filters+(rows?'<div class="profile-view-visitor-list">'+rows+'</div>':'<div class="online-empty"><div>🌙</div><b>No profile views in this period</b><span>New visitors will appear here automatically.</span></div>');
    target.querySelector(".profile-views-range-select")?.addEventListener("change",event=>{profileViewsRange=event.target.value;renderProfileViewsPanel();});
    target.querySelectorAll("[data-profile-view-user]").forEach(button=>button.addEventListener("click",()=>openUser(button.dataset.profileViewUser)));
  }catch(error){
    target.innerHTML='<div class="online-empty"><div>⚠️</div><b>Could not load profile views</b><span>'+esc(error.message||"Please try again.")+'</span></div>';
  }
  if(!window.__mcProfileViewsPoll){
    window.__mcProfileViewsPoll=setInterval(()=>{if(onlinePanelTab==="profileviews"&&isOnlinePanelActive())renderProfileViewsPanel();else{clearInterval(window.__mcProfileViewsPoll);window.__mcProfileViewsPoll=null;}},30000);
  }
}

async function renderOnline(tab=onlinePanelTab,searchQuery=""){
  if(tab==="online")tab="users";
  onlinePanelTab=tab;
  if(tab==="profileviews"){
    if(!canFeature("profile_views")){onlinePanelTab="users";return renderOnline("users",searchQuery);}
    await renderProfileViewsPanel();
    document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(b=>b.classList.toggle("active",b.dataset.onlineTab===onlinePanelTab));
    return;
  }
  try{
    // Fetch only what the selected tab needs. Keep a short-lived shared cache
    // so tab changes render immediately instead of repeating the same API work.
    const roomId=state.currentRoom?String(state.currentRoom):"";
    const now=Date.now();
    const cache=window.__mcPeoplePanelCache||(window.__mcPeoplePanelCache={users:{data:null,at:0,promise:null},friends:{data:null,at:0,promise:null},roomStaff:{}});
    const ttl=15000;
    const fetchCached=(entry,loader)=>{
      if(entry.data&&now-entry.at<ttl)return Promise.resolve(entry.data);
      if(entry.promise)return entry.promise;
      entry.promise=loader().then(data=>{entry.data=data;entry.at=Date.now();return data;}).finally(()=>{entry.promise=null;});
      return entry.promise;
    };
    const backgroundRefresh=(entry,loader)=>{
      if(entry.promise)return entry.promise;
      entry.promise=loader().then(data=>{
        entry.data=data;entry.at=Date.now();
        if(onlinePanelTab===tab&&isOnlinePanelActive())renderOnline(tab,searchQuery);
        return data;
      }).catch(error=>console.warn("People panel refresh failed:",error?.message||error)).finally(()=>{entry.promise=null;});
      return entry.promise;
    };
    // Keep presence accurate while this panel is open even if a socket
    // presence event is missed during a mobile reconnect.
    if(!window.__mcPeoplePresencePoll){
      window.__mcPeoplePresencePoll=setInterval(async()=>{
        if(!isOnlinePanelActive()){
          clearInterval(window.__mcPeoplePresencePoll);
          window.__mcPeoplePresencePoll=null;
          return;
        }
        // Socket.IO presence events are authoritative while connected.
        // Only use the HTTP poll as a slow recovery path during socket outages.
        if(state.socket?.connected)return;
        try{
          const fresh=await api("/api/users");
          const currentCache=window.__mcPeoplePanelCache;
          if(currentCache?.users&&Array.isArray(fresh?.users)){
            currentCache.users.data=fresh;
            currentCache.users.at=Date.now();
            currentCache.users.promise=null;
            if(isOnlinePanelActive())renderOnline(onlinePanelTab);
          }
        }catch(error){console.warn("People presence refresh failed:",error?.message||error);}
      },30000);
    }
    const usersEntry=cache.users;
    const friendsEntry=cache.friends;
    const staffEntry=cache.roomStaff[roomId]||(cache.roomStaff[roomId]={data:null,at:0,promise:null});
    const wantsFriends=tab==="friends";
    const wantsRoomStaff=tab==="roomstaff"||(onlineSortMode==="room-rank"&&!!roomId);
    const jobs=[];
    const usersFresh=!!usersEntry.data&&now-usersEntry.at<ttl;
    if(!usersEntry.data)jobs.push(fetchCached(usersEntry,()=>api("/api/users")));
    else if(!usersFresh)backgroundRefresh(usersEntry,()=>api("/api/users"));
    if(wantsFriends){
      if(!friendsEntry.data)jobs.push(fetchCached(friendsEntry,()=>api("/api/friends").catch(()=>({users:[]}))));
      else if(now-friendsEntry.at>=ttl)backgroundRefresh(friendsEntry,()=>api("/api/friends").catch(()=>({users:[]})));
    }
    if(wantsRoomStaff&&roomId){
      if(!staffEntry.data)jobs.push(fetchCached(staffEntry,()=>api(`/api/rooms/${encodeURIComponent(roomId)}/staff`).catch(()=>({staff:[]}))));
      else if(now-staffEntry.at>=ttl)backgroundRefresh(staffEntry,()=>api(`/api/rooms/${encodeURIComponent(roomId)}/staff`).catch(()=>({staff:[]})));
    }
    if(jobs.length)await Promise.all(jobs);
    if(onlinePanelTab!==tab)return;
    onlinePanelCache=usersEntry.data?.users||[];
    const roomStaff=wantsRoomStaff?staffEntry.data||{staff:[]}: {staff:[]};
    const friendsData=wantsFriends?friendsEntry.data||{users:[]}: {users:[]};
    // Room roles are only badges in the user list; global ranks remain the
    // authority for message headers and the rest of the site.
    let roomRoleByUser={};
    for(const item of (roomStaff.staff||[])){
      if(item.user?.id) roomRoleByUser[String(item.user.id)]=item.role;
    }
    const roomRoleIcon={ROOM_MODERATOR:"🛡️",ROOM_ADMIN:"👑",ROOM_OWNER:"🎩"};
    const roomRoleLabel={ROOM_MODERATOR:"Room Moderator",ROOM_ADMIN:"Room Admin",ROOM_OWNER:"Room Owner"};
    const PEOPLE_BOT_IDS=new Set(["system-bot","mal-bot","bot-bot","quiz-bot"]);
    const isPeopleBot=user=>PEOPLE_BOT_IDS.has(String(user?.id||""))||!!(user?.isAuroraBot||user?.isMalBot||user?.isBotBot||user?.isQuizBot);
    if(tab==="searchusers"){
      mcGetById("onlinePanelTitle").textContent="Search users";
      const root=mcGetById("onlineUsers");
      root.innerHTML='<section class="mc-search-users"><input id="mcSearchUsersQuery" type="search" placeholder="Search username or display name…" autocomplete="off" aria-label="Search users"><div class="mc-search-users-filters"><label>Gender<select id="mcSearchUsersGender"><option value="all">All</option><option value="male">Male</option><option value="female">Female</option></select></label><label>Sort by<select id="mcSearchUsersSort"><option value="username">Username</option><option value="display">Display name</option><option value="rank">Rank</option><option value="joined">Recently joined</option><option value="online">Online first</option></select></label></div><div id="mcSearchUsersResults" class="online-user-grid"></div></section>';
      const styleId="mc-search-users-style";
      if(!document.getElementById(styleId)){
        const style=document.createElement("style");style.id=styleId;
        style.textContent=".mc-search-users{display:flex;flex-direction:column;gap:8px;padding:2px 1px 8px}.mc-search-users>input{width:100%;height:36px;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2));color:var(--text);font:inherit;font-size:12px}.mc-search-users-filters{display:grid;grid-template-columns:1fr 1fr;gap:7px}.mc-search-users-filters label{display:flex;flex-direction:column;gap:4px;min-width:0;color:var(--muted);font-size:10px;font-weight:700}.mc-search-users-filters select{width:100%;height:32px;min-width:0;padding:5px 7px;border:1px solid var(--border);border-radius:8px;background:var(--panel-2,var(--surface-2));color:var(--text);font:inherit;font-size:11px}.mc-search-users .online-user{cursor:pointer}";
        document.head.appendChild(style);
      }
      const query=mcGetById("mcSearchUsersQuery"),gender=mcGetById("mcSearchUsersGender"),sort=mcGetById("mcSearchUsersSort"),results=mcGetById("mcSearchUsersResults");
      const draw=()=>{
        const q=(query.value||"").trim().toLocaleLowerCase();
        let found=onlinePanelCache.filter(u=>!isPeopleBot(u)&&!u.invisible);
        if(q)found=found.filter(u=>String(u.username||"").toLocaleLowerCase().includes(q)||String(u.displayName||"").toLocaleLowerCase().includes(q));
        if(gender.value!=="all")found=found.filter(u=>String(u.gender||u.profile?.gender||u.profile_data?.gender||"").toLowerCase()===gender.value);
        const mode=sort.value;
        found.sort((x,y)=>mode==="display"?String(x.displayName||x.username||"").localeCompare(String(y.displayName||y.username||"")):mode==="rank"?((rankOrder[rankSystem.normalize(y.rank)]??-1)-(rankOrder[rankSystem.normalize(x.rank)]??-1))||String(x.username||"").localeCompare(String(y.username||"")):mode==="joined"?Number(y.createdAt||y.joinedAt||0)-Number(x.createdAt||x.joinedAt||0):mode==="online"?(Number(y.online)-Number(x.online))||String(x.username||"").localeCompare(String(y.username||"")):String(x.username||"").localeCompare(String(y.username||"")));
        results.innerHTML=found.map(u=>'<div class="online-user '+(u.online?'is-online':'is-offline')+(!u.online?' people-offline-card':'')+'" role="button" tabindex="0" data-search-user="'+esc(u.id)+'">'+avatar(u)+'<div class="online-user-copy"><div class="online-user-heading"><b>'+esc(u.displayName||u.username||"Member")+'</b></div><small>@'+esc(u.username||"unknown")+'</small></div><span class="people-user-rank-country">'+rankBadgeIcon(u.rank)+'</span></div>').join("")||'<div class="online-empty"><b>No matching users</b><span>Try another name or gender filter.</span></div>';
        results.querySelectorAll("[data-search-user]").forEach(el=>{const open=()=>openQuickUserCard(el.dataset.searchUser,el);el.addEventListener("click",open);el.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});});
      };
      query.addEventListener("input",draw);gender.addEventListener("change",draw);sort.addEventListener("change",draw);draw();
      document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(b=>b.classList.toggle("active",b.dataset.onlineTab===onlinePanelTab));
      const overallCount=mcGetById("onlineCount");if(overallCount){overallCount.textContent="";overallCount.hidden=true;}
      return;
    }
    const online=onlinePanelCache.filter(u=>u.online&&!u.invisible);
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
    if(tab!=="users")list=list.filter(user=>!isPeopleBot(user));

    if(tab==="offline")list.sort((a,b)=>Number(b.offlineSortAt||b.lastSeen||b.lastActive||0)-Number(a.offlineSortAt||a.lastSeen||a.lastActive||0)||String(a.username||"").localeCompare(String(b.username||"")));
    else if(onlineSortMode==="global-rank")list.sort((a,b)=>(rankOrder[b.rank]??-1)-(rankOrder[a.rank]??-1)||a.username.localeCompare(b.username));
    else if(onlineSortMode==="room-rank")list.sort((a,b)=>(({ROOM_ADMIN:3,ROOM_MODERATOR:2,ROOM_OWNER:4}[roomRoleByUser[String(b.id)]||"USER"]||0)-({ROOM_ADMIN:3,ROOM_MODERATOR:2,ROOM_OWNER:4}[roomRoleByUser[String(a.id)]||"USER"]||0))||a.username.localeCompare(b.username));
    else if(onlineSortMode==="recent")list.sort((a,b)=>Number(b.lastActive||0)-Number(a.lastActive||0));
    else list.sort((a,b)=>(Number(b.online)-Number(a.online))||((rankOrder[b.rank]??-1)-(rankOrder[a.rank]??-1))||a.username.localeCompare(b.username));

    const renderUserCard=(user,forceOnline=false)=>{
      const equippedBorder=(user?.isBotBot||user?.anonymous)?"default":String(user?.profileBorderId||user?.profile_data?.profileBorderId||"default").replace(/[^a-z0-9-]/gi,"");
      const peopleCardBorder=equippedBorder!=="default"&&!/^ring-/.test(equippedBorder)?" mc-profile-border-"+equippedBorder:"";
      const activeUntil=value=>{
        if(value==null||value==="")return false;
        const numeric=Number(value);
        const expiry=Number.isFinite(numeric)&&numeric>0?numeric:Date.parse(value);
        return Number.isFinite(expiry)&&expiry>Date.now();
      };
      const muted=activeUntil(user?.mutedUntil);
      const kicked=activeUntil(user?.kickedUntil);
      const banned=user?.banned===true||user?.banned==="true";
      const statusIcons=(user?.isBlockedByMe?'<span class="people-user-status-icon" title="Blocked by you" aria-label="Blocked by you">🚫</span>':"")+(banned?'<span class="people-user-status-icon is-banned" title="Banned" aria-label="Banned">⛔</span>':"")+(muted?'<span class="people-user-status-icon is-muted" title="Muted" aria-label="Muted">🔇</span>':"")+(kicked?'<span class="people-user-status-icon is-kicked" title="Kicked until restriction expires" aria-label="Kicked">👢</span>':"");
      const badgeIcons=[...(user?.badge?[String(user.badge)]:[]),...(Array.isArray(user?.equippedCosmetics)?user.equippedCosmetics.map(item=>item?.icon).filter(Boolean):[])].slice(0,3);
      const badgeMarkup=badgeIcons.map(icon=>'<span class="people-user-badge-icon" title="Equipped badge or cosmetic">'+esc(icon)+'</span>').join("");
      return `
      <div class="online-user${peopleCardBorder} ${String(user.id)===String(state.user?.id)?"is-current-user ":""}${(forceOnline||user.online)?'is-online':'is-offline'} ${(!forceOnline&&!user.online)?'people-offline-card':''}" onclick="openQuickUserCard('${esc(user.id)}',this)">
        ${avatar(user)}
        <div class="online-user-copy">
          <div class="online-user-heading">
            <b class="mc-username-effect-target mc-name-color-target" data-username="${esc(user.username)}" data-name-color="${esc(user.profileColor||user.settings?.usernameColor||'')}" data-name-gradient="${esc(user.settings?.usernameColorGradient||'')}" data-name-animation="${esc(user.settings?.usernameColorEffect||'none')}" data-color-effect="${esc(user.settings?.usernameColorEffect||'none')}" data-mc-effect="${esc(user.settings?.usernameDecorationEffect||'')}" data-decoration-effect="${esc(user.settings?.usernameDecorationEffect||'')}" data-user-id="${esc(user.id)}" style="color:${esc(user.profileColor||user.settings?.usernameColor||'')}">${esc(user.displayName||user.username)}${nameStickerAccessory(user)}</b>
            ${badgeMarkup}${statusIcons}
          </div>
          ${user.mood?`<small class="people-user-mood" style="display:block;margin-top:3px;opacity:.82;overflow-wrap:anywhere">${esc(user.mood)}</small>`:""}
        </div>
        <span class="people-user-rank-country">${user.isAuroraBot||user.isMalBot||user.isBotBot||user.isQuizBot?'<span class="rank-badge-icon" title="Bot">🤖</span>':rankBadgeIcon(user.rank)}${user.privacy?.country===false?"":(user.countryCode||user.country)?'<span class="people-user-country-flag" title="Country">'+esc(countryFlagFor(user.countryCode||user.country))+'</span>':""}</span>
      </div>`;};
    const staffRankSections=[
      ["DEVELOPER","🛠️"],["OWNER","👑"],["COOWNER","🤝"],["GUARDIAN","🪽"],["ELITE","🔱"],
      ["SUPER_ADMIN","⚔️"],["ADMIN","🌟"],["MOD","🛡️"]
    ];
    const memberRankSections=[
      ["EMERALD","💚"],["PREMIUM","⚜️"],["VERIFIED","✅"],["VIP","💎"],["MEMBER","⚡"]
    ];
    if(tab==="users"){
      // Online membership is live; offline membership uses the last room visited.
      const roomBots=onlinePanelCache.filter(user=>(user.isAuroraBot||user.isMalBot||user.isBotBot||user.isQuizBot)&&(String(user.peopleRoomId||user.activeRoomId||"")===roomId||String(user.peopleRoomId||"")==="*")&&user.online&&!user.invisible);
      const visibleOnline=onlinePanelCache.filter(user=>!isPeopleBot(user)&&user.online&&!user.invisible&&String(user.activeRoomId||user.roomId||"")===roomId);
      const visibleOffline=onlinePanelCache.filter(user=>!isPeopleBot(user)&&!user.online&&!user.invisible&&String(user.lastRoomId||user.last_room_id||user.roomId||"")===roomId).sort((a,b)=>Number(b.offlineSortAt||b.lastSeen||b.lastActive||0)-Number(a.offlineSortAt||a.lastSeen||a.lastActive||0)||String(a.username||"").localeCompare(String(b.username||"")));
      const renderRankSections=rankSections=>rankSections.map(([rank,emoji])=>{
        const members=visibleOnline.filter(user=>rankSystem.normalize(user.rank)===rank);
        const label=rank==="MEMBER"?"USER":rank.replaceAll("_"," ");
        return members.length?`<section class="people-rank-section"><div class="people-rank-capsule"><span>${emoji} ${esc(label)}</span><b>${members.length}</b></div><div class="online-user-grid">${members.map(user=>renderUserCard(user,true)).join("")}</div></section>`:"";
      }).join("");
      const staffSections=renderRankSections(staffRankSections);
      const memberSections=renderRankSections(memberRankSections);
      const botSection=roomBots.length?`<section class="people-rank-section people-bots-section"><div class="people-rank-capsule"><span>🤖 BOTS</span><b>${roomBots.length}</b></div><div class="online-user-grid">${roomBots.map(user=>renderUserCard(user,true)).join("")}</div></section>`:"";
      const offlineSection=`<section class="people-rank-section people-offline-section"><div class="people-rank-capsule"><span>🌙 OFFLINE</span><b>${visibleOffline.length}</b></div><div class="online-user-grid">${visibleOffline.map(user=>renderUserCard(user,false)).join("")||`<div class="online-empty"><span>No offline members</span></div>`}</div></section>`;
      mcGetById("onlinePanelTitle").textContent="Room users";
      mcGetById("onlineUsers").innerHTML=`<div class="people-rank-groups">${staffSections}${botSection}${memberSections}${offlineSection}</div>`;
    }else{
      list.sort((a,b)=>(a.isAuroraBot?-4:b.isAuroraBot?4:a.isMalBot?-3:b.isMalBot?3:a.isBotBot?-2:b.isBotBot?2:a.isQuizBot?-1:b.isQuizBot?1:0));
      mcGetById("onlinePanelTitle").textContent=esc(title);
      mcGetById("onlineUsers").innerHTML=`<div class="online-user-grid">${list.map(user=>renderUserCard(user)).join("") || `<div class="online-empty"><div>${tab==="staff"?"🛡️":tab==="friends"?"💜":"👥"}</div><b>No users here</b><span>Try another tab.</span></div>`}</div>`;
    }
    const sortSelect=mcGetById("onlineSortMode");if(sortSelect){sortSelect.value=onlineSortMode;sortSelect.onchange=()=>{onlineSortMode=sortSelect.value;renderOnline(onlinePanelTab);};}
    const overallCount=mcGetById("onlineCount");if(overallCount){overallCount.textContent="";overallCount.hidden=true;}
    document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(b=>b.classList.toggle("active",b.dataset.onlineTab===onlinePanelTab));
  }catch(error){
    console.warn("People panel render failed:",error?.message||error);
    const usersList=mcGetById("onlineUsers");
    if(usersList&&!usersList.children.length)usersList.innerHTML=`<div class="online-empty"><div>⚠️</div><b>Could not load users</b><span>Tap the People button to retry.</span></div>`;
  }
}

function openOnlinePanelMenu(){
  modal(`<h2>People panel</h2><p class="muted">Switch between users, all users, room staff, staff and friends.</p><div class="toolbar"><button class="mini" onclick="renderOnline('users');closeModal()">Users</button><button class="mini" onclick="renderOnline('all');closeModal()">All users</button><button class="mini" onclick="renderOnline('roomstaff');closeModal()">Room staff</button><button class="mini" onclick="renderOnline('staff');closeModal()">Staff</button><button class="mini" onclick="renderOnline('friends');closeModal()">Friends</button></div>`);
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
  const dmBody=mcGetById("modalBody");
  const dmLayer=mcGetById("modal")?.querySelector(".dm-panel-layer");
  if(dmBody?.querySelector(".dm-chat-header")){
    if(dmLayer?.classList.contains("is-open")){
      closeModal();
      return;
    }
    if(openDMOverlayElement(panel)){renderOnline();return;}
  }
  panel.classList.toggle("mobile-open");
  if(panel.classList.contains("mobile-open"))renderOnline();
});

document.querySelectorAll("#onlineTabs [data-online-tab]").forEach(btn=>{
  btn.addEventListener("click",()=>renderOnline(btn.dataset.onlineTab));
});

/* ---------------- MESSAGES ---------------- */

function formatMentions(text,skipLoad=false,message=null){
  if(!skipLoad)ensureMentionUsersLoaded();
  const source=String(text||"");
  const raw=esc(source);
  // Only the person explicitly tagged sees the blue highlight. Self-tags,
  // ordinary name mentions, and all DM messages remain unhighlighted.
  const authorId=message?.userId??message?.senderId??message?.user?.id;
  if(!message || String(authorId??"")===String(state.user?.id??""))return raw;
  const ownNames=[state.user?.username,state.user?.displayName]
    .map(value=>String(value||"").trim())
    .filter(value=>value.length>=2);
  if(!ownNames.length)return raw;
  const slash=String.fromCharCode(92);
  const escapePattern=value=>Array.from(value).map(ch=>".*+?^$(){}|[]".includes(ch)||ch===slash?slash+ch:ch).join("");
  const names=Array.from(new Set(ownNames)).sort((a,b)=>b.length-a.length);
  // Mentions are inserted as plain names (without @) by the tag picker.
  // Match both legacy @Name tags and the current plain-name format, but only
  // on word boundaries so ordinary substrings are never highlighted.
  const pattern=new RegExp("(^|[^A-Za-z0-9_])(@?)("+names.map(escapePattern).join("|")+")(?=$|[^A-Za-z0-9_])","gi");
  return raw.replace(pattern,(match,prefix,at,name)=>prefix+'<span class="mention-blue" style="color:#75c5ff!important;background:rgba(52,152,255,.22);border:1px solid rgba(102,183,255,.48);border-radius:5px;padding:1px 4px;font-weight:850!important;text-shadow:0 0 5px rgba(65,160,255,.75),0 0 12px rgba(65,160,255,.45);box-shadow:0 0 8px rgba(65,160,255,.28)">'+at+name+"</span>");
}

function imageMediaPreviewHTML(url,alt="Image",className=""){
 const safe=esc(url),label=esc(alt);
 return '<div class="mc-image-preview '+esc(className)+'"><img class="mc-preview-image" src="'+safe+'" alt="'+label+'" loading="lazy" data-mc-image-view="1"></div>';
}
function hydrateDMAuthenticatedImages(root=document){
 const token=safeStorage.getItem("mc_token");
 const scope=root&&root.querySelectorAll?root:document;
 scope.querySelectorAll("img[data-mc-dm-auth-src]:not([data-mc-dm-loading])").forEach(async image=>{
  const source=image.getAttribute("data-mc-dm-auth-src");
  if(!source)return;
  image.dataset.mcDmLoading="true";
  try{
   const headers={};if(token)headers["x-auth-token"]=token;
   const response=await fetch(source,{method:"GET",headers,credentials:"same-origin",cache:"no-store"});
   if(!response.ok)throw new Error("Private image request failed ("+response.status+")");
   const blob=await response.blob();
   if(!blob.type.startsWith("image/"))throw new Error("Private attachment is not an image");
   const objectUrl=URL.createObjectURL(blob);
   image.src=objectUrl;image.dataset.mcDmObjectUrl=objectUrl;
  }catch(error){console.warn("Could not load private-message image preview:",error?.message||error);image.classList.add("mc-image-load-failed");}
 });
}
if(!window.__MC_DM_AUTH_IMAGE_OBSERVER){
 const observer=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
  if(node.nodeType!==1)return;
  if(node.matches?.("img[data-mc-dm-auth-src]"))hydrateDMAuthenticatedImages(node.parentElement||document);
  else if(node.querySelector?.("img[data-mc-dm-auth-src]"))hydrateDMAuthenticatedImages(node);
 })));
 observer.observe(document.documentElement,{childList:true,subtree:true});
 window.__MC_DM_AUTH_IMAGE_OBSERVER=observer;
}
document.addEventListener("DOMContentLoaded",()=>hydrateDMAuthenticatedImages());
setTimeout(()=>hydrateDMAuthenticatedImages(),0);
function openMCImageViewer(src,alt="Image"){
 if(!src)return;
 document.querySelector(".mc-image-viewer")?.remove();
 const viewer=document.createElement("div");viewer.className="mc-image-viewer";viewer.setAttribute("role","dialog");viewer.setAttribute("aria-modal","true");viewer.setAttribute("aria-label","Image viewer");
 // The sticky site header has a deliberately high stacking order. Keep the
 // image viewer above it and pin its controls inside the safe viewport area.
 Object.assign(viewer.style,{position:"fixed",inset:"0",zIndex:"2147483647",isolation:"isolate"});
 const image=document.createElement("img");image.src=src;image.alt=alt;image.className="mc-image-viewer-image";
 Object.assign(image.style,{maxWidth:"100vw",maxHeight:"100dvh",objectFit:"contain"});

 const close=document.createElement("button");close.type="button";close.className="mc-image-viewer-icon mc-image-viewer-close";close.setAttribute("aria-label","Close image");close.title="Close";close.textContent="✕";
 const download=document.createElement("button");download.type="button";download.className="mc-image-viewer-icon mc-image-viewer-download";download.setAttribute("aria-label","Download image");download.title="Download image";download.textContent="⬇";
 download.addEventListener("click",async event=>{event.stopPropagation();download.disabled=true;download.textContent="…";try{const response=await fetch(src,{credentials:"same-origin"});if(!response.ok)throw new Error("Download failed");const blob=await response.blob();const objectUrl=URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;const extension=(blob.type.split("/")[1]||"jpg").replace(/[^a-z0-9]/gi,"");link.download="maleficent-chat-image."+extension;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),1500);}catch(error){const fallback=document.createElement("a");fallback.href=src;fallback.download="maleficent-chat-image";fallback.target="_blank";fallback.rel="noopener";fallback.click();}finally{download.disabled=false;download.textContent="⬇";}});

 Object.assign(close.style,{position:"fixed",top:"max(14px, env(safe-area-inset-top))",right:"14px",zIndex:"2",pointerEvents:"auto"});
 Object.assign(download.style,{position:"fixed",top:"max(14px, env(safe-area-inset-top))",right:"62px",zIndex:"2",pointerEvents:"auto"});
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
  if(!canFeature("translate_messages")){toast("Translation is not available for your rank.");return;}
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
// Cache quote lookups per immutable message-array snapshot. Rebuilding a Map
// for each quoted message caused repeated linear scans when rendering chat history.
const mcRoomMessageLookupCache=new WeakMap();
const mcDMMessageLookupCache=new WeakMap();
function cachedMessageLookup(messages,cache){
  if(!Array.isArray(messages))return new Map();
  const first=messages[0],last=messages[messages.length-1];
  const cached=cache.get(messages);
  if(cached&&cached.length===messages.length&&cached.first===first&&cached.last===last)return cached.map;
  const map=new Map(messages.map(item=>[String(item?.id||""),item]));
  cache.set(messages,{map,length:messages.length,first,last});
  return map;
}
const roomMessageLookup=messages=>cachedMessageLookup(messages,mcRoomMessageLookupCache);
const dmMessageLookup=messages=>cachedMessageLookup(messages,mcDMMessageLookupCache);


function mcAlbumItems(albumId,messages){return (Array.isArray(messages)?messages:[]).filter(item=>String(item?.albumId||"")===String(albumId)&&item?.attachment?.url&&!item.deleted).sort((x,y)=>Number(x.albumIndex||0)-Number(y.albumIndex||0));}
function mcAlbumPreviewHTML(message,messages,isDM=false){
 const items=mcAlbumItems(message.albumId,messages),first=items[0]||message,url=String(first.attachment?.url||"");
 const image=isDM&&url.startsWith("/uploads/")?'<img class="mc-album-cover" data-mc-dm-auth-src="'+esc(url)+'" alt="Photo album" loading="lazy">':'<img class="mc-album-cover" src="'+esc(url)+'" alt="Photo album" loading="lazy">';
 const total=Math.max(items.length,Number(message.albumCount)||1),more=Math.max(0,total-1);
 return '<button type="button" class="mc-photo-album" data-mc-album-open="'+esc(message.albumId)+'" data-mc-album-dm="'+(isDM?'1':'0')+'" aria-label="Open album with '+total+' photos"><span class="mc-album-stack mc-album-stack-back"></span><span class="mc-album-stack mc-album-stack-mid"></span><span class="mc-album-cover-wrap">'+image+(more?'<span class="mc-album-more">+'+more+' more</span>':'')+'</span></button><div class="mc-album-caption"><span>▧ '+total+' photos</span><span>Tap to view</span></div>';
}
function mcOpenPhotoAlbum(albumId,isDM){
 const list=mcAlbumItems(albumId,isDM?state.dmMessages:state.messages);if(!list.length)return;
 let index=0;document.getElementById("mc-photo-album-viewer")?.remove();
 const overlay=document.createElement("div");overlay.id="mc-photo-album-viewer";overlay.className="mc-photo-album-viewer";
 overlay.innerHTML='<button type="button" class="mc-album-close" aria-label="Close">×</button><button type="button" class="mc-album-prev" aria-label="Previous photo">‹</button><div class="mc-album-stage"><img alt="Album photo"></div><button type="button" class="mc-album-next" aria-label="Next photo">›</button><div class="mc-album-counter"></div>';
 document.body.appendChild(overlay);const img=overlay.querySelector("img"),counter=overlay.querySelector(".mc-album-counter");
 const show=()=>{const item=list[index],url=String(item.attachment?.url||"");img.removeAttribute("data-mc-dm-auth-src");img.removeAttribute("data-mc-dm-loading");img.src="";if(isDM&&url.startsWith("/uploads/")){img.dataset.mcDmAuthSrc=url;hydrateDMAuthenticatedImages(overlay);}else img.src=url;counter.textContent=(index+1)+" / "+list.length;overlay.querySelector(".mc-album-prev").disabled=index===0;overlay.querySelector(".mc-album-next").disabled=index===list.length-1;};
 overlay.querySelector(".mc-album-close").onclick=()=>overlay.remove();overlay.querySelector(".mc-album-prev").onclick=()=>{index=Math.max(0,index-1);show();};overlay.querySelector(".mc-album-next").onclick=()=>{index=Math.min(list.length-1,index+1);show();};overlay.addEventListener("click",e=>{if(e.target===overlay)overlay.remove();});let touchStartX=0;overlay.addEventListener("touchstart",e=>{touchStartX=e.changedTouches?.[0]?.clientX||0;},{passive:true});overlay.addEventListener("touchend",e=>{const delta=(e.changedTouches?.[0]?.clientX||0)-touchStartX;if(Math.abs(delta)>45){if(delta<0)overlay.querySelector(".mc-album-next").click();else overlay.querySelector(".mc-album-prev").click();}},{passive:true});
 const key=e=>{if(!document.getElementById("mc-photo-album-viewer")){document.removeEventListener("keydown",key);return;}if(e.key==="Escape")overlay.remove();if(e.key==="ArrowLeft")overlay.querySelector(".mc-album-prev").click();if(e.key==="ArrowRight")overlay.querySelector(".mc-album-next").click();};document.addEventListener("keydown",key);show();
}
if(!window.__mcAlbumClickBound){window.__mcAlbumClickBound=true;document.addEventListener("click",e=>{const b=e.target.closest("[data-mc-album-open]");if(b)mcOpenPhotoAlbum(b.dataset.mcAlbumOpen,b.dataset.mcAlbumDm==="1");});}
if(!document.getElementById("mc-photo-album-style")){const st=document.createElement("style");st.id="mc-photo-album-style";st.textContent=".mc-photo-album{position:relative;display:block;width:min(100%,330px);aspect-ratio:1.25;border:0;background:transparent;padding:8px 9px 12px 4px;cursor:pointer;text-align:left}.mc-album-stack,.mc-album-cover-wrap{position:absolute;inset:8px 12px 12px 4px;border-radius:14px;overflow:hidden}.mc-album-stack-back{background:var(--panel-2);border:1px solid var(--border);transform:translate(8px,-7px) rotate(3deg)}.mc-album-stack-mid{background:var(--panel-2);border:1px solid var(--border);transform:translate(4px,-3px) rotate(1.5deg)}.mc-album-cover-wrap{border:1px solid var(--border-strong);box-shadow:0 7px 22px #0003}.mc-album-cover{width:100%;height:100%;object-fit:cover;display:block}.mc-album-more{position:absolute;right:10px;bottom:10px;padding:7px 11px;border-radius:11px;background:rgba(12,14,20,.82);color:#fff;font-size:13px;font-weight:800;backdrop-filter:blur(8px)}.mc-album-caption{display:flex;justify-content:space-between;gap:12px;width:min(100%,330px);font-size:11px;color:var(--muted);padding:0 2px 2px}.mc-photo-album-viewer{position:fixed;z-index:100000;inset:0;background:rgba(0,0,0,.96);display:flex;align-items:center;justify-content:center;padding:58px 54px 64px;box-sizing:border-box}.mc-album-stage{width:100%;height:100%;display:flex;align-items:center;justify-content:center}.mc-album-stage img{max-width:100%;max-height:100%;object-fit:contain}.mc-album-close,.mc-album-prev,.mc-album-next{position:absolute;border:0;border-radius:50%;background:rgba(255,255,255,.15);color:white;width:42px;height:42px;font-size:28px;display:grid;place-items:center}.mc-album-close{top:14px;right:14px}.mc-album-prev{left:8px}.mc-album-next{right:8px}.mc-album-prev:disabled,.mc-album-next:disabled{opacity:.2}.mc-album-counter{position:absolute;bottom:20px;left:0;right:0;text-align:center;color:white;font-size:13px}";document.head.appendChild(st);}

function messageHTML(message) {
  ensureCustomisedTextEffectsStyles();
  if(message?.albumId&&Number(message.albumIndex)>0)return "";
  const isOwnMessage=String(message?.userId||"")===String(state.user?.id||"");
  const ownSettings=isOwnMessage?(state.user?.settings||{}):{};
  const effectiveBubbleColor=isOwnMessage?String(ownSettings.bubbleColor||state.user?.bubbleColor||message?.bubbleColor||""): "";
  const effectiveTextColor=isOwnMessage?String(ownSettings.messageTextColor||state.user?.messageTextColor||message?.messageTextColor||""):String(message?.messageTextColor||"");
  const effectiveMessageFont=isOwnMessage?String(ownSettings.messageFont||state.user?.messageFont||message?.messageFont||""):String(message?.messageFont||"");
  const phillipIdentity=[message?.bot,message?.username,message?.displayName,message?.senderName,message?.name].some(value=>/^@?phillip(?:\\b|[-_ ])?/i.test(String(value||"").trim()));
  const isPhillipMessage=!!(message?.isPhillipBot||message?.isPhillip||message?.isPhillipUser||phillipIdentity);
  // Phillip follows Aurora's standard bot-message typography and never inherits a user's custom font size.
  const effectiveMessageFontSize=isPhillipMessage?12:Math.max(12,Math.min(32,Number(isOwnMessage?(ownSettings.messageFontSize||message?.messageFontSize):(message?.messageFontSize))||12));
  const effectiveTextEffect=isOwnMessage?String(ownSettings.messageTextEffect||state.user?.messageTextEffect||message?.messageTextEffect||""):String(message?.messageTextEffect||"");
  const safeBubbleColor=/^#[0-9a-f]{6}$/i.test(effectiveBubbleColor)?effectiveBubbleColor:"";
  const safeTextColor=/^#[0-9a-f]{6}$/i.test(effectiveTextColor)?effectiveTextColor:"";
  const safeTextEffect=["glow","shimmer","pulse","rainbow","shadow-aura"].includes(effectiveTextEffect)?effectiveTextEffect:"";
  const messageVisualStyle=(safeTextColor?"color:"+esc(safeTextColor)+" !important;":"")+(effectiveMessageFont?"font-family:"+esc(effectiveMessageFont)+" !important;":"")+"font-size:"+effectiveMessageFontSize+"px !important;";
  if(isFireworksWishMessage(message))return "";
  if(message?.quizWinner||message?.quizAnswerReveal){
    const winner=!!message.quizWinner;
    const color=winner?"#35e68b":"#ff525f";
    const heading=winner?"🏆 ROUND WINNER":"⏰ NO CORRECT ANSWER";
    const cleanText=String(message.text||"").replace(/\*\*/g,"");
    return `<div class="message bot-welcome-message mc-quiz-result ${winner?"mc-quiz-result-winner":"mc-quiz-result-unanswered"}" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble" style="border-color:${color};box-shadow:0 0 18px ${color}44,inset 0 0 14px ${color}12">
        <div class="bot-welcome-byline"><img src="/quiz-bot-avatar.webp" alt="" loading="lazy" style="width:25px;height:25px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:6px"> Quiz bot</div>
        <div class="mc-quiz-result-heading" style="color:${color} !important;-webkit-text-fill-color:${color} !important;text-shadow:0 0 8px ${color},0 0 18px ${color}88 !important">${heading}</div>
        <div class="mc-quiz-result-copy" style="color:${color} !important;-webkit-text-fill-color:${color} !important;text-shadow:0 0 8px ${color},0 0 18px ${color}88 !important">${esc(cleanText)}</div>
      </div>
    </div>`;
  }
  if(message?.joinChatPanel && String(message.bot||message.username)==="Bot"){
    const joinUrl=String(message.joinChatUrl||"https://knightpulse.up.railway.app/");
    return `<div class="message bot-welcome-message bot-join-chat-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble">
        <div class="bot-welcome-byline">🤖 SYSTEM BOT</div>
        <a class="bot-welcome-glow bot-join-chat-glow" href="${esc(joinUrl)}" target="_blank" rel="noopener noreferrer">⚔️ JOIN KNIGHTPULSE</a>
      </div>
    </div>`;
  }
  const mcCommandUser=(username,displayName)=>{
    const key=String(username||"").replace(/^@/,"").trim().toLocaleLowerCase();
    const cached=mcCachedOnlineUserByUsername(key)
      ||(String(state.user?.username||"").trim().toLocaleLowerCase()===key?state.user:null);
    return cached||{username:username||"",displayName:displayName||username||"User",avatar:""};
  };
  const mcCommandAvatar=(username,displayName,avatarOverride,userId)=>{
    const person=mcCommandUser(username,displayName);
    return avatar({id:userId||person.id,username:person.username||username||"",displayName:person.displayName||displayName||username||"User",avatar:avatarOverride||person.avatar||person.profile_data?.avatar||""},"avatar mc-command-avatar");
  };
  const mcCommandMarkedAvatar=(username,displayName,avatarOverride,userId)=>{
    return '<span class="mc-command-marked-avatar">'+mcCommandAvatar(username,displayName,avatarOverride,userId)+'<span class="mc-command-avatar-cross" aria-label="Punched target">✖</span></span>';
  };
  const mcCommandCss='<style>.mc-command-card{width:min(100%,390px);box-sizing:border-box;margin:5px auto;padding:16px 17px;border:1px solid var(--mc-accent);border-radius:19px;background:linear-gradient(145deg,rgba(255,255,255,.075),rgba(255,255,255,.018)),var(--surface-secondary,rgba(25,25,35,.94));box-shadow:0 8px 28px rgba(0,0,0,.2),0 0 18px color-mix(in srgb,var(--mc-accent) 20%,transparent);text-align:center;overflow:hidden;color:var(--text-primary,inherit)}.mc-command-kicker{font-size:10px;letter-spacing:2px;font-weight:800;text-transform:uppercase;opacity:.72;margin-bottom:8px}.mc-command-title{font-size:19px;line-height:1.2;font-weight:900;letter-spacing:.5px;color:var(--mc-accent);text-shadow:0 0 15px color-mix(in srgb,var(--mc-accent) 45%,transparent)}.mc-command-subject{font-size:13px;font-weight:750;margin-top:8px;overflow-wrap:anywhere}.mc-command-copy{font-size:13px;line-height:1.55;margin-top:9px;overflow-wrap:anywhere}.mc-command-metric{font-size:29px;font-weight:900;line-height:1.1;color:var(--mc-accent);margin:8px 0}.mc-command-track{height:11px;border-radius:99px;background:rgba(128,128,128,.2);overflow:hidden;margin:10px 0 4px}.mc-command-fill{height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--mc-accent),var(--mc-accent-2));box-shadow:0 0 12px var(--mc-accent);transition:width .7s ease}.mc-command-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:13px}.mc-command-stat{min-width:0;padding:9px 5px;border-radius:12px;background:rgba(128,128,128,.1);font-size:11px;overflow-wrap:anywhere}.mc-command-stat b{display:block;font-size:14px;margin-top:4px}.mc-command-divider{height:1px;background:linear-gradient(90deg,transparent,var(--mc-accent),transparent);opacity:.45;margin:12px 0}.mc-command-avatar{width:62px;height:62px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 5px;border:2px solid var(--mc-accent);box-shadow:0 0 17px color-mix(in srgb,var(--mc-accent) 45%,transparent)}.mc-command-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}.mc-command-profile{display:flex;align-items:center;gap:12px;text-align:left;padding:10px;border-radius:14px;background:rgba(128,128,128,.1);margin-top:12px}.mc-command-profile .mc-command-avatar{flex:0 0 58px;width:58px;height:58px;margin:0}.mc-command-profile-copy{min-width:0;flex:1}.mc-command-profile-copy b{display:block;font-size:14px;overflow-wrap:anywhere}.mc-command-profile-copy small{display:block;font-size:11px;opacity:.7;margin-top:3px}.mc-command-rose .mc-command-icon{font-size:62px;line-height:1.2;margin:8px auto;filter:drop-shadow(0 0 16px #fb7185);animation:mcCommandRose 3s ease-in-out infinite}@keyframes mcCommandRose{50%{transform:translateY(-4px) rotate(-4deg)}}.mc-command-punch .mc-command-card{--mc-accent:#777 !important;--mc-accent-2:#a3a3a3 !important;border-color:rgba(150,150,150,.35);box-shadow:0 8px 26px rgba(0,0,0,.28)}.mc-command-punch .mc-command-title{color:#ff1738 !important;text-shadow:0 0 5px rgba(255,0,35,.95),0 0 13px rgba(220,0,30,.85),0 0 25px rgba(170,0,20,.7);animation:none}.mc-command-punch .mc-command-kicker,.mc-command-punch .mc-command-profile-copy b,.mc-command-punch .mc-command-profile-copy small,.mc-command-punch .mc-command-copy{color:#e31332 !important;text-shadow:0 0 5px rgba(255,0,35,.75),0 0 12px rgba(180,0,20,.55)}.mc-command-punch .mc-command-avatar,.mc-command-punch .mc-command-avatar img{filter:grayscale(1) !important}.mc-command-punch .mc-command-profile{background:rgba(80,0,12,.13);border:1px solid rgba(220,0,35,.22)}.mc-command-punch .mc-command-divider{background:linear-gradient(90deg,transparent,#d00025,transparent);box-shadow:0 0 9px rgba(255,0,35,.7);opacity:1}.mc-command-marked-avatar{position:relative;display:inline-flex;flex:0 0 58px;width:58px;height:58px;align-items:center;justify-content:center}.mc-command-marked-avatar .mc-command-avatar{margin:0 !important}.mc-command-avatar-cross{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#ef4444;font-size:43px;font-weight:1000;line-height:1;text-shadow:0 1px 4px #000,0 0 8px rgba(239,68,68,.65);pointer-events:none}.mc-command-roast .mc-command-copy{color:#aeb4bd !important}.mc-command-roast .mc-command-title{color:#d1d5db;text-shadow:none}.mc-command-turn .mc-command-card{--mc-accent:#a78bfa !important;--mc-accent-2:#7c3aed !important;border-color:rgba(167,139,250,.42);box-shadow:0 8px 28px rgba(76,29,149,.24)}.mc-command-turn .mc-command-title{color:#c4b5fd;text-shadow:0 0 12px rgba(167,139,250,.65)}.mc-command-turn .mc-command-avatar{transform:rotate(180deg);transition:transform .35s ease}.mc-command-turn .mc-command-profile{background:rgba(109,40,217,.12);border:1px solid rgba(167,139,250,.25)}.mc-command-turn .mc-command-divider{background:linear-gradient(90deg,transparent,#a78bfa,transparent);box-shadow:0 0 9px rgba(167,139,250,.5);opacity:1}.mc-command-convert .mc-command-card{width:min(100%,340px);padding:9px 12px;border-radius:14px;text-align:left;margin:4px auto}.mc-command-convert .mc-command-kicker{margin:0 0 7px;letter-spacing:1px}.mc-command-convert-row{display:flex;align-items:center;gap:9px;min-width:0}.mc-command-convert .mc-command-avatar{width:34px;height:34px;flex:0 0 34px;margin:0;border-width:1.5px}.mc-command-convert-copy{min-width:0;flex:1;display:flex;align-items:center;justify-content:space-between;gap:8px}.mc-command-convert-name{font-size:13px;font-weight:800;overflow-wrap:anywhere}.mc-command-convert-amount{font-size:12px;font-weight:800;color:var(--mc-accent-2);white-space:nowrap}@media(max-width:420px){.mc-command-card{padding:14px 12px}}</style>';
  const mcCommandCard=(kind,accent,accent2,inner)=>'<div class="message bot-welcome-message mc-command-message mc-command-'+kind+'" data-mid="'+esc(message.id)+'">'+mcCommandCss+'<div class="mc-command-card" style="--mc-accent:'+accent+';--mc-accent-2:'+(accent2||accent)+'">'+inner+'</div></div>';
  if(message?.walletCommand && String(message.bot||message.username)==="Bot"){
    const convertedDiamonds=Math.max(0,Number(message.walletCommandDiamonds)||0);
    const convertedGold=Math.max(0,Number(message.walletCommandGold)||convertedDiamonds*100);
    const convertedUsername=String(message.walletCommandUsername||"User");
    return mcCommandCard("convert","#60a5fa","#a7f3d0",'<div class="mc-command-kicker">🤖 BOT · DIAMOND CONVERSION</div><div class="mc-command-convert-row">'+mcCommandAvatar(convertedUsername,convertedUsername,message.walletCommandUserAvatar,message.walletCommandUserId)+'<div class="mc-command-convert-copy"><span class="mc-command-convert-name">@'+esc(convertedUsername)+'</span><span class="mc-command-convert-amount">💎 '+convertedDiamonds.toLocaleString()+' → 🪙 '+convertedGold.toLocaleString()+'</span></div></div>');
  }
  if(message?.welcomeBack && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("welcome","#f472b6","#a78bfa",'<div class="mc-command-kicker">🤖 Bot · A warm welcome</div><div class="mc-command-title">✦ WELCOME BACK ✦</div><div class="mc-command-profile">'+mcCommandAvatar(message.welcomeTargetUsername,message.welcomeTargetDisplayName,message.welcomeTargetAvatar,message.welcomeTargetId)+'<div class="mc-command-profile-copy"><b>'+esc(message.welcomeTargetDisplayName||message.welcomeTargetUsername||"")+'</b><small>@'+esc(message.welcomeTargetUsername||"")+'</small><div class="mc-command-copy">The room is brighter with you here. 💗</div></div></div>');
  }
  if(message?.abrakadabraCommand && String(message.bot||message.username)==="Bot"){
    const delta=Number(message.abrakadabraDelta)||0;
    const positive=delta>0,negative=delta<0;
    const change=(delta>0?"+":delta<0?"−":"")+Math.abs(delta).toLocaleString();
    const before=Math.max(0,Number(message.abrakadabraBeforeGold)||0);
    const after=Math.max(0,Number(message.abrakadabraAfterGold)||0);
    return mcCommandCard("abrakadabra","#a78bfa","#60a5fa",
      '<div class="mc-command-kicker">🤖 Bot · Gold luck</div><div class="mc-command-title">🪄 ABRAKADABRA</div>'+
      '<div class="mc-command-profile">'+mcCommandAvatar(message.abrakadabraUsername,message.abrakadabraDisplayName,message.abrakadabraAvatar,message.abrakadabraUserId)+'<div class="mc-command-profile-copy"><b>'+esc(message.abrakadabraDisplayName||message.abrakadabraUsername||"User")+'</b><small>@'+esc(message.abrakadabraUsername||"")+'</small><div class="mc-command-copy">'+(positive?"✨ Magic worked in their favour!":negative?"🍂 The magic took some Gold away.":"✨ Their Gold balance stayed the same.")+'</div></div></div>'+
      '<div class="mc-command-grid"><div class="mc-command-stat">BEFORE<b>'+before.toLocaleString()+' Gold</b></div><div class="mc-command-stat">CHANGE<b style="color:'+(positive?"#6ee7b7":negative?"#fda4af":"#c4b5fd")+'">'+change+' Gold</b></div><div class="mc-command-stat">NOW<b>'+after.toLocaleString()+' Gold</b></div></div>');
  }
  if(message?.punchCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("punch","#777777","#a3a3a3",'<div class="mc-command-kicker">SYSTEM · PUNCH</div><div class="mc-command-title">✖ PUNCHED</div><div class="mc-command-profile">'+mcCommandMarkedAvatar(message.punchTargetUsername,message.punchTargetDisplayName,message.punchTargetAvatar,message.punchTargetId)+'<div class="mc-command-profile-copy"><b>'+esc(message.punchTargetDisplayName||message.punchTargetUsername||"User")+'</b><small>@'+esc(message.punchTargetUsername||"")+'</small><div class="mc-command-copy">'+esc(message.punchActorDisplayName||message.punchActorUsername||"Someone")+' landed the hit.</div></div></div><div class="mc-command-divider"></div><div class="mc-command-copy">2-minute timeout applied.</div>');
  }
  if(message?.turnCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("turn","#a78bfa","#7c3aed",'<div class="mc-command-kicker">SYSTEM · REALITY FLIP</div><div class="mc-command-title">🙃 TURNED UPSIDE DOWN</div><div class="mc-command-profile">'+mcCommandAvatar(message.turnTargetUsername,message.turnTargetDisplayName,message.turnTargetAvatar,message.turnTargetId)+'<div class="mc-command-profile-copy"><b>'+esc(message.turnTargetDisplayName||message.turnTargetUsername||"User")+'</b><small>@'+esc(message.turnTargetUsername||"")+'</small><div class="mc-command-copy">'+esc(message.turnActorDisplayName||"Someone")+' turned your world upside down.</div></div></div><div class="mc-command-divider"></div><div class="mc-command-copy">Main chat and all rooms are flipped for 2 minutes. ↕</div>');
  }
  if(message?.breadCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("bread","#f59e0b","#fcd34d",'<div class="mc-command-kicker">🤖 Bot · A little treat</div><div class="mc-command-title">🍞 FOR YOU</div><div class="mc-command-subject">'+esc(message.breadTargetDisplayName||message.breadTargetUsername||"")+'</div><div class="mc-command-copy">Freshly served with a little warmth. ✨</div>');
  }
  if(message?.brainCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("brain","#a78bfa","#60a5fa",'<div class="mc-command-kicker">🤖 Bot · Mind scan</div><div class="mc-command-title">🧠 BRAIN POWER</div><div class="mc-command-subject">'+esc(message.brainTargetDisplayName||message.brainTargetUsername||"")+'</div><div class="mc-command-copy">A mind of its own. Keep those ideas coming! ✨</div>');
  }
  if(message?.roseCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("rose","#fb7185","#e879f9",'<div class="mc-command-kicker">🤖 Bot · A flower for you</div><div class="mc-command-title">🌹 FOR YOU</div><div class="mc-command-icon">🌹</div><div class="mc-command-subject">'+esc(message.roseTargetDisplayName||message.roseTargetUsername||"")+'</div><div class="mc-command-copy">A little beauty, chosen just for you. ❤️</div>');
  }

  if(message?.bankCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("bank","#eab308","#f59e0b",'<div class="mc-command-kicker">🤖 Bot · Your wallet</div><div class="mc-command-title">🏦 BANK SUMMARY</div><div class="mc-command-subject">'+esc(message.bankUsername||"User")+'</div><div class="mc-command-grid"><div class="mc-command-stat">💎 Diamonds<b>'+Math.max(0,Number(message.bankDiamonds)||0).toLocaleString()+'</b></div><div class="mc-command-stat">🪙 Gold<b>'+Math.max(0,Number(message.bankGold)||0).toLocaleString()+'</b></div><div class="mc-command-stat">⭐ Level<b>'+Math.max(1,Number(message.bankLevel)||1)+'</b></div></div><div class="mc-command-copy">'+Math.max(0,Number(message.bankXp)||0).toLocaleString()+' XP earned</div>');
  }
  if(message?.stealCommand && String(message.bot||message.username)==="Bot"){
    const outcome=String(message.stealOutcome||"");
    const color=outcome==="success"?"#34d399":outcome==="reverse"?"#c084fc":outcome==="bail"?"#fb7185":outcome==="draw"?"#60a5fa":"#fbbf24";
    const heading=outcome==="success"?"💰 HEIST SUCCESS":outcome==="reverse"?"🔄 REVERSE LOOT":outcome==="bail"?"🚨 BAIL FEE":outcome==="draw"?"⚖️ IT'S A DRAW":"🪙 EMPTY VAULT";
    return mcCommandCard("steal",color,"#f59e0b",'<div class="mc-command-kicker">🤖 Bot · Heist report</div><div class="mc-command-title">'+heading+'</div><div class="mc-command-profile">'+mcCommandAvatar(message.stealTargetUsername,message.stealTargetUsername,message.stealTargetAvatar,message.stealTargetId)+'<div class="mc-command-profile-copy"><b>@'+esc(message.stealTargetUsername||"User")+'</b><small>Target</small><div class="mc-command-copy">'+esc(message.stealActorUsername||"Someone")+' · '+esc(message.stealAmount||0)+' '+(message.stealCurrency==="DIAMONDS"?"Diamonds":"Gold")+'</div></div></div><div class="mc-command-divider"></div><div class="mc-command-copy">'+esc(message.text||"")+'</div>');
  }
  if(message?.roastCommand && String(message.bot||message.username)==="Bot"){
    return mcCommandCard("roast","#fb923c","#f43f5e",'<div class="mc-command-kicker">🤖 Bot · Friendly fire</div><div class="mc-command-title">🔥 ROAST REPORT</div><div class="mc-command-profile">'+mcCommandAvatar(message.roastTargetUsername,message.roastTargetDisplayName,message.roastTargetAvatar,message.roastTargetId)+'<div class="mc-command-profile-copy"><b>'+esc(message.roastTargetDisplayName||message.roastTargetUsername||"User")+'</b><small>@'+esc(message.roastTargetUsername||"")+'</small></div></div><div class="mc-command-divider"></div><div class="mc-command-copy mc-command-deadly-lines">'+esc(message.text||"").replace(/\n/g,"<br>")+'</div>');
  }
  if(message?.auraCommand && String(message.bot||message.username)==="Bot"){
    const score=Math.max(0,Math.min(100,Number(message.auraScore)||0));
    const color=/^#[0-9a-f]{6}$/i.test(String(message.auraColor||""))?message.auraColor:"#a855f7";
    return mcCommandCard("aura",color,"#60a5fa",'<div class="mc-command-kicker">🤖 Bot · Aura scan</div><div class="mc-command-title">'+esc(message.auraName||"MYSTERIOUS ENERGY")+'</div><div class="mc-command-profile">'+mcCommandAvatar(message.auraTargetUsername,message.auraTargetDisplayName,message.auraTargetAvatar,message.auraTargetId)+'<div class="mc-command-profile-copy"><b>'+esc(message.auraTargetDisplayName||message.auraTargetUsername||"User")+'</b><small>@'+esc(message.auraTargetUsername||"")+'</small></div></div><div class="mc-command-metric">'+score+'%</div><div class="mc-command-track" role="img" aria-label="Aura score '+score+'%"><div class="mc-command-fill" style="width:'+score+'%"></div></div><div class="mc-command-copy">'+esc(message.auraVibe||"A mysterious presence.")+'</div>');
  }
  if(message?.shipCompatibility && String(message.bot||message.username)==="Bot"){
    const percent=Math.max(0,Math.min(100,Number(message.shipCompatibilityPercent)||0));
    const names=Array.isArray(message.shipDisplayNames)?message.shipDisplayNames:(Array.isArray(message.shipUsernames)?message.shipUsernames:[]);
    const profiles=Array.isArray(message.shipProfiles)?message.shipProfiles:[];
    const colors=percent<25?["#64748b","#94a3b8"]:percent<45?["#ef4444","#fb923c"]:percent<65?["#f59e0b","#facc15"]:percent<85?["#22c55e","#06b6d4"]:["#ec4899","#a855f7"];
    const test=String(message.shipCompatibilityTest|| (percent<25?"A chaotic duo! Opposites attract, but sparks may fly. ⚡":percent<45?"A curious match! You have surprises to discover together. ✨":percent<65?"A sweet connection! Chemistry could grow. 💗":percent<85?"A lovely match! Your energies click naturally. 🥰":"A match made in magic! The chemistry is off the charts. 💞"));
    const people=profiles.length?profiles:[{displayName:names[0]||"User",username:(message.shipUsernames||[])[0]||"user"},{displayName:names[1]||"",username:(message.shipUsernames||[])[1]||""}];
    const person=(p,i)=>`<div class="bot-ship-person"><div class="bot-ship-avatar">${avatar({id:p.id,displayName:p.displayName||names[i]||"User",username:p.username||"",avatar:p.avatar||""},"avatar ship-avatar")}</div><b>${esc(p.displayName||names[i]||"User")}</b><small>@${esc(p.username||"user")}</small></div>`;
    return `<div class="message bot-welcome-message bot-ship-message" data-mid="${esc(message.id)}">
      <style>
        @keyframes mcShipGradient{0%{background-position:0% 50%}100%{background-position:200% 50%}}
        .bot-ship-upgraded{width:min(100%,390px);text-align:center;overflow:hidden}
        .bot-ship-couple{display:grid;grid-template-columns:1fr 42px 1fr;align-items:center;gap:6px;margin:16px 0}
        .bot-ship-person{min-width:0;display:flex;flex-direction:column;align-items:center;gap:5px}
        .bot-ship-avatar{width:76px;height:76px;border-radius:50%;padding:3px;background:linear-gradient(135deg,${colors[0]},${colors[1]});box-shadow:0 0 18px ${colors[0]}55}
        .bot-ship-avatar .ship-avatar{width:100%;height:100%;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:26px;background:var(--surface-secondary,#252538)}
        .bot-ship-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}
        .bot-ship-person b{font-size:13px;max-width:100%;overflow-wrap:anywhere}
        .bot-ship-person small{font-size:11px;opacity:.7;max-width:100%;overflow-wrap:anywhere}
        .bot-ship-heart{font-size:30px;color:#f43f75;text-shadow:0 0 16px #f43f7588;animation:mcShipPulse 1.4s ease-in-out infinite}
        @keyframes mcShipPulse{50%{transform:scale(1.18)}}
        .bot-ship-upgraded .bot-ship-track{height:13px;border-radius:99px;overflow:hidden;background:rgba(128,128,128,.2);margin:8px 0}
        .bot-ship-upgraded .bot-ship-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,${colors[0]},${colors[1]},#f472b6);background-size:200% 100%;animation:mcShipGradient 2.5s linear infinite;transition:width .8s ease}
        .bot-ship-reading{margin-top:12px;padding:13px;border-radius:14px;background:rgba(160,100,180,.12);border:1px solid ${colors[0]}55;line-height:1.5;font-size:13px}
      </style>
      <div class="bot-welcome-bubble bot-ship-bubble bot-ship-upgraded">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow bot-ship-heading">💕 LOVE COMPATIBILITY</div>
        <div class="bot-ship-couple">${person(people[0],0)}<div class="bot-ship-heart">❤️</div>${person(people[1],1)}</div>
        <div class="bot-ship-percent" style="color:${colors[0]};font-size:25px;font-weight:800">${percent}%</div>
        <div class="bot-ship-track" role="img" aria-label="Compatibility ${percent}%"><div class="bot-ship-fill" style="width:${percent}%"></div></div>
        <div class="bot-ship-reading"><b>✨ ${percent>=85?"A Match Made in Magic!":percent>=65?"A Lovely Match!":percent>=45?"A Sweet Connection!":percent>=25?"A Curious Match!":"A Chaotic Duo!"}</b><div>${esc(test)}</div></div>
      </div>
    </div>`;
  }
  if(message?.welcomeBack && String(message.bot||message.username)==="Bot"){
    return `<div class="message bot-welcome-message" data-mid="${esc(message.id)}">
      <div class="bot-welcome-bubble">
        <div class="bot-welcome-byline">🤖 Bot</div>
        <div class="bot-welcome-glow">WELCOME BACK</div>
        <div class="bot-welcome-username">${esc(message.welcomeTargetDisplayName||message.welcomeTargetUsername||"")}</div>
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
      systemBody=`<button class="system-message-user-link" type="button" onclick="openUser('${esc(message.profileUserId)}')" aria-label="Open ${esc(profileName)}'s profile">${esc(profileName)}</button>&nbsp;${esc(roomSuffix.trimStart())}`;
    }
    return `<div class="system-message${systemAvatar ? " system-message-with-avatar" : ""}" data-mid="${esc(message.id)}"><span>✦</span>${systemAvatar}<b>${systemBody}</b><small>${fmt(message.time)}</small></div>`;
  }
  const user = {
    id: message.userId,
    username: message.username,
    displayName: message.displayName,
    rank: message.rank,
    avatar: message.avatar || "",
    isBotBot:!!message.isBotBot,anonymous:!!message.anonymous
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

  // Room sticker records are explicitly typed; render their image even if a
  // legacy message payload omitted the boolean stickerMedia flag.
  if(message.type==="sticker" && message.attachment?.url && String(message.attachment.type||"").startsWith("image/")){
    const stickerUrl=String(message.attachment.url);
    attachment='<img class="mc-sent-sticker'+(message.stickerPackId?' mc-packed-sticker-art':'')+'" src="'+esc(stickerUrl)+'" alt="Sticker" loading="lazy" decoding="async">';
  }

  if (message.attachment) {
    const type=String(message.attachment.type||""),url=message.attachment.url||"";
    if(type==="video/youtube"&&message.attachment.videoId){
      attachment=youtubePreviewHTML(message.attachment.videoId,message.attachment.name||"YouTube video");
    }else if(type.startsWith("video/")){
      attachment='<video class="message-video-attachment mc-compact-video" controls playsinline preload="metadata" src="'+esc(url)+'"></video>';
    }else if(type.startsWith("image/")){
      attachment=(message.type==="sticker"||message.stickerMedia)?'<img class="mc-sent-sticker'+(message.stickerPackId?' mc-packed-sticker-art':'')+'" data-motion="'+(message.stickerPackId?((Number(String(message.stickerId||"").match(/(\d+)$/)?.[1]||1)-1)%4)+1:0)+'" src="'+esc(url)+'" alt="Sticker" loading="lazy" decoding="async">':imageMediaPreviewHTML(url,"Attachment","main-image-preview");
    }else if(type.startsWith("audio/")){
      const filteredVoice=/^voice-note-filtered-/i.test(String(message.attachment.name||""));attachment=(filteredVoice?'<span class="mc-filtered-voice-indicator" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;opacity:.8;margin:2px 0" title="This voice note uses a voice effect">🎚️ Filtered voice</span>':'')+'<audio class="mc-compact-audio" controls preload="metadata" src="'+esc(url)+'"></audio>';
    }else{
      attachment='<a class="mc-file-preview" href="'+esc(url)+'" target="_blank" rel="noopener" download><span class="mc-file-icon">📎</span><span class="mc-file-info"><b>'+esc(message.attachment.name||"Attachment")+'</b><small>Download file</small></span><span class="mc-file-download">⬇</span></a>';
    }
  }

  return `
    <div
      class="msg ${String(message.userId)===String(state.user?.id)?"mine own-message":"theirs"}"
      style="${safeBubbleColor?"--mc-own-bubble-color:"+esc(safeBubbleColor)+";":""}"
      data-mid="${esc(message.id)}"
      data-mc-effect="${esc(message.effectId||"")}"
    >
      <button class="message-avatar-button" onclick="openQuickUserCard('${esc(user.id)}',this)" title="Quick profile actions">${avatar(user,"avatar dm-peer-avatar")}</button>

      <div class="msg-body">

        <div class="msg-top">
          <span class="msg-time-side">${fmt(message.time)}${message.edited ? " · edited" : ""}</span>
          <span class="msg-author-group">
            ${(!!message.isQuizBot||message.username==="Quiz bot"||message.bot==="Quiz bot")?'<span class="online-user-rank-badge mc-quiz-bot-message-badge" title="Quiz bot" aria-label="Quiz bot">🤖</span>':rankBadgeIcon(message.rank).replace("online-user-rank-badge","message-rank-floating")}
            <button class="message-author tag-author mc-username-effect-target mc-name-color-target" data-username="${esc(message.username)}" data-user-id="${esc(message.userId||user.id||"")}" data-name-color="${esc(message.usernameColor||message.profileColor||'')}" data-name-gradient="${esc(message.usernameColorGradient||'')}" data-name-animation="${esc(message.usernameColorEffect||'none')}" data-color-effect="${esc(message.usernameColorEffect||'none')}" data-mc-effect="${esc(message.usernameDecorationEffect||'')}" data-decoration-effect="${esc(message.usernameDecorationEffect||'')}" type="button" title="Tag @${esc(message.username)}" onclick="tagUserFromMessage('${esc(message.username)}')" style="color:${esc(message.profileColor||message.usernameColor||message.settings?.usernameColor||'var(--username-color)')}">${esc(message.displayName)}${nameStickerAccessoryForMessage(message)}</button>

          </span>
          <span class="msg-header-right">
            <button class="message-more-button" type="button" aria-label="Message actions" title="Message actions" onclick="event.stopPropagation();toggleMessageMenu('${esc(message.id)}')">⋯</button>
          </span>
        </div>

       ${
  message.replyTo
    ? (() => {
        const quoted=roomMessageLookup(state.messages).get(String(message.replyTo));

        if (!quoted) {
          if(state.deletedRoomMessageIds?.has(String(message.replyTo)))return "";
          return `
            <div class="quoted" data-quote-jump="room" data-quote-id="${esc(message.replyTo)}" role="button" tabindex="0" title="Jump to original message">
              <div class="quoted-label">↪ Replying to a message · Tap to jump</div>
            </div>
          `;
        }
        if(quoted.deleted)return "";

        const quotedSender = (quoted.userId!=null?mcCachedOnlineUserById(quoted.userId):mcCachedOnlineUserByUsername(quoted.username)) || (String(quoted.userId || "") === String(state.user?.id || "") ? state.user : null) || {};
        const quotedAuthor = {
          id: quoted.userId || quotedSender.id,
          username: quoted.username || quotedSender.username || "Member",
          displayName: quoted.displayName || quoted.username || quotedSender.displayName || "Member",
          avatar: quoted.avatar || quoted.userAvatar || quoted.avatarUrl || quotedSender.avatar || quotedSender.profilePicture || "",
        };
        if (!quotedAuthor.avatar && quotedAuthor.id) {
          const profileId = String(quotedAuthor.id);
          const cachedProfile = mcQuotedProfileCache.get(profileId);
          if (cachedProfile) {
            quotedAuthor.avatar = cachedProfile.avatar || cachedProfile.profilePicture || "";
          } else if (!mcQuotedProfileLoads.has(profileId)) {
            const load = api("/api/users/" + encodeURIComponent(profileId) + "/profile")
              .then(data => {
                const full = data?.user || data;
                if (!full) return;
                mcQuotedProfileCache.set(profileId, full);
                document.querySelectorAll(".quoted-avatar[data-quoted-user-id]").forEach(node => {
                  if (node.dataset.quotedUserId !== profileId) return;
                  node.innerHTML = avatar(full, "avatar quoted-sender-avatar");
                });
              })
              .catch(() => {})
              .finally(() => mcQuotedProfileLoads.delete(profileId));
            mcQuotedProfileLoads.set(profileId, load);
          }
        }
        return `
          <div class="quoted" data-quote-jump="room" data-quote-id="${esc(quoted.id)}" role="button" tabindex="0" title="Jump to original message">
            <span class="quoted-avatar" data-quoted-user-id="${esc(quotedAuthor.id || "")}">${avatar(quotedAuthor)}</span>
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

        ${message.gifUrl ? `<a class="chat-gif" href="${esc(message.gifUrl)}" target="_blank" rel="noopener"><img src="${esc(message.gifUrl)}" alt="GIF" loading="lazy"></a>` : ""}
        ${message.stickerEmoji && !message.stickerMedia ? `<div class="mc-animated-sticker" data-motion="${Number(message.stickerMotion||1)}" aria-label="Animated sticker"><span>${esc(message.stickerEmoji)}</span></div>` : ""}
        ${
          message.text && message.type !== "gif"
             ? `<div class="msg-text${safeBubbleColor&&!message.system&&!message.isBot&&!message.isQuizBot&&!message.quizWinner&&!message.quizAnswerReveal?" mc-own-message-bubble":""}" ${safeBubbleColor&&!message.system&&!message.isBot&&!message.isQuizBot&&!message.quizWinner&&!message.quizAnswerReveal?`style="--mc-own-message-bubble-color:${esc(safeBubbleColor)};border-radius:16px !important;"`: ""}><span class="mc-message-text-content${safeTextEffect&&!message.system&&!message.isBot&&!message.isQuizBot&&!message.quizWinner&&!message.quizAnswerReveal?" mc-text-effect-"+safeTextEffect:""}" style="${!message.system&&!message.isBot&&!message.isQuizBot&&!message.quizWinner&&!message.quizAnswerReveal?messageVisualStyle:""}">${formatMentions(message.text,false,message)}</span></div>`
            : ""
        }

        ${message.albumId?mcAlbumPreviewHTML(message,state.messages,false):attachment}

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
            ${canFeature("reply_messages") && canFeature("quote_messages") ? `<button class="message-menu-item" role="menuitem" onclick="replyMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">↩</span><span><b>Quote</b><small>Reply to this message</small></span></button>` : ""}
            <button class="message-menu-item" role="menuitem" onclick="hideMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">◉</span><span><b>Hide</b><small>Hide from my screen</small></span></button>
            ${canFeature("delete_message") || (String(message.userId) === String(state.user?.id) && canFeature("delete_own_messages"))
              ? `<button class="message-menu-item danger" role="menuitem" onclick="deleteMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">×</span><span><b>Delete</b><small>Remove this message</small></span></button>`
              : canFeature("report_message") ? `<button class="message-menu-item" role="menuitem" onclick="reportMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">!</span><span><b>Report</b><small>Report this content</small></span></button>` : ""}
            <div class="message-more-wrap">
              <button class="message-menu-item message-more-trigger ${((String(message.userId)===String(state.user.id)&&canFeature("edit_message"))||(canFeature("translate_messages")&&!!message.text)||canFeature("pin_message"))?"":"hidden"}" type="button" aria-haspopup="true" aria-expanded="false" onclick="event.stopPropagation();toggleMessageMore('${esc(message.id)}')"><span class="menu-icon">⋯</span><span><b>More</b><small>More message options</small></span><span class="more-chevron">›</span></button>
              <div class="message-more-submenu hidden" id="message-more-${esc(message.id)}" role="menu" aria-label="More message options">
                ${String(message.userId) === String(state.user.id) && canFeature("edit_message") ? `<button class="message-menu-item" role="menuitem" onclick="editMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">✎</span><span><b>Edit</b></span></button>` : ""}
                ${message.text && canFeature("translate_messages") ? `<button class="message-menu-item" role="menuitem" onclick="translateMessageText(&quot;${esc(message.id)}&quot;,&quot;room&quot;);closeMessageMenus()"><span class="menu-icon">文</span><span><b>Translate</b></span></button>` : ""}
                ${canFeature("pin_message") ? `<button class="message-menu-item" role="menuitem" onclick="pinMsg('${esc(message.id)}');closeMessageMenus()"><span class="menu-icon">⌖</span><span><b>${message.pinned ? "Unpin" : "Pin"}</b></span></button>` : ""}
              </div>
            </div>
          </div>
        </div>

        ${canFeature("react_message") ? `        <div class="reaction" aria-label="Message reactions">
          <div class="reaction-badges" id="reactionBadges-${esc(message.id)}">${Object.entries(message.reactions&&typeof message.reactions==="object"?message.reactions:{}).filter(([,ids])=>Array.isArray(ids)&&ids.length).map(([emoji,ids])=>`<button type="button" class="reaction-badge ${ids.map(String).includes(String(state.user?.id))?"is-own":""}" onclick="showReactionUsers('${esc(message.id)}','${emoji}')" aria-label="${ids.length} reactions">${emoji} <span>${ids.length}</span></button>`).join('')}</div>
          <div class="reaction-picker hidden" id="reactionPicker-${esc(message.id)}">${['❤️','😂','😮','😢','😡','👍','🔥'].map(e=>`<button type="button" aria-label="React ${e}" onclick="reactMsg('${esc(message.id)}','${e}').finally(()=>toggleReactionPicker('${esc(message.id)}',true))">${e}</button>`).join('')}</div>
        </div>` : ""}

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
  input.value=value+sep+username+" ";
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

  // Prefer the normal message-aligned position when the complete menu fits
  // before the composer. Otherwise move the complete menu upward so its
  // bottom edge sits just above the composer instead of clipping the More row.
  const naturalHeight=menu.scrollHeight;
  const measuredHeight=Math.min(naturalHeight,maxHeight);
  const normalTop=Math.max(safeTop,bubbleRect.top);
  const fitsBelow=normalTop+naturalHeight<=safeBottom;
  const top=fitsBelow
    ?normalTop
    :Math.max(safeTop,safeBottom-measuredHeight);
  menu.style.setProperty("max-height",maxHeight+"px","important");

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
  const messageId=String(message?.id||"");
  const roomId=String(state.currentRoom||"");
  if(roomMessageIdSetRoom!==roomId)resetRoomMessageIdSet(roomId,state.messages||[]);
  const list=mcGetById("messages");
  const alreadyKnown=!!(messageId&&(roomMessageIdSet.has(messageId)||list?.querySelector(`[data-mid="${CSS.escape(messageId)}"]`)));
  if(isWish){showFireworksWishPopup(message);if(!alreadyKnown){state.messages.push(message);if(messageId)roomMessageIdSet.add(messageId);}return;}
  if(alreadyKnown)return;
  state.messages=state.messages||[];
  state.messages.push(message);
  if(messageId)roomMessageIdSet.add(messageId);
  if(message?.albumId&&Number(message.albumIndex)>0){const first=mcAlbumItems(message.albumId,state.messages)[0];const node=first&&list?.querySelector(`[data-mid="${CSS.escape(String(first.id))}"]`);if(node)node.outerHTML=messageHTML(first);return;}
  if(!list)return;
  // Measure before inserting: after insertion, the new bubble itself increases
  // the distance from the bottom and can incorrectly cancel auto-follow.
  const gapBeforeAppend=list.scrollHeight-list.scrollTop-list.clientHeight;
  const shouldFollow=gapBeforeAppend<220;
  const html=messageHTML(message);
  if(html)list.insertAdjacentHTML("beforeend",html);
  // Keep the live room view pinned to the latest message when the reader was
  // already near the bottom, while preserving intentional upward scrolling.
  pruneRoomMessageWindow(list);
  scheduleRoomMessageScroll(list,shouldFollow);
}

function canUsePresenceMode(mode){
  const featureKey={ghost:"ghost_mode",dead:"dead_mode",invisible:"invisible_mode"}[mode];
  return !!featureKey&&canFeature(featureKey);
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
    <label class="mode-control-row ${canUsePresenceMode("ghost")?'':'hidden'}" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupHide" style="margin:3px 0 0" ${state.user?.hideMode&&!state.user?.deadMode?'checked':''}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">👻 Ghost Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Your account is hidden from all user lists, search, profiles, and presence—including from staff. You can still chat; your messages appear as the existing Bot profile and no join announcement is sent.</small></span>
    </label>
    <label class="mode-control-row ${canUsePresenceMode("dead")?'':'hidden'}" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupDead" style="margin:3px 0 0" ${state.user?.deadMode?'checked':''}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">💀 Dead Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Your account stays visible in online/offline lists and profiles. Nico announces when you join, but all messages you send appear as the existing Bot profile.</small></span>
    </label>
    <label class="mode-control-row ${canUsePresenceMode("invisible")?'':'hidden'}" style="display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;width:100%;min-width:0;box-sizing:border-box;padding:10px;border:1px solid var(--border);border-radius:10px;white-space:normal">
      <input type="checkbox" id="modePopupInvisible" style="margin:3px 0 0" ${state.user?.invisible&&!state.user?.deadMode?'checked':''}>
      <span style="display:block;min-width:0;white-space:normal;overflow-wrap:anywhere"><b style="display:block;margin-bottom:4px">😈 Invisible Mode</b><small style="display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.45">Hidden from online and offline user lists for everyone except higher-ranked staff. Your room joins are not announced; eligible staff see a green indicator.</small></span>
    </label>
    <div class="mode-control-row" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px;border:1px solid var(--border);border-radius:10px">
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
  return canFeature("party_mode");
}
let partySparkleCanvas=null,partySparkleCtx=null,partySparkleRAF=0,partySparkles=[],partySoundEnabled=true;
let partySparkleLastFrame=0;
function partySparkleFrame(now=0){
  if(!partySparkleCanvas||!partySparkleCtx)return;
  if(document.hidden){partySparkleRAF=0;return;}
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
// Suspend decorative animation loops while the tab is backgrounded. This avoids
// keeping requestAnimationFrame callbacks alive on mobile when the chat is hidden.
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){
    if(mcHoliRAF){cancelAnimationFrame(mcHoliRAF);mcHoliRAF=0;}
    if(partySparkleRAF){cancelAnimationFrame(partySparkleRAF);partySparkleRAF=0;}
    if(mcChatFireworksLoopTimer){clearInterval(mcChatFireworksLoopTimer);mcChatFireworksLoopTimer=null;}
    return;
  }
  if(mcHoliActive&&mcHoliContext&&mcHoliResumeFrame&&!mcHoliRAF)mcHoliRAF=requestAnimationFrame(mcHoliResumeFrame);
  if(partySparkleCanvas&&partySparkleCtx&&!partySparkleRAF)partySparkleRAF=requestAnimationFrame(partySparkleFrame);
  if(mcChatFireworksLoopOn&&!mcChatFireworksLoopTimer)mcChatFireworksLoopTimer=window.setInterval(launchMCChatFireworksWave,1800);
});
// Pause decorative animation work while the page is backgrounded, then resume
// only the effects that are still active when the user returns.
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){
    if(mcHoliRAF){cancelAnimationFrame(mcHoliRAF);mcHoliRAF=0;}
    if(partySparkleRAF){cancelAnimationFrame(partySparkleRAF);partySparkleRAF=0;}
    if(mcChatFireworksLoopTimer){clearInterval(mcChatFireworksLoopTimer);mcChatFireworksLoopTimer=null;}
    return;
  }
  if(mcHoliActive&&mcHoliContext&&!mcHoliRAF)mcHoliRAF=requestAnimationFrame(paint);
  if(partySparkleCanvas&&partySparkleCtx&&!partySparkleRAF)partySparkleRAF=requestAnimationFrame(partySparkleFrame);
  if(mcChatFireworksLoopOn&&!mcChatFireworksLoopTimer)mcChatFireworksLoopTimer=window.setInterval(launchMCChatFireworksWave,1800);
});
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
 root.innerHTML=`<section class="arcade-home"><div class="arcade-game-grid">
 <button class="arcade-game-card" data-arcade-game="chess"><span class="arcade-card-icon arcade-violet">♟️</span><span class="arcade-card-copy"><b>Chess</b><small>Challenge the robot in a full chess game.</small><em>1 player · vs Robot</em></span><span class="arcade-play">Play ↗</span></button>
 <button class="arcade-game-card" data-arcade-game="tic"><span class="arcade-card-icon arcade-pink">⭕</span><span class="arcade-card-copy"><b>Tic-Tac-Toe</b><small>Play X against the arcade robot.</small><em>1 player · vs Robot</em></span><span class="arcade-play">Play ↗</span></button>
 </div><div class="arcade-footnote">✧ Choose a game and challenge the robot.</div></section>`;
 root.querySelectorAll("[data-arcade-game]").forEach(btn=>btn.onclick=()=>launchArcadeGame(btn.dataset.arcadeGame));
}

const arcadeChessGlyph={K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟︎",".":""};
const arcadeChessDirs={n:[-33,-31,-18,-14,14,18,31,33],b:[-17,-15,15,17],r:[-16,-1,1,16],k:[-17,-16,-15,-1,1,15,16,17]};
const arcadeChessOn=i=>i>=0&&i<128&&!(i&0x88),arcadeChessSide=p=>!p||p==="."?0:p===p.toUpperCase()?1:-1;
const arcadeChessSq=i=>"abcdefgh"[i&7]+(8-(i>>4));
function arcadeChessStart(){const b=Array(128).fill(".");const rows=["rnbqkbnr","pppppppp","","","","","PPPPPPPP","RNBQKBNR"];rows.forEach((row,r)=>{for(let f=0;f<row.length;f++)b[r*16+f]=row[f];});return {b,t:1,c:15,ep:-1,half:0,full:1};}
function arcadeChessApply(s,m){
 const [f,t,promo,flag]=m,b=s.b.slice(),piece=b[f],captured=b[t];let c=s.c;b[f]=".";b[t]=promo?(s.t===1?promo.toUpperCase():promo):piece;
 if(flag==="ep")b[t+16*s.t]=".";if(flag==="castle"){const rf=t>f?f+3:f-4,rt=t>f?f+1:f-1;b[rt]=b[rf];b[rf]=".";}
 if(piece==="K")c&=~3;if(piece==="k")c&=~12;const bits={119:1,112:2,7:4,0:8};
 if(piece.toLowerCase()==="r")c&=~(bits[f]||0);if(captured.toLowerCase()==="r")c&=~(bits[t]||0);
 return {b,t:-s.t,c,ep:piece.toLowerCase()==="p"&&Math.abs(t-f)===32?(t+f)/2:-1,half:piece.toLowerCase()==="p"||captured!=="."||flag==="ep"?0:s.half+1,full:s.full+(s.t===-1?1:0)};
}
function arcadeChessAttacked(s,target,by){
 for(let f=0;f<128;f++){if(!arcadeChessOn(f)||arcadeChessSide(s.b[f])!==by)continue;const p=s.b[f].toLowerCase();
  if(p==="p"){if(target===f-16*by-1||target===f-16*by+1)return true;continue;}
  for(const d of (arcadeChessDirs[p]||arcadeChessDirs.k))for(let t=f+d;arcadeChessOn(t);t+=d){if(t===target)return true;if(s.b[t]!=="."||p==="n"||p==="k")break;}
 }return false;
}
function arcadeChessChecked(s,color=s.t){return arcadeChessAttacked(s,s.b.indexOf(color===1?"K":"k"),-color);}
function arcadeChessPseudo(s){
 const out=[];for(let f=0;f<128;f++){if(!arcadeChessOn(f)||arcadeChessSide(s.b[f])!==s.t)continue;const p=s.b[f].toLowerCase();
  const add=(t,flag="")=>{if(s.b[t].toLowerCase()==="k")return;if(p==="p"&&(t>>4===0||t>>4===7))for(const q of ["q","r","b","n"])out.push([f,t,q,flag]);else out.push([f,t,"",flag]);};
  if(p==="p"){const t=f-16*s.t;if(arcadeChessOn(t)&&s.b[t]==="."){add(t);const u=t-16*s.t;if((f>>4)===(s.t===1?6:1)&&s.b[u]===".")add(u);}
   for(const d of [-1,1]){const u=t+d;if(!arcadeChessOn(u))continue;if(arcadeChessSide(s.b[u])===-s.t)add(u);else if(u===s.ep&&s.b[u]==="."&&s.b[u+16*s.t]===(s.t===1?"p":"P"))add(u,"ep");}
  }else{
   for(const d of (arcadeChessDirs[p]||arcadeChessDirs.k))for(let t=f+d;arcadeChessOn(t);t+=d){if(arcadeChessSide(s.b[t])===s.t)break;add(t);if(s.b[t]!=="."||p==="n"||p==="k")break;}
   const home=s.t===1?116:4,rook=s.t===1?"R":"r",rights=s.t===1?[1,2]:[4,8];
   if(p==="k"&&f===home&&!arcadeChessChecked(s)){if((s.c&rights[0])&&s.b[f+3]===rook&&s.b[f+1]==="."&&s.b[f+2]==="."&&!arcadeChessAttacked(s,f+1,-s.t)&&!arcadeChessAttacked(s,f+2,-s.t))add(f+2,"castle");if((s.c&rights[1])&&s.b[f-4]===rook&&s.b[f-1]==="."&&s.b[f-2]==="."&&s.b[f-3]==="."&&!arcadeChessAttacked(s,f-1,-s.t)&&!arcadeChessAttacked(s,f-2,-s.t))add(f-2,"castle");}
  }
 }return out;
}
function arcadeChessLegal(s){return arcadeChessPseudo(s).filter(m=>!arcadeChessChecked(arcadeChessApply(s,m),s.t));}
function arcadeChessKey(s){return s.b.join("")+":"+s.t+":"+s.c+":"+s.ep;}
function arcadeChessInsufficient(s){const pieces=[];for(let i=0;i<128;i++)if(arcadeChessOn(i)&&s.b[i]!=="."&&s.b[i].toLowerCase()!=="k")pieces.push([s.b[i].toLowerCase(),((i>>4)+(i&7))%2]);return !pieces.length||(pieces.length===1&&["b","n"].includes(pieces[0][0]))||(pieces.every(p=>p[0]==="b")&&new Set(pieces.map(p=>p[1])).size===1);}
function arcadeChessStatus(history){const s=history[history.length-1],moves=arcadeChessLegal(s),check=arcadeChessChecked(s),repeats=history.filter(p=>arcadeChessKey(p)===arcadeChessKey(s)).length;
 if(!moves.length)return {done:true,text:check?(s.t===1?"Checkmate — Robot wins!":"Checkmate — You win!"):"Draw — stalemate."};
 if(arcadeChessInsufficient(s))return {done:true,text:"Draw — insufficient material."};if(s.half>=150||repeats>=5)return {done:true,text:"Draw — "+(s.half>=150?"75-move rule.":"fivefold repetition.")};
 return {done:false,text:(s.t===1?"Your turn":"Robot is thinking…")+(check?" · Check":"")};
}
function arcadeChessValue(s){const values={p:100,n:320,b:335,r:500,q:900,k:0};let score=0;for(let i=0;i<128;i++)if(arcadeChessOn(i)&&s.b[i]!==".")score+=arcadeChessSide(s.b[i])*(values[s.b[i].toLowerCase()]||0);return score;}
function arcadeChessSearch(s,depth,alpha,beta){const moves=arcadeChessLegal(s),check=arcadeChessChecked(s);if(!moves.length)return check?(s.t===1?-100000-depth:100000+depth):0;if(arcadeChessInsufficient(s))return 0;if(depth===0)return arcadeChessValue(s);
 if(s.t===1){let best=-Infinity;for(const m of moves){best=Math.max(best,arcadeChessSearch(arcadeChessApply(s,m),depth-1,alpha,beta));alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;}
 let best=Infinity;for(const m of moves){best=Math.min(best,arcadeChessSearch(arcadeChessApply(s,m),depth-1,alpha,beta));beta=Math.min(beta,best);if(beta<=alpha)break;}return best;
}
function arcadeChessRobotMove(s){const moves=arcadeChessLegal(s);if(!moves.length)return null;let best=Infinity,choices=[];for(const m of moves){const value=arcadeChessSearch(arcadeChessApply(s,m),2,-Infinity,Infinity);if(value<best){best=value;choices=[m];}else if(value===best)choices.push(m);}return choices[Math.floor(Math.random()*choices.length)];}
function launchArcadeGame(game){
 const root=mcGetById("gamesRoot");if(!root)return;if(arcadeGameTimer){clearTimeout(arcadeGameTimer);arcadeGameTimer=null;}if(arcadeInterval){clearInterval(arcadeInterval);arcadeInterval=null;}
 const back='<button class="mini arcade-back" data-arcade-back>← All games</button>';
 if(game==="tic"){
  let board=Array(9).fill(""),done=false,robotThinking=false;const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner=()=>wins.find(line=>line.every(i=>board[i]&&board[i]===board[line[0]]));
  // Exact minimax: take forced wins, block every immediate threat, and never
  // choose a move that loses when a draw or win is available.
  const minimaxMemo=new Map();
  const minimax=(turn,depth)=>{
   const w=winner();if(w)return w[0]==="O"?100-depth:depth-100;
   if(board.every(Boolean))return 0;
   const key=board.join("")+"|"+turn;
   if(minimaxMemo.has(key))return minimaxMemo.get(key);
   let best=turn==="O"?-Infinity:Infinity;
   for(const i of [4,0,2,6,8,1,3,5,7])if(!board[i]){
    board[i]=turn;const score=minimax(turn==="O"?"X":"O",depth+1);board[i]="";
    best=turn==="O"?Math.max(best,score):Math.min(best,score);
   }
   minimaxMemo.set(key,best);return best;
  };
  const robot=()=>{
   let best=-Infinity,choice=-1;
   // Prefer the centre, then corners, then edges when moves are equally strong.
   for(const i of [4,0,2,6,8,1,3,5,7])if(!board[i]){
    board[i]="O";const score=minimax("X",1);board[i]="";
    if(score>best){best=score;choice=i;}
   }
   if(choice>=0)board[choice]="O";
  };
  const draw=()=>{const win=winner();done=!!win||board.every(Boolean);root.innerHTML='<section class="arcade-play-view">'+back+'<header class="arcade-game-heading"><span>⭕</span><div><h2>Tic-Tac-Toe</h2><p>You are X · Robot is O</p></div></header><div class="tic-status">'+(win?(win[0]==="X"?"🎉 You win!":"🤖 Robot wins!"):done?"It’s a draw!":robotThinking?"🤖 Robot is thinking…":"Your turn — choose a square.")+'</div><div class="tic-board">'+board.map((v,i)=>'<button class="tic-cell '+(v==="X"?"tic-x":v==="O"?"tic-o":"")+'" data-tic="'+i+'" '+(v||done||robotThinking?'disabled':'')+'>'+v+'</button>').join("")+'</div><button class="primary" data-tic-reset>Play again</button></section>';bindBack();
   root.querySelectorAll("[data-tic]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.tic);if(done||robotThinking||board[i])return;board[i]="X";if(winner()||board.every(Boolean)){draw();return;}robotThinking=true;draw();arcadeGameTimer=setTimeout(()=>{if(!root.querySelector("[data-tic-reset]"))return;robot();robotThinking=false;draw();},220);});
   root.querySelector("[data-tic-reset]").onclick=()=>launchArcadeGame("tic");};
  draw();return;
 }
 if(game==="chess"){
  let history=[arcadeChessStart()],selected=-1,thinking=false,finished=false;const current=()=>history[history.length-1];
  const render=()=>{const s=current(),status=arcadeChessStatus(history),moves=arcadeChessLegal(s),targets=moves.filter(m=>m[0]===selected).map(m=>m[1]);finished=status.done;let squares="";
   for(let rank=0;rank<8;rank++)for(let file=0;file<8;file++){const i=rank*16+file,p=s.b[i],isSelected=selected===i,isTarget=targets.includes(i),light=(rank+file)%2===0;
    squares+='<button type="button" class="arcade-chess-square '+(light?"light":"dark")+(isSelected?" selected":"")+(isTarget?" target":"")+'" data-chess-square="'+i+'" aria-label="'+arcadeChessSq(i)+' '+(p==="."?"empty":p)+'">'+(p!=="."?'<span class="chess-piece '+(arcadeChessSide(p)===1?"white-piece":"black-piece")+'">'+arcadeChessGlyph[p]+'</span>':"")+(isTarget?"<i></i>":"")+(file===0?'<small class="chess-rank">'+(8-rank)+'</small>':"")+(rank===7?'<small class="chess-file">'+"abcdefgh"[file]+'</small>':"")+'</button>';
   }
   root.innerHTML='<section class="arcade-play-view arcade-chess-view">'+back+'<header class="arcade-game-heading"><span>♟️</span><div><h2>Chess vs Robot</h2><p>You play White · Robot plays Black</p></div></header><div class="arcade-chess-status">'+(thinking?"🤖 Robot is thinking…":status.text)+'</div><div class="arcade-chess-board" role="group" aria-label="Chess board">'+squares+'</div><div class="arcade-chess-controls"><button type="button" class="primary" data-chess-undo '+(history.length<3||thinking?"disabled":"")+'>↶ Undo turn</button><button type="button" data-chess-reset>↻ New game</button></div><p class="arcade-status">'+(finished?"Game over. Start a new game to play again.":thinking?"The robot is choosing its move.":"Select one of your white pieces, then tap a highlighted square.")+'</p></section>';bindBack();
   root.querySelectorAll("[data-chess-square]").forEach(button=>button.onclick=()=>{if(thinking||finished)return;const i=Number(button.dataset.chessSquare),legal=arcadeChessLegal(current());if(selected>=0){const candidates=legal.filter(m=>m[0]===selected&&m[1]===i);if(candidates.length){const chosen=candidates.find(m=>m[2]==="q")||candidates[0];history.push(arcadeChessApply(current(),chosen));selected=-1;render();if(!arcadeChessStatus(history).done){thinking=true;render();arcadeGameTimer=setTimeout(()=>{if(!root.querySelector(".arcade-chess-board"))return;const reply=arcadeChessRobotMove(current());if(reply)history.push(arcadeChessApply(current(),reply));thinking=false;selected=-1;render();},260);}return;}}
    if(arcadeChessSide(current().b[i])===1){selected=selected===i?-1:i;render();}else{selected=-1;render();}});
   root.querySelector("[data-chess-undo]").onclick=()=>{if(thinking||history.length<3)return;history=history.slice(0,-2);selected=-1;finished=false;render();};root.querySelector("[data-chess-reset]").onclick=()=>launchArcadeGame("chess");
  };render();return;
 }
}
function bindBack(){const b=mcGetById("gamesRoot")?.querySelector("[data-arcade-back]");if(b)b.onclick=renderArcade;}
function openDoodleComposer(dmTarget=null){
  const canShare=canFeature('doodle_studio_share')&& (!!dmTarget||!!state.currentRoom);
  if(!canShare){toast('Doodle Studio sharing is not available for your account.');return;}
  const doodlePanel=mcOpenComposerInlinePanel(`<div class="doodle-modal"><div class="doodle-head"><h2>🖌️ Doodle Studio</h2><button type="button" class="mini" id="doodleClose">×</button></div>
    <div class="doodle-tools doodle-compact-tools">
      <button type="button" id="doodleEraser" aria-pressed="false" title="Toggle eraser">🧽 Eraser</button>
      <div class="doodle-palette-wrap"><button type="button" id="doodlePaletteToggle" title="Choose drawing color"><span id="doodleColorChip"></span> 🎨</button><div id="doodlePalette" class="doodle-palette" hidden>${['#111111','#FFFFFF','#FF3B30','#FF9500','#FFCC00','#34C759','#00C7BE','#32ADE6','#007AFF','#5856D6','#AF52DE','#FF2D55','#8B4513','#808080','#FFC0CB','#9B9B9B','#7CFC00','#00FFFF'].map(c=>'<button type="button" class="doodle-swatch" data-doodle-color="'+c+'" style="--swatch:'+c+'" aria-label="Choose '+c+'"></button>').join('')}</div></div>
      <button type="button" id="doodleUndo" title="Undo">↩️</button><label class="doodle-size-control">Size <input type="range" id="doodleSize" min="2" max="24" value="5"></label>
    </div>
    <canvas id="doodleCanvas" width="900" height="620" aria-label="Draw your doodle here"></canvas>
    <div class="doodle-footer"><button type="button" class="primary" id="doodleSend">➤ ${dmTarget?'Send in PM':'Send to Room'}</button></div></div>`, "doodle");
  if(!doodlePanel)return;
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
  palette.querySelectorAll('[data-doodle-color]').forEach(btn=>{const swatch=btn.dataset.doodleColor;btn.style.setProperty('background-color',swatch,'important');btn.style.setProperty('background',swatch,'important');btn.style.setProperty('background-image','none','important');btn.onclick=()=>{color=swatch;erase=false;eraserBtn.classList.remove('active');eraserBtn.setAttribute('aria-pressed','false');mcGetById('doodleColorChip').style.background=color;palette.hidden=true;};});
  mcGetById('doodleSize').oninput=e=>size=Number(e.target.value);
  mcGetById('doodleUndo').onclick=()=>{if(history.length>1){history.pop();ctx.putImageData(history[history.length-1],0,0)}};
  mcGetById('doodleClose').onclick=mcCloseComposerInlinePanel;
  mcGetById('doodleSend')?.addEventListener('click',async()=>{const btn=mcGetById('doodleSend');btn.disabled=true;btn.textContent='Sending…';try{
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not export the doodle.')),'image/png'));
    const file=new File([blob],'maleficent-doodle.png',{type:'image/png'}),form=new FormData();form.append('text','');form.append('doodle','1');form.append('file',file);
    if(dmTarget){const data=await api('/api/dm/'+encodeURIComponent(dmTarget),{method:'POST',body:form});if(data.message&&String(state.dmUserId)===String(dmTarget)){state.dmMessages=state.dmMessages||[];state.dmMessages.push(data.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(data.message,state.dmMessages,state.dmPeerUser||{}));dmScrollAfterAppend(list);}}mcCloseComposerInlinePanel();toast('Doodle sent privately!');}
    else{const data=await api('/api/rooms/'+encodeURIComponent(state.currentRoom)+'/messages',{method:'POST',body:form});if(data.message&&String(data.message.roomId)===String(state.currentRoom))appendMessage(data.message);mcCloseComposerInlinePanel();toast('Doodle sent to the room!');}
  }catch(e){btn.disabled=false;btn.textContent='➤ Send to Room';toast(e.message||'Could not send doodle.')}});
}
mcGetById('doodleBtn')?.addEventListener('click',()=>openDoodleComposer());


function mcParseReminderCommand(raw){
  const match=String(raw||"").trim().match(/^\/remind\s+(?:(\d{1,4})(m|h|d)|tomorrow\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?|(\d{1,2})(?::(\d{2}))?\s*(am|pm))\s+([\s\S]+)$/i);
  if(!match)return null;
  const now=new Date();let due=new Date(now),message=String(match[9]||"").trim();
  if(match[1]){const amount=Number(match[1]),unit=match[2].toLowerCase();due=new Date(now.getTime()+amount*(unit==="m"?60000:unit==="h"?3600000:86400000));}
  else{
    const tomorrow=!!match[3],hourText=match[3]||match[6],minuteText=match[4]||match[7]||"0",meridiem=(match[5]||match[8]||"").toLowerCase();
    let hour=Number(hourText),minute=Number(minuteText);
    if(!Number.isInteger(hour)||hour<1||hour>(meridiem?12:23)||minute>59||!Number.isInteger(minute))return null;
    if(meridiem)hour=(hour%12)+(meridiem==="pm"?12:0);
    due.setSeconds(0,0);due.setHours(hour,minute,0,0);
    if(tomorrow)due.setDate(due.getDate()+1);else if(due.getTime()<=now.getTime())due.setDate(due.getDate()+1);
  }
  return message&&due.getTime()>now.getTime()?{text:message,remindAt:due.toISOString()}:null;
}
async function mcCreateReminderCommand(raw,chatType,chatId,input,joinToken){
  if(!canFeature("chat_reminders")){toast("Chat Reminders are not available for your rank.");return;}
  const parsed=mcParseReminderCommand(raw);
  if(!parsed){toast("Use /remind 10m Drink water, /remind 8pm Call mom, or /remind tomorrow 9am Study.");return;}
  try{await api("/api/reminders",{method:"POST",body:JSON.stringify({...parsed,chatType,chatId:String(chatId),joinToken:joinToken||""})});if(input)input.value="";toast("Reminder saved privately.");}
  catch(error){toast(error.message||"Could not save reminder.");}
}
function mcShowReminderPopup(reminder){
  if(!reminder?.id)return;
  const id=String(reminder.id),existing=document.getElementById("mcReminderOverlay");
  if(existing&&existing.dataset.reminderId===id)return;
  existing?.remove();
  const overlay=document.createElement("div");overlay.id="mcReminderOverlay";overlay.className="mc-reminder-overlay";overlay.dataset.reminderId=id;overlay.setAttribute("role","alertdialog");overlay.setAttribute("aria-modal","true");
  const panel=document.createElement("section");panel.className="mc-reminder-panel";
  const heading=document.createElement("h1");heading.textContent="Reminder";
  const body=document.createElement("p");body.textContent=String(reminder.text||"Your reminder is due.");
  const actions=document.createElement("div");actions.className="mc-reminder-actions";
  const done=document.createElement("button");done.type="button";done.className="mc-reminder-done";done.textContent="Done";
  const snooze=document.createElement("button");snooze.type="button";snooze.className="mc-reminder-snooze";snooze.textContent="Snooze 10 min";
  const act=async(action,button)=>{button.disabled=true;try{await api("/api/reminders/"+encodeURIComponent(id)+"/"+action,{method:"POST"});overlay.remove();if(action==="snooze")toast("Reminder snoozed for 10 minutes.");}catch(error){button.disabled=false;toast(error.message||"Could not update reminder.");}};
  done.addEventListener("click",()=>act("done",done));snooze.addEventListener("click",()=>act("snooze",snooze));
  actions.append(done,snooze);panel.append(heading,body,actions);overlay.append(panel);document.body.append(overlay);done.focus({preventScroll:true});
}
async function mcLoadDueReminders(){
  if(!state.user||!canFeature("chat_reminders"))return;
  try{const result=await api("/api/reminders/due");if(result?.reminders?.length)mcShowReminderPopup(result.reminders[0]);}
  catch(error){if(!/403/.test(String(error?.message||"")))console.warn("Reminder recovery failed:",error?.message||error);}
}
if(!document.getElementById("mc-reminder-styles")){
  const style=document.createElement("style");style.id="mc-reminder-styles";style.textContent=".mc-reminder-overlay{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:22px;background:rgba(4,18,12,.96);box-sizing:border-box}.mc-reminder-panel{width:min(100%,520px);min-height:48vh;display:flex;flex-direction:column;justify-content:center;gap:22px;padding:clamp(24px,7vw,42px);box-sizing:border-box;border:1px solid #397b56;border-radius:24px;background:linear-gradient(155deg,#194a34,#102f22);color:#f1fff5;text-align:center;box-shadow:0 24px 80px rgba(0,0,0,.42)}.mc-reminder-panel h1{margin:0;color:#b9f0cc;font-size:clamp(24px,6vw,32px)}.mc-reminder-panel p{margin:0;overflow-wrap:anywhere;font-size:clamp(20px,5vw,27px);font-weight:700;line-height:1.4}.mc-reminder-actions{display:grid;grid-template-columns:1fr;gap:12px;margin-top:14px}.mc-reminder-actions button{min-height:52px;border-radius:13px;font:inherit;font-weight:750;cursor:pointer}.mc-reminder-done{border:1px solid #7ad59a;background:#55bd79;color:#082515}.mc-reminder-snooze{border:1px solid #76ad8a;background:transparent;color:#e7fff0}.mc-reminder-actions button:disabled{opacity:.6}@media(min-width:520px){.mc-reminder-actions{grid-template-columns:1fr 1fr}}";
  document.head.append(style);
}
function mcBindEnterToSend(input,form){
  if(!input||!form||input.dataset.enterSendBound)return;
  input.dataset.enterSendBound="true";
  input.addEventListener("keydown",event=>{
    if(event.key!=="Enter"||event.shiftKey||event.isComposing||event.keyCode===229)return;
    if(state.user?.settings?.enterToSend!==true)return;
    event.preventDefault();
    if(typeof form.requestSubmit==="function")form.requestSubmit();
    else form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
  });
}
const composer=mcGetById("composer");
if(composer){mcBindEnterToSend(mcGetById("message"),composer);}
if(composer && !composer.dataset.submitBound){
  composer.dataset.submitBound="true";
  composer.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!state.user){toast("Your session is not ready. Please log in again.");return;}
    if(!state.currentRoom){toast("Join a room before sending a message.");return;}
    const input=mcGetById("message"),fileInput=mcGetById("file"),sendButton=composer.querySelector(".send");
    const textValue=(input?.value||"").trim(),selectedFiles=Array.from(fileInput?.files||[]);let file=selectedFiles[0]||null;
    if(/^\/remind(?:\s|$)/i.test(textValue)){if(file){toast("Set a reminder without an attachment.");return;}await mcCreateReminderCommand(textValue,"room",state.currentRoom,input,window.__mcRoomJoinTokens?.[String(state.currentRoom)]||"");return;}
    // /clear uses the same permission-checked, evidence-preserving room clear endpoint as the room controls.
    if(/^\/clear(?:\s|$)/i.test(textValue)){
      if(file){toast("Send /clear without an attachment.");return;}
      if(input)input.value="";
      if(sendButton){sendButton.disabled=true;sendButton.textContent="Clearing…";}
      try{
        const result=await api(`/api/rooms/${encodeURIComponent(state.currentRoom)}/clear`,{method:"POST"});
        await applyRoomClearNotice(result.notice,state.currentRoom);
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
    if(selectedFiles.length){
      if(selectedFiles.length>1&&!selectedFiles.every(item=>String(item.type||"").startsWith("image/"))){toast("Select photos of the same type to send them together.");return;}
      const queuedFiles=selectedFiles.slice(),roomId=String(state.currentRoom),queuedReply=state.replyTo,albumId="alb-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9),hasText=!!textValue;
      // Detach the selected files from the composer immediately. Uploads continue
      // independently while the user can send more room messages.
      if(fileInput){fileInput.value="";fileInput.dispatchEvent(new Event("mc-clear-multi"));}
      const fileName=mcGetById("fileName");if(fileName)fileName.textContent="";
      void (async()=>{
        try{
          const preparedFiles=await Promise.all(queuedFiles.map(mcPreparePhotoUpload));
          const results=await mcMapConcurrent(preparedFiles,4,async(photo,index)=>{
            const fd=new FormData();fd.append("text",!hasText&&index===0?textValue:"");fd.append("file",photo);
            if(preparedFiles.length>1){fd.append("albumId",albumId);fd.append("albumIndex",String(index));fd.append("albumCount",String(preparedFiles.length));}
            if(!hasText&&index===0&&queuedReply!==null)fd.append("replyTo",String(queuedReply));
            return api("/api/rooms/"+encodeURIComponent(roomId)+"/messages",{method:"POST",body:fd,uploadProgress:true});
          });
          if(results.length!==preparedFiles.length||results.some(result=>!result?.message))throw new Error("The server did not confirm every photo.");
          if(String(state.currentRoom)===roomId)results.forEach(result=>appendMessage(result.message));
          toast(preparedFiles.length===1?"Photo sent.":preparedFiles.length+" photos sent.");
        }catch(error){toast(error.message||"Some photos could not be sent. Please select them again to retry.");}
      })();
      file=null;
      if(!hasText){if(queuedReply!==null&&typeof cancelReply==="function")cancelReply();input?.focus();return;}
    }
    const form=new FormData();
    form.append("text",textValue);
    if(file)form.append("file",file);
    if(state.replyTo)form.append("replyTo",String(state.replyTo));
    // Clear the composer immediately for a responsive send experience. Keep the
    // submitted text so it can be restored if the request fails; never overwrite
    // text the user starts typing while this request is in flight.
    const submittedText=textValue;
    if(sendButton){sendButton.disabled=true;sendButton.textContent="Sending…";}
    if(input)input.value="";
    try{
      const result=await api("/api/rooms/"+encodeURIComponent(state.currentRoom)+"/messages",{method:"POST",body:form,uploadProgress:!!file});
      if(result.guide){
        const rows=(result.commands||[]).map(item=>'<div class="guide-command-row" style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;margin:7px 0"><b>'+esc(item.usage||("/"+item.name))+'</b><div style="font-size:13px;margin-top:4px">'+esc(item.description||"")+'</div></div>').join("");
        modal('<div class="guide-command-dialog"><h2>📖 Your Command Guide</h2><p class="muted">Commands available to your <b>'+esc(result.rank||state.user.rank||"MEMBER")+'</b> rank only.</p><div style="max-height:55vh;overflow:auto;padding-right:3px">'+(rows||'<p class="muted">No commands are currently available for your rank.</p>')+'</div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="primary" onclick="closeModal()">Close</button></div></div>');
        if(input)input.value="";
        input?.focus();
        return;
      }
      if(result.gold!==undefined){
        if(state.user)state.user.gold=Number(result.gold)||0;
        updateNav();
      }
      if(result.message)appendMessage(result.message);
      // The API response renders the sender copy; Socket.IO delivers it to other room members.
      if(fileInput){fileInput.value="";fileInput.dispatchEvent(new Event("mc-clear-multi"));}
      const fileName=mcGetById("fileName");if(fileName)fileName.textContent="";
      if(state.replyTo!==null&&typeof cancelReply==="function")cancelReply();
      input?.focus();
    }catch(error){
      // Restore the submitted text only when the composer is still empty.
      // If the user has already typed a new draft, leave that draft untouched.
      if(input&&!input.value.trim()&&submittedText)input.value=submittedText;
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
  const composerInput=mcGetById("message");
  if(composerInput){composerInput.style.height="auto";composerInput.style.height=Math.min(composerInput.scrollHeight,144)+"px";}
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
  if(!canFeature("quote_messages")||!canFeature("reply_messages")){toast("Replying is not available for your rank.");return;}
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


// Double-tap / double-click a room message to send a quick heart.
(function enableMessageDoubleTapLike(){
  let lastTouch={id:null,time:0};
  let lastTouchLikeAt=0;
  const findMessage=target=>{
    if(!(target instanceof Element)||target.closest("button,a,input,textarea,select,video,audio,iframe,[contenteditable='true'],.msg-actions,.message-actions-menu,.reaction"))return null;
    const message=target.closest(".msg[data-mid]");
    if(!message||message.closest("#dmMessages"))return null;
    return message;
  };
  document.addEventListener("pointerup",event=>{
    if(event.pointerType!=="touch")return;
    const message=findMessage(event.target);
    if(!message)return;
    const id=String(message.dataset.mid),now=Date.now();
    if(lastTouch.id===id&&now-lastTouch.time<420){
      lastTouch={id:null,time:0};
      lastTouchLikeAt=now;
      event.preventDefault();
      reactMsg(id,"❤️");
    }else lastTouch={id,time:now};
  },{capture:true,passive:false});
  document.addEventListener("dblclick",event=>{
    if(Date.now()-lastTouchLikeAt<650)return;
    const message=findMessage(event.target);
    if(!message)return;
    event.preventDefault();
    event.stopPropagation();
    reactMsg(String(message.dataset.mid),"❤️");
  },true);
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
      const floatingPicker = document.getElementById("reactionPicker-" + String(message.id));
      if (floatingPicker && floatingPicker.parentElement === document.body) floatingPicker.remove();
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
      onclick="openQuickUserCard('${esc(user.id)}',this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openQuickUserCard('${esc(user.id)}',this)}"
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

function closeQuickUserPopover(){
 const p=document.getElementById("mcQuickUserPopover");if(!p)return;
 document.removeEventListener("pointerdown",p._outside,true);document.removeEventListener("keydown",p._key,true);
 window.removeEventListener("resize",p._dismiss);document.removeEventListener("scroll",p._dismiss,true);p.remove();
}
const mcPeopleProfileCache=window.__mcPeopleProfileCache||(window.__mcPeopleProfileCache=new Map());
function mcGetCachedPeopleProfile(id){
  const item=mcPeopleProfileCache.get(String(id));
  return item&&Date.now()-item.at<30000?item.data:null;
}
function mcFetchPeopleProfile(id){
  const key=String(id),existing=mcPeopleProfileCache.get(key);
  if(existing?.promise)return existing.promise;
  if(existing?.data&&Date.now()-existing.at<30000)return Promise.resolve(existing.data);
  const entry=existing||{data:null,at:0,promise:null};
  entry.promise=api("/api/users/"+encodeURIComponent(key)+"/profile").then(data=>{
    entry.data=data;entry.at=Date.now();return data;
  }).finally(()=>{entry.promise=null;mcPeopleProfileCache.set(key,entry);});
  mcPeopleProfileCache.set(key,entry);
  return entry.promise;
}
async function openQuickUserCard(id,trigger){
 closeQuickUserPopover();
 const key=String(id);
 const message=(state.messages||[]).find(m=>String(m.userId)===key);
 const listed=mcCachedOnlineUserById(key);
 const local=listed|| (message?{id:message.userId,username:message.username,displayName:message.displayName,rank:message.rank,avatar:message.avatar||"",level:message.level||1,age:message.age,gender:message.gender,countryFlag:message.countryFlag||message.flag||""}:null);
 let user=mcGetCachedPeopleProfile(key)?.user||local,data=mcGetCachedPeopleProfile(key)||{likedByMe:false,profileLikes:0};
 if(!user){try{const response=await mcFetchPeopleProfile(key);user=response.user;data=response;}catch(error){toast(error.message);return;}}
 if(!user){toast("User details are not available in this chat.");return;}
 const renderCard=(freshUser,freshData)=>{
  if(!document.body.contains(card))return;
  user=freshUser||user;data=freshData||data;
  const self=String(user.id)===String(state.user.id);
  const countryValue=user.privacy?.country===false?"":(user.countryCode||user.country||"");
  const flag=countryValue?countryFlagFor(countryValue):"";
  const birthday=user.birthDate||user.dateOfBirth||user.birth_date||user.birthday||"";
  const getAge=()=>{if(Number.isFinite(Number(user.age))&&Number(user.age)>0)return Math.floor(Number(user.age));if(!birthday)return null;const d=new Date(birthday);if(Number.isNaN(d.getTime()))return null;const now=new Date();let n=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))n--;return n>0&&n<120?n:null;};
  const age=getAge();
  const genderAge=[user.gender||"",age===null?"":age+" years"].filter(Boolean).map(value=>'<span>'+esc(value)+'</span>').join("");
  const meta='<div class="quick-user-meta-row">'+genderAge+'</div>'+(flag?'<div class="quick-user-country-line"><span class="people-user-country-flag" title="Country">'+esc(flag)+'</span></div>':"");
  const banner=user.banner?"background-image:linear-gradient(180deg,rgba(0,0,0,.08),rgba(13,13,13,.78)),url('"+esc(user.banner)+"');background-size:cover;background-position:center":"background:linear-gradient(160deg,#313131,#262626)";
  let rows="";
  if(user.isAuroraBot)rows='<button type="button" class="quick-user-row" id="quickPrivate"><span>🤖</span><b>Chat with Aurora</b><i>›</i></button>';
  else if(user.isBotBot)rows='<button type="button" class="quick-user-row" id="quickPrivate"><span>🤖</span><b>Chat with Bot</b><i>›</i></button>';
  else if(!self)rows='<button type="button" class="quick-user-row" id="quickPrivate"><span>🟢</span><b>Private</b><i>›</i></button><button type="button" class="quick-user-row" id="quickAction"><span>✔️</span><b>Action</b><i>›</i></button>';
  else rows='<button type="button" class="quick-user-row" id="quickEditProfile"><span>✏️</span><b>Edit profile</b><i>›</i></button>';
  card.innerHTML='<div class="quick-user-card"><div class="quick-user-top" style="'+banner+'"><div class="quick-user-avatar">'+avatar(user)+'</div><h2>'+esc(user.displayName||user.username)+'</h2><small class="quick-user-username">@'+esc(user.username)+'</small><div class="quick-user-meta">'+meta+'</div></div><button type="button" class="quick-user-row" id="quickViewProfile"><span>👤</span><b>View profile</b><i>›</i></button>'+rows+'</div>';
  card.querySelector("#quickViewProfile")?.addEventListener("click",()=>openPeoplePublicProfile(user.id));
  card.querySelector("#quickPrivate")?.addEventListener("click",()=>{closeQuickUserPopover();openDM(user.id);});
  card.querySelector("#quickAction")?.addEventListener("click",()=>{closeQuickUserPopover();openProfileActionDrawer(user,data);});
  card.querySelector("#quickEditProfile")?.addEventListener("click",()=>{closeQuickUserPopover();openMyProfileFromHeader();});
 };
 const card=document.createElement("div");card.id="mcQuickUserPopover";card.className="mc-quick-user-popover";document.body.appendChild(card);
 renderCard(user,data);
 const place=()=>{const r=trigger&&trigger.getBoundingClientRect?trigger.getBoundingClientRect():null,w=card.offsetWidth||260,h=card.offsetHeight||220,m=12,composer=document.getElementById("composer"),composerTop=composer?composer.getBoundingClientRect().top:innerHeight,bottom=Math.max(m,Math.min(innerHeight-m,composerTop-8));let x=r?r.left+(r.width-w)/2:(innerWidth-w)/2;x=Math.max(m,Math.min(innerWidth-w-m,x));let y=r?r.bottom+7:Math.max(m,(bottom-h)/2);if(r&&y+h>bottom)y=r.top-h-7;if(y<m&&r)y=Math.min(bottom-h,Math.max(m,r.top+Math.max(0,(r.height-h)/2)));y=Math.max(m,Math.min(bottom-h,y));card.style.left=Math.round(x)+"px";card.style.top=Math.round(y)+"px";};
 place();card._dismiss=closeQuickUserPopover;
 card._outside=e=>{if(!card.contains(e.target)&&e.target!==trigger)closeQuickUserPopover();};
 card._key=e=>{if(e.key==="Escape")closeQuickUserPopover();};
 document.addEventListener("pointerdown",card._outside,true);document.addEventListener("keydown",card._key,true);
 window.addEventListener("resize",card._dismiss,{once:true});document.addEventListener("scroll",card._dismiss,true);
 // Open immediately from the People panel cache; hydrate the richer profile in the background.
 if(!mcGetCachedPeopleProfile(key))mcFetchPeopleProfile(key).then(response=>{if(response?.user)renderCard(response.user,response);}).catch(()=>{});
}
// One canonical public-profile route shared by People, chat messages,
// private-message avatars, and the private-chat header.
async function openPeoplePublicProfile(id) {
  const key=String(id||"").trim();
  if(!key)return;
  closeQuickUserPopover();
  try {
    const cached=mcGetCachedPeopleProfile(key);
    const data=cached||await mcFetchPeopleProfile(key);
    const profileUser=data?.user;
    if(!profileUser){toast("User profile is not available.");return;}
    if(state.user&&String(state.user.id)!==String(profileUser.id)){
      api("/api/users/"+encodeURIComponent(key)+"/profile-view",{method:"POST",body:JSON.stringify({})}).catch(error=>console.warn("Profile view was not recorded:",error?.message||error));
    }
    renderUserProfileModal(profileUser,data);
    if(!cached)mcFetchPeopleProfile(key).catch(()=>{});
    api("/api/friends/"+encodeURIComponent(key)+"/nickname").then(nr=>{
      const profile=document.querySelector("#modal .profile-modal");
      if(profile&&String(profile.dataset.sfUserId||"")===key&&nr?.nickname) {
        profileUser._nickname=nr.nickname;
        const nickname=profile.querySelector(".profile-nickname");
        if(nickname)nickname.textContent=nr.nickname;
      }
    }).catch(()=>{});
  } catch(error){ toast(error.message); }
}
function openUser(id){return openPeoplePublicProfile(id);}

let mcProfileViewLoadPromise = null;
function ensureProfileViewLoaded(){
  if(typeof window.renderUserProfileModalImpl==="function")return Promise.resolve();
  if(!mcProfileViewLoadPromise){
    mcProfileViewLoadPromise=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="/profile-view.js?v=mc-dual-dp-direct-avatar-swipe-20261227-9";
      script.onload=()=>typeof window.renderUserProfileModalImpl==="function"
        ?resolve()
        :reject(new Error("Profile view did not initialize."));
      script.onerror=()=>reject(new Error("Profile view could not be loaded."));
      document.head.appendChild(script);
    }).catch(error=>{mcProfileViewLoadPromise=null;throw error;});
  }
  return mcProfileViewLoadPromise;
}
function renderUserProfileModal(user,data={}){
  return ensureProfileViewLoaded()
    .then(()=>window.renderUserProfileModalImpl(user,data))
    .catch(error=>{toast(error?.message||"Could not open this profile.");});
}
async function friend(id) {
  if(!canFeature("friend_requests")){toast("Friend requests are not available for your rank.");return;}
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
  if(!canFeature("block_users")){toast("Blocking users is not available for your rank.");return;}
  try {
    await api(`/api/users/${encodeURIComponent(id)}/block`,{method:"POST"});
    if(state.user){
      const blocked=new Set((state.user.blocked||[]).map(String));
      blocked.add(String(id));
      state.user.blocked=[...blocked];
    }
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
  if(!canFeature("friend_requests")){toast("Friend requests are not available for your rank.");return;}
  try{await api(`/api/friends/${encodeURIComponent(id)}/accept`,{method:"POST"});toast("Friend request accepted.");if(!mcGetById("topFriendsDropdown")?.classList.contains("hidden"))await toggleFriendsDropdown(true);await loadNotifications();if(state.currentRoom)renderOnline("friends");}catch(e){toast(e.message)}
}
async function removeFriend(id){
  if(!canFeature("manage_friends")&&!canFeature("friend_requests")){toast("Friend management is not available for your rank.");return;}
  if(!confirm("Remove this friendship/request?")) return;
  try{await api(`/api/friends/${encodeURIComponent(id)}`,{method:"DELETE"});toast("Updated.");if(!mcGetById("topFriendsDropdown")?.classList.contains("hidden"))await toggleFriendsDropdown(true);await loadNotifications();if(state.currentRoom)renderOnline("friends");}catch(e){toast(e.message)}
}

/* ---------------- PRIVATE MESSAGES ---------------- */

let dmListRefreshTimer=null;
let dmListRefreshPromise=null;
function scheduleDMListRefresh(){
  if(dmListRefreshTimer)clearTimeout(dmListRefreshTimer);
  dmListRefreshTimer=setTimeout(()=>{
    dmListRefreshTimer=null;
    loadDMList().catch(()=>{});
  },700);
}
async function loadDMList(){
 if(dmListRefreshPromise)return dmListRefreshPromise;
 if(!mcGetById("dmList")){if(!mcGetById("topMessagesDropdown")?.classList.contains("hidden"))await toggleMessagesDropdown(true);return;}
 dmListRefreshPromise=(async()=>{
 try{
  if(!canFeature("private_messages"))return;
  const [data,nicknameData]=await Promise.all([
    api("/api/dm/conversations"),
    api("/api/private-nicknames").catch(()=>({nicknames:{}}))
  ]);
  const conversations=data.conversations||[],nicknames=nicknameData.nicknames||{},lastOpenedId=safeStorage.getItem("mc_dm_last_opened_"+String(state.user?.id||""))||"";
  const stamp=c=>Number(c.lastMessage?.time||c.lastMessage?.createdAt||c.lastMessage?.created_at||0);
  conversations.sort((a,b)=>{const p=c=>Number(Number(c.unreadCount||0)>0)?2:(String(c.user?.id)===lastOpenedId?1:0);return p(b)-p(a)||stamp(b)-stamp(a);});
  const rows=conversations.map(c=>{const id=String(c.user?.id||""),u=c.user||{},last=c.lastMessage||{},name=nicknames[id]||u.displayName||u.username||"User";return `<div class="user-card dm-contact-card dm-inbox-card" data-dm-user="${esc(id)}">${avatar(u,"avatar dm-inbox-avatar")}<div class="dm-contact-copy"><div class="dm-inbox-title"><b>${esc(name)}</b>${Number(c.unreadCount||0)?'<span class="dm-unread-badge">'+Number(c.unreadCount)+'</span>':''}</div><small class="dm-inbox-handle">@${esc(u.username||"member")} · <i class="${u.online?'is-online':'is-offline'}"></i> ${u.online?'Online':'Offline'}</small><div class="dm-inbox-preview">${esc(last.text||(last.attachment?'📎 Attachment':last.youtube?'▶ Shared video':'Start a conversation'))}</div>${last.time||last.createdAt||last.created_at?'<small class="dm-inbox-time">'+esc(fmt(last.time||last.createdAt||last.created_at))+'</small>':''}</div><button class="primary" type="button" data-open-dm="${esc(id)}">Chat</button></div>`;}).join("");
  mcGetById("dmList").innerHTML='<div class="dm-inbox-list">'+(rows||'<p class="muted dm-empty">No conversations here yet.</p>')+'</div>';
  mcGetById("dmList").querySelectorAll("[data-open-dm]").forEach(b=>b.addEventListener("click",()=>openDM(b.dataset.openDm)));
  const search=async()=>{const q=mcGetById("dmUserSearch")?.value.trim()||"",target=mcGetById("dmSearchResults");if(!q){if(target)target.innerHTML="";return;}const u=await api("/api/users?q="+encodeURIComponent(q));if(!target)return;target.innerHTML=(u.users||[]).filter(x=>x.id!==state.user.id&&String(x.username||"").toLowerCase().includes(q.toLowerCase())).map(x=>`<div class="user-card" role="button" tabindex="0" data-dm-search-user="${esc(x.id)}">${avatar(x)}<div style="flex:1"><b>${esc(x.displayName)}</b><small>@${esc(x.username)}</small></div><span aria-hidden="true">›</span></div>`).join("")||'<p class="muted">No matching username.</p>';target.querySelectorAll("[data-dm-search-user]").forEach(row=>{const open=()=>openQuickUserCard(row.dataset.dmSearchUser,row);row.addEventListener("click",open);row.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});});};
  if(mcGetById("dmSearchBtn"))mcGetById("dmSearchBtn").onclick=search;if(mcGetById("dmUserSearch"))mcGetById("dmUserSearch").onkeydown=e=>{if(e.key==="Enter")search();};
 }catch(error){toast(error.message);}
 })();
 try{return await dmListRefreshPromise;}finally{dmListRefreshPromise=null;}
}


// Media-aware previews for quotes and private-message media.// Media-aware previews for quotes and private-message media.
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
  if(message.stickerEmoji&&!message.stickerMedia)return '<span class="mc-quote-sticker mc-animated-sticker" data-motion="'+Number(message.stickerMotion||1)+'"><span>'+esc(message.stickerEmoji)+'</span></span>';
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
function dmAuthenticatedImagePreviewHTML(url,alt="Image",className=""){
 const safe=esc(url),label=esc(alt);
 if(/^\/uploads\//.test(String(url||"")))return '<div class="mc-image-preview '+esc(className)+'"><img class="mc-preview-image" data-mc-dm-auth-src="'+safe+'" alt="'+label+'" loading="lazy" data-mc-image-view="1"></div>';
 return imageMediaPreviewHTML(url,alt,className);
}
function dmMediaPreviewHTML(message){
 const attachment=message.attachment,raw=String(message.text||"").trim();
 if(message.stickerEmoji&&!message.stickerMedia)return '<div class="mc-animated-sticker dm-sticker-preview" data-motion="'+Number(message.stickerMotion||1)+'" aria-label="Sticker"><span>'+esc(message.stickerEmoji)+'</span></div>';
 const doodle=message.doodle?.url||message.doodleUrl||message.doodle?.dataUrl||message.doodleDataUrl;
 if(doodle)return imageMediaPreviewHTML(doodle,"Doodle","dm-doodle-preview");
 if(message.youtube?.videoId)return youtubePreviewHTML(message.youtube.videoId,message.youtube.title||"YouTube video");
 if(message.gifUrl)return '<a class="chat-gif" href="'+esc(message.gifUrl)+'" target="_blank" rel="noopener"><img src="'+esc(message.gifUrl)+'" alt="GIF" loading="lazy"></a>';
 if(attachment?.url){
  const url=esc(attachment.url),type=String(attachment.type||"");
  if(type.startsWith("image/"))return message.stickerMedia?(message.stickerPackId&&!String(url).startsWith("/sticker-assets/")?'<span class="mc-sent-sticker-fallback" aria-label="Sticker">'+mcStickerPackEmoji(message.stickerPackId,message.stickerId)+'</span>':'<img class="'+(message.stickerPackId?'mc-sent-sticker mc-packed-sticker-art':'mc-sent-sticker')+'" data-motion="'+(message.stickerPackId?((Number(String(message.stickerId||"").match(/(\d+)$/)?.[1]||1)-1)%4)+1:0)+'" src="'+url+'" alt="Sticker" loading="lazy">'):dmAuthenticatedImagePreviewHTML(attachment.url,attachment.name||"Image","dm-image-preview");
  if(type.startsWith("video/"))return '<video class="dm-inline-video mc-compact-video" controls playsinline preload="metadata" src="'+url+'"></video>';
  if(type.startsWith("audio/"))return (/^voice-note-filtered-/i.test(String(attachment.name||""))?'<span class="mc-filtered-voice-indicator" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;opacity:.8;margin:2px 0" title="This voice note uses a voice effect">🎚️ Filtered voice</span>':'')+'<audio class="dm-inline-audio mc-compact-audio" controls preload="metadata" src="'+url+'"></audio>';
  return '<a class="mc-file-preview" href="'+url+'" target="_blank" rel="noopener" download><span class="mc-file-icon">📎</span><span class="mc-file-info"><b>'+esc(attachment.name||"Attachment")+'</b><small>Download file</small></span><span class="mc-file-download">⬇</span></a>';
 }
 const yt=raw.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
 if(yt)return youtubePreviewHTML(yt[1],"YouTube video");
 if(/\.gif(?:\?.*)?$/i.test(raw))return '<a class="chat-gif" href="'+esc(raw)+'" target="_blank" rel="noopener"><img src="'+esc(raw)+'" alt="GIF" loading="lazy"></a>';
 if(/\.(mp4|webm|mov)(?:\?.*)?$/i.test(raw))return '<video class="dm-inline-video mc-compact-video" controls playsinline preload="metadata" src="'+esc(raw)+'"></video>';
 if(/\.(mp3|wav|ogg|m4a|aac)(?:\?.*)?$/i.test(raw))return '<audio class="dm-inline-audio mc-compact-audio" controls preload="metadata" src="'+esc(raw)+'"></audio>';
 if(/\.(png|jpe?g|webp)(?:\?.*)?$/i.test(raw))return dmAuthenticatedImagePreviewHTML(raw,"Shared image","dm-image-preview");
 return raw&&/^https?:\/\//i.test(raw)?'<a class="dm-media-link" href="'+esc(raw)+'" target="_blank" rel="noopener">'+esc(raw)+'</a>':"";
}
function dmTextIsMedia(text){
  const raw=String(text||"").trim();
  if(!raw)return false;
  return /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)/i.test(raw)
    || /\.(?:gif|png|jpe?g|webp|mp4|webm|mov|mp3|wav|ogg|m4a|aac)(?:\?.*)?$/i.test(raw)
    || /^https?:\/\/\S+$/i.test(raw) && /(?:\.(?:gif|png|jpe?g|webp|mp4|webm|mov|mp3|wav|ogg|m4a|aac)(?:\?.*)?$|youtube\.com|youtu\.be)/i.test(raw);
}

function ensureDMPinnedBannerStyles(){
  if(document.getElementById("mcDMPinnedBannerFitStyle"))return;
  const style=document.createElement("style");
  style.id="mcDMPinnedBannerFitStyle";
  style.textContent=`
    #modal:has(.dm-chat-header) #dmPinnedMessages,
    #modalBody #dmPinnedMessages{
      display:flex!important;flex:0 0 auto!important;flex-direction:column!important;
      align-self:stretch!important;width:100%!important;max-width:100%!important;
      min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important;
      box-sizing:border-box!important;overflow:visible!important;
      padding:6px 10px!important;gap:5px!important;
    }
    #dmPinnedMessages .dm-pinned-item{
      display:block!important;flex:0 0 auto!important;width:100%!important;
      min-width:0!important;max-width:100%!important;height:auto!important;min-height:34px!important;
      box-sizing:border-box!important;overflow:visible!important;
      white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important;
      text-align:left!important;padding:7px 10px!important;line-height:1.35!important;
    }
    #dmPinnedMessages .dm-pinned-preview{
      display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;
      white-space:normal!important;overflow:visible!important;text-overflow:clip!important;
      overflow-wrap:anywhere!important;word-break:break-word!important;
      line-height:1.35!important;
    }
  `;
  document.head.appendChild(style);
}

function updateDMPinnedBanner(){
  ensureDMPinnedBannerStyles();
  const bar=mcGetById("dmPinnedMessages");if(!bar)return;
  const pinned=(state.dmMessages||[]).filter(message=>message?.pinned&&!message.deleted).sort((x,y)=>Number(x.pinnedAt||0)-Number(y.pinnedAt||0)).slice(0,3);
  bar.classList.toggle("hidden",!pinned.length);
  bar.innerHTML=pinned.map(message=>{
    const preview=String(message.text||"").trim()||(message.attachment?"Photo or attachment":"Message");
    return '<button type="button" class="dm-pinned-item" data-dm-pinned-jump="'+esc(message.id)+'"><span class="dm-pinned-preview">'+esc(preview.slice(0,100))+'</span></button>';
  }).join("");
}

function ensureCustomisedTextEffectsStyles(){
  if(document.getElementById("mcCustomisedTextEffectsGlobal"))return;
  const style=document.createElement("style");style.id="mcCustomisedTextEffectsGlobal";
  style.textContent=".mc-message-text-content[class*='mc-text-effect-']{display:inline-block;max-width:100%}.mc-message-text-content.mc-text-effect-glow{text-shadow:0 0 5px currentColor,0 0 11px currentColor;animation:mcTextGlow 2.4s ease-in-out infinite alternate}.mc-message-text-content.mc-text-effect-shimmer{background-image:linear-gradient(100deg,currentColor 0%,currentColor 35%,#fff 50%,currentColor 65%,currentColor 100%);background-size:250% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextShimmer 2.8s linear infinite}.mc-message-text-content.mc-text-effect-pulse{animation:mcTextPulse 2.1s ease-in-out infinite}.mc-message-text-content.mc-text-effect-rainbow{background:linear-gradient(90deg,#ff5d8f,#ffc857,#5ee6a8,#59c7ff,#b58cff,#ff5d8f);background-size:300% 100%;background-clip:text;-webkit-background-clip:text;color:transparent!important;-webkit-text-fill-color:transparent!important;animation:mcTextRainbow 5s linear infinite}.mc-message-text-content.mc-text-effect-shadow-aura{text-shadow:0 0 4px currentColor,0 0 9px #9b5cff,0 0 17px #7c3aed;animation:mcTextAura 3s ease-in-out infinite alternate}@keyframes mcTextGlow{from{text-shadow:0 0 3px currentColor,0 0 7px currentColor}to{text-shadow:0 0 7px currentColor,0 0 15px currentColor}}@keyframes mcTextShimmer{from{background-position:100% 50%}to{background-position:-150% 50%}}@keyframes mcTextPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.68;transform:scale(1.035)}}@keyframes mcTextRainbow{to{background-position:300% 50%}}@keyframes mcTextAura{from{text-shadow:0 0 4px currentColor,0 0 9px #9b5cff,0 0 17px #7c3aed}to{text-shadow:0 0 8px currentColor,0 0 16px #a78bfa,0 0 24px #6d28d9}}@media(prefers-reduced-motion:reduce){.mc-message-text-content[class*='mc-text-effect-']{animation:none!important}}";
  document.head.appendChild(style);
}
function dmMessageHTML(message, messages, user) {
  ensureCustomisedTextEffectsStyles();
  if(message?.deleted||(message?.albumId&&Number(message.albumIndex)>0))return "";
  const isMine=String(message.from)===String(state.user?.id);
  const sender=isMine?state.user:user;
  const textSettings=sender?.settings||{};
  const textColor=String(message.messageTextColor??textSettings.messageTextColor??"");
  const textFont=String(message.messageFont??textSettings.messageFont??"");
  const textEffect=String(message.messageTextEffect??textSettings.messageTextEffect??"");
  const safeTextColor=/^#[0-9a-f]{6}$/i.test(textColor)?textColor:"";
  const safeTextEffect=["glow","shimmer","pulse","rainbow","shadow-aura"].includes(textEffect)?textEffect:"";
  const textStyle=(safeTextColor?"color:"+esc(safeTextColor)+" !important;":"")+(textFont?"font-family:"+esc(textFont)+" !important;":"");
  const deleteAction=String(message.from)===String(state.user?.id)&&!message.deleted&&canFeature("delete_own_messages")
    ? '<button type="button" class="mini danger dm-delete-icon" data-dm-delete="'+esc(message.id)+'" title="Delete message" aria-label="Delete message">🗑</button>'
    : "";
  const quoted = message.replyTo
    ? dmMessageLookup(messages).get(String(message.replyTo))||null
    : null;

  const quoteAuthor = quoted
    ? (quoted.from === state.user.id ? "You" : user.displayName)
    : null;

  const quoteText = quoted
    ? (quoted.deleted ? "Deleted message" : quotedMessagePlainPreview(quoted))
    : null;

  const senderId=String(sender?.id||"");
  const senderAvatar=message.avatar||sender?.avatar||"";
  const senderProfile={...sender,id:senderId,avatar:senderAvatar};
  const avatarHTML=`<button type="button" class="message-avatar-button dm-message-avatar" data-dm-open-profile="${esc(senderId)}" title="Open ${esc(sender?.displayName||"user")}'s profile" aria-label="Open ${esc(sender?.displayName||"user")}'s profile">${avatar(senderProfile)}</button>`;
  return `
    <div
      class="msg dm-msg ${isMine ? "mine" : "theirs"}"
      data-dmid="${esc(message.id)}"
    >
      ${isMine ? "" : avatarHTML}
      ${isMine ? "" : '<button type="button" class="dm-actions-trigger" aria-label="Message options" title="Message options">⋯</button>'}
      <div class="msg-body">
        ${
          message.replyTo && quoted && !quoted.deleted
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
            ? `<div class="msg-text mc-message-text-content${safeTextEffect?" mc-text-effect-"+safeTextEffect:""}" style="${textStyle}">${esc(message.text)}</div>`
            : ""
        }

        ${message.deleted ? '<div class="msg-text muted">This message was deleted.</div>' : ""}

        ${!message.deleted ? (message.albumId?mcAlbumPreviewHTML(message,messages,true):dmMediaPreviewHTML(message)) : ""}

        ${message.pinned ? '<div class="dm-pinned-message-label">📌 Pinned</div>' : ""}
        <div class="msg-actions dm-message-actions">
          <button type="button" class="mini dm-action-icon ${canFeature("reply_messages")?"":"hidden"}" onclick="replyDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(user.id)}&quot;)" title="Reply" aria-label="Reply">↩</button>
          ${message.text && !message.deleted && canFeature("translate_messages") ? `<button type="button" class="mini dm-action-icon" onclick="translateMessageText(&quot;${esc(message.id)}&quot;,&quot;dm&quot;)" title="Translate to English" aria-label="Translate to English">文</button>` : ""}
          ${message.text && !message.deleted ? `<button type="button" class="mini dm-action-icon" onclick="forwardDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(user.id)}&quot;)" title="Forward" aria-label="Forward">↗</button>` : ""}
          ${!message.deleted ? '<button type="button" class="mini dm-action-icon" data-dm-pin="'+esc(message.id)+'" title="Pin or unpin" aria-label="Pin or unpin message">📌</button>' : ""}
          ${deleteAction}
          ${!isMine && !message.deleted ? `<button type="button" class="mini dm-action-icon dm-report-icon" onclick="reportDMMsg(&quot;${esc(message.id)}&quot;,&quot;${esc(senderId)}&quot;)" title="Report" aria-label="Report">⚑</button>` : ""}
        </div>
      </div>
      ${isMine ? '<button type="button" class="dm-actions-trigger" aria-label="Message options" title="Message options">⋯</button>' : ""}
      ${isMine ? avatarHTML : ""}
      ${isMine ? `<div class="dm-message-receipt" aria-label="${message.read ? "Seen" : "Sent"}">${message.read ? "✓✓" : "✓"}</div>` : ""}
    </div>
  `;
}


function openDMStickerPicker(peerId){
  if(!canFeature("emojis_stickers")){toast("Stickers are not available for your rank.");return;}
  if(!openDMOverlayLayer(stickerPickerMarkup("dmStickerGrid",true),"dm-sticker-overlay")){modal(stickerPickerMarkup("dmStickerGrid",true));}
  setupStickerPicker("dmStickerGrid",peerId);
}
async function mcProcessVoiceEffect(sourceBlob,effect){
  if(!effect||effect==="normal")return sourceBlob;
  const AC=window.AudioContext||window.webkitAudioContext,Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!AC||!Offline)throw new Error("Voice effects are not supported in this browser.");
  const ctx=new AC();
  try{
    const decoded=await ctx.decodeAudioData(await sourceBlob.arrayBuffer());
    const rate=effect==="deep"?.78:effect==="chipmunk"?1.28:effect==="barbie"?1.16:effect==="echo"?.72:1;
    const extra=effect==="echo"?Math.min(1.2,decoded.duration*.3):0;
    const off=new Offline(decoded.numberOfChannels,Math.ceil((decoded.duration/rate+extra+.05)*decoded.sampleRate),decoded.sampleRate);
    const src=off.createBufferSource();src.buffer=decoded;src.playbackRate.value=rate;
    if(effect==="robot"){const osc=off.createOscillator(),mod=off.createGain(),gain=off.createGain(),filter=off.createBiquadFilter();osc.frequency.value=38;mod.gain.value=.28;gain.gain.value=.68;filter.type="bandpass";filter.frequency.value=1150;filter.Q.value=.8;osc.connect(mod);mod.connect(gain.gain);src.connect(gain);gain.connect(filter);filter.connect(off.destination);osc.start();src.start();osc.stop(off.length/off.sampleRate);}
    else if(effect==="echo"){const dry=off.createGain(),delay=off.createDelay(1.5),feedback=off.createGain(),wet=off.createGain();delay.delayTime.value=.24;feedback.gain.value=.28;wet.gain.value=.42;src.connect(dry);dry.connect(off.destination);src.connect(delay);delay.connect(feedback);feedback.connect(delay);delay.connect(wet);wet.connect(off.destination);src.start();}
    else if(effect==="barbie"){const highpass=off.createBiquadFilter(),presence=off.createBiquadFilter(),shine=off.createBiquadFilter(),comp=off.createDynamicsCompressor();highpass.type="highpass";highpass.frequency.value=115;presence.type="peaking";presence.frequency.value=2850;presence.Q.value=1.05;presence.gain.value=3.5;shine.type="highshelf";shine.frequency.value=4200;shine.gain.value=4.5;comp.threshold.value=-19;comp.knee.value=18;comp.ratio.value=2.4;comp.attack.value=.008;comp.release.value=.12;src.connect(highpass);highpass.connect(presence);presence.connect(shine);shine.connect(comp);comp.connect(off.destination);src.start();}
    else{if(effect==="deep"||effect==="chipmunk"){const filter=off.createBiquadFilter();filter.type=effect==="deep"?"lowshelf":"highshelf";filter.frequency.value=effect==="deep"?240:1800;filter.gain.value=effect==="deep"?8:3;src.connect(filter);filter.connect(off.destination);}else src.connect(off.destination);src.start();}
    const rendered=await off.startRendering(),channels=rendered.numberOfChannels,frames=rendered.length,buffer=new ArrayBuffer(44+frames*channels*2),v=new DataView(buffer);
    const str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};str(0,"RIFF");v.setUint32(4,36+frames*channels*2,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,rendered.sampleRate,true);v.setUint32(28,rendered.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,"data");v.setUint32(40,frames*channels*2,true);
    let p=44;for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){const s=Math.max(-1,Math.min(1,rendered.getChannelData(ch)[i]));v.setInt16(p,s<0?s*32768:s*32767,true);p+=2;}
    return new Blob([buffer],{type:"audio/wav"});
  }finally{ctx.close().catch(()=>{});}
}
function openRoomVoiceRecorder(roomId){
  if(!canFeature("voice_note")){toast("Voice notes are not available for your rank.");return;}
  if(!roomId){toast("Join a room before recording a voice note.");return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Voice recording is not supported in this browser.");return;}
  const composer=mcGetById('composer'),chatCard=composer?.closest('.chat-card');
  if(!composer||!chatCard)return;
  mcGetById('roomVoiceInline')?.remove();
  const panel=document.createElement('section');panel.id='roomVoiceInline';panel.className='mc-room-voice-inline';
  panel.innerHTML='<div class="mc-room-voice-head"><strong>🎙️ Voice note</strong><span id="roomVoiceStatus">● Ready</span><span id="roomVoiceTimer" class="dm-voice-timer">00:00</span><button type="button" id="roomVoiceClose" aria-label="Close voice note">×</button></div><div class="mc-voice-effects"><button type="button" class="mini" id="roomVoiceEffectsToggle" aria-expanded="false">🎚️ Voice effects</button><div id="roomVoiceEffects" class="hidden"><button type="button" class="mini" data-voice-effect="normal">Normal</button><button type="button" class="mini" data-voice-effect="deep">😈 Deep</button><button type="button" class="mini" data-voice-effect="chipmunk">🐿️ Chipmunk</button><button type="button" class="mini" data-voice-effect="barbie">🎀 Barbie</button><button type="button" class="mini" data-voice-effect="robot">🤖 Robot</button><button type="button" class="mini" data-voice-effect="echo">🔊 Slow + Echo</button></div></div><div class="mc-room-voice-controls"><span id="roomVoiceWave" class="dm-voice-wave" aria-hidden="true">▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆ ▂</span><button type="button" class="primary" id="roomVoiceRecord">● Record</button><button type="button" class="mini" id="roomVoiceStop" disabled>■ Stop</button></div><div id="roomVoicePreview" class="dm-voice-preview hidden"></div><div class="mc-room-voice-actions hidden" id="roomVoiceActions"><button type="button" class="mini danger" id="roomVoiceDelete">🗑 Delete</button><button type="button" class="primary" id="roomVoiceSend">📤 Send</button></div>';
  chatCard.insertBefore(panel,composer);
  const status=mcGetById('roomVoiceStatus'),timer=mcGetById('roomVoiceTimer'),wave=mcGetById('roomVoiceWave'),record=mcGetById('roomVoiceRecord'),stop=mcGetById('roomVoiceStop'),preview=mcGetById('roomVoicePreview'),actions=mcGetById('roomVoiceActions'),effectsToggle=mcGetById('roomVoiceEffectsToggle'),effects=mcGetById('roomVoiceEffects');let stream=null,recorder=null,chunks=[],started=0,interval=null,blob=null,rawBlob=null,url=null,selectedVoiceEffect="normal",rendering=false;
  const stopTracks=()=>{if(interval)clearInterval(interval);stream?.getTracks().forEach(t=>t.stop());stream=null;};const cleanup=()=>{stopTracks();rawBlob=null;blob=null;if(url){URL.revokeObjectURL(url);url=null;}};const renderVoicePreview=async()=>{if(!rawBlob||rendering)return;rendering=true;const sendButton=mcGetById('roomVoiceSend');if(sendButton)sendButton.disabled=true;status.textContent=selectedVoiceEffect==="normal"?"Preparing preview…":selectedVoiceEffect==="barbie"?"Applying Barbie voice…":"Applying "+selectedVoiceEffect+" effect…";try{const nextBlob=await mcProcessVoiceEffect(rawBlob,selectedVoiceEffect);if(url)URL.revokeObjectURL(url);blob=nextBlob;url=URL.createObjectURL(blob);preview.innerHTML='<audio controls preload="metadata" src="'+url+'"></audio><small>'+timer.textContent+' · '+(selectedVoiceEffect==="normal"?"Normal voice":selectedVoiceEffect==="barbie"?"🎀 Barbie voice":"Filtered · "+selectedVoiceEffect)+'</small>';preview.classList.remove('hidden');actions.classList.remove('hidden');status.textContent='Preview your recording';if(sendButton)sendButton.disabled=false;}catch(err){blob=null;if(url){URL.revokeObjectURL(url);url=null;}preview.innerHTML='<small>Effect could not be applied. Choose another effect or record again. The original will not be sent.</small>';preview.classList.remove('hidden');actions.classList.remove('hidden');if(sendButton)sendButton.disabled=true;status.textContent='Effect failed · original not sent';toast(err.message||'Could not apply voice effect.');}finally{rendering=false;}};
  record.onclick=async()=>{record.disabled=true;blob=null;if(url){URL.revokeObjectURL(url);url=null;}preview.classList.add('hidden');actions.classList.add('hidden');const sendButton=mcGetById('roomVoiceSend');if(sendButton)sendButton.disabled=false;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};recorder.onstop=async()=>{rawBlob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});wave.classList.remove('recording');stopTracks();await renderVoicePreview();};recorder.start();started=Date.now();status.textContent='Recording…';stop.disabled=false;wave.classList.add('recording');interval=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);timer.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');},250);}catch(e){record.disabled=false;status.textContent='Microphone permission is required';toast(e.message||'Microphone access denied.');}};
  effectsToggle.onclick=()=>{const open=effects.classList.toggle('hidden')===false;effectsToggle.setAttribute('aria-expanded',String(open));};effects.querySelectorAll('[data-voice-effect]').forEach(btn=>btn.onclick=()=>{selectedVoiceEffect=btn.dataset.voiceEffect;effects.querySelectorAll('[data-voice-effect]').forEach(b=>{b.classList.toggle('primary',b===btn);b.setAttribute('aria-pressed',String(b===btn));});effectsToggle.textContent='🎚️ Voice: '+btn.textContent;if(rawBlob)renderVoicePreview();});
  stop.onclick=()=>{if(recorder&&recorder.state==='recording'){recorder.stop();stop.disabled=true;record.disabled=true;}};
  mcGetById('roomVoiceDelete').onclick=()=>{cleanup();panel.remove();};
  mcGetById('roomVoiceSend').onclick=async()=>{if(!blob)return;const send=mcGetById('roomVoiceSend');send.disabled=true;send.textContent='Sending…';try{const ext=blob.type.includes('wav')?'wav':blob.type.includes('ogg')?'ogg':blob.type.includes('mp4')?'m4a':'webm';const filtered=selectedVoiceEffect!=="normal";const file=new File([blob],'voice-note-'+(filtered?'filtered-'+selectedVoiceEffect+'-':'')+Date.now()+'.'+ext,{type:blob.type||'audio/webm'});const fd=new FormData();fd.append('text','');fd.append('file',file);const sent=await api('/api/rooms/'+encodeURIComponent(roomId)+'/messages',{method:'POST',body:fd,uploadProgress:true});if(sent.message&&String(state.currentRoom)===String(roomId))appendMessage(sent.message);cleanup();panel.remove();}catch(e){send.disabled=false;send.textContent='📤 Send';toast(e.message||'Could not send voice note.');}};
  mcGetById('roomVoiceClose').onclick=()=>{cleanup();panel.remove();};
  panel.addEventListener('remove',cleanup,{once:true});
}

function openDMVoiceRecorder(peerId){
  if(!canFeature("voice_note")){toast("Voice notes are not available for your rank.");return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('Voice recording is not supported in this browser.');return;}
  modal('<div class="dm-voice-modal"><h2>🎤 Voice message</h2><div id="dmVoiceStatus">Ready to record</div><div id="dmVoiceTimer" class="dm-voice-timer">00:00</div><div class="mc-voice-effects"><button type="button" class="mini" id="dmVoiceEffectsToggle" aria-expanded="false">🎚️ Voice effects</button><div id="dmVoiceEffects" class="hidden"><button type="button" class="mini" data-dm-voice-effect="normal">Normal</button><button type="button" class="mini" data-dm-voice-effect="deep">😈 Deep</button><button type="button" class="mini" data-dm-voice-effect="chipmunk">🐿️ Chipmunk</button><button type="button" class="mini" data-dm-voice-effect="barbie">🎀 Barbie</button><button type="button" class="mini" data-dm-voice-effect="robot">🤖 Robot</button><button type="button" class="mini" data-dm-voice-effect="echo">🔊 Slow + Echo</button></div></div><div id="dmVoiceWave" class="dm-voice-wave" aria-hidden="true">▂ ▄ ▆ ▃ ▇ ▄ ▂ ▅ ▃ ▆ ▂</div><div class="toolbar"><button type="button" class="primary" id="dmVoiceRecord">● Record</button><button type="button" class="mini" id="dmVoiceStop" disabled>■ Stop</button></div><div id="dmVoicePreview" class="dm-voice-preview hidden"></div><div class="toolbar hidden" id="dmVoiceActions"><button type="button" class="mini danger" id="dmVoiceDelete">🗑 Delete</button><button type="button" class="primary" id="dmVoiceSend">📤 Send voice note</button></div></div>');
  const status=mcGetById('dmVoiceStatus'),timer=mcGetById('dmVoiceTimer'),wave=mcGetById('dmVoiceWave'),record=mcGetById('dmVoiceRecord'),stop=mcGetById('dmVoiceStop'),preview=mcGetById('dmVoicePreview'),actions=mcGetById('dmVoiceActions'),effectsToggle=mcGetById('dmVoiceEffectsToggle'),effects=mcGetById('dmVoiceEffects');
  let stream=null,recorder=null,chunks=[],started=0,interval=null,rawBlob=null,blob=null,url=null,selectedVoiceEffect="normal",rendering=false;
  const stopTracks=()=>{if(interval)clearInterval(interval);interval=null;stream?.getTracks().forEach(t=>t.stop());stream=null;};
  const cleanup=()=>{stopTracks();rawBlob=null;blob=null;if(url){URL.revokeObjectURL(url);url=null;}};
  const renderVoicePreview=async()=>{
    if(!rawBlob||rendering)return;rendering=true;const sendButton=mcGetById('dmVoiceSend');if(sendButton)sendButton.disabled=true;
    status.textContent=selectedVoiceEffect==="normal"?"Preparing preview…":selectedVoiceEffect==="barbie"?"Applying Barbie voice…":"Applying "+selectedVoiceEffect+" effect…";
    try{const nextBlob=await mcProcessVoiceEffect(rawBlob,selectedVoiceEffect);if(url)URL.revokeObjectURL(url);blob=nextBlob;url=URL.createObjectURL(blob);
      preview.innerHTML='<audio controls preload="metadata" src="'+url+'"></audio><small>'+timer.textContent+' · '+(selectedVoiceEffect==="normal"?"Normal voice":selectedVoiceEffect==="barbie"?"🎀 Barbie voice":"Filtered · "+selectedVoiceEffect)+'</small>';
      preview.classList.remove('hidden');actions.classList.remove('hidden');status.textContent='Preview your recording';if(sendButton)sendButton.disabled=false;
    }catch(err){blob=null;if(url){URL.revokeObjectURL(url);url=null;}preview.innerHTML='<small>Effect could not be applied. Choose another effect or record again. The original will not be sent.</small>';preview.classList.remove('hidden');actions.classList.remove('hidden');if(sendButton)sendButton.disabled=true;status.textContent='Effect failed · original not sent';toast(err.message||'Could not apply voice effect.');}finally{rendering=false;}
  };
  record.onclick=async()=>{record.disabled=true;blob=null;rawBlob=null;if(url){URL.revokeObjectURL(url);url=null;}preview.classList.add('hidden');actions.classList.add('hidden');
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);chunks=[];recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};recorder.onstop=async()=>{rawBlob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});wave.classList.remove('recording');stopTracks();await renderVoicePreview();};recorder.start();started=Date.now();status.textContent='Recording…';stop.disabled=false;wave.classList.add('recording');interval=setInterval(()=>{const sec=Math.floor((Date.now()-started)/1000);timer.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');},250);
    }catch(e){record.disabled=false;status.textContent='Microphone permission is required';toast(e.message||'Microphone access denied.');}
  };
  effectsToggle.onclick=()=>{const open=effects.classList.toggle('hidden')===false;effectsToggle.setAttribute('aria-expanded',String(open));};
  effects.querySelectorAll('[data-dm-voice-effect]').forEach(btn=>btn.onclick=()=>{selectedVoiceEffect=btn.dataset.dmVoiceEffect;effects.querySelectorAll('[data-dm-voice-effect]').forEach(b=>{b.classList.toggle('primary',b===btn);b.setAttribute('aria-pressed',String(b===btn));});effectsToggle.textContent='🎚️ Voice: '+btn.textContent;if(rawBlob)renderVoicePreview();});
  stop.onclick=()=>{if(recorder&&recorder.state==='recording'){recorder.stop();stop.disabled=true;record.disabled=true;}};
  mcGetById('dmVoiceDelete').onclick=()=>{cleanup();closeModal();};
  mcGetById('dmVoiceSend').onclick=async()=>{if(!blob||rendering)return;const send=mcGetById('dmVoiceSend');send.disabled=true;send.textContent='Sending…';try{
    const ext=blob.type.includes('wav')?'wav':blob.type.includes('ogg')?'ogg':blob.type.includes('mp4')?'m4a':'webm',filtered=selectedVoiceEffect!=="normal";
    const file=new File([blob],'voice-note-'+(filtered?'filtered-'+selectedVoiceEffect+'-':'')+Date.now()+'.'+ext,{type:blob.type||'audio/webm'});const fd=new FormData();fd.append('text','');fd.append('file',file);if(state.dmReplyTo)fd.append('replyTo',state.dmReplyTo);
    const sent=await api('/api/dm/'+encodeURIComponent(peerId),{method:'POST',body:fd,uploadProgress:true});
    if(sent.message){state.dmMessages=state.dmMessages||[];if(!state.dmMessages.some(m=>String(m.id)===String(sent.message.id)))state.dmMessages.push(sent.message);const list=mcGetById('dmMessages');if(list){list.querySelector('.muted')?.remove();list.insertAdjacentHTML('beforeend',dmMessageHTML(sent.message,state.dmMessages,state.dmPeerUser));pruneDMMessageWindow(list);requestAnimationFrame(()=>{if(mcGetById("dmMessages")===list)dmScrollAfterAppend(list);});}}
    cleanup();closeModal();loadDMList().catch(()=>{});
  }catch(e){send.disabled=false;send.textContent='📤 Send voice note';toast(e.message||'Could not send voice note.');}};
  const modalRoot=mcGetById('modal');modalRoot?.addEventListener('click',e=>{if(e.target.closest('.modal-close,.close-modal'))cleanup();},{once:true});
}

function closeDMWallpaperPanel(){
  document.getElementById("mcDMWallpaperPanel")?.remove();
}
async function openDMWallpaperPanel(peerId,peer){
  closeDMWallpaperPanel();
  const panel=document.createElement("section");
  panel.id="mcDMWallpaperPanel";panel.className="mc-dm-wallpaper-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Private chat wallpaper");
  panel.innerHTML='<header><b>🖼️ Chat wallpaper</b><button type="button" data-dm-wallpaper-close aria-label="Close">×</button></header><div class="mc-dm-wallpaper-preview" id="mcDMWallpaperPreview"><span>Wallpaper preview</span></div><label class="mc-dm-wallpaper-pick">Choose from Gallery<input id="mcDMWallpaperFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label><div class="mc-dm-wallpaper-actions"><button type="button" class="mc-dm-wallpaper-remove" id="mcDMWallpaperRemove">Remove</button><button type="button" class="primary" id="mcDMWallpaperSave">Save</button></div><small>Both people in this conversation can see this wallpaper.</small>';
  document.body.appendChild(panel);
  const preview=panel.querySelector("#mcDMWallpaperPreview"),fileInput=panel.querySelector("#mcDMWallpaperFile"),save=panel.querySelector("#mcDMWallpaperSave"),remove=panel.querySelector("#mcDMWallpaperRemove");
  let saved="",pending="",busy=false;
  const paint=value=>{preview.style.backgroundImage=value?'linear-gradient(rgba(0,0,0,.08),rgba(0,0,0,.08)),url("'+value+'")':"";preview.querySelector("span").hidden=!!value;};
  panel.querySelector("[data-dm-wallpaper-close]").onclick=closeDMWallpaperPanel;
  try{
    const result=await api("/api/dm/"+encodeURIComponent(peerId)+"/wallpaper");
    if(!document.body.contains(panel))return;
    saved=String(result.wallpaper||"");paint(saved);requestAnimationFrame(()=>applyDMWallpaper(saved));
  }catch(error){toast(error.message||"Could not load the conversation wallpaper.");closeDMWallpaperPanel();return;}
  fileInput.onchange=()=>{
    const file=fileInput.files?.[0];if(!file)return;
    if(!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)){toast("Choose PNG, JPG, WEBP or GIF.");fileInput.value="";return;}
    if(file.size>2*1024*1024){toast("Choose an image smaller than 2 MB.");fileInput.value="";return;}
    const reader=new FileReader();reader.onload=()=>{pending=String(reader.result||"");paint(pending);};reader.onerror=()=>toast("Could not read that image.");reader.readAsDataURL(file);
  };
  const setBusy=value=>{busy=value;save.disabled=value;remove.disabled=value;save.textContent=value?"Saving…":"Save";};
  save.onclick=async()=>{if(busy)return;const wallpaper=pending||saved;if(!wallpaper){toast("Choose a wallpaper first.");return;}setBusy(true);try{const result=await api("/api/dm/"+encodeURIComponent(peerId)+"/wallpaper",{method:"PUT",body:JSON.stringify({wallpaper})});saved=String(result.wallpaper||wallpaper);pending="";paint(saved);applyDMWallpaper(saved);toast("Shared conversation wallpaper saved.");}catch(error){toast(error.message||"Could not save wallpaper.");}finally{setBusy(false);}};
  remove.onclick=async()=>{if(busy)return;setBusy(true);try{await api("/api/dm/"+encodeURIComponent(peerId)+"/wallpaper",{method:"PUT",body:JSON.stringify({wallpaper:""})});saved="";pending="";fileInput.value="";paint("");applyDMWallpaper("");toast("Conversation wallpaper removed.");}catch(error){toast(error.message||"Could not remove wallpaper.");}finally{setBusy(false);}};
}
function applyDMWallpaper(value){
  const list=document.querySelector("#modal #dmMessages")||document.getElementById("dmMessages");
  if(!list)return;
  const wallpaper=typeof value==="string"?value.trim():"";
  const valid=wallpaper.length<=2800000&&/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(wallpaper);
  if(valid){
    // Inline important styles keep the shared image above legacy PM background rules.
    list.style.setProperty("background-image",'linear-gradient(rgba(0,0,0,.12),rgba(0,0,0,.12)),url("'+wallpaper+'")',"important");
    list.style.setProperty("background-size","cover","important");
    list.style.setProperty("background-position","center center","important");
    list.style.setProperty("background-repeat","no-repeat","important");
    list.style.setProperty("background-color","transparent","important");
    list.dataset.dmWallpaperApplied="true";
  }else{
    ["background-image","background-size","background-position","background-repeat","background-color"].forEach(property=>list.style.removeProperty(property));
    delete list.dataset.dmWallpaperApplied;
  }
}
async function openDM(id) {
  const openRequest=(window.__mcDMOpenRequest=(Number(window.__mcDMOpenRequest)||0)+1);
  if(String(id)==="phillip-bot"){toast("Phillip does not accept private messages.");return;}
  if(!canFeature("private_messages"))return;
  try {
    let user;
    if(String(id)==="system-bot"){
      // The dedicated profile endpoint is /api/users/:id/profile. The PM
      // nickname must never override Aurora's canonical display name.
      try{
        const profile=await api("/api/users/system-bot/profile");
        user={...(profile.user||profile),id:"system-bot",username:"Aurora",displayName:"Aurora",rank:"BOT",online:true,isAuroraBot:true};
      }catch(error){
        user={id:"system-bot",username:"Aurora",displayName:"Aurora",rank:"BOT",online:true,customStatus:"AI · Always here",settings:{},avatar:"",isAuroraBot:true};
      }
    }else{
      // Reuse already-loaded peer data when available; otherwise fetch the
      // peer profile directly instead of downloading the entire user directory.
      user=mcCachedOnlineUserById(id)
        ||(String(state.dmPeerUser?.id)===String(id)?state.dmPeerUser:null);
      if(!user){
        try{const profile=await api(`/api/users/${encodeURIComponent(id)}/profile`);user=profile.user||profile;}
        catch{
          const users=await api("/api/users");
          user=(users.users||[]).find(x=>String(x.id)===String(id));
        }
      }
    }
    if (!user) {
      toast("User not found.");
      return;
    }
    if(user.isPhillipBot){
      toast("Phillip does not accept private messages.");
      return;
    }

    if(openRequest!==window.__mcDMOpenRequest)return;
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

    const [data,nickData]=await Promise.all([
      api(`/api/dm/${encodeURIComponent(id)}?limit=${CHAT_HISTORY_PAGE_SIZE}`),
      api('/api/private-nicknames').catch(()=>({nicknames:{}}))
    ]);
    if(openRequest!==window.__mcDMOpenRequest)return;
    const messages = data.messages || [];
    state.dmMessages = messages;
    dmHistoryState={peerId:nextPeerId,oldestId:data.nextCursor||messages[0]?.id||"",hasMore:!!data.hasMore,loading:false,loadingAll:false};
    activeDMSyncSignature="";
    activeDMSyncItemSignatures=new Map();
    const privateNickname=String(id)==="system-bot"?"":((nickData.nicknames||{})[String(user.id)]||'');
    // Some older Aurora messages already carry the correct uploaded avatar.
    if(String(id)==="system-bot"&&!user.avatar){
      const avatarMessage=messages.find(message=>String(message.from)!==String(state.user?.id)&&String(message.avatar||"").trim());
      if(avatarMessage?.avatar)user.avatar=avatarMessage.avatar;
    }
    modal(`
      <div class="dm-chat-header">
        <div class="dm-chat-person">
          <button type="button" class="dm-profile-link dm-profile-avatar" data-dm-open-profile="${esc(user.id)}" aria-label="Open ${esc(user.displayName)}'s profile">${avatar(user,"avatar dm-peer-avatar")}</button>
          <div class="dm-chat-person-copy">
            <button type="button" class="dm-profile-link dm-profile-name" data-dm-open-profile="${esc(user.id)}">${esc(privateNickname||user.displayName)}</button>
            <span><i class="${user.online?'is-online':'is-offline'}"></i> ${user.online?'Online':'Offline'}</span>
          </div>
        </div>
        <div class="dm-chat-actions">
          <button type="button" class="mini dm-settings-toggle" id="dmChatSettingsBtn" title="Conversation settings" aria-expanded="false">⚙️</button>
          ${canFeature("clear_private_messages")&&String(id)!=="system-bot"&&String(id)!==String(state.user?.id)?'<button type="button" class="mini dm-clear-pms-button" id="dmClearPmsBtn" title="Clear private messages" aria-label="Clear private messages">🧹</button>':""}
          <button type="button" class="mini mc-dm-live-header-stop hidden" id="dmLiveLocationHeaderStop" title="Stop sharing live location" aria-label="Stop sharing live location">📍̸</button>
          
          <button type="button" class="mini dm-minimize-button" id="dmChatMinimizeBtn" title="Minimize conversation" aria-label="Minimize conversation">−</button>
          <button type="button" class="mini dm-close-button" id="dmChatCloseBtn" title="Close conversation" aria-label="Close conversation">×</button>
          <div class="dm-settings-menu hidden" id="dmChatSettingsMenu">
<button type="button" data-dm-action="nickname">✏️ <span><b>Nickname</b><small>Set a private nickname</small></span></button>
<button type="button" data-dm-action="wallpaper" data-mc-feature="chat_wallpaper">🖼️ <span><b>Wallpaper</b><small>Change shared chat wallpaper</small></span></button>
<button type="button" data-dm-action="ignore">🚫 <span><b>Ignore</b><small>Block this user</small></span></button>
<button type="button" data-dm-action="report">⚑ <span><b>Report</b><small>Report this conversation</small></span></button></div></div>
      </div>
      
      <div id="dmPinnedMessages" class="dm-pinned-bar hidden" aria-label="Pinned messages"></div>
      <div
        id="dmMessages"
        class="messages dm-message-list"
      >
        ${
          messages.length
            ? messages.map(message => dmMessageHTML(message, messages, user)).join("")
            : `<p class="muted">No private messages yet.</p>`
        }
        <section id="dmLiveLocationCard" class="mc-dm-live-card hidden" aria-label="Live location message"></section>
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

      <section id="dmLiveLocationPanel" class="mc-dm-live-panel hidden" aria-label="Share live location">
        <div class="mc-dm-live-panel-head"><strong>Share Live Location</strong><button type="button" id="dmLiveLocationClose" aria-label="Close">×</button></div>
        <div class="mc-dm-live-durations"><button type="button" data-live-duration="15" class="selected">15 minutes</button><button type="button" data-live-duration="60">1 hour</button><button type="button" data-live-duration="480">8 hours</button></div>
        <button type="button" id="dmLiveLocationStart" class="primary">Share Live Location</button>
        <p class="muted">Only this conversation can see your live location.</p>
      </section>
      <section id="dmLiveLocationStatus" class="mc-dm-live-status hidden" aria-live="polite"></section>
      <div id="dmTypingStatus" class="dm-typing-status" aria-live="polite" style="min-height:18px;padding:2px 14px;font-size:12px;color:var(--muted,#9ca3af)"></div>
      <form id="dmForm" class="composer dm-composer" data-peer-id="${esc(id)}">
        <button type="button" class="dm-tools-toggle" id="dmToolsToggle" aria-expanded="false" aria-label="More message tools">＋</button><div class="dm-tools-drawer hidden" id="dmToolsDrawer"><button type="button" data-dm-tool="attach" data-mc-feature="media_access">📎 Upload</button><button type="button" data-dm-tool="voice" data-mc-feature="voice_note">🎤 Voice message</button><button type="button" data-dm-tool="sticker" data-mc-feature="emojis_stickers">🩷 Stickers</button><button type="button" data-dm-tool="youtube" data-mc-feature="use_youtube">▶️ YouTube</button><button type="button" data-dm-tool="doodle" data-mc-feature="doodle_studio">✏️ Doodle</button><button type="button" data-dm-tool="gif" data-mc-feature="gif_search|gif_sending">🎞️ GIF</button><button type="button" data-dm-tool="live-location" data-mc-feature="live_location_sharing">📍 Share live location</button><input id="dmFile" type="file" accept="image/*,video/*,audio/*,.mp4,.webm,.mov" hidden></div>
        <span id="dmFileName" class="muted dm-file-name"></span>
        <textarea id="dmText" rows="1" placeholder="Write a private message…" maxlength="4000" autocomplete="off"></textarea>
        <button type="button" class="mc-tone-trigger" data-mc-tone-channel="dm" data-mc-feature="ai_tone_fixer_dm" aria-label="AI Tone Fixer" title="AI Tone Fixer">✨</button><button class="send" type="submit">Send ↗</button>
      </form>
    `);
    applyFeatureVisibility(mcGetById("modalBody"));
    // Keep the initial reply preview inside the sticky composer, just like a newly selected reply.
    const initialDMReplybar=mcGetById("modalBody")?.querySelector(".dm-replybar");
    const initialDMForm=mcGetById("dmForm");
    if(initialDMReplybar&&initialDMForm)initialDMForm.insertBefore(initialDMReplybar,initialDMForm.firstChild);
    mcSetupDMLiveLocation(String(id),user);
    try{const wallpaperData=await api("/api/dm/"+encodeURIComponent(id)+"/wallpaper");if(String(state.dmUserId)===String(id))applyDMWallpaper(wallpaperData.wallpaper||"");}catch(error){console.warn("Could not load PM wallpaper:",error?.message||error);}
    if(state.socket){state.socket.off("dm:wallpaper",window.__mcDMWallpaperListener);window.__mcDMWallpaperListener=payload=>{if(String(state.dmUserId)===String(payload?.peerId||""))applyDMWallpaper(payload.wallpaper||"");};state.socket.on("dm:wallpaper",window.__mcDMWallpaperListener);}

    // Dock the global site header to the top while a PM is open, then start
    // the PM sheet at the header's measured bottom edge (not a guessed 60px).
    const syncDMSiteHeader=()=>{
      const overlay=mcGetById("modal"),card=overlay?.querySelector(".modal-card");
      const header=document.querySelector(".top-header");
      if(!overlay||!card||!header||!overlay.querySelector("#modalBody .dm-chat-header"))return;
      header.style.setProperty("position","fixed","important");
      header.style.setProperty("top","0px","important");
      header.style.setProperty("left","0px","important");
      header.style.setProperty("right","0px","important");
      header.style.setProperty("z-index","2147483000","important");
      header.style.setProperty("transform","none","important");
      const height=Math.ceil(header.getBoundingClientRect().height||header.offsetHeight||0);
      overlay.style.setProperty("--mc-dm-header-height",height+"px");
      overlay.style.setProperty("position","fixed","important");
      overlay.style.setProperty("top",height+"px","important");
      overlay.style.setProperty("right","0px","important");
      overlay.style.setProperty("bottom","calc(40px + env(safe-area-inset-bottom, 0px))","important");
      overlay.style.setProperty("left","0px","important");
      overlay.style.setProperty("height","auto","important");
      overlay.style.setProperty("padding","0","important");
      overlay.style.setProperty("margin","0","important");
      card.style.setProperty("width","100%","important");
      card.style.setProperty("height","100%","important");
      card.style.setProperty("max-height","100%","important");
      card.style.setProperty("margin","0","important");
      card.style.setProperty("border-radius","16px 16px 0 0","important");
    };
    syncDMSiteHeader();
    requestAnimationFrame(syncDMSiteHeader);
    window.addEventListener("resize",syncDMSiteHeader,{passive:true});

    mcGetById('modalBody')?.querySelectorAll('[data-dm-bottom-action]').forEach(button=>{
      button.addEventListener('click',event=>{
        event.preventDefault();
        event.stopPropagation();
        const target=mcGetById(button.dataset.dmBottomAction);
        if(target&&!target.disabled)target.click();
      });
    });
    mcGetById('dmToolsToggle')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();mcGetById('dmEmojiPicker')?.classList.add('hidden');const drawer=mcGetById('dmToolsDrawer'),button=mcGetById('dmToolsToggle');if(!drawer||!button)return;const opening=drawer.classList.contains('hidden');if(opening){drawer.classList.remove('hidden');drawer.classList.add('open');button.setAttribute('aria-expanded','true');positionChatTools(button,drawer,'grid');}else closeQuickActions(drawer,button);});
    mcGetById('dmEmojiToggle')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();closeQuickActions(mcGetById('dmToolsDrawer'),mcGetById('dmToolsToggle'));mcGetById('dmEmojiPicker')?.classList.toggle('hidden');});
    mcGetById('dmEmojiPicker')?.addEventListener('click',event=>{if(event.target.closest('[data-dm-emoji]'))mcGetById('dmEmojiPicker')?.classList.add('hidden');});
    mcGetById('dmToolsDrawer')?.addEventListener('click',event=>{const tool=event.target.closest('[data-dm-tool]');if(!tool)return;const kind=tool.dataset.dmTool;closeQuickActions(mcGetById('dmToolsDrawer'),mcGetById('dmToolsToggle'));if(kind==='attach'){mcGetById('dmFile')?.click();return;}if(kind==='voice'){openDMVoiceRecorder(id);return;}if(kind==='sticker'){openDMStickerPicker(id);return;}if(kind==='gif'){openGifPicker(id);return;}if(kind==='youtube'){openYoutubePanel(id);return;}if(kind==='doodle'){openDoodleComposer(id);return;}});
    const dmSettings=mcGetById('dmChatSettingsMenu'),dmSettingsBtn=mcGetById('dmChatSettingsBtn');
    dmSettingsBtn?.addEventListener('click',()=>{dmSettings?.classList.toggle('hidden');dmSettingsBtn.setAttribute('aria-expanded',String(!dmSettings?.classList.contains('hidden')));});
    mcGetById("dmClearPmsBtn")?.addEventListener("click",async()=>{
      if(!confirm("Clear the entire private conversation with "+String(user.displayName||user.username||"this user")+" for both participants? This cannot be undone."))return;
      const button=mcGetById("dmClearPmsBtn");if(button)button.disabled=true;
      try{
        const result=await api("/api/dm/"+encodeURIComponent(id)+"/clear",{method:"DELETE"});
        state.dmMessages=[];dmHistoryState={peerId:String(id),oldestId:"",hasMore:false,loading:false,loadingAll:false};
        const list=mcGetById("dmMessages");if(list)list.innerHTML='<p class="muted">No private messages yet.</p>';
        const pins=mcGetById("dmPinnedMessages");if(pins){pins.innerHTML="";pins.classList.add("hidden");}
        loadDMList().catch(()=>{});
        toast("Private conversation cleared. "+Number(result.removed||0)+" messages removed.");
      }catch(error){toast(error.message||"Could not clear private messages.");if(button)button.disabled=false;}
    });
    mcGetById('dmChatCloseBtn')?.addEventListener('click',closeModal);
    mcGetById('dmChatMinimizeBtn')?.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      minimizeActiveDM();
    });
    // Tapping a PM avatar or conversation-header name opens the full public profile directly.
    mcGetById('modalBody')?.addEventListener('click',event=>{
      const profile=event.target.closest('[data-dm-open-profile]');
      if(!profile||!mcGetById('modalBody')?.contains(profile))return;
      event.preventDefault();event.stopPropagation();
      openPeoplePublicProfile(profile.dataset.dmOpenProfile);
    },true);
    mcGetById("modalBody")?.addEventListener("click",event=>{
      const jump=event.target?.closest?.("[data-dm-pinned-jump]");if(!jump)return;
      const target=mcGetById("dmMessages")?.querySelector('[data-dmid="'+CSS.escape(String(jump.dataset.dmPinnedJump||""))+'"]');
      if(target){target.scrollIntoView({behavior:"smooth",block:"center"});target.classList.add("dm-pinned-highlight");setTimeout(()=>target.classList.remove("dm-pinned-highlight"),1800);}
    });
    updateDMPinnedBanner();
    mcGetById('dmMessages')?.addEventListener("click",async event=>{
      const pinButton=event.target?.closest?.("[data-dm-pin]");
      if(pinButton){
        event.preventDefault();event.stopPropagation();
        const messageId=String(pinButton.dataset.dmPin||""),message=(state.dmMessages||[]).find(item=>String(item.id)===messageId);
        if(!message||message.deleted||!state.dmUserId)return;
        pinButton.disabled=true;
        try{
          const result=await api("/api/dm/"+encodeURIComponent(state.dmUserId)+"/messages/"+encodeURIComponent(messageId)+"/pin",{method:"POST",body:JSON.stringify({pinned:!message.pinned})});
          const updated=result.message||{...message,pinned:!message.pinned};
          state.dmMessages=(state.dmMessages||[]).map(item=>String(item.id)===messageId?{...item,...updated}:item);
          const list=mcGetById("dmMessages");if(list&&state.dmPeerUser)list.innerHTML=state.dmMessages.map(item=>dmMessageHTML(item,state.dmMessages,state.dmPeerUser)).join("");
          updateDMPinnedBanner();toast(updated.pinned?"Message pinned for both people.":"Message unpinned.");
        }catch(error){toast(error.message||"Could not update pinned message.");pinButton.disabled=false;}
        return;
      }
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
        const existing=list&&Array.from(list.children).find(node=>String(node.dataset?.dmid||"")===messageId);
        if(existing&&state.dmPeerUser){
          const replacement=state.dmMessages.find(item=>String(item.id)===messageId);
          if(replacement&&!replacement.deleted){const holder=document.createElement("div");holder.innerHTML=dmMessageHTML(replacement,state.dmMessages,state.dmPeerUser);if(holder.firstElementChild)existing.replaceWith(holder.firstElementChild);else existing.remove();}
          else existing.remove();
        }
        toast("Private message deleted.");
        loadDMList().catch(()=>{});
      }catch(error){toast(error.message||"Could not delete the message.");button.disabled=false;}
    });
    dmSettings?.querySelectorAll('[data-dm-action]').forEach(btn=>btn.addEventListener('click',async()=>{
      const action=btn.dataset.dmAction;dmSettings.classList.add('hidden');
      if(action==='nickname'){modal(`<h2>Set nickname for this user</h2><p class="muted">Only you can see this nickname. Their username and account identity stay unchanged.</p><input id="privateNicknameInput" maxlength="50" value="${esc(privateNickname)}" placeholder="Private nickname"><div class="toolbar"><button class="primary" id="savePrivateNicknameBtn">Save</button></div>`);mcGetById('savePrivateNicknameBtn').onclick=async()=>{try{await api('/api/private-nickname',{method:'POST',body:JSON.stringify({targetId:user.id,nickname:mcGetById('privateNicknameInput').value.trim()})});closeModal();openDM(user.id);}catch(e){toast(e.message)}};return;}
      if(action==='wallpaper'){openDMWallpaperPanel(String(id),user);return;}
      if(action==='ignore'){try{await block(user.id);closeModal();toast('User ignored.');}catch(e){toast(e.message)}return;}
      if(action==='report'){const reason=prompt('Reason for reporting this private conversation:','Inappropriate private message');if(reason===null)return;try{await api('/api/report',{method:'POST',body:JSON.stringify({reportedUserId:user.id,conversationWithId:state.user.id,reason})});toast('Report submitted.');}catch(e){toast(e.message)}}
    }));
    const box = mcGetById("dmMessages");
    if (box) {
      scrollDMToBottom(box,true);
      box.addEventListener("scroll",()=>{if(box.scrollTop<80)loadOlderDMMessages(id).catch(()=>{});else if(box.scrollHeight-box.scrollTop-box.clientHeight<120)pruneDMMessageWindow(box);},{passive:true});
    }
    // The conversation DOM now exists. Fetch again now so a message that arrived
    // while the contact list/modal was loading appears without reopening the DM.
    // The active conversation receives incoming messages directly via Socket.IO.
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
    setupMultiPhotoPicker("dmFile","dmFileName");

    const draftKey="mc_dm_draft_"+String(state.user?.id||"")+"_"+String(id);
    const dmInput=mcGetById("dmText");
    if(dmInput){mcBindEnterToSend(dmInput,mcGetById("dmForm"));dmInput.value=safeStorage.getItem(draftKey)||"";dmInput.style.height="auto";dmInput.style.height=Math.min(dmInput.scrollHeight,144)+"px";dmInput.addEventListener("input",()=>{dmInput.style.height="auto";dmInput.style.height=Math.min(dmInput.scrollHeight,144)+"px";if(dmInput.value)safeStorage.setItem(draftKey,dmInput.value);else safeStorage.removeItem(draftKey);if(state.socket?.connected)state.socket.emit("dm-typing",{userId:id,user:state.user?.displayName||state.user?.username,typing:!!dmInput.value.trim()});});}
    mcGetById("dmForm").onsubmit = async e => {
      e.preventDefault();
      const form=mcGetById("dmForm");
      if(!form||form.dataset.sending==="1")return;
      const input = mcGetById("dmText");
      const dmFileInput=mcGetById("dmFile"),selectedFiles=Array.from(dmFileInput?.files||[]);let file=selectedFiles[0]||null;
      const text = input?.value.trim()||"";
      if(/^\/remind(?:\s|$)/i.test(text)){if(selectedFiles.length){toast("Set a reminder without an attachment.");return;}await mcCreateReminderCommand(text,"dm",id,input,"");return;}
      if(selectedFiles.length){
        if(selectedFiles.length>1&&!selectedFiles.every(item=>String(item.type||"").startsWith("image/"))){toast("Select photos of the same type to send them together.");return;}
        const queuedFiles=selectedFiles.slice(),peerId=String(id),queuedReply=state.dmReplyTo,albumId="alb-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9),hasText=!!text;
        if(dmFileInput){dmFileInput.value="";dmFileInput.dispatchEvent(new Event("mc-clear-multi"));}
        if(mcGetById("dmFileName"))mcGetById("dmFileName").textContent="";
        void (async()=>{
          try{
            const preparedFiles=await Promise.all(queuedFiles.map(mcPreparePhotoUpload));
            const results=await mcMapConcurrent(preparedFiles,4,async(photo,index)=>{
              const fd=new FormData();fd.append("text","");fd.append("file",photo);
              if(preparedFiles.length>1){fd.append("albumId",albumId);fd.append("albumIndex",String(index));fd.append("albumCount",String(preparedFiles.length));}
              if(!hasText&&index===0&&queuedReply)fd.append("replyTo",queuedReply);
              return api("/api/dm/"+encodeURIComponent(peerId),{method:"POST",body:fd,uploadProgress:true});
            });
            if(results.length!==preparedFiles.length||results.some(result=>!result?.message))throw new Error("The server did not confirm every photo.");
            if(String(state.dmUserId)!==peerId)return;
            for(const result of results){state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];if(!state.dmMessages.some(item=>String(item.id)===String(result.message.id))){state.dmMessages.push(result.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser||user));}}}
            if(preparedFiles.length>1){const first=results.map(result=>result.message).find(item=>Number(item.albumIndex)===0);const node=first&&mcGetById("dmMessages")?.querySelector(`[data-dmid="${CSS.escape(String(first.id))}"]`);if(node)node.outerHTML=dmMessageHTML(first,state.dmMessages,state.dmPeerUser||user);}
            if(mcGetById("dmMessages"))dmScrollAfterAppend(mcGetById("dmMessages"));
            loadDMList().catch(()=>{});toast(preparedFiles.length===1?"Photo sent privately.":preparedFiles.length+" photos sent privately.");
          }catch(error){toast(error.message||"Some photos could not be sent. Please select them again to retry.");}
        })();
        selectedFiles.length=0;file=null;
        if(!hasText){if(queuedReply){state.dmReplyTo=null;state.dmReplyUser=null;state.dmReplyAuthor=null;state.dmReplyText=null;mcGetById("dmReplybar")?.remove();}return;}
      }
      if (!text && !file) return;
      const sendButton=form.querySelector('button[type="submit"]');
      form.dataset.sending="1";
      if(sendButton){sendButton.disabled=true;sendButton.textContent="Sending…";}
      try {
        if(selectedFiles.length>1){
          if(!selectedFiles.every(item=>String(item.type||"").startsWith("image/"))){toast("Select photos of the same type to send them together.");return;}
          const peerId=String(id),submittedText=text,albumId="alb-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,9);
          const preparedFiles=await Promise.all(selectedFiles.map(mcPreparePhotoUpload));
          const results=await mcMapConcurrent(preparedFiles,4,async(photo,index)=>{
            const fd=new FormData();fd.append("text",index===0?submittedText:"");fd.append("file",photo);fd.append("albumId",albumId);fd.append("albumIndex",String(index));fd.append("albumCount",String(preparedFiles.length));if(index===0&&state.dmReplyTo)fd.append("replyTo",state.dmReplyTo);
            return api("/api/dm/"+encodeURIComponent(peerId),{method:"POST",body:fd,uploadProgress:true});
          });
          if(results.length!==preparedFiles.length||results.some(result=>!result?.message))throw new Error("The server did not confirm every photo. Your selection has been kept; please retry.");
          if(String(state.dmUserId)!==peerId||mcGetById("dmForm")!==form)return;
          for(const result of results){state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];if(!state.dmMessages.some(item=>String(item.id)===String(result.message.id))){state.dmMessages.push(result.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser||user));}}}
          const albumFirst=results.map(result=>result.message).find(item=>Number(item.albumIndex)===0);const albumNode=albumFirst&&mcGetById("dmMessages")?.querySelector(`[data-dmid="${CSS.escape(String(albumFirst.id))}"]`);if(albumNode)albumNode.outerHTML=dmMessageHTML(albumFirst,state.dmMessages,state.dmPeerUser||user);
          if(mcGetById("dmMessages"))dmScrollAfterAppend(mcGetById("dmMessages"));
          input.value="";safeStorage.removeItem(draftKey);if(dmFileInput){dmFileInput.value="";dmFileInput.dispatchEvent(new Event("mc-clear-multi"));}if(mcGetById("dmFileName"))mcGetById("dmFileName").textContent="";
          state.dmReplyTo=null;state.dmReplyUser=null;state.dmReplyAuthor=null;state.dmReplyText=null;mcGetById("dmReplybar")?.remove();loadDMList().catch(()=>{});toast(results.length+" photos sent privately.");return;
        }
        const fd = new FormData();
        fd.append("text", text);
        if (state.dmReplyTo) fd.append("replyTo", state.dmReplyTo);
        if (file) fd.append("file", file);
        const sent = await api(`/api/dm/${encodeURIComponent(id)}`, {method:"POST",body:fd,uploadProgress:!!file});
        // A fast conversation switch must never render the previous peer's send
        // response inside the newly opened conversation.
        if(String(state.dmUserId)!==String(id)||mcGetById("dmForm")!==form)return;
        // Reconcile only this private conversation after a successful send.
        // The refresh updates the open message list, not the website or modal.
        // Render the acknowledged message immediately instead of reloading users,
        // conversation history and nicknames after every send.
        if(sent.message){
          state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
          if(!state.dmMessages.some(item=>String(item.id)===String(sent.message.id))){
            state.dmMessages.push(sent.message);
            const list=mcGetById("dmMessages");
            if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(sent.message,state.dmMessages,state.dmPeerUser||user));dmScrollAfterAppend(list);}
          }
        }
        if(sent.reply){
          state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
          if(!state.dmMessages.some(item=>String(item.id)===String(sent.reply.id))){
            state.dmMessages.push(sent.reply);
            const list=mcGetById("dmMessages");
            if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(sent.reply,state.dmMessages,state.dmPeerUser||user));dmScrollAfterAppend(list);}
          }
        }
        input.value=""; safeStorage.removeItem(draftKey); if(state.socket?.connected)state.socket.emit("dm-typing",{userId:id,user:state.user?.displayName||state.user?.username,typing:false}); if(mcGetById("dmFile")){mcGetById("dmFile").value="";mcGetById("dmFile").dispatchEvent(new Event("mc-clear-multi"));} if(mcGetById("dmFileName")) mcGetById("dmFileName").textContent="";
        state.dmReplyTo=null; state.dmReplyUser=null; state.dmReplyAuthor=null; state.dmReplyText=null; mcGetById("dmReplybar")?.remove();
        // The API response renders the sender copy; Socket.IO delivers it to the recipient and other devices.
        loadDMList().catch(()=>{});
      } catch(error){ toast(error.message); }
      finally{
        if(form.isConnected){form.dataset.sending="0";if(sendButton){sendButton.disabled=false;sendButton.textContent="Send ↗";}}
      }
    };
    mcGetById("reportDmBtn")?.addEventListener("click",async()=>{const reason=prompt("Reason for reporting this private conversation:","Inappropriate private message");if(reason===null)return;try{await api("/api/report",{method:"POST",body:JSON.stringify({reportedUserId:id,conversationWithId:state.user.id,reason})});toast("Report submitted.");}catch(e){toast(e.message)}});
    mcGetById("dmText")?.focus();
    if(String(id)==="system-bot"){
      const greetingForm=new FormData();greetingForm.append("companionGreeting","1");
      api("/api/dm/"+encodeURIComponent(id),{method:"POST",body:greetingForm}).then(result=>{
        if(!result?.reply)return;
        state.dmMessages=Array.isArray(state.dmMessages)?state.dmMessages:[];
        if(!state.dmMessages.some(item=>String(item.id)===String(result.reply.id))){
          state.dmMessages.push(result.reply);
          if(String(state.dmUserId)===String(id)){
            const list=mcGetById("dmMessages");
            if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.reply,state.dmMessages,state.dmPeerUser||user));dmScrollAfterAppend(list);}
          }
        }
        loadDMList().catch(()=>{});
      }).catch(error=>console.warn("Nico opening greeting failed:",error?.message||error));
    }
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
  if(!canFeature("reply_messages")){toast("Replying is not available for your rank.");return;}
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

  // A reply action belongs to the conversation currently rendered.
  // Use the form's peer ID as the source of truth; never stack a second modal.
  const form=mcGetById("dmForm");
  if(form){
    const activePeer=String(form.dataset.peerId||state.dmUserId||"");
    if(activePeer)state.dmUserId=activePeer;
    mcGetById("dmReplybar")?.remove();
    const bar=document.createElement("div");
    bar.id="dmReplybar";bar.className="dm-replybar";
    bar.innerHTML='<div class="dm-reply-content"><div><strong>↪ Replying to '+esc(state.dmReplyAuthor||"User")+'</strong><div class="dm-reply-preview">'+esc(state.dmReplyText||"Message")+'</div></div><button type="button" class="mini danger" id="dmCancelReply" aria-label="Cancel reply">×</button></div>';
    form.insertBefore(bar,form.firstChild);
    mcGetById("dmCancelReply")?.addEventListener("click",cancelDMReply);
    mcGetById("dmText")?.focus();
  } else {
    // A reply action must never open or stack another conversation modal.
    // If the composer was temporarily detached, recover the existing DM form
    // from the active modal body and attach the reply bar there.
    const activeBody=mcGetById("modalBody");
    const activeForm=activeBody?.querySelector("#dmForm.dm-composer");
    if(activeForm){
      const bar=document.createElement("div");
      bar.id="dmReplybar";bar.className="dm-replybar";
      bar.innerHTML='<div class="dm-reply-content"><div><strong>↪ Replying to '+esc(state.dmReplyAuthor||"User")+'</strong><div class="dm-reply-preview">'+esc(state.dmReplyText||"Message")+'</div></div><button type="button" class="mini danger" id="dmCancelReply" aria-label="Cancel reply">×</button></div>';
      activeForm.insertBefore(bar,activeForm.firstChild);
      mcGetById("dmCancelReply")?.addEventListener("click",cancelDMReply);
      activeForm.querySelector("#dmText")?.focus();
    }else{
      state.dmReplyTo=null;state.dmReplyUser=null;state.dmReplyAuthor=null;state.dmReplyText=null;
      toast("This conversation is no longer open. Reopen it from your inbox to reply.");
    }
  }
}

function cancelDMReply() {
  state.dmReplyTo = null;
  state.dmReplyUser = null;
  state.dmReplyAuthor = null;
  state.dmReplyText = null;
  mcGetById("dmReplybar")?.remove();
  mcGetById("dmText")?.focus();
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
        ${n.attachment?.type?.startsWith('image/')?`<img class="news-attachment" src="${esc(n.attachment.url)}" alt="News photo" loading="lazy" data-mc-image-view tabindex="0" role="button" aria-label="Expand news photo">`:''}
        <div class="news-actions news-actions-clean">${canFeature('news_react')?`<button class="news-like-button news-like-icon ${liked?'is-liked':''}" type="button" data-news-like="${esc(n.id)}" aria-pressed="${liked}" aria-label="${liked?'Unlike':'Like'}" title="${liked?'Unlike':'Like'}">♥</button>`:""}<button class="news-comments-action" type="button" data-news-comments="${esc(n.id)}">▢ <span>Comments</span></button></div>
        <div class="social-post-options hidden" id="newsOptions-${esc(n.id)}"><button type="button" data-news-likes="${esc(n.id)}">♥ Likes</button>${String(n.authorId)===String(state.user?.id)?`<button type="button" data-news-edit="${esc(n.id)}">✎ Edit</button>`:""}${canFeature('delete_news')?`<button type="button" data-news-delete="${esc(n.id)}">⌫ Delete</button>`:""}${canFeature('news_report')?`<button type="button" data-news-report="${esc(n.id)}">⚑ Report</button>`:""}</div>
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
    const canComment=canFeature('news_comment'),canReact=canFeature('news_react');
    const render=comments=>{
      const all=comments||[];
      const children=pid=>all.filter(c=>String(c.parentId||'')===String(pid));
      const renderOne=c=>{
        const liked=(c.likes||[]).map(String).includes(String(state.user?.id));
        return '<div class="news-comment-thread '+(c.parentId?'is-reply':'')+'" data-comment-id="'+esc(c.id)+'"><div class="news-comment">'+
          '<button type="button" class="news-comment-profile-link" data-news-comment-user="'+esc(c.userId||'')+'">'+avatar({displayName:c.displayName,username:c.username,avatar:c.avatar})+'</button>'+
          '<div class="news-comment-main"><div class="news-comment-head"><button type="button" class="news-comment-name-link" data-news-comment-user="'+esc(c.userId||'')+'">'+esc(c.displayName||c.username)+'</button><span class="muted">'+(c.time?esc(new Date(c.time).toLocaleDateString()):'')+'</span></div><p>'+esc(c.text)+'</p>'+
          '<div class="news-comment-actions">'+(canReact?'<button type="button" class="news-comment-like '+(liked?'is-liked':'')+'" data-comment-like="'+esc(c.id)+'">♥ <span>'+((c.likes||[]).length||'')+'</span></button>':'')+(canComment?'<button type="button" class="news-comment-reply" data-comment-reply="'+esc(c.id)+'">Reply</button>':'')+'</div>'+
          ((c.userId===state.user.id||canFeature('moderate_news_comments'))?'<button class="mini danger news-comment-delete" onclick="deleteNewsComment(\''+esc(id)+'\',\''+esc(c.id)+'\')">×</button>':'')+'</div>'+children(c.id).map(renderOne).join('')+'</div>';
      };
      const roots=all.filter(c=>!c.parentId);
      return roots.map(renderOne).join('')||'<div class="news-empty-comments">No comments yet. Be the first to comment.</div>';
    };
    const host=mcGetById("newsCommentsPanel");
    if(!host)throw new Error("News comments panel is unavailable.");
    host.innerHTML=`<div class="news-comments-panel-head"><div><h2>Comments</h2><p class="muted">Join the conversation</p></div><div class="news-comments-panel-actions"><span class="news-count">💬 ${(data.comments||[]).length}</span><button type="button" class="news-comments-panel-close" id="closeNewsComments" aria-label="Close comments">×</button></div></div><div class="news-comments-panel-content"><div class="news-comments-list" id="commentsList">${render(data.comments)}</div>${canComment?`<form id="commentForm" class="news-comment-form"><input id="commentText" maxlength="1000" placeholder="Write a comment…" required><button class="primary" aria-label="Send comment" title="Send">➤</button></form>`:""}</div>`;
    host.classList.remove("hidden");
    host.onclick=event=>{const profileLink=event.target.closest("[data-news-comment-user]");if(profileLink){const userId=profileLink.dataset.newsCommentUser;if(userId){event.preventDefault();openUser(userId);return;}}const likeButton=event.target.closest("[data-comment-like]");if(likeButton){api("/api/news/"+encodeURIComponent(id)+"/comments/"+encodeURIComponent(likeButton.dataset.commentLike)+"/like",{method:"POST",body:JSON.stringify({})}).then(()=>openNewsComments(id)).catch(e=>toast(e.message));return;}const replyButton=event.target.closest("[data-comment-reply]");if(replyButton){const form=mcGetById("commentForm"),input=mcGetById("commentText");if(form&&input){form.dataset.replyTo=replyButton.dataset.commentReply;const c=(data.comments||[]).find(x=>String(x.id)===String(replyButton.dataset.commentReply));input.placeholder="Reply to "+(c?.displayName||c?.username||"comment")+"…";input.focus();}}};
    mcGetById("closeNewsComments")?.addEventListener("click",()=>{host.classList.add("hidden");host.innerHTML="";});
    const commentForm=mcGetById("commentForm");if(commentForm)commentForm.onsubmit=async e=>{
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

let mcLeaderboardCategory="menu";
let mcLeaderboardPeriod="weekly";
let mcLeadershipMount=null;
const mcLeaderboardItems=[
{id:"xp",label:"Top XP",symbol:"✦",periods:true},{id:"level",label:"Top level",symbol:"★"},{id:"gold",label:"Top gold",symbol:"♟"},{id:"gifts",label:"Top gifts",symbol:"♕"},{id:"likes",label:"Top likes",symbol:"♥"},{id:"game",label:"Top Game Points",symbol:"🎮",periods:true}
];
function mcLeadershipPanel(){
 let panel=mcGetById("mcLeadershipPanel");if(panel)return panel;
 panel=document.createElement("section");panel.id="mcLeadershipPanel";panel.className="mc-leadership-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","Leadership Board");
 panel.innerHTML='<header class="mc-leadership-panel-head"><b id="mcLeadershipPanelTitle">✦ Leadership</b><button type="button" id="mcLeadershipPanelClose" aria-label="Close panel">×</button></header><div class="mc-leadership-panel-body" id="mcLeadershipPanelBody"></div>';
 document.body.appendChild(panel);
 panel.querySelector("#mcLeadershipPanelClose").addEventListener("click",()=>{if(mcLeaderboardCategory!=="menu"){loadLeaderboard();return;}mcCloseLeadershipPanel(true);});
 return panel;
}
function mcOpenLeadershipPanel(){
 const root=mcGetById("leaderboard"),view=mcGetById("viewLeaderboard");if(!root||!view)return;
 if(!mcLeadershipMount)mcLeadershipMount={parent:root.parentNode,next:root.nextSibling,view};
 view.classList.add("hidden");const panel=mcLeadershipPanel();panel.querySelector("#mcLeadershipPanelBody").appendChild(root);panel.classList.add("is-open");mcGetById("sidebar")?.classList.remove("open");loadLeaderboard();
}
function mcCloseLeadershipPanel(returnToNavigation=false){
 const panel=mcGetById("mcLeadershipPanel"),root=mcGetById("leaderboard");
 if(mcLeadershipMount&&root){const {parent,next,view}=mcLeadershipMount;if(parent?.isConnected)parent.insertBefore(root,next&&next.parentNode===parent?next:null);view?.classList.add("hidden");}
 panel?.classList.remove("is-open");panel?.remove();mcLeadershipMount=null;mcLeaderboardCategory="menu";
 if(returnToNavigation)requestAnimationFrame(()=>mcGetById("sidebar")?.classList.add("open"));
}
async function loadLeaderboard(){
 const root=mcGetById("leaderboard");if(!root)return;mcLeaderboardCategory="menu";
 const title=mcGetById("mcLeadershipPanelTitle");if(title)title.textContent="✦ Leadership";
 root.innerHTML=`<section class="card leaderboard-category mc-leaderboard-hub"><div class="mc-leaderboard-menu">${mcLeaderboardItems.map(item=>`<button type="button" class="mc-leaderboard-category-btn" data-leaderboard-category="${item.id}"><span class="mc-leaderboard-symbol">${item.symbol}</span><span class="mc-leaderboard-label">${item.label}</span><span class="mc-leaderboard-chevron">›</span></button>`).join("")}</div></section>`;
 root.querySelectorAll("[data-leaderboard-category]").forEach(button=>button.addEventListener("click",()=>loadLeaderboardCategory(button.dataset.leaderboardCategory)));
}
async function loadLeaderboardCategory(type,period="weekly"){
 const root=mcGetById("leaderboard");if(!root)return;mcLeaderboardCategory=type;mcLeaderboardPeriod=period;
 const item=mcLeaderboardItems.find(x=>x.id===type);if(!item)return loadLeaderboard();
 const title=mcGetById("mcLeadershipPanelTitle");if(title)title.textContent=item.symbol+" "+item.label;
 const periods=["weekly","monthly","all-time"],periodLabel=p=>p==="all-time"?"All time":p[0].toUpperCase()+p.slice(1);
 root.innerHTML=`<section class="card leaderboard-category mc-leaderboard-view">${item.periods?`<div class="mc-leaderboard-tabs">${periods.map(p=>`<button type="button" data-leaderboard-period="${p}" class="${p===period?"active":""}">${periodLabel(p)}</button>`).join("")}</div>`:""}<div class="mc-leaderboard-results"><p class="muted">Loading rankings…</p></div></section>`;
 root.querySelectorAll("[data-leaderboard-period]").forEach(button=>button.addEventListener("click",()=>loadLeaderboardCategory(type,button.dataset.leaderboardPeriod)));
 const result=root.querySelector(".mc-leaderboard-results");
 try{
  const data=type==="game"?await api("/api/quiz/leaderboard?period="+encodeURIComponent(period)):await api("/api/leaderboard?type="+encodeURIComponent(type)+"&period="+encodeURIComponent(item.periods?period:"all-time"));
  if(mcLeaderboardCategory!==type||mcLeaderboardPeriod!==period||!result.isConnected)return;
  const users=data.users||[],scoreLabel=type==="xp"?"XP":type==="level"?"Lv":type==="gold"?"Gold":type==="gifts"?"Gifts":type==="likes"?"Likes":"Points";
  result.innerHTML=users.length?users.map((user,index)=>`<div class="user-card mc-leaderboard-row"><span class="mc-leaderboard-rank">${index+1}</span>${avatar(user)}<div class="mc-leaderboard-member"><b>${esc(user.displayName||user.username||"Member")}</b>${user.rank?rank(user.rank):""}</div><b class="mc-leaderboard-score">${type==="game"?"🧠 ":type==="gold"?"♟ ":type==="gifts"?"🎁 ":type==="likes"?"♥ ":""}${Number(type==="game"?user.points:user.score||0).toLocaleString()} <small>${scoreLabel}</small></b></div>`).join(""):'<p class="muted mc-leaderboard-empty">No rankings to show yet. Be the first to make the leaderboard! ✨</p>';
 }catch(error){if(result.isConnected)result.innerHTML='<p class="muted">Could not load this leaderboard. Please try again.</p>';toast(error.message);}
}

/* ---------------- PROFILE ---------------- */

async function staffProfileNoteModal(user){
  try{
    const d=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/note'),note=d.note||'';
    showCompactActionPanel('<div class="staff-note-modal"><h2>📝 Staff Profile Note</h2><p class="muted">Confidential staff-only context for @'+esc(user.username)+'. Do not record passwords or unnecessary sensitive personal information.</p>'+(note?'<article class="staff-note-entry"><div class="staff-note-entry-head"><b>Latest note</b><span class="muted">'+esc(d.updatedAt?new Date(d.updatedAt).toLocaleString():'Date unavailable')+'</span></div><div class="staff-note-author">Added by <b>@'+esc(d.updatedBy||'Unknown staff member')+'</b></div><p class="staff-note-message">'+esc(note)+'</p></article>':'<div class="staff-note-empty">No staff note has been added for this account.</div>')+'<label>Add a new note<textarea id="staffProfileNote" rows="4" maxlength="4000" placeholder="Write clear, factual staff context…"></textarea></label><div class="toolbar"><button class="primary" id="saveStaffProfileNote">Add note</button></div></div>',true);
    mcGetById('saveStaffProfileNote')?.addEventListener('click',async()=>{
      const value=mcGetById('staffProfileNote')?.value.trim();if(!value){toast('Write a note before saving.');return;}
      const button=mcGetById('saveStaffProfileNote');button.disabled=true;button.textContent='Saving…';
      try{await api('/api/staff/user/'+encodeURIComponent(user.id)+'/note',{method:'PATCH',body:JSON.stringify({note:value})});closeCompactActionPanel();toast('Staff note added.');}
      catch(error){toast(error.message||'Could not save the note.');button.disabled=false;button.textContent='Add note';}
    });
  }catch(error){toast(error.message||'Could not load the staff note.');}
}


/* Compact action popover: keeps the site visible and swaps child panels in-place. */
let mcCompactActionPreviousModalState=null;
function showCompactActionPanel(content,preserveModal=false){
  let layer=document.getElementById("mcCompactActionPanel");
  const overlay=mcGetById("modal"),body=mcGetById("modalBody");
  // Always clear/hide the full-screen modal before showing a compact panel.
  // This must run even when the reusable compact layer already exists.
  if(preserveModal&&overlay&&!overlay.classList.contains("hidden")){
    if(!mcCompactActionPreviousModalState){
      mcCompactActionPreviousModalState={overlay,display:overlay.style.display,visibility:overlay.style.visibility,pointerEvents:overlay.style.pointerEvents,ariaHidden:overlay.getAttribute("aria-hidden")};
    }
    overlay.style.display="none";overlay.style.visibility="hidden";overlay.style.pointerEvents="none";overlay.setAttribute("aria-hidden","true");
  }else if(overlay&&!overlay.classList.contains("hidden")){
    stopModalMedia(body);overlay.classList.remove("profile-open","warning-modal");overlay.classList.add("hidden");overlay.style.display="";overlay.style.visibility="";overlay.style.pointerEvents="";overlay.setAttribute("aria-hidden","true");if(body)body.replaceChildren();modalHistory.length=0;mcCompactActionPreviousModalState=null;
  }
  if(!layer){
    layer=document.createElement("div");layer.id="mcCompactActionPanel";layer.className="mc-compact-action-layer";document.body.appendChild(layer);
    if(!document.getElementById("mc-compact-action-style")){
      const style=document.createElement("style");style.id="mc-compact-action-style";
      style.textContent=[
        ".mc-compact-action-layer{position:fixed;z-index:2147483647;isolation:isolate;top:calc(var(--mc-site-header-height,64px) + 7px);left:auto;right:12px;transform:none;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - var(--mc-site-header-height,64px) - 20px);overflow:auto;pointer-events:none}",
        ".mc-compact-action-card .room-code-share{display:flex;flex-direction:column;gap:8px;min-width:0}.mc-compact-action-card .room-code-share h2{margin:0 28px 0 0;color:var(--text,var(--text-primary,inherit))}.mc-compact-action-card .room-code-share p.muted{margin:0;overflow-wrap:anywhere}.mc-compact-action-card .room-code-display{display:flex;align-items:center;justify-content:center;min-height:54px;padding:10px 12px;border:1px solid var(--border-color,var(--border,rgba(160,190,225,.2)));border-radius:11px;background:var(--panel-2,var(--card-bg,rgba(255,255,255,.05)));color:var(--text,var(--text-primary,inherit));font-size:22px;font-weight:850;letter-spacing:2px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.mc-compact-action-card .room-code-share .toolbar{margin-top:2px}.mc-compact-action-card .room-code-share .primary{width:100%}",
        ".mc-compact-action-card{position:relative;pointer-events:auto;padding:13px 14px 14px;border:1px solid var(--border,rgba(160,190,225,.24));border-radius:15px;background:var(--panel-bg,var(--card-bg,rgba(17,25,38,.97)));color:var(--text,var(--text-primary,#f3f6ff));box-shadow:0 12px 34px rgba(0,0,0,.36),inset 0 1px rgba(255,255,255,.05);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px)}",
        ".mc-compact-action-card h2{margin:0 28px 10px 0;font-size:14px;line-height:1.3;font-weight:800}",
        ".mc-compact-action-card:has(.mc-private-report-evidence){padding:11px 12px 12px}",".mc-compact-action-card:has(.mc-report-evidence-compact){padding:11px 12px 12px}.mc-report-evidence-compact{display:flex;flex-direction:column;gap:7px;max-height:min(68dvh,520px);overflow:auto;overscroll-behavior:contain;padding-right:2px}.mc-report-evidence-compact h2{font-size:13px;margin:0 28px 2px 0}.mc-report-evidence-compact .mc-report-evidence-meta{display:flex;flex-direction:column;gap:3px;padding:7px 9px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2));font-size:11px}.mc-report-evidence-compact .mc-report-evidence-meta small{font-size:10px;color:var(--muted,#9aa8ba)}.mc-report-evidence-compact .mc-report-evidence-message{padding:8px 9px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2));font-size:12px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}.mc-report-evidence-compact p{margin:0;padding:7px 9px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2));font-size:11px;overflow-wrap:anywhere}.mc-report-evidence-compact .mc-report-evidence-media{display:block;max-width:100%;max-height:32dvh;object-fit:contain;border-radius:9px}.mc-private-report-evidence{gap:7px}.mc-private-report-evidence h2{font-size:13px;margin:0 28px 2px 0}.mc-private-report-parties{display:grid;grid-template-columns:1fr 1fr;gap:7px;padding:8px}.mc-private-report-parties>div{display:flex;flex-direction:column;gap:3px;min-width:0;overflow-wrap:anywhere}.mc-private-report-parties small,.mc-private-report-reason small{font-size:10px;color:var(--muted,#9aa8ba)}.mc-private-report-parties b,.mc-private-report-reason b{font-size:11px;overflow-wrap:anywhere}.mc-private-report-reason{display:flex;flex-direction:column;gap:3px;padding:7px 9px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2))}.mc-private-report-transcript{max-height:min(36dvh,300px);overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:6px;padding-right:2px}.mc-private-report-transcript .private-report-message{padding:7px 8px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2,var(--surface-2));overflow-wrap:anywhere}.mc-private-report-transcript .private-report-message>div{display:flex;justify-content:space-between;gap:7px;font-size:10px}.mc-private-report-transcript .private-report-message time{color:var(--muted,#9aa8ba);font-size:9px}.mc-private-report-transcript .private-report-message p{margin:4px 0 0;font-size:11px;white-space:pre-wrap}",
        ".mc-compact-action-card p.muted{margin:0 0 10px;font-size:11px;line-height:1.4;color:var(--muted,#9aa8ba)}",
        ".mc-compact-action-card label{display:block;margin:8px 0;font-size:11px;font-weight:650;color:var(--muted,#aeb9c9)}",
        ".mc-compact-action-card input,.mc-compact-action-card select,.mc-compact-action-card textarea{display:block;width:100%;min-height:36px;margin-top:4px;padding:7px 9px;border:1px solid var(--border,rgba(160,190,225,.22));border-radius:9px;background:rgba(255,255,255,.045);color:var(--text,var(--text-primary,#f3f6ff));font:inherit;font-size:12px;box-sizing:border-box}",
        ".mc-compact-action-card textarea{min-height:58px;resize:vertical}",
        ".mc-compact-action-card .quick-user-row{display:flex;align-items:center;gap:9px;width:100%;min-height:36px;margin:4px 0;padding:7px 9px;border:1px solid var(--border,rgba(255,255,255,.1));border-radius:9px;background:rgba(255,255,255,.035);color:inherit;text-align:left}",
        ".mc-compact-action-card .quick-user-row>b{flex:1;font-size:12px}.mc-compact-action-card .quick-user-row>i{font-style:normal;color:var(--muted,#9aa8ba)}",
        ".mc-compact-action-card button.primary,.mc-compact-action-card button.mini{min-height:34px;padding:7px 12px;border-radius:9px;font-size:12px}",
        ".mc-compact-action-close{position:absolute;top:8px;right:9px;width:25px;height:25px;border:0;border-radius:7px;background:rgba(255,255,255,.07);color:inherit;font-size:18px;line-height:1}",
        ".mc-compact-action-card .toolbar,.mc-compact-action-card .mc-moderation-form-actions{display:flex;justify-content:flex-end;gap:7px;margin-top:10px}",
        ".mc-compact-action-card .wallet-transfer-limit{margin:7px 0;font-size:10px;color:var(--muted,#9aa8ba)}",
        ".mc-border-clean-panel{display:flex;flex-direction:column;gap:10px}",
        ".mc-border-clean-panel h2{margin:0 30px 0 0;font-size:14px;font-weight:800}",
        ".mc-border-clean-preview{display:flex;align-items:center;justify-content:center;padding:8px 0 4px}",
        ".mc-border-clean-avatar{width:88px;height:88px;flex:0 0 88px;display:grid;place-items:center;overflow:hidden;box-sizing:border-box;border:3px solid var(--border-color);border-radius:20px;box-shadow:0 0 0 2px rgba(255,255,255,.08),0 5px 16px rgba(0,0,0,.24);font-size:32px;font-weight:800}",
        ".mc-border-clean-avatar img{display:block;width:100%;height:100%;object-fit:cover;border-radius:16px}",
        ".mc-border-clean-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}",
        ".mc-border-clean-tile{height:48px;min-width:0;display:grid;place-items:center;border:1px solid var(--border,rgba(160,190,225,.2));border-radius:11px;background:var(--panel-2,rgba(255,255,255,.045));color:inherit;font-size:23px}",
        ".mc-border-clean-tile.selected{border:2px solid var(--border-color);background:color-mix(in srgb,var(--border-color) 13%,var(--panel-2,rgba(255,255,255,.05)));box-shadow:0 0 0 1px var(--border-color)}",
        ".mc-border-clean-apply{width:100%;margin-top:1px}",
        ".mc-border-clean-apply:disabled{opacity:.75;cursor:default}",
        ".mc-compact-action-card .privacy-control-modal{display:flex;flex-direction:column;gap:5px;min-width:0;max-width:100%;color:var(--text,var(--text-primary,inherit));box-sizing:border-box}.mc-compact-action-card .privacy-control-modal *{box-sizing:border-box;min-width:0;max-width:100%}.mc-compact-action-card .privacy-control-modal h2{margin:0 28px 5px 0;color:var(--text,var(--text-primary,inherit));overflow-wrap:anywhere}.mc-compact-action-card .privacy-control-list{display:grid;grid-template-columns:minmax(0,1fr);gap:0;max-height:min(58dvh,430px);overflow:auto;overscroll-behavior:contain;padding:0 3px 0 0}.mc-compact-action-card .privacy-control-row{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:0;padding:8px 3px;border-bottom:1px solid var(--border-color,var(--border,rgba(160,190,225,.18)));background:transparent;color:var(--text,var(--text-primary,inherit));font-size:11px}.mc-compact-action-card .privacy-control-row>span{display:flex;flex:1 1 auto;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere}.mc-compact-action-card .privacy-control-row b{font-size:11px;line-height:1.3;color:var(--text,var(--text-primary,inherit));overflow-wrap:anywhere}.mc-compact-action-card .privacy-control-row small{font-size:10px;font-weight:400;line-height:1.35;color:var(--muted,var(--text-muted,#aab4c4));white-space:normal;overflow-wrap:anywhere}.mc-compact-action-card .privacy-control-row input[type=checkbox]{width:17px;height:17px;min-height:17px;flex:0 0 17px;margin:0 2px 0 0;accent-color:var(--accent,var(--accent-color,#70a9e8));cursor:pointer}.mc-compact-action-card .privacy-control-modal .toolbar{display:flex;flex-wrap:wrap;gap:7px;justify-content:flex-end}.mc-compact-action-card .privacy-control-modal .toolbar button{max-width:100%;white-space:normal;overflow-wrap:anywhere}.mc-compact-action-card .privacy-control-modal button.primary{background:var(--accent,var(--accent-color,var(--primary,#527fb8)));color:var(--button-text,var(--text-on-accent,#fff));border-color:var(--accent,var(--accent-color,var(--primary,#527fb8)))}.mc-compact-action-card .mc-name-history{gap:2px}.mc-compact-action-card .mc-name-history-row{padding:7px 1px;gap:4px}.mc-compact-action-card .mc-name-history-type,.mc-compact-action-card .mc-name-history-date{font-size:10px}.mc-compact-action-card .mc-name-history-change{gap:6px;font-size:12px}.mc-compact-action-card .profile-edit-menu h2{margin-bottom:8px}.mc-compact-action-card .profile-account-details{max-height:min(55dvh,420px);overflow:auto}.mc-compact-action-card .profile-info-row{padding:6px 0;font-size:11px;gap:8px}.mc-compact-action-card .profile-info-row b{font-size:10px}.mc-compact-action-card .profile-info-row span{font-size:11px;overflow-wrap:anywhere}",

        "@media(max-width:600px){.mc-compact-action-layer{top:calc(var(--mc-site-header-height,60px) + 6px);left:50%;right:auto;transform:translateX(-50%);width:min(340px,calc(100vw - 16px));max-height:calc(100dvh - 76px)}}",
      ].join("");document.head.appendChild(style);
    }
  }
  // Anchor the panel to the real header edge instead of a guessed fixed offset.
  const header=document.querySelector(".top-header");
  const headerBottom=header?Math.max(0,header.getBoundingClientRect().bottom):64;
  layer.style.top=(headerBottom+7)+"px";
  layer.style.left="50%";
  layer.style.right="auto";
  layer.style.bottom="auto";
  layer.style.transform="translateX(-50%)";
  layer.style.zIndex="1000000";
  layer.style.maxHeight="calc(100dvh - "+(headerBottom+19)+"px)";
  layer.innerHTML="<div class=\"mc-compact-action-card\">"+content+"<button type=\"button\" class=\"mc-compact-action-close\" aria-label=\"Close\">×</button></div>";
  if(layer.querySelector(".mc-user-actions-menu"))layer.querySelector(".mc-compact-action-card")?.classList.add("mc-user-actions-card");
  layer.querySelector(".mc-compact-action-close")?.addEventListener("click",closeCompactActionPanel);
  return layer;
}
function closeCompactActionPanel(){
  document.getElementById("mcCompactActionPanel")?.remove();
  if(mcCompactActionPreviousModalState){
    const state=mcCompactActionPreviousModalState;mcCompactActionPreviousModalState=null;
    state.overlay.style.display=state.display;state.overlay.style.visibility=state.visibility;state.overlay.style.pointerEvents=state.pointerEvents;
    if(state.ariaHidden===null)state.overlay.removeAttribute("aria-hidden");else state.overlay.setAttribute("aria-hidden",state.ariaHidden);
  }
}
function rankFromProfile(user,preserveProfile=false){
  const actorRank=rankSystem.normalize(state.user?.rank);
  const isDeveloperRankActor=actorRank==="DEVELOPER";
  const isDeveloperActor=isDeveloperRankActor&&String(state.user?.username||"").toLowerCase()==="maleficent";
  const isOwner=actorRank==="OWNER" || isDeveloperRankActor;
  const isPermanentDeveloperTarget=String(user?.username||"").toLowerCase()==="maleficent";
  const isGrantedDeveloperTarget=rankSystem.normalize(user?.rank)==="DEVELOPER";
  if(!isDeveloperRankActor&&!canFeature("staff_rank_assignment")){toast("You do not have permission to change ranks.");return;}
  if(isPermanentDeveloperTarget||String(user?.id)===String(state.user?.id)){toast("Your original Developer account is protected.");return;}
  if(isGrantedDeveloperTarget&&!isDeveloperActor){toast("Only the original permanent Developer can change a granted Developer account.");return;}
  if(!isDeveloperRankActor&&!canAccessStaffTarget(user)){toast("You may only change the rank of an account strictly below your own rank. Equal- and higher-ranked accounts and Developer accounts are protected.");return;}
  const allowed=isDeveloperActor?[...new Set([...ranks,"DEVELOPER"])]:ranks.filter(r=>rankSystem.normalize(r)!=="DEVELOPER");
  const grantCopy=isDeveloperActor
    ?"Original Developer control: you can grant Developer rank and later revoke it for other accounts. Your own account is protected."
     :"Developer access: you can change ranks below Developer, including Owner. Only the original permanent Developer can grant or revoke Developer rank.";
  showCompactActionPanel(userActionPanelHeading(user,"🏅 Change rank")+`<p class="muted">${grantCopy}</p><select id="profileRankSelect">${allowed.map(r=>`<option value="${r}" ${rankSystem.normalize(r)===rankSystem.normalize(user.rank)?'selected':''}>${rankIcon[r]||''} ${rankLabel(r)}</option>`).join('')}</select><div class="toolbar"><button class="primary" id="saveProfileRank">Save rank</button></div>`,preserveProfile);
  mcGetById('saveProfileRank').onclick=async()=>{
    const button=mcGetById('saveProfileRank');if(button)button.disabled=true;
    try{
      const endpoint=isOwner?`/api/owner/user/${encodeURIComponent(user.id)}/rank`:`/api/staff/user/${encodeURIComponent(user.id)}/rank`;
      const result=await api(endpoint,{method:"PATCH",body:JSON.stringify({rank:mcGetById('profileRankSelect').value})});
      user.rank=result.user.rank;
      if(Array.isArray(onlinePanelCache))onlinePanelCache=onlinePanelCache.map(item=>String(item.id)===String(user.id)?{...item,rank:user.rank}:item);
      closeCompactActionPanel();toast(`@${user.username} is now ${result.user.rank}.`);
      if(user.id)openUser(user.id);
    }catch(error){toast(error.message||"Could not change this rank.");if(button)button.disabled=false;}
  };
}

function nicknameModal(user){
  modal(`<h2>Personalized nickname</h2><p class="muted">Only you and @${esc(user.username)} can see this nickname.</p><input id="nicknameInput" maxlength="40" placeholder="Nickname"><div class="toolbar"><button class="primary" id="saveNickname">Save</button><button class="mini danger" id="removeNickname">Remove</button></div>`);
  api('/api/friends/'+encodeURIComponent(user.id)+'/nickname').then(r=>mcGetById('nicknameInput').value=r.nickname||'');
  mcGetById('saveNickname').onclick=async()=>{try{await api('/api/friends/'+encodeURIComponent(user.id)+'/nickname',{method:'PUT',body:JSON.stringify({nickname:mcGetById('nicknameInput').value.trim()})});closeModal();toast('Nickname saved.');}catch(e){toast(e.message)}};
  mcGetById('removeNickname').onclick=async()=>{try{await api('/api/friends/'+encodeURIComponent(user.id)+'/nickname',{method:'DELETE'});closeModal();toast('Nickname removed.');}catch(e){toast(e.message)}};
}

function userActionPanelHeading(user,title){
  return `<h2 class="mc-user-actions-heading"><span>${esc(title)} · @${esc(user.username||"user")}</span></h2>`;
}

function shareWalletModal(user){
  const balances={DIAMONDS:Number(state.user?.diamonds||0),GOLD:Number(state.user?.gold||0)};
  const canShareWallet=canFeature("share_gold")||canFeature("share_diamonds");
  const currencyOptions=canShareWallet?[["DIAMONDS","💎 Diamonds"],["GOLD","🪙 Gold"]].map(([value,label])=>"<option value='"+value+"'>"+label+"</option>").join(""):"";
  if(!currencyOptions){toast("Wallet sharing has not been granted to your rank.");return;}
  showCompactActionPanel(userActionPanelHeading(user,"💝 Share Wallet")+"<label>Currency<select id='walletShareCurrency'>"+currencyOptions+"</select></label><div class='wallet-share-balance' id='walletShareBalance'></div><label>Amount<input id='walletShareAmount' type='text' inputmode='numeric' pattern='[0-9, ]*' autocomplete='off' placeholder='Enter amount'></label><label>Note (optional)<input id='walletShareNote' maxlength='160' placeholder='Write a message…'></label><p class='wallet-transfer-limit'>Daily limit: 100 Diamonds or 10,000 Gold.</p><button class='primary' id='sendWalletBtn'>Send</button>");
  const currency=mcGetById("walletShareCurrency"),amount=mcGetById("walletShareAmount"),balance=mcGetById("walletShareBalance");
  const sync=()=>{const key=currency.value,unit=key==="DIAMONDS"?"Diamonds":"Gold",available=balances[key];balance.textContent="Available: "+available.toLocaleString()+" "+unit;amount.max=String(available);amount.placeholder="Up to "+available.toLocaleString();};
  currency.onchange=sync;sync();
  mcGetById("sendWalletBtn").onclick=async()=>{const selected=currency.value,rawAmount=String(amount.value||"").replace(/[,\s]/g,""),value=/^\d+$/.test(rawAmount)?Number(rawAmount):NaN;if(!Number.isSafeInteger(value)||value<1){toast("Enter a whole positive amount.");amount.focus();return;}try{const result=await api("/api/users/"+encodeURIComponent(user.id)+"/wallet/share",{method:"POST",body:JSON.stringify({currency:selected,amount:value,note:mcGetById("walletShareNote").value.trim()})});if(result.from){state.user.diamonds=Number(result.from.diamonds||0);state.user.gold=Number(result.from.gold||0);}updateNav();closeCompactActionPanel();toast(value.toLocaleString()+" "+(selected==="DIAMONDS"?"Diamonds":"Gold")+" sent to @"+user.username+".");if(state.view==="wallet")loadWallet();}catch(error){toast(error.message)}};
}
function openWalletShareByUsername(){
  if(!canFeature("share_gold")&&!canFeature("share_diamonds")){toast("Wallet sharing has not been granted to your rank.");return;}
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
  const root=mcGetById("walletRoot");if(!root)return;if(!root.dataset.hasDownloadedContent)root.innerHTML="<div class='wallet-loading'>Loading wallet…</div>";
  try{
    const data=await api("/api/wallet"),transactions=data.transactions||[],canReward=canFeature("wallet_reward"),goldHistoryAllowed=canFeature("gold_transaction_history");
     let goldHistoryRows=[];
     if(goldHistoryAllowed){try{const history=await api("/api/gold/history");goldHistoryRows=history.transactions||[];}catch(error){console.warn("Gold history could not be loaded:",error);}}
    state.user.diamonds=Number(data.wallet?.diamonds||0);state.user.gold=Number(data.wallet?.gold||0);updateNav();
    const txHtml=transactions.map(tx=>{const outgoing=String(tx.sender_id)===String(state.user.id),currency=tx.currency==="DIAMONDS"?"💎":"🪙",unit=tx.currency==="DIAMONDS"?"Diamonds":"Gold";let title=tx.type==="TRANSFER"?(outgoing?"Sent to @"+(tx.recipient_username||"member"):"Received from @"+(tx.sender_username||"member")):tx.type==="DAILY_REWARD"?"Daily reward":tx.type==="STAFF_REWARD"?"Staff reward":tx.type==="CONVERT"?"Diamond conversion":String(tx.type||"Transaction").replaceAll("_"," ").toLowerCase();let sign=(tx.type==="TRANSFER"&&outgoing)||tx.type==="CONVERT"?"−":"+";return "<div class='wallet-transaction'><span class='wallet-transaction-icon'>"+currency+"</span><div class='wallet-transaction-copy'><b>"+esc(title)+"</b>"+(tx.note?"<small>"+esc(tx.note)+"</small>":"")+"<small>"+fmt(tx.created_at)+"</small></div><strong class='"+(sign==="−"?"wallet-negative":"wallet-positive")+"'>"+sign+Number(tx.amount||0).toLocaleString()+" "+unit+"</strong></div>";}).join("")||"<p class='muted'>Your wallet activity will appear here.</p>";
    const staffPanel=canReward?"<details class='wallet-panel wallet-staff-panel wallet-collapse'><summary class='wallet-collapse-summary'><span class='wallet-collapse-icon'>🛡️</span><span class='wallet-collapse-copy'><b>Staff Treasury</b><small>Currency management</small></span><span class='wallet-collapse-chevron'>⌄</span></summary><div class='wallet-collapse-content'><form id='walletStaffRewardForm' class='wallet-staff-form'><label>Recipient<div class='wallet-recipient-search-wrap'><input id='walletRewardUser' maxlength='26' placeholder='Search username…' autocomplete='off' required><div id='walletStaffRecipientSuggestions' class='wallet-staff-recipient-suggestions hidden'></div></div></label><label>Currency<div class='wallet-currency-toggle'><button type='button' class='active' data-wallet-currency='DIAMONDS'>💎 Diamonds</button><button type='button' data-wallet-currency='GOLD'>🪙 Gold</button></div><input id='walletRewardCurrency' type='hidden' value='DIAMONDS'></label><label>Amount<input id='walletRewardAmount' type='number' min='1'  step='1' placeholder='Enter amount' required></label><label>Reason<input id='walletRewardReason' maxlength='240' placeholder='Why are you granting this reward?' required></label><button class='primary wallet-grant-button' type='submit'>🎁 Grant Reward</button></form></div></details>":"";
    const goldHistoryHtml=goldHistoryRows.map(tx=>{const delta=Number(tx.delta||0),sign=delta<0?"−":"+",description=tx.description||String(tx.type||"Gold transaction").replaceAll("_"," ");return "<div class='wallet-transaction'><span class='wallet-transaction-icon'>🪙</span><div class='wallet-transaction-copy'><b>"+esc(description)+"</b><small>"+esc(fmt(tx.time))+"</small><small>Balance after: "+Number(tx.balanceAfter||0).toLocaleString()+" Gold</small></div><strong class='"+(delta<0?"wallet-negative":"wallet-positive")+"'>"+sign+Math.abs(delta).toLocaleString()+" Gold</strong></div>";}).join("")||"<p class='muted'>No Gold ledger entries found.</p>";
     root.innerHTML="<section class='wallet-redesign'><div class='wallet-redesign-heading'><h2>💎 My Treasure</h2><button type='button' class='wallet-refresh' id='walletRefresh' aria-label='Refresh wallet' title='Refresh'>↻</button></div><div class='wallet-balance-grid wallet-compact-balances'><article class='wallet-balance-card wallet-diamond-card'><span>💎 Diamonds</span><strong>"+state.user.diamonds.toLocaleString()+"</strong></article><article class='wallet-balance-card wallet-gold-card'><span>🪙 Gold</span><strong>"+state.user.gold.toLocaleString()+"</strong></article></div><button type='button' class='primary wallet-share-button' id='walletShareOpen'><span class='wallet-share-symbol' aria-hidden='true'>⇄</span> Share Wallet</button></section>"+staffPanel+"<details class='wallet-panel wallet-history-panel wallet-collapse wallet-history-details'><summary class='wallet-collapse-summary'><span class='wallet-collapse-icon'>🧾</span><span class='wallet-collapse-copy'><b>Your Activity</b><small>Transaction history</small></span><span class='wallet-collapse-chevron'>⌄</span></summary><div class='wallet-collapse-content wallet-transactions'>"+txHtml+"</div></details>"+(goldHistoryAllowed?"<details class='wallet-panel wallet-history-panel wallet-collapse'><summary class='wallet-collapse-summary'><span class='wallet-collapse-icon'>🪙</span><span class='wallet-collapse-copy'><b>Gold History</b><small>Gold earnings and deductions</small></span><span class='wallet-collapse-chevron'>⌄</span></summary><div class='wallet-collapse-content wallet-transactions'>"+goldHistoryHtml+"</div></details>":"");
    root.dataset.hasDownloadedContent="true";mcGetById("walletShareOpen").onclick=openWalletShareByUsername;mcGetById("walletRefresh").onclick=loadWallet;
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

function mcCloseRoomSummary(){
 const panel=mcGetById("mcRoomSummaryPanel");
 panel?.classList.add("hidden");
}
document.addEventListener("click",async event=>{
 const trigger=event.target.closest("#topSummarizeRoom");
 if(trigger){
  event.preventDefault();
  const panel=mcGetById("mcRoomSummaryPanel"),content=mcGetById("mcRoomSummaryContent"),meta=mcGetById("mcRoomSummaryMeta");
  const roomId=String(state.currentRoom||"");
  if(!roomId||mcGetById("chatWrap")?.classList.contains("hidden")){toast("Join a room before summarizing it.");return;}
  if(!panel||!content)return;
  panel.classList.remove("hidden");
  content.className="mc-room-summary-content";
  content.innerHTML='<span class="mc-room-summary-spinner"></span><span>Summarizing this room…</span>';
  if(meta)meta.textContent="Reading all messages since the last room clear";
  trigger.disabled=true;
  try{
   const result=await api("/api/rooms/"+encodeURIComponent(roomId)+"/summarize",{method:"POST",body:"{}"});
   if(String(state.currentRoom||"")!==roomId){panel.classList.add("hidden");return;}
   content.className="mc-room-summary-content is-summary";
   content.textContent=String(result.summary||"No summary was returned.");
   if(meta)meta.textContent=(result.roomName||"Current room")+" · "+Number(result.messageCount||0)+" messages";
  }catch(error){
   content.className="mc-room-summary-content is-error";
   content.textContent=error?.message||"Could not summarize this room. Please try again.";
   if(meta)meta.textContent="Summary unavailable";
  }finally{trigger.disabled=false;}
  return;
 }
 if(event.target.closest("#mcRoomSummaryClose")||event.target.closest("#mcRoomSummaryFull")){
  event.preventDefault();mcCloseRoomSummary();
 }
});


if(!document.getElementById("mcRelationshipPanelsCSS")){const style=document.createElement("style");style.id="mcRelationshipPanelsCSS";style.textContent=".mc-relationship-request-list,.mc-relationship-items{display:grid;gap:8px;max-height:min(55dvh,440px);overflow:auto}.mc-relationship-request-row,.mc-relationship-item{display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid var(--border,rgba(255,255,255,.08));min-width:0}.mc-relationship-request-row>div,.mc-relationship-user{display:grid;gap:3px;flex:1;min-width:0}.mc-relationship-request-row small,.mc-relationship-user small{color:var(--muted);font-size:12px}.mc-relationship-heart{display:grid;place-items:center;width:48px;height:48px;flex:0 0 48px;border-radius:14px;background:rgba(235,65,112,.13);color:#f45b8a;font-size:22px}.mc-my-relationships{display:grid;gap:12px}.mc-my-relationships h2{margin:0}.mc-relationship-counts{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.mc-relationship-counts span{display:grid;text-align:center;padding:10px 5px;border:1px solid var(--border);border-radius:12px;font-size:11px}.mc-relationship-counts b{font-size:20px}.mc-relationship-tabs{display:flex;gap:8px;border-bottom:1px solid var(--border);padding-bottom:8px}.mc-relationship-tabs button{border:0;background:transparent;color:inherit;padding:8px 12px;border-radius:10px}.mc-relationship-tabs button.active{background:var(--surface-2,rgba(255,255,255,.1))}.mc-relationship-empty{text-align:center;padding:24px}.mc-public-relationship-list{display:grid;gap:6px;margin:6px 0 10px}.mc-public-relationship-card{display:flex;align-items:center;gap:9px;min-height:62px;padding:8px 11px;border:1px solid rgba(255,255,255,.055);border-radius:12px;background:var(--surface-2,rgba(255,255,255,.075));box-shadow:0 3px 10px rgba(0,0,0,.10)}.mc-public-relationship-card img,.mc-public-relationship-avatar{display:block;width:40px;height:40px;flex:0 0 40px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.08)}.mc-public-relationship-avatar-fallback{display:grid;place-items:center;font-size:19px}.mc-public-relationship-copy{display:grid;gap:2px;min-width:0}.mc-public-relationship-card b{font-size:10px;font-weight:800;letter-spacing:.3px;color:var(--text,var(--foreground,#eee))}.mc-public-relationship-card strong{display:inline-block;width:max-content;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px;border-radius:4px;font-size:13px;font-weight:800;color:#b9f7ff;background:rgba(71,220,245,.13);text-shadow:0 0 9px rgba(92,226,255,.55)}.mc-public-relationship-card small{font-size:11px;color:var(--muted,#b9b9c4)}";document.head.appendChild(style);}
async function openRelationshipRequestPanel(user){
 if(!canFeature("relationships")){toast("Relationships have not been granted to your rank.");return;}
 try{
  const data=await api("/api/relationships");
  const used=new Set((data.active||[]).map(x=>x.type));
  const pending=new Set((data.sent||[]).filter(x=>String(x.other?.id)===String(user.id)).map(x=>x.type));
  const types=data.types||[];
  showCompactActionPanel(userActionPanelHeading(user,"💞 Relationship request")+'<div class="mc-relationship-request-profile">'+avatar(user)+'<b>'+esc(user.displayName||user.username)+'</b></div><div class="mc-relationship-request-list">'+types.map((type,i)=>'<div class="mc-relationship-request-row"><span class="mc-relationship-heart">♥</span><div><b>'+esc(type)+'</b><small>'+(used.has(type)?'This relationship type is already used.':pending.has(type)?'Request already sent.':'Send request to @'+esc(user.username)+' · '+Number(data.cost||2000).toLocaleString()+' Gold')+'</small></div>'+(used.has(type)||pending.has(type)?'<span class="muted">🔒</span>':'<button class="primary" type="button" data-relationship-send="'+esc(type)+'">Send</button>')+'</div>').join('')+'</div>');
  document.querySelectorAll('[data-relationship-send]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await api('/api/relationships/'+encodeURIComponent(user.id)+'/request',{method:'POST',body:JSON.stringify({type:button.dataset.relationshipSend})});state.user.gold=Number(result.gold??state.user.gold);updateNav();closeCompactActionPanel();toast('Relationship request sent to @'+user.username+'.');}catch(error){toast(error.message);button.disabled=false;}});
 }catch(error){toast(error.message||"Could not load relationship options.");}
}
async function openMyRelationships(){
 if(!canFeature("relationships")){toast("Relationships have not been granted to your rank.");return;}
 try{
  const data=await api("/api/relationships");let tab="incoming";
  const draw=()=>{
   const rows=data[tab]||[];
   showCompactActionPanel('<section class="mc-my-relationships"><h2>💞 My relationships</h2><p class="muted">View and manage your relationship requests.</p><div class="mc-relationship-counts"><span><b>'+data.incoming.length+'</b>Incoming</span><span><b>'+data.sent.length+'</b>Sent</span><span><b>'+data.active.length+'</b>Active</span></div><nav class="mc-relationship-tabs">'+["incoming","sent","active"].map(x=>'<button type="button" data-relationship-tab="'+x+'" class="'+(tab===x?'active':'')+'">'+x[0].toUpperCase()+x.slice(1)+'</button>').join('')+'</nav><div class="mc-relationship-items">'+(rows.length?rows.map(r=>'<article class="mc-relationship-item"><div class="mc-relationship-user"><b>'+esc(r.type)+'</b><span>'+esc(r.other?.displayName||r.other?.username||"Member")+'</span><small>'+(tab==="active"?'Together since '+new Date(r.acceptedAt||r.createdAt).toLocaleDateString():tab==="incoming"?'Sent '+new Date(r.createdAt).toLocaleDateString():'Waiting for response')+'</small></div>'+(tab==="incoming"?'<button class="primary" data-relationship-accept="'+esc(r.id)+'">Accept</button>':tab==="active"?'<button class="mini danger" data-relationship-end="'+esc(r.id)+'">Remove</button>':'')+'</article>').join(''):'<p class="muted mc-relationship-empty">No relationship '+tab+'.</p>')+'</div></section>');
   document.querySelectorAll('[data-relationship-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.relationshipTab;draw();});
   document.querySelectorAll('[data-relationship-accept]').forEach(b=>b.onclick=async()=>{try{await api('/api/relationships/'+encodeURIComponent(b.dataset.relationshipAccept)+'/accept',{method:'POST'});openMyRelationships();}catch(e){toast(e.message);}});
   document.querySelectorAll('[data-relationship-end]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this active relationship?'))return;try{await api('/api/relationships/'+encodeURIComponent(b.dataset.relationshipEnd),{method:'DELETE'});openMyRelationships();}catch(e){toast(e.message);}});
  };draw();
 }catch(error){toast(error.message||"Could not load your relationships.");}
}

async function openProfileActionDrawer(user,data={}){
  if(!user)return;
  if(state.user&&String(user.id)!==String(state.user.id)){
    try{const response=await api('/api/users/blocked');state.user.blocked=(response.users||[]).map(item=>String(item.id));}catch{}
  }
  openProfileEditMenu(user,{friendship:data.friendship||''});
}

async function roomModerationModal(user,presetAction='MUTE'){
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room){toast('Join a room first.');return;}
  showCompactActionPanel(userActionPanelHeading(user,"Room moderation")+`<p class="muted">Action applies to @${esc(user.username)} in <b>${esc(room.name)}</b> only.</p>
    <label>Action<select id="roomModAction"><option value="MUTE">Mute in room</option><option value="BLOCK">Block from room</option><option value="KICK">Remove from room for 1 minute</option><option value="UNBLOCK">Unblock from room</option></select></label>
    <label>Mute duration (minutes)<input id="roomModMinutes" type="number" min="1" max="60" value="5"></label>
    <label>Reason<textarea id="roomModReason" maxlength="240" placeholder="Explain the room rule violation"></textarea></label>
    <button class="primary" id="submitRoomMod">Apply action</button>`);
  const actionSelect=mcGetById('roomModAction');if(actionSelect){actionSelect.value=presetAction;Array.from(actionSelect.options).forEach(option=>{if(option.value!==presetAction)option.remove();});}
  if(presetAction==='BLOCK')mcGetById('roomModMinutes')?.closest('label')?.remove();
  mcGetById('submitRoomMod').onclick=async()=>{const action=mcGetById('roomModAction').value,reason=mcGetById('roomModReason').value.trim();if(!reason){toast('Please provide a reason.');return;}try{await api(`/api/rooms/${encodeURIComponent(room.id)}/staff-action`,{method:'POST',body:JSON.stringify({userId:user.id,action,minutes:Number(mcGetById('roomModMinutes')?.value)||5,reason})});closeCompactActionPanel();toast('Room moderation action recorded.');}catch(e){toast(e.message)}};
}
async function viewCurrentRoomModerationLog(){const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));if(!room)return toast("Join a room first.");try{const d=await api("/api/rooms/"+encodeURIComponent(room.id)+"/moderation-log");const rows=(d.logs||[]).map(x=>esc(x.action||"ACTION")+" · "+esc(x.actorUsername||"Staff")+" → "+esc(x.targetUsername||"User")+" · "+fmt(x.time)+" · "+esc(x.reason||x.role||"")).join("\n");alert(room.name+" moderation log\n\n"+(rows||"No room moderation actions recorded."));}catch(e){toast(e.message);}}
async function roomRankModal(user){
  const room=state.rooms.find(r=>String(r.id)===String(state.currentRoom));
  if(!room){toast('Join a room first.');return;}
  const roleOptions=[['USER','User'],['ROOM_MODERATOR','🛡️ Room Moderator'],['ROOM_ADMIN','👑 Room Admin']];
  let current='USER';
  try{const d=await api(`/api/rooms/${encodeURIComponent(room.id)}/staff`);current=d.staff?.find(x=>String(x.user.id)===String(user.id))?.role||'USER';}catch(e){toast(e.message);return;}
  showCompactActionPanel(userActionPanelHeading(user,"Room rank")+`<p class="muted">Set @${esc(user.username)}'s rank in <b>${esc(room.name)}</b> only. Their global rank is unchanged.</p><label>Room rank<select id="roomRankChoice">${roleOptions.map(([v,label])=>`<option value="${v}" ${current===v?'selected':''}>${label}</option>`).join('')}</select></label><button class="primary" id="saveRoomRank">Save room rank</button>`);
  mcGetById('saveRoomRank').onclick=async()=>{try{const role=mcGetById('roomRankChoice').value;await api(`/api/rooms/${encodeURIComponent(room.id)}/staff/${encodeURIComponent(user.id)}`,{method:'PUT',body:JSON.stringify({role})});closeCompactActionPanel();toast('Room rank updated.');await loadRooms();}catch(e){toast(e.message)}};
}
async function showBlockedUsers(){
  if(!canFeature("block_users")){toast("Blocked-user management is not available for your rank.");return;}
  try{const r=await api('/api/users/blocked'); modal(`<h2>🚫 Blocked users</h2><div class="stack">${(r.users||[]).map(u=>`<div class="card blocked-user-row">${avatar(u)}<div><b>${esc(u.displayName)}</b><small>@${esc(u.username)}</small></div><button class="mini" onclick="unblockFromList('${esc(u.id)}')">Unblock</button></div>`).join('')||'<p class="muted">You have not blocked anyone.</p>'}</div>`);}catch(e){toast(e.message)}}
async function unblockFromList(id){if(!canFeature("block_users")){toast("Blocking users is not available for your rank.");return;}try{await api(`/api/users/${id}/block`,{method:'DELETE'});showBlockedUsers();toast('User unblocked.')}catch(e){toast(e.message)}}

function countryFlagFor(country){
  const raw=String(country||'').trim(),key=raw.toLowerCase();
  if(/^[a-z]{2}$/i.test(raw))return String.fromCodePoint(...raw.toUpperCase().split('').map(ch=>127397+ch.charCodeAt(0)));
  const flags={'côte d’ivoire':'🇨🇮',"côte d'ivoire":'🇨🇮','cote d’ivoire':'🇨🇮',"cote d'ivoire":'🇨🇮','ivory coast':'🇨🇮','india':'🇮🇳','united states':'🇺🇸','united states of america':'🇺🇸','usa':'🇺🇸','uk':'🇬🇧','united kingdom':'🇬🇧','canada':'🇨🇦','australia':'🇦🇺','new zealand':'🇳🇿','pakistan':'🇵🇰','bangladesh':'🇧🇩','nepal':'🇳🇵','sri lanka':'🇱🇰','uae':'🇦🇪','united arab emirates':'🇦🇪','saudi arabia':'🇸🇦','singapore':'🇸🇬','malaysia':'🇲🇾','indonesia':'🇮🇩','philippines':'🇵🇭','japan':'🇯🇵','south korea':'🇰🇷','china':'🇨🇳','russia':'🇷🇺','ukraine':'🇺🇦','germany':'🇩🇪','france':'🇫🇷','italy':'🇮🇹','spain':'🇪🇸','portugal':'🇵🇹','brazil':'🇧🇷','mexico':'🇲🇽','south africa':'🇿🇦','nigeria':'🇳🇬','egypt':'🇪🇬','turkey':'🇹🇷','ireland':'🇮🇪','netherlands':'🇳🇱','switzerland':'🇨🇭','sweden':'🇸🇪','norway':'🇳🇴','denmark':'🇩🇰','poland':'🇵🇱','argentina':'🇦🇷','thailand':'🇹🇭','vietnam':'🇻🇳'};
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
      <div class="profile-settings-top"><span>⭐ ${user.level||1}</span><span>❤️ ${user.profileLikes||0}</span><button class="mini profile-public-preview" id="profilePublicPreviewBtn" type="button" title="View public profile" aria-label="View public profile">👁️</button><button class="mini" id="myProfileMenuBtn" title="More">☰</button><button class="mini profile-header-close" id="myProfileCloseBtn" type="button" title="Close profile" aria-label="Close profile">×</button></div>
      <div class="profile-media-actions"><button class="mini profile-media-action" type="button" onclick="uploadBanner()">🖼️ Change background</button>${user.banner?'<button class="mini danger profile-media-action" type="button" onclick="deleteBanner()">Remove background</button>':''}</div>
      <div class="mc-profile-avatar-edit-wrap"><div class="mc-profile-avatar-image">${avatar(user,'big-avatar')}</div><div class="mc-profile-avatar-actions"><button class="mc-profile-avatar-camera" id="myProfileAvatarUpload" type="button" title="Change profile picture" aria-label="Change profile picture">📷</button>${user.avatar?'<button class="mc-profile-avatar-remove" id="myProfileAvatarRemove" type="button" title="Remove profile picture" aria-label="Remove profile picture">×</button>':''}</div></div>
      <div class="profile-name" style="color:${esc(user.profileColor||user.settings?.usernameColor||'')}" >${esc(user.displayName)}</div><div class="profile-handle">@${esc(user.username)}${user.privacy?.pronouns!==false&&user.pronouns?` · ${esc(user.pronouns)}`:''}</div><div class="profile-extra">${user.privacy?.country!==false&&user.country?`<span class="profile-country">${esc(countryFlagFor(user.country))} ${esc(user.country)}</span>`:''}${user.privacy?.mood!==false&&user.mood?`<span>☻ ${esc(user.mood)}</span>`:''}${user.privacy?.relationship!==false&&user.relationship?`<span>♥ ${esc(user.relationship)}</span>`:''}${user.privacy?.location!==false&&user.location?`<span>📍 ${esc(user.location)}</span>`:''}${user.privacy?.website!==false&&user.website?`<span>🔗 <a href="${esc(safeProfileUrl(user.website))}" target="_blank" rel="noopener noreferrer">Website</a></span>`:''}</div>
      
    </div>
    <div class="settings-tabs"><button class="settings-tab active" data-st="account">Account</button><button class="settings-tab" data-st="more">More</button></div>
    <div id="myProfileSettings"></div>
  </div></div>`;
  mcGetById('myProfileAvatarUpload')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();uploadAvatar();});
  mcGetById('myProfileAvatarRemove')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();deleteAvatar();});
  mcGetById('myProfileCloseBtn')?.addEventListener('click',()=>{state.view='rooms';document.querySelectorAll('.nav[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view==='rooms'));renderView();});
  const content=mcGetById('myProfileSettings');
  api('/api/daily/status').then(d=>{const b=document.querySelector('[data-daily-reward]');if(b){b.disabled=!!d.claimed;b.querySelector('small').textContent=d.claimed?'Already claimed today':`Claim ${d.nextDiamonds||2} Diamonds + daily Gold and XP`;}}).catch(()=>{});
  const render=(tab)=>{
    document.querySelectorAll('.settings-tab').forEach(b=>b.classList.toggle('active',b.dataset.st===tab));
    if(tab==='account'){content.innerHTML=`<div class="settings-list">
      ${canFeature('profile_lock')?'<button class="settings-row" id="myProfileLockToggle"><span>🔒</span><b>Profile Lock</b><strong>'+(state.user?.profileLockEnabled?'ON':'OFF')+' ›</strong></button>':''}
      ${canFeature('dual_dp')?'<button class="settings-row" id="myProfileDualDP"><span>🖼️</span><b>Dual DP</b><strong>›</strong></button>':''}
      <button class="settings-row" id="myProfileEditName"><span>✏️</span><b>Edit name</b><strong>›</strong></button>
      <button class="settings-row" onclick="editEmail()"><span>✉️</span><b>Edit email</b><strong>›</strong></button>
      <button class="settings-row" onclick="changePasswordModal()"><span>🔒</span><b>Edit password</b><strong>›</strong></button>
      <button class="settings-row" onclick="editProfileInfo()"><span>🪪</span><b>Edit details</b><strong>›</strong></button>
      <button class="settings-row" onclick="showBlockedUsers()"><span>🚫</span><b>Blocked users</b><strong>›</strong></button>
    </div>`;}else{content.innerHTML=`<div class="settings-list">
      <button class="settings-row" id="myProfileViewAccount"><span>👁️</span><b>View account</b><strong>›</strong></button>
      <button class="settings-row" onclick="privacyModal()"><span>🔐</span><b>Privacy controls</b><strong>›</strong></button>
      <button class="settings-row" id="myProfilePreferences"><span>⚙️</span><b>Preferences</b><strong>›</strong></button>
      <button class="settings-row" id="myProfileLocation"><span>📍</span><b>Location</b><strong>›</strong></button>
      <button class="settings-row" onclick="usernameHistory()"><span>📜</span><b>Name history</b><strong>›</strong></button>
    </div>`;}
    mcGetById('myProfileLockToggle')?.addEventListener('click',async event=>{const button=event.currentTarget,enable=!state.user?.profileLockEnabled;button.disabled=true;try{const result=await api('/api/profile',{method:'PUT',body:JSON.stringify({preferences:{profileLockEnabled:enable}})});if(result.user){state.user.profileLockEnabled=result.user.profileLockEnabled;state.user.profileLockPurchased=result.user.profileLockPurchased;state.user.profileLockCost=result.user.profileLockCost;state.user.gold=result.user.gold;}button.querySelector('strong').textContent=(enable?'ON':'OFF')+' ›';toast(enable?'Profile Lock activated.':'Profile Lock turned off.');}catch(error){toast(error.message||'Could not update Profile Lock.');}finally{button.disabled=false;}});
    mcGetById('myProfileDualDP')?.addEventListener('click',()=>openDualDPSettings());
    mcGetById('myProfileEditName')?.addEventListener('click',()=>openAccountNameEditor());
    mcGetById('myProfileViewAccount')?.addEventListener('click',()=>viewAccountDetails());mcGetById('myProfilePreferences')?.addEventListener('click',openMyProfilePreferences);mcGetById('myProfileLocation')?.addEventListener('click',openMyProfileLocation);  };
  document.querySelectorAll('.settings-tab').forEach(b=>b.addEventListener('click',()=>render(b.dataset.st))); mcGetById('myProfileMenuBtn')?.addEventListener('click',()=>openProfileActionDrawer(state.user,{})); mcGetById('profilePublicPreviewBtn')?.addEventListener('click',()=>renderUserProfileModal(state.user,{})); render('account');
}



if(!document.getElementById('mcProfilePrefsLocationCSS')){const st=document.createElement('style');st.id='mcProfilePrefsLocationCSS';st.textContent='.mc-profile-pref-panel{display:grid;gap:11px;padding:14px;color:var(--text,var(--text-primary,inherit))}.mc-profile-pref-panel h2{font-size:16px;margin:0 0 3px}.mc-profile-pref-panel label{display:grid;gap:5px;font-size:12px;font-weight:650}.mc-profile-pref-panel select{width:100%;min-height:39px;padding:8px 10px;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;background:var(--panel-bg,var(--card-bg,#171522));color:inherit;font:inherit;font-size:12px}.mc-profile-pref-panel .primary{min-height:39px}';document.head.appendChild(st);}
function mcProfileCompactForm(title,html){
 const overlay=mcGetById("modal"),preserveProfile=!!(overlay&&!overlay.classList.contains("hidden")&&overlay.classList.contains("profile-open"));
 const layer=showCompactActionPanel('<section class="mc-profile-pref-panel"><h2>'+title+'</h2>'+html+'</section>',preserveProfile);
 return layer;
}

async function openDualDPSettings(){
 if(!canFeature('dual_dp')){toast('Dual DP has not been granted to your rank.');return;}
 try{
  const data=await api('/api/me/dual-dp');
  const layer=mcProfileCompactForm('🖼️ Dual DP','<p class="muted">This photo is visible only to your accepted Mal Chat friends.</p><div class="mc-dual-dp-editor-card"><div class="mc-dual-dp-preview" id="mcDualDPFriendsPreview" aria-label="Friends DP preview"></div><div class="mc-dual-dp-actions"><button type="button" class="mini" id="mcDualDPFriendsUpload">Upload photo</button><button type="button" class="mini danger" id="mcDualDPFriendsRemove">Remove</button></div></div><label>Enable Dual DP<select id="mcDualDPEnabled"><option value="true">On</option><option value="false">Off</option></select></label><small>Only accepted Mal Chat friendships count as friends.</small><button type="button" class="primary" id="mcDualDPSave">Save Dual DP</button>');
  if(!layer)return;
  const render=()=>{layer.querySelector('#mcDualDPFriendsPreview').innerHTML=data.dpFriends?'<img src="'+esc(data.dpFriends)+'" alt="Friends DP" style="width:112px;height:112px;object-fit:cover;border-radius:16px">':'<span>No friends photo yet</span>';layer.querySelector('#mcDualDPEnabled').value=String(!!data.enabled);};
  render();
  layer.querySelector('#mcDualDPFriendsUpload').onclick=()=>uploadAvatar(null,async form=>{const result=await api('/api/me/dual-dp/friends',{method:'POST',body:form});data.dpFriends=result.dpFriends;data.dpPublic=result.dpPublic;render();toast('Friends DP saved.');},'Friends DP');
  layer.querySelector('#mcDualDPFriendsRemove').onclick=async()=>{try{const result=await api('/api/me/dual-dp/friends',{method:'DELETE'});data.dpFriends=result.dpFriends;render();}catch(error){toast(error.message||'Could not remove Friends DP.');}};
  layer.querySelector('#mcDualDPSave').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const enabled=layer.querySelector('#mcDualDPEnabled').value==='true';await api('/api/profile',{method:'PUT',body:JSON.stringify({preferences:{dualDpEnabled:enabled}})});state.user.settings={...(state.user.settings||{}),dualDpEnabled:enabled};closeCompactActionPanel();toast('Dual DP settings saved.');}catch(error){toast(error.message||'Could not save Dual DP.');}finally{button.disabled=false;}};
 }catch(error){toast(error.message||'Could not open Dual DP settings.');}
}
function openMyProfilePreferences(){
 const settings=state.user?.settings||{};
 const lockCost=Number(state.user?.profileLockCost??50);
 const currentLockVisibility=settings.profileLockVisibility||state.user?.profileLockVisibility||'friends';
 const layer=mcProfileCompactForm('⚙️ Preferences','<button type="button" class="settings-row" id="mcOpenDualDP" '+(!canFeature('dual_dp')?'hidden':'')+'><span>🖼️</span><b>Dual DP</b><strong>›</strong></button><label>Private chat<select id="mcPrefPrivateChat"><option value="friends">Friends only</option><option value="staff">Staff only</option><option value="on">Everyone</option><option value="off">Nobody</option></select></label><label>Who can view my profile?<select id="mcPrefProfileLockVisibility"><option value="friends">Friends</option><option value="everyone">Everyone</option><option value="no_one">No one</option></select></label><label>Auto-play profile music<select id="mcPrefAutoMusic"><option value="false">Off</option><option value="true">On</option></select></label><label>Friend requests<select id="mcPrefFriendRequests"><option value="true">On</option><option value="false">Off</option></select></label><label>Enter key<select id="mcPrefEnterToSend"><option value="false">New line</option><option value="true">Send message</option></select></label><button class="primary" id="mcPrefSave" type="button">Save preferences</button>');
 if(!layer)return;
 layer.querySelector('#mcOpenDualDP')?.addEventListener('click',openDualDPSettings);
 if(!canFeature('profile_lock'))layer.querySelector('#mcPrefProfileLockVisibility')?.closest('label')?.remove();
 layer.querySelector('#mcPrefPrivateChat').value=settings.privateChatAccess||'on';
 layer.querySelector('#mcPrefProfileLockVisibility')&&(layer.querySelector('#mcPrefProfileLockVisibility').value=currentLockVisibility);
 layer.querySelector('#mcPrefAutoMusic').value=String(!!settings.autoPlayProfileMusic);
 layer.querySelector('#mcPrefFriendRequests').value=String(settings.friendRequestsEnabled!==false);
 layer.querySelector('#mcPrefEnterToSend').value=String(settings.enterToSend===true);
 // Match the rank-granting control: tap the field to open a compact option list.
 if(!document.getElementById('mc-preferences-dropdown-style')){
  const style=document.createElement('style');style.id='mc-preferences-dropdown-style';style.textContent=`
   .mc-pref-select-wrap{position:relative;margin-top:5px}
   .mc-pref-select-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}
   .mc-pref-select-trigger{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:39px;padding:9px 11px;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;background:var(--panel-2,rgba(255,255,255,.06));color:var(--text,#fff);font:inherit;font-size:12px;text-align:left;cursor:pointer}
   .mc-pref-select-menu{position:absolute;z-index:30;top:calc(100% + 4px);left:0;right:0;display:none;max-height:190px;overflow:auto;padding:4px;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:9px;background:var(--panel-bg,#171522);box-shadow:0 10px 24px rgba(0,0,0,.3)}
   .mc-pref-select-wrap.is-open .mc-pref-select-menu{display:grid;gap:2px}
   .mc-pref-select-option{width:100%;padding:9px 10px;border:0;border-radius:6px;background:transparent;color:var(--text,#fff);font:inherit;font-size:12px;text-align:left;cursor:pointer}
   .mc-pref-select-option[aria-selected=true],.mc-pref-select-option:hover{background:var(--hover-bg,rgba(255,255,255,.09));color:var(--accent-2,#e8c76c)}
  `;document.head.append(style);
 }
 layer.querySelectorAll('select[id^="mcPref"]').forEach(select=>{
  const wrap=document.createElement('div');wrap.className='mc-pref-select-wrap';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='mc-pref-select-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
  const value=document.createElement('span'),arrow=document.createElement('span');arrow.textContent='⌄';trigger.append(value,arrow);
  const menu=document.createElement('div');menu.className='mc-pref-select-menu';menu.setAttribute('role','listbox');
  const sync=()=>{const option=select.options[select.selectedIndex];value.textContent=option?.textContent||'';menu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.value===select.value)));};
  Array.from(select.options).forEach(option=>{const item=document.createElement('button');item.type='button';item.className='mc-pref-select-option';item.setAttribute('role','option');item.dataset.value=option.value;item.textContent=option.textContent;item.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();wrap.classList.remove('is-open');trigger.setAttribute('aria-expanded','false');};menu.append(item);});
  trigger.onclick=()=>{const open=!wrap.classList.contains('is-open');layer.querySelectorAll('.mc-pref-select-wrap.is-open').forEach(other=>{other.classList.remove('is-open');other.querySelector('.mc-pref-select-trigger')?.setAttribute('aria-expanded','false');});wrap.classList.toggle('is-open',open);trigger.setAttribute('aria-expanded',String(open));};
  select.classList.add('mc-pref-select-native');select.parentNode.insertBefore(wrap,select.nextSibling);wrap.append(trigger,menu);sync();
 });
 layer.addEventListener('click',event=>{if(!event.target.closest('.mc-pref-select-wrap'))layer.querySelectorAll('.mc-pref-select-wrap.is-open').forEach(w=>{w.classList.remove('is-open');w.querySelector('.mc-pref-select-trigger')?.setAttribute('aria-expanded','false');});});
 layer.querySelector('#mcPrefSave').onclick=async e=>{const b=e.currentTarget;b.disabled=true;const preferences={privateChatAccess:layer.querySelector('#mcPrefPrivateChat').value,...(canFeature('profile_lock')?{profileLockVisibility:layer.querySelector('#mcPrefProfileLockVisibility').value}:{}),autoPlayProfileMusic:layer.querySelector('#mcPrefAutoMusic').value==='true',friendRequestsEnabled:layer.querySelector('#mcPrefFriendRequests').value==='true',enterToSend:layer.querySelector('#mcPrefEnterToSend').value==='true'};try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({preferences})});state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(r.settings||{}),...preferences};if(r.user){state.user.profileLockVisibility=r.user.profileLockVisibility;state.user.profileLockPurchased=r.user.profileLockPurchased;state.user.profileLockCost=r.user.profileLockCost;state.user.gold=r.user.gold;}closeCompactActionPanel();toast('Preferences saved.');}catch(error){b.disabled=false;toast(error.message||'Could not save preferences.');}};
}
function openMyProfileLocation(){
 const u=state.user||{},zones=(()=>{try{return Intl.supportedValuesOf('timeZone');}catch{return ['Asia/Kolkata','UTC','Europe/London','America/New_York','America/Los_Angeles','Asia/Dubai','Asia/Singapore','Asia/Tokyo'];}})();
 const zone=u.timeZone||u.settings?.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const names=new Intl.DisplayNames(['en'],{type:'region'}),countries=[];
 for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){const code=String.fromCharCode(a,b);try{const name=names.of(code);if(name&&name!==code)countries.push({code,name});}catch{}}
 countries.sort((a,b)=>a.name.localeCompare(b.name));
 const opts=countries.map(x=>'<option value="'+x.code+'">'+esc(x.name)+'</option>').join('');
 const zopts=zones.map(x=>'<option value="'+esc(x)+'">'+esc(x.replaceAll('_',' '))+'</option>').join('');
 const layer=mcProfileCompactForm('📍 Location','<label>Language<select id="mcLocLanguage"><option value="en">English</option><option value="hi">Hindi</option><option value="bn">Bengali</option><option value="ta">Tamil</option><option value="te">Telugu</option><option value="ur">Urdu</option><option value="es">Spanish</option><option value="fr">French</option><option value="de">German</option><option value="pt">Portuguese</option><option value="ar">Arabic</option><option value="ja">Japanese</option></select></label><label>Country<select id="mcLocCountry"><option value="">Select country</option>'+opts+'</select></label><label>Time zone<select id="mcLocZone">'+zopts+'</select></label><button class="primary" id="mcLocSave" type="button">Save location</button>');
 if(!layer)return;
 layer.querySelector('#mcLocLanguage').value=u.language||'en';layer.querySelector('#mcLocCountry').value=u.countryCode||'';layer.querySelector('#mcLocZone').value=zone;
 layer.querySelector('#mcLocSave').onclick=async e=>{const b=e.currentTarget;b.disabled=true;const code=layer.querySelector('#mcLocCountry').value;const values={language:layer.querySelector('#mcLocLanguage').value,countryCode:code,country:code?names.of(code):'',timeZone:layer.querySelector('#mcLocZone').value};try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify(values)});state.user=state.user||{};if(r.user)Object.assign(state.user,r.user);Object.assign(state.user,values);closeCompactActionPanel();toast('Location settings saved.');}catch(error){b.disabled=false;toast(error.message||'Could not save location.');}};
}

async function saveMyProfile(fields,message){try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify(fields)});if(r.pending){closeModal();toast('Profile changes submitted. Pending staff approval.');return;}state.user=r.user;applyTheme(state.user?.settings?.theme||state.user?.theme||'obsidian');const changedName=Object.prototype.hasOwnProperty.call(fields,'username')||Object.prototype.hasOwnProperty.call(fields,'displayName');if(state.currentRoom&&!changedName)await refreshRoomMessageList(state.currentRoom,{force:true});closeModal();updateNav();await loadProfile(state.user);toast(message||'Saved.');}catch(e){toast(e.message)}}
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
 
 <label>City / location<input id="piLocation" maxlength="100" value="${esc(u.location||'')}" placeholder="City / location"></label>
 <label>Website<input id="piWebsite" maxlength="180" value="${esc(u.website||'')}" placeholder="Website URL"></label>
 <label>Interests<input id="piInterests" value="${esc((u.interests||[]).join(', '))}" placeholder="Interests, separated by commas"></label>
 <button class="primary" id="savePI">Save details</button></div>`);
 mcGetById('piGender').value=u.gender||'';
 const updateAge=()=>{const value=mcGetById('piBirthday').value;if(!value){mcGetById('piAgePreview').textContent='Age is calculated from your birthday.';return;}const d=new Date(value+'T00:00:00'),now=new Date();let age=now.getFullYear()-d.getFullYear();if(now.getMonth()<d.getMonth()||(now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()))age--;mcGetById('piAgePreview').textContent=age>=0&&age<=120?'Age: '+age+' years old':'Please enter a valid birthday.';};
 mcGetById('piBirthday').addEventListener('change',updateAge);updateAge();
 mcGetById('savePI').onclick=()=>saveMyProfile({displayName:mcGetById('piName').value.trim(),gender:mcGetById('piGender').value,birthDate:mcGetById('piBirthday').value,pronouns:mcGetById('piPronouns').value.trim(),location:mcGetById('piLocation').value.trim(),website:mcGetById('piWebsite').value.trim(),interests:mcGetById('piInterests').value.split(',').map(x=>x.trim()).filter(Boolean)},'Profile details saved.');
}
function editRelationship(){modal(`<h2>Edit relationship</h2><select id="rel"><option value="">Not set</option><option>Single</option><option>In a relationship</option><option>Complicated</option><option>Prefer not to say</option></select><button class="primary" id="saveRel">Save</button>`);mcGetById('rel').value=state.user.relationship||'';mcGetById('saveRel').onclick=()=>saveMyProfile({relationship:mcGetById('rel').value},'Relationship saved.');}
function editUsername(){openUsernameStudio();}
function editAboutMe(){modal(`<h2>Edit about me</h2><textarea id="aboutMeEdit" rows="7" maxlength="500">${esc(state.user.bio||'')}</textarea><button class="primary" id="saveAboutMe">Save</button>`);mcGetById('saveAboutMe').onclick=()=>saveMyProfile({bio:mcGetById('aboutMeEdit').value},'About Me saved.');}
function editMood(){
  modal(`<div class="mood-status-editor"><h2>Your mood</h2><label>Mood status<input id="moodEdit" type="text" maxlength="80" value="${esc(state.user.mood||'')}" placeholder="Write a short mood or status"></label><button class="primary" id="saveMood">Save</button></div>`);
  mcGetById("saveMood").onclick=async()=>{const button=mcGetById("saveMood");button.disabled=true;try{await saveMyProfile({mood:mcGetById("moodEdit").value.trim()},'Mood saved.');}finally{if(button.isConnected)button.disabled=false;}};
}
window.__mcRoomContext=()=>({userId:String(state.user?.id||''),roomId:String(state.currentRoom||''),socket:state.socket});
function addProfileEditPanelClose(){
  const body=mcGetById('modalBody');
  const content=body?.firstElementChild;
  if(!content||content.querySelector('.profile-edit-dialog-close'))return;
  let heading=content.querySelector('h2');
  let header=heading?.parentElement;
  if(!heading){
    header=document.createElement('div');
    content.insertBefore(header,content.firstChild);
  }else{
    header=document.createElement('div');
    header.className='profile-edit-dialog-head';
    heading.parentNode.insertBefore(header,heading);
    header.appendChild(heading);
  }
  header.classList.add('profile-edit-dialog-head');
  const close=document.createElement('button');
  close.type='button';
  close.className='mini profile-edit-dialog-close';
  close.setAttribute('aria-label','Close this edit panel');
  close.title='Close panel';
  close.textContent='×';
  close.addEventListener('click',closeModal);
  header.appendChild(close);
  if(!document.getElementById('mcProfileEditDialogCloseStyles')){
    const style=document.createElement('style');
    style.id='mcProfileEditDialogCloseStyles';
    style.textContent='.profile-edit-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:0 0 10px}.profile-edit-dialog-head h2{margin:0;min-width:0}.profile-edit-dialog-close{flex:0 0 34px;width:34px;height:34px;display:inline-flex;align-items:center;justify-content:center;font-size:18px;line-height:1}';
    document.head.appendChild(style);
  }
}
function openProfileEditMenu(targetUser=null,actionContext={}){
  const self=!targetUser||String(targetUser.id)===String(state.user?.id),user=self?(state.user||{}):targetUser;
  const canModify=self||canFeature('account_modifications'),canEditUsername=self||canFeature('manage_staff_accounts');
  const canEditEmail=self?canFeature('change_own_email'):canFeature('edit_email'),canChangePassword=self?canFeature('change_own_password'):canFeature('change_password');
  const canViewAccount=self||canFeature('manage_staff_accounts');
  const canDelete=self?(!['OWNER','DEVELOPER'].includes(rankSystem.normalize(user.rank))):(canFeature('delete_accounts')&&canAccessStaffTarget(user));
  const isAuroraTarget=!self&&!!user.isAuroraBot,isMalBotTarget=!self&&!!user.isMalBot,isBotBotTarget=!self&&!!user.isBotBot,isManagedBotTarget=isMalBotTarget||isBotBotTarget;
  const botLabel=isBotBotTarget?'Bot':'Mal';
  const blocked=(state.user?.blocked||[]).map(String).includes(String(user.id));
  const friendship=String(actionContext.friendship||'').toUpperCase();
  const actorIsPermanentDeveloper=rankSystem.normalize(state.user?.rank)==='DEVELOPER'&&String(state.user?.username||'').toLowerCase()==='maleficent';
  const actorIsDeveloper=actorIsPermanentDeveloper||rankSystem.normalize(state.user?.rank)==='DEVELOPER';
  const targetIsDeveloper=rankSystem.normalize(user.rank)==='DEVELOPER'||String(user.username||'').toLowerCase()==='maleficent';
  const canActOnTarget=!targetIsDeveloper||actorIsDeveloper;
  let moderationState={mutedUntil:user.mutedUntil||null,kickedUntil:user.kickedUntil||null,banned:!!user.banned};
  const moderationExpiry=value=>{
    if(value==null||value==='')return 0;
    const n=Number(value);
    if(Number.isFinite(n)&&n>0)return n<1e12?n*1000:n;
    const parsed=Date.parse(value);
    return Number.isFinite(parsed)?parsed:0;
  };
  const refreshModerationRows=async()=>{
    if(self||isAuroraTarget||isManagedBotTarget)return;
    try{
      const profile=await api('/api/users/'+encodeURIComponent(user.id)+'/profile?moderationRefresh='+Date.now());
      const fresh=profile.user||profile||{};
      const asActive=value=>value===true||value===1||String(value).toLowerCase()==='true';
      moderationState={
        mutedUntil:fresh.mutedUntil??null,
        kickedUntil:fresh.kickedUntil??null,
        banned:Object.prototype.hasOwnProperty.call(fresh,'banned')?asActive(fresh.banned):asActive(user.banned)
      };
      user.mutedUntil=moderationState.mutedUntil;
      user.kickedUntil=moderationState.kickedUntil;
      user.banned=moderationState.banned;
      const expiry=Date.now();
      const labels={mute:moderationExpiry(moderationState.mutedUntil)>expiry?'Unmute':'Mute',kick:moderationExpiry(moderationState.kickedUntil)>expiry?'Unkick':'Kick',ban:moderationState.banned?'Unban':'Ban'};
      for(const [id,label] of Object.entries(labels)){
        const section=sections.find(item=>item.id===id);
        if(section)section.title=label;
        const row=panel.querySelector('[data-edit-action="'+id+'"] b');
        if(row)row.textContent=label;
      }
      if(panel.isConnected)draw();
    }catch(error){console.warn('Could not refresh moderation action labels:',error);}
  };
  const sections=isManagedBotTarget?[
    {id:'profileMusic',icon:'🎵',title:'Profile Music',tab:'staff'},
    {id:'editMalBotAbout',icon:'📝',title:'Bio',tab:'staff'}
  ]:isAuroraTarget?[
    {id:'profileMusic',icon:'🎵',title:'Profile Music',tab:'staff',show:canFeature('manage_owner_space')},
    {id:'editAuroraAbout',icon:'📝',title:'Bio',tab:'staff',show:canFeature('manage_owner_space')}
  ]:[
    {id:'addFriend',icon:'👥',title:'Add friend',tab:'global',show:!self&&!isAuroraTarget&&!isManagedBotTarget&&friendship!=='ACCEPTED'&&friendship!=='PENDING'},
    {id:'sendPM',icon:'✉️',title:'Send PM',tab:'global',show:!self&&canFeature('private_messages')},
    {id:'shareWallet',icon:'🏧',title:'Share wallet',tab:'global',show:!self&&!blocked},
    {id:'sendRelationship',icon:'💞',title:'Send relationship',tab:'global',show:!self&&!blocked&&canFeature('relationships')},
    {id:blocked?'unblock':'block',icon:'🚫',title:blocked?'Unblock':'Block',tab:'global',show:!self&&canFeature('block_users')},
    {id:'grantRank',icon:'🏅',title:'Grant rank',tab:'staff',show:!self&&(actorIsPermanentDeveloper||canFeature('staff_rank_assignment'))&&(actorIsPermanentDeveloper||canAccessStaffTarget(user))},
    {id:'profileMusic',icon:'🎵',title:'Profile music',tab:'staff',show:self},
    {id:'editName',icon:'✏️',title:'Edit name',tab:'staff',show:(self||(canAccessStaffTarget(user)&&(canFeature('manage_staff_accounts')||canFeature('account_modifications'))))&&!isAuroraTarget&&!isManagedBotTarget},
    {id:'fontSize',icon:'🔠',title:'Font size',tab:'staff',show:self&&canFeature('font_size')},
    {id:'profileBorders',icon:'🖼️',title:'Profile border',tab:'staff',show:!self&&canFeature('manage_profile_borders')&&canAccessStaffTarget(user)},
    {id:'usernameStudio',icon:'✨',title:'Username Studio',tab:'staff',show:!self&&canFeature('manage_username_studio')&&canAccessStaffTarget(user)},
    {id:'animatedNameStickers',icon:'🎀',title:'Animated name stickers',tab:'staff',show:!self&&canFeature('manage_name_stickers')&&canAccessStaffTarget(user)},
    {id:'editEmail',icon:'✉️',title:'Edit email',tab:'staff',show:canEditEmail&&canAccessStaffTarget(user)&&!isAuroraTarget},
    {id:'editPassword',icon:'🔒',title:'Edit password',tab:'staff',show:canChangePassword&&canAccessStaffTarget(user)&&!isAuroraTarget},
    {id:'editDetails',icon:'🪪',title:'Edit details',tab:'staff',show:(self||canModify)&&canAccessStaffTarget(user)&&!isAuroraTarget},
    {id:'viewAccount',icon:'👁️',title:'View account',tab:'staff',show:canViewAccount&&canAccessStaffTarget(user)&&!isAuroraTarget},
    {id:'deleteAccount',icon:'🗑️',title:'Delete account',tab:'staff',show:!self&&!isAuroraTarget&&!isManagedBotTarget&&canFeature('delete_accounts')&&canAccessStaffTarget(user)},
    {id:'warn',icon:'⚠️',title:'Warn',tab:'more',show:!self&&canActOnTarget&&canFeature('moderate_users')&&canAccessStaffTarget(user)},
    {id:'mute',icon:'🔇',title:'Mute',tab:'more',show:!self&&canActOnTarget&&canFeature('moderate_users')&&canAccessStaffTarget(user)},
    {id:'kick',icon:'👢',title:'Kick',tab:'more',show:!self&&canActOnTarget&&canFeature('moderate_users')&&canAccessStaffTarget(user)},
    {id:'ban',icon:'⛔',title:'Ban',tab:'more',show:!self&&canActOnTarget&&canFeature('moderate_users')&&canAccessStaffTarget(user)},
    {id:'roomRank',icon:'🏅',title:'Room rank',tab:'room',show:!self&&canActOnTarget&&canFeature('room_rank_assign')&&canAccessStaffTarget(user)},
    {id:'roomMute',icon:'🔇',title:'Room mute',tab:'room',show:!self&&canActOnTarget&&canFeature('room_moderate')&&canAccessStaffTarget(user)},
    {id:'roomBlock',icon:'🚫',title:'Room block',tab:'room',show:!self&&canActOnTarget&&canFeature('room_moderate')&&canAccessStaffTarget(user)}
  ].filter(item=>item.show);
  // Keep an existing public profile open behind this floating editor.
  // Child editors use modalHistory so closing them restores the exact profile.

  const panelId='mcProfileEditFloatingPanel';document.getElementById(panelId)?.remove();
  if(!document.getElementById('mcProfileEditFloatingStyles')){
    const style=document.createElement('style');style.id='mcProfileEditFloatingStyles';
    style.textContent=[
      '#'+panelId+'{position:fixed;z-index:999999;top:64px;right:12px;width:min(390px,calc(100vw - 20px));max-height:min(78dvh,680px);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:13px;border:1px solid var(--border,rgba(160,190,225,.24));border-radius:17px;background:var(--panel-bg,var(--card-bg,rgba(17,25,38,.96)));color:var(--text,var(--text-primary,#f3f6ff));box-shadow:0 14px 42px rgba(0,0,0,.42),inset 0 1px rgba(255,255,255,.05);backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)}',
      '#'+panelId+' *{box-sizing:border-box}',
      '#'+panelId+' .mcp-edit-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 11px}',
      '#'+panelId+' .mcp-edit-head h2{font-size:16px;line-height:1.25;margin:0;font-weight:800;overflow-wrap:anywhere}',
      '#'+panelId+' .mcp-edit-close{width:34px;height:34px;min-width:34px;flex:0 0 34px;display:inline-flex;align-items:center;justify-content:center;padding:0;font-size:19px;line-height:1}',
      '#'+panelId+' .mcp-edit-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:12px}',
      '#'+panelId+' .mcp-edit-tab{min-width:0;padding:8px 3px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:9px;background:rgba(255,255,255,.035);color:inherit;font-size:11px;font-weight:700;cursor:pointer}',
      '#'+panelId+' .mcp-edit-tab.active{background:var(--accent-soft,rgba(120,160,220,.18));border-color:var(--accent,var(--primary,#8ba9d8))}',
      '#'+panelId+' .mcp-edit-list{display:grid;gap:6px}',
      '#'+panelId+' .mcp-edit-option{display:flex;align-items:center;gap:10px;width:100%;min-height:42px;padding:8px 10px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:10px;background:rgba(255,255,255,.035);color:inherit;text-align:left;cursor:pointer}',
      '#'+panelId+' .mcp-edit-option-icon{width:23px;flex:0 0 23px;text-align:center;font-size:17px}',
      '#'+panelId+' .mcp-edit-option b{font-size:12.5px;font-weight:700;flex:1}',
      '#'+panelId+' .mcp-edit-option strong{font-size:19px;font-weight:500;color:var(--muted,#9aa8ba)}',
      '#'+panelId+' .mcp-edit-empty{padding:18px 8px;text-align:center;color:var(--muted,#9aa8ba);font-size:12px}',
      '@media(max-width:520px){#'+panelId+'{top:60px;right:10px;width:calc(100vw - 20px);max-height:76dvh}}'
    ].join('');
    document.head.appendChild(style);
  }
  const title=self?'Edit account':'Edit @'+esc(user.username||'member');
  const panel=document.createElement('section');panel.id=panelId;panel.setAttribute('role','dialog');panel.setAttribute('aria-label',title);
  const tabs=[['global','Global'],['staff','Staff'],['more','More'],['room','Room']];
  panel.innerHTML='<div class="mcp-edit-head"><h2>✏️ '+title+'</h2><button class="mini mcp-edit-close" type="button" aria-label="Close">×</button></div><div class="mcp-edit-tabs">'+tabs.map(x=>'<button type="button" class="mcp-edit-tab" data-edit-tab="'+x[0]+'">'+x[1]+'</button>').join('')+'</div><div class="mcp-edit-list" id="mcpEditOptions"></div>';
  document.body.appendChild(panel);
  const mediaControls=[];
  const closePanel=()=>{panel.remove();mediaControls.forEach(button=>button.remove());};
  panel.querySelector('.mcp-edit-close').addEventListener('click',closePanel);
  if(!self&&!isAuroraTarget&&!isManagedBotTarget&&canModify&&canAccessStaffTarget(user)){
    const banner=document.querySelector('#modal .profile-modal .profile-banner');
    const avatarFrame=banner?.querySelector('.equipped-profile-frame');
    const addMediaControl=(parent,cls,label,glyph,handler)=>{if(!parent)return;const button=document.createElement('button');button.type='button';button.className=cls;button.textContent=glyph;button.title=label;button.setAttribute('aria-label',label);button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();closePanel();handler();});parent.appendChild(button);mediaControls.push(button);};
    if(banner)banner.style.position='relative';
    addMediaControl(banner,'mini profile-banner-camera-action','Change background picture','📷',()=>pickStaffAccountImage(user,'banner'));
    if(user.banner)addMediaControl(banner,'mini profile-banner-remove-action','Remove background picture','×',()=>deleteStaffProfileMedia(user,'banner'));
    mediaControls.filter(button=>button.classList.contains('profile-banner-camera-action')||button.classList.contains('profile-banner-remove-action')).forEach((button,index)=>{button.style.position='absolute';button.style.top='10px';button.style.right=(10+index*38)+'px';button.style.zIndex='10';});
    addMediaControl(avatarFrame,'mc-profile-avatar-camera','Change profile picture','📷',()=>pickStaffAccountImage(user,'avatar'));
    if(user.avatar)addMediaControl(avatarFrame,'mc-profile-avatar-remove','Remove profile picture','×',()=>deleteStaffProfileMedia(user,'avatar'));
  }
  let activeTab='global';
  const actions={
    addFriend:async()=>{await friend(user.id);closePanel();},
    sendPM:()=>{closePanel();closeModal();openDM(user.id);},
    shareWallet:()=>shareWalletModal(user),
    sendRelationship:()=>openRelationshipRequestPanel(user),
    block:async()=>{await block(user.id);closePanel();},
    unblock:async()=>{try{await api('/api/users/'+encodeURIComponent(user.id)+'/block',{method:'DELETE'});if(state.user)state.user.blocked=(state.user.blocked||[]).map(String).filter(x=>x!==String(user.id));toast('User unblocked.');closePanel();}catch(error){toast(error.message||'Could not unblock user.');}},
    grantRank:()=>rankFromProfile(user,true),
    editName:()=>openAccountNameEditor(self?null:user),
    fontSize:()=>{openMcChatOptions();mcGetById('topProfileDropdown')?.querySelector('[data-open="font-size"]')?.click();},
    profileBorders:()=>self?openProfileEffects():openProfileEffects(user),
    usernameStudio:()=>openUsernameStudio(self?null:user),
    animatedNameStickers:()=>self?openAnimatedNameStickers():(isMalBotTarget?openMalBotNameStickerEditor(user):openStaffNameStickerManager(user)),
    editAuroraAbout:()=>openAuroraAboutEditor(user),editMalBotAbout:()=>openManagedBotAboutEditor(isBotBotTarget?'bot':'mal',user),
    editEmail:()=>openAccountEmailEditor(self?null:user),editPassword:()=>openAccountPasswordEditor(self?null:user),
    editDetails:()=>openAccountDetailsEditor(self?null:user),viewAccount:()=>viewAccountDetails(self?null:user),
    deleteAccount:()=>confirmAccountDeletion(user),
    profileNote:()=>staffProfileNoteModal(user),
    warn:()=>openModerationAction(String(user.id),user,'WARN'),
    mute:()=>moderationExpiry(moderationState.mutedUntil)>Date.now()?reverseProfileModeration('UNMUTE'):openModerationAction(String(user.id),user,'MUTE',refreshModerationRows),
    kick:()=>moderationExpiry(moderationState.kickedUntil)>Date.now()?reverseProfileModeration('REVOKE_KICK'):openModerationAction(String(user.id),user,'KICK',refreshModerationRows),
    ban:()=>moderationState.banned?reverseProfileModeration('REVOKE_BAN'):openModerationAction(String(user.id),user,'BAN',refreshModerationRows),
    roomRank:()=>roomRankModal(user),
    roomMute:()=>roomModerationModal(user,'MUTE'),
    roomBlock:()=>roomModerationModal(user,'BLOCK'),
    profileMusic:()=>isManagedBotTarget?openManagedBotProfileMusicMenu(isBotBotTarget?'bot':'mal',user):isAuroraTarget?openAuroraProfileMusicMenu(user):openAccountProfileMusicMenu()
  };
  const reverseProfileModeration=async action=>{
    const labels={UNMUTE:'unmute',REVOKE_KICK:'unkick',REVOKE_BAN:'unban'};
    const label=labels[action];
    if(!confirm('Apply '+label+' to @'+(user.username||'this user')+'?'))return;
    try{
      await api('/api/moderation/'+action,{method:'POST',body:JSON.stringify({userId:String(user.id),reason:'Reversed from Edit User panel'})});
      toast({UNMUTE:'User unmuted.',REVOKE_KICK:'Kick removed; user can rejoin.',REVOKE_BAN:'User unbanned.'}[action]);
      await refreshModerationRows();
    }catch(error){toast(error.message||'Could not reverse moderation.');}
  };
  const draw=()=>{
    panel.querySelectorAll('[data-edit-tab]').forEach(b=>b.classList.toggle('active',b.dataset.editTab===activeTab));
    const visible=sections.filter(x=>x.tab===activeTab);
    panel.querySelector('#mcpEditOptions').innerHTML=visible.length?visible.map(x=>'<button class="mcp-edit-option" type="button" data-edit-action="'+x.id+'"><span class="mcp-edit-option-icon">'+x.icon+'</span><b>'+x.title+'</b><strong>›</strong></button>').join(''):'<div class="mcp-edit-empty">No options in this tab.</div>';
    panel.querySelectorAll('[data-edit-action]').forEach(b=>b.addEventListener('click',()=>{const action=actions[b.dataset.editAction];if(!action)return;/* Keep the editor mounted while its child screen is open. The modal sits above this panel; when it closes, the same tab and panel are still here. */panel.style.zIndex='79';action();}));
  };
  panel.querySelectorAll('[data-edit-tab]').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.editTab;draw();}));draw();
  void refreshModerationRows();
  if(actionContext.launchAction&&actions[actionContext.launchAction]){panel.style.zIndex='79';actions[actionContext.launchAction]();}
}
window.openManagedBotEditor=async function(kind){
  const id=kind==="aurora"?"system-bot":kind==="mal"?"mal-bot":"";
  if(!id)return;
  try{
    const data=await mcFetchPeopleProfile(id);
    if(!data?.user)throw new Error("The bot profile could not be loaded.");
    openProfileEditMenu(data.user);
  }catch(error){toast(error?.message||"Could not open the bot editor.");}
};
async function pickManagedBotMediaUpload(bot,kind,user){const picker=document.createElement('input');picker.type='file';picker.accept=kind==='avatar'?'image/png,image/jpeg,image/gif,image/webp,image/avif':'.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,audio/*';picker.style.display='none';document.body.appendChild(picker);picker.onchange=async()=>{const file=picker.files?.[0];picker.remove();if(!file)return;if(kind==='music'&&file.size>15*1024*1024){toast('Profile music must be 15 MB or smaller.');return;}const fd=new FormData();fd.append('file',file);try{const r=await api('/api/staff/bot-profile/'+bot+'/'+kind,{method:'POST',body:fd,uploadProgress:true});Object.assign(user||{},kind==='avatar'?{avatar:r.profile?.avatar||''}:{profileMusicTitle:r.profile?.profileMusicTitle||'',profileMusicUrl:r.profile?.profileMusicUrl||''});closeModal();await openUser(bot==='bot'?'bot-bot':'mal-bot');toast((bot==='bot'?'Bot':'Mal')+(kind==='avatar'?' profile picture updated.':' profile music uploaded.'));}catch(error){toast(error.message||'Upload failed.');}};picker.click();}
async function removeManagedBotMedia(bot,kind){const label=bot==='bot'?'Bot':'Mal';if(!confirm('Remove '+label+' '+(kind==='avatar'?'profile picture':'profile music')+'?'))return;try{await api('/api/staff/bot-profile/'+bot+'/'+kind,{method:'DELETE'});toast(label+' '+kind+' removed.');closeModal();openUser(bot==='bot'?'bot-bot':'mal-bot');}catch(error){toast(error.message||'Could not remove '+label+' media.');}}
function openManagedBotProfileMusicMenu(bot,user){const label=bot==='bot'?'Bot':'Mal',hasMusic=!!user?.profileMusicUrl;modal('<div class="profile-edit-menu"><h2>🎵 '+label+' Profile Music</h2><div class="profile-edit-menu-grid"><button class="settings-row" id="managedBotMusicUpload"><span>📤</span><b>Upload profile music</b><small>Add or replace '+label+'’s profile music</small><strong>›</strong></button>'+(hasMusic?'<button class="settings-row danger-row" id="managedBotMusicRemove"><span>🗑️</span><b>Remove profile music</b><small>Clear the current music</small><strong>›</strong></button>':'')+'</div></div>');addProfileEditPanelClose();mcGetById('managedBotMusicUpload')?.addEventListener('click',()=>pickManagedBotMediaUpload(bot,'music',user));mcGetById('managedBotMusicRemove')?.addEventListener('click',()=>removeManagedBotMedia(bot,'music'));}
function openManagedBotAboutEditor(bot,user){const label=bot==='bot'?'Bot':'Mal';modal('<div class="profile-edit-menu"><h2>📝 Edit '+label+' Bio</h2><label>Bio<textarea id="managedBotProfileBio" maxlength="500" placeholder="Write '+label+'’s bio…">'+esc(user.bio||'')+'</textarea></label><button class="primary" id="managedBotProfileSave">Save Bio</button></div>');addProfileEditPanelClose();mcGetById('managedBotProfileSave')?.addEventListener('click',async()=>{const button=mcGetById('managedBotProfileSave');button.disabled=true;try{await api('/api/staff/bot-profile/'+bot,{method:'PATCH',body:JSON.stringify({bio:mcGetById('managedBotProfileBio')?.value})});toast(label+' bio saved.');closeModal();openUser(bot==='bot'?'bot-bot':'mal-bot');}catch(error){toast(error.message||'Could not save '+label+' bio.');}finally{button.disabled=false;}});}
async function pickMalBotMediaUpload(kind){const picker=document.createElement('input');picker.type='file';picker.accept=kind==='avatar'?'image/png,image/jpeg,image/gif,image/webp,image/avif':'.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac,audio/*';picker.style.display='none';document.body.appendChild(picker);picker.onchange=async()=>{const file=picker.files?.[0];picker.remove();if(!file)return;if(kind==='music'&&file.size>15*1024*1024){toast('Profile music must be 15 MB or smaller.');return;}const fd=new FormData();fd.append('file',file);try{const r=await api('/api/staff/malbot-media/'+kind,{method:'POST',body:fd,uploadProgress:true});Object.assign(user||{},kind==='avatar'?{avatar:r.profile?.avatar||''}:{profileMusicTitle:r.profile?.profileMusicTitle||'',profileMusicUrl:r.profile?.profileMusicUrl||''});closeModal();await openUser('mal-bot');toast(kind==='avatar'?'Mal profile picture updated.':'Mal profile music uploaded.');}catch(error){toast(error.message||'Upload failed.');}};picker.click();}
async function removeMalBotMedia(kind){if(!confirm('Remove Mal '+(kind==='avatar'?'profile picture':'profile music')+'?'))return;try{await api('/api/staff/malbot-media/'+kind,{method:'DELETE'});toast('Mal '+kind+' removed.');closeModal();openUser('mal-bot');}catch(error){toast(error.message||'Could not remove Mal media.');}}
function openMalBotProfileMusicMenu(user){const hasMusic=!!user?.profileMusicUrl;modal(`<div class="profile-edit-menu"><h2>🎵 Mal Profile Music</h2><div class="profile-edit-menu-grid"><button class="settings-row" id="malBotMusicUpload"><span>📤</span><b>Upload profile music</b><small>Add or replace Mal’s profile music</small><strong>›</strong></button>${hasMusic?'<button class="settings-row danger-row" id="malBotMusicRemove"><span>🗑️</span><b>Remove profile music</b><small>Clear Mal’s current music</small><strong>›</strong></button>':''}</div></div>`);addProfileEditPanelClose();mcGetById('malBotMusicUpload')?.addEventListener('click',()=>pickMalBotMediaUpload('music'));mcGetById('malBotMusicRemove')?.addEventListener('click',()=>removeMalBotMedia('music'));}
function openMalBotAboutEditor(user){modal(`<div class="profile-edit-menu"><h2>📝 Edit Mal About Me</h2><label>About Me / Bio<textarea id="malBotProfileBio" maxlength="500" placeholder="Write Mal’s About Me…">${esc(user.bio||'')}</textarea></label><button class="primary" id="malBotProfileSave">Save About Me</button></div>`);addProfileEditPanelClose();mcGetById('malBotProfileSave')?.addEventListener('click',async()=>{const button=mcGetById('malBotProfileSave');button.disabled=true;try{await api('/api/staff/malbot-profile',{method:'PATCH',body:JSON.stringify({bio:mcGetById('malBotProfileBio')?.value})});toast('Mal About Me saved.');closeModal();openUser('mal-bot');}catch(error){toast(error.message||'Could not save Mal About Me.');}finally{button.disabled=false;}});}
async function openMalBotNameStickerEditor(user){try{const data=await api('/api/staff/malbot-name-stickers');const catalog=data.catalog||[];let selected=data.equipped||'';const stickerUrl=id=>'https://fonts.gstatic.com/s/e/notoemoji/latest/'+id+'/512.webp';const draw=()=>{modal('<section class="staff-name-sticker-manager"><header><h2>🎀 Mal Animated Name Sticker</h2><small>Choose a sticker or remove the current one.</small></header><div class="staff-name-sticker-current">'+(selected?'<img src="'+stickerUrl(selected)+'" alt=""><b>Selected</b>':'<b>No sticker selected</b>')+'</div><div class="staff-name-sticker-grid">'+catalog.map(x=>'<button type="button" class="staff-name-sticker-option '+(selected===x.id?'selected':'')+'" data-sticker="'+x.id+'"><img src="'+stickerUrl(x.id)+'" alt="" loading="lazy"></button>').join('')+'</div><footer><button type="button" class="secondary" id="malBotStickerClear">Remove sticker</button><button type="button" class="primary" id="malBotStickerApply" '+(!selected?'disabled':'')+'>Apply sticker</button></footer></section>');document.querySelectorAll('.staff-name-sticker-option').forEach(b=>b.onclick=()=>{selected=b.dataset.sticker;draw();});mcGetById('malBotStickerClear').onclick=()=>save('');mcGetById('malBotStickerApply').onclick=()=>save(selected);};const save=async stickerId=>{try{const r=await api('/api/staff/malbot-name-stickers',{method:'POST',body:JSON.stringify({stickerId})});user.nameSticker=r.equipped||'';closeModal();await openUser('mal-bot');toast(r.equipped?'Mal sticker equipped.':'Mal sticker removed.');}catch(e){toast(e.message||'Could not update sticker.');}};draw();}catch(error){toast(error.message||'Could not load Mal stickers.');}}
function openAuroraProfileMusicMenu(user){
  const hasMusic=!!user?.profileMusicUrl;
  modal('<div class="profile-edit-menu"><h2>🎵 Aurora Profile Music</h2><div class="profile-edit-menu-grid"><button class="settings-row" id="auroraMusicUpload"><span>📤</span><b>Upload profile music</b><small>Add or replace Aurora’s profile music</small><strong>›</strong></button>'+(hasMusic?'<button class="settings-row danger-row" id="auroraMusicRemove"><span>🗑️</span><b>Remove profile music</b><small>Clear Nico’s current music</small><strong>›</strong></button>':'')+'</div></div>');
  addProfileEditPanelClose();
  mcGetById('auroraMusicUpload')?.addEventListener('click',()=>pickAuroraMediaUpload('music'));
  mcGetById('auroraMusicRemove')?.addEventListener('click',()=>removeAuroraMedia('music'));
}
function openAuroraAboutEditor(user){
  modal(`<div class="profile-edit-menu"><h2>📝 Edit Aurora About Me</h2><label>About Me / Bio<textarea id="auroraProfileBio" maxlength="500" placeholder="Write Aurora's About Me…">${esc(user.bio||'')}</textarea></label><button class="primary" id="auroraProfileSave">Save About Me</button></div>`);
  addProfileEditPanelClose();
  mcGetById('auroraProfileSave')?.addEventListener('click',async()=>{const button=mcGetById('auroraProfileSave');button.disabled=true;try{await api('/api/staff/aurora-profile',{method:'PATCH',body:JSON.stringify({bio:mcGetById('auroraProfileBio')?.value})});toast('Aurora About Me saved.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Could not save Aurora About Me.');}finally{button.disabled=false;}});
}
async function pickAuroraMediaUpload(kind){const picker=document.createElement('input');picker.type='file';picker.accept=kind==='music'?'.mp3,.m4a,.aac,.ogg,.oga,.wav,.webm,.opus,.flac,audio/*':'image/png,image/jpeg,image/gif,image/webp,image/avif';picker.style.display='none';document.body.appendChild(picker);picker.addEventListener('change',async()=>{const file=picker.files?.[0];picker.remove();if(!file)return;if(kind==='music'&&file.size>15*1024*1024){toast('Profile music must be 15 MB or smaller.');return;}const fd=new FormData();fd.append('file',file);try{await api('/api/staff/aurora-media/'+kind,{method:'POST',body:fd,uploadProgress:true});toast('Aurora '+(kind==='banner'?'background':kind==='music'?'profile music':'profile picture')+' uploaded and applied.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Upload failed.');}});picker.click();}
async function removeAuroraMedia(kind){if(!confirm('Remove Aurora '+(kind==='banner'?'background':'profile picture')+'?'))return;try{await api('/api/staff/aurora-media/'+kind,{method:'DELETE'});toast('Aurora media removed.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Could not remove Aurora media.');}}
function openAccountUploadMenu(targetUser=null){
  const self=!targetUser;
  modal(`<div class="profile-edit-menu"><h2>📤 Upload</h2><div class="profile-edit-menu-grid">
    <button class="settings-row" id="uploadAccountAvatar"><span>🖼️</span><b>Profile picture</b><small>Upload or replace the avatar</small><strong>›</strong></button>
${targetUser?.isMalBot?'':`    <button class="settings-row" id="uploadAccountBackground"><span>🌌</span><b>Background</b><small>Upload a profile background image</small><strong>›</strong></button>`}
    ${self&&state.user?.avatar?'<button class="settings-row danger-row" id="removeAccountAvatar"><span>🗑️</span><b>Remove profile picture</b><small>Clear your current profile photo</small><strong>›</strong></button>':''}
    ${self&&state.user?.banner?'<button class="settings-row danger-row" id="removeAccountBackground"><span>🗑️</span><b>Remove background</b><small>Clear your current profile background or banner</small><strong>›</strong></button>':''}
  </div></div>`);
  addProfileEditPanelClose();
  mcGetById('uploadAccountAvatar')?.addEventListener('click',()=>self?uploadAvatar():(targetUser?.isAuroraBot?pickAuroraMediaUpload('avatar'):targetUser?.isMalBot?pickMalBotMediaUpload('avatar'):uploadAvatar(targetUser)));
  mcGetById('uploadAccountBackground')?.addEventListener('click',()=>self?uploadBanner():(targetUser?.isAuroraBot?pickAuroraMediaUpload('banner'):pickStaffAccountImage(targetUser,'banner')));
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
function openAccountNameEditor(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  const canUsername=self||canFeature('manage_staff_accounts');
  const canDisplay=self||canFeature('account_modifications');
  modal(`<div class="profile-info-editor"><h2>✏️ Edit name</h2>
    ${canUsername?`<label>Username<input id="accountEditUsername" maxlength="24" value="${esc(u.username||'')}" autocomplete="username"></label><small class="muted">3–24 letters, numbers and underscores.</small>`:''}
    ${canDisplay?`<label>Display name<input id="accountEditDisplayName" maxlength="40" value="${esc(u.displayName||u.display_name||'')}" autocomplete="nickname"></label>`:''}
    <button class="primary" id="saveAccountNames" type="button">Save changes</button>
  </div>`);
  addProfileEditPanelClose();
  mcGetById('saveAccountNames')?.addEventListener('click',async()=>{
    try{
      const changes={};
      if(canUsername){const username=mcGetById('accountEditUsername')?.value.trim()||'';if(!/^[A-Za-z0-9_]{3,24}$/.test(username))throw new Error('Username must be 3–24 letters, numbers or underscores.');changes.username=username;}
      if(canDisplay){const displayName=mcGetById('accountEditDisplayName')?.value.trim()||'';if(!displayName||displayName.length>40)throw new Error('Enter a display name (maximum 40 characters).');changes.displayName=displayName;}
      if(!Object.keys(changes).length)throw new Error('No editable name fields are available.');
      if(self){await saveMyProfile(changes,'Username and display name saved.');}
      else{
        if(changes.username)await api('/api/staff/user/'+encodeURIComponent(u.id)+'/account',{method:'PATCH',body:JSON.stringify({username:changes.username})});
        if(changes.displayName){const result=await api('/api/staff/user/'+encodeURIComponent(u.id)+'/profile',{method:'PATCH',body:JSON.stringify({displayName:changes.displayName})});Object.assign(u,result.user||{},changes);}
        closeModal();await openUser(u.id);toast('Name updated.');
      }
    }catch(error){toast(error.message||'Could not update name.');}
  });
}
window.openAccountNameEditor=openAccountNameEditor;
async function viewAccountDetails(targetUser=null){
  const self=!targetUser,u=self?(state.user||{}):targetUser;
  try{
    const [account,email]=self?await Promise.all([api('/api/me/account'),api('/api/me/email')]):await Promise.all([api('/api/users/'+encodeURIComponent(u.id)+'/profile'),canFeature('edit_email')?api('/api/staff/user/'+encodeURIComponent(u.id)+'/email-history').catch(()=>({email:''})):Promise.resolve({email:''})]);
    const x=self?(account.account||state.user||{}):(account.user||u);
    const birthRaw=x.dateOfBirth||x.birthDate||x.birth_date||x.birthday||x.birthday_date||'';
    const birthDate=String(birthRaw).slice(0,10);
    let age='Not provided';
    if(birthDate){const dob=new Date(birthDate+'T00:00:00');if(!Number.isNaN(dob.getTime())){const now=new Date();let years=now.getFullYear()-dob.getFullYear();if(now.getMonth()<dob.getMonth()||(now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate()))years--;age=years>=0?String(years):'Not provided';}}
    const joined=x.createdAt?new Date(x.createdAt).toLocaleString():(x.created_at?new Date(x.created_at).toLocaleString():'Not available');
    const rows=[['Username',x.username||u.username],['Display name',x.displayName||x.display_name||u.displayName],['Email',email.email||x.email||'Not available'],['Date of birth',birthDate||'Not provided'],['Age',age],['Gender',x.gender||'Not provided'],['Country',x.country||state.user?.country||'Not provided'],['Location',x.location||state.user?.location||'Not provided'],['Pronouns',x.pronouns||state.user?.pronouns||'Not provided'],['Website',x.website||state.user?.website||'Not provided'],['About me',x.bio||state.user?.bio||'Not provided'],['Interests',Array.isArray(x.interests||state.user?.interests)?((x.interests||state.user?.interests).join(', ')||'Not provided'):(x.interests||state.user?.interests||'Not provided')],['Relationship',x.relationship||state.user?.relationship||'Not provided'],['Mood',x.mood||state.user?.mood||'Not provided'],['Joined',joined],['Rank',x.rank||u.rank||'Not available'],['User ID',x.id||u.id||'Not available']];
    modal(`<div class="profile-edit-menu"><h2>👁️ Account details</h2><div class="profile-account-details">${rows.map(([k,v])=>`<div class="profile-info-row"><b>${esc(k)}</b><span>${esc(String(v??'Not provided'))}</span></div>`).join('')}</div></div>`);
    addProfileEditPanelClose();
  }catch(e){toast(e.message);}
}
window.viewAccountDetails=viewAccountDetails;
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

function uploadAvatar(targetUser = null, uploadHandler = null, editorTitle = 'Profile photo') {
  modal(
    '<div class="avatar-crop-editor">' +
      '<h2>' + esc(editorTitle) + '</h2>' +
      '<p class="muted">Drag to reposition and use the zoom bar to adjust your photo.</p>' +
      '<label class="avatar-crop-choose">Choose photo<input type="file" id="avatarCropFile" accept="image/*"></label>' +
      '<div id="avatarCropViewport" class="avatar-crop-viewport" style="display:none;position:relative;width:240px;height:240px;max-width:100%;margin:14px auto;overflow:hidden;border-radius:14px;touch-action:none;cursor:grab;">' +
        '<img id="avatarCropImage" alt="Photo preview" draggable="false" style="position:absolute;max-width:none;user-select:none;-webkit-user-drag:none;pointer-events:none;">' +
      '</div>' +
      '<div id="avatarCropZoomWrap" style="display:none;margin:12px 0;">' +
        '<label for="avatarCropZoom" style="display:block;margin-bottom:8px;">Zoom</label>' +
        '<input id="avatarCropZoom" type="range" min="50" max="200" value="100" style="width:100%;">' +
      '</div>' +
      '<div class="toolbar"><button class="primary" type="button" id="saveAvatarCrop" disabled>Save photo</button></div>' +
    '</div>'
  );
  addProfileEditPanelClose();

  const picker = mcGetById('avatarCropFile');
  const viewport = mcGetById('avatarCropViewport');
  const image = mcGetById('avatarCropImage');
  const zoom = mcGetById('avatarCropZoom');
  const zoomWrap = mcGetById('avatarCropZoomWrap');
  const save = mcGetById('saveAvatarCrop');
  if (!picker || !viewport || !image || !zoom || !save) return;

  const size = 240;
  let objectUrl = '';
  let baseWidth = 0;
  let baseHeight = 0;
  let imageWidth = 0;
  let imageHeight = 0;
  let left = 0;
  let top = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const clampPosition = () => {
    left = Math.min(0, Math.max(size - imageWidth, left));
    top = Math.min(0, Math.max(size - imageHeight, top));
  };
  const paint = () => {
    image.style.width = imageWidth + 'px';
    image.style.height = imageHeight + 'px';
    image.style.left = left + 'px';
    image.style.top = top + 'px';
  };
  const applyZoom = (value, preserveCenter = true) => {
    const oldWidth = imageWidth || 1;
    const oldHeight = imageHeight || 1;
    const centerX = preserveCenter ? (size / 2 - left) / oldWidth : 0.5;
    const centerY = preserveCenter ? (size / 2 - top) / oldHeight : 0.5;
    const factor = Number(value) / 100;
    imageWidth = baseWidth * factor;
    imageHeight = baseHeight * factor;
    left = size / 2 - centerX * imageWidth;
    top = size / 2 - centerY * imageHeight;
    clampPosition();
    paint();
  };

  picker.addEventListener('change', () => {
    const file = picker.files && picker.files[0];
    if (!file) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const coverScale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      baseWidth = image.naturalWidth * coverScale;
      baseHeight = image.naturalHeight * coverScale;
      imageWidth = baseWidth;
      imageHeight = baseHeight;
      left = (size - imageWidth) / 2;
      top = (size - imageHeight) / 2;
      zoom.value = '100';
      paint();
      viewport.style.display = 'block';
      zoomWrap.style.display = 'block';
      save.disabled = false;
    };
    image.onerror = () => toast('Could not open that photo. Please choose another image.');
    image.src = objectUrl;
  });

  zoom.addEventListener('input', () => applyZoom(zoom.value, true));
  viewport.addEventListener('pointerdown', event => {
    if (!image.src) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    viewport.style.cursor = 'grabbing';
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', event => {
    if (!dragging) return;
    left += event.clientX - lastX;
    top += event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    clampPosition();
    paint();
  });
  const stopDragging = () => {
    dragging = false;
    viewport.style.cursor = 'grab';
  };
  viewport.addEventListener('pointerup', stopDragging);
  viewport.addEventListener('pointercancel', stopDragging);
  viewport.addEventListener('lostpointercapture', stopDragging);

  save.addEventListener('click', async () => {
    if (!picker.files || !picker.files[0] || !image.naturalWidth) {
      toast('Choose a photo first.');
      return;
    }
    save.disabled = true;
    save.textContent = 'Saving…';
    try {
      const selectedFile = picker.files[0];
      const form = new FormData();
      // Detect GIF from its actual bytes, not only the browser's MIME type or
      // filename (Android pickers and gallery apps can report either incorrectly).
      const signature = new Uint8Array(await selectedFile.slice(0, 6).arrayBuffer());
      const isAnimatedGif = signature.length === 6 &&
        signature[0] === 0x47 && signature[1] === 0x49 &&
        signature[2] === 0x46 && signature[3] === 0x38 &&
        (signature[4] === 0x37 || signature[4] === 0x39) && signature[5] === 0x61;
      // Canvas conversion captures only one frame. Re-wrap the untouched bytes
      // as image/gif so the server stores and serves the correct MIME type.
      if (isAnimatedGif) {
        const gifFile = new File([selectedFile], 'profile-photo.gif', { type: 'image/gif' });
        form.append('file', gifFile, 'profile-photo.gif');
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Photo editor is unavailable in this browser.');
        const ratio = canvas.width / size;
        context.drawImage(image, left * ratio, top * ratio, imageWidth * ratio, imageHeight * ratio);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
        if (!blob) throw new Error('Could not prepare this photo.');
        form.append('file', blob, 'profile-photo.jpg');
      }
      if (typeof uploadHandler === 'function') {
        await uploadHandler(form);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        closeModal();
        return;
      }
      const data = targetUser
        ? await api('/api/staff/user/'+encodeURIComponent(targetUser.id)+'/avatar', {method:'POST', body:form, uploadProgress:true})
        : await api('/api/me/avatar', {method:'POST', body:form, uploadProgress:true});
      if (targetUser) Object.assign(targetUser, data.user || {});
      else state.user = data.user;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      closeModal();
      if (targetUser) {
        await openUser(targetUser.id);
        toast('Member profile photo saved.');
      } else {
        updateNav();
        await loadProfile(state.user);
        toast('Profile photo saved.');
      }
    } catch (error) {
      save.disabled = false;
      save.textContent = 'Save photo';
      toast(error.message || 'Could not save profile photo.');
    }
  });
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
  modal(`<div class="privacy-control-modal"><h2>🔒 Privacy Control</h2><div class="privacy-control-list">${options.map(([key,title,desc])=>`<label class="privacy-control-row"><span><b>${title}</b><small>${desc}</small></span><input type="checkbox" data-privacy-key="${key}" ${p[key]!==false?'checked':''}></label>`).join('')}</div><div class="toolbar"><button class="mini" id="privacyCancel">Cancel</button><button class="primary" id="privacySave">Save privacy</button></div></div>`);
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

async function cancelAccountDeletion(){
  try{
    const status=await api("/api/me/deletion");
    if(!status.pending){toast("No account deletion is currently scheduled.");return;}
    const scheduled=status.request?.scheduled_for?new Date(status.request.scheduled_for).toLocaleString():"the scheduled date";
    if(!confirm("Cancel the scheduled account deletion for "+scheduled+" and keep your account?"))return;
    await api("/api/me/deletion",{method:"DELETE"});
    const deleteButton=document.querySelector('button[onclick="deleteAccount()"]');
    if(deleteButton){deleteButton.querySelector("b").textContent="Delete account";deleteButton.querySelector("small").textContent="No deletion is scheduled. You can request it again anytime.";}
    toast("Account deletion cancelled. Your account is safe.");
  }catch(error){toast(error.message);}
}

async function deleteAccount() {
  const button=document.querySelector('button[onclick="deleteAccount()"]');
  try{
    const status=await api("/api/me/deletion");
    if(status.pending){
      const scheduled=status.request?.scheduled_for?new Date(status.request.scheduled_for).toLocaleString():"in three days";
      if(button){button.querySelector("b").textContent="Cancel account deletion";button.querySelector("small").textContent="Scheduled for "+scheduled+". Tap to cancel.";}
      if(!confirm("Your account is scheduled for permanent deletion on "+scheduled+". Cancel this request and keep your account?"))return;
      await api("/api/me/deletion",{method:"DELETE"});
      if(button){button.querySelector("b").textContent="Delete account";button.querySelector("small").textContent="No deletion is scheduled. You can request it again anytime.";}
      toast("Account deletion cancelled. Your account is safe.");
      return;
    }
    if(!confirm("Schedule your account for permanent deletion after 3 days? You can cancel anytime before then. Your account will not be deleted immediately."))return;
    const result=await api("/api/me",{method:"DELETE"});
    if(button){button.querySelector("b").textContent="Cancel account deletion";button.querySelector("small").textContent="Scheduled for "+new Date(result.scheduledFor).toLocaleString()+". Tap to cancel.";}
    toast("Account deletion scheduled for 3 days from now. You can cancel it anytime.");
  }catch(error){toast(error.message);}
}

/* ---------------- MODERATION ---------------- */

async function moderate(id) {
  try{
    // Always read the current profile state before building the action buttons.
    const d=await api(`/api/users/${encodeURIComponent(id)}/profile`),target=d.user||{};
    const now=Date.now(),expiry=value=>{
      if(value==null||value==="")return 0;
      const n=Number(value);
      if(Number.isFinite(n)&&n>0)return n<1e12?n*1000:n;
      const parsed=Date.parse(value);
      return Number.isFinite(parsed)?parsed:0;
    };
    const activeMute=expiry(target.mutedUntil)>now;
    const activeKick=expiry(target.kickedUntil)>now;
    const activeBan=target.banned===true||target.banned==="true"||target.banned===1;
    const actions=[
      ["WARN","Warn"],
      [activeMute?"UNMUTE":"MUTE",activeMute?"Unmute":"Mute"],
      [activeKick?"REVOKE_KICK":"KICK",activeKick?"Unkick":"Kick"],
      [activeBan?"REVOKE_BAN":"BAN",activeBan?"Unban":"Ban"]
    ].map(([action,label])=>`<button type="button" class="quick-user-row" data-mod-action="${action}"><b>${label}</b><i>›</i></button>`).join("");
    showCompactActionPanel(userActionPanelHeading(target,"Moderate user")+actions);
    document.querySelector("#mcCompactActionPanel")?.querySelectorAll("[data-mod-action]").forEach(button=>button.addEventListener("click",()=>{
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
function openModerationAction(id,target,action,onComplete=null){
  const username=esc(target?.username||"user");
  const titles={WARN:"Issue Warning",MUTE:"Mute User",KICK:"Kick User",BAN:"Ban User"};
  const durations={MUTE:[1,2,5,10,15],KICK:[2,5,15,30,60,180,300,1440]};
  const labels={1:"1 minute",2:"2 minutes",5:"5 minutes",10:"10 minutes",15:"15 minutes",30:"30 minutes",60:"1 hour",180:"3 hours",300:"5 hours",1440:"1 day"};
  const durationLabel=action==="MUTE"?"Mute duration":"Kick duration";
  const durationField=action==="MUTE"||action==="KICK"?`<label>${durationLabel}<select id="modMinutes" class="mc-mod-duration" required><option value="">Select duration</option>${durations[action].map(minutes=>`<option value="${minutes}">${labels[minutes]}</option>`).join("")}</select></label>`:"";
  const reasonLabel=action==="WARN"?"Warning message":"Reason"+(action==="BAN"?"":" (optional)");
  const placeholder=action==="WARN"?"Enter warning reason...":action==="MUTE"?"Reason for mute...":action==="KICK"?"Reason for kicking...":"Reason for ban...";
  const reasonRequired=action==="WARN"||action==="BAN";
  showCompactActionPanel(`<h2>${titles[action]} · @${username}</h2>${durationField}<label>${reasonLabel}<textarea id="modReason" maxlength="240" rows="3" placeholder="${placeholder}" ${reasonRequired?"required":""}></textarea></label><div class="mc-moderation-form-actions"><button type="button" class="mini" id="modCancel">Cancel</button><button type="button" class="primary" id="modConfirm">${action==="WARN"?"Issue Warning":action==="MUTE"?"Mute":action==="KICK"?"Kick User":"Confirm Ban"}</button></div>`);
  mcGetById("modCancel")?.addEventListener("click",()=>{if(onComplete)onComplete();else moderate(id);});
  mcGetById("modConfirm")?.addEventListener("click",async()=>{
    const reason=mcGetById("modReason")?.value.trim()||"";
    const minutes=Number(mcGetById("modMinutes")?.value||0);
    if(reasonRequired&&!reason){toast("Please enter a reason.");return;}
    if(durationField&&!minutes){toast("Please select a duration.");return;}
    await doModerate(id,action,reason,minutes,onComplete);
  });
}
async function doModerate(id,action,reason="",minutes=0,onComplete=null){
  try{
    await api(`/api/moderation/${action.toLowerCase()}`,{method:"POST",body:JSON.stringify({userId:id,reason,minutes})});
    toast(action==="WARN"?"Warning issued.":action==="MUTE"?"User muted.":action==="KICK"?"User kicked.":"User banned.");
    // Refresh the originating editor in place so its action label flips immediately.
    if(onComplete)await onComplete();
    else if(action==="MUTE"||action==="KICK"||action==="BAN")await moderate(id);
    else closeCompactActionPanel();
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
  }else if(action==="ROOM_RANK_CHANGE"){
    sentence=name(actor)+" has changed "+name(target)+"'s room rank";
    detail={"Room":pick("roomName")||"Not recorded","Previous room rank":pick("previousRole")||"USER","New room rank":pick("newRole","role")||"Not recorded","Room ID":pick("roomId")||"Not recorded"};
  }else if(/RANK_CHANGE/.test(action)){
    sentence=name(actor)+" has changed rank of "+name(target)+" to "+String(newRank||"Unknown").replaceAll("_"," ");
    detail={"Previous rank":oldRank||"Not recorded","New rank":newRank||"Not recorded"};
  }else if(action==="PROFILE_EDIT"){
    sentence=name(actor)+" has edited the profile of "+name(target);
    const changes=Array.isArray(meta.changes)?meta.changes:[];
    if(changes.length)detail=Object.fromEntries(changes.map(change=>[String(change.field||"Field"),"Before: "+String(change.before??"")+" · After: "+String(change.after??"")]));
    else if(oldName||newName)detail={"Previous username":oldName||"Not recorded","New username":newName||target};
  }else if(action==="RESTRICTED_USERNAME_ATTEMPT"){
    sentence=name(target)+" attempted to use a restricted "+String(pick("field")||"username");
    detail={"Attempted value":pick("attemptedUsername"),"Matched restriction":pick("matchedRule")};
  }else if(action==="LINK_FILTER_BLOCK"){
    sentence=name(target)+" attempted to share a restricted link";
    detail={"Attempted link":pick("attemptedLink")||"Not recorded","Matched rule":pick("matchedRule")||"Not recorded","Mute":pick("muted")?"2 minutes":"Not applied","Original message":pick("originalMessage")||"Not recorded","Source":pick("source")||"Not recorded"};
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
  else if(action==="ACCOUNT_PROFILE_MODIFY"){sentence=name(actor)+" has edited profile of "+name(target);detail=pick("fields")?{"Edited fields":pick("fields")}:null;}
  else if(action==="ACCOUNT_DELETION_REQUEST"){
    sentence=name(target)+" has set their account for deletion";
    detail={"Permanent deletion":"Scheduled after 3 days","Status":"Pending cancellation window","Scheduled for":pick("scheduledFor")||"3 days after request"};
  }else if(action==="ACCOUNT_DELETION_CANCEL"){
    sentence=name(target)+" has cancelled their scheduled account deletion";
  }else if(/STAFF_ACCOUNT_DELETE|ACCOUNT_DELETE/.test(action))sentence=name(actor)+" has deleted account "+name(target);
  else if(action==="ROOM_CLEAR"){sentence=name(actor)+" has cleared messages in room "+name(target);detail={"Messages removed":pick("removed")||"Not recorded","Messages archived for evidence":pick("archivedMessageCount")||"Not recorded","Archived evidence ID":pick("evidenceId")||"Not recorded","Pinned messages preserved":pick("pinnedMessagesPreserved")===true?"Yes":"No","Room ID":pick("roomId")||"Not recorded"};}
  else if(action==="ROOM_STAFF_ACTION"){
    const roomName=pick("roomName","room")||"Not recorded",moderationAction=String(pick("action")||"STAFF ACTION").toUpperCase();
    sentence=name(actor)+" has "+({MUTE:"muted",KICK:"kicked",BLOCK:"blocked",UNBLOCK:"unblocked"}[moderationAction]||"performed "+moderationAction.toLowerCase()+" on")+" "+name(target)+" in "+roomName;
    detail={"Room":roomName,"Action":moderationAction,"Reason":pick("reason")||"Not recorded","Duration":pick("durationMinutes")?String(pick("durationMinutes"))+" minutes":(moderationAction==="KICK"?"1 minute":moderationAction==="BLOCK"?"Until unblocked":"Not applicable"),"Previous block":pick("previouslyBlocked")===true?"Yes":"No","Previous mute":pick("previouslyMuted")===true?"Yes":"No","Previous kick":pick("previouslyKicked")===true?"Yes":"No","Room ID":pick("roomId")||"Not recorded"};
  }
  else if(action==="ROOM_EDIT"){
    sentence=name(actor)+" has updated room settings for "+name(pick("roomName")||target);
    const changes=pick("changes")&&typeof pick("changes")==="object"?pick("changes"):{};
    detail={"Room":pick("roomName")||target,"Room ID":pick("roomId")||"Not recorded"};
    Object.entries(changes).forEach(([field,value])=>{
      if(value&&typeof value==="object"&&("from" in value||"to" in value)){
        detail[field.replace(/([A-Z])/g," $1")]= "Before: "+String(value.from??"—")+" · After: "+String(value.to??"—");
      }else if(value!==undefined)detail[field]=value;
    });
    if(!Object.keys(changes).length)detail["Changes"]="No effective settings changed";
  }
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
  const detailHtml=detailHtmlOverride||(detail?(typeof detail==="object"&&(detail.url||detail.mediaUrl)?auditMediaPreview(detail,"Attachment"):formatAuditDetail(detail)):"")||'<div class="audit-detail-empty">No additional evidence was recorded for this action.</div>';
  const when=x.time?fmt(x.time):"";
  const evidenceId=String(x.id||"");
  return '<article class="system-audit-row"><div class="audit-row-header"><div class="audit-row-main"><div class="audit-sentence">'+esc(sentence)+'</div><time class="audit-source">'+esc(when)+'</time></div>'+
    (canFeature("audit_log_delete")?'<button type="button" class="audit-delete-button" data-delete-audit="'+esc(evidenceId)+'" aria-label="Delete this audit entry" title="Delete this log">×</button>':'')+
    '</div><button type="button" class="audit-evidence-toggle" data-toggle-audit-evidence aria-expanded="false">Evidence ▾</button><div class="audit-evidence-content" hidden>'+detailHtml+'</div></article>';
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
  const reviewerRank=rankSystem.normalize(state.user?.rank);
  const canDeleteApplications=canFeature("delete_staff_applications");
  const applicationGrantRanks=reviewerRank==="OWNER"||reviewerRank==="ELITE"
    ? ["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER"]
    : reviewerRank==="COOWNER"
      ? ["MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN"]
      : reviewerRank==="GUARDIAN"
        ? ["MOD"]
        : ["MOD","ADMIN","SUPER_ADMIN","ELITE","COOWNER"];
  if(appList)appList.innerHTML=appRows.map(x=>`<div class="staff-application-row"><div class="staff-application-user"><div class="staff-application-avatar">${esc((x.displayName||x.username||'?').slice(0,1).toUpperCase())}</div><div><b>${esc(x.displayName||x.username)}</b><div class="muted">@${esc(x.username)} · ${esc(x.requestedRank.replace(/_/g,' '))}</div><small class="staff-application-status-text">${esc(x.status)} · ${fmt(x.createdAt)}</small></div></div><div class="toolbar"><button class="mini primary" type="button" data-staff-app-form="${esc(x.id)}">Form</button>${canDeleteApplications?`<button class="mini danger" type="button" data-staff-app-delete="${esc(x.id)}" title="Permanently delete this application">Delete</button>`:""}</div></div>`).join('')||'<p class="muted">No staff applications yet.</p>';
  appList?.querySelectorAll('[data-staff-app-delete]').forEach(btn=>btn.onclick=async()=>{
    if(!canFeature("delete_staff_applications")){toast("Deleting staff applications has not been granted to your rank.");return;}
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
    ${x.status==='PENDING'?'<label>Rank to grant<select id="staffAppGrantRank">'+applicationGrantRanks.map(rank=>'<option value="'+rank+'">'+rankSystem.label(rank)+'</option>').join('')+'</select></label><div class="toolbar staff-application-review-actions"><button class="mini danger" id="staffAppReject">Reject</button><button class="primary" id="staffAppGrant">Grant Rank</button></div><p id="staffAppReviewMessage" class="muted"></p>':'<p class="muted">This application has already been reviewed.</p>'}
    </div>`);
    mcGetById('staffAppReject')?.addEventListener('click',async()=>{const b=mcGetById('staffAppReject');b.disabled=true;try{await api('/api/staff/applications/'+encodeURIComponent(x.id)+'/reject',{method:'POST'});closeModal();toast('Application rejected.');await loadStaff();}catch(e){mcGetById('staffAppReviewMessage').textContent=e.message;b.disabled=false;}});
    mcGetById('staffAppGrant')?.addEventListener('click',async()=>{const b=mcGetById('staffAppGrant');b.disabled=true;try{await api('/api/staff/applications/'+encodeURIComponent(x.id)+'/grant',{method:'POST',body:JSON.stringify({rank:mcGetById('staffAppGrantRank').value})});closeModal();toast('Rank granted and application approved.');await loadStaff();}catch(e){mcGetById('staffAppReviewMessage').textContent=e.message;b.disabled=false;}});
  });
  }catch(e){const list=mcGetById('staffApplicationsList');if(list)list.innerHTML='<p class="muted">'+esc(e.message||'Could not load applications.')+'</p>';}
}

async function renewSiteContent(){
  const details="This permanently deletes:\\n• All room messages and private messages\\n• Cleared-room message archives\\n• All reports (open, resolved, dismissed, and archived)\\n• Uploaded media attached to those deleted messages/posts\\n• Wall-report history entries\\n\\nIt preserves accounts, profile/avatar media, ranks, gold/diamonds, settings, rules, filter words, staff records, audit logs, friends lists.";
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
  const categories=[
    {id:"word",label:"Filter Words",prefix:"",placeholder:"Enter a word to censor",help:"Matching messages are censored and may trigger the existing automatic mute settings."},
    {id:"report",label:"Reporting Words",prefix:"R:",placeholder:"Enter a word to report",help:"Matching messages remain visible and create an automatic staff report."},
    {id:"link",label:"Link Restrictions",prefix:"L:",placeholder:"Enter a domain, URL fragment or link keyword",help:"Only matching URLs are blocked. The sender sees a removal placeholder; staff moderation history retains the original message and URL."},
    {id:"username",label:"Username Restrictions",prefix:"U:",placeholder:"Enter an exact username or display name",help:"Blocks exact normalized username and display-name matches. Reserved MC, staff, system and bot names are preloaded."},
    {id:"picture",label:"Picture Restrictions",prefix:"P:",placeholder:"Enter text to detect in uploaded media",help:"OCR checks uploaded images for matching text."},
    {id:"email",label:"Email Restrictions",prefix:"E:",placeholder:"Enter an email word or pattern",help:"Prevents registration with an email address containing this pattern."},
    {id:"system",label:"System Action",prefix:"sa:",placeholder:"Trigger word or phrase",help:"Automatically applies a moderation action when a message contains this trigger."}
  ];
  let words=[],active="word",search="";
  const categoryFor=word=>{
    const value=String(word||"");
    if(/^r\s*:/i.test(value))return "report";
    if(/^l\s*:/i.test(value))return "link";
    if(/^u\s*:/i.test(value))return "username";
    if(/^p\s*:/i.test(value))return "picture";
    if(/^e\s*:/i.test(value))return "email";
    if(/^sa\s*:/i.test(value))return "system";
    return "word";
  };
  const render=()=>{
    if(active==="system"){
      const rules=words.filter(item=>categoryFor(item.word)==="system"&&String(item.word||"").toLowerCase().includes(search.toLowerCase())).map(item=>{let rule={};try{rule=JSON.parse(String(item.word).replace(/^sa\s*:\s*/i,""));}catch{rule={trigger:String(item.word).replace(/^sa\s*:\s*/i,""),action:"WARN",reason:""};}return {...item,rule};});
      const tabs=categories.map(item=>'<button type="button" class="mini '+(item.id===active?'primary':'')+'" data-filter-tab="'+item.id+'">'+esc(item.label)+'</button>').join("");
      host.innerHTML='<div class="filter-management-tabs" style="display:flex;gap:6px;overflow-x:auto;white-space:nowrap;padding:4px 2px 9px">'+tabs+'</div>'+
      '<section style="display:grid;gap:8px;min-width:0">'+
      '<div class="toolbar" style="display:grid;grid-template-columns:1fr;gap:7px;min-width:0"><div style="display:flex;align-items:center;gap:8px;min-width:0"><b style="padding:8px 10px;border-radius:9px;background:var(--panel-2,rgba(127,127,127,.15))">sa:</b><input id="saTrigger" maxlength="180" placeholder="Trigger word or phrase" style="width:100%;min-width:0;box-sizing:border-box;flex:1"></div>></div>'+
      '<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0"><select id="saAction" style="width:100%;min-width:0;box-sizing:border-box"><option value="MUTE">Mute user</option><option value="KICK">Kick user</option><option value="WARN">Warn user</option><option value="BAN">Ban user</option></select><select id="saDuration" style="width:100%;min-width:0;box-sizing:border-box"><option value="1">1 minute</option><option value="2">2 minutes</option><option value="5">5 minutes</option><option value="10" selected>10 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 hour</option><option value="180">3 hours</option><option value="1440">24 hours</option><option value="10080">7 days</option></select></div>'+
      '<input id="saReason" maxlength="300" placeholder="Reason for automatic action" style="width:100%;min-width:0;box-sizing:border-box">'+
      '<div class="toolbar" style="justify-content:flex-end"><button type="button" class="mini primary" id="staffAddSystemAction">＋ Add rule</button></div>'+
      '<small class="muted">Duration is used only for Mute and Kick.</small>'+
      '<div class="toolbar" style="justify-content:space-between"><b>Configured rules</b><input id="staffFilterSearch" type="search" placeholder="Search…" value="'+esc(search)+'" style="max-width:150px"></div>'+
      '<div style="display:grid;gap:6px">'+(rules.map(item=>'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border,rgba(127,127,127,.25));border-radius:10px;background:var(--panel-2,rgba(127,127,127,.08))"><span style="min-width:0"><code>sa:'+esc(item.rule.trigger||"")+'</code><small class="muted" style="display:block">'+esc(item.rule.action||"WARN")+(["MUTE","KICK"].includes(item.rule.action)?' · '+Number(item.rule.minutes||1)+' min':'')+' · '+esc(item.rule.reason||"No reason")+'</small></span><button type="button" class="mini danger" data-staff-filter-delete="'+esc(item.word)+'">×</button></div>').join("")||'<small class="muted">No system actions configured.</small>')+'</div>'+
      '</section>';
      host.querySelectorAll("[data-filter-tab]").forEach(button=>button.addEventListener("click",()=>{active=button.dataset.filterTab;search="";render();}));
      mcGetById("saAction")?.addEventListener("change",event=>{const duration=mcGetById("saDuration");if(duration)duration.hidden=!["MUTE","KICK"].includes(event.target.value);});
      mcGetById("staffFilterSearch")?.addEventListener("input",event=>{search=event.target.value;render();const input=mcGetById("staffFilterSearch");input?.focus();input?.setSelectionRange(search.length,search.length);});
      mcGetById("staffAddSystemAction")?.addEventListener("click",async()=>{
        const trigger=String(mcGetById("saTrigger")?.value||"").trim(),action=mcGetById("saAction")?.value||"WARN",reason=String(mcGetById("saReason")?.value||"").trim(),minutes=Number(mcGetById("saDuration")?.value||10);
        if(!trigger||!reason){toast(!trigger?"Enter a trigger word or phrase.":"Enter a reason.");return;}
        try{await api("/api/filter-words/bulk",{method:"POST",body:JSON.stringify({text:"sa:"+JSON.stringify({trigger,action,minutes:["MUTE","KICK"].includes(action)?minutes:null,reason})})});toast("System Action rule added.");search="";await refresh();}
        catch(error){toast(error.message||"Could not add System Action.");}
      });
      host.querySelectorAll("[data-staff-filter-delete]").forEach(button=>button.addEventListener("click",async()=>{if(!confirm("Remove this System Action rule?"))return;try{await api("/api/filter-words/bulk",{method:"DELETE",body:JSON.stringify({words:[button.dataset.staffFilterDelete]})});await refresh();}catch(error){toast(error.message||"Could not remove rule.");}}));
      return;
    }
    const selected=categories.find(item=>item.id===active)||categories[0];
    const shown=words.filter(item=>categoryFor(item.word)===active&&String(item.word||"").toLowerCase().includes(search.toLowerCase()));
    const tabs=categories.map(item=>'<button type="button" class="mini '+(item.id===active?'primary':'')+'" data-filter-tab="'+item.id+'" aria-selected="'+(item.id===active?'true':'false')+'">'+esc(item.label)+'</button>').join("");
    host.innerHTML=
      '<div class="filter-management-tabs" role="tablist" aria-label="Filter categories" style="display:flex;gap:8px;overflow-x:auto;white-space:nowrap;padding:4px 2px 10px;scrollbar-width:thin;-webkit-overflow-scrolling:touch">'+tabs+'</div>'+
      '<section class="filter-management-panel" role="tabpanel" style="min-width:0">'+
        '<h3 style="margin:8px 0 4px">'+esc(selected.label)+'</h3>'+
        '<p class="muted" style="margin:0 0 12px">'+esc(selected.help)+'</p>'+
        '<div style="display:grid;gap:7px"><textarea id="staffFilterEntryInput" rows="3" maxlength="12000" placeholder="Add one entry per line" style="width:100%;box-sizing:border-box"></textarea><div class="toolbar" style="justify-content:space-between"><small class="muted">One entry per line; '+esc(selected.prefix||"No prefix")+' added automatically</small><button type="button" class="mini primary" id="staffAddFilterEntry">＋ Add entries</button></div></div>'+
        '<div class="toolbar" style="justify-content:space-between;margin-top:12px"><span class="muted">Entries: '+shown.length+'</span><input id="staffFilterSearch" type="search" placeholder="Search this tab…" value="'+esc(search)+'" style="max-width:220px"></div>'+
        '<div class="toolbar" style="display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:12px"><button type="button" class="mini danger" id="staffFilterDeleteSelected" disabled>Delete selected (0)</button><label style="display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;margin:0"><input type="checkbox" id="staffFilterSelectAll" style="margin:0;flex:0 0 auto"> Select all</label></div>'+
        '<div class="filter-management-entry-list" style="display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:8px">'+
          (shown.map(item=>'<div class="filter-management-row" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border,rgba(127,127,127,.25));border-radius:10px;background:var(--panel-2,rgba(127,127,127,.08));min-width:0;min-height:0;box-sizing:border-box"><span style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;flex-direction:row"><input type="checkbox" data-staff-filter-select="'+esc(item.word)+'" style="display:inline-block;width:16px;height:16px;margin:0;flex:0 0 16px;align-self:center"><span style="display:block;min-width:0;flex:1;line-height:1.25;overflow-wrap:anywhere;white-space:normal"><code>'+esc(item.word)+'</code></span></span></div>').join("")||'<p class="muted">No entries in this category yet.</p>')+        '</div></section>';
    host.querySelectorAll("[data-filter-tab]").forEach(button=>button.addEventListener("click",()=>{
      active=button.dataset.filterTab;search="";render();
    }));
    mcGetById("staffFilterSearch")?.addEventListener("input",event=>{search=event.target.value;const position=event.target.selectionStart;render();const next=mcGetById("staffFilterSearch");next?.focus();next?.setSelectionRange(position,position);});
    mcGetById("staffAddFilterEntry")?.addEventListener("click",async()=>{
      const input=mcGetById("staffFilterEntryInput");
      const entries=[...new Set(String(input?.value||"").split(/\r?\n/).map(value=>value.trim()).filter(Boolean).map(value=>{
        if(selected.prefix&&value.toLowerCase().startsWith(selected.prefix.toLowerCase()))value=value.slice(selected.prefix.length).trim();
        else if(!selected.prefix)value=value.replace(/^(?:r|l|u|p|e)\\s*:\\s*/i,"").trim();
        return value?selected.prefix+value:"";
      }).filter(Boolean))];
      if(!entries.length){toast("Enter at least one entry, one per line.");input?.focus();return;}
      try{
        const result=await api("/api/filter-words/bulk",{method:"POST",body:JSON.stringify({text:entries.join("\n")})});
        await refresh();
        const persisted=new Set(words.map(item=>String(item.word||"").trim().toLowerCase()));
        const missing=entries.filter(entry=>!persisted.has(entry.toLowerCase()));
        if(missing.length){
          toast("The server did not show "+missing.length+" saved entr"+(missing.length===1?"y":"ies")+" after refreshing. Please retry.");
          console.error("[FILTER_WORDS] Entries missing after save verification:",missing);
          return;
        }
        const added=Number(result.added)||0,existing=Number(result.existing)||0;
        toast(added+" new entr"+(added===1?"y":"ies")+" saved"+(existing?" · "+existing+" already existed":"")+".");
        search="";
        render();
      }catch(error){toast(error.message||"Could not add these entries.");}
    });
    const updateSelected=()=>{const count=host.querySelectorAll("[data-staff-filter-select]:checked").length;const button=mcGetById("staffFilterDeleteSelected");if(button){button.disabled=!count;button.textContent="Delete selected ("+count+")";}};
    host.querySelectorAll("[data-staff-filter-select]").forEach(input=>input.addEventListener("change",updateSelected));
    mcGetById("staffFilterSelectAll")?.addEventListener("change",event=>{host.querySelectorAll("[data-staff-filter-select]").forEach(input=>input.checked=event.target.checked);updateSelected();});
    mcGetById("staffFilterDeleteSelected")?.addEventListener("click",async()=>{
      const words=[...host.querySelectorAll("[data-staff-filter-select]:checked")].map(input=>input.dataset.staffFilterSelect);
      if(!words.length)return;if(!confirm("Remove "+words.length+" selected entries?"))return;
      try{const result=await api("/api/filter-words/bulk",{method:"DELETE",body:JSON.stringify({words})});toast((result.removed||words.length)+" entries removed.");await refresh();}
      catch(error){toast(error.message||"Could not remove selected entries.");}
    });
  };
  const refresh=async()=>{
    try{const data=await api("/api/filter-words");words=Array.isArray(data.words)?data.words:[];render();}
    catch(error){host.innerHTML='<p class="muted">'+esc(error.message||"Could not load filter management.")+'</p>';}
  };
  await refresh();
}
let mcStaffSpaceLoadPromise = null;
function ensureStaffPanelsLoaded(){
  if(typeof window.loadStaffPanels==="function")return Promise.resolve();
  if(!mcStaffSpaceLoadPromise){
    mcStaffSpaceLoadPromise=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="/staff-space.js?v=rank-headings-cachefix-20261228-5";
      script.onload=()=>typeof window.loadStaffPanels==="function"
        ?resolve()
        :reject(new Error("Staff tools did not initialize. Please refresh and try again."));
      script.onerror=()=>reject(new Error("Staff tools could not be loaded. Please refresh and try again."));
      document.head.appendChild(script);
    }).catch(error=>{mcStaffSpaceLoadPromise=null;throw error;});
  }
  return mcStaffSpaceLoadPromise;
}
async function loadStaff(){
  const root=mcGetById("staff");
  try{
    await ensureStaffPanelsLoaded();
    return await window.loadStaffPanels();
  }catch(error){
    const message=esc(error?.message||"Could not load the staff tools.");
    if(root)root.innerHTML='<section class="card" role="alert"><h3>staff tools could not load</h3><p class="error">'+message+'</p><button class="mini primary" type="button" id="retryStaffSpaceBundle">↻ Retry</button></section>';
    mcGetById("retryStaffSpaceBundle")?.addEventListener("click",()=>loadStaff());
    toast(error?.message||"Could not load the staff tools.");
  }
}

async function loadDeveloperNetworkSecurity(query='',populatePolicy=false){
  const root=mcGetById('developerNetworkConsole');
  if(!root||rankSystem.normalize(state.user?.rank)!=='DEVELOPER'||String(state.user?.username||'').toLowerCase()!=='maleficent')return;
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
  results.innerHTML='<p class="muted">Loading permitted IP history and network details…</p>';
  try{
    const d=await api('/api/staff/ip-inspection?q='+encodeURIComponent(query));
    const rows=d.records||[],matches=d.sameIpAccounts||[],fields=new Set(d.accessFields||[]);
    if(!rows.length){results.innerHTML='<p class="muted">No accounts matched that search, or your rank cannot inspect those accounts.</p>';return;}
    const columns=[
      ['Account',r=>'<b>@'+esc(r.username||'Unknown')+'</b>'],
      ['Email',r=>esc(r.email||'Not available')],
      ['Registered',r=>esc(r.registered_at?fmt(new Date(r.registered_at).getTime()):'Unknown')],
      ['IP address',r=>'<code>'+esc(r.ip_address||'Unavailable')+'</code>'],
      ['Approx. location',r=>esc([r.network?.city,r.network?.region,r.network?.country].filter(Boolean).join(', ')||'Unavailable')],
      ['ISP / network',r=>esc([r.network?.networkProvider,r.network?.organization,r.network?.asn,r.network?.networkType].filter(Boolean).join(' · ')||'Unavailable')],
      ['Technical details',r=>esc([r.network?.timezone?'TZ: '+r.network.timezone:'',r.network?.coordinates?'Approx. coordinates: '+r.network.coordinates:'',r.network?.hostname?'Host: '+r.network.hostname:'',r.network?.postalCode?'Postal code: '+r.network.postalCode:''].filter(Boolean).join(' · ')||'Unavailable')],
      ['Lookup status',r=>esc([r.network?.lookupStatus,r.network?.lookupSource].filter(Boolean).join(' · ')||'Unavailable')],
      ['Event / time',r=>esc([r.event_type,r.recorded_at?fmt(new Date(r.recorded_at).getTime()):''].filter(Boolean).join(' · ')||'No event recorded')],
      ['Browser / device',r=>'<span class="ip-user-agent">'+esc(r.user_agent||'Unavailable')+'</span>'],
      ['Login status',r=>esc(r.login_status||'Unknown')]
    ];
    const enabled=columns.filter(([label])=>label==='Account'||
      label==='Email'&&fields.has('email')||
      label==='Registered'&&fields.has('registration_details')||
      label==='IP address'&&fields.has('ip_address')||
      label==='Approx. location'&&fields.has('location')||
      label==='ISP / network'&&fields.has('network')||
      label==='Technical details'&&fields.has('network_technical')||
      label==='Lookup status'&&fields.has('lookup_status')||
      label==='Event / time'&&fields.has('event_history')||
      label==='Browser / device'&&fields.has('device_details')||
      label==='Login status'&&fields.has('login_status'));
    const table=(items,cols)=>'<div class="ip-inspection-table-wrap"><table class="ip-inspection-table"><thead><tr>'+cols.map(([label])=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+items.map(r=>'<tr>'+cols.map(([,render])=>'<td>'+render(r)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    let html=table(rows,enabled);
    if(fields.has('similar_accounts')){
      const matchCols=[
        ['Account',r=>'<b>@'+esc(r.username||'Unknown')+'</b>'],
        ...(fields.has('email')?[['Email',r=>esc(r.email||'Not available')]]:[]),
        ...(fields.has('ip_address')?[['Matching IP',r=>'<code>'+esc(r.ip_address||'Unavailable')+'</code>']]:[]),
        ...(fields.has('location')?[['Approx. location',r=>esc([r.network?.city,r.network?.region,r.network?.country].filter(Boolean).join(', ')||'Unavailable')]]:[]),
        ...(fields.has('network')?[['ISP / ASN',r=>esc([r.network?.networkProvider,r.network?.asn,r.network?.organization].filter(Boolean).join(' · ')||'Unavailable')]]:[]),
        ...(fields.has('event_history')?[['Event / time',r=>esc([r.event_type,r.recorded_at?fmt(new Date(r.recorded_at).getTime()):''].filter(Boolean).join(' · ')||'Unknown')]]:[])
      ];
      html+='<section class="about-card" style="margin-top:16px"><h3>🔗 Accounts with matching IP addresses ('+matches.length+')</h3><p class="muted">A shared IP can result from shared Wi-Fi, schools, workplaces, mobile carriers or VPNs; it does not prove common ownership.</p>'+(matches.length?table(matches,matchCols):'<p class="muted">No other accounts with matching recorded public IP addresses were found.</p>')+'</section>';
    }
    if(fields.has('vpn_accounts')){
      const vpn=d.vpnAccounts||[];
      html+='<section class="about-card" style="margin-top:16px"><h3>🛡️ VPN / proxy signals ('+vpn.length+')</h3><p class="muted">Detection is approximate and can produce false positives or miss some VPNs.</p>'+(vpn.length?'<div class="stack">'+vpn.map(u=>'<div class="profile-info-row"><b>@'+esc(u.username||'Unknown')+'</b><span>'+esc([u.networkProvider,u.country,(u.signals||[]).join(', ')||u.method].filter(Boolean).join(' · '))+'</span></div>').join('')+'</div>':'<p class="muted">No VPN/proxy signals were detected in the loaded records.</p>')+'</section>';
    }
    results.innerHTML=html+'<p class="muted">'+esc(d.geolocationNote||'IP location is approximate and may be unavailable.')+'</p>';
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
async function openLogManagement(){
 if(!canFeature("manage_log_management")){toast("Log Management has not been granted to your rank.");return;}
 try{
  const data=await api("/api/staff/log-management"),ranks=data.ranks||[],visibility=data.visibility||{};
  const labels={account_registrations:"New account registrations",authentication_events:"Login and logout events",account_changes:"Account changes and deletions",rank_changes:"Rank changes",feature_permissions:"Feature-grant changes",message_activity:"Messages sent and chat activity",message_edits:"Edited messages",deleted_messages:"Deleted messages",private_messages:"Private-message activity",private_message_inspections:"Private-message inspections",file_uploads:"File uploads and attachments",profile_changes:"Profile changes",gold_transactions:"Gold transactions",diamond_transactions:"Diamond transactions",moderation_actions:"Moderation actions",reports:"Reports",room_changes:"Room changes",site_settings:"Site and security settings",staff_inspections:"Staff inspections",security_events:"IP and network security events",staff_actions:"Other staff actions"};
  const options='<option value="OFF">Hidden from all ranks</option>'+ranks.map(rank=>'<option value="'+esc(rank)+'">'+esc(rank.replaceAll("_"," "))+'+</option>').join("");
  const rows=(data.keys||[]).map(key=>'<label class="mc-feature-grant-row"><span>'+esc(labels[key]||key)+'</span><select data-log-min="'+esc(key)+'">'+options+'</select></label>').join("");
  modal('<section class="mc-feature-grants"><h2>⚙️ Log Management</h2><p class="muted">Choose the minimum rank allowed to see each log category. That rank and higher ranks can see it. Off hides the category from everyone.</p>'+rows+'<div class="toolbar"><button type="button" class="primary" id="saveLogManagement">Save log access</button></div></section>');
  (data.keys||[]).forEach(key=>{const select=mcGetById("modalBody")?.querySelector('[data-log-min="'+key+'"]');if(select)select.value=visibility[key]?.enabled===false?"OFF":(visibility[key]?.minimumRank||"ADMIN");});
  mcGetById("saveLogManagement")?.addEventListener("click",async()=>{
   const button=mcGetById("saveLogManagement");button.disabled=true;button.textContent="Saving…";
   const next={};(data.keys||[]).forEach(key=>{const value=mcGetById("modalBody")?.querySelector('[data-log-min="'+key+'"]')?.value||"OFF";next[key]={enabled:value!=="OFF",minimumRank:value==="OFF"?"ADMIN":value};});
   try{await api("/api/staff/log-management",{method:"PUT",body:JSON.stringify({visibility:next})});closeModal();toast("Log visibility settings saved.");if(state.view==="adminLogs")await renderView();}
   catch(error){toast(error.message||"Could not save log settings.");button.disabled=false;button.textContent="Save log access";}
  });
 }catch(error){toast(error.message||"Could not open Log Management.");}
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
    const rows=[...messages].sort((a,b)=>Number(a.time||a.createdAt||a.created_at||0)-Number(b.time||b.createdAt||b.created_at||0)).map(m=>'<article class="private-report-message"><div><b>@'+esc(senderName(m))+'</b><time>'+esc(stamp(m))+'</time></div><p>'+esc(messageText(m))+'</p>'+(m.attachment&&m.attachment.url?'<a href="'+esc(m.attachment.url)+'" target="_blank" rel="noopener">Open attachment</a>':'')+'</article>').join("");
    modal('<section class="mc-report-evidence mc-private-report-evidence"><h2>🔒 Private message evidence</h2><div class="mc-report-evidence-meta mc-private-report-parties"><div><small>Reported by</small><b>@'+esc(report.reporterUsername||"Unknown")+'</b></div><div><small>Reported account</small><b>@'+esc(report.reportedUserUsername||"Unknown")+'</b></div></div><div class="mc-private-report-reason"><small>Reason</small><b>'+esc(report.reason||"No reason supplied")+'</b></div><div class="mc-private-report-transcript">'+(rows||'<p class="muted">No message snapshots were saved with this report.</p>')+'</div></section>');
  }catch(e){toast(e.message||"Could not load private-message evidence.");}
}
async function resolveReport(id) {
  const resolutionNote=prompt("Add a resolution note (optional):","Reviewed by staff.");
  if(resolutionNote===null)return;
  try {
    await api(`/api/staff/reports/${encodeURIComponent(id)}/resolve`,{method:"POST",body:JSON.stringify({status:"RESOLVED",resolutionNote})});
    toast("Report resolved and note saved.");
    if(state.view==="staffTools") await loadStaff();
    const box=mcGetById("reportDropdown");
    if(box&&!box.classList.contains("hidden")) await toggleReportDropdown(true);
    await loadNotifications();
  } catch (error) { toast(error.message); }
}
async function dismissReport(id){if(!confirm("Dismiss this report without taking action against the user?"))return;try{await api(`/api/staff/reports/${encodeURIComponent(id)}/resolve`,{method:"POST",body:JSON.stringify({status:"DISMISSED",resolutionNote:"Dismissed by staff."})});toast("Report dismissed.");if(state.view==="staffTools")await loadStaff();}catch(error){toast(error.message||"Could not dismiss report.");}}
async function assignReport(id){
  const username=prompt("Enter the username of the site staff member to assign this report to (you can include @):");
  if(!username)return;
  try{
    await api(`/api/staff/reports/${encodeURIComponent(id)}/assign`,{method:"POST",body:JSON.stringify({username:username.trim().replace(/^@/,"")})});
    toast("Report assigned.");
    if(state.view==="staffTools")await loadStaff();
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

async function loadAdditionalStaffTools(){
  try{
    await ensureStaffPanelsLoaded();
    return await window.loadAdditionalStaffTools();
  }catch(error){
    const root=mcGetById("owner");
    if(root)root.innerHTML='<section class="card" role="alert"><h3>Additional staff tools tools could not load</h3><p class="error">'+esc(error?.message||"Please try again.")+'</p><button class="mini primary" type="button" id="retryOwnerSpaceBundle">↻ Retry</button></section>';
    mcGetById("retryOwnerSpaceBundle")?.addEventListener("click",()=>loadAdditionalStaffTools());
    toast(error?.message||"Could not load additional staff tools tools.");
  }
}

async function ownerEdit(id, username = "", selectedAccount = null) {
  try {
    // The User Controls row is already hydrated from PostgreSQL and carries
    // the complete editable account record. Use that exact selected record first
    // instead of re-resolving it through a second lookup that can mismatch IDs.
    // Always resolve the selected account from PostgreSQL first. The visible
    // list is paginated and its in-memory row cache can contain an old ID after
    // account migrations; using that cached object first can open the wrong
    // record or report a false "account could not be loaded" error.
    let user=null;
    let lookupError=null;
    const exactId=String(id??"").trim();
    const exactUsername=String(username||selectedAccount?.username||"").trim();
    // If this function is called without a hydrated row, resolve by username
    // first (stable across legacy ID migrations), then by immutable database ID.
    if(!user&&exactUsername) {
      try {
        const result=await api("/api/owner/users?limit=1&username="+encodeURIComponent(exactUsername));
        user=(result.users||[]).find(item=>String(item.username||"").toLowerCase()===exactUsername.toLowerCase())||null;
      } catch(error) { lookupError=error; }
    }
    if(!user&&exactId) {
      try {
        const result=await api("/api/owner/users?limit=1&id="+encodeURIComponent(exactId));
        user=(result.users||[]).find(item=>String(item.id)===exactId)||null;
      } catch(error) { lookupError=lookupError||error; }
    }
    // Last-resort recovery: search the same PostgreSQL-backed list used by the
    // visible User Controls table. This also recovers if a stale row/cache key
    // prevented the selected record from being passed to this dialog.
    if(!user&&(exactUsername||exactId)) {
      try {
        const searchTerm=exactUsername||exactId;
        const result=await api("/api/owner/users?limit=100&q="+encodeURIComponent(searchTerm));
        const rows=Array.isArray(result.users)?result.users:[];
        user=rows.find(item=>(exactUsername&&String(item.username||"").toLowerCase()===exactUsername.toLowerCase())||(exactId&&String(item.id)===exactId))||null;
      } catch(error) { lookupError=lookupError||error; }
    }
    if(!user) throw lookupError||new Error("This account could not be loaded. Refresh User controls and try again.");

    const isPermanentDeveloper=rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"").toLowerCase()==="maleficent";
    const editableRanks=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER"];
    if(isPermanentDeveloper)editableRanks.push("DEVELOPER");
    const selectedRank=rankSystem.normalize(user.rank);
    if(!editableRanks.includes(selectedRank))editableRanks.push(selectedRank);
    const safeId=encodeURIComponent(String(user.id||"").trim());
    if(!safeId)throw new Error("This account has no valid database ID.");
    const canEditRank=canFeature("staff_rank_assignment");
    const canEditGold=canFeature("manage_gold");
    const canEditDiamonds=canFeature("manage_diamonds");
    const canEditProgress=canFeature("manage_xp_level");
    const canDelete=canFeature("delete_accounts")&&user.username!=="Maleficent"&&selectedRank!=="DEVELOPER";

    modal(`
      <h2>Manage @${esc(user.username)}</h2>
      <p class="muted">${user.username==="Maleficent" ? "Permanent Developer account. Its identity and rank are protected." : "Manage this account’s rank, Gold, Diamonds, XP and level."}</p>
      <p class="muted">Birth date: ${esc(user.birthDate||user.birth_date||"—")} · Gender: ${esc(user.gender||"—")}</p>
      ${canEditRank?`<label>Rank<select id="orank" data-original-value="${selectedRank}">${editableRanks.map(r=>`<option value="${r}" ${r===selectedRank?"selected":""}>${r.replaceAll("_"," ")}</option>`).join("")}</select></label>`:""}
      ${canEditGold?`<label>Gold<input id="ogold" type="number" min="0" step="1" data-original-value="${Math.max(0,Number(user.gold)||0)}" value="${Math.max(0,Number(user.gold)||0)}"></label>`:""}
      ${canEditDiamonds?`<label>Diamonds<input id="odiamonds" type="number" min="0" step="1" data-original-value="${Math.max(0,Number(user.diamonds)||0)}" value="${Math.max(0,Number(user.diamonds)||0)}"></label>`:""}
      ${canEditProgress?`<label>XP<input id="oxp" type="number" min="0" step="1" data-original-value="${Math.max(0,Number(user.xp)||0)}" value="${Math.max(0,Number(user.xp)||0)}"></label><label>Level<input id="olevel" type="number" min="1" step="1" data-original-value="${Math.max(1,Number(user.level)||1)}" value="${Math.max(1,Number(user.level)||1)}"></label>`:""}
      ${canEditRank||canEditGold||canEditDiamonds||canEditProgress||canDelete?`<div class="toolbar"><button class="primary" type="button" onclick="saveOwnerUser('${safeId}')">Save changes</button>${canDelete?`<button class="mini danger" type="button" onclick="ownerDelete('${safeId}')">Delete account</button>`:""}</div>`:'<p class="muted">No management actions have been granted to your rank.</p>'}
    `);
  } catch(error) {
    toast(error?.message||"Could not open this account.");
  }
}

async function saveOwnerUser(id) {
  try {
    let changed=false;
    const rankInput=mcGetById("orank");
    if(rankInput&&rankInput.value!==rankInput.dataset.originalValue){
      await api(`/api/owner/user/${id}/rank`,{method:"PATCH",body:JSON.stringify({rank:rankInput.value})});
      changed=true;
    }
    const goldInput=mcGetById("ogold");
    if(goldInput&&String(goldInput.value)!==String(goldInput.dataset.originalValue)){
      await api(`/api/owner/user/${id}/gold`,{method:"PATCH",body:JSON.stringify({amount:goldInput.value})});
      changed=true;
    }
    const diamondsInput=mcGetById("odiamonds");
    if(diamondsInput&&String(diamondsInput.value)!==String(diamondsInput.dataset.originalValue)){
      await api(`/api/owner/user/${id}/diamonds`,{method:"PATCH",body:JSON.stringify({amount:diamondsInput.value})});
      changed=true;
    }
    const xpInput=mcGetById("oxp"),levelInput=mcGetById("olevel");
    if(xpInput&&levelInput&&(String(xpInput.value)!==String(xpInput.dataset.originalValue)||String(levelInput.value)!==String(levelInput.dataset.originalValue))){
      await api(`/api/owner/user/${id}/progress`,{method:"PATCH",body:JSON.stringify({xp:xpInput.value,level:levelInput.value})});
      changed=true;
    }
    if(String(id)===String(state.user?.id)){const refreshed=await api("/api/me");if(refreshed.user){state.user=refreshed.user;updateNav();}}
    closeModal();
    await loadAdditionalStaffTools();
    toast(changed?"User updated.":"No changes to save.");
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

    await loadAdditionalStaffTools();
  } catch (error) {
    toast(error.message);
  }
}

async function inspectDMs(){
  try{
    modal(`<div class="toolbar" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><h2 style="margin:0">Private-message inspection</h2><button class="mini" type="button" aria-label="Close private-message inspection" title="Close" onclick="closeModal()">×</button></div><p class="muted">Restricted to Owner and Developer. Owner can inspect their own conversations and users below Owner. Developer can inspect their own conversations and users below Developer. Equal- and higher-rank accounts are protected.</p><div class="dm-inspection-fields"><div class="dm-inspection-picker"><label for="dmSearch1">Account 1</label><input id="dmSearch1" value="${esc(state.user?.username||'')}" placeholder="Type @ or username" autocomplete="off"><div id="dmSuggestions1" class="ip-inspection-suggestions" hidden></div></div><div class="dm-inspection-picker"><label for="dmSearch2">Account 2 (optional)</label><input id="dmSearch2" placeholder="Optional: second user" autocomplete="off"><div id="dmSuggestions2" class="ip-inspection-suggestions" hidden></div></div><div class="dm-inspection-picker"><label for="dmKeyword">Search message text</label><input id="dmKeyword" type="search" placeholder="Search for a particular word or phrase…" autocomplete="off"></div><button class="primary" id="dmSearchBtn" type="button">Inspect messages</button></div><div id="ownerDmResults" class="stack" aria-live="polite"><p class="muted">Loading your conversations…</p></div>`);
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
      mcGetById('saveBotEdit').onclick=async()=>{try{await api('/api/bots/'+bot.id,{method:'PUT',body:JSON.stringify({name:mcGetById('editBotName').value,avatar:mcGetById('editBotAvatar').value,auto_reply:mcGetById('editBotReply').value,is_active:mcGetById('editBotActive').checked})});closeModal();loadAdditionalStaffTools();toast('Bot updated.')}catch(e){toast(e.message)}};
      mcGetById('deleteBotEdit').onclick=async()=>{if(!confirm('Delete this bot?'))return;try{await api('/api/bots/'+bot.id,{method:'DELETE'});closeModal();loadAdditionalStaffTools();toast('Bot deleted.')}catch(e){toast(e.message)}};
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
      ["/steal username","Try to steal a random amount of Gold or Diamonds. Outcomes include a heist, reverse theft, a bail fee, or a draw."],
      ["/punch username","Playfully punch a user and give them a 2-minute mute with a Bot announcement."],
      ["/ship @username","Show Bot’s compatibility score and glowing percentage bar for you and that user."]
    ]},
    {title:"🛡️ Room controls",items:[
      ["/clear","Clear messages from the current room (subject to your configured rank permission)."]
    ]}
  ];
  const html='<div class="command-guide"><h2>Nico Command Guide</h2><p class="muted">Enter commands in the room message box. Replace example usernames with real usernames. Some commands require a minimum rank set by the site owner.</p>'+groups.map((group,i)=>'<details class="command-guide-group" '+(i===0?'open':'')+'><summary>'+esc(group.title)+'</summary><div class="command-guide-list">'+group.items.map(item=>'<div class="command-guide-item"><code>'+esc(item[0])+'</code><span>'+esc(item[1])+'</span></div>').join('')+'</div></details>').join('')+'<div class="toolbar"><button class="primary" onclick="closeModal()">Got it</button></div></div>';
  modal(html);
}

async function openBotsManagement(){
  try{const d=await api('/api/bots');modal(`<div class="bot-management"><h2>🤖 Bots Management</h2><p class="muted">Create and manage community bots. Active bots can reply when their configured name is mentioned.</p><div class="card"><h3>➕ Add Bot</h3><input id="newBotName" placeholder="Bot name"><input id="newBotAvatar" placeholder="Avatar URL or emoji"><textarea id="newBotReply" placeholder="Automatic reply text"></textarea><button class="primary" id="addBotBtn">Add Bot</button></div><div class="card"><h3>Current bots</h3><div class="stack">${(d.bots||[]).map(b=>`<div class="hub-row"><span>🤖 <b>${esc(b.name)}</b> · ${b.is_active?'Active':'Disabled'}</span><div class="toolbar"><button class="mini" data-bot-edit="${b.id}">Edit</button><button class="mini" data-bot-toggle="${b.id}">${b.is_active?'Disable':'Enable'}</button><button class="mini danger" data-bot-delete="${b.id}">Delete</button></div></div>`).join('')||'<p class="muted">No bots yet.</p>'}</div></div></div>`);mcGetById('addBotBtn').onclick=async()=>{try{const name=mcGetById('newBotName').value.trim();if(!name)throw Error('Bot name required.');await api('/api/bots',{method:'POST',body:JSON.stringify({name,avatar:mcGetById('newBotAvatar').value,auto_reply:mcGetById('newBotReply').value})});openBotsManagement()}catch(e){toast(e.message)}};document.querySelectorAll('[data-bot-edit]').forEach(b=>b.onclick=()=>openBotManagementBot(b.dataset.botEdit));document.querySelectorAll('[data-bot-toggle]').forEach(b=>b.onclick=async()=>{try{await api('/api/bots/'+b.dataset.botToggle+'/toggle',{method:'POST'});openBotsManagement()}catch(e){toast(e.message)}});document.querySelectorAll('[data-bot-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this bot?'))return;try{await api('/api/bots/'+b.dataset.botDelete,{method:'DELETE'});openBotsManagement()}catch(e){toast(e.message)}});}catch(e){toast(e.message)}}

function updateOwnerFilterRanksSummary(){const selected=[...document.querySelectorAll("#ownerFilterRanksDropdown [data-filter-rank].selected")].map(x=>x.textContent.trim());const summary=mcGetById("ownerFilterRanksSummary");if(summary)summary.textContent=selected.length?selected.join(", "):"Select affected ranks";}
document.addEventListener("click",event=>{const option=event.target.closest("#ownerFilterRanksDropdown [data-filter-rank]");if(!option)return;option.classList.toggle("selected");option.setAttribute("aria-pressed",option.classList.contains("selected"));updateOwnerFilterRanksSummary();});
async function saveOwnerSiteState(){
  try{
    await api("/api/settings/save",{method:"POST",body:JSON.stringify({
      gifCost:mcGetById("ownerGifCost")?.value||10,profileLockCost:mcGetById("ownerProfileLockCost")?.value??50,goldPerMinute:mcGetById("ownerGoldPerMinute")?.value||1,goldPerLevel:mcGetById("ownerGoldPerLevel")?.value||0,
      xpPerMessage:mcGetById("ownerXpPerMessage")?.value||5,dailyXpLimit:mcGetById("ownerDailyXp")?.value||500,
      filterAffectedRanks:[...document.querySelectorAll('[data-filter-rank].selected')].map(x=>x.dataset.filterRank),filterMuteDuration:mcGetById("ownerFilterDuration")?.value||5,
      relationshipRequestGold:mcGetById("ownerRelationshipRequestGold")?.value??2000,dailyRewardGold:mcGetById("ownerDailyRewardGold")?.value||25,dailyRewardXp:mcGetById("ownerDailyRewardXp")?.value||15,dailyRewardCooldownHours:mcGetById("ownerDailyCooldown")?.value||24,
      dailyGoldSharingLimit:mcGetById("ownerDailyGoldSharingLimit")?.value??10000,dailyDiamondsSharingLimit:mcGetById("ownerDailyDiamondsSharingLimit")?.value??100,
      stealRequiredGold:mcGetById("ownerStealRequiredGold")?.value??2000,stealMinGold:mcGetById("ownerStealMinGold")?.value||1,stealMaxGold:mcGetById("ownerStealMaxGold")?.value||50000,stealMinDiamonds:mcGetById("ownerStealMinDiamonds")?.value||1,stealMaxDiamonds:mcGetById("ownerStealMaxDiamonds")?.value||500,
      stealSuccessPercent:mcGetById("ownerStealSuccessPercent")?.value??40,stealReversePercent:mcGetById("ownerStealReversePercent")?.value??37,stealDrawPercent:mcGetById("ownerStealDrawPercent")?.value??10,stealBailPercent:mcGetById("ownerStealBailPercent")?.value??13,stealBailFeePercent:mcGetById("ownerStealBailFeePercent")?.value??100,stealDiamondChancePercent:mcGetById("ownerStealDiamondChancePercent")?.value??35,
      abrakadabraMinGold:mcGetById("ownerAbrakadabraMinGold")?.value||1,abrakadabraMaxGold:mcGetById("ownerAbrakadabraMaxGold")?.value||50000,abrakadabraWinPercent:mcGetById("ownerAbrakadabraWinPercent")?.value??50,
      punchGoldCost:mcGetById("ownerPunchGold")?.value||0,punchDiamondCost:mcGetById("ownerPunchDiamonds")?.value||0,punchXpCost:mcGetById("ownerPunchXp")?.value||0,punchMuteMinutes:mcGetById("ownerPunchMinutes")?.value||2,
      turnGoldCost:mcGetById("ownerTurnGold")?.value||0,turnDiamondCost:mcGetById("ownerTurnDiamonds")?.value||0,turnLevelCost:mcGetById("ownerTurnLevels")?.value||0,turnDurationMinutes:mcGetById("ownerTurnMinutes")?.value||2,
      maxMessageLength:mcGetById("ownerMaxMessageLength")?.value||1000,messageEditLimitMinutes:mcGetById("ownerEditLimit")?.value||5,
      duplicateMessageThreshold:mcGetById("ownerDuplicateThreshold")?.value||4,duplicateMessageWindowSeconds:mcGetById("ownerDuplicateWindow")?.value||60,
      floodMessageThreshold:mcGetById("ownerFloodThreshold")?.value||6,floodMessageWindowSeconds:mcGetById("ownerFloodWindow")?.value||10,
      quizQuestionIntervalSeconds:mcGetById("ownerQuizInterval")?.value||60,quizPointsPerCorrectAnswer:mcGetById("ownerQuizPoints")?.value||15,
      quizDifficultyEasy:mcGetById("ownerQuizEasy")?.value||0,quizDifficultyMedium:mcGetById("ownerQuizMedium")?.value||0,quizDifficultyHard:mcGetById("ownerQuizHard")?.value||0,
      filterLinkMuteDuration:mcGetById("ownerFilterLinkDuration")?.value||2
    })});
    toast("Site settings saved.");
  }catch(e){toast(e.message)}
}

async function ownerFeatureGrants(){
  try{
    if(typeof window.ownerFeatureGrantsSpace!=="function")throw new Error("Feature Granting panel is still loading. Refresh and try again.");
    return await window.ownerFeatureGrantsSpace();
  }catch(error){
    toast(error?.message||"Could not load feature access settings.");
  }
}

mcGetById("featureGrantingNav")?.addEventListener("click", async event => {
  event.preventDefault();
  event.stopPropagation();
  if (!canFeature("manage_feature_granting")) {
    toast("Feature Granting access is not enabled for your rank.");
    return;
  }
  mcGetById("sidebar")?.classList.remove("open");
  await ownerFeatureGrants();
});

async function toggleFriendsDropdown(refresh=false){
  if(!canFeature("manage_friends")&&!canFeature("friend_requests")){toast("Friend access is not available for your rank.");return;}
  const box=mcGetById("topFriendsDropdown");if(!box)return;
  if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
  mcGetById("topMessagesDropdown")?.classList.add("hidden");mcGetById("notificationDropdown")?.classList.add("hidden");mcGetById("reportDropdown")?.classList.add("hidden");
  box.classList.remove("hidden");if(!refresh)box.innerHTML='<div class="notification-dropdown-head"><b>Friends</b></div><p class="muted notification-empty">Loading requests…</p>';
  try{
    const d=await api("/api/friends");
    const incoming=d.incoming||[],outgoing=d.outgoing||[];
    const activeTab=box.dataset.activeTab==="outgoing"?"outgoing":"incoming";
    const searchOpen=box.dataset.searchOpen==="true";
    const requestTabsOpen=box.dataset.requestTabsOpen==="true";
    const canManageRequests=canFeature("friend_requests");
    const person=(u,kind)=>`<article class="friend-request-card" data-friend-hub-row data-search="${esc([u.displayName,u.username,u.rank].join(" ").toLowerCase())}">
      <div class="friend-request-person">${avatar(u)}<div class="friend-request-identity"><b>${esc(u.displayName||u.username)}</b><span>@${esc(u.username)}</span><div class="friend-request-meta"><span class="friend-request-rank">${rank(u.rank)}</span><span class="friend-request-presence"><i class="${u.online?"is-online":""}"></i>${u.online?"Online":"Offline"}</span></div></div></div>
      <div class="friend-request-actions">${canManageRequests?(kind==="incoming"?`<button class="mini primary" data-friend-accept="${esc(u.id)}">Accept</button><button class="mini danger" data-friend-decline="${esc(u.id)}">Decline</button>`:`<span class="friend-request-pending">⌛ Pending</span><button class="mini" data-friend-cancel="${esc(u.id)}">Cancel request</button>`):""}</div>
    </article>`;
    const list=activeTab==="incoming"?incoming:outgoing;
    box.innerHTML=`<div class="notification-dropdown-head friend-request-head"><div><b>Friends</b><small class="notification-unread-summary">Manage your requests</small></div><div class="dm-header-tools"><button class="mini" id="refreshFriendsHub" type="button" title="Refresh" aria-label="Refresh">↻</button><button class="mini" id="toggleFriendRequestTabs" type="button" title="Show request tabs" aria-label="Show request tabs" aria-expanded="${requestTabsOpen}">⚙️</button><button class="mini" id="toggleFriendHubSearch" type="button" title="Search requests" aria-label="Search requests" aria-expanded="${searchOpen}">⌕</button></div></div>
      <div class="friend-request-tabs" role="tablist" aria-label="Friend requests" style="display:${requestTabsOpen?"flex":"none"}"><button type="button" role="tab" data-friend-tab="incoming" aria-selected="${activeTab==="incoming"}">Incoming <span>${incoming.length}</span></button><button type="button" role="tab" data-friend-tab="outgoing" aria-selected="${activeTab==="outgoing"}">Outgoing <span>${outgoing.length}</span></button></div>
      <input class="friend-hub-search" id="friendHubSearch" type="search" style="display:${searchOpen?"block":"none"}" placeholder="Search requests…" aria-label="Search friend requests">
      <div class="friend-request-list">${list.length?list.map(u=>person(u,activeTab)).join(""):`<div class="friend-request-empty"><span>${activeTab==="incoming"?"✉":"↗"}</span><b>No ${activeTab} requests</b><small>${activeTab==="incoming"?"New friend requests will appear here.":"Requests you send will appear here."}</small></div>`}</div>`;
    box.dataset.activeTab=activeTab;box.dataset.searchOpen=String(searchOpen);box.dataset.requestTabsOpen=String(requestTabsOpen);
    box.classList.remove("hidden");
    const applySearch=()=>{const q=(box.querySelector("#friendHubSearch")?.value||"").trim().toLowerCase();box.querySelectorAll("[data-friend-hub-row]").forEach(el=>el.classList.toggle("hidden",!el.dataset.search.includes(q)));};
    box.querySelector("#friendHubSearch")?.addEventListener("input",applySearch);
    box.querySelector("#toggleFriendRequestTabs")?.addEventListener("click",()=>{
      const open=box.dataset.requestTabsOpen!=="true";
      box.dataset.requestTabsOpen=String(open);
      const tabs=box.querySelector(".friend-request-tabs");
      if(tabs)tabs.style.display=open?"flex":"none";
      const button=box.querySelector("#toggleFriendRequestTabs");
      button?.setAttribute("aria-expanded",String(open));
      button?.setAttribute("title",open?"Hide request tabs":"Show request tabs");
      button?.setAttribute("aria-label",open?"Hide request tabs":"Show request tabs");
    });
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
 const box=mcGetById("topMessagesDropdown");if(!box)return;if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
 mcGetById("topFriendsDropdown")?.classList.add("hidden");mcGetById("notificationDropdown")?.classList.add("hidden");mcGetById("reportDropdown")?.classList.add("hidden");box.classList.remove("hidden");
 if(!refresh)box.innerHTML='<div class="notification-dropdown-head"><b>✉ Messages</b></div><p class="muted notification-empty">Loading conversations…</p>';
 try{const d=await api("/api/dm/conversations"),nicknames=(await api("/api/private-nicknames").catch(()=>({nicknames:{}}))).nicknames||{},lastOpenedId=safeStorage.getItem("mc_dm_last_opened_"+String(state.user?.id||""))||"";
 const stamp=c=>Number(c.lastMessage?.time||c.lastMessage?.createdAt||c.lastMessage?.created_at||0),all=(d.conversations||[]).slice().sort((a,b)=>{const p=c=>Number(Number(c.unreadCount||0)>0)?2:(String(c.user?.id)===lastOpenedId?1:0);return p(b)-p(a)||stamp(b)-stamp(a);}),unread=all.reduce((n,c)=>n+Number(c.unreadCount||0),0);
 box.innerHTML=`<div class="notification-dropdown-head"><div><b>✉ Messages</b><small class="notification-unread-summary">${unread} unread</small></div><button class="mini" id="refreshHeaderDM" type="button" title="Refresh conversations">↻</button></div><div class="dm-header-conversations">${all.slice(0,20).map(c=>{const u=c.user||{},id=String(u.id||""),last=c.lastMessage||{};return `<article class="dm-header-row"><button type="button" class="dm-header-avatar" data-header-profile="${esc(id)}" aria-label="Open profile of ${esc(u.displayName||u.username||"user")}">${avatar(u)}</button><button type="button" class="notification-dropdown-item dm-header-item ${Number(c.unreadCount||0)?"unread":""}" data-header-dm="${esc(id)}"><b><span class="dm-header-name">${esc(nicknames[id]||u.displayName||u.username||"User")}</span>${Number(c.unreadCount||0)?'<span class="dm-unread-badge">'+Number(c.unreadCount)+'</span>':""}</b>${last.time||last.createdAt||last.created_at?'<small>'+esc(fmt(last.time||last.createdAt||last.created_at))+'</small>':""}</button></article>`;}).join("")||'<p class="muted notification-empty">No conversations yet.</p>'}</div>`;
 box.querySelector("#refreshHeaderDM")?.addEventListener("click",()=>toggleMessagesDropdown(true));box.querySelectorAll("[data-header-profile]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();openUser(b.dataset.headerProfile);}));box.querySelectorAll("[data-header-dm]").forEach(b=>b.onclick=()=>{box.classList.add("hidden");openDM(b.dataset.headerDm);});
 }catch(error){box.innerHTML=`<div class="notification-dropdown-head"><b>✉ Messages</b></div><p class="muted">${esc(error.message||"Could not load private messages.")}</p>`;box.classList.remove("hidden");}
}

async function toggleReportDropdown(refresh=false){
  const box=mcGetById("reportDropdown"); if(!box)return;
  if(!refresh&&!box.classList.contains("hidden")){box.classList.add("hidden");return;}
  box.classList.remove("hidden");if(!refresh)box.innerHTML='<div class="notification-dropdown-head"><b>🚩 Reports</b></div><p class="muted notification-empty">Loading reports…</p>';
  try{
    const d=await api("/api/staff/dashboard");
    const allReports=d.reports||[];
    const canAssignReports=canFeature("report_assign"),canResolveReports=canFeature("report_resolve"),canReviewProfileChanges=canFeature("manage_reports"),canModerateReportedUsers=canFeature("moderate_users"),canViewMessageEvidence=canFeature("manage_reports"),canViewDmEvidence=canFeature("manage_dm_reports");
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
        if(r.kind==="news"){const st=String(r.status||"OPEN").toUpperCase(),news=r.newsSnapshot||{};return '<article class="report-dropdown-item report-manager-item profile-report-card news-report-card"><div class="profile-report-card-head"><b>📰 News content report</b><span class="report-status-pill">'+esc(st)+'</span></div><div class="profile-report-card-meta"><span><small>Reported by</small><b>@'+esc(r.reporterUsername||"Unknown")+'</b></span><span><small>Date</small><b>'+esc(fmt(r.time))+'</b></span></div><div class="profile-report-card-reason"><small>REPORTED NEWS</small><b>'+esc(news.title||"Untitled news post")+'</b><p>'+esc(news.body||"News content unavailable")+'</p>'+(news.author?'<small>Posted by '+esc(news.author)+'</small>':'')+'</div><div class="profile-report-card-reason"><small>REPORT REASON</small><p>'+esc(r.reason||"No reason supplied")+'</p></div><div class="toolbar report-manager-actions">'+(canViewMessageEvidence?'<button class="mini" data-report-evidence-message="'+esc(r.id)+'">Evidence</button>':'')+(canAssignReports?'<button class="mini" data-report-assign="'+esc(r.id)+'">Assign Staff</button>':'')+(canResolveReports&&st!=="RESOLVED"&&st!=="DISMISSED"?'<button class="mini primary" data-report-resolve="'+esc(r.id)+'">Resolve</button>':'')+'</div></article>';}
        if(r.kind==="story"){
          const st=String(r.status||"OPEN").toUpperCase(),mediaUrl=String(r.storyMediaUrl||"");
          const storyPreview=r.storyType==="text"
            ? '<div class="profile-report-card-reason"><small>REPORTED STORY</small><p>'+esc(r.storyTextContent||r.storyCaption||"Text story unavailable")+'</p></div>'
            : (mediaUrl?'<div class="profile-report-card-reason"><small>REPORTED STORY · '+esc(r.storyType||"media")+'</small><a href="'+esc(mediaUrl)+'" target="_blank" rel="noopener">Open preserved story media</a>'+(r.storyCaption?'<p>'+esc(r.storyCaption)+'</p>':'')+'</div>':'<div class="profile-report-card-reason"><small>REPORTED STORY</small><p>Story media is no longer available; report metadata is preserved.</p></div>');
          return '<article class="report-dropdown-item report-manager-item profile-report-card story-report-card"><div class="profile-report-card-head"><b>◉ Story Report · @'+esc(r.reportedUserUsername||"Unknown")+'</b><span class="report-status-pill">'+esc(st)+'</span></div><div class="profile-report-card-meta"><span><small>Reported by</small><b>@'+esc(r.reporterUsername||"Unknown")+'</b></span><span><small>Date</small><b>'+esc(fmt(r.time))+'</b></span></div>'+storyPreview+'<div class="profile-report-card-reason"><small>REPORT REASON</small><p>'+esc(r.reason||"No reason supplied")+'</p></div><div class="toolbar report-manager-actions">'+(r.reportedUserId&&canModerateReportedUsers?'<button class="mini" data-report-moderate="'+esc(r.reportedUserId)+'">Moderate</button>':'')+(canAssignReports?'<button class="mini" data-report-assign="'+esc(r.id)+'">Assign Staff</button>':'')+(canResolveReports&&st!=="RESOLVED"&&st!=="DISMISSED"?'<button class="mini primary" data-report-resolve="'+esc(r.id)+'">Resolve</button>':'')+'</div></article>';
        }
        if(r.kind==="profile_change"){const status=String(r.reviewStatus||"PENDING").toUpperCase(),changes=r.pendingChanges||{},labels={displayName:"Display name",gender:"Gender",birthDate:"Birthday",pronouns:"Pronouns",location:"Location",website:"Website",interests:"Interests"};const details=Object.entries(changes).map(([key,value])=>'<div class="profile-change-diff"><small>'+esc(labels[key]||key)+'</small><b>'+esc(Array.isArray(value)?value.join(", "):String(value??""))+'</b></div>').join("");return '<article class="report-dropdown-item report-manager-item profile-report-card"><div class="profile-report-card-head"><b>📝 Profile change · @'+esc(r.reportedUserUsername||"Unknown")+'</b><span class="report-status-pill">'+esc(status)+'</span></div><div class="profile-report-card-meta"><span><small>Submitted by</small><b>@'+esc(r.reporterUsername||"Unknown")+'</b></span><span><small>Submitted</small><b>'+esc(fmt(r.time))+'</b></span></div><div class="profile-report-card-reason"><small>PROPOSED CHANGES</small>'+details+'</div>'+(status==="PENDING"&&canReviewProfileChanges?'<div class="toolbar report-manager-actions"><button class="mini primary" data-profile-change-review="accept" data-report-id="'+esc(r.id)+'">✓ Accept changes</button><button class="mini danger" data-profile-change-review="reject" data-report-id="'+esc(r.id)+'">✕ Reject changes</button></div>':'<small>Reviewed '+esc(r.reviewedByUsername||"")+'</small>')+'</article>';}
        if(r.kind==="profile"){const st=String(r.status||"OPEN").toUpperCase();return `<article class="report-dropdown-item report-manager-item profile-report-card"><div class="profile-report-card-head"><b>🚩 User Report · @${esc(r.reportedUserUsername||"Unknown")}</b><span class="report-status-pill">${esc(st)}</span></div><div class="profile-report-card-meta"><span><small>Reported by</small><b>@${esc(r.reporterUsername||"Unknown")}</b></span><span><small>Date</small><b>${esc(fmt(r.time))}</b></span></div><div class="profile-report-card-reason"><small>REPORT DETAILS</small><p>${esc(r.reason||"No details provided")}</p></div><div class="toolbar report-manager-actions">${r.reportedUserId&&canModerateReportedUsers?`<button class="mini" data-report-moderate="${esc(r.reportedUserId)}">Moderate</button>`:""}${canViewMessageEvidence?`<button class="mini" data-report-evidence-message="${esc(r.id)}">Evidence</button>`:""}${canAssignReports?`<button class="mini" data-report-assign="${esc(r.id)}">Assign Staff</button>`:""}${canResolveReports&&st!=="RESOLVED"&&st!=="DISMISSED"?`<button class="mini primary" data-report-resolve="${esc(r.id)}">Resolve</button>`:""}</div></article>`;}

        const who=r.reportedUserUsername||snap.username||"Unknown";
        const category=r.category||(r.conversationUserId?"Private message":r.messageId?"Message":"Profile");
        const st=String(r.status||"OPEN").toUpperCase();
        return `<article class="report-dropdown-item report-manager-item">
          <div class="report-dropdown-copy"><b>${esc(category)} · @${esc(who)}</b><span>${esc(snap.text||r.messagePreview||r.reason||"No report text supplied")}</span>
          <small>Reported by @${esc(r.reporterUsername||"Unknown")} · ${fmt(r.time)} · ${esc(st)}</small>
          <small>Reason: ${esc(r.reason||"No reason supplied")}${r.assignedToUsername?' · Assigned to @'+esc(r.assignedToUsername):''}</small>
          ${r.conversationUserId?'<small class="report-evidence-hint"></small>':""}</div>
          <div class="toolbar report-manager-actions">
          ${r.conversationUserId?(canViewDmEvidence?`<button class="mini" data-report-evidence="${esc(r.id)}">Evidence</button>`:""):(canViewMessageEvidence?`<button class="mini" data-report-evidence-message="${esc(r.id)}">Evidence</button>`:"")}
          ${r.reportedUserId&&canModerateReportedUsers?`<button class="mini" data-report-moderate="${esc(r.reportedUserId)}">Moderate</button>`:""}
          ${canAssignReports?`<button class="mini" data-report-assign="${esc(r.id)}">Assign Staff</button>`:""}
          
          ${canResolveReports&&st!=="RESOLVED"&&st!=="DISMISSED"?`<button class="mini primary" data-report-resolve="${esc(r.id)}">Resolve</button>`:""}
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
      box.querySelectorAll("[data-profile-change-review]").forEach(b=>b.onclick=async()=>{
        const decision=b.dataset.profileChangeReview,reportId=b.dataset.reportId;
        const promptText=decision==="accept"?"Accept these profile changes and publish them to the member's profile?":"Reject these profile changes and keep the existing profile?";
        if(!confirm(promptText))return;b.disabled=true;
        try{await api("/api/staff/reports/"+encodeURIComponent(reportId)+"/profile-change",{method:"POST",body:JSON.stringify({decision})});toast(decision==="accept"?"Profile changes accepted and published.":"Profile changes rejected.");await toggleReportDropdown(true);if(state.view==="staffTools")await loadStaff();}
        catch(error){b.disabled=false;toast(error.message||"Could not review profile changes.");}
      });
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

function notificationCategory(n){const t=String(n?.type||"").toLowerCase();if(["message","mention","reply","dm","private-message"].some(x=>t.includes(x)))return "messages";if(["friend","profile","visit","social","request"].some(x=>t.includes(x)))return "social";return "system";}
function notificationFilterMarkup(scope){return `<div class="notification-filters" role="tablist" aria-label="Filter notifications"><button type="button" class="active" data-notif-filter="all" data-filter-scope="${scope}">All</button><button type="button" data-notif-filter="unread" data-filter-scope="${scope}">Unread</button><button type="button" data-notif-filter="messages" data-filter-scope="${scope}">Messages</button><button type="button" data-notif-filter="social" data-filter-scope="${scope}">Social</button><button type="button" data-notif-filter="system" data-filter-scope="${scope}">System</button></div>`;}
function bindNotificationFilters(root,scope){root?.querySelectorAll('[data-notif-filter]').forEach(btn=>btn.addEventListener('click',()=>{root.querySelectorAll('[data-notif-filter]').forEach(x=>x.classList.toggle('active',x===btn));const filter=btn.dataset.notifFilter;root.querySelectorAll('[data-notif-row]').forEach(row=>{const show=filter==='all'||(filter==='unread'&&row.dataset.unread==='true')||row.dataset.category===filter;row.classList.toggle('filter-hidden',!show);});}));}
function notificationActorLabel(n){return n?.system?(String(n.type||"").toLowerCase()==="system-announcement"?"Maleficent Chat":"System"):String(n?.actorName||n?.title||n?.type||"Notification");}
function notificationAvatarMarkup(n,small=false){const size=small?"notification-avatar-sm":"notification-avatar";const source=n?.avatar||(n?.system?"/mc-system-pfp.svg?v=20261229-1":"");if(source)return `<span class="notification-avatar-wrap ${small?'compact':''}"><img class="${size}" src="${esc(source)}" alt="" loading="lazy" onerror="this.onerror=null;this.remove();this.parentElement.classList.add('avatar-fallback');this.parentElement.textContent='${esc((notificationActorLabel(n)||'?').slice(0,1).toUpperCase())}'"></span>`;const glyph=esc((notificationActorLabel(n)||"?").slice(0,1).toUpperCase());return `<span class="notification-avatar-wrap ${small?'compact':''} notification-default-avatar"><span class="${size} notification-avatar-fallback">${glyph}</span></span>`;}
function notificationKindIcon(n){return ({warning:"⚠️",moderation:"🛡️",gold:"💎",gift:"🎁",level:"⬆️",profile:"👤","profile-visit":"👁️","profile-view":"👁️",message:"💌",mention:"@","system-announcement":"📢"}[String(n?.type||"").toLowerCase()]||"🔔");}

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
    const unreadByPeer=new Map(conversations.map(conversation=>[String(conversation.user?.id||""),Math.max(0,Number(conversation.unreadCount)||0)]));
    minimizedDMWindows.forEach(item=>{item.unreadCount=unreadByPeer.get(String(item.id))||0;});
    renderMinimizedDMs();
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
    // The main notification response already contains read state. Avoid a
    // second unread-only query and the retired /api/dm/unread-count endpoint
    // on every refresh; the DM badge has its own conversations-based updater.
    const [data,staffCounts,friendsData,dmData]=await Promise.all([
      api("/api/notifications"),
      api("/api/staff/unread-count").catch(()=>({reports:0,staffNotifications:0,total:0})),
      api("/api/friends").catch(()=>({incoming:[]})),
      api("/api/dm/conversations").catch(()=>({conversations:[]}))
    ]);
    // Refresh all header counters from one coordinated polling cycle.
    const dmUnread=(dmData.conversations||[]).reduce((total,conversation)=>total+Math.max(0,Number(conversation.unreadCount)||0),0);
    for(const id of ["topDmDot","dmDot"]){
      const el=mcGetById(id);if(!el)continue;
      el.textContent=dmUnread>99?"99+":String(dmUnread);
      el.classList.toggle("count-badge",dmUnread>0);
      el.style.setProperty("display",dmUnread>0?"inline-flex":"none","important");
      el.setAttribute("aria-label",dmUnread+" unread private messages");
    }
    const unread=(data.notifications||[]).filter(n=>!n.read);
    const pendingWarnings=unread.filter(n=>String(n.type||"").toLowerCase()==="warning").sort((x,y)=>new Date(x.time||0)-new Date(y.time||0));
    if(!activeWarningNotificationId&&pendingWarnings.length)showPersistentWarning(pendingWarnings[0]);
    const notificationStaffCount=unread.filter(n=>["report","moderation","staff"].includes(n.type)).length;
    const reportCount=Math.max(Number(staffCounts.reports||0),notificationStaffCount);
    const counts={report:reportCount,all:unread.length,friends:(friendsData.incoming||[]).length};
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
    setBubble("topFriendDot",counts.friends);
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
// Refresh the server-observed IP during active sessions. The server records a
// history event only when the address changes, so this does not flood IP history.
let mcLastSessionNetworkRefresh=0;
async function refreshSessionNetwork(){
  if(!state.user||document.hidden||Date.now()-mcLastSessionNetworkRefresh<60000)return;
  mcLastSessionNetworkRefresh=Date.now();
  try{await api("/api/session/refresh",{method:"POST",body:"{}"});}
  catch(error){console.warn("Session network refresh unavailable:",error?.message||error);}
}
if(!window.__mcSessionNetworkRefreshBound){
  window.__mcSessionNetworkRefreshBound=true;
  window.setInterval(refreshSessionNetwork,5*60*1000);
  window.addEventListener("pageshow",()=>refreshSessionNetwork());
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshSessionNetwork();});
  window.setTimeout(refreshSessionNetwork,5000);
}
// Notification counters are a background convenience, not a live chat
// transport. Polling five APIs every 5 seconds was creating needless load.
// Opening notification views and socket reconnects refresh immediately.
// One coordinated polling cycle updates notification, staff, friend and DM badges.
  setInterval(()=>{if(state.user&&!document.hidden)loadNotifications();},120000);
  setTimeout(()=>{if(state.user)loadNotifications();},1200);

async function toggleNotificationDropdown(){
  const box=mcGetById('notificationDropdown');if(!box)return;
  if(!box.classList.contains('hidden')){box.classList.add('hidden');return;}
  box.innerHTML='<div class="notification-dropdown-head"><b>🔔 Notifications</b></div><p class="muted notification-empty">Loading notifications…</p>';
  box.classList.remove('hidden');
  try{
    // Opening the notification centre marks ordinary notifications as read.
    // Mandatory staff warnings retain their explicit acknowledgement flow.
    await api('/api/notifications/read',{method:'POST'});
    await loadNotifications();
    const data=await api('/api/notifications');
    const rows=Array.isArray(data.notifications)?data.notifications.slice(0,20):[];
    box.innerHTML=`<div class="notification-dropdown-head"><div><b>🔔 Notifications</b></div><div class="notification-dropdown-tools"><button class="mini danger" id="dropdownClearAll" type="button" ${rows.length?'':'disabled'}>Clear all</button></div></div><div class="notification-dropdown-list">${rows.map(n=>`<div class="notification-dropdown-card ${n.read?'':'unread'}" data-notif-row data-category="${notificationCategory(n)}" data-unread="${!n.read}" data-notification-row="${esc(n.id)}">${notificationAvatarMarkup(n,true)}<span class="notification-dropdown-copy"><b>${esc(notificationActorLabel(n))}</b><span>${esc(n.text||n.message||n.title||'')}</span><small>${fmt(n.time)}</small></span><i class="notification-dropdown-kind">${notificationKindIcon(n)}</i><div class="notification-dropdown-actions"><button class="mini danger" data-dropdown-delete="${esc(n.id)}" type="button" title="Delete">×</button></div></div>`).join('')||'<p class="muted notification-empty">✨ You’re all caught up.</p>'}</div>`;

    box.querySelectorAll('[data-dropdown-delete]').forEach(button=>button.addEventListener('click',async event=>{event.stopPropagation();try{await api('/api/notifications/'+encodeURIComponent(button.dataset.dropdownDelete),{method:'DELETE'});await loadNotifications();await toggleNotificationDropdown();}catch(e){toast(e.message||'Could not delete notification.');}}));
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
function mcOpenComposerInlinePanel(html,kind){
  const composer=mcGetById("composer"),chatCard=composer?.closest(".chat-card");
  if(!composer||!chatCard){toast("The chat composer is unavailable.");return null;}
  mcCloseComposerInlinePanel();
  const panel=document.createElement("section");
  panel.id="mcComposerInlinePanel";
  panel.className="mc-composer-inline-panel mc-composer-inline-"+String(kind||"media");
  panel.setAttribute("aria-live","polite");
  panel.innerHTML='<button type="button" class="mc-composer-inline-close" aria-label="Close panel" title="Close">×</button>'+html;
  panel.querySelector(".mc-composer-inline-close").addEventListener("click",mcCloseComposerInlinePanel);
  // Keep the picker anchored to the composer itself, not as a full chat overlay.
  const siteHeader=document.querySelector(".top-header");
  if(siteHeader){
    siteHeader.insertAdjacentElement("afterend",panel);
    const place=()=>{
      const rect=siteHeader.getBoundingClientRect();
      panel.style.setProperty("--mc-picker-top",Math.max(0,rect.bottom+8)+"px");
    };
    place();
    panel._mcPickerResize=place;
    window.addEventListener("resize",place,{passive:true});
    window.addEventListener("scroll",place,{passive:true});
  }else{
    document.body.appendChild(panel);
    panel.style.setProperty("--mc-picker-top","72px");
  }
  return panel;
}
function mcCloseComposerInlinePanel(){
  const panel=mcGetById("mcComposerInlinePanel");
  if(!panel)return;
  if(panel._mcPickerResize){
    window.removeEventListener("resize",panel._mcPickerResize);
    window.removeEventListener("scroll",panel._mcPickerResize);
  }
  panel.remove();
}

function openYoutubePanel(dmTarget=null){
  if(!canFeature("use_youtube")){toast("YouTube sharing is not available for your rank.");return;}
  const roomId=dmTarget?null:state.currentRoom;
  const youtubeMarkup=`<div class="youtube-panel"><h2>▶️ YouTube</h2><p class="muted">Search for a video or paste a YouTube video, Shorts or live link.</p><div class="toolbar"><input id="ytQuery" placeholder="Search or paste YouTube URL…" autocomplete="off"><button class="primary" id="ytSearch" type="button">Search</button></div><div id="ytResults" class="youtube-results"><p class="muted">Choose a video to preview it before sharing.</p></div><div id="ytSelected" class="youtube-selected" aria-live="polite"></div></div>`;
  if(dmTarget)modal(youtubeMarkup);else mcOpenComposerInlinePanel(youtubeMarkup,"youtube");
  const query=mcGetById("ytQuery"),searchButton=mcGetById("ytSearch"),results=mcGetById("ytResults"),selected=mcGetById("ytSelected");
  let chosen=null;
  const selectVideo=(video)=>{
    if(!video||! /^[A-Za-z0-9_-]{11}$/.test(String(video.id||"")))return;
    chosen={id:String(video.id),title:String(video.title||"YouTube video").slice(0,200)};
    selected.innerHTML=`<div class="youtube-selection-preview"><img src="https://i.ytimg.com/vi/${chosen.id}/hqdefault.jpg" alt=""><div><b>${esc(chosen.title)}</b><small>Ready to share ${dmTarget?"in this private chat":"in this room"}</small></div><button type="button" class="primary" id="ytShare">Share video</button></div>`;
    selected.querySelector("#ytShare")?.addEventListener("click",async()=>{if(dmTarget){try{const fd=new FormData();fd.append("text",`https://www.youtube.com/watch?v=${chosen.id}`);const result=await api(`/api/dm/${encodeURIComponent(dmTarget)}`,{method:"POST",body:fd});if(result.message&&String(state.dmUserId)===String(dmTarget)){state.dmMessages=state.dmMessages||[];state.dmMessages.push(result.message);const list=mcGetById("dmMessages");if(list){list.querySelector(".muted")?.remove();list.insertAdjacentHTML("beforeend",dmMessageHTML(result.message,state.dmMessages,state.dmPeerUser||{}));dmScrollAfterAppend(list);}}closeModal();toast("YouTube link sent in private message.");}catch(error){toast(error.message||"Could not send YouTube link.");}}else sendYoutube(chosen.id,chosen.title,roomId);});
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
    mcCloseComposerInlinePanel();toast("YouTube video shared in chat.");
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
    const roomName = room?.name || "Current room";
    // Keep the dashboard and chat-header menus in sync, with permissions evaluated for this room.
    const actions=[];
    const canPin=canFeature("pin_rooms");
    const canEdit=canEditRoomFromMenu(room);
    const canDelete=canFeature("delete_room");
    if(canPin)actions.push(["pin",room?.pinned?"📌 Unpin room":"📌 Pin room"]);
    if(canEdit)actions.push(["edit","✏️ Edit room"]);
    if(canDelete)actions.push(["delete","🗑 Delete room"]);
    if(canFeature("room_announcement"))actions.push(["announcement","📢 Room announcement"]);
    actions.push(["voice","🎙️ Voice Room"],["pinned","📌 Pinned messages"],["invite","🔐 Room code"],["roomstaff","👥 Room staff"]);

    const roomMenuActionsHTML=actions.map(([key,label]) => '<button type="button" class="room-menu-action" data-room-menu-action="'+key+'">'+label+'</button>').join("");
    // Use the same right-side navigation drawer as People/navigation panels.
    // The joined chat remains mounted and visible behind this lightweight overlay.
    document.querySelector(".mc-room-options-overlay")?.remove();
    const overlay=document.createElement("div");
    overlay.className="mc-nav-panel-overlay mc-room-options-overlay";
    overlay.setAttribute("role","presentation");
    const drawer=document.createElement("section");
    drawer.className="mc-nav-panel mc-room-options-drawer";
    drawer.setAttribute("role","dialog");
    drawer.setAttribute("aria-modal","true");
    drawer.setAttribute("aria-label",roomName+" · Room options");
    const head=document.createElement("header");
    head.className="mc-nav-panel-head";
    const title=document.createElement("div");
    title.className="mc-nav-panel-title";
    title.textContent=roomName+" · Room options";
    const close=document.createElement("button");
    close.type="button";
    close.className="mc-nav-panel-close";
    close.setAttribute("aria-label","Close room options");
    close.textContent="×";
    head.append(title,close);
    const drawerBody=document.createElement("div");
    drawerBody.className="mc-nav-panel-body";
    drawerBody.innerHTML='<div class="room-menu-panel"><div class="room-menu-actions">'+roomMenuActionsHTML+'</div></div>';
    drawer.append(head,drawerBody);
    overlay.appendChild(drawer);
    document.body.appendChild(overlay);
    const closeRoomOptionsPanel=()=>{
      overlay.remove();
      document.removeEventListener("keydown",onRoomOptionsKeydown);
    };
    const onRoomOptionsKeydown=event=>{
      if(event.key==="Escape"&&overlay.isConnected)closeRoomOptionsPanel();
    };
    close.addEventListener("click",closeRoomOptionsPanel);
    overlay.addEventListener("click",event=>{if(event.target===overlay)closeRoomOptionsPanel();});
    document.addEventListener("keydown",onRoomOptionsKeydown);
    drawerBody.querySelectorAll("[data-room-menu-action]").forEach(button => {
      button.addEventListener("click", () => {
        const action = button.dataset.roomMenuAction;
        closeRoomOptionsPanel();
        try {
          if (action==="clear") withRoomOptionsContext(targetRoomId,clearRoom);
          else if (action==="edit") editRoomById(targetRoomId);
          else if (action==="pin") toggleRoomPinById(targetRoomId);
          else if (action==="delete") deleteRoomById(targetRoomId);
          else if (action==="announcement") postRoomAnnouncementForRoom(targetRoomId);
          else if (action==="voice") mcOpenVoiceRoom(targetRoomId);
          else if (action==="pinned") withRoomOptionsContext(targetRoomId,showPinnedMessages);
          else if (action==="youtube") openYoutubePanel(targetRoomId);
          else if (action==="invite") showInvite(room);
           else if (action==="roomstaff") openRoomStaffList(targetRoomId);
          else if (action==="presence-settings") openPresenceModes();
        } catch (error) {
          console.error("Room menu action failed:", error);
          toast("That room option could not be opened. Please try again.");
        }
      });
    });
    close.focus({preventScroll:true});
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
function openRoomThemePicker(){
 const selected=String(state.user?.settings?.theme||state.user?.theme||"obsidian").toLowerCase();
 modal(`<div class="room-theme-picker mc-site-theme-picker"><h2>🎨 Site Theme</h2><p class="muted">Choose a complete Maleficent Chat color palette. This replaces the interface colors across login, chat, people, profiles, staff tools, menus and settings for your account.</p><div class="room-theme-grid">${ROOM_THEMES.map(t=>`<article class="room-theme-card ${t.id===selected?"selected":""}"><div class="room-theme-preview" style="--preview-bg:${t.palette.bg};--preview-bubble:${t.palette.bubble};--preview-accent:${t.palette.accent}"><span>${t.emoji} ${esc(t.name)}</span><i></i><i></i><b></b></div><div class="room-theme-card-footer"><strong>${esc(t.name)}</strong><button type="button" class="mini" data-apply-site-theme="${t.id}">${t.id===selected?"✓ Selected":"Apply theme"}</button></div></article>`).join("")}</div></div>`);
 document.querySelectorAll("[data-apply-site-theme]").forEach(button=>button.addEventListener("click",async()=>{
  const themeId=button.dataset.applySiteTheme;button.disabled=true;
  try{
   const result=await api("/api/settings",{method:"PUT",body:JSON.stringify({theme:themeId})});
   state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{}),theme:themeId};state.user.theme=themeId;
   applyTheme(themeId);applyRoomTheme();
   const current=mcGetById("siteThemeCurrent");if(current)current.textContent=ROOM_THEMES.find(t=>t.id===themeId)?.name||"Obsidian";
   closeModal();toast("Your full-site theme has been saved.");
  }catch(e){toast(e.message||"Could not save site theme.");button.disabled=false;}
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
    await applyRoomClearNotice(result.notice,state.currentRoom);
    closeModal();
    toast("Room cleared. "+Number(result.removed||0)+" messages removed.");
  } catch (error) {
    toast(error.message);
  }
}

async function applyRoomClearNotice(notice,roomId=state.currentRoom){
  const noticeId=String(notice?.id||"");
  if(!notice||String(state.lastRoomClearNoticeId||"")===noticeId)return false;
  const targetRoomId=String(roomId||"");
  await mcClearRoomHistory(targetRoomId).catch(()=>false);
  state.messages=(state.messages||[]).filter(message=>String(message.roomId)!==targetRoomId);
  roomHistoryState={roomId:targetRoomId,oldestId:"",hasMore:false,loading:false};
  if(mcGetById("messages"))mcGetById("messages").innerHTML="";
  resetRoomMessageIdSet(targetRoomId,[]);
  state.lastRoomClearNoticeId=noticeId;
  appendMessage({...notice,system:true});
  await mcPersistRoomMessage({...notice,system:true}).catch(()=>{});
  return true;
}

function canEditRoomFromMenu(room){
  if(!room||!state.user)return false;
  // A room-specific role must win over the role cached for the currently open room.
  const role=String(room.myRole||room.my_role||(String(state.currentRoom)===String(room.id)?state.currentRoomRole:"")||"USER").toUpperCase();
  const ownerId=room.ownerId??room.owner_id??room.createdBy??room.created_by;
  return ["ROOM_OWNER","ROOM_ADMIN"].includes(role)||
    (ownerId!=null&&String(ownerId)===String(state.user.id))||
    canFeature("edit_room");
}
async function toggleRoomPinById(roomId){
  if(!canFeature("pin_rooms")){toast("Room pinning has not been granted to your rank.");return;}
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
  if(room.isDefault || /^main room$/i.test(String(room.name||"").trim())){toast("Default system rooms are protected.");return;}
  const ranks=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
  const rankLabels={MEMBER:"User",VIP:"VIP",VERIFIED:"Verified",PREMIUM:"Premium",EMERALD:"Emerald",MOD:"Mod",ADMIN:"Admin",SUPER_ADMIN:"Super Admin",ELITE:"Elite",GUARDIAN:"Guardian",COOWNER:"CoOwner",OWNER:"Owner",DEVELOPER:"Developer"};
  const savedRequiredRank=rankSystem.normalize(room.rankRequired||"MEMBER");
  const rankChoices=ranks.includes(savedRequiredRank)?ranks:[savedRequiredRank,...ranks];
  const savedAgeCriteria=Number(room.minAge??0)>=20?"adult":Number(room.maxAge??120)<=19?"teen":"global";
  const initialPhoto=String(room.banner||"");
  showCompactActionPanel(`
    <div class="room-editor room-editor-edit">
      <div class="room-editor-fields">
        <label>Room name<input id="rn" maxlength="50" required value="${esc(room.name||"")}" placeholder="Room name"></label>
        <div class="room-editor-photo-field">
          <span class="room-editor-photo-label">Room profile photo</span>
          <div class="room-editor-photo-row">
            <div class="room-editor-photo-preview" id="roomPhotoPreview">${initialPhoto?`<img src="${esc(initialPhoto)}" alt="Room profile photo">`:'<span aria-hidden="true">▧</span>'}</div>
            <input id="roomPictureEdit" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden style="display:none!important">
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
  const editorLayer=mcGetById("mcCompactActionPanel");
  if(editorLayer){editorLayer.classList.add("mc-room-editor-panel");editorLayer.style.width="min(430px,calc(100vw - 24px))";editorLayer.style.maxHeight="calc(100dvh - var(--mc-site-header-height,64px) - 20px)";}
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

async function openRoomStaffList(roomId=state.currentRoom){
  const room=state.rooms.find(r=>String(r.id)===String(roomId));
  if(!room)return;
  const render=staff=>{
    const labels={ROOM_OWNER:"Room Owner",ROOM_ADMIN:"Room Admin",ROOM_MODERATOR:"Room Moderator"};
    const rows=(staff||[]).map(item=>{
      const user=item?.user||{};
      return '<article class="mc-room-staff-row">'+avatar(user)+'<div class="mc-room-staff-user"><b>'+esc(user.displayName||user.username||"Member")+'</b><small>@'+esc(user.username||"unknown")+'</small></div><span class="mc-room-staff-role">'+esc(labels[item?.role]||"Room Staff")+'</span></article>';
    }).join("");
    showCompactActionPanel('<section class="mc-room-staff-list"><h2>👥 Room staff</h2><div class="mc-room-staff-rows">'+(rows||'<p class="muted">No room staff have been assigned yet.</p>')+'</div></section>');
    const styleId="mc-room-staff-list-style";
    if(!document.getElementById(styleId)){
      const style=document.createElement("style");style.id=styleId;
      style.textContent=".mc-room-staff-list{display:flex;flex-direction:column;gap:7px}.mc-room-staff-list h2{margin:0 28px 3px 0}.mc-room-staff-rows{display:flex;flex-direction:column;gap:5px;max-height:min(58dvh,440px);overflow:auto;overscroll-behavior:contain}.mc-room-staff-row{display:flex;align-items:center;gap:8px;min-width:0;padding:7px 8px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:9px;background:var(--panel-2,rgba(255,255,255,.035))}.mc-room-staff-row .avatar{width:30px;height:30px;flex:0 0 30px}.mc-room-staff-user{display:flex;flex:1;flex-direction:column;min-width:0;gap:2px}.mc-room-staff-user b{font-size:11px;overflow-wrap:anywhere}.mc-room-staff-user small{font-size:10px;color:var(--muted,#9aa8ba)}.mc-room-staff-role{font-size:9px;font-weight:750;color:var(--accent,var(--accent-color,#9ab9ef));text-align:right}";
      document.head.appendChild(style);
    }
  };
  showCompactActionPanel('<section class="mc-room-staff-list"><h2>👥 Room staff</h2><p class="muted">Loading room staff…</p></section>');
  try{
    const data=await api(`/api/rooms/${encodeURIComponent(roomId)}/staff`);
    render(Array.isArray(data?.staff)?data.staff:[]);
  }catch(error){
    showCompactActionPanel('<section class="mc-room-staff-list"><h2>👥 Room staff</h2><p class="muted">Could not load room staff. Please try again.</p></section>');
    console.warn("Room staff list failed:",error?.message||error);
  }
}

async function showInvite(roomOrId=state.currentRoom) {
  const room=roomOrId&&typeof roomOrId==="object"?roomOrId:state.rooms.find(r=>String(r.id)===String(roomOrId));
  if(!room)return;
  if(room.public!==false){showCompactActionPanel("<div class=\"room-code-share\"><h2>🔐 Room code</h2><p class=\"muted\">This room is public and does not need an access code.</p></div>");return;}
  if(String(room.ownerId||"")!==String(state.user?.id)&&!["OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank))){toast("Only the room owner, Owner, or Developer can view this room code.");return;}
  const code=String(room.roomCode||"").trim();
  if(!/^\d{5} \d{5}$/.test(code)){toast("Room code is not available yet. Refresh the room list and try again.");return;}
  showCompactActionPanel("<div class=\"room-code-share\"><h2>🔐 Room code</h2><p class=\"muted\">Share this code with people you want to invite to "+esc(room.name||"this room")+". They can enter it from the Rooms panel.</p><div class=\"room-code-display\" id=\"roomCodeDisplay\">"+esc(code)+"</div><div class=\"toolbar\"><button type=\"button\" class=\"primary\" id=\"copyRoomCode\">⧉ Copy room code</button></div></div>");
  // Use the shared compact panel placement directly below the site header.
  // A legacy left-offset class made this panel sit over the chat content.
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
  const allowedThemes=ROOM_THEMES.map(item=>item.id);
  theme=String(theme||state.user?.settings?.theme||state.user?.theme||'obsidian').toLowerCase();
  theme=allowedThemes.includes(theme)?theme:'obsidian';
  document.documentElement.dataset.theme=theme;
  document.body.dataset.theme=theme;
  // Keep the browser status/navigation chrome aligned with the selected palette.
  const selectedPalette=ROOM_THEMES.find(item=>item.id===theme)?.palette;
  // Publish the selected palette directly on the root element. Legacy
  // KnightPulse components consume --kp-* tokens, so keep both token sets
  // synchronized at the point the account theme is applied.
  if(selectedPalette){
    const root=document.documentElement;
    const tokenMap={
      "--bg":selectedPalette.bg,"--bg-deep":selectedPalette.deep,
      "--panel":selectedPalette.panel,"--panel-2":selectedPalette.panel2,
      "--panel-3":selectedPalette.panel3,"--text":selectedPalette.text,
      "--muted":selectedPalette.muted,"--accent":selectedPalette.accent,
      "--accent-2":selectedPalette.accent2,"--accent-soft":selectedPalette.soft,
      "--border":selectedPalette.border,"--border-strong":selectedPalette.borderStrong,
      "--bubble":selectedPalette.bubble,"--mine":selectedPalette.mine,
      "--kp-void":selectedPalette.deep,"--kp-night":selectedPalette.bg,
      "--kp-surface":selectedPalette.panel,"--kp-raised":selectedPalette.panel2,
      "--kp-raised2":selectedPalette.panel3,"--kp-line":selectedPalette.border,
      "--kp-line-hot":selectedPalette.borderStrong,"--kp-ink":selectedPalette.text,
      "--kp-muted":selectedPalette.muted,"--kp-blue":selectedPalette.accent,
      "--kp-blue2":selectedPalette.accent2,"--kp-gold":selectedPalette.accent2,
      "--kp-gold-soft":selectedPalette.soft,"--kp-mint":selectedPalette.accent2,
      "--kp-red":selectedPalette.accent2,"--button-accent":selectedPalette.accent,
      "--bubble-own":selectedPalette.mine,"--bubble-other":selectedPalette.bubble,
      "--ml-accent":selectedPalette.accent,"--ml-glow":selectedPalette.soft,
      "--ml-line":selectedPalette.border,"--ml-panel":selectedPalette.panel,
      "--ml-panel2":selectedPalette.panel2,"--panel-bg":selectedPalette.panel,
      "--card-bg":selectedPalette.panel2,"--panel-head-bg":selectedPalette.panel,
      "--surface-2":selectedPalette.panel3,"--surface":selectedPalette.panel2,
      "--effect-bg":selectedPalette.panel2,"--accent-border":selectedPalette.borderStrong,
      "--mc-glass-bg":selectedPalette.panel,"--mc-glass-hover":selectedPalette.panel2,
      "--mc-glass-line":selectedPalette.borderStrong
    };
    for(const [name,value] of Object.entries(tokenMap)) root.style.setProperty(name,value,"important");
  }
  const browserThemeColor=document.querySelector('meta[name="theme-color"]');
  if(browserThemeColor&&selectedPalette?.bg) browserThemeColor.setAttribute("content",selectedPalette.bg);
  const st=state.user?.settings||{};
  document.documentElement.style.setProperty('--username-color',st.usernameColor||'');
  document.documentElement.style.setProperty('--profile-color',state.user?.profileColor||'');
  document.documentElement.style.setProperty('--profile-accent',state.user?.profileAccentColor||st.profileAccentColor||'');
  document.documentElement.style.setProperty('--bubble-color',st.bubbleColor||'');
  document.documentElement.style.setProperty('--chat-font',st.chatFont||'Inter');
  document.documentElement.style.setProperty('--chat-size',st.fontSize==='large'?'1.08em':st.fontSize==='small'?'.94em':'1em');
  document.documentElement.classList.toggle('compact-chat',!!st.compactMode);
  document.documentElement.dataset.effects=st.messageEffects||'none';
}

async function loadSettings(){
  // Settings and session metadata are independent; fetch them together so
  // the second request does not make the entire screen wait in series.
  const [r,sessionData]=await Promise.all([
    api('/api/settings'),
    api('/api/security/sessions').catch(()=>({sessions:[]}))
  ]);
  const s=r.settings||{};
  const np=s.notificationPrefs||{};
  const sessions=sessionData.sessions||[];
  mcGetById('settings').innerHTML=`
    <div class="grid2">
      <div class="panel"><h3>🔒 Privacy & visibility</h3><label><input type="checkbox" id="setLastSeen" ${s.lastSeen!==false?'checked':''}> Show last seen</label><label><input type="checkbox" id="setOnline" ${s.online!==false?'checked':''}> Show online status</label><button class="primary" id="savePrivacy">Save privacy</button></div>
    </div>
    <div class="panel"><h3>🔔 Notifications</h3><p class="muted">Turn off notification types you do not want to receive.</p><label><input type="checkbox" id="nMessages" ${np.messages!==false?'checked':''}> Private messages</label><label><input type="checkbox" id="nMentions" ${np.mentions!==false?'checked':''}> Mentions</label><label><input type="checkbox" id="nReplies" ${np.replies!==false?'checked':''}> Replies</label><label><input type="checkbox" id="nSecurity" ${np.security!==false?'checked':''}> Security alerts</label><label><input type="checkbox" id="nStaff" ${np.staff!==false?'checked':''}> Staff / reports</label><label><input type="checkbox" id="nGamification" ${np.gamification!==false?'checked':''}> Gold / level</label><label><input type="checkbox" id="nOther" ${np.other!==false?'checked':''}> Other notifications</label><label><input type="checkbox" id="nProfileViews" ${np.profileViews!==false?'checked':''}> Profile view notifications</label><button class="primary" id="saveNotifications">Save notifications</button></div>
    <div class="panel"><h3>🛡️ Security & sessions</h3><p class="muted">${sessions.length} active session record${sessions.length===1?'':'s'}.</p><button class="mini" id="viewLoginHistory">View login history</button><button class="mini danger" id="logoutAllDevices">Log out all other devices</button></div>
<div class="panel danger-panel"><h3>⚠️ Account actions</h3><p class="muted">Deleting your account removes your account and personal conversations permanently.</p><button class="mini danger" onclick="deleteAccount()">Delete my account</button></div>
`;
  applyTheme(s.theme||state.user?.theme||'obsidian');
   mcGetById('savePrivacy').onclick=async()=>{try{await api('/api/profile',{method:'PUT',body:JSON.stringify({privacy:{lastSeen:mcGetById('setLastSeen').checked,online:mcGetById('setOnline').checked}})});toast('Privacy saved.');}catch(e){toast(e.message)}};
  mcGetById('saveNotifications').onclick=async()=>{await api('/api/notifications/preferences',{method:'PUT',body:JSON.stringify({messages:mcGetById('nMessages').checked,mentions:mcGetById('nMentions').checked,replies:mcGetById('nReplies').checked,security:mcGetById('nSecurity').checked,staff:mcGetById('nStaff').checked,gamification:mcGetById('nGamification').checked,other:mcGetById('nOther').checked,profileViews:mcGetById('nProfileViews').checked})});toast('Notification preferences saved.');};
  mcGetById('viewLoginHistory').onclick=async()=>{try{const h=await api('/api/security/login-history');modal(`<div class="mcuc-compact mc-login-history"><h2>Login history</h2><p class="muted">Recent sign-ins and the approximate location reported by your connection.</p><div class="mc-login-history-list">${(h.history||[]).map(x=>{const at=new Date(Number(x.time)||x.time||Date.now());const date=Number.isNaN(at.getTime())?'Unknown date':at.toLocaleDateString();const time=Number.isNaN(at.getTime())?'Unknown time':at.toLocaleTimeString();return `<div class="card"><b>${esc(date)}</b><div class="muted">Time: ${esc(time)}</div><div>Device: ${esc(x.device||'Unknown device')}</div><div>Browser: ${esc(x.browser||'Unknown browser')}</div><div>Location: ${esc(x.location||'Unavailable')}</div></div>`;}).join('')||'<p class="muted">No login history yet.</p>'}</div></div>`);}catch(e){toast(e.message||'Could not load login history.');}};
  mcGetById('logoutAllDevices').onclick=async()=>{if(!confirm('Log out all other devices? This device will stay signed in.'))return;try{const result=await api('/api/security/logout-all',{method:'POST'});if(result.token)safeStorage.setItem('mc_token',result.token);location.reload();}catch(e){toast(e.message)}};
}



if("serviceWorker" in navigator){window.addEventListener("load",()=>{registerSiteNotificationWorker().catch(error=>console.warn("Service worker update check failed:",error));},{once:true});}

// Native install prompt for supported browsers; iOS uses Share > Add to Home Screen.
let mcDeferredInstallPrompt=null;
function mcSetupPwaInstall(){
 const button=document.getElementById("installAppButton");if(!button)return;
 const standalone=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
 if(standalone){button.hidden=true;return;}
 const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
 if(isIOS){button.hidden=false;button.textContent="＋ Add Mal Chat to Home Screen";}
 window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();mcDeferredInstallPrompt=event;button.hidden=false;button.textContent="Install Maleficent Chat";});
 window.addEventListener("appinstalled",()=>{mcDeferredInstallPrompt=null;button.hidden=true;if(typeof toast==="function")toast("Maleficent Chat installed successfully!");});
 button.addEventListener("click",async()=>{
  if(mcDeferredInstallPrompt){mcDeferredInstallPrompt.prompt();const choice=await mcDeferredInstallPrompt.userChoice.catch(()=>null);if(choice?.outcome==="accepted")button.hidden=true;mcDeferredInstallPrompt=null;return;}
  alert(isIOS?"To install Mal Chat on iPhone: tap Share, then choose Add to Home Screen.":"To install Mal Chat: open your browser menu (⋮) and choose Install app or Add to Home screen.");
 });
}
window.addEventListener("DOMContentLoaded",mcSetupPwaInstall,{once:true});


(function installCompactReactionStyles(){if(document.getElementById("mc-compact-reaction-styles"))return;const s=document.createElement("style");s.id="mc-compact-reaction-styles";s.textContent=".msg-body{position:relative}.reaction{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-height:0;margin-top:2px}.reaction-badges{display:flex;flex-wrap:wrap;gap:4px}.reaction-badge{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--border,rgba(150,150,170,.25));border-radius:999px;padding:2px 7px;background:var(--surface-secondary,rgba(120,120,140,.12));color:var(--text-primary,inherit);font:inherit;font-size:11px;line-height:1.35;cursor:pointer}.reaction-badge.is-own{border-color:var(--mc-accent,#a78bfa);background:color-mix(in srgb,var(--mc-accent,#a78bfa) 15%,transparent)}.reaction-picker{position:absolute;z-index:80;left:0;bottom:calc(100% + 5px);display:flex;align-items:center;gap:2px;max-width:min(94vw,310px);padding:5px 7px;border:1px solid var(--border-strong,var(--border,rgba(150,150,170,.4)));border-radius:999px;background:var(--surface,rgba(20,22,30,.96));box-shadow:0 5px 18px rgba(0,0,0,.28);backdrop-filter:blur(12px)}.reaction-picker.hidden{display:none!important}.reaction-picker button{width:32px;height:32px;flex:0 0 32px;padding:0;border:0;border-radius:50%;background:transparent;font-size:20px;line-height:1;cursor:pointer}.reaction-picker button:active{transform:scale(1.18)}";document.head.appendChild(s);})();
function toggleReactionPicker(id,closeOnly=false){
 const picker=document.getElementById("reactionPicker-"+id);
 if(!picker)return;
 const message=document.querySelector('.msg[data-mid="'+CSS.escape(String(id))+'"]');
 const restore=()=>{
  if(message&&picker.parentElement===document.body){
   const host=message.querySelector(".reaction");
   if(host)host.appendChild(picker);
  }
  picker.classList.add("hidden");
  ["position","left","right","top","bottom","z-index","max-width","max-height","overflow-y","transform","pointer-events"].forEach(key=>picker.style.removeProperty(key));
 };
 if(closeOnly){restore();return;}
 document.querySelectorAll(".reaction-picker:not(.hidden)").forEach(node=>{
  if(node!==picker){
   const owner=document.querySelector('.msg[data-mid="'+CSS.escape(String(node.id.replace(/^reactionPicker-/,"")))+'"]');
   const host=owner?.querySelector(".reaction");
   if(host&&node.parentElement===document.body)host.appendChild(node);
   node.classList.add("hidden");
   ["position","left","right","top","bottom","z-index","max-width","max-height","overflow-y","transform","pointer-events"].forEach(key=>node.style.removeProperty(key));
  }
 });
 if(!picker.classList.contains("hidden")){restore();return;}
 if(!message)return;
 // Portal the picker to the document body so no scrolling/overflow container can crop it.
 document.body.appendChild(picker);
 picker.classList.remove("hidden");
 const vv=window.visualViewport;
 const viewportLeft=vv?vv.offsetLeft:0;
 const viewportTop=vv?vv.offsetTop:0;
 const viewportWidth=vv?vv.width:document.documentElement.clientWidth;
 const viewportHeight=vv?vv.height:document.documentElement.clientHeight;
 const messagesArea=document.getElementById("messages")?.getBoundingClientRect();
 const composerTop=document.getElementById("composer")?.getBoundingClientRect().top;
 const safeBottom=Math.min(
  viewportTop+viewportHeight,
  messagesArea?.bottom??viewportTop+viewportHeight,
  Number.isFinite(composerTop)?composerTop-8:viewportTop+viewportHeight
 );
 picker.style.setProperty("position","fixed","important");
 picker.style.setProperty("z-index","2147483647","important");
 picker.style.setProperty("left","0px","important");
 picker.style.setProperty("right","auto","important");
 picker.style.setProperty("top","0px","important");
 picker.style.setProperty("bottom","auto","important");
 picker.style.setProperty("max-width",Math.max(180,viewportWidth-16)+"px","important");
 picker.style.setProperty("transform","none","important");
 picker.style.setProperty("pointer-events","auto","important");
 const bounds=picker.getBoundingClientRect();
 const anchor=message.getBoundingClientRect();
 const left=viewportLeft+Math.max(8,Math.min(viewportWidth-bounds.width-8,anchor.left-viewportLeft));
 const top=Math.max(viewportTop+8,anchor.bottom+10);
 const availableHeight=Math.max(0,safeBottom-top-8);
 // Keep the picker below its message and stop its lower edge above the composer.
 picker.style.setProperty("max-height",Math.round(availableHeight)+"px","important");
 picker.style.setProperty("overflow-y","auto","important");
 picker.style.setProperty("left",Math.round(left)+"px","important");
 picker.style.setProperty("top",Math.round(top)+"px","important");
}
if(!document.getElementById("mc-reaction-users-style")){const style=document.createElement("style");style.id="mc-reaction-users-style";style.textContent=" .mc-reaction-users{display:grid;gap:8px}.mc-reaction-users-list{display:grid;gap:3px;max-height:55vh;overflow:auto}.mc-reaction-user{display:flex;align-items:center;gap:10px;width:100%;padding:8px 2px;border:0;border-bottom:1px solid var(--border,rgba(128,128,128,.15));background:transparent;color:inherit;text-align:left}.mc-reaction-user img,.mc-reaction-user-fallback{width:38px;height:38px;border-radius:50%;object-fit:cover;flex:none}.mc-reaction-user-fallback{display:grid;place-items:center;background:var(--panel-2,#333);font-weight:800}.mc-reaction-user span:last-child{display:grid;gap:2px}.mc-reaction-user small{color:var(--muted,#999)}";document.head.appendChild(style);}

async function showReactionUsers(messageId,emoji){try{const data=await api("/api/messages/"+encodeURIComponent(messageId)+"/reactions/users?emoji="+encodeURIComponent(emoji)),users=data.users||[];modal('<section class="mc-reaction-users"><h2>'+esc(emoji)+' Reactions</h2><p class="muted">'+users.length+' people</p><div class="mc-reaction-users-list">'+(users.map(u=>'<button type="button" class="mc-reaction-user" data-reaction-user="'+esc(u.id)+'">'+(u.avatar?'<img src="'+esc(u.avatar)+'" alt="">':'<span class="mc-reaction-user-fallback">'+esc((u.username||"?").slice(0,1).toUpperCase())+'</span>')+'<span><b>'+esc(u.displayName||u.username||"Member")+'</b><small>@'+esc(u.username||"member")+'</small></span></button>').join("")||'<p class="muted">No reactions yet.</p>')+'</div></section>');document.querySelectorAll("[data-reaction-user]").forEach(b=>b.onclick=()=>{const u=users.find(x=>String(x.id)===b.dataset.reactionUser);if(u&&typeof window.renderUserProfileModal==="function")window.renderUserProfileModal(u,{});});}catch(error){toast(error.message||"Could not load reactions.");}}
(function setupCompactMessageReactions(){
 if(window.__mcCompactReactionsBound)return;window.__mcCompactReactionsBound=true;
 const gesture={timer:null,x:0,y:0,message:null,fired:false};
 const findMessage=target=>{
  if(!(target instanceof Element)||target.closest("button,a,input,textarea,select,video,audio,[contenteditable='true'],.reaction,.message-actions-menu"))return null;
  const message=target.closest(".msg[data-mid]");
  return message&&!message.closest("#dmMessages")?message:null;
 };
 const clear=()=>{if(gesture.timer)clearTimeout(gesture.timer);gesture.timer=null;gesture.message=null;gesture.fired=false;};
 document.addEventListener("pointerdown",event=>{
  const message=findMessage(event.target);if(!message||event.button!==0)return;
  clear();gesture.x=event.clientX;gesture.y=event.clientY;gesture.message=message;gesture.fired=false;
  gesture.timer=setTimeout(()=>{gesture.timer=null;gesture.fired=true;toggleReactionPicker(message.dataset.mid);},550);
 },{capture:true,passive:true});
 document.addEventListener("pointermove",event=>{
  if(gesture.timer&&(Math.abs(event.clientX-gesture.x)>16||Math.abs(event.clientY-gesture.y)>16))clear();
 },{capture:true,passive:true});
 document.addEventListener("pointerup",()=>{if(gesture.fired){gesture.fired=false;gesture.message=null;}else clear();},{capture:true,passive:true});
 document.addEventListener("pointercancel",clear,{capture:true,passive:true});
 document.addEventListener("contextmenu",event=>{
  const message=findMessage(event.target);if(!message)return;
  event.preventDefault();event.stopPropagation();clear();toggleReactionPicker(message.dataset.mid);
 },{capture:true});
 document.addEventListener("click",event=>{
  const target=event.target instanceof Element?event.target:null;
  if(target&&!target.closest(".reaction,.reaction-picker"))document.querySelectorAll(".reaction-picker:not(.hidden)").forEach(node=>node.classList.add("hidden"));
 },true);
})();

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
    if(report.kind==="profile"){
      const reportedUserId=String(report.reportedUserId||"");
      if(!reportedUserId){toast("The reported account is no longer available.");return;}
      if(typeof openUser==="function"){openUser(reportedUserId);return;}
      toast("Could not open the reported profile.");
      return;
    }
    const isNews=report.kind==="news",snap=isNews?(report.newsSnapshot||{}):(report.messageSnapshot||{}),attachment=snap.attachment||{},url=String(attachment.url||"");
    let media="";
    if((url.startsWith("http://")||url.startsWith("https://")||url.startsWith("/uploads/"))){
      const safe=esc(url),type=String(attachment.type||"").toLowerCase();
      if(type.startsWith("image/"))media=`<img class="mc-report-evidence-media" src="${safe}" alt="Reported media">`;
      else if(type.startsWith("video/"))media=`<video class="mc-report-evidence-media" controls preload="metadata" src="${safe}"></video>`;
      else if(type.startsWith("audio/"))media=`<audio controls src="${safe}"></audio>`;
      else media=`<a href="${safe}" target="_blank" rel="noopener">Open reported attachment</a>`;
    }
    showCompactActionPanel(`<section class="mc-report-evidence mc-report-evidence-compact"><h2>📎 Report Evidence</h2><div class="mc-report-evidence-meta"><b>${isNews?"📰 "+esc(snap.title||"Reported news post"):"@"+esc(report.reportedUserUsername||snap.username||"Unknown")}</b><small>${esc(report.category||"Reported message")} · ${esc(fmt(report.time))}</small></div><div class="mc-report-evidence-message">${esc(isNews?(snap.body||"News content unavailable"):(snap.text||report.messagePreview||"Message content unavailable"))}</div>${isNews&&snap.author?"<small>Posted by "+esc(snap.author)+"</small>":""}${media}<p><b>Report reason</b><br>${esc(report.reason||"No reason provided")}</p>${report.assignedToUsername?'<small>Assigned to @'+esc(report.assignedToUsername)+'</small>':''}</section>`);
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

// Signal readiness only after the complete application bundle has evaluated.
window.__MC_APP_READY__ = true;


/* AI Tone Fixer: panels are docked immediately above each composer. */
(function installMCToneFixer(){
 if(window.__mcToneFixerInstalled)return;
 window.__mcToneFixerInstalled=true;
 const toneNames=["Polite","Funny","Serious","Professional"];
 function ensurePanel(form,channel){
  if(!form)return null;
  let panel=form.previousElementSibling;
  if(!panel||!panel.classList.contains("mc-tone-panel")||panel.dataset.channel!==channel){
   panel=document.createElement("section");
   panel.className="mc-tone-panel hidden";
   panel.dataset.channel=channel;
   panel.innerHTML='<div class="mc-tone-options"><div class="mc-tone-heading">Choose tone</div><div class="mc-tone-buttons">'+toneNames.map(t=>'<button type="button" data-mc-tone="'+t.toLowerCase()+'">'+t+'</button>').join("")+'</div></div><div class="mc-tone-result hidden"><div class="mc-tone-heading">AI rewritten message</div><div class="mc-tone-rewritten" aria-live="polite"></div><div class="mc-tone-actions"><button type="button" data-mc-tone-retry>Try again</button><button type="button" data-mc-tone-use>Use this</button></div></div><div class="mc-tone-error hidden" role="alert"></div>';
   form.parentNode.insertBefore(panel,form);
  }
  return panel;
 }
 function inputFor(form,channel){return form.querySelector(channel==="dm"?"#dmText":"#message");}
 async function rewrite(form,panel,tone,channel){
  const input=inputFor(form,channel),draft=String(input?.value||"").trim();
  const error=panel.querySelector(".mc-tone-error"),result=panel.querySelector(".mc-tone-result"),options=panel.querySelector(".mc-tone-options");
  if(!draft){error.textContent="Write a message first.";error.classList.remove("hidden");return;}
  error.classList.add("hidden");options.classList.add("hidden");result.classList.remove("hidden");
  const rewritten=panel.querySelector(".mc-tone-rewritten");rewritten.textContent="Rewriting…";
  panel.querySelectorAll("button").forEach(b=>b.disabled=true);
  try{
   const body={channel,tone,text:draft};
   if(channel==="room")body.roomId=String(state.currentRoom||"");
   else body.peerId=String(form.dataset.peerId||state.dmUserId||"");
   const response=await api("/api/ai/tone",{method:"POST",body:JSON.stringify(body)});
   rewritten.textContent=String(response.rewritten||"");
   panel.dataset.lastTone=tone;panel.dataset.sourceDraft=draft;
   panel.querySelectorAll("button").forEach(b=>b.disabled=false);
  }catch(err){
   result.classList.add("hidden");options.classList.remove("hidden");
   error.textContent=err?.message||"Could not rewrite this message.";error.classList.remove("hidden");
   panel.querySelectorAll("button").forEach(b=>b.disabled=false);
  }
 }
 document.addEventListener("click",async event=>{
  const trigger=event.target.closest?.(".mc-tone-trigger");
  if(trigger){
   event.preventDefault();event.stopPropagation();
   const form=trigger.closest("form"),channel=trigger.dataset.mcToneChannel||"room";
   if(!form)return;
   const panel=ensurePanel(form,channel);panel.classList.toggle("hidden");
   if(!panel.classList.contains("hidden")){panel.querySelector(".mc-tone-options").classList.remove("hidden");panel.querySelector(".mc-tone-result").classList.add("hidden");panel.querySelector(".mc-tone-error").classList.add("hidden");}
   return;
  }
  const toneButton=event.target.closest?.("[data-mc-tone]");
  if(toneButton){const panel=toneButton.closest(".mc-tone-panel"),form=panel?.nextElementSibling;if(panel&&form?.matches("form"))await rewrite(form,panel,toneButton.dataset.mcTone,panel.dataset.channel);return;}
  const retry=event.target.closest?.("[data-mc-tone-retry]");
  if(retry){const panel=retry.closest(".mc-tone-panel"),form=panel?.nextElementSibling;if(panel&&form?.matches("form"))await rewrite(form,panel,panel.dataset.lastTone,panel.dataset.channel);return;}
  const use=event.target.closest?.("[data-mc-tone-use]");
  if(use){
   const panel=use.closest(".mc-tone-panel"),form=panel?.nextElementSibling,channel=panel?.dataset.channel,input=form&&inputFor(form,channel),rewritten=panel?.querySelector(".mc-tone-rewritten")?.textContent||"";
   if(input&&rewritten&&rewritten!=="Rewriting…"){input.value=rewritten;input.dispatchEvent(new Event("input",{bubbles:true}));panel.classList.add("hidden");input.focus();}
  }
 });
 document.addEventListener("click",event=>{
  const panel=event.target.closest?.(".mc-tone-panel"),trigger=event.target.closest?.(".mc-tone-trigger");
  if(!panel&&!trigger)document.querySelectorAll(".mc-tone-panel:not(.hidden)").forEach(p=>p.classList.add("hidden"));
 });
 const css=document.createElement("style");
 css.textContent=".mc-tone-trigger{flex:0 0 38px;min-width:38px;height:38px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:11px;background:var(--surface-2,rgba(255,255,255,.07));color:var(--text,inherit);font-size:18px}.mc-tone-panel{display:grid;gap:10px;margin:8px 0;padding:11px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:14px;background:var(--panel-bg,var(--card-bg,rgba(20,25,38,.96)));box-shadow:0 5px 18px rgba(0,0,0,.16)}.mc-tone-panel.hidden{display:none!important}.mc-tone-heading{font-size:13px;font-weight:750;margin-bottom:8px}.mc-tone-buttons{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.mc-tone-buttons button,.mc-tone-actions button{min-height:36px;padding:7px 5px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:9px;background:var(--surface-2,rgba(255,255,255,.07));color:var(--text,inherit);font-size:12px}.mc-tone-rewritten{padding:10px;border-radius:10px;background:var(--surface-2,rgba(255,255,255,.07));white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;min-height:42px}.mc-tone-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:8px}.mc-tone-actions [data-mc-tone-use]{background:var(--accent,rgba(100,150,220,.2));font-weight:700}.mc-tone-error{font-size:12px;color:var(--danger,#ef7777)}@media(max-width:420px){.mc-tone-buttons button{font-size:11px;padding:6px 2px}}";
 document.head.appendChild(css);
 // PM tone panel is a separate flex item above the composer. Give it its own
 // bounded scroll area so the modal's clipped message viewport cannot cover it.
 const dmDockStyle=document.createElement("style");
 dmDockStyle.id="mcDMTonePanelDockStyle";
 dmDockStyle.textContent="#modalBody:has(#dmForm)>.mc-tone-panel:not(.hidden){position:relative!important;inset:auto!important;z-index:8!important;flex:0 1 auto!important;min-height:0!important;max-height:min(34dvh,240px)!important;overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important;box-sizing:border-box!important;margin:0 10px 6px!important;}";
 document.head.appendChild(dmDockStyle);
})();


if(typeof window.ownerFeatureGrantsSpace!=="function"){
 window.ownerFeatureGrantsSpace=async function(){
  const data=await api("/api/owner/feature-grants"),ranks=data.ranks||[],current=data.grants||{};
  const rows=[
   {key:"ai_tone_fixer_room",label:"AI Tone Fixer — Room Chat",group:"Room Chat"},
   {key:"react_message",label:"Message Reactions",group:"Room Chat"},
   {key:"room_summary",label:"Room Summary",group:"Room Chat"},
   {key:"font_size",label:"Font Size",group:"Room Chat"},
   {key:"ai_tone_fixer_dm",label:"AI Tone Fixer — DMs",group:"Private Messages"},
   {key:"story_view",label:"View Stories",group:"Stories"},
   {key:"story_post",label:"Post Stories",group:"Stories"},
   {key:"manage_stories",label:"Manage Stories",group:"Stories"},
    {key:"manage_log_management",label:"Log Management",group:"Staff Tools"}
  ];
  const options='<option value="">Off</option>'+ranks.map(rank=>'<option value="'+esc(rank)+'">'+esc(rank.replaceAll("_"," "))+'+</option>').join("");
  const content='<section class="mc-feature-grants"><p class="muted">Choose the minimum rank. That rank and every higher rank will receive access.</p>'+["Room Chat","Private Messages","Stories","Staff Tools"].map(group=>'<h3>'+group+'</h3>'+rows.filter(row=>row.group===group).map(row=>'<label class="mc-feature-grant-row"><span>'+row.label+'</span><select data-feature-grant="'+row.key+'">'+options+'</select></label>').join("")).join("")+'<div class="toolbar"><button type="button" class="primary" id="mcSaveChatFeatureGrants">Save access</button></div></section>';
  modal(content);
  rows.forEach(row=>{const select=mcGetById("modalBody")?.querySelector('[data-feature-grant="'+row.key+'"]');if(select)select.value=Array.isArray(current[row.key])&&current[row.key].length?current[row.key][0]:"";});
  mcGetById("mcSaveChatFeatureGrants")?.addEventListener("click",async()=>{
   const button=mcGetById("mcSaveChatFeatureGrants");button.disabled=true;button.textContent="Saving…";
   try{
    const grants={};rows.forEach(row=>{const value=mcGetById("modalBody")?.querySelector('[data-feature-grant="'+row.key+'"]')?.value||"";grants[row.key]=value||null;});
    await api("/api/owner/feature-grants",{method:"PUT",body:JSON.stringify({grants})});
    const expanded={};rows.forEach(row=>{const value=grants[row.key],index=ranks.indexOf(value);expanded[row.key]=index>=0?ranks.slice(index):[];});
    state.featureGrants={...state.featureGrants,...expanded};
    closeModal();toast("Chat feature access saved.");applyFeatureVisibility();
   }catch(error){toast(error.message||"Could not save feature access.");button.disabled=false;button.textContent="Save access";}
  });
  if(!document.getElementById("mcFeatureGrantStyle")){const style=document.createElement("style");style.id="mcFeatureGrantStyle";style.textContent=".mc-feature-grants{display:grid;gap:10px}.mc-feature-grants h3{font-size:14px;margin:8px 0 0}.mc-feature-grant-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:11px}.mc-feature-grant-row span{font-size:13px;font-weight:650}.mc-feature-grant-row select{max-width:145px;min-width:110px}";document.head.appendChild(style);}
 };
}


// DM live-location UI. The selector and active Stop Sharing control are docked
// directly above #dmForm; the composer remains in normal layout and visible.
let mcDMLiveLocationWatchId=null,mcDMLiveLocationPeer="",mcDMLiveLocationShare=null,mcDMLiveLocationPoll=null,mcDMLiveLocationClock=null,mcDMLiveLocationDuration=15;
function mcDMLiveLocationMapHTML(share){
 const lat=Number(share?.latitude),lon=Number(share?.longitude);
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return "";
 const delta=0.008,bbox=[lon-delta,lat-delta,lon+delta,lat+delta].join("%2C");
 const src="https://www.openstreetmap.org/export/embed.html?bbox="+bbox+"&layer=mapnik&marker="+encodeURIComponent(lat+","+lon);
 return '<iframe title="Live location map" loading="lazy" referrerpolicy="no-referrer" src="'+src+'"></iframe>';
}
function mcDMLiveLocationRender(share){
 mcDMLiveLocationShare=share||null;
 const status=mcGetById("dmLiveLocationStatus"),card=mcGetById("dmLiveLocationCard"),panel=mcGetById("dmLiveLocationPanel");
 if(!status||!card)return;
 if(!share){status.classList.add("hidden");card.classList.add("hidden");panel?.classList.add("hidden");return;}
 const mine=String(share.senderId)===String(state.user?.id),remaining=Math.max(0,Number(share.expiresAt)-Date.now());
 if(remaining<=0){if(mcDMLiveLocationWatchId!==null&&navigator.geolocation){navigator.geolocation.clearWatch(mcDMLiveLocationWatchId);mcDMLiveLocationWatchId=null;}mcDMLiveLocationRender(null);return;}
 const mins=Math.floor(remaining/60000),secs=Math.floor(remaining%60000/1000),countdown=mins+":"+String(secs).padStart(2,"0");
 const mapUrl="https://www.openstreetmap.org/?mlat="+encodeURIComponent(Number(share.latitude))+"&mlon="+encodeURIComponent(Number(share.longitude))+"#map=16/"+encodeURIComponent(Number(share.latitude))+"/"+encodeURIComponent(Number(share.longitude));
 card.innerHTML='<div class="mc-dm-live-message-label"><strong>Live location</strong><span class="mc-dm-live-pill">LIVE</span></div><div class="mc-dm-live-map">'+mcDMLiveLocationMapHTML(share)+'</div><div class="mc-dm-live-card-copy"><small>Updated '+(Date.now()-Number(share.updatedAt)<20000?"just now":new Date(Number(share.updatedAt)).toLocaleTimeString())+'</small><small>Sharing ends in '+countdown+'</small><a class="mc-dm-live-open-map" href="'+mapUrl+'" target="_blank" rel="noopener noreferrer">Open in Maps ↗</a></div>';
 card.classList.remove("hidden");
 const messages=mcGetById("dmMessages");
 if(messages&&card.parentElement!==messages)messages.appendChild(card);
 if(messages)messages.scrollTop=messages.scrollHeight;
 const headerStop=mcGetById("dmLiveLocationHeaderStop");
 if(headerStop){
  headerStop.classList.toggle("hidden",!mine);
  headerStop.title=mine?"Stop sharing live location · "+countdown+" remaining":"Stop sharing live location";
 }
 status.classList.add("hidden");
}
async function mcDMLiveLocationRefresh(peerId){
 try{const data=await api("/api/dm/"+encodeURIComponent(peerId)+"/live-location");if(String(state.dmUserId)===String(peerId)){mcDMLiveLocationRender(data.share||null);if(data.share?.isOwner&&mcDMLiveLocationWatchId===null)mcDMLiveLocationStartWatch(peerId,data.share);}}
 catch(error){if(error?.status===403)mcDMLiveLocationRender(null);}
}
function mcDMLiveLocationStartWatch(peerId,share){
 if(!navigator.geolocation||!share?.id)return;
 if(mcDMLiveLocationWatchId!==null)navigator.geolocation.clearWatch(mcDMLiveLocationWatchId);
 mcDMLiveLocationWatchId=navigator.geolocation.watchPosition(async position=>{
  if(!mcDMLiveLocationShare||String(mcDMLiveLocationShare.id)!==String(share.id))return;
  const latitude=position.coords.latitude,longitude=position.coords.longitude;
  try{const data=await api("/api/dm/"+encodeURIComponent(peerId)+"/live-location/"+encodeURIComponent(share.id),{method:"POST",body:JSON.stringify({latitude,longitude})});mcDMLiveLocationRender(data.share);}
  catch(error){toast(error.message||"Live location update failed.");}
 },error=>{console.warn("Live location permission/update:",error.message);},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
}
async function mcSetupDMLiveLocation(peerId,peer){
 const panel=mcGetById("dmLiveLocationPanel"),status=mcGetById("dmLiveLocationStatus"),card=mcGetById("dmLiveLocationCard");
 if(!panel||!status||!card)return;
 mcDMLiveLocationPeer=peerId;
 const unavailable=peerId==="system-bot"||peer?.isAuroraBot||peer?.isPhillipBot;
 panel.classList.toggle("hidden",true);
 const liveTool=mcGetById("dmToolsDrawer")?.querySelector('[data-dm-tool="live-location"]');
 if(liveTool)liveTool.classList.toggle("hidden",unavailable||!canFeature("live_location_sharing"));
 panel.querySelectorAll("[data-live-duration]").forEach(button=>button.addEventListener("click",()=>{mcDMLiveLocationDuration=Number(button.dataset.liveDuration);panel.querySelectorAll("[data-live-duration]").forEach(item=>item.classList.toggle("selected",item===button));}));
 mcGetById("dmLiveLocationClose")?.addEventListener("click",()=>panel.classList.add("hidden"));
 mcGetById("dmLiveLocationStart")?.addEventListener("click",()=>{
  if(!navigator.geolocation){toast("Location sharing is not supported in this browser.");return;}
  const button=mcGetById("dmLiveLocationStart");button.disabled=true;button.textContent="Getting location…";
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const data=await api("/api/dm/"+encodeURIComponent(peerId)+"/live-location",{method:"POST",body:JSON.stringify({durationMinutes:mcDMLiveLocationDuration,latitude:position.coords.latitude,longitude:position.coords.longitude})});
    panel.classList.add("hidden");mcDMLiveLocationRender(data.share);mcDMLiveLocationStartWatch(peerId,data.share);toast("Live location shared in this DM.");
   }catch(error){toast(error.message||"Could not start live location sharing.");}
   finally{button.disabled=false;button.textContent="Share Live Location";}
  },error=>{toast(error.code===1?"Allow location access to share your live location.":"Could not get your current location.");button.disabled=false;button.textContent="Share Live Location";},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 });
 mcGetById("dmLiveLocationHeaderStop")?.addEventListener("click",async()=>{
  const share=mcDMLiveLocationShare;if(!share?.id||String(share.senderId)!==String(state.user?.id))return;
  const button=mcGetById("dmLiveLocationHeaderStop");button.disabled=true;button.textContent="…";
  try{
   await api("/api/dm/"+encodeURIComponent(peerId)+"/live-location/"+encodeURIComponent(share.id)+"/stop",{method:"POST"});
   if(mcDMLiveLocationWatchId!==null){navigator.geolocation.clearWatch(mcDMLiveLocationWatchId);mcDMLiveLocationWatchId=null;}
   mcDMLiveLocationRender(null);toast("Live location sharing stopped.");
  }catch(error){toast(error.message||"Could not stop sharing.");if(button){button.disabled=false;button.textContent="📍̸";}}
 });
 if(mcDMLiveLocationPoll)clearInterval(mcDMLiveLocationPoll);
 if(mcDMLiveLocationClock)clearInterval(mcDMLiveLocationClock);
 await mcDMLiveLocationRefresh(peerId);
 mcDMLiveLocationPoll=setInterval(()=>{if(String(state.dmUserId)===peerId)mcDMLiveLocationRefresh(peerId);},10000);
 mcDMLiveLocationClock=setInterval(()=>{if(mcDMLiveLocationShare)mcDMLiveLocationRender(mcDMLiveLocationShare);},1000);
}
(function installDMLiveLocationTool(){
 if(window.__mcDMLiveLocationToolInstalled)return;window.__mcDMLiveLocationToolInstalled=true;
 document.addEventListener("click",event=>{
  const tool=event.target.closest?.('#dmToolsDrawer [data-dm-tool="live-location"]');if(!tool)return;
  event.preventDefault();event.stopPropagation();
  if(!canFeature("live_location_sharing")){toast("Live location sharing is not available for your rank.");return;}
  if(mcDMLiveLocationPeer==="system-bot"){toast("Live location is available in private conversations only.");return;}
  mcGetById("dmLiveLocationPanel")?.classList.remove("hidden");
 });
 const style=document.createElement("style");style.id="mcDMLiveLocationStyle";
 style.textContent=".mc-dm-live-panel,.mc-dm-live-status,.mc-dm-live-card{position:relative;flex:0 0 auto;margin:6px 10px;padding:10px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:13px;background:var(--panel-bg,var(--card-bg,rgba(20,25,38,.96)));box-shadow:0 3px 12px rgba(0,0,0,.12)}.mc-dm-live-panel.hidden,.mc-dm-live-status.hidden,.mc-dm-live-card.hidden{display:none!important}.mc-dm-live-panel-head,.mc-dm-live-status{display:flex;align-items:center;justify-content:space-between;gap:10px}.mc-dm-live-panel-head button{border:0;background:transparent;color:inherit;font-size:22px}.mc-dm-live-durations{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:9px 0}.mc-dm-live-durations button{min-height:34px;padding:5px 3px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:9px;background:var(--surface-2,rgba(255,255,255,.06));color:var(--text,inherit);font-size:11px}.mc-dm-live-durations button.selected{border-color:var(--accent,#6c9bd2);background:var(--surface-3,rgba(100,150,220,.18))}.mc-dm-live-panel>p{margin:6px 0 0;font-size:11px}.mc-dm-live-panel>#dmLiveLocationStart{width:100%;min-height:36px}.mc-dm-live-card{max-width:min(92%,520px);align-self:flex-start;margin:10px 12px 10px 58px;box-sizing:border-box}.mc-dm-live-message-label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.mc-dm-live-status{display:none!important}.mc-dm-live-header-stop{display:inline-flex!important;align-items:center;justify-content:center;min-width:34px;min-height:34px;border:1px solid rgba(230,75,85,.55)!important;border-radius:10px!important;background:rgba(190,45,58,.16)!important;color:#ff7a83!important;font-size:18px!important}.mc-dm-live-header-stop.hidden{display:none!important}.mc-dm-live-header-stop:disabled{opacity:.65}.mc-dm-live-status-copy{display:grid;gap:3px;min-width:0}.mc-dm-live-status-copy small,.mc-dm-live-card-copy small{font-size:11px;color:var(--muted,#9aa6b5)}.mc-dm-live-status #dmLiveLocationStop{flex:0 0 auto;min-height:36px;padding:7px 12px;border:0;border-radius:9px;background:var(--danger,#b93b4b);color:#fff;font-weight:750}.mc-dm-live-map iframe{display:block;width:100%;height:150px;border:0;border-radius:9px;background:var(--surface-2)}.mc-dm-live-card-copy{display:grid;gap:5px;padding-top:8px}.mc-dm-live-card-copy>div{display:flex;align-items:center;justify-content:space-between}.mc-dm-live-pill{font-size:10px;font-weight:800;letter-spacing:.05em;color:#fff;background:#159b65;border-radius:20px;padding:3px 8px}.mc-dm-live-open-map{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:6px 10px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:9px;color:var(--text,inherit);text-decoration:none;font-size:12px;font-weight:700}.mc-dm-live-open-map:hover{background:var(--surface-2,rgba(255,255,255,.08))}@media(max-height:560px){.mc-dm-live-map iframe{height:105px}}";
 document.head.appendChild(style);
})();


// ==================== MC LIVE WALKIE-TALKIE VOICE ROOM ====================
// Peer-to-peer live audio only. No audio is recorded or written to chat history.
let mcVoiceRoomState=null;
function mcVoiceRoomParticipantsHTML(){
  if(!mcVoiceRoomState)return "";
  const people=[{id:"self",name:String(state.user?.displayName||state.user?.username||"You"),self:true},...Array.from(mcVoiceRoomState.participants.values())];
  return people.map(person=>'<div class="mc-voice-person" data-voice-person="'+(person.self?"self":esc(person.id))+'"><span class="mc-voice-avatar">'+(person.self?"🎙️":"👤")+'</span><span class="mc-voice-person-name">'+esc(person.name||"Participant")+(person.self?" · You":"")+'</span><span class="mc-voice-person-status">'+(person.self?(mcVoiceRoomState.speaking?"Speaking":"Listening"):"Connected")+'</span></div>').join("");
}
function mcVoiceRoomPaint(){
  if(!mcVoiceRoomState)return;
  const list=document.getElementById("mcVoicePeople");
  if(list)list.innerHTML=mcVoiceRoomParticipantsHTML();
  const button=document.getElementById("mcVoiceTalk");
  if(button){
    button.classList.toggle("is-speaking",!!mcVoiceRoomState.speaking);
    button.setAttribute("aria-pressed",String(!!mcVoiceRoomState.speaking));
    button.disabled=!mcVoiceRoomState.localStream||!mcVoiceRoomState.joined;
    const label=button.querySelector("b"),hint=button.querySelector("small");
    if(label)label.textContent=mcVoiceRoomState.speaking?"TAP TO STOP":"TAP TO SPEAK";
    if(hint)hint.textContent=mcVoiceRoomState.speaking?"Tap again to listen":"Tap to start speaking";
  }
  const status=document.getElementById("mcVoiceStatus");
  if(status)status.textContent=mcVoiceRoomState.speaking?"You're speaking · Tap again to listen":"Connected · Tap to speak";
}
function mcVoiceRoomShow(roomName){
  document.getElementById("mcVoiceRoomOverlay")?.remove();
  const overlay=document.createElement("section");
  overlay.id="mcVoiceRoomOverlay";
  overlay.className="mc-voice-overlay";
  overlay.setAttribute("role","dialog");
  overlay.setAttribute("aria-modal","true");
  overlay.setAttribute("aria-label","Voice Room walkie-talkie");
  overlay.innerHTML='<div class="mc-voice-shell"><header class="mc-voice-head"><div><b>🎙️ Voice Room</b><small>'+esc(roomName||"Live walkie-talkie")+'</small></div><button type="button" id="mcVoiceClose" aria-label="Close Voice Room">×</button></header><div class="mc-voice-content"><div class="mc-voice-live"><span class="mc-voice-live-dot"></span><b>LIVE WALKIE-TALKIE</b><small>No chat · No recordings · Live voice only</small></div><div id="mcVoicePeople" class="mc-voice-people"></div><div class="mc-voice-talk-wrap"><button type="button" id="mcVoiceTalk" class="mc-voice-talk" aria-pressed="false" disabled><span>🎙️</span><b>TAP TO SPEAK</b><small>Tap to start speaking</small></button><div id="mcVoiceStatus" class="mc-voice-status" aria-live="polite">Connecting…</div></div></div><footer class="mc-voice-foot"><button type="button" id="mcVoiceLeave" class="mc-voice-leave">Leave Voice Room</button></footer><div id="mcVoiceAudio" class="mc-voice-audio" aria-hidden="true"></div></div>';
  document.body.appendChild(overlay);
  document.getElementById("mcVoiceClose")?.addEventListener("click",()=>mcCloseVoiceRoom());
  document.getElementById("mcVoiceLeave")?.addEventListener("click",()=>mcCloseVoiceRoom());
  const talk=document.getElementById("mcVoiceTalk");
  talk?.addEventListener("click",event=>{
    event.preventDefault();
    if(!mcVoiceRoomState?.localStream||!mcVoiceRoomState.joined)return;
    mcVoiceRoomState.speaking=!mcVoiceRoomState.speaking;
    mcVoiceRoomState.localStream.getAudioTracks().forEach(track=>track.enabled=mcVoiceRoomState.speaking);
    mcVoiceRoomPaint();
  });
  talk?.addEventListener("contextmenu",event=>event.preventDefault());
  mcVoiceRoomPaint();
}
function mcVoiceRoomCleanupPeer(peerId){
  const peer=mcVoiceRoomState?.peers.get(String(peerId));
  if(!peer)return;
  try{peer.pc.ontrack=null;peer.pc.onicecandidate=null;peer.pc.close();}catch{}
  peer.audio?.remove();
  mcVoiceRoomState.peers.delete(String(peerId));
  mcVoiceRoomState.participants.delete(String(peerId));
  mcVoiceRoomPaint();
}
function mcVoiceRoomSendSignal(peerId,signal){
  const current=mcVoiceRoomState;
  if(!current||!state.socket?.connected)return;
  state.socket.emit("voice:signal",{roomId:current.roomId,to:String(peerId),signal});
}
async function mcVoiceRoomCreatePeer(peerId,person,initiator){
  const current=mcVoiceRoomState,key=String(peerId);
  if(!current||current.peers.has(key))return current?.peers.get(key);
  if(!window.RTCPeerConnection)throw new Error("This browser does not support live voice rooms.");
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
  const record={pc,audio:null,pendingIce:current.pendingIce.get(key)||[]};
  current.pendingIce.delete(key);
  current.peers.set(key,record);
  if(person)current.participants.set(key,{id:key,name:person.name||"Participant"});
  current.localStream.getAudioTracks().forEach(track=>pc.addTrack(track,current.localStream));
  pc.onicecandidate=event=>{if(event.candidate)mcVoiceRoomSendSignal(key,{candidate:event.candidate});};
  pc.ontrack=event=>{
    const stream=event.streams?.[0]||new MediaStream([event.track]);
    let audio=record.audio;
    if(!audio){
      audio=document.createElement("audio");audio.autoplay=true;audio.playsInline=true;audio.setAttribute("playsinline","");
      audio.dataset.voicePeer=key;document.getElementById("mcVoiceAudio")?.appendChild(audio);record.audio=audio;
    }
    audio.srcObject=stream;
    audio.play().catch(()=>{const status=document.getElementById("mcVoiceStatus");if(status)status.textContent="Tap the page once to enable incoming audio.";});
  };
  pc.onconnectionstatechange=()=>{
    if(["failed","closed"].includes(pc.connectionState))mcVoiceRoomCleanupPeer(key);
  };
  if(initiator){
    const offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    mcVoiceRoomSendSignal(key,pc.localDescription);
  }
  return record;
}
async function mcVoiceRoomFlushIce(record){
  if(!record?.pc?.remoteDescription)return;
  const pending=record.pendingIce.splice(0);
  for(const candidate of pending){try{await record.pc.addIceCandidate(candidate);}catch(error){console.warn("Voice ICE candidate rejected:",error?.message||error);}}
}
async function mcVoiceRoomHandleSignal(packet){
  const current=mcVoiceRoomState;
  const from=String(packet?.from||""),signal=packet?.signal;
  if(!current||!from||!signal)return;
  try{
    let record=current.peers.get(from);
    if(signal.type==="offer"){
      if(!record)record=await mcVoiceRoomCreatePeer(from,current.participants.get(from)||{name:"Participant"},false);
      await record.pc.setRemoteDescription(signal);
      await mcVoiceRoomFlushIce(record);
      const answer=await record.pc.createAnswer();
      await record.pc.setLocalDescription(answer);
      mcVoiceRoomSendSignal(from,record.pc.localDescription);
    }else if(signal.type==="answer"){
      if(!record)return;
      await record.pc.setRemoteDescription(signal);
      await mcVoiceRoomFlushIce(record);
    }else if(signal.candidate){
      if(!record){let queue=current.pendingIce.get(from);if(!queue){queue=[];current.pendingIce.set(from,queue);}queue.push(signal.candidate);return;}
      if(record.pc.remoteDescription)await record.pc.addIceCandidate(signal.candidate);
      else record.pendingIce.push(signal.candidate);
    }
  }catch(error){console.warn("Voice signaling failed:",error?.message||error);if(document.getElementById("mcVoiceStatus"))document.getElementById("mcVoiceStatus").textContent="A connection could not be established. Try leaving and rejoining.";}
}
function mcBindVoiceSocket(socket){
  if(!socket||socket.__mcVoiceBound)return;
  socket.__mcVoiceBound=true;
  socket.on("voice:peer-joined",packet=>{
    if(!mcVoiceRoomState||String(packet?.roomId)!==String(mcVoiceRoomState.roomId)||!packet?.socketId)return;
    mcVoiceRoomState.participants.set(String(packet.socketId),{id:String(packet.socketId),name:packet.name||"Participant"});
    mcVoiceRoomPaint();
  });
  socket.on("voice:peer-left",packet=>{
    if(!mcVoiceRoomState||String(packet?.roomId)!==String(mcVoiceRoomState.roomId))return;
    mcVoiceRoomCleanupPeer(packet?.socketId);
  });
  socket.on("voice:signal",packet=>{if(mcVoiceRoomState&&String(packet?.roomId)===String(mcVoiceRoomState.roomId))mcVoiceRoomHandleSignal(packet);});
  socket.on("disconnect",()=>{
    if(!mcVoiceRoomState)return;
    mcCloseVoiceRoom();
    toast("Voice Room disconnected. Rejoin to talk again.");
  });
}
async function mcOpenVoiceRoom(roomId){
  const id=String(roomId||state.currentRoom||"");
  if(!id){toast("Join a room before opening Voice Room.");return;}
  if(String(state.currentRoom||"")!==id){const joined=await joinRoom(id);if(!joined)return;}
  if(mcVoiceRoomState){if(mcVoiceRoomState.roomId===id)return;mcCloseVoiceRoom();}
  const room=(state.rooms||[]).find(item=>String(item.id)===id);
  mcVoiceRoomState={roomId:id,localStream:null,peers:new Map(),participants:new Map(),pendingIce:new Map(),speaking:false,joined:false,status:"Connecting to Voice Room…"};
  window.__mcVoiceRoomActiveRoom=id;
  mcVoiceRoomShow(room?.name||"Voice Room");
  try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error("Microphone access needs a secure browser connection.");
    const socket=state.socket;
    if(!socket?.connected)throw new Error("Chat connection is offline. Please reconnect and try again.");
    const ready=await authenticateSocketAndJoinRoom(socket,false);
    if(!ready)throw new Error("Could not verify your room connection. Please rejoin the chat room.");
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    if(!mcVoiceRoomState||mcVoiceRoomState.roomId!==id){stream.getTracks().forEach(track=>track.stop());return;}
    mcVoiceRoomState.localStream=stream;
    stream.getAudioTracks().forEach(track=>track.enabled=false);
    mcVoiceRoomState.status="Joining live audio…";
    socket.emit("voice:join",{roomId:id},async result=>{
      if(!mcVoiceRoomState||mcVoiceRoomState.roomId!==id)return;
      if(!result?.ok){mcVoiceRoomState.localStream?.getTracks().forEach(track=>track.stop());mcVoiceRoomState.localStream=null;mcVoiceRoomState.status=result?.error||"Could not join Voice Room.";mcVoiceRoomPaint();toast(mcVoiceRoomState.status);return;}
      mcVoiceRoomState.joined=true;
      mcVoiceRoomState.status="Connected · Hold to talk, release to listen";
      for(const peer of result.peers||[]){
        if(!peer?.socketId)continue;
        mcVoiceRoomState.participants.set(String(peer.socketId),{id:String(peer.socketId),name:peer.name||"Participant"});
      }
      mcVoiceRoomPaint();
      for(const peer of result.peers||[]){if(peer?.socketId)await mcVoiceRoomCreatePeer(peer.socketId,peer,true);}
    });
  }catch(error){
    if(mcVoiceRoomState){mcVoiceRoomState.localStream?.getTracks().forEach(track=>track.stop());mcVoiceRoomState.localStream=null;mcVoiceRoomState.status=error?.message||"Could not start Voice Room.";mcVoiceRoomPaint();}
    toast(error?.message||"Could not start Voice Room.");
  }
}
function mcCloseVoiceRoom(){
  const current=mcVoiceRoomState;
  if(!current)return;
  if(current.speaking)current.localStream?.getAudioTracks().forEach(track=>track.enabled=false);
  if(state.socket?.connected&&current.joined)state.socket.emit("voice:leave",{roomId:current.roomId});
  current.peers.forEach(peer=>{try{peer.pc.close();}catch{}peer.audio?.remove();});
  current.localStream?.getTracks().forEach(track=>track.stop());
  mcVoiceRoomState=null;
  window.__mcVoiceRoomActiveRoom=null;
  document.getElementById("mcVoiceRoomOverlay")?.remove();
}
mcBindVoiceSocket(state.socket);
mcGetById("backRooms")?.addEventListener("click",()=>mcCloseVoiceRoom());
