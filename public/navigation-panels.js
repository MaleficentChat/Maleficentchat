/* Navigation panels: switch between destinations without losing the room behind them. */
(function () {
  "use strict";
  if (window.__mcNavigationPanelsInstalled) return;
  window.__mcNavigationPanelsInstalled = true;

  var active = null;
  var suppressNextRoomsClick = false;
  var staffTabs = new Set(["management"]);
  var style = document.createElement("style");
  style.textContent = `
    .mc-nav-panel-overlay{position:fixed;inset:var(--header-h,52px) 0 0 0;z-index:1200;display:flex;justify-content:flex-end;background:rgba(4,5,12,.56);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);animation:mcNavFade .16s ease-out}
    .mc-nav-panel{width:min(900px,calc(100vw - 76px));height:100%;display:flex;flex-direction:column;min-width:0;overflow:hidden;background:var(--panel-bg,var(--card-bg,#171522));border-left:1px solid var(--border,rgba(255,255,255,.12));box-shadow:-18px 0 55px rgba(0,0,0,.32);animation:mcNavSlide .2s ease-out}
    .mc-nav-panel-head{height:58px;flex:0 0 58px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:0 18px;border-bottom:1px solid var(--border,rgba(255,255,255,.1));background:var(--panel-head-bg,rgba(255,255,255,.035));position:relative;z-index:2}
    .mc-nav-panel-title{font-size:16px;font-weight:750;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text,#fff)}
    .mc-nav-panel-close{width:38px;height:38px;flex:0 0 38px;border:1px solid var(--border,rgba(255,255,255,.2));border-radius:11px;background:var(--card-bg,rgba(255,255,255,.09));color:var(--text,#fff);font-size:25px;line-height:1;cursor:pointer;display:grid;place-items:center;visibility:visible;opacity:1}
    .mc-nav-panel-close:hover{background:rgba(255,255,255,.16)}
    .mc-nav-panel-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;position:relative;-webkit-overflow-scrolling:touch}
    .mc-nav-panel-loading{padding:24px;color:var(--muted,#aaa);font-size:14px}
    .mc-nav-panel-body>.view{display:block!important;height:100%!important;min-height:100%;overflow:auto}
    /* Keep the hamburger/sidebar above the panel so another destination can be selected. */
    body.mc-nav-panel-open #sidebar.open{z-index:1301!important}
    /* The original Games and Leaderboard scrollers need a constrained flex parent. */
    .mc-nav-panel-body>#viewGames{display:flex!important;flex-direction:column!important;height:100%!important;min-height:0!important;overflow:hidden!important}
    .mc-nav-panel-body>#viewGames>.games-root{flex:1 1 auto!important;min-height:0!important;height:auto!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
    .mc-nav-panel-body>#viewLeaderboard{display:flex!important;flex-direction:column!important;height:100%!important;min-height:0!important;overflow:hidden!important}
    .mc-nav-panel-body>#viewLeaderboard>#leaderboard{flex:1 1 auto!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;align-content:start}
    @keyframes mcNavFade{from{opacity:0}to{opacity:1}}
    @keyframes mcNavSlide{from{transform:translateX(22px);opacity:.7}to{transform:translateX(0);opacity:1}}
    @media(max-width:700px){.mc-nav-panel-overlay{inset:var(--header-h,52px) 0 0 0}.mc-nav-panel{width:100vw;border-left:0}.mc-nav-panel-head{padding:0 14px}.mc-nav-panel-body>.view{height:100%!important}}
    @media(prefers-reduced-motion:reduce){.mc-nav-panel-overlay,.mc-nav-panel{animation:none}}
  `;
  document.head.appendChild(style);

  function getView(name) {
    if (name === "users") return document.getElementById("onlinePanel");
    var id = name === "wallFriends" ? "viewWall" : "view" + name.charAt(0).toUpperCase() + name.slice(1);
    return document.getElementById(id);
  }

  function restoreView(panelState) {
    if (panelState.view && panelState.placeholder && panelState.placeholder.parentNode) {
      panelState.placeholder.parentNode.replaceChild(panelState.view, panelState.placeholder);
      panelState.view.classList.add("hidden");
    }
    panelState.view = null;
    panelState.placeholder = null;
  }

  function closePanel(resetToRooms) {
    if (!active) return;
    var old = active;
    active = null;
    old.requestId++;
    restoreView(old);
    old.overlay.remove();
    document.body.classList.remove("mc-nav-panel-open");
    if (resetToRooms !== false) {
      // Full-page navigation panels temporarily move their view out of the
      // room screen. On close, reveal the already-joined chat in place.
      // Do not click the Rooms navigation item here: that reloads the room
      // directory and can leave the chat area blank on mobile.
      var joinedRoom = old.name !== "users" && typeof state !== "undefined" &&
        state.user && state.currentRoom;
      if (joinedRoom) {
        state.view = "rooms";
        document.querySelectorAll(".nav[data-view]").forEach(function(button){
          button.classList.toggle("active", button.dataset.view === "rooms");
        });
        var roomsView = document.getElementById("viewRooms");
        if (roomsView) {
          roomsView.classList.remove("hidden");
          roomsView.classList.add("chatting");
        }
        var chat = document.getElementById("chatWrap");
        if (chat) chat.classList.remove("hidden");
      } else {
        var rooms = document.querySelector('.nav[data-view="rooms"]');
        if (rooms) {
          suppressNextRoomsClick = true;
          rooms.click();
          setTimeout(function(){ suppressNextRoomsClick = false; }, 0);
        }
      }
    }
  }

  function createPanel(button) {
    var overlay = document.createElement("div");
    overlay.className = "mc-nav-panel-overlay";
    var panel = document.createElement("section");
    panel.className = "mc-nav-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    var head = document.createElement("header");
    head.className = "mc-nav-panel-head";
    var title = document.createElement("div");
    title.className = "mc-nav-panel-title";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "mc-nav-panel-close";
    close.setAttribute("aria-label", "Close panel");
    close.title = "Close";
    close.textContent = "×";
    head.append(title, close);
    var body = document.createElement("div");
    body.className = "mc-nav-panel-body";
    panel.append(head, body);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    var panelState = {overlay:overlay,title:title,body:body,close:close,view:null,placeholder:null,requestId:0};
    close.addEventListener("click", function(){closePanel(true);});
    overlay.addEventListener("click", function(e){if(e.target===overlay)closePanel(true);});
    document.addEventListener("keydown", function onKey(e){
      if(active!==panelState){document.removeEventListener("keydown",onKey);return;}
      if(e.key==="Escape"){document.removeEventListener("keydown",onKey);closePanel(true);}
    });
    active=panelState;
    document.body.classList.add("mc-nav-panel-open");
    return panelState;
  }

  async function openRoomsList(button,event) {
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    var original=button.onclick;
    if(active)closePanel(false);
    if(typeof original==="function")await original.call(button,event);
    var open=document.getElementById("openRoomsPanel");
    if(open)open.click();
  }

  async function openPanel(button,event) {
    var name=button.dataset.view;
    if(!name||staffTabs.has(name))return;
    if(name==="rooms")return openRoomsList(button,event);
    var original=button.onclick;
    if(typeof original!=="function")return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();

    if(active && active.name===name){closePanel(true);return;}
    var panelState=active;
    if(!panelState)panelState=createPanel(button);
    else restoreView(panelState);
    panelState.name=name;
    var requestId=++panelState.requestId;
    panelState.title.textContent=button.textContent.trim();
    panelState.body.innerHTML='<div class="mc-nav-panel-loading" role="status">Loading…</div>';
    panelState.close.focus({preventScroll:true});

    try { await original.call(button,event); }
    catch(error){
      console.error("Navigation panel could not load:",error);
      if(active===panelState&&panelState.requestId===requestId)panelState.body.innerHTML='<div class="mc-nav-panel-loading" role="alert">This section could not be loaded. Close this panel and try again.</div>';
      return;
    }
    if(active!==panelState||panelState.requestId!==requestId)return;
    var view=getView(name);
    if(!view||!view.parentNode){
      panelState.body.innerHTML='<div class="mc-nav-panel-loading" role="alert">This section is unavailable in this version.</div>';
      return;
    }
    var placeholder=document.createComment("navigation-panel-view-"+name);
    view.parentNode.insertBefore(placeholder,view);
    panelState.view=view;
    panelState.placeholder=placeholder;
    panelState.body.innerHTML="";
    panelState.body.appendChild(view);
    view.classList.remove("hidden");
  }

  document.addEventListener("click",function(event){
    var button=event.target&&event.target.closest?event.target.closest(".nav[data-view]"):null;
    if(!button)return;
    if(button.dataset.view==="rooms"&&suppressNextRoomsClick)return;
    if(staffTabs.has(button.dataset.view))return;
    openPanel(button,event);
  },true);
})();


