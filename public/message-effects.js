(function(){
"use strict";
const EFFECTS=[
{id:"golden-shine",name:"Golden Shine",icon:"✧",minRank:null},
{id:"emerald-aura",name:"Emerald Aura",icon:"◆",minRank:null},
{id:"stardust",name:"Stardust",icon:"✦",minRank:null},
{id:"frost",name:"Frost",icon:"❄",minRank:null},
{id:"royal-shine",name:"Royal Shine",icon:"♛",minRank:"PREMIUM"},
{id:"butterfly-trail",name:"Butterfly Trail",icon:"🦋",minRank:"EMERALD"},
{id:"fireflies",name:"Fireflies",icon:"✺",minRank:"MOD"},
{id:"shooting-stars",name:"Shooting Stars",icon:"☄",minRank:"ELITE"}
];
const ranks=window.MCRanks||{normalize:value=>String(value||"MEMBER").toUpperCase(),order:{},labels:{}};
const storagePrefix="mc_message_effect_selected:";
let activeUser="guest",selectedEffect="";
function currentUserId(){try{return typeof state!=="undefined"&&state.user?.id!=null?String(state.user.id):"guest";}catch(_){return "guest";}}
function currentRank(){try{return ranks.normalize(typeof state!=="undefined"?state.user?.rank:"MEMBER");}catch(_){return "MEMBER";}}
function canUse(effect){if(!effect)return false;if(!effect.minRank)return true;const current=Number(ranks.order?.[currentRank()]),required=Number(ranks.order?.[effect.minRank]);return Number.isFinite(current)&&Number.isFinite(required)&&current>=required;}
function loadSelection(){try{selectedEffect=String(localStorage.getItem(storagePrefix+activeUser)||"");}catch(_){selectedEffect="";}const effect=EFFECTS.find(item=>item.id===selectedEffect);if(effect&&!canUse(effect))selectedEffect="";if(!EFFECTS.some(item=>item.id===selectedEffect))selectedEffect="";}
function ensureScope(){const next=currentUserId();if(next!==activeUser){activeUser=next;loadSelection();}}
function saveSelection(){try{if(selectedEffect)localStorage.setItem(storagePrefix+activeUser,selectedEffect);else localStorage.removeItem(storagePrefix+activeUser);}catch(_){}}
function getSelectedEffect(){ensureScope();const effect=EFFECTS.find(item=>item.id===selectedEffect);return effect&&canUse(effect)?effect.id:"";}
function setSelectedEffect(id){ensureScope();const effect=EFFECTS.find(item=>item.id===String(id||""));if(!effect){selectedEffect="";saveSelection();return true;}if(!canUse(effect))return false;selectedEffect=effect.id;saveSelection();return true;}
function popupMarkup(){
 const selected=getSelectedEffect();
 const cards=EFFECTS.map(effect=>{
  const allowed=canUse(effect),isSelected=selected===effect.id,unlock=effect.minRank?(ranks.labels?.[effect.minRank]||effect.minRank.replaceAll("_"," ")):"";
  return '<button type="button" class="mc-message-effect-option'+(isSelected?" is-selected":"")+(allowed?"":" is-locked")+'" data-mc-effect-choice="'+effect.id+'" aria-label="'+effect.name+(allowed?"":" — unlock at "+unlock)+'" title="'+(allowed?effect.name:"Unlock at "+unlock)+'"><span class="mc-effect-preview mc-effect-preview-'+effect.id+'" aria-hidden="true">'+effect.icon+'</span><span class="mc-message-effect-name">'+effect.name+'</span>'+(allowed?"":'<span class="mc-message-effect-lock" aria-hidden="true">🔒 '+unlock+'</span>')+'</button>';
 }).join("");
 return '<div class="mc-message-effects-head"><b>✨ Message Effects</b><button type="button" data-mc-effect-close aria-label="Close effects">×</button></div><div class="mc-message-effects-grid">'+cards+'</div><div class="mc-message-effects-foot"><span>One effect per message</span><button type="button" data-mc-effect-choice="none" class="'+(!selected?"is-selected":"")+'">No Effect</button></div>';
}
function updateTriggers(){ensureScope();const selected=getSelectedEffect(),effect=EFFECTS.find(item=>item.id===selected);document.querySelectorAll("[data-mc-message-effects-trigger]").forEach(button=>{const icon=effect?effect.icon:"✨";if(button.textContent!==icon)button.textContent=icon;button.title=effect?"Message effect: "+effect.name:"Choose a message effect";button.setAttribute("aria-label",button.title);button.classList.toggle("is-active",!!effect);button.dataset.selectedEffect=selected||"";});}
function closePopups(except=null){document.querySelectorAll("[data-mc-message-effects-popup]").forEach(popup=>{if(popup!==except)popup.hidden=true;});document.querySelectorAll("[data-mc-message-effects-trigger]").forEach(button=>{const open=!!except&&button.parentElement?.querySelector("[data-mc-message-effects-popup]")===except;button.setAttribute("aria-expanded",open?"true":"false");});}
function syncComposerForms(){
 ensureScope();
 [document.getElementById("composer"),document.getElementById("dmForm")].filter(Boolean).forEach(form=>{
  form.classList.add("mc-message-effects-host");
  const input=form.querySelector("#message, #dmText");if(!input)return;
  let anchor=form.querySelector(".mc-message-effects-anchor");
  if(!anchor){anchor=document.createElement("span");anchor.className="mc-message-effects-anchor";input.parentNode.insertBefore(anchor,input);}
  let trigger=anchor.querySelector("[data-mc-message-effects-trigger]")||form.querySelector("[data-mc-message-effects-trigger]");
  if(!trigger){trigger=document.createElement("button");trigger.type="button";trigger.className="mc-message-effects-trigger";trigger.dataset.mcMessageEffectsTrigger="";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-expanded","false");trigger.textContent="✨";}
  if(trigger.parentElement!==anchor)anchor.appendChild(trigger);
  let popup=anchor.querySelector("[data-mc-message-effects-popup]")||form.querySelector("[data-mc-message-effects-popup]");
  if(!popup){popup=document.createElement("section");popup.className="mc-message-effects-popup";popup.dataset.mcMessageEffectsPopup="";popup.hidden=true;popup.setAttribute("role","dialog");popup.setAttribute("aria-label","Message effects");}
  if(popup.parentElement!==anchor)anchor.appendChild(popup);
  if(!popup.dataset.ready){popup.innerHTML=popupMarkup();popup.dataset.ready="true";}
 });
 updateTriggers();
}
document.addEventListener("click",event=>{
 const target=event.target instanceof Element?event.target:event.target?.parentElement;if(!target)return;
 const trigger=target.closest("[data-mc-message-effects-trigger]");
 if(trigger){event.preventDefault();event.stopPropagation();const popup=trigger.parentElement?.querySelector("[data-mc-message-effects-popup]");if(!popup)return;const opening=popup.hidden;closePopups(opening?popup:null);if(opening){popup.hidden=false;popup.innerHTML=popupMarkup();trigger.setAttribute("aria-expanded","true");}return;}
 if(target.closest("[data-mc-effect-close]")){closePopups();return;}
 const choice=target.closest("[data-mc-effect-choice]");
 if(choice){const id=String(choice.dataset.mcEffectChoice||"");if(id!=="none"){const effect=EFFECTS.find(item=>item.id===id);if(!effect)return;if(!canUse(effect)){const unlock=ranks.labels?.[effect.minRank]||effect.minRank;if(typeof toast==="function")toast("Unlock "+effect.name+" at "+unlock+".");return;}setSelectedEffect(id);}else setSelectedEffect("");closePopups();updateTriggers();return;}
 if(!target.closest("[data-mc-message-effects-popup]"))closePopups();
},true);
document.addEventListener("keydown",event=>{if(event.key==="Escape")closePopups();});
window.addEventListener("storage",()=>{activeUser=currentUserId();loadSelection();updateTriggers();});
function decorate(html,message){
 const effectId=String(message?.effectId||"");if(!EFFECTS.some(item=>item.id===effectId)||!html)return html;
 return String(html).replace(/(<div\b[^>]*class="[^"]*\bmsg\b[^"]*"[^>]*)(>)/,function(_,opening,close){return opening+' data-mc-effect="'+effectId+'"'+close;});
}
if(typeof window.messageHTML==="function"){const original=window.messageHTML;window.messageHTML=function(message){return decorate(original.apply(this,arguments),message);};}
if(typeof window.dmMessageHTML==="function"){const original=window.dmMessageHTML;window.dmMessageHTML=function(message){let html=decorate(original.apply(this,arguments),message);if(message?.effectId&&!window.__MC_DM_HISTORY_RENDERING)html=String(html).replace(/(<div\b[^>]*class="[^"]*\bdm-msg\b[^"]*"[^>]*)(>)/,function(_,opening,close){return opening+" mc-effect-arrival"+close;});return html;};}
if(typeof window.appendMessage==="function"){const original=window.appendMessage;window.appendMessage=function(message){const result=original.apply(this,arguments);if(message?.effectId){const node=Array.from(document.querySelectorAll(".msg[data-mid]")).find(item=>String(item.dataset.mid)===String(message.id));node?.classList.add("mc-effect-arrival");}return result;};}
if(typeof window.openDM==="function"){const original=window.openDM;window.openDM=async function(){window.__MC_DM_HISTORY_RENDERING=true;try{return await original.apply(this,arguments);}finally{window.__MC_DM_HISTORY_RENDERING=false;}};}
window.MCMessageEffects={getSelectedEffect,setSelectedEffect,effects:EFFECTS};
if(document.body){syncComposerForms();const observer=new MutationObserver(()=>syncComposerForms());observer.observe(document.body,{childList:true,subtree:true});window.__MC_MESSAGE_EFFECTS_OBSERVER=observer;}
})();