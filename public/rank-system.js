/* Canonical Maleficent Chat ranks. Shared by server and browser. */
(function(root){
  "use strict";
  const definitions=[
    {key:"MEMBER",label:"User",type:"user",icon:"⚡"},
    {key:"VIP",label:"VIP",type:"user",icon:"💎"},
    {key:"VERIFIED",label:"Verified",type:"user",icon:"☑️"},
    {key:"PREMIUM",label:"Premium",type:"user",icon:"🏅"},
    {key:"EMERALD",label:"Emerald",type:"exclusive",icon:"💚"},
    {key:"MOD",label:"Mod",type:"staff",icon:"🛡️"},
    {key:"ADMIN",label:"Admin",type:"staff",icon:"⭐"},
    {key:"SUPER_ADMIN",label:"Super Admin",type:"staff",icon:"🌟"},
    {key:"ELITE",label:"Elite",type:"senior_staff",icon:"🔥"},
    {key:"GUARDIAN",label:"Guardian",type:"senior_staff",icon:"🪽"},
    {key:"COOWNER",label:"CoOwner",type:"leadership",icon:"👑"},
    {key:"OWNER",label:"Owner",type:"leadership",icon:"👑"},
    {key:"DEVELOPER",label:"Developer",type:"system",icon:"⚙️"}
  ];
  const aliases={
    USER:"MEMBER",MEMBER:"MEMBER",SVIP:"VIP",SUPER_VIP:"VIP",CLASSIC:"MEMBER",
    VERIFIED:"VERIFIED",ROYAL:"EMERALD",MODERATOR:"MOD",SUPERADMIN:"SUPER_ADMIN",
    COMMISSOR:"ELITE",CHIEF_COMMISSOR:"ELITE",INSTRUCTOR:"GUARDIAN"
  };
  const order=Object.fromEntries(definitions.map((d,i)=>[d.key,i]));
  function normalize(value){
    const key=String(value||"MEMBER").trim().toUpperCase().replace(/[\\s-]+/g,"_");
    return aliases[key]|| (order[key]!==undefined?key:"MEMBER");
  }
  const api={definitions,aliases,order,normalize,labels:Object.fromEntries(definitions.map(d=>[d.key,d.label])),icons:Object.fromEntries(definitions.map(d=>[d.key,d.icon]))};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.MCRanks=api;
})(typeof window!=="undefined"?window:globalThis);
