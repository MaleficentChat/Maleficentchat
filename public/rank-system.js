/* Canonical Maleficent Chat ranks. Shared by server and browser.
 * User tiers are distinct from staff authority. This file provides labels
 * and legacy normalization only; permission decisions must be server-side.
 */
(function(root){
  "use strict";
  const definitions=[
    {key:"MEMBER",label:"User",type:"user",icon:"👤",userTier:0},
    {key:"VIP",label:"VIP",type:"user",icon:"👑",userTier:1},
    {key:"VERIFIED",label:"Verified",type:"user",icon:"☑️",userTier:2},
    {key:"PREMIUM",label:"Premium",type:"user",icon:"💎",userTier:3},
    {key:"EMERALD",label:"Emerald",type:"exclusive_user",icon:"💚",userTier:4},
    {key:"MOD",label:"Mod",type:"staff",icon:"🛡️",authority:10},
    {key:"ADMIN",label:"Admin",type:"staff",icon:"⚔️",authority:20},
    {key:"SUPER_ADMIN",label:"Super Admin",type:"staff",icon:"🔱",authority:30},
    {key:"ELITE",label:"Elite",type:"senior_staff",icon:"🔥",authority:40},
    {key:"GUARDIAN",label:"Guardian",type:"senior_staff",icon:"🪽",authority:50},
    {key:"COOWNER",label:"CoOwner",type:"leadership",icon:"👑",authority:60},
    {key:"OWNER",label:"Owner",type:"leadership",icon:"👑",authority:70},
    {key:"DEVELOPER",label:"Developer",type:"system",icon:"⚙️",authority:80}
  ];
  const aliases={
    USER:"MEMBER",MEMBER:"MEMBER",VIP:"VIP",SVIP:"VIP",SUPER_VIP:"VIP",
    CLASSIC:"MEMBER",VERIFIED:"VERIFIED",PREMIUM:"PREMIUM",
    ROYAL:"EMERALD",EMERALD:"EMERALD",
    MODERATOR:"MOD",MOD:"MOD",ADMIN:"ADMIN",
    SUPERADMIN:"SUPER_ADMIN",SUPER_ADMIN:"SUPER_ADMIN",
    COMMISSOR:"ELITE",CHIEF_COMMISSOR:"ELITE",ELITE:"ELITE",
    INSTRUCTOR:"GUARDIAN",GUARDIAN:"GUARDIAN",
    COOWNER:"COOWNER",CO_OWNER:"COOWNER",OWNER:"OWNER",DEVELOPER:"DEVELOPER"
  };
  const order=Object.fromEntries(definitions.map((d,i)=>[d.key,i]));
  const byKey=Object.fromEntries(definitions.map(d=>[d.key,Object.freeze(d)]));
  function normalize(value){
    con[\s-]+t key=String(value==null?"MEMBER":value).trim().toUpperCa[\s-]+e().replace(/[[\s-]+]+/g,"_");
    return aliases[key]||(order[key]!==undefined?key:"MEMBER");
  }
  function get(value){return byKey[normalize(value)];}
  function label(value){return get(value).label;}
  function icon(value){return get(value).icon;}
  function isStaff(value){return get(value).authority!==undefined;}
  const api={definitions,aliases,order,byKey,normalize,get,label,icon,isStaff,
    labels:Object.fromEntries(definitions.map(d=>[d.key,d.label])),
    icons:Object.fromEntries(definitions.map(d=>[d.key,d.icon]))};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.MCRanks=api;
})(typeof window!=="undefined"?window:globalThis);
