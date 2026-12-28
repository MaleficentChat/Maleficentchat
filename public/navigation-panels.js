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
    .mc-nav-panel-overlay{position:fixed;inset:var(--header-h,52px) 0 0 0;z-index:1200;display:flex;justify-content:flex-end;background:rgba(4,5,12,.56);animation:mcNavFade .12s ease-out;contain:paint}
    .mc-nav-panel{width:min(900px,calc(100vw - 76px));height:100%;display:flex;flex-direction:column;min-width:0;overflow:hidden;background:var(--panel-bg,var(--card-bg,#171522));border-left:1px solid var(--border,rgba(255,255,255,.12));box-shadow:-8px 0 24px rgba(0,0,0,.24);animation:mcNavSlide .14s ease-out;contain:layout paint}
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
    if(old.keyHandler)document.removeEventListener("keydown",old.keyHandler);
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
    panelState.keyHandler=function onKey(e){
      if(active!==panelState){document.removeEventListener("keydown",onKey);return;}
      if(e.key==="Escape")closePanel(true);
    };
    document.addEventListener("keydown",panelState.keyHandler);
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
    // Leadership already renders its own full-page leaderboard surface. Do not
    // wrap it in the generic navigation drawer, which leaves a second empty panel.
    if(button.dataset.view==="leaderboard")return;
    if(staffTabs.has(button.dataset.view))return;
    openPanel(button,event);
  },true);
})();



