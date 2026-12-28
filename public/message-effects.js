(function(){
  "use strict";
  const allowed=new Set(["golden-shine","emerald-aura","frost","royal-shine"]);
  function applyEffects(root){
    if(!root)return;
    const nodes=[];
    if(root.nodeType===1&&root.matches?.(".msg[data-mc-effect]"))nodes.push(root);
    if(root.querySelectorAll)nodes.push(...root.querySelectorAll(".msg[data-mc-effect]"));
    for(const node of nodes){
      const effect=String(node.getAttribute("data-mc-effect")||"").trim();
      if(!allowed.has(effect))node.removeAttribute("data-mc-effect");
    }
  }
  function start(){
    const messages=document.getElementById("messages");
    if(!messages)return;
    applyEffects(messages);
    const observer=new MutationObserver(records=>{
      for(const record of records){
        if(record.type==="attributes")applyEffects(record.target);
        for(const node of record.addedNodes||[])if(node.nodeType===1)applyEffects(node);
      }
    });
    observer.observe(messages,{subtree:true,childList:true,attributes:true,attributeFilter:["data-mc-effect"]});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
