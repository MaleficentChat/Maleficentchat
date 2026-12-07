/* Maleficent Chat · Sticker Reactions */
(()=>{
"use strict";
const catalog=[
 ["starter-01","Love & Hearts","💖"],["starter-02","Cute & Ghosts","👻"],["starter-03","Funny & Laughing","😂"],["starter-04","Cute & Ghosts","🥺"],
 ["starter-05","Magic & Nature","🦋"],["starter-06","Magic & Nature","✨"],["starter-07","Angry & Reactions","😡"],["starter-08","Celebrations","🎉"],
 ["starter-09","Cute & Ghosts","🐱"],["starter-10","Magic & Nature","🌸"],["starter-11","Love & Hearts","💎"],["starter-12","Celebrations","🪽"]
].map(([id,category,glyph])=>({id,category,glyph,asset:"/sticker-assets/"+id+".webp"}));
let picker=null, activeMessage=null, holdTimer=null, longPressFired=false;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function close(){picker?.remove();picker=null;activeMessage=null;document.removeEventListener("pointerdown",outside,true)}
function open(messageId,anchor){
 close();
 activeMessage=String(messageId);
 picker=document.createElement("section");
 picker.className="mc-sticker-picker mc-sticker-picker-simple";
 picker.setAttribute("role","dialog");
 picker.setAttribute("aria-label","Sticker reactions");
 picker.innerHTML='<header><b>React with a sticker</b><button type="button" class="mc-sticker-close" aria-label="Close">×</button></header><div class="mc-sticker-grid"></div><footer><span>Tap a sticker to react</span></footer>';
 document.body.appendChild(picker);
 picker.querySelector(".mc-sticker-close").onclick=close;
 const grid=picker.querySelector(".mc-sticker-grid");
 grid.innerHTML=catalog.map(s=>'<button type="button" class="mc-sticker-art" data-sticker="'+esc(s.id)+'" aria-label="'+esc(s.category)+'">'+(s.asset?'<img src="'+esc(s.asset)+'" alt="" loading="lazy">':esc(s.glyph))+'</button>').join("");
 grid.onclick=async e=>{
  const button=e.target.closest("[data-sticker]");
  if(!button)return;
  button.disabled=true;
  await window.reactStickerMsg(activeMessage,button.dataset.sticker);
  close();
 };
 document.addEventListener("pointerdown",outside,{capture:true});
 const r=anchor.getBoundingClientRect(),w=Math.min(260,innerWidth-24);
 picker.style.width=w+"px";
 picker.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left+(r.width/2)-(w/2)))+"px";
 picker.style.top=Math.max(12,Math.min(innerHeight-picker.offsetHeight-12,r.top-picker.offsetHeight-8))+"px";
}
function outside(e){if(picker&&!picker.contains(e.target)){close()}}
window.reactStickerMsg=async(messageId,stickerId)=>{try{const before=(state.messages||[]).find(x=>String(x.id)===String(messageId));const userId=String(state.user?.id);const previous=Object.entries(before?.stickerReactions||{}).find(([,users])=>Array.isArray(users)&&users.map(String).includes(userId))?.[0]||null;const result=await api("/api/messages/"+encodeURIComponent(messageId)+"/sticker-reaction",{method:"POST",body:JSON.stringify({stickerId})});if(result.message){const m=result.message;const i=(state.messages||[]).findIndex(x=>String(x.id)===String(m.id));if(i>=0)state.messages[i]=m;const oldEl=document.querySelector('[data-mid="'+CSS.escape(String(m.id))+'"]');if(oldEl&&typeof window.messageHTML==="function"){oldEl.outerHTML=messageHTML(m);const updated=document.querySelector('[data-mid="'+CSS.escape(String(m.id))+'"]');const removed=previous&&!(m.stickerReactions?.[previous]||[]).map(String).includes(userId);if(removed){const effect=document.createElement("span");effect.className="mc-sticker-remove-effect";effect.textContent="✦ ✧";updated?.querySelector(".msg-body")?.appendChild(effect);effect.addEventListener("animationend",()=>effect.remove(),{once:true})}if(!removed){const chip=updated?.querySelector('[data-sticker-id="'+CSS.escape(String(stickerId))+'"]');if(chip){chip.classList.add("is-new");chip.addEventListener("animationend",()=>chip.classList.remove("is-new"),{once:true})}}}}}catch(e){toast(e.message||"Could not add sticker reaction.")}};
window.handleStickerReactionTap=(messageId,stickerId)=>{const m=(state.messages||[]).find(x=>String(x.id)===String(messageId));const own=(m?.stickerReactions?.[stickerId]||[]).map(String).includes(String(state.user?.id));if(own)window.reactStickerMsg(messageId,stickerId);else window.showStickerReactionList(messageId)};
window.showStickerReactionList=async(messageId)=>{try{const result=await api("/api/messages/"+encodeURIComponent(messageId)+"/sticker-reactions");const groups=Array.isArray(result.groups)?result.groups:[];const html=groups.map(group=>{const sticker=catalog.find(item=>item.id===group.stickerId);const names=(group.users||[]).map(user=>'<li>'+esc(user.displayName||user.username||"Member")+(user.username?' <small>@'+esc(user.username)+'</small>':"")+'</li>').join("");return '<section class="mc-sticker-list-group"><b>'+(sticker?.asset?'<img class="mc-sticker-name-art" src="'+esc(sticker.asset)+'" alt="">':esc(sticker?.glyph||"✨"))+' '+esc(sticker?.category||"Sticker")+' · '+(group.users||[]).length+'</b><ul>'+names+'</ul></section>'}).join("");modal('<div class="mc-sticker-list"><b>Sticker reactions</b>'+(html||'<p>No reactions yet.</p>')+'</div>')}catch(error){toast(error.message||"Could not load reaction names.")}};
document.addEventListener("pointerdown",e=>{const msg=e.target.closest?.(".msg[data-mid]");if(!msg||e.target.closest("button,a,input,textarea,[contenteditable=true]"))return;longPressFired=false;clearTimeout(holdTimer);holdTimer=setTimeout(()=>{longPressFired=true;open(msg.dataset.mid,msg)},520)},{passive:true});
["pointerup","pointercancel","pointermove"].forEach(t=>document.addEventListener(t,()=>clearTimeout(holdTimer),{passive:true}));
document.addEventListener("contextmenu",e=>{const msg=e.target.closest?.(".msg[data-mid]");if(!msg)return;e.preventDefault();open(msg.dataset.mid,msg)});
document.addEventListener("click",e=>{if(longPressFired){e.preventDefault();e.stopPropagation();longPressFired=false}},true);
window.addEventListener("beforeunload",()=>clearTimeout(holdTimer));
})();