/* Developer Staff Space: compact two-column navigation + overview layout. */
(function(){
  "use strict";
  if(window.__mcDeveloperSpaceNavigationInstalled)return;
  window.__mcDeveloperSpaceNavigationInstalled=true;
  var css=document.createElement("style");
  css.id="mc-developer-space-navigation-layout";
  css.textContent=`
    #viewManagement.mc-owner-two-column-space.hidden{display:none!important}
    #viewManagement.mc-owner-two-column-space{
      display:grid!important;
      grid-template-columns:minmax(0,40fr) minmax(0,60fr)!important;
      grid-template-areas:"navigation overview";
      align-items:start!important;
      gap:12px!important;
      width:100%;
      min-width:0;
    }
    #viewManagement.mc-owner-two-column-space>.owner-space-master-layout{
      grid-area:navigation;
      display:flex!important;
      flex-direction:column!important;
      min-width:0;
      width:100%;
      margin:0!important;
      padding:10px!important;
      border:1px solid var(--border,rgba(130,170,220,.2))!important;
      border-radius:13px!important;
      background:var(--card-bg,rgba(255,255,255,.035))!important;
      box-sizing:border-box;
    }
    #viewManagement.mc-owner-two-column-space>.developer-space-summary[hidden]{display:none!important}
    #viewManagement.mc-owner-two-column-space>.developer-space-summary{
      grid-area:overview;
      display:flex!important;
      flex-direction:column!important;
      align-items:stretch!important;
      gap:12px!important;
      min-width:0;
      width:100%;
      margin:0!important;
      padding:10px!important;
      border:1px solid var(--border,rgba(130,170,220,.2))!important;
      border-radius:13px!important;
      background:var(--card-bg,rgba(255,255,255,.035))!important;
      box-sizing:border-box;
    }
    #viewManagement.mc-owner-two-column-space>.developer-space-summary:before{
      content:"Overview";
      display:block;
      color:var(--text,#fff);
      font-size:15px;
      font-weight:750;
      margin:0 0 2px;
    }
    #viewManagement.mc-owner-two-column-space .owner-space-category{
      width:100%;
      min-width:0;
      border-bottom:1px solid var(--border,rgba(130,170,220,.18))!important;
      box-sizing:border-box;
    }
    #viewManagement.mc-owner-two-column-space .owner-space-category>summary{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:6px;
      min-height:40px;
      padding:9px 5px!important;
      font-size:13px;
      font-weight:700;
      list-style:none;
      cursor:pointer;
    }
    #viewManagement.mc-owner-two-column-space .owner-space-category>summary::-webkit-details-marker{display:none}
    #viewManagement.mc-owner-two-column-space .owner-space-category>summary:after{
      content:"⌄";
      flex:none;
      opacity:.75;
      font-size:17px;
    }
    #viewManagement.mc-owner-two-column-space .owner-space-category[open]>summary:after{content:"⌃"}
    #viewManagement.mc-owner-two-column-space .owner-space-category-content{
      padding:0 4px 8px!important;
      gap:0!important;
    }
    #viewManagement.mc-owner-two-column-space .owner-space-category-content>*{
      min-width:0;
      overflow-wrap:anywhere;
    }
    #viewManagement.mc-owner-two-column-space .developer-space-actions{
      display:grid!important;
      grid-template-columns:repeat(2,minmax(0,1fr))!important;
      gap:8px!important;
      width:100%!important;
    }
    #viewManagement.mc-owner-two-column-space .developer-space-stat-lines{
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:8px;
      width:100%;
    }
    #viewManagement.mc-owner-two-column-space .developer-space-stat-lines>div{
      min-width:0;
      padding:10px 8px;
      border:1px solid var(--border,rgba(130,170,220,.18));
      border-radius:10px;
      background:rgba(255,255,255,.035);
      overflow-wrap:anywhere;
    }
    #viewManagement.mc-owner-two-column-space .developer-space-summary button{
      min-width:0;
      white-space:normal;
    }
    @media(max-width:560px){
      #viewManagement.mc-owner-two-column-space{grid-template-columns:minmax(0,40fr) minmax(0,60fr)!important;gap:7px!important}
      #viewManagement.mc-owner-two-column-space>.owner-space-master-layout,
      #viewManagement.mc-owner-two-column-space>.developer-space-summary{padding:7px!important;border-radius:10px!important}
      #viewManagement.mc-owner-two-column-space .owner-space-category>summary{font-size:11px;min-height:38px;padding:8px 3px!important}
      #viewManagement.mc-owner-two-column-space .developer-space-actions{grid-template-columns:1fr!important}
      #viewManagement.mc-owner-two-column-space .developer-space-actions button{font-size:11px!important;padding:8px 5px!important;min-height:40px!important}
      #viewManagement.mc-owner-two-column-space .developer-space-stat-lines{grid-template-columns:1fr;gap:6px}
      #viewManagement.mc-owner-two-column-space .developer-space-stat-lines>div{padding:8px 6px;font-size:12px}
    }
  `;
  document.head.appendChild(css);
  var detailStyle=document.createElement("style");
  detailStyle.textContent=`
    #viewManagement.mc-owner-two-column-space .owner-space-category-content{display:block!important;padding:0 3px 8px!important}
    #viewManagement.mc-owner-two-column-space .mc-owner-space-nav-items{display:grid;gap:4px;padding:0 0 4px}
    #viewManagement.mc-owner-two-column-space .mc-owner-space-nav-item{
      display:block;width:100%;min-width:0;padding:8px 7px;border:1px solid transparent;border-radius:8px;
      background:rgba(255,255,255,.025);color:var(--text,#fff);font:inherit;font-size:11px;text-align:left;
      line-height:1.3;overflow-wrap:anywhere;cursor:pointer
    }
    #viewManagement.mc-owner-two-column-space .mc-owner-space-nav-item:hover,
    #viewManagement.mc-owner-two-column-space .mc-owner-space-nav-item.is-active{
      border-color:var(--border,rgba(130,170,220,.28));background:rgba(100,160,230,.12)
    }
    #viewManagement.mc-owner-two-column-space .mc-owner-space-overview-button{
      display:flex;align-items:center;gap:7px;width:100%;min-height:40px;margin:0 0 8px;padding:9px 7px;
      border:1px solid var(--border,rgba(130,170,220,.22));border-radius:9px;background:rgba(100,160,230,.10);
      color:var(--text,#fff);font:inherit;font-size:12px;font-weight:750;text-align:left;cursor:pointer
    }
    #viewManagement.mc-owner-two-column-space .mc-owner-space-detail{
      grid-area:overview;display:flex;flex-direction:column;gap:10px;min-width:0;width:100%;
      margin:0;padding:10px;border:1px solid var(--border,rgba(130,170,220,.2));border-radius:13px;
      background:var(--card-bg,rgba(255,255,255,.035));box-sizing:border-box
    }
    #viewManagement.mc-owner-two-column-space .mc-owner-space-detail[hidden]{display:none!important}
    #viewManagement.mc-owner-two-column-space .mc-owner-space-detail-back{
      align-self:flex-start;border:1px solid var(--border,rgba(130,170,220,.2));border-radius:8px;
      background:rgba(255,255,255,.045);color:var(--text,#fff);padding:7px 10px;font:inherit;font-size:12px;cursor:pointer
    }
    #viewManagement.mc-owner-two-column-space .mc-owner-space-detail-content{min-width:0;width:100%}
    #viewManagement.mc-owner-two-column-space .mc-owner-space-detail-content>*{max-width:100%;box-sizing:border-box}
    @media(max-width:560px){
      #viewManagement.mc-owner-two-column-space .mc-owner-space-nav-item{padding:7px 5px;font-size:10px}
      #viewManagement.mc-owner-two-column-space .mc-owner-space-detail{padding:7px;border-radius:10px}
      #viewManagement.mc-owner-two-column-space .mc-owner-space-detail-back{font-size:11px;padding:6px 8px}
    }
  `;
  document.head.appendChild(detailStyle);
  function apply(){
    var root=document.getElementById("viewManagement");
    var layout=root&&root.querySelector(".owner-space-master-layout");
    var summary=root&&root.querySelector(".developer-space-summary");
    if(!root||!layout||!summary)return;
    root.classList.add("mc-owner-two-column-space");
    if(layout.dataset.mcNavigationReady==="true")return;
    layout.dataset.mcNavigationReady="true";
    var detail=document.createElement("section");
    detail.className="mc-owner-space-detail";
    detail.hidden=true;
    var back=document.createElement("button");
    back.type="button";back.className="mc-owner-space-detail-back";back.textContent="← Overview";
    var content=document.createElement("div");content.className="mc-owner-space-detail-content";
    detail.append(back,content);
    root.insertBefore(detail,layout.nextSibling);
    var selected=null;
    var selectedButton=null;
    function showOverview(){
      if(selected&&selected.placeholder&&selected.placeholder.parentNode){
        selected.placeholder.parentNode.insertBefore(selected.node,selected.placeholder.nextSibling);
      }
      selected=null;
      if(selectedButton){selectedButton.classList.remove("is-active");selectedButton.setAttribute("aria-pressed","false");}
      selectedButton=null;
      content.innerHTML="";
      detail.hidden=true;
      summary.hidden=false;
    }
    back.addEventListener("click",showOverview);
    var overview=document.createElement("button");
    overview.type="button";overview.className="mc-owner-space-overview-button";
    overview.textContent="▦  Overview";
    overview.addEventListener("click",showOverview);
    layout.insertBefore(overview,layout.firstChild);
    layout.querySelectorAll(".owner-space-category").forEach(function(group){
      group.open=false;
      group.addEventListener("toggle",function(){
        if(!group.open)return;
        layout.querySelectorAll(".owner-space-category").forEach(function(other){if(other!==group)other.open=false;});
      });
      var source=group.querySelector(".owner-space-category-content");
      if(!source)return;
      var list=document.createElement("div");list.className="mc-owner-space-nav-items";
      Array.from(source.children).forEach(function(node,index){
        var heading=node.querySelector("summary,h2,h3,h4")||node.querySelector("button");
        var label=String(heading?heading.textContent:node.innerText||node.textContent||"").trim().split(/\\n/)[0].replace(/\\s+/g," ").slice(0,72);
        if(!label)label="Open section "+(index+1);
        var placeholder=document.createComment("staff-space-navigation-item");
        source.insertBefore(placeholder,node);
        node.remove();
        var button=document.createElement("button");
        button.type="button";button.className="mc-owner-space-nav-item";button.textContent=label;
        button.setAttribute("aria-pressed","false");
        button.addEventListener("click",function(){
          if(selected&&selected.placeholder&&selected.placeholder.parentNode){
            selected.placeholder.parentNode.insertBefore(selected.node,selected.placeholder.nextSibling);
          }
          if(selectedButton){selectedButton.classList.remove("is-active");selectedButton.setAttribute("aria-pressed","false");}
          selected={node:node,placeholder:placeholder};
          selectedButton=button;button.classList.add("is-active");button.setAttribute("aria-pressed","true");
          content.replaceChildren(node);
          summary.hidden=true;detail.hidden=false;
        });
        list.appendChild(button);
      });
      source.appendChild(list);
    });
    summary.hidden=false;
  }
  var observer=new MutationObserver(apply);
  observer.observe(document.body,{childList:true,subtree:true});
  apply();
  document.addEventListener("click",function(event){
    if(event.target&&event.target.closest&&event.target.closest('[data-view="management"]'))setTimeout(apply,0);
  },true);
})();
