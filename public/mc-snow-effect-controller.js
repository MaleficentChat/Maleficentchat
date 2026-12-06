/* Extracted from index.html; kept at the original execution point. */
(function(){
  var button=document.getElementById("snowEffectBtn"),messages=document.getElementById("messages");
  if(!button||!messages)return;
  var layer=null,picker=null,active="off",resizeObserver=null,selecting=false;
  var effects=[
    {id:"butterflies",name:"Butterflies",icon:"🦋",cls:"butterfly",count:18,chars:["🦋"],duration:[9,14],currency:"DIAMONDS",price:20},
    {id:"snow",name:"Snowfall",icon:"❄️",cls:"snow",count:22,chars:["❄","❅","❆","✼"],duration:[8,15],currency:"DIAMONDS",price:20},
    {id:"sakura",name:"Sakura petals",icon:"🌸",cls:"sakura",count:17,chars:["🌸"],duration:[9,16],currency:"DIAMONDS",price:20},
    {id:"sparkles",name:"Magic sparkles",icon:"✨",cls:"sparkle",count:20,chars:["✦","✧","✴","✨"],duration:[2.2,4.8],currency:"GOLD",price:500},
    {id:"fireflies",name:"Fireflies",icon:"🪲",cls:"firefly",count:13,chars:["•","✧","·"],duration:[5,9],currency:null,price:0},
    {id:"rose",name:"Rose petals",icon:"🌹",cls:"rose",count:16,chars:["🌹"],duration:[10,17],currency:"GOLD",price:500},
    {id:"bubbles",name:"Bubbles",icon:"🫧",cls:"bubble",count:15,chars:["○","◌","🫧"],duration:[8,14],currency:"GOLD",price:500},
    {id:"stars",name:"Shooting stars",icon:"✦",cls:"star",count:7,chars:["✦"],duration:[3.5,7],currency:null,price:0},
    {id:"leaves",name:"Falling leaves",icon:"🍂",cls:"leaf",count:18,chars:["leaf"],duration:[9,16],currency:"GOLD",price:500}
  ];
  try{var saved=localStorage.getItem("mc_snow_effect");active=saved==="on"?"butterflies":(effects.some(function(x){return x.id===saved})?saved:"off")}catch(e){}
  function rand(a,b){return a+Math.random()*(b-a)}
  function syncLayer(){
    if(!layer||!messages.isConnected)return;
    var r=messages.getBoundingClientRect(),left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
    layer.style.left=left+"px";layer.style.top=top+"px";layer.style.width=Math.max(0,right-left)+"px";layer.style.height=Math.max(0,bottom-top)+"px";
    layer.style.setProperty("--rise-distance",(Math.max(0,bottom-top)+90)+"px");
  }
  function create(){
    destroyLayer();
    if(active==="off")return;
    var effect=effects.find(function(x){return x.id===active});if(!effect)return;
    layer=document.createElement("div");layer.id="mcSnowEffectLayer";layer.setAttribute("aria-hidden","true");
    var count=innerWidth<600?Math.max(10,Math.round(effect.count*.8)):effect.count;
    for(var i=0;i<count;i++){
      var particle=document.createElement("span"),sprite=document.createElement("span");
      particle.className="mc-particle mc-particle-"+effect.cls;
      sprite.className="mc-sprite";if(effect.cls==="leaf"){var leafColors=["#b84b24","#d46b2e","#df9b35","#8d9a3d","#a94a35"];particle.style.setProperty("--leaf-color",leafColors[i%leafColors.length]);sprite.innerHTML='<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path fill="currentColor" d="M52 5C29 5 10 14 7 34c-2 13 8 23 21 21C48 52 56 29 52 5Z"/><path d="M13 50C24 38 34 26 49 10M27 36l-2-13m10 2 10-2M20 43l-9-2" fill="none" stroke="#f7d9a0" stroke-opacity=".78" stroke-width="2.2" stroke-linecap="round"/></svg>';}else sprite.textContent=effect.chars[i%effect.chars.length];particle.appendChild(sprite);
      particle.style.setProperty("--sx",(((i+rand(.12,.88))/count)*94+3)+"%");particle.style.setProperty("--sy",rand(5,95)+"%");
      particle.style.setProperty("--size",rand(effect.cls==="sparkle"?11:15,effect.cls==="sparkle"?23:27)+"px");
      particle.style.setProperty("--duration",rand(effect.duration[0],effect.duration[1])+"s");
      particle.style.setProperty("--delay",-rand(0,effect.duration[1])+"s");
      layer.appendChild(particle);
    }
    messages.appendChild(layer);syncLayer();
    window.addEventListener("resize",syncLayer,{passive:true});messages.addEventListener("scroll",syncLayer,{passive:true});
    if("ResizeObserver" in window){resizeObserver=new ResizeObserver(syncLayer);resizeObserver.observe(messages)}
  }
  function destroyLayer(){
    if(layer)layer.remove();layer=null;window.removeEventListener("resize",syncLayer);messages.removeEventListener("scroll",syncLayer);
    if(resizeObserver){resizeObserver.disconnect();resizeObserver=null}
  }
  function save(){try{localStorage.setItem("mc_snow_effect",active)}catch(e){}}
  function paint(){
    button.classList.toggle("is-active",active!=="off");button.setAttribute("aria-pressed",String(active!=="off"));
    var chosen=effects.find(function(x){return x.id===active});
    var label=button.querySelector("b");if(label)label.textContent=chosen?chosen.name+" · On":"Snow Effect";
    create();
    if(picker)picker.querySelectorAll("button[data-effect]").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-effect")===active))});
  }
  async function activate(effect,item){
    if(selecting)return;
    if(effect.id===active){if(picker)picker.classList.remove("is-open");return}
    selecting=true;if(item)item.disabled=true;
    try{
      if(effect.currency){
        if(typeof api!=="function")throw new Error("Please refresh the chat and try again.");
        await api("/api/chat-effects/activate",{method:"POST",body:JSON.stringify({effect:effect.id})});
      }
      active=effect.id;save();paint();if(picker)picker.classList.remove("is-open");
    }catch(error){
      var message=error&&error.message?error.message:"Could not activate this effect.";
      if(typeof window.showToast==="function")window.showToast(message);
      else alert(message);
    }finally{selecting=false;if(item)item.disabled=false}
  }
  function openPicker(){
    if(picker){picker.classList.toggle("is-open");return}
    picker=document.createElement("div");picker.id="mcEffectPicker";picker.setAttribute("role","group");picker.setAttribute("aria-label","Choose chat effect");
    effects.forEach(function(effect){
      var item=document.createElement("button");item.type="button";item.setAttribute("data-effect",effect.id);
      var icon=document.createElement("span");icon.textContent=effect.icon;item.appendChild(icon);item.appendChild(document.createTextNode(effect.name));
      var price=document.createElement("small");price.className="mc-effect-price";
      price.textContent=effect.currency==="DIAMONDS"?"20 Diamonds":effect.currency==="GOLD"?"500 Gold":"Free";
      item.appendChild(price);
      item.addEventListener("click",function(){activate(effect,item)});picker.appendChild(item);
    });
    var off=document.createElement("button");off.type="button";off.setAttribute("data-effect","off");var offIcon=document.createElement("span");offIcon.textContent="⏹️";off.appendChild(offIcon);off.appendChild(document.createTextNode("Off"));
    off.addEventListener("click",function(){if(selecting)return;active="off";save();paint();picker.classList.remove("is-open")});picker.appendChild(off);
    document.body.appendChild(picker);picker.classList.add("is-open");
    var r=button.getBoundingClientRect(),w=Math.min(300,innerWidth-28);picker.style.left=Math.max(14,Math.min(innerWidth-w-14,r.left))+"px";picker.style.bottom=Math.max(14,innerHeight-r.top+8)+"px";
  }
  button.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();openPicker()});
  document.addEventListener("click",function(e){if(picker&&!picker.contains(e.target)&&!button.contains(e.target))picker.classList.remove("is-open")});
  paint();
})();