/* One shared Staff Space with the existing grouped slide-out navigation. */
(function(){
  "use strict";
  if(window.__mcDeveloperSpaceNavigationInstalled)return;
  window.__mcDeveloperSpaceNavigationInstalled=true;
  var css=document.createElement("style");
  css.id="mc-developer-space-navigation-layout";
  css.textContent=[
    "#viewManagement .mc-staff-dashboard-content{display:flex;flex-direction:column;gap:10px;width:100%;min-width:0;height:calc(100dvh - 150px);max-height:calc(100dvh - 150px);min-height:0;box-sizing:border-box;overflow-x:hidden;overflow-y:auto!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-gutter:stable;padding:0 0 24px}",
    "#viewManagement .mc-staff-dashboard-content[hidden]{display:none!important}",
    "#viewManagement .mc-staff-dashboard-content>*{width:100%;min-width:0;box-sizing:border-box}",
    "#viewManagement .mc-staff-dashboard-content details{display:block!important}",
    "#viewManagement .mc-staff-dashboard-content details>summary{display:none!important}",
    "#viewManagement .mc-staff-dashboard-back{align-self:flex-start;width:auto;margin:0 0 2px}",
    ".mc-staff-nav-overlay{position:fixed;inset:0;z-index:1800;background:rgba(4,9,20,.65);contain:paint}",
    ".mc-staff-nav-panel{position:fixed!important;left:50%!important;right:auto!important;top:12px!important;bottom:12px!important;transform:translateX(-50%)!important;width:min(620px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;height:auto!important;max-height:calc(100dvh - 24px)!important;box-sizing:border-box!important;z-index:1801!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:10px!important;padding:16px 14px calc(18px + env(safe-area-inset-bottom))!important;overflow:hidden!important;border:1px solid var(--border,rgba(255,255,255,.14))!important;border-right:0!important;border-radius:18px 0 0 18px!important;background:var(--panel-bg,var(--card-bg,#171522))!important;box-shadow:-8px 0 24px rgba(0,0,0,.28)!important}",
    ".mc-staff-nav-head{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:8px 4px 14px;border-bottom:1px solid var(--border,rgba(255,255,255,.14));flex:0 0 auto}",
    ".mc-staff-nav-title{color:var(--text,#f4f8ff);font-size:16px;font-weight:750}",
    ".mc-staff-nav-close{width:40px;height:40px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:11px;background:var(--card-bg,rgba(255,255,255,.07));color:var(--text,#fff);font-size:24px}",
    ".mc-staff-nav-body{width:100%;min-height:0;flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:9px;padding:2px 2px 18px;overscroll-behavior:contain}",
    ".mc-staff-nav-group{width:100%;display:flex;flex-direction:column;gap:4px;margin:0;padding:5px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:13px;background:var(--surface-bg,rgba(255,255,255,.035))}",
    ".mc-staff-nav-group.quick-access{margin-top:0}",
    ".mc-staff-nav-group-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:46px;padding:10px 12px;border:0;border-radius:9px;background:transparent;color:var(--text,#edf5ff);text-align:left;font-size:13px;font-weight:700}",
    ".mc-staff-nav-group-toggle:after{content:'⌄';color:#b9d4f3;font-size:16px}",
    ".mc-staff-nav-group.is-open>.mc-staff-nav-group-toggle:after{content:'⌃'}",
    ".mc-staff-nav-children{display:none;flex-direction:column;gap:5px;padding:4px 0 6px 10px;margin-left:8px;border-left:1px solid var(--border,rgba(145,190,238,.25))}",
    ".mc-staff-nav-group.is-open>.mc-staff-nav-children{display:flex}",
    ".mc-staff-nav-link{display:flex;align-items:center;width:100%;min-height:44px;padding:9px 12px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--text,#d9e7f7);text-align:left;font-size:13px;line-height:1.35;white-space:normal}.mc-staff-nav-link:hover{background:var(--hover-bg,rgba(255,255,255,.07));border-color:var(--border,rgba(255,255,255,.12))}",
    "#staffDashboardNavToggle{min-width:44px;min-height:44px}"
  ].join("");
  document.head.appendChild(css);
  var groupDefs=[
    {key:"site",label:"⚙️ Site Configuration"},
    {key:"users",label:"👥 User Management"},
    {key:"staff",label:"👮 Staff Management"},
    {key:"security",label:"🛡️ Moderation & Security"},
    {key:"quick",label:"⚡ Quick Access"}
  ];
  function textLabel(node){
    var heading=node.querySelector("summary,h2,h3,h4")||node.querySelector("button");
    var value=String(heading?heading.textContent:node.innerText||node.textContent||"").trim().split(/\n/)[0].replace(/\s+/g," ");
    return value.slice(0,90)||"Open section";
  }
  function closePanel(){
    document.querySelector(".mc-staff-nav-overlay")?.remove();
    document.getElementById("staffDashboardNavToggle")?.setAttribute("aria-expanded","false");
  }
  function restoreSelected(content){
    if(!content)return;
    Array.from(content.children).forEach(function(node){
      var original=node.__mcStaffNavOriginalPosition;
      if(original&&original.parent&&original.parent.isConnected){
        original.parent.insertBefore(node,original.next&&original.next.parentNode===original.parent?original.next:null);
        delete node.__mcStaffNavOriginalPosition;
      }else{
        var origin=node.dataset.mcStaffNavOrigin==="owner"?document.getElementById("owner"):document.getElementById("staff");
        if(origin)origin.appendChild(node);
      }
      node.hidden=false;
    });
    var root=document.getElementById("viewManagement");
    (root&&root.__mcStaffNavItems||[]).forEach(function(item){
      var node=item.node;
      if(!node)return;
      if(node.dataset.mcStaffNavWasHidden!==undefined){
        node.hidden=node.dataset.mcStaffNavWasHidden==="true";
        delete node.dataset.mcStaffNavWasHidden;
      }
    });
    content.hidden=true;content.style.setProperty("display","none","important");
  }
  function isolateSelectedItem(root,selected){
    (root.__mcStaffNavItems||[]).forEach(function(item){
      var node=item.node;
      if(!node||node===selected)return;
      if(node.dataset.mcStaffNavWasHidden===undefined)node.dataset.mcStaffNavWasHidden=String(node.hidden);
      node.hidden=true;
    });
    if(selected)selected.hidden=false;
  }
  function ensureContent(root){
    var content=root.querySelector(".mc-staff-dashboard-content");
    if(!content){
      content=document.createElement("div");content.className="mc-staff-dashboard-content";content.hidden=true;content.style.setProperty("display","none","important");
      root.appendChild(content);
    }
    return content;
  }
  function reset(){
    var root=document.getElementById("viewManagement");
    var content=root?.querySelector(".mc-staff-dashboard-content");
    if(content){restoreSelected(content);content.remove();}
    ["staff","owner"].forEach(function(id){
      var source=document.getElementById(id);
      if(source&&source.__mcStaffNavOriginalHidden!==undefined){
        source.hidden=source.__mcStaffNavOriginalHidden;
        delete source.__mcStaffNavOriginalHidden;
      }
    });
    if(root)root.__mcStaffNavItems=[];
    closePanel();
  }
  window.resetStaffDashboardNavigation=reset;
  function classify(node){
    if(node.classList.contains("admin-activity-logs"))return "quick";
    if(node.id==="systemNotificationsDropdown"||node.classList.contains("owner-settings-card")||
       node.classList.contains("site-hard-refresh-card")||node.classList.contains("site-renew-card")||
       node.querySelector(".owner-settings-card"))return "site";
    if(node.classList.contains("developer-statistics-card")||
       node.querySelector("#ownerUserSearch,#ownerUserRows,[data-owner-edit-user]"))return "users";
    if(node.id==="staffApplicationsDropdown")return "staff";
    if(node.id==="activeModerationActionsDropdown"||node.id==="staffFilterManagementDropdown"||
       node.querySelector(".ip-inspection-card,.cleared-room-evidence-card,#developerNetworkConsole,#activeModerationActionsDropdown,#staffFilterManagementDropdown"))return "security";
    return "quick";
  }
  function collect(rootNode,origin,items){
    if(!rootNode||rootNode.classList.contains("hidden"))return;
    var destinationSelector=[
      ".admin-activity-logs",".developer-statistics-card","#activeModerationActionsDropdown",
      "#staffApplicationsDropdown","#staffFilterManagementDropdown",".ip-inspection-card",
      ".cleared-room-evidence-card","#developerNetworkConsole","#systemNotificationsDropdown",
      ".owner-settings-card",".site-hard-refresh-card",".site-renew-card",".staff-action-refresh",
      "#featureGrantingNav","#staffFeatureGrantingDropdown",".owner-inspect-dms-card",
      ".owner-message-refresh-card","#mcUserControl",".premium-requests-dropdown"
    ].join(",");
    function visit(parent){
      Array.from(parent.children).forEach(function(node){
        if(node.hidden||node.classList.contains("hidden")||node.classList.contains("filtered-words-card"))return;
        var labelText=String(node.innerText||node.textContent||"").replace(/\\s+/g," ").trim();
        if(/\\bfiltered\\s+words\\b/i.test(labelText)&&!node.id)return;
        var matches=node.matches&&node.matches(destinationSelector);
        var containsKnown=node.querySelector&&node.querySelector(destinationSelector);
        // If a layout wrapper contains real tools, descend into it. Never expose
        // the wrapper as a destination: that is what made unrelated tools appear
        // together when one shortcut was selected.
        if(!matches&&containsKnown){visit(node);return;}
        var group=classify(node);
        node.dataset.mcStaffNavGroup=group;
        node.dataset.mcStaffNavOrigin=origin;
        var label=textLabel(node);
        if(group==="site"){
          if(node.id==="systemNotificationsDropdown")label="🔔 System Notification";
          else if(node.classList.contains("owner-settings-card"))label="⚙️ Site Settings";
          else if(node.classList.contains("site-hard-refresh-card")||node.classList.contains("staff-action-refresh"))label="⟳ Server Refresh";
          else if(node.classList.contains("site-renew-card"))label="♻️ Renew Site";
        }
        if(group==="users"&&node.classList.contains("developer-statistics-card"))label="📊 Dashboard Overview";
        if(node.classList.contains("admin-activity-logs"))label="📋 Admin Logs";
        if(node.id==="featureGrantingNav"||node.id==="staffFeatureGrantingDropdown")label="⚙️ Feature Granting";
        // Remember the exact DOM position before the item is ever detached.
        if(!node.__mcStaffNavOriginalPosition)node.__mcStaffNavOriginalPosition={parent:node.parentNode,next:node.nextSibling};
        items.push({group:group,label:label,node:node});
      });
    }
    visit(rootNode);
  }
  function quickAccessLabel(label){
    var value=String(label||"").replace(/\s+/g," ").trim();
    var normalized=value.toLowerCase().replace(/[^a-z]/g,"");
    var rules=[
      ["hardrefresh","🔄 Hard Refresh"],
      ["adminlogs","📋 Admin Logs"],
      ["featuregranting","⚙️ Feature Granting"],
      ["privatemessages","🔍 Inspect Private Messages"],
      ["clearmessages","🧹 Clear Messages"],
      ["premiumrequests","💎 Premium Requests"],
      ["renewsite","♻️ Renew Site"]
    ];
    for(var i=0;i<rules.length;i++)if(normalized.includes(rules[i][0]))return rules[i][1];
    // Keep unknown actions readable; never substitute a misleading pin icon.
    return value||"Open section";
  }
  function installPanel(root){
    var toggle=document.getElementById("staffDashboardNavToggle");
    if(!toggle||toggle.dataset.mcNavBound==="true")return;
    toggle.dataset.mcNavBound="true";
    toggle.addEventListener("click",function(event){
      event.preventDefault();
      if(document.querySelector(".mc-staff-nav-overlay")){closePanel();return;}
      var content=ensureContent(root);
      restoreSelected(content);
      var items=root.__mcStaffNavItems||[];
      var overlay=document.createElement("div");overlay.className="mc-staff-nav-overlay";
      var panel=document.createElement("aside");panel.className="sidebar open mc-staff-nav-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");
      var head=document.createElement("header");head.className="mc-staff-nav-head";
      var title=document.createElement("div");title.className="mc-staff-nav-title";title.textContent="🛡️ Staff Space";
      var close=document.createElement("button");close.type="button";close.className="mc-staff-nav-close";close.textContent="×";close.setAttribute("aria-label","Close navigation");
      head.append(title,close);
      var body=document.createElement("nav");body.className="mc-staff-nav-body";
      groupDefs.forEach(function(def){
        var groupItems=items.filter(function(item){return item.group===def.key;});
        if(def.key==="quick"){
          // Keep Feature Granting immediately below Admin Logs in Staff Space.
          var adminIndex=groupItems.findIndex(function(item){return /admin\\s*logs/i.test(String(item.label||""));});
          var featureIndex=groupItems.findIndex(function(item){return item.node?.id==="featureGrantingNav"||/feature\\s*granting/i.test(String(item.label||""));});
          if(adminIndex>=0&&featureIndex>=0&&featureIndex!==adminIndex+1){
            var featureItem=groupItems.splice(featureIndex,1)[0];
            adminIndex=groupItems.findIndex(function(item){return /admin\\s*logs/i.test(String(item.label||""));});
            groupItems.splice(adminIndex+1,0,featureItem);
          }
        }
        if(!groupItems.length)return;
        var group=document.createElement("section");group.className="mc-staff-nav-group"+(def.key==="quick"?" quick-access":"");
        var heading=document.createElement("button");heading.type="button";heading.className="mc-staff-nav-group-toggle";heading.textContent=def.label;heading.setAttribute("aria-expanded","false");
        var children=document.createElement("div");children.className="mc-staff-nav-children";
        groupItems.forEach(function(item){
          var link=document.createElement("button");link.type="button";link.className="mc-staff-nav-link";link.textContent=def.key==="quick"?quickAccessLabel(item.label):item.label;
          link.addEventListener("click",function(){
            if(typeof item.action==="function"){closePanel();item.action();return;}
            if(item.node?.id==="featureGrantingNav"){closePanel();item.node.click();return;}
            var content=ensureContent(root);
            restoreSelected(content);
            // Hide every other destination at its original location as well.
            // Some tools are children of legacy grid wrappers, so moving one
            // card alone otherwise leaves sibling cards visible above it.
            isolateSelectedItem(root,item.node);
            content.appendChild(item.node);
            item.node.hidden=false;
            // Staff navigation is the only accordion: selected content is fully expanded.
            // Expand only the selected destination itself. Opening every nested details
            // element exposed unrelated staff tools at the same time.
            if(item.node.tagName==="DETAILS")item.node.open=true;
            var primaryDropdown=item.node.querySelector(":scope > details, :scope > .owner-settings-dropdown, :scope > .owner-user-controls-dropdown");
            if(primaryDropdown && primaryDropdown.tagName==="DETAILS")primaryDropdown.open=true;
            content.hidden=false;content.style.setProperty("display","block","important");
            closePanel();
          });
          children.appendChild(link);
        });
        heading.addEventListener("click",function(){var open=group.classList.toggle("is-open");heading.setAttribute("aria-expanded",String(open));});
        group.append(heading,children);body.appendChild(group);
      });
      panel.append(head,body);overlay.appendChild(panel);document.body.appendChild(overlay);
      close.addEventListener("click",closePanel);
      overlay.addEventListener("click",function(e){if(e.target===overlay)closePanel();});
      toggle.setAttribute("aria-expanded","true");
    });
  }
  function apply(){
    var root=document.getElementById("viewManagement"),staffRoot=document.getElementById("staff"),ownerRoot=document.getElementById("owner");
    if(!root||!staffRoot||!ownerRoot||staffRoot.getAttribute("aria-busy")==="true")return;
    var items=[];
    collect(staffRoot,"staff",items);
    // Keep Feature Granting inside the single Staff Space navigation.
    var featureGrantButton=document.getElementById("featureGrantingNav");
    if(featureGrantButton&&featureGrantButton.parentElement!==ownerRoot)ownerRoot.appendChild(featureGrantButton);
    collect(ownerRoot,"owner",items);
    var content=root.querySelector(".mc-staff-dashboard-content");
    if(content)Array.from(content.children).forEach(function(node){
      if(node.dataset.mcStaffNavGroup)items.push({group:node.dataset.mcStaffNavGroup,label:textLabel(node),node:node});
    });
    root.__mcStaffNavItems=items;
    ensureContent(root);
    [staffRoot,ownerRoot].forEach(function(source){
      if(source.__mcStaffNavOriginalHidden===undefined)source.__mcStaffNavOriginalHidden=source.hidden;
      source.hidden=true;source.style.setProperty("display","none","important");
    });
    installPanel(root);
  }
  window.refreshStaffDashboardNavigation=apply;
  // Staff navigation only depends on direct dashboard children. Observing the
  // entire document made every chat message, toast, and modal mutation trigger
  // a full staff-dashboard scan and repeated innerText layout reads.
  var observer=new MutationObserver(apply);
  var staffRoot=document.getElementById("staff"),ownerRoot=document.getElementById("owner");
  if(staffRoot)observer.observe(staffRoot,{childList:true});
  if(ownerRoot)observer.observe(ownerRoot,{childList:true});
  apply();
})();
