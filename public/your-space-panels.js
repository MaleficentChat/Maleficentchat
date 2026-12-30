/* Compact Your Space popovers. Keeps existing settings, wallet and theme APIs. */
(function(){
  "use strict";
  if(window.__mcYourSpacePanelsInstalled)return;
  window.__mcYourSpacePanelsInstalled=true;
  const style=document.createElement("style");
  style.id="mc-your-space-popovers-css";
  style.textContent=`
    .profile-quick-dropdown{width:min(300px,calc(100vw - 24px));max-height:calc(100dvh - var(--header-h,56px) - 20px);overflow:auto;padding:10px;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:15px;background:var(--panel-bg,var(--card-bg,#171522));box-shadow:0 14px 38px rgba(0,0,0,.34);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
    .mc-space-identity{display:flex;flex-direction:column;gap:2px;padding:3px 8px 10px;margin-bottom:6px;border-bottom:1px solid var(--border,rgba(255,255,255,.12))}
    .mc-space-identity strong{font-size:14px;color:var(--text,#fff);font-weight:750}
    .mc-space-identity small{font-size:11px;color:var(--muted,#aab4c5)}
    .profile-quick-dropdown .profile-quick-item{display:flex;align-items:center;gap:9px;width:100%;min-height:40px;padding:9px 10px;border:0;border-radius:9px;background:transparent;color:var(--text,#fff);text-align:left;font:inherit;font-size:13px;cursor:pointer}
    .profile-quick-dropdown .profile-quick-item:hover{background:var(--hover-bg,rgba(255,255,255,.07))}
    .profile-quick-dropdown .profile-quick-item small{margin-left:auto;color:var(--muted,#aab4c5);font-size:11px}
    .profile-quick-dropdown .profile-quick-item.danger{color:#ef929b}
    .mc-space-section-label{padding:9px 9px 4px;color:var(--muted,#9ba9bd);font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
    .mc-space-float-panel{position:fixed;z-index:1450;top:calc(var(--header-h,56px) + 8px);right:12px;width:min(290px,calc(100vw - 24px));max-height:calc(100dvh - var(--header-h,56px) - 20px);overflow:auto;padding:13px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:14px;background:var(--panel-bg,var(--card-bg,#171522));color:var(--text,#fff);box-shadow:0 16px 42px rgba(0,0,0,.38);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);animation:mcSpacePop .14s ease-out}
    .mc-space-panel-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px;font-size:14px;font-weight:800}
    .mc-space-panel-close{border:0;background:transparent;color:var(--muted,#aab4c5);font-size:20px;line-height:1;cursor:pointer;padding:0 3px}
    .mc-space-level-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    .mc-space-level-name{font-size:18px;font-weight:850;color:var(--accent-2,#e8c76c)}
    .mc-space-level-total{font-size:14px;font-weight:800;font-variant-numeric:tabular-nums}
    .mc-space-progress{height:7px;overflow:hidden;border-radius:99px;background:var(--panel-3,rgba(255,255,255,.12));margin:7px 0 6px}
    .mc-space-progress>span{display:block;height:100%;border-radius:inherit;background:var(--accent-2,var(--accent,#d5b56c))}
    .mc-space-next{display:flex;justify-content:space-between;gap:8px;margin-top:9px;padding-top:9px;border-top:1px solid var(--border,rgba(255,255,255,.12));font-size:11px}
    .mc-space-next strong{color:var(--accent-2,#e8c76c)}
    .mc-space-periods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:11px}
    .mc-space-period{padding:8px 7px;border-radius:9px;background:var(--panel-2,rgba(255,255,255,.05));min-width:0}
    .mc-space-period small{display:block;color:var(--muted,#aab4c5);font-size:10px;margin-bottom:3px}
    .mc-space-period b{font-size:14px;font-variant-numeric:tabular-nums}
    .mc-space-wallet-balances{display:grid;gap:8px}
    .mc-space-wallet-row{display:flex;align-items:center;gap:9px;font-size:12px}
    .mc-space-wallet-row strong{margin-left:auto;font-size:14px;font-variant-numeric:tabular-nums}
    .mc-space-history-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:11px;padding:9px 0 0;border:0;border-top:1px solid var(--border,rgba(255,255,255,.12));background:transparent;color:var(--text,#fff);font:inherit;font-size:12px;font-weight:750;text-align:left;cursor:pointer}
    .mc-space-history-list{display:grid;gap:8px;margin-top:10px}
    .mc-space-history-item{display:flex;align-items:center;gap:8px;min-width:0}
    .mc-space-history-copy{display:flex;flex:1;flex-direction:column;min-width:0;gap:2px}
    .mc-space-history-copy b{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mc-space-history-copy small{font-size:10px;color:var(--muted,#aab4c5)}
    .mc-space-history-amount{font-size:11px;font-weight:800;white-space:nowrap}
    .mc-space-positive{color:#69c994}.mc-space-negative{color:#ef929b}
    .mc-space-wallet-panel{width:min(340px,calc(100vw - 24px));padding:17px}.mc-space-wallet-balances{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.mc-space-wallet-row{min-width:0;min-height:94px;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:9px;padding:13px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:13px;background:linear-gradient(145deg,var(--panel-2,rgba(255,255,255,.075)),rgba(255,255,255,.025));font-size:12px}.mc-space-wallet-row strong{margin:0;font-size:clamp(19px,5vw,23px);font-weight:850;letter-spacing:-.02em;color:var(--text,#fff);overflow-wrap:anywhere}.mc-space-wallet-row span{color:var(--muted,#b7c2d2);font-weight:700}.mc-space-wallet-panel .mc-space-history-toggle{margin-top:15px;padding-top:13px;font-size:13px}.mc-space-wallet-panel .mc-space-history-item{padding:8px 0;border-bottom:1px solid var(--border,rgba(255,255,255,.08))}.mc-space-theme-panel{width:min(280px,calc(100vw - 24px))}.mc-space-chat-panel{width:min(280px,calc(100vw - 24px))}\n    .mc-space-form{display:grid;gap:10px}.mc-space-field{display:grid;gap:5px;font-size:11px;color:var(--muted,#aab4c5)}.mc-space-field select{width:100%;min-height:36px;padding:7px 9px;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:8px;background:var(--panel-2,rgba(255,255,255,.06));color:var(--text,#fff);font:inherit;font-size:12px}.mc-space-save{min-height:37px;border:1px solid var(--accent-2,#c9ad70);border-radius:9px;background:var(--accent,#665638);color:#fff;font:inherit;font-size:12px;font-weight:800;cursor:pointer}.mc-space-panel-note{font-size:10px;color:var(--muted,#aab4c5);line-height:1.4}\n    .mc-space-theme-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    .mc-space-theme-option{min-width:0;padding:7px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:9px;background:var(--panel-2,rgba(255,255,255,.04));color:var(--text,#fff);font:inherit;text-align:left;cursor:pointer}
    .mc-space-theme-option[aria-pressed=true]{border-color:var(--accent-2,#d6b46a);box-shadow:inset 0 0 0 1px var(--accent-2,#d6b46a)}
    .mc-space-theme-swatch{height:25px;border-radius:6px;margin-bottom:5px;position:relative;overflow:hidden;background:var(--swatch-bg)}
    .mc-space-theme-swatch:before,.mc-space-theme-swatch:after{content:"";position:absolute;left:5px;height:5px;border-radius:5px;background:var(--swatch-bubble)}
    .mc-space-theme-swatch:before{top:6px;width:48%}.mc-space-theme-swatch:after{top:15px;left:35%;width:55%;background:var(--swatch-accent)}
    .mc-space-theme-option span{display:block;font-size:10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mc-space-option-list{display:grid;gap:5px}
    .mc-space-option-list button{display:flex;align-items:center;gap:9px;width:100%;min-height:38px;padding:8px 9px;border:0;border-radius:8px;background:var(--panel-2,rgba(255,255,255,.04));color:var(--text,#fff);font:inherit;font-size:12px;text-align:left;cursor:pointer}
    .mc-space-option-list button:hover{background:var(--hover-bg,rgba(255,255,255,.09))}
    .mc-space-option-list button span:last-child{margin-left:auto;color:var(--muted,#aab4c5);font-size:11px}
    .mc-space-sound-row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:12px}
    .mc-space-switch{width:38px;height:22px;border:0;border-radius:99px;background:var(--panel-3,#555);padding:3px;cursor:pointer}
    .mc-space-switch:after{content:"";display:block;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s}
    .mc-space-switch[aria-checked=true]{background:var(--accent,#4c9b78)}
    .mc-space-switch[aria-checked=true]:after{transform:translateX(16px)}
    @keyframes mcSpacePop{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:translateY(0)}}
    @media(max-width:480px){.mc-space-float-panel{right:8px;width:min(290px,calc(100vw - 16px))}}
    @media(prefers-reduced-motion:reduce){.mc-space-float-panel{animation:none}.mc-space-switch:after{transition:none}}
  `;
  document.head.appendChild(style);

  const $=id=>document.getElementById(id);
  const fmt=n=>Math.max(0,Number(n)||0).toLocaleString();
  const user=()=>typeof state!=="undefined"&&state.user?state.user:{};
  let activePanel=null,historyData=null,historyLoaded=false;
  function closePanel(){if(activePanel){activePanel.remove();activePanel=null;}}
  function panelShell(title){
    closePanel();
    const el=document.createElement("section");el.className="mc-space-float-panel";el.setAttribute("role","dialog");el.setAttribute("aria-label",title);
    const head=document.createElement("div");head.className="mc-space-panel-title";
    const label=document.createElement("span");label.textContent=title;
    const siteHeader=$("topProfile")?.closest("header");if(siteHeader){const headerBottom=siteHeader.getBoundingClientRect().bottom;el.style.top=Math.max(0,Math.ceil(headerBottom+8))+"px";}
    const close=document.createElement("button");close.type="button";close.className="mc-space-panel-close";close.setAttribute("aria-label","Close");close.textContent="×";close.onclick=closePanel;
    head.append(label,close);el.appendChild(head);document.body.appendChild(el);activePanel=el;return el;
  }
  function toggleTopMenu(){
    const menu=$("topProfileDropdown");if(!menu)return;
    const opening=menu.classList.contains("hidden");
    closePanel();
    ["topMessagesDropdown","topFriendsDropdown","notificationDropdown","reportDropdown"].forEach(id=>$(id)?.classList.add("hidden"));
    menu.classList.toggle("hidden",!opening);
  }
  function openSettings(){
    $("topProfileDropdown")?.classList.add("hidden");closePanel();
    const nav=document.querySelector('.nav[data-view="settings"]');if(nav)nav.click();
    else if(typeof openSettingsView==="function")openSettingsView();
  }
  function renderLevelPanel(stats){
    const u=user(),xp=Math.max(0,Number(u.xp)||0),level=Math.max(1,Number(u.level)||1),per=Math.max(1,Number(stats?.perLevel)||100);
    const into=xp%per,needed=into===0?per:per-into,progress=Math.min(100,into/per*100);
    const root=panelShell("🏅 Level info");
    const top=document.createElement("div");top.className="mc-space-level-top";
    const lvl=document.createElement("strong");lvl.className="mc-space-level-name";lvl.textContent="Level "+fmt(level);
    const total=document.createElement("strong");total.className="mc-space-level-total";total.textContent=fmt(xp)+" XP earned";top.append(lvl,total);root.appendChild(top);
    const bar=document.createElement("div");bar.className="mc-space-progress";const fill=document.createElement("span");fill.style.width=progress+"%";bar.appendChild(fill);root.appendChild(bar);
    const periods=document.createElement("div");periods.className="mc-space-periods";
    [["Weekly",stats?.weekly],["Monthly",stats?.monthly]].forEach(([label,value])=>{const box=document.createElement("div");box.className="mc-space-period";const small=document.createElement("small");small.textContent=label;const strong=document.createElement("b");strong.textContent=fmt(value);box.append(small,strong);periods.appendChild(box);});
    root.appendChild(periods);
    const next=document.createElement("div");next.className="mc-space-next";const left=document.createElement("span");left.textContent="Next level · "+fmt(level+1);const right=document.createElement("strong");right.textContent=fmt(needed)+" XP needed";next.append(left,right);root.appendChild(next);
  }
  function openLevel(){
    const u=user();renderLevelPanel({daily:0,weekly:0,monthly:0,perLevel:100});
    const root=activePanel;
    if(typeof api==="function")api("/api/me/xp-stats").then(result=>{
      if(activePanel!==root)return;
      state.user=state.user||{};state.user.level=Number(result.level||state.user.level||1);state.user.xp=Number(result.xp||state.user.xp||0);
      renderLevelPanel(result.stats||{});
    }).catch(error=>console.warn("Could not load XP statistics:",error?.message||error));
  }
  function transactionTitle(tx){
    const outgoing=String(tx.sender_id)===String(user().id);
    if(tx.type==="TRANSFER")return outgoing?"Sent to @"+(tx.recipient_username||"member"):"Received from @"+(tx.sender_username||"member");
    if(tx.type==="DAILY_REWARD")return"Daily reward";
    if(tx.type==="STAFF_REWARD")return"Staff reward";
    if(tx.type==="CONVERT")return"Diamond conversion";
    return String(tx.type||"Transaction").replaceAll("_"," ").toLowerCase();
  }
  function openWallet(){
    const u=user(),root=panelShell("💰 Wallet");root.classList.add("mc-space-wallet-panel");
    const balances=document.createElement("div");balances.className="mc-space-wallet-balances";
    const data=historyData&&historyData.wallet?historyData.wallet:{gold:u.gold||0,diamonds:u.diamonds||0};
    [["💎","Diamonds",data.diamonds],["🪙","Gold",data.gold]].forEach(([icon,label,value])=>{
      const row=document.createElement("div");row.className="mc-space-wallet-row";const name=document.createElement("span");name.textContent=icon+" "+label;const amount=document.createElement("strong");amount.textContent=fmt(value);row.append(name,amount);balances.appendChild(row);
    });
    root.appendChild(balances);
    const historyButton=document.createElement("button");historyButton.type="button";historyButton.className="mc-space-history-toggle";historyButton.innerHTML="<span>🧾 Wallet History</span><span>⌄</span>";root.appendChild(historyButton);
    const list=document.createElement("div");list.className="mc-space-history-list";list.hidden=true;root.appendChild(list);
    historyButton.onclick=()=>{
      list.hidden=!list.hidden;historyButton.lastElementChild.textContent=list.hidden?"⌄":"⌃";
      if(!list.hidden)renderHistory(list);
    };
    if(!historyLoaded&&typeof api==="function"){
      historyLoaded=true;
      api("/api/wallet").then(data=>{historyData=data;const panel=activePanel;if(panel&&panel.contains(historyButton)){balances.querySelectorAll(".mc-space-wallet-row").forEach((row,i)=>row.lastElementChild.textContent=fmt(i===0?data.wallet?.diamonds:data.wallet?.gold));if(!list.hidden)renderHistory(list);}}).catch(error=>{historyData=null;historyLoaded=false;const note=document.createElement("small");note.style.color="var(--muted)";note.textContent="Wallet history is unavailable for this account.";if(activePanel===root)root.appendChild(note);});
    }
  }
  function renderHistory(list){
    list.innerHTML="";
    const transactions=Array.isArray(historyData?.transactions)?historyData.transactions:[];
    if(!transactions.length){const empty=document.createElement("small");empty.style.color="var(--muted)";empty.textContent=historyData?"No wallet transactions yet.":"Loading wallet history…";list.appendChild(empty);return;}
    transactions.slice(0,5).forEach(tx=>{
      const outgoing=String(tx.sender_id)===String(user().id)||tx.type==="CONVERT";
      const row=document.createElement("div");row.className="mc-space-history-item";
      const icon=document.createElement("span");icon.textContent=tx.currency==="DIAMONDS"?"💎":"🪙";
      const copy=document.createElement("div");copy.className="mc-space-history-copy";
      const title=document.createElement("b");title.textContent=transactionTitle(tx);
      const date=document.createElement("small");date.textContent=[tx.note||"",tx.created_at?new Date(tx.created_at).toLocaleString():""].filter(Boolean).join(" · ");
      copy.append(title,date);
      const amount=document.createElement("strong");amount.className="mc-space-history-amount "+(outgoing?"mc-space-negative":"mc-space-positive");amount.textContent=(outgoing?"−":"+")+fmt(tx.amount)+(tx.currency==="DIAMONDS"?" 💎":" 🪙");
      row.append(icon,copy,amount);list.appendChild(row);
    });
  }

  function applyChatWallpaper(value){
    const messages=$("messages");if(!messages)return;
    const settings=user().settings||{},roomId=String(typeof state!=="undefined"?state.currentRoom||"":"");
    const roomMap=settings.roomChatWallpapers&&typeof settings.roomChatWallpapers==="object"?settings.roomChatWallpapers:{};
    const selected=roomId&&Object.prototype.hasOwnProperty.call(roomMap,roomId)?roomMap[roomId]:(value!==undefined?value:settings.chatWallpaper||"");
    const valid=typeof selected==="string"&&/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(selected);
    if(valid){
      messages.style.setProperty("background-image",'linear-gradient(rgba(0,0,0,.12),rgba(0,0,0,.12)),url("'+selected+'")',"important");
      messages.style.setProperty("background-size","cover","important");
      messages.style.setProperty("background-position","center","important");
      messages.style.setProperty("background-repeat","no-repeat","important");
    }else{
      ["background-image","background-size","background-position","background-repeat"].forEach(property=>messages.style.removeProperty(property));
    }
  }
  window.mcApplyRoomChatWallpaper=()=>applyChatWallpaper();
  function openWallpaper(){
    const root=panelShell("🖼️ Wallpaper");root.classList.add("mc-space-chat-panel");
    const settings=user().settings||{},roomId=String(typeof state!=="undefined"?state.currentRoom||"":"");
    const roomMap=settings.roomChatWallpapers&&typeof settings.roomChatWallpapers==="object"?settings.roomChatWallpapers:{};
    let pendingValue="",saving=false;
    const current=String(Object.prototype.hasOwnProperty.call(roomMap,roomId)?roomMap[roomId]||"":settings.chatWallpaper||"");
    const preview=document.createElement("div");preview.style.cssText="height:112px;border-radius:10px;border:1px solid var(--border);background-color:var(--panel-2);background-size:cover;background-position:center;overflow:hidden";
    if(current)preview.style.backgroundImage='url("'+current+'")';root.appendChild(preview);
    const form=document.createElement("div");form.className="mc-space-form";form.style.marginTop="10px";root.appendChild(form);
    const pick=document.createElement("label");pick.className="mc-space-save";pick.style.cssText+=";display:flex;align-items:center;justify-content:center;padding:0 10px";pick.textContent="Choose from Gallery";
    const input=document.createElement("input");input.type="file";input.accept="image/png,image/jpeg,image/webp,image/gif";input.hidden=true;pick.appendChild(input);form.appendChild(pick);
    const globalButton=document.createElement("button");globalButton.type="button";globalButton.className="mc-space-save";globalButton.textContent="Set as global";form.appendChild(globalButton);
    const roomButton=document.createElement("button");roomButton.type="button";roomButton.className="mc-space-save";roomButton.textContent="Set for this room";form.appendChild(roomButton);
    const clear=document.createElement("button");clear.type="button";clear.style.cssText="min-height:35px;border:1px solid var(--border);border-radius:9px;background:var(--panel-2);color:var(--text);font:inherit;font-size:12px;cursor:pointer";clear.textContent="Remove wallpaper";form.appendChild(clear);
    const note=document.createElement("small");note.className="mc-space-panel-note";note.textContent="Main Chat and public rooms only. Private messages are not changed.";form.appendChild(note);
    const setBusy=busy=>{saving=busy;[globalButton,roomButton,clear].forEach(button=>button.disabled=busy);};
    async function saveWallpaper(destination){
      if(saving)return;
      const value=pendingValue||current;
      if(!value){if(typeof toast==="function")toast("Choose a wallpaper first.");return;}
      if(destination==="room"&&!roomId){if(typeof toast==="function")toast("Join a room before setting a room wallpaper.");return;}
      setBusy(true);
      try{
        const body=destination==="global"?{chatWallpaper:value}:{roomChatWallpapers:{...roomMap,[roomId]:value}};
        const result=await api("/api/settings",{method:"PUT",body:JSON.stringify(body)});
        state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{})};
        if(destination==="global")state.user.settings.chatWallpaper=value;
        else state.user.settings.roomChatWallpapers={...(state.user.settings.roomChatWallpapers||{}),[roomId]:value};
        pendingValue="";applyChatWallpaper();preview.style.backgroundImage='url("'+value+'")';
        if(typeof toast==="function")toast(destination==="global"?"Global wallpaper saved.":"Room wallpaper saved.");
      }catch(error){if(typeof toast==="function")toast(error.message||"Could not save wallpaper.");}
      finally{setBusy(false);}
    }
    globalButton.onclick=()=>saveWallpaper("global");
    roomButton.onclick=()=>saveWallpaper("room");
    input.onchange=()=>{const file=input.files?.[0];if(!file)return;
      if(!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)){if(typeof toast==="function")toast("Choose PNG, JPG, WEBP or GIF.");return;}
      if(file.size>2*1024*1024){if(typeof toast==="function")toast("Choose an image smaller than 2 MB.");return;}
      const reader=new FileReader();reader.onload=()=>{pendingValue=String(reader.result||"");preview.style.backgroundImage='url("'+pendingValue+'")';};reader.onerror=()=>{if(typeof toast==="function")toast("Could not read that image.");};reader.readAsDataURL(file);
    };
    clear.onclick=async()=>{if(saving)return;setBusy(true);try{
      const hasRoomOverride=!!roomId&&Object.prototype.hasOwnProperty.call(roomMap,roomId),nextMap={...roomMap};
      if(hasRoomOverride)delete nextMap[roomId];
      const body=hasRoomOverride?{roomChatWallpapers:nextMap}:{chatWallpaper:""};
      const result=await api("/api/settings",{method:"PUT",body:JSON.stringify(body)});
      state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{}),roomChatWallpapers:nextMap};
      if(!hasRoomOverride)state.user.settings.chatWallpaper="";
      applyChatWallpaper();preview.style.backgroundImage="";
    }catch(error){if(typeof toast==="function")toast(error.message||"Could not remove wallpaper.");}finally{setBusy(false);}};
  }
  function openTheme(){
    const root=panelShell("🎨 Theme");root.classList.add("mc-space-theme-panel");
    const grid=document.createElement("div");grid.className="mc-space-theme-grid";root.appendChild(grid);
    const themes=typeof ROOM_THEMES!=="undefined"?ROOM_THEMES:[];
    const selected=String(user().settings?.theme||user().theme||"obsidian").toLowerCase();
    themes.forEach(theme=>{
      const b=document.createElement("button");b.type="button";b.className="mc-space-theme-option";b.setAttribute("aria-pressed",String(theme.id===selected));
      const swatch=document.createElement("div");swatch.className="mc-space-theme-swatch";swatch.style.setProperty("--swatch-bg",theme.palette?.bg||theme.bg||"#171522");swatch.style.setProperty("--swatch-bubble",theme.palette?.bubble||theme.bubble||"#30303a");swatch.style.setProperty("--swatch-accent",theme.palette?.accent||theme.accent||"#c6a96b");
      const name=document.createElement("span");name.textContent=(theme.emoji?theme.emoji+" ":"")+theme.name;b.append(swatch,name);
      b.onclick=async()=>{
        b.disabled=true;
        try{
          const result=await api("/api/settings",{method:"PUT",body:JSON.stringify({theme:theme.id})});
          state.user=state.user||{};state.user.settings={...(state.user.settings||{}),...(result.settings||{}),theme:theme.id};state.user.theme=theme.id;
          if(typeof applyTheme==="function")applyTheme(theme.id);
          document.querySelectorAll(".mc-space-theme-option").forEach(item=>item.setAttribute("aria-pressed",String(item===b)));
        }catch(error){if(typeof toast==="function")toast(error.message||"Could not save theme.");}
        finally{b.disabled=false;}
      };
      grid.appendChild(b);
    });
  }
  function updateIdentity(){
    const u=user(),name=$("profileQuickDisplayName"),handle=$("profileQuickUsername");
    if(name)name.textContent=u.displayName||u.username||"User";
    if(handle)handle.textContent=u.username?"@"+u.username:"Account shortcuts";
  }
  $("profileWallpaper")?.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();$("topProfileDropdown")?.classList.add("hidden");openWallpaper();});
  $("profileLevelInfo")?.addEventListener("click",event=>{
    event.preventDefault();event.stopPropagation();
    $("topProfileDropdown")?.classList.add("hidden");
    openLevel();
  });
  $("profileWallet")?.addEventListener("click",event=>{
    event.preventDefault();event.stopPropagation();
    $("topProfileDropdown")?.classList.add("hidden");
    openWallet();
  });
  $("topProfile")?.addEventListener("click",event=>{
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    toggleTopMenu();updateIdentity();
  },true);
  document.addEventListener("click",event=>{
    const target=event.target instanceof Element?event.target:null;
    if(activePanel&&target&&!activePanel.contains(target)&&!target.closest("#topProfile"))closePanel();
  });
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closePanel();});
  // Apply the account's selected time zone to every default locale timestamp site-wide.
  if(!window.__mcTimezoneFormattingInstalled){
    window.__mcTimezoneFormattingInstalled=true;
    [["toLocaleString","string"],["toLocaleDateString","date"],["toLocaleTimeString","time"]].forEach(([method])=>{
      const original=Date.prototype[method];
      Date.prototype[method]=function(locales,options){
        const zone=user().timeZone||user().settings?.timeZone;
        const opts=options&&typeof options==="object"?{...options}:{};
        if(zone&&!opts.timeZone)opts.timeZone=zone;
        try{return original.call(this,locales,opts);}catch{return original.call(this,locales,options);}
      };
    });
  }
  if(typeof api==="function")api("/api/me/preferences").then(result=>{const p=result.preferences||{};state.user=state.user||{};state.user.timeZone=p.timeZone||"";state.user.settings={...(state.user.settings||{}),...p};applyChatWallpaper(p.chatWallpaper||"");}).catch(()=>{});
  window.mcOpenCompactPanel=function(title,build){const root=panelShell(title);if(typeof build==='function')build(root);return root;};
  window.mcCloseCompactPanel=closePanel;
  updateIdentity();
})();