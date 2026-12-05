/* Maleficent Chat · Sticker Reactions */
(()=>{
"use strict";
const catalog=[
 ["starter-01","Love & Hearts","💖"],["starter-02","Cute & Ghosts","👻"],["starter-03","Funny & Laughing","😂"],["starter-04","Cute & Ghosts","🥺"],
 ["starter-05","Magic & Nature","🦋"],["starter-06","Magic & Nature","✨"],["starter-07","Angry & Reactions","😡"],["starter-08","Celebrations","🎉"],
 ["starter-09","Cute & Ghosts","🐱"],["starter-10","Magic & Nature","🌸"],["starter-11","Love & Hearts","💎"],["starter-12","Celebrations","🪽"]
].map(([id,category,glyph])=>({id,category,glyph}));
const key="mcStickerPrefsV1";
let prefs={favorites:[],recent:[],sound:true};
try{prefs={...prefs,...JSON.parse(localStorage.getItem(key)||"{}")}}catch(_){}
let picker=null, activeMessage=null, holdTimer=null, longPressFired=false;
const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch(_){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function sound(){if(!prefs.sound)return;try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const c=new A(),o=c.createOscillator(),g=c.createGain();o.type="sine";o.frequency.setValueAtTime(620,c.currentTime);o.frequency.exponentialRampToValueAtTime(360,c.currentTime+.07);g.gain.setValueAtTime(.055,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.09);o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.1);o.onended=()=>c.close()}catch(_){}}
function close(){picker?.remove();picker=null;activeMessage=null;document.removeEventListener("pointerdown",outside,true)}
function open(messageId,anchor){
 close();activeMessage=String(messageId);picker=document.createElement("section");picker.className="mc-sticker-picker";picker.setAttribute("role","dialog");picker.setAttribute("aria-label","Sticker reactions");
 picker.innerHTML='<header><b>Stickers</b><button type="button" class="mc-sticker-close" aria-label="Close">×</button></header><nav class="mc-sticker-tabs"><button data-tab="Recent" class="active">Recent</button><button data-tab="Favorites">♥</button><button data-tab="Collections">Collections</button><button data-tab="Shop">Shop</button></nav><div class="mc-sticker-categories"></div><div class="mc-sticker-grid"></div><footer><button type="button" class="mc-sticker-sound"></button></footer>';
 document.body.appendChild(picker);picker.querySelector(".mc-sticker-close").onclick=close;
 picker.querySelector(".mc-sticker-sound").onclick=()=>{prefs.sound=!prefs.sound;save();renderPicker("Recent")};
 picker.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{picker.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===b));renderPicker(b.dataset.tab)});
 document.addEventListener("pointerdown",outside,{capture:true});renderPicker("Recent");
 const r=anchor.getBoundingClientRect();const w=Math.min(330,innerWidth-24);picker.style.width=w+"px";picker.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left))+"px";picker.style.top=Math.max(12,Math.min(innerHeight-420,r.top-360))+"px";
}
function outside(e){if(picker&&!picker.contains(e.target)){close()}}
function renderPicker(tab){
 if(!picker)return;
 const cats=["All","Love & Hearts","Funny & Laughing","Cute & Ghosts","Magic & Nature","Angry & Reactions","Celebrations"];
 const catBox=picker.querySelector(".mc-sticker-categories"),grid=picker.querySelector(".mc-sticker-grid");
 catBox.innerHTML=tab==="Collections"?cats.slice(1).map(c=>'<button data-cat="'+esc(c)+'">'+esc(c)+'</button>').join(""):"";
 let list=tab==="Recent"?prefs.recent.map(id=>catalog.find(s=>s.id===id)).filter(Boolean):tab==="Favorites"?prefs.favorites.map(id=>catalog.find(s=>s.id===id)).filter(Boolean):tab==="Shop"?[]:catalog;
 if(tab==="Collections")list=catalog;
 function draw(category="All"){const filtered=category==="All"?list:list.filter(s=>s.category===category);grid.innerHTML=tab==="Shop"?'<div class="mc-sticker-shop-note">Loading Sticker Shop…</div>':filtered.length?filtered.map(s=>'<div class="mc-sticker-tile"><button class="mc-sticker-art" data-sticker="'+s.id+'" title="'+esc(s.category)+'">'+s.glyph+'</button><button class="mc-sticker-fav" data-fav="'+s.id+'" aria-label="Favorite">'+(prefs.favorites.includes(s.id)?"♥":"♡")+'</button></div>').join(""):'<div class="mc-sticker-empty">No stickers here yet</div>';}
 draw();
 if(tab==="Shop"){(async()=>{try{const data=await api("/api/sticker-reactions/shop");grid.innerHTML='<div class="mc-sticker-shop-balance">💎 '+Number(data.diamonds||0).toLocaleString()+' Diamonds</div>'+data.packs.map(pack=>'<article class="mc-sticker-pack"><div class="mc-sticker-pack-top"><b>'+esc(pack.name)+'</b><span class="mc-sticker-rarity rarity-'+esc(pack.rarity.toLowerCase())+'">'+esc(pack.rarity)+'</span></div><p>12 stickers · '+pack.price+' Diamonds</p>'+(pack.owned?'<button disabled>Collected ✓</button>':pack.available?'<button data-buy-pack="'+esc(pack.id)+'">Collect Pack 🎁</button>':'<button disabled>Coming soon</button>')+'</article>').join("");grid.querySelectorAll("[data-buy-pack]").forEach(button=>button.onclick=async()=>{const pack=data.packs.find(item=>item.id===button.dataset.buyPack);if(!pack)return;if(!window.confirm("Collect "+pack.name+" for "+pack.price+" Diamonds? Remaining balance: "+Math.max(0,Number(data.diamonds)-pack.price)+" Diamonds."))return;button.disabled=true;try{const result=await api("/api/sticker-reactions/shop/purchase",{method:"POST",body:JSON.stringify({packId:pack.id})});toast("Pack collected! "+result.diamonds+" Diamonds remaining.");renderPicker("Shop")}catch(error){button.disabled=false;toast(error.message||"Purchase failed.")}})}catch(error){grid.innerHTML='<div class="mc-sticker-empty">Sticker Shop could not load.</div>';toast(error.message||"Shop unavailable.")}})()}
 catBox.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{catBox.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));draw(b.dataset.cat)});
 grid.onclick=async e=>{const fav=e.target.closest("[data-fav]");if(fav){const id=fav.dataset.fav;prefs.favorites=prefs.favorites.includes(id)?prefs.favorites.filter(x=>x!==id):[...prefs.favorites,id];save();renderPicker(tab);return}const b=e.target.closest("[data-sticker]");if(!b)return;await window.reactStickerMsg(activeMessage,b.dataset.sticker);prefs.recent=[b.dataset.sticker,...prefs.recent.filter(x=>x!==b.dataset.sticker)].slice(0,20);save();sound();close()};
 picker.querySelector(".mc-sticker-sound").textContent="Reaction sound: "+(prefs.sound?"ON":"OFF");
}
window.reactStickerMsg=async(messageId,stickerId)=>{try{const result=await api("/api/messages/"+encodeURIComponent(messageId)+"/sticker-reaction",{method:"POST",body:JSON.stringify({stickerId})});if(result.message){const m=result.message;const i=(state.messages||[]).findIndex(x=>String(x.id)===String(m.id));if(i>=0)state.messages[i]=m;const el=document.querySelector('[data-mid="'+CSS.escape(String(m.id))+'"]');if(el&&typeof window.messageHTML==="function")el.outerHTML=messageHTML(m)} }catch(e){toast(e.message||"Could not add sticker reaction.")}};
window.handleStickerReactionTap=(messageId,stickerId)=>{const m=(state.messages||[]).find(x=>String(x.id)===String(messageId));const own=(m?.stickerReactions?.[stickerId]||[]).map(String).includes(String(state.user?.id));if(own)window.reactStickerMsg(messageId,stickerId);else window.showStickerReactionList(messageId)};
window.showStickerReactionList=async(messageId)=>{try{const result=await api("/api/messages/"+encodeURIComponent(messageId)+"/sticker-reactions");const groups=Array.isArray(result.groups)?result.groups:[];const html=groups.map(group=>{const sticker=catalog.find(item=>item.id===group.stickerId);const names=(group.users||[]).map(user=>'<li>'+esc(user.displayName||user.username||"Member")+(user.username?' <small>@'+esc(user.username)+'</small>':"")+'</li>').join("");return '<section class="mc-sticker-list-group"><b>'+esc(sticker?.glyph||"✨")+' '+esc(sticker?.category||"Sticker")+' · '+(group.users||[]).length+'</b><ul>'+names+'</ul></section>'}).join("");modal('<div class="mc-sticker-list"><b>Sticker reactions</b>'+(html||'<p>No reactions yet.</p>')+'</div>')}catch(error){toast(error.message||"Could not load reaction names.")}};
document.addEventListener("pointerdown",e=>{const msg=e.target.closest?.(".msg[data-mid]");if(!msg||e.target.closest("button,a,input,textarea,[contenteditable=true]"))return;longPressFired=false;clearTimeout(holdTimer);holdTimer=setTimeout(()=>{longPressFired=true;open(msg.dataset.mid,msg)},520)},{passive:true});
["pointerup","pointercancel","pointermove"].forEach(t=>document.addEventListener(t,()=>clearTimeout(holdTimer),{passive:true}));
document.addEventListener("contextmenu",e=>{const msg=e.target.closest?.(".msg[data-mid]");if(!msg)return;e.preventDefault();open(msg.dataset.mid,msg)});
document.addEventListener("click",e=>{if(longPressFired){e.preventDefault();e.stopPropagation();longPressFired=false}},true);
window.addEventListener("beforeunload",()=>clearTimeout(holdTimer));
})();