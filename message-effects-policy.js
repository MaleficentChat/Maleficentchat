"use strict";
const MESSAGE_EFFECTS=Object.freeze({
 "golden-shine":Object.freeze({label:"Golden Shine",minRank:null}),
 "emerald-aura":Object.freeze({label:"Emerald Aura",minRank:null}),
 stardust:Object.freeze({label:"Stardust",minRank:null}),
 frost:Object.freeze({label:"Frost",minRank:null}),
 "royal-shine":Object.freeze({label:"Royal Shine",minRank:"PREMIUM"}),
 "butterfly-trail":Object.freeze({label:"Butterfly Trail",minRank:"EMERALD"}),
 fireflies:Object.freeze({label:"Fireflies",minRank:"MOD"}),
 "shooting-stars":Object.freeze({label:"Shooting Stars",minRank:"ELITE"})
});
function canUseMessageEffect(effectId,rank,rankSystem){
 const effect=MESSAGE_EFFECTS[String(effectId||"")];
 if(!effect||!rankSystem||typeof rankSystem.normalize!=="function")return false;
 if(!effect.minRank)return true;
 const current=Number(rankSystem.order?.[rankSystem.normalize(rank)]);
 const required=Number(rankSystem.order?.[effect.minRank]);
 return Number.isFinite(current)&&Number.isFinite(required)&&current>=required;
}
module.exports={MESSAGE_EFFECTS,canUseMessageEffect};
