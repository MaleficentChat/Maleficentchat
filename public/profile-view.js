/* Public profile renderer. Loaded on first profile open. */
function profileAccountStateRows(user){
  const expiry=value=>{
    const numeric=Number(value);
    if(Number.isFinite(numeric)&&numeric>0)return numeric;
    const parsed=Date.parse(value||'');
    return Number.isFinite(parsed)?parsed:0;
  };
  const remaining=(ms,prefix)=>{
    if(prefix==='account has been kicked'){const totalHours=Math.max(1,Math.ceil(ms/3600000));return totalHours+' hour'+(totalHours===1?'':'s')+' remaining';}
    const total=Math.max(1,Math.ceil(ms/60000)),days=Math.floor(total/1440),hours=Math.floor((total%1440)/60),minutes=total%60,parts=[];
    if(days)parts.push(days+' day'+(days===1?'':'s'));
    if(hours)parts.push(hours+' hour'+(hours===1?'':'s'));
    if(minutes&&!days)parts.push(minutes+' minute'+(minutes===1?'':'s'));
    return parts.join(' ')+' remaining';
  };
  const now=Date.now(),rows=[],mute=expiry(user.mutedUntil),kick=expiry(user.kickedUntil),deletion=expiry(user.deletionScheduledFor);
  if(mute>now)rows.push({label:'🛡️ Moderation',prefix:'account has been muted',until:mute});
  if(kick>now)rows.push({label:'🛡️ Moderation',prefix:'account has been kicked',until:kick});
  if(user.banned===true||user.banned==='true'){
    const ban=expiry(user.bannedUntil);
    rows.push({label:'🛡️ Moderation',prefix:'account has been banned',until:ban>now?ban:0});
  }
  if(deletion>now)rows.push({label:'🗑️ Account',prefix:'account is on deletion',until:deletion});
  return rows.map(item=>{
    const detail=item.until?remaining(item.until-now,item.prefix):'Permanent';
    return '<div class="profile-info-row mc-profile-account-state" data-state-prefix="'+esc(item.prefix)+'" data-state-until="'+(item.until||'')+'"><b>'+esc(item.label)+'</b><span>'+esc(item.prefix)+' · '+esc(detail)+'</span></div>';
  }).join('');
}
function refreshProfileAccountStateRows(user){
  const modal=document.querySelector('#modal .profile-modal');
  const box=modal?.querySelector('#profileTabContent');
  const list=box?.querySelector('.public-profile-account-list');
  if(!list)return;
  list.querySelectorAll('.mc-profile-account-state').forEach(row=>row.remove());
  const rows=profileAccountStateRows(user||{});
  if(rows){
    // Keep moderation/account state directly above Rank on every refresh,
    // matching the initial Account-tab render.
    const rankRow=Array.from(list.children).find(row=>row.matches('.profile-info-row')&&!row.classList.contains('mc-profile-account-state'));
    if(rankRow)rankRow.insertAdjacentHTML('beforebegin',rows);
    else list.insertAdjacentHTML('beforeend',rows);
  }
}
function renderUserProfileModalImpl(user,data={}){
  const relationshipStyleId='mc-public-relationship-compact-style';
  if(!document.getElementById(relationshipStyleId)){
    const style=document.createElement('style');style.id=relationshipStyleId;
    style.textContent='.mc-public-relationship-list{display:flex;flex-direction:column;gap:4px!important;margin:4px 0 6px!important}.mc-public-relationship-card{min-height:0!important;height:auto!important;padding:4px 8px!important;gap:7px!important;border-radius:10px!important;align-items:center!important}.mc-public-relationship-avatar{width:28px!important;height:28px!important;min-width:28px!important;max-width:28px!important;object-fit:cover!important}.mc-public-relationship-copy{gap:1px!important;line-height:1.1!important}.mc-public-relationship-copy b{font-size:10px!important;line-height:1.05!important}.mc-public-relationship-copy strong{font-size:12px!important;line-height:1.1!important}.mc-public-relationship-copy small{font-size:9px!important;line-height:1.05!important;margin:0!important}.mc-profile-locked-card~*{display:none!important}';
    document.head.appendChild(style);
  }
  // Resolve equipped cosmetics locally for the viewed user's profile. These variables
  // previously existed only inside loadProfile(), causing a ReferenceError here.
  const cosmetics=Array.isArray(user.equippedCosmetics)?user.equippedCosmetics:[];
  const profileRingId=String(user.profileBorderId||user.profile_data?.profileBorderId||'default').replace(/[^a-z0-9-]/gi,'');
  const profileFrameId=String(user.profileFrameId||user.profile_data?.profileFrameId||'default').replace(/[^a-z0-9-]/gi,'');
  const frame=cosmetics.find(x=>x.category==='frame');
  const profileBadge=cosmetics.find(x=>x.category==='badge');
  const memberSince=user.createdAt?new Date(user.createdAt).toLocaleDateString():'Unknown';
  const stateRowsHtml=profileAccountStateRows(user);

  const lastSeen=user.privacy?.lastSeen!==false&&user.lastSeen?new Date(user.lastSeen).toLocaleString():'Hidden';
  const bannerStyle=user.banner?`style="--profile-cover:url('${esc(user.banner)}')"`:'';
  const isSelf=user.id===state.user.id;
  const profileLocked=!!user.profileLocked&&!isSelf;
  const liked=!!data.likedByMe;
  modal(`<div class="profile-modal kp-public-profile mc-profile-frame-${esc(profileFrameId)}" style="${profileFrameId!=='default'?'--mc-full-frame:'+({'frame-azure':'#61dcff','frame-violet':'#df8cff','frame-emerald':'#61ffb1','frame-gold':'#ffbf57','frame-orange':'#ff9d4d','frame-crimson':'#ff718e','frame-silver':'#f2f5ff'}[profileFrameId]||'#61dcff')+';--mc-profile-frame-color:'+({'frame-azure':'#61dcff','frame-violet':'#df8cff','frame-emerald':'#61ffb1','frame-gold':'#ffbf57','frame-orange':'#ff9d4d','frame-crimson':'#ff718e','frame-silver':'#f2f5ff'}[profileFrameId]||'#61dcff')+';':''}" data-profile-ring="${esc(profileRingId)}" data-profile-frame="${esc(profileFrameId)}" data-sf-user-id="${esc(user.id)}" data-sf-is-self="${isSelf?'true':'false'}" >
    <div class="profile-banner" ${bannerStyle}>
      ${user.banner?`<img class="public-profile-cover-image" src="${esc(user.banner)}" alt="" aria-hidden="true" loading="eager">`: ""}
      <div class="equipped-profile-frame mc-equipped-ring-${esc(profileRingId)}" title="Profile avatar">${avatar(user,'avatar big-avatar mc-public-profile-avatar')}</div>

      <div class="profile-stats" ${user.profilePrivacyControls?.accountTab===false&&!isSelf?'hidden':''}><div class="profile-stat-group">${user.profilePrivacyControls?.levelXp===false&&!isSelf?'':`<span class="profile-stat"><span class="profile-stat-icon">⭐</span><span>${user.level||1}</span></span><span class="profile-stat"><span class="profile-stat-icon">✦</span><span>XP ${user.xp||0}</span></span>`}${!isSelf?`<button type="button" class="profile-stat profile-like-trigger" id="profileLikeBtn" aria-label="Like profile" aria-pressed="${liked}"><span class="profile-stat-icon">❤️</span><span class="profile-like-count">${Number(data.profileLikes??user.profileLikes??0).toLocaleString()}</span></button>`:""}</div><div class="profile-action-group">${isSelf?'<button class="mini profile-edit-btn" id="profileEditBtn" title="Edit profile" aria-label="Edit profile">✏️</button><button type="button" class="mini profile-banner-camera-action" id="profileBannerCamera" title="Change background picture" aria-label="Change background picture" hidden style="display:none!important">📷</button><button type="button" class="mini profile-banner-remove-action" id="profileBannerRemove" title="Remove background picture" aria-label="Remove background picture" hidden style="display:none!important">×</button><button type="button" class="mini profile-back-action" id="profileBackBtn" title="Back to public profile" aria-label="Back to public profile" hidden style="display:none!important">↩</button>':'' + '<button type="button" class="mini profile-header-close" id="profileHeaderClose" title="Close profile" aria-label="Close profile" style="display:grid!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important">×</button><button class="mini profile-edit-btn" id="profileMenuBtn" title="Profile actions" aria-label="Profile actions">☰</button>'+((canFeature("account_modifications")&&canAccessStaffTarget(user)&&(canFeature("manage_avatar")||canFeature("profile_backgrounds")))?'<button type="button" class="mini profile-media-controls-btn" id="profileMediaControlsBtn" title="Show picture controls" aria-label="Show picture controls" aria-pressed="false">✏️</button>':'')+((canFeature("account_modifications")||canFeature("edit_email")||canFeature("change_password")||canFeature("manage_staff_accounts")||((user.isAuroraBot||user.isMalBot||user.isBotBot)&&canFeature("manage_owner_space"))) && (canAccessStaffTarget(user)|| ((user.isAuroraBot||user.isMalBot||user.isBotBot)&&canFeature("manage_owner_space"))) ? '' : '')}</div></div>
      <div class="profile-rank mc-rank-${rankSystem.normalize(user.rank).toLowerCase()}">${(user.isAuroraBot||user.isPhillipBot||user.isMalBot||user.isBotBot)?'<span class="profile-rank-symbol mc-rank-badge-icon mc-rank-motion">'+esc(rankSystem.icon(user.rank))+'</span>'+esc(rankSystem.label(user.rank))+' · 🤖 '+(user.isAuroraBot?'AI Companion':user.isPhillipBot?'AI User':user.isMalBot?'Chat Assistant':'Bot'):user.profilePrivacyControls?.rankBadge===false&&!isSelf?'':'<span class="profile-rank-symbol mc-rank-badge-icon mc-rank-motion">'+esc(rankSystem.icon(user.rank))+'</span>'+esc(rankSystem.label(user.rank))+(user.verified?' · ✓ Verified':'')}</div>
      <div class="profile-name mc-name-color-target mc-username-effect-target" data-username="${esc(user.username)}" data-user-id="${esc(user.id)}" data-name-color="${esc(user.settings?.usernameColor||user.profileColor||'')}" data-name-animation="${esc(user.settings?.usernameColorEffect||'none')}" data-color-effect="${esc(user.settings?.usernameColorEffect||'none')}" data-mc-effect="${esc(user.settings?.usernameDecorationEffect||'')}" style="--mc-color:${esc(user.settings?.usernameColor||user.profileColor||'currentColor')};--mc-strength:${Number(user.settings?.usernameColorIntensity||65)/100};--mc-speed:${Number(user.settings?.usernameColorSpeed||50)/100}">${esc(user.displayName)}${user._nickname?` <span class="nickname-badge">“${esc(user._nickname)}”</span>`:''}${nameStickerAccessory(user)}</div></div>
    <div class="profile-tabs${user.isAuroraBot?' profile-tabs-aurora':''}" ${profileLocked?'style="display:none"':user.isAuroraBot?'style="display:flex;flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin"':''}>
      <button class="profile-tab" data-tab="more">More</button>
      ${isSelf||user.profilePrivacyControls?.accountTab!==false?'<button class="profile-tab active" data-tab="info">Account</button>':''}
      ${(isSelf||user.profilePrivacyControls?.aboutTab!==false)&&(user.privacy?.bio!==false||user.privacy?.country!==false||user.privacy?.location!==false||user.privacy?.pronouns!==false||user.privacy?.website!==false||user.privacy?.interests!==false)?'<button class="profile-tab" data-tab="about">About Me</button>':''}
      ${isSelf||(user.profilePrivacyControls?.friendsTab!==false&&user.privacy?.friends!==false)?'<button class="profile-tab" data-tab="friends">Friends</button>':''}
      ${isSelf||(user.profilePrivacyControls?.friendshipTab!==false&&user.profilePrivacyControls?.friendsTab!==false&&user.privacy?.friends!==false)?'<button class="profile-tab" data-tab="friendship">Friendship Level</button>':''}
      ${isSelf||(user.profilePrivacyControls?.guestbookTab!==false&&user.privacy?.showGuestbook!==false)?'<button class="profile-tab" data-tab="guestbook">📖 Guestbook</button>':''}
      ${isSelf||(user.profilePrivacyControls?.giftsTab!==false&&user.privacy?.showGifts!==false)?'<button class="profile-tab" data-tab="gifts">🎁 Gifts</button>':''}
      ${isSelf||(user.profilePrivacyControls?.photosTab!==false&&user.privacy?.photos!==false)?'<button class="profile-tab" data-tab="photos">📷 Photos</button>':''}
      
    </div>
    <div id="profileTabContent" class="profile-info">${profileLocked?'<div class="about-card mc-profile-locked-card" style="display:grid;gap:9px;text-align:center;padding:24px 16px"><div style="font-size:34px">🔒</div><h3 style="margin:0">This profile is locked</h3><p class="muted" style="margin:0">This user has restricted access to their profile details.</p><small class="muted">Only authorised viewers can open this profile.</small></div>':''}</div>
  </div>`);
  // Public profile avatar: bind to the frame itself, and resolve the image URL
  // at click time so lazy-loaded images and framed avatars both open reliably.
  if(!document.getElementById('mcSharedProfileEditorStyles')){const style=document.createElement('style');style.id='mcSharedProfileEditorStyles';style.textContent='.mc-self-profile-edit-list{display:flex;flex-direction:column;gap:3px;width:100%;padding:0;margin:0}.mc-self-profile-edit-list .settings-row{width:100%;height:34px;min-height:34px;max-height:34px;box-sizing:border-box;text-align:left;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center!important;gap:7px;padding:3px 8px;margin:0;border:0;border-bottom:1px solid rgba(255,255,255,.09);border-radius:8px;background:transparent;color:inherit;overflow:hidden;white-space:nowrap;line-height:1!important}.mc-self-profile-edit-list .settings-row>span,.mc-self-profile-edit-list .settings-row>b,.mc-self-profile-edit-list .settings-row>strong{align-self:center!important;display:flex;align-items:center;line-height:1!important;margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important}.mc-self-profile-edit-list .settings-row>span{height:20px}.mc-self-profile-edit-list .settings-row>b{height:20px;font-size:12px;font-weight:650}.mc-self-profile-edit-list .settings-row>strong{height:20px}.mc-self-profile-edit-list .settings-row>span{display:inline-flex;flex:0 0 20px;width:20px;min-width:20px;align-items:center;justify-content:center;font-size:14px}.mc-self-profile-edit-list .settings-row>b{display:block;flex:1 1 auto;min-width:0;font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis}.mc-self-profile-edit-list .settings-row>small{display:none!important}.mc-self-profile-edit-list .settings-row>strong{display:block;flex:0 0 auto;margin-left:auto;font-size:14px}.profile-modal .profile-tabs{display:flex;justify-content:center;align-items:center;gap:10px}.profile-modal .profile-tabs .profile-tab{flex:0 0 auto;min-width:100px}.mc-profile-avatar-camera,.mc-profile-avatar-remove{position:absolute;z-index:8;display:grid;place-items:center;width:30px;height:30px;border:2px solid #141414;border-radius:50%;box-shadow:0 2px 10px #0008;bottom:-25px;top:auto}.mc-profile-avatar-camera{left:calc(50% - 34px);right:auto;background:var(--accent,#8b5cf6);color:white}.mc-profile-avatar-remove{left:calc(50% + 4px);right:auto;background:#b42335;color:white;font-size:22px}.equipped-profile-frame{position:relative;margin-bottom:38px;overflow:visible}.profile-action-group .profile-banner-camera-action{background:var(--accent,#8b5cf6);color:white}.profile-action-group .profile-banner-remove-action{background:#b42335;color:white;font-size:20px}.profile-action-group .profile-back-action{background:var(--panel,#252525);color:inherit;font-size:17px}.profile-action-group [hidden]{display:none!important}.profile-action-group #profileHeaderClose{order:999!important;margin-left:auto!important;display:inline-flex!important;visibility:visible!important;opacity:1!important}.profile-action-group #profileEditBtn{order:1!important}.mc-profile-back-button{position:absolute;z-index:8;display:grid;place-items:center;width:30px;height:30px;left:calc(50% + 40px);bottom:-36px;top:auto;border:2px solid #141414;border-radius:50%;background:var(--panel,#252525);color:inherit;box-shadow:0 2px 10px #0008;font-size:17px}';document.head.appendChild(style);}
  const profileAvatarFrame=document.querySelector('#modal .profile-modal .equipped-profile-frame');
  if(profileAvatarFrame){
    profileAvatarFrame.setAttribute('role','button');
    profileAvatarFrame.setAttribute('tabindex','0');
    profileAvatarFrame.setAttribute('aria-label','Open profile picture');
    profileAvatarFrame.style.cursor='zoom-in';
    const openProfileAvatar=(event)=>{
      event?.preventDefault?.();
      event?.stopPropagation?.();
      if(document.getElementById('profileAvatarViewer'))return;
      const profileAvatarImage=profileAvatarFrame.querySelector('.big-avatar img');
      const imageUrl=String(user.avatar||profileAvatarImage?.currentSrc||profileAvatarImage?.src||'').trim();
      const dualOptions=Array.isArray(user.dualDpOptions)?user.dualDpOptions.filter(option=>option&&typeof option.label==='string'):[];
      if(!imageUrl&&!dualOptions.length){toast('This profile has no picture to open.');return;}
      let activeDualIndex=Math.max(0,dualOptions.findIndex(option=>option.url&&option.url===imageUrl));
      const viewer=document.createElement('div');
      viewer.id='profileAvatarViewer';
      viewer.className='profile-avatar-viewer';
      viewer.setAttribute('role','dialog');
      viewer.setAttribute('aria-modal','true');
      viewer.setAttribute('aria-label','Profile picture');
      const image=document.createElement('img');
      image.alt=(user.displayName||user.username||'Profile picture')+' profile picture';
      image.loading='eager';
      image.decoding='async';
      const emptyPhoto=document.createElement('div');
      emptyPhoto.textContent='No photo set';
      emptyPhoto.style.cssText='display:none;min-width:min(72vw,320px);min-height:220px;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.2);border-radius:14px;background:rgba(255,255,255,.07);color:#fff;font-size:14px';
      if(imageUrl){image.src=imageUrl;}else{image.style.display='none';}
      let dualLabel=null,dualCounter=null;
      const setDualIndex=(next)=>{if(!dualOptions.length)return;activeDualIndex=(next+dualOptions.length)%dualOptions.length;const item=dualOptions[activeDualIndex];if(item.url){image.src=item.url;image.style.display='block';emptyPhoto.style.display='none';}else{image.removeAttribute('src');image.style.display='none';emptyPhoto.style.display='flex';}image.alt=(user.displayName||user.username||'Profile picture')+' · '+item.label;if(dualLabel)dualLabel.textContent=item.label;if(dualCounter)dualCounter.textContent=(activeDualIndex+1)+' / '+dualOptions.length;};
      if(dualOptions.length>1){
        const controls=document.createElement('div');controls.className='mc-dual-dp-viewer-controls';controls.style.cssText='display:flex;align-items:center;justify-content:center;gap:14px;margin-top:12px;color:white;font-size:13px';
        const prev=document.createElement('button');prev.type='button';prev.className='profile-avatar-viewer-close';prev.textContent='‹';prev.setAttribute('aria-label','Previous profile photo');prev.style.cssText='position:static;width:38px;height:38px';
        const next=document.createElement('button');next.type='button';next.className='profile-avatar-viewer-close';next.textContent='›';next.setAttribute('aria-label','Next profile photo');next.style.cssText='position:static;width:38px;height:38px';
        const info=document.createElement('span');info.style.cssText='display:flex;flex-direction:column;align-items:center;gap:3px;min-width:120px';
        dualLabel=document.createElement('strong');dualCounter=document.createElement('small');info.append(dualLabel,dualCounter);controls.append(prev,info,next);
        prev.addEventListener('click',()=>setDualIndex(activeDualIndex-1));next.addEventListener('click',()=>setDualIndex(activeDualIndex+1));
        let touchX=null;image.addEventListener('touchstart',event=>{touchX=event.changedTouches?.[0]?.clientX??null;},{passive:true});image.addEventListener('touchend',event=>{if(touchX===null)return;const dx=(event.changedTouches?.[0]?.clientX??touchX)-touchX;touchX=null;if(Math.abs(dx)>35)setDualIndex(activeDualIndex+(dx<0?1:-1));},{passive:true});
        viewer.appendChild(controls);setDualIndex(activeDualIndex);
      }
      const close=document.createElement('button');
      close.type='button';
      close.className='profile-avatar-viewer-close';
      close.setAttribute('aria-label','Close profile picture');
      close.textContent='×';
      const previousOverflow=document.body.style.overflow;
      const dismiss=()=>{
        viewer.remove();
        document.body.style.overflow=previousOverflow;
        document.removeEventListener('keydown',onKeyDown);
      };
      const onKeyDown=(keyEvent)=>{if(keyEvent.key==='Escape')dismiss();else if(dualOptions.length>1&&keyEvent.key==='ArrowRight')setDualIndex(activeDualIndex+1);else if(dualOptions.length>1&&keyEvent.key==='ArrowLeft')setDualIndex(activeDualIndex-1);};
      close.addEventListener('click',dismiss);
      viewer.addEventListener('click',(clickEvent)=>{if(clickEvent.target===viewer)dismiss();});
      image.addEventListener('click',(clickEvent)=>clickEvent.stopPropagation());
      image.addEventListener('error',()=>{toast('Could not load this profile picture.');dismiss();});
      viewer.append(image,emptyPhoto,close);
      document.body.appendChild(viewer);
      document.body.style.overflow='hidden';
      document.addEventListener('keydown',onKeyDown);
      close.focus();
    };
    profileAvatarFrame.addEventListener('click',openProfileAvatar);
    profileAvatarFrame.addEventListener('keydown',(event)=>{
      if(event.key==='Enter'||event.key===' '){openProfileAvatar(event);}
    });
  }
  const bindProfileMusic=()=>{
    const box=mcGetById('profileTabContent'),audio=mcGetById('profileMusicAudio'),toggle=mcGetById('profileMusicToggle');
    if(!box||!audio||!toggle||toggle.dataset.bound)return;
    toggle.dataset.bound='1';
    const sync=()=>{const playing=!audio.paused&&!audio.ended;toggle.textContent=playing?'Ⅱ':'▶';toggle.setAttribute('aria-label',playing?'Pause profile music':'Play profile music');toggle.classList.toggle('playing',playing);};
    toggle.addEventListener('click',async()=>{try{if(audio.paused)await audio.play();else audio.pause();}catch{toast('This audio link could not be played.');}sync();});
    audio.addEventListener('play',sync);audio.addEventListener('pause',sync);audio.addEventListener('ended',sync);
    if(state.user?.settings?.autoPlayProfileMusic){
      audio.autoplay=true;audio.preload='auto';
      const tryAutoplay=()=>{if(!audio.isConnected||!state.user?.settings?.autoPlayProfileMusic)return;audio.play().then(sync).catch(()=>{});};
      audio.addEventListener('canplay',tryAutoplay,{once:true});
      if(audio.readyState>=2)tryAutoplay();else audio.load();
    }
  };
  const renderTab=(tab)=>{
    document.querySelectorAll('.profile-tab').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);if(active)b.scrollIntoView({block:'nearest',inline:'nearest'});});
    const box=mcGetById('profileTabContent');
    if(tab==='info') { box.innerHTML=`
      ${user.profileMusicUrl?`<div class="profile-music-pill account-profile-music"><button type="button" class="profile-music-toggle" id="profileMusicToggle" aria-label="Play profile music">▶</button><span class="profile-music-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="profile-music-title">${esc(user.profileMusicTitle||'Profile music')}</span><audio id="profileMusicAudio" preload="auto" autoplay src="${esc(safeProfileUrl(user.profileMusicUrl))}"></audio></div>`:''}
      <div class="profile-account-details public-profile-account-list">
        ${stateRowsHtml}\n\n        <div class="profile-info-row"><b>🏅 Rank</b><span class="profile-rank-value mc-rank-${rankSystem.normalize(user.rank).toLowerCase()}"><span class="profile-rank-symbol mc-rank-badge-icon">${esc(rankSystem.icon(user.rank))}</span>${esc(rankSystem.label(user.rank))}</span></div>
        <div class="profile-info-row"><b>⭐ Level</b><span>${user.level||1} · ${Number(user.xp||0).toLocaleString()} XP</span></div>
        <div class="profile-info-row"><b>💎 Diamonds</b><span>${Number(user.diamonds||0).toLocaleString()}</span></div>
        ${user.privacy?.relationship!==false&&(user.activeRelationships||[]).length?`<div class="profile-info-row"><b>Relationships</b><span>${user.activeRelationships.length}</span></div><div class="mc-public-relationship-list">${user.activeRelationships.map(rel=>`<div class="mc-public-relationship-card">${rel.partner?.avatar?`<img class="mc-public-relationship-avatar" src="${esc(rel.partner.avatar)}" alt="${esc(rel.partner.displayName||rel.partner.username||'Partner')}">`:'<span class="mc-public-relationship-avatar mc-public-relationship-avatar-fallback">👤</span>'}<div class="mc-public-relationship-copy"><b>${esc(String(rel.type||"Relationship").replace(/^[\\s💞❤️💕💗💖💘💝]+/u,"").toUpperCase())}</b><strong>${esc(rel.partner?.displayName||rel.partner?.username||'Member')}</strong><small>Together for ${Math.max(1,Math.floor((Date.now()-Number(rel.acceptedAt||rel.createdAt||Date.now()))/86400000))} day${Math.max(1,Math.floor((Date.now()-Number(rel.acceptedAt||rel.createdAt||Date.now()))/86400000))===1?'':'s'}</small></div></div>`).join('')}</div>`:''}
        <div class="profile-info-row"><b>📅 Member since</b><span>${esc(memberSince)}</span></div>
        <div class="profile-info-row"><b>🟢 Status</b><span class="profile-online-status ${user.online?'is-online':'is-offline'}">${user.online?'Online':'Offline'}</span></div>
        <div class="profile-info-row"><b>🚪 Room</b><span class="profile-live-room">${(user.online&&user.currentRoom)||user.lastRoom?(((user.online&&user.currentRoom)||user.lastRoom).icon?esc(((user.online&&user.currentRoom)||user.lastRoom).icon)+' ':'')+esc(((user.online&&user.currentRoom)||user.lastRoom).name||'Chat'):'Not in a room'}</span></div>
        ${user.privacy?.lastSeen!==false?'<div class="profile-info-row"><b>◉ Last seen</b><span>'+esc(lastSeen)+'</span></div>':''}
      </div>
      <div class="profile-actions">${!isSelf&&canFeature('profile_note')&&canAccessStaffTarget(user)?'<button class="mini" id="profileNoteBtn">📝 Add Note <span id="profileNoteDot" style="display:none">●</span></button>':''}${!isSelf&&canFeature('manage_feature_blocks')&&canAccessStaffTarget(user)?'<button class="mini" id="profileFeatureBlockBtn">🚫 Feature Block</button>':''}</div>`;
      bindProfileMusic();
      const updateProfileStateCountdowns=()=>{
        if(!box.isConnected){clearInterval(box._profileStateCountdown);box._profileStateCountdown=null;return;}
        const current=Date.now();
        box.querySelectorAll('.mc-profile-account-state[data-state-until]').forEach(row=>{
          const until=Number(row.dataset.stateUntil||0);
          if(!until)return;
          if(until<=current){row.remove();return;}
          const prefix=row.dataset.statePrefix||'Account status';
          const remainingMs=until-current;
          let detail='';
          if(prefix==='account has been kicked'){const hours=Math.max(1,Math.ceil(remainingMs/3600000));detail=hours+' hour'+(hours===1?'':'s')+' remaining';}
          else{const totalMinutes=Math.max(1,Math.ceil(remainingMs/60000)),days=Math.floor(totalMinutes/1440),hours=Math.floor((totalMinutes%1440)/60),minutes=totalMinutes%60,parts=[];if(days)parts.push(days+' day'+(days===1?'':'s'));if(hours)parts.push(hours+' hour'+(hours===1?'':'s'));if(minutes&&!days)parts.push(minutes+' minute'+(minutes===1?'':'s'));detail=parts.join(' ')+' remaining';}
          const span=row.querySelector('span');
          if(span)span.textContent=prefix+' · '+detail;
        });
      };
      if(box._profileStateCountdown)clearInterval(box._profileStateCountdown);
      box._profileStateCountdown=setInterval(updateProfileStateCountdowns,15000);
      updateProfileStateCountdowns();
    }
    else if(tab==='about') box.innerHTML=`<div class="profile-about-redesign">
      <div class="profile-account-details public-profile-account-list">
      ${user.privacy?.country!==false&&user.country?`<div class="profile-info-row"><b>🌍 Country</b><span>${esc(countryFlagFor(user.countryCode||user.country))} ${esc(user.country)}</span></div>`:''}
      ${user.language?`<div class="profile-info-row"><b>🌐 Language</b><span>${esc(({en:"English",hi:"हिन्दी",bn:"বাংলা",ta:"தமிழ்",te:"తెలుగు",mr:"मराठी",gu:"ગુજરાતી",pa:"ਪੰਜਾਬੀ",ur:"اردو",es:"Español",fr:"Français",de:"Deutsch",pt:"Português",it:"Italiano",ja:"日本語",ko:"한국어",zh:"中文",ar:"العربية",ru:"Русский",id:"Bahasa Indonesia",th:"ไทย",tr:"Türkçe"})[user.language]||user.language)}</span></div>`:''}
      ${user.privacy?.location!==false&&user.location?`<div class="profile-info-row"><b>📍 Location</b><span>${esc(user.location)}</span></div>`:''}
      ${user.privacy?.pronouns!==false&&user.pronouns?`<div class="profile-info-row"><b>Pronouns</b><span>${esc(user.pronouns)}</span></div>`:''}
      ${user.privacy?.website!==false&&user.website?`<div class="profile-info-row"><b>🔗 Website</b><span><a href="${esc(safeProfileUrl(user.website))}" target="_blank" rel="noopener noreferrer">${esc(user.website)}</a></span></div>`:''}
      ${user.privacy?.interests!==false&&user.interests?.length?`<div class="profile-info-row"><b>✨ Interests</b><span>${user.interests.map(x=>esc(x)).join(' · ')}</span></div>`:''}
      </div>
      ${user.privacy?.bio!==false?`<section class="profile-about-bio"><h3>About Me</h3><p>${esc(user.bio||'This user has not written an About Me yet.')}</p></section>`:''}
      ${isSelf?`<div class="profile-actions"><button class="primary" id="editAboutBtn">✏️ Edit About Me</button></div>`:''}
    </div>`;
    else if(tab==='photos') renderProfilePhotos();

    else if(tab==='friends'){
      box.innerHTML=`<div class="profile-friends-grid-wrap"><div class="profile-friends-grid" id="profileFriendsGrid"><span class="muted">Loading friends…</span></div></div>`;
      api('/api/users/'+encodeURIComponent(user.id)+'/friends').then(result=>{
        if(!box.isConnected)return;
        const grid=mcGetById('profileFriendsGrid'),friends=result.users||[];if(!grid)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><p class="muted">This user has hidden their friends list.</p></div>';return;}
        grid.innerHTML=friends.length?friends.map(friend=>`<button type="button" class="profile-friend-tile" data-friend-profile="${esc(friend.id)}" title="${esc(friend.displayName||friend.username)}"><span class="profile-friend-photo">${avatar(friend)}</span><span class="profile-friend-name">${esc(friend.displayName||friend.username)}</span></button>`).join(''):'<p class="muted">No friends to show yet.</p>';
        grid.querySelectorAll('[data-friend-profile]').forEach(button=>button.addEventListener('click',()=>openUser(button.dataset.friendProfile)));
      }).catch(error=>{const grid=mcGetById('profileFriendsGrid');if(grid)grid.innerHTML='<p class="muted">'+esc(error.message||'Could not load friends.')+'</p>';});
    }
    else if(tab==='friendship'){
      box.innerHTML='<div class="profile-friendship-wrap"><div class="profile-friendship-list" id="profileFriendshipList"><p class="muted">Loading friendship levels…</p></div></div>';
      api('/api/users/'+encodeURIComponent(user.id)+'/friendship-levels').then(result=>{
        if(!box.isConnected)return;
        const list=mcGetById('profileFriendshipList');if(!list)return;
        if(result.hidden){list.innerHTML='<p class="muted">This user has hidden their friendship list.</p>';return;}
        const levels=[{name:'New Friends',icon:'🤝',min:0,next:100},{name:'Getting Closer',icon:'💗',min:100,next:500},{name:'Close Friends',icon:'💕',min:500,next:1500},{name:'Best Friends',icon:'💞',min:1500,next:3500},{name:'Soul Friends',icon:'💖',min:3500,next:7000},{name:'Forever Friends',icon:'♾️',min:7000,next:null}];
        const friendships=result.friendships||[];
        list.innerHTML=friendships.length?friendships.map(item=>{
          const points=Math.max(0,Number(item.points)||0),level=levels.reduce((current,candidate)=>points>=candidate.min?candidate:current,levels[0]),progress=level.next?Math.max(0,Math.min(100,(points-level.min)/(level.next-level.min)*100)):100;
          const nextText=level.next?points.toLocaleString()+' / '+level.next.toLocaleString()+' pts':points.toLocaleString()+' pts · Maximum level';
          return '<article class="profile-friendship-card"><button type="button" class="profile-friendship-user" data-friendship-profile="'+esc(item.user.id)+'"><span class="profile-friendship-avatar">'+avatar(item.user)+'</span><span class="profile-friendship-identity"><b>'+esc(item.user.displayName||item.user.username)+'</b><small>'+esc(item.user.rank||'Member')+'</small></span></button><div class="profile-friendship-level"><span class="profile-friendship-level-icon">'+level.icon+'</span><span><b>'+level.name+'</b><small>'+nextText+'</small></span><span class="profile-friendship-level-number">Level '+(levels.indexOf(level)+1)+'</span></div><div class="profile-friendship-progress" role="progressbar" aria-valuenow="'+Math.round(progress)+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+progress+'%"></span></div></article>';
        }).join(''):'<p class="muted">No accepted friends yet. Add friends and start building your friendship levels! 💕</p>';
        list.querySelectorAll('[data-friendship-profile]').forEach(button=>button.addEventListener('click',()=>openUser(button.dataset.friendshipProfile)));
      }).catch(error=>{const list=mcGetById('profileFriendshipList');if(list)list.innerHTML='<p class="muted">'+esc(error.message||'Could not load friendship levels.')+'</p>';});
    }
    else if(tab==='guestbook'){
      box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">Loading messages…</p></div>';
      api('/api/users/'+encodeURIComponent(user.id)+'/guestbook').then(result=>{
        if(!box.isConnected)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">This user has hidden their guestbook.</p></div>';return;}
        const entries=result.entries||[];
        const ownerControls=result.isOwner;
        const dateLabel=value=>{try{return new Date(value).toLocaleString();}catch{return '';}};
        const statusLabel=status=>status==='APPROVED'?'Visible':status==='HIDDEN'?'Hidden':'Awaiting approval';
        box.innerHTML='<div class="about-card guestbook-card"><div class="guestbook-heading"><div><h3>📖 Guestbook</h3><p class="muted">'+(ownerControls?'Approve messages before they appear on your profile.':'Leave a little note for @'+esc(user.username)+'.')+'</p></div></div>'+
          
          (result.canPost?'<form id="guestbookPostForm" class="guestbook-compose"><textarea id="guestbookMessage" maxlength="500" rows="3" placeholder="Write a kind message…"></textarea><div class="guestbook-compose-footer"><small>Up to 500 characters · visible after approval</small><button class="primary" type="submit">Sign Guestbook</button></div></form>':(!ownerControls?'<p class="guestbook-note">Anyone can leave a message here.</p>':''))+
          '<div class="guestbook-list">'+(entries.length?entries.map(entry=>'<article class="guestbook-entry"><div class="guestbook-entry-head"><div class="guestbook-author">'+avatar({username:entry.authorUsername,avatar:entry.authorAvatar})+'<span><b>'+esc(entry.authorDisplayName||entry.authorUsername)+'</b><small>@'+esc(entry.authorUsername)+' · '+esc(dateLabel(entry.createdAt))+'</small></span></div>'+(ownerControls?'<span class="guestbook-status">'+esc(statusLabel(entry.status))+'</span>':'')+'</div><p class="guestbook-message">'+esc(entry.message)+'</p>'+(ownerControls?'<div class="guestbook-actions">'+(entry.status!=='APPROVED'?'<button type="button" class="mini" data-guestbook-action="APPROVED" data-entry-id="'+esc(entry.id)+'">✓ Approve</button>':'')+(entry.status!=='HIDDEN'?'<button type="button" class="mini" data-guestbook-action="HIDDEN" data-entry-id="'+esc(entry.id)+'">Hide</button>':'')+'<button type="button" class="mini danger" data-guestbook-delete="'+esc(entry.id)+'">Delete</button></div>':'')+'</article>').join(''):'<p class="guestbook-empty">'+(ownerControls?'No guestbook messages yet. Share your profile with friends!':'No approved messages yet. Be the first to leave a note!')+'</p>')+'</div></div>';
        mcGetById('guestbookVisibilityToggle')?.addEventListener('change',async event=>{
          const previous=!event.target.checked;
          try{await api('/api/profile',{method:'PUT',body:JSON.stringify({privacy:{showGuestbook:event.target.checked}})});user.privacy={...(user.privacy||{}),showGuestbook:event.target.checked};if(state.user&&String(state.user.id)===String(user.id))state.user.privacy={...(state.user.privacy||{}),showGuestbook:event.target.checked};toast(event.target.checked?'Guestbook is visible on your profile.':'Guestbook is hidden from your profile.');}
          catch(error){event.target.checked=previous;toast(error.message||'Could not update guestbook privacy.');}
        });
        mcGetById('guestbookPostForm')?.addEventListener('submit',async event=>{
          event.preventDefault();
          const form=event.currentTarget;
          const field=mcGetById('guestbookMessage');
          const message=field?.value||'';
          if(!message.trim()){field?.focus();return;}
          const button=form.querySelector('button[type="submit"]');
          if(button){button.disabled=true;button.textContent='Sending…';}
          try{
            await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook',{method:'POST',body:JSON.stringify({message})});
            toast('Message sent for approval.');
            // Keep the sender on the guestbook tab and show a clear confirmation.
            // Pending notes are intentionally not shown in the public message list,
            // so reloading the tab here made a successful send look like a blank page.
            form.outerHTML='<div class="about-card guestbook-sent-notice" role="status"><h3>✓ Note sent successfully</h3><p>Your message is waiting for the profile owner to approve it. It will appear on their guestbook once approved.</p></div>';
          }catch(error){
            if(button){button.disabled=false;button.textContent='Sign Guestbook';}
            toast(error.message||'Could not send message.');
          }
        });
        box.querySelectorAll('[data-guestbook-action]').forEach(button=>button.addEventListener('click',async()=>{
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook/'+encodeURIComponent(button.dataset.entryId),{method:'PATCH',body:JSON.stringify({status:button.dataset.guestbookAction})});toast(button.dataset.guestbookAction==='APPROVED'?'Message approved.':'Message hidden.');renderTab('guestbook');}
          catch(error){toast(error.message||'Could not update message.');}
        }));
        box.querySelectorAll('[data-guestbook-delete]').forEach(button=>button.addEventListener('click',async()=>{
          if(!confirm('Delete this guestbook message permanently?'))return;
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/guestbook/'+encodeURIComponent(button.dataset.guestbookDelete),{method:'DELETE'});toast('Guestbook message deleted.');renderTab('guestbook');}
          catch(error){toast(error.message||'Could not delete message.');}
        }));
      }).catch(error=>{if(box.isConnected)box.innerHTML='<div class="about-card"><h3>📖 Guestbook</h3><p class="muted">'+esc(error.message||'Could not load guestbook.')+'</p></div>';});
    }
    else if(tab==='gifts'){
      box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">Gold gifts received by this user.</p><div class="gift-profile-list">Loading gifts…</div></div>';
      Promise.all([api('/api/users/'+encodeURIComponent(user.id)+'/gifts'),api('/api/gifts/catalog')]).then(([giftData,catalogData])=>{
        if(!box.isConnected)return;
        if(giftData.hidden){box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">This user has hidden their gifts.</p></div>';return;}
        const gifts=giftData.gifts||[],catalog=catalogData.gifts||[];
        box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">Gifts received by @'+esc(user.username)+'.</p>'+
          
          (!isSelf?'<button class="primary gift-open-send" id="sendGiftFromProfile">🎁 Send a gift · Use gold</button>':'')+
          '<div class="gift-profile-grid">'+(gifts.length?(()=>{const grouped=new Map();gifts.forEach(g=>{const key=String(g.gift_name||'Gift')+'|'+String(g.gift_icon||'🎁');const item=grouped.get(key)||{name:g.gift_name||'Gift',icon:g.gift_icon||'🎁',quantity:0};item.quantity++;grouped.set(key,item);});return Array.from(grouped.values()).map(g=>'<article class="gift-profile-tile"><span class="gift-profile-art">'+esc(g.icon)+'</span><b>'+esc(g.name)+'</b><small>× '+g.quantity+'</small></article>').join('');})():'<p class="muted">No gifts yet. Send the first one! 💜</p>')+'</div></div>';
        mcGetById('giftVisibilityToggle')?.addEventListener('change',async e=>{try{await api('/api/users/me/gift-visibility',{method:'PATCH',body:JSON.stringify({showGifts:e.target.checked})});user.privacy={...(user.privacy||{}),showGifts:e.target.checked};if(state.user&&String(state.user.id)===String(user.id))state.user.privacy={...(state.user.privacy||{}),showGifts:e.target.checked};toast(e.target.checked?'Gifts are visible on your profile.':'Gifts are now hidden from your profile.');}catch(err){e.target.checked=!e.target.checked;toast(err.message)}});
        mcGetById('sendGiftFromProfile')?.addEventListener('click',()=>openGiftPicker(user,catalog));
      }).catch(e=>{if(box.isConnected)box.innerHTML='<div class="about-card"><h3>🎁 Gifts</h3><p class="muted">'+esc(e.message||'Could not load gifts.')+'</p></div>';});
    }
    else if(tab==='more') box.innerHTML=`<div class="about-card profile-more-redesign">
      ${isSelf?'<button class="settings-row" type="button" id="profileViewAccountBtn"><span>👁️</span><b>View account</b><strong>›</strong></button>':''}
      ${user.isAuroraBot&&canFeature('manage_owner_space')?'<details class="profile-more-dropdown" id="profileMoreAuroraDaily"><summary><span class="profile-more-icon">🤖</span><span class="profile-more-label"><b>Aurora Daily Messages</b><small>Authorized staff · Daily usage</small></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileAuroraDailyBox"><p class="muted">Open to load usage.</p></div></details>':''}
      ${(user.isPhillipBot||String(user.username||'').toLowerCase()==='phillip')&&canFeature('manage_owner_space')?'<details class="profile-more-dropdown" id="profileMorePhillipControls"><summary><span class="profile-more-icon">🤖</span><span class="profile-more-label"><b>Phillip AI Controls</b><small>Online status · Public chat · Profile</small></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profilePhillipControlsBox"><p class="muted">Open to manage Phillip.</p></div></details>':''}
      ${canFeature('view_user_wallet')&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreWallet"><summary><span class="profile-more-icon">🪙</span><span class="profile-more-label"><b>Gold Wallet</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileWalletBox"><p class="muted">Open to load wallet balances.</p></div></details>`:''}
      ${canFeature('inspect_similar_ips')&&!isSelf&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreInsights"><summary><span class="profile-more-icon">🔎</span><span class="profile-more-label"><b>View Insights</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileIpInsightsBox"><p class="muted">Open to load account insights.</p></div></details>`:''}
      ${!isSelf&&canFeature('manage_dual_dp')&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreDualDPManagement"><summary><span class="profile-more-icon">🖼️</span><span class="profile-more-label"><b>Dual DP management</b><small>Inspect or remove profile photos</small></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileDualDPManagementBox"><p class="muted">Open to inspect this user's Dual DP.</p></div></details>`:''}
      ${canFeature('view_user_history')&&canAccessStaffTarget(user)?`<details class="profile-more-dropdown" id="profileMoreStaffHistory"><summary><span class="profile-more-icon">🛡️</span><span class="profile-more-label"><b>Staff Action History</b></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content" id="profileHistoryBox"><p class="muted">Open to load history.</p></div></details>`:''}
      ${canFeature('manage_profile_privacy')?'<details class="profile-more-dropdown" id="profileMorePrivacyControls"><summary><span class="profile-more-icon">🔐</span><span class="profile-more-label"><b>Profile Privacy Controls</b><small>Owner / Developer</small></span><span class="profile-more-chevron">⌄</span></summary><div class="profile-more-content"><p class="muted">Hide or show profile options for everyone. This does not delete data.</p><div class="profile-privacy-control-list">'+[['accountTab','Account tab'],['aboutTab','About Me'],['friendsTab','Friends'],['friendshipTab','Friendship Level'],['guestbookTab','Guestbook'],['giftsTab','Gifts'],['photosTab','Photos'],['rankBadge','Rank badge'],['levelXp','Level & XP'],['wallet','Wallet & statistics'],['song','Profile song'],['profileCustomization','Profile customization'],['onlineStatus','Online status'],['lastSeen','Last seen'],['bio','Bio'],['country','Country'],['pronouns','Pronouns'],['website','Website']].map(([key,label])=>'<label class="profile-privacy-control-row"><span>'+label+'</span><input type="checkbox" data-profile-privacy-control="'+key+'" '+((user.profilePrivacyControls||{})[key]!==false?'checked':'')+' '+(user.isAuroraBot&&['friendsTab','friendshipTab','guestbookTab','giftsTab','photosTab'].includes(key)?'disabled':'')+'></label>').join('')+'</div><button class="mini" type="button" id="profilePrivacyRestore">Restore all visibility</button></div></details>':''}
      <div class="profile-actions">${canFeature('delete_accounts')&&canAccessStaffTarget(user)?'<button class="mini danger" id="profileDeleteAccountBtn">🗑️ Delete account</button>':''}${!isSelf?'<button class="mini danger" id="profileReportBtn">⚑ Report user</button>':''}</div></div>`;
    if(tab==='more'){
      const dualDPDetails=mcGetById('profileMoreDualDPManagement'),dualDPBox=mcGetById('profileDualDPManagementBox');dualDPDetails?.addEventListener('toggle',async()=>{if(!dualDPDetails.open||dualDPBox.dataset.loaded==='true')return;dualDPBox.dataset.loaded='true';dualDPBox.innerHTML='<p class="muted">Loading Dual DP…</p>';try{const data=await api('/api/staff/dual-dp/'+encodeURIComponent(user.id));const photo=(url,label)=>url?'<img src="'+esc(url)+'" alt="'+label+'" style="width:64px;height:64px;object-fit:cover;border-radius:12px">':'<span class="muted">Not set</span>';dualDPBox.innerHTML='<div style="display:flex;gap:16px;flex-wrap:wrap"><div><b>Friends DP</b><div>'+photo(data.dpFriends,'Friends DP')+'</div></div><div><b>Public DP</b><div>'+photo(data.dpPublic,'Public DP')+'</div></div></div><p class="muted">Dual DP: '+(data.enabled?'Enabled':'Disabled')+'</p><button type="button" class="mini danger" id="profileRemoveDualDP">Remove Dual DP</button>';dualDPBox.querySelector('#profileRemoveDualDP')?.addEventListener('click',async()=>{if(!confirm('Remove both Dual DP photos and disable Dual DP for this user?'))return;try{await api('/api/staff/dual-dp/'+encodeURIComponent(user.id),{method:'DELETE'});dualDPBox.innerHTML='<p class="muted">Dual DP photos removed and feature disabled.</p>';toast('Dual DP removed.');}catch(error){toast(error.message||'Could not remove Dual DP.');}});}catch(error){dualDPBox.innerHTML='<p class="muted">'+esc(error.message||'Could not inspect Dual DP.')+'</p>';dualDPBox.dataset.loaded='false';}});
      const auroraDailyDetails=mcGetById('profileMoreAuroraDaily'),auroraDailyPanel=mcGetById('profileAuroraDailyBox');auroraDailyDetails?.addEventListener('toggle',async()=>{if(!auroraDailyDetails.open)return;auroraDailyPanel.dataset.loaded='true';auroraDailyPanel.innerHTML='<p class="muted">Loading daily usage…</p>';try{const data=await api('/api/staff/aurora-daily-count');const count=Number(data.countToday||0),limit=Number(data.limit||500),remaining=Math.max(0,limit-count),pct=Math.min(100,limit?count/limit*100:0),mainToday=Number(data.mainChatToday||0),pmToday=Number(data.pmsToday||0);const days=(data.days||[]).map(day=>'<div class="profile-more-history-row"><span>'+esc(day.day)+'</span><b>'+Number(day.count||0).toLocaleString()+' total · 💬 '+Number(day.mainChat||0)+' · 💌 '+Number(day.pms||0)+'</b></div>').join('');auroraDailyPanel.innerHTML='<div class="profile-more-balance"><div><small>📨 Total today</small><b>'+count.toLocaleString()+' / '+limit.toLocaleString()+'</b></div><div><small>Remaining at limit</small><b>'+remaining.toLocaleString()+'</b></div></div><div class="profile-more-balance"><div><small>💬 Main Chat</small><b>'+mainToday.toLocaleString()+'</b></div><div><small>💌 Private Messages</small><b>'+pmToday.toLocaleString()+'</b></div></div><div style="height:8px;background:var(--panel-border,#333);border-radius:99px;overflow:hidden;margin:10px 0"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#4c8dff,#d6b45d);border-radius:99px"></div></div><div class="profile-more-insight-group"><b>Daily history · last 14 days</b>'+(days||'<p class="muted">No Aurora replies recorded yet.</p>')+'</div><div class="profile-more-insight-group" id="profileAuroraChannelControls"><b>AI reply controls</b><p class="muted">Turn Aurora off in a channel to conserve your daily AI limit.</p><div class="profile-privacy-control-list"><label class="profile-privacy-control-row"><span>💬 Main Chat replies</span><input type="checkbox" id="auroraMainChatToggle" checked></label><label class="profile-privacy-control-row"><span>💌 Private Message replies</span><input type="checkbox" id="auroraPrivateMessagesToggle" checked></label></div><small id="auroraControlsStatus" class="profile-more-note">Loading controls…</small></div><details id="profileAuroraMemoryDetails" class="profile-more-insight-group"><summary><b>🧠 Aurora long-term memory</b></summary><p class="muted">Review, correct, remove, or teach Aurora durable Maleficent Chat knowledge. Visibility is enforced by rank on every reply.</p><div id="profileAuroraMemoryBox"><p class="muted">Open to load memories.</p></div></details><p class="profile-more-note">Counts Aurora replies in both Main Chat and private messages.</p>';try{const controls=await api('/api/staff/aurora-controls');const mainToggle=mcGetById('auroraMainChatToggle'),pmToggle=mcGetById('auroraPrivateMessagesToggle'),status=mcGetById('auroraControlsStatus');if(mainToggle)mainToggle.checked=controls.mainChat!==false;if(pmToggle)pmToggle.checked=controls.privateMessages!==false;const saveControls=async()=>{if(status)status.textContent='Saving…';mainToggle.disabled=pmToggle.disabled=true;try{const saved=await api('/api/staff/aurora-controls',{method:'PUT',body:JSON.stringify({mainChat:mainToggle.checked,privateMessages:pmToggle.checked})});mainToggle.checked=saved.mainChat;pmToggle.checked=saved.privateMessages;if(status)status.textContent='Saved · '+(saved.mainChat?'Main Chat ON':'Main Chat OFF')+' · '+(saved.privateMessages?'PMs ON':'PMs OFF');toast('Aurora controls saved.');}catch(err){if(status)status.textContent=err.message||'Could not save controls.';toast(err.message||'Could not save Aurora controls.');}finally{mainToggle.disabled=pmToggle.disabled=false;}};mainToggle?.addEventListener('change',saveControls);pmToggle?.addEventListener('change',saveControls);if(status)status.textContent='Current settings loaded.';}catch(err){const status=mcGetById('auroraControlsStatus');if(status)status.textContent='Could not load controls: '+(err.message||'Error');}}catch(error){auroraDailyPanel.dataset.loaded='false';auroraDailyPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load daily counts.')+'</p>';}});
      if(auroraDailyDetails&&!auroraDailyDetails._usageRefreshTimer)auroraDailyDetails._usageRefreshTimer=setInterval(()=>{if(auroraDailyDetails.open)auroraDailyDetails.dispatchEvent(new Event('toggle'));},5000);

      const phillipControlsDetails=mcGetById('profileMorePhillipControls'),phillipControlsBox=mcGetById('profilePhillipControlsBox');
      phillipControlsDetails?.addEventListener('toggle',async()=>{
        if(!phillipControlsDetails.open||phillipControlsBox.dataset.loaded==='true')return;
        phillipControlsBox.dataset.loaded='true';phillipControlsBox.innerHTML='<p class="muted">Loading Phillip controls…</p>';
        try{
          const controls=await api('/api/staff/phillip-controls'),profile=await api('/api/staff/phillip-profile'),currentProfile=profile.profile||{};
          phillipControlsBox.innerHTML='<div class="profile-privacy-control-list"><label class="profile-privacy-control-row"><span>🟢 Phillip online</span><input type="checkbox" id="phillipActiveToggle"></label><label class="profile-privacy-control-row"><span>💬 Public room replies</span><input type="checkbox" id="phillipMainChatToggle"></label><div class="profile-privacy-control-row"><span>💌 Private messages</span><b>OFF · Disabled</b></div></div><label>Display name<input class="input" id="phillipDisplayName" maxlength="40" value="'+esc(currentProfile.displayName||'Phillip')+'"></label><label>About Phillip<textarea class="input" id="phillipBio" rows="3" maxlength="500">'+esc(currentProfile.bio||'Hey, I’m Phillip. Come chat with me! 😄')+'</textarea></label><label>Profile picture URL<input class="input" id="phillipAvatar" maxlength="1000" value="'+esc(currentProfile.avatar||'')+'" placeholder="https://…"></label><button type="button" class="mini primary" id="phillipProfileSave">Save profile</button><small class="profile-more-note" id="phillipControlsStatus">Loading…</small>';
          const active=mcGetById('phillipActiveToggle'),main=mcGetById('phillipMainChatToggle'),status=mcGetById('phillipControlsStatus');
          active.checked=controls.active!==false;main.checked=controls.mainChat!==false;
          const saveControls=async()=>{active.disabled=main.disabled=true;status.textContent='Saving…';try{const saved=await api('/api/staff/phillip-controls',{method:'PUT',body:JSON.stringify({active:active.checked,mainChat:main.checked})});active.checked=saved.active;main.checked=saved.mainChat;status.textContent='Saved · '+(saved.active?'Online':'Offline')+' · '+(saved.mainChat?'Public chat ON':'Public chat OFF')+' · PMs OFF';phillipControlsBox.dataset.loaded='false';toast('Phillip controls saved.');}catch(error){status.textContent=error.message||'Could not save controls.';toast(error.message||'Could not save Phillip controls.');}finally{active.disabled=main.disabled=false;}};
          active.addEventListener('change',saveControls);main.addEventListener('change',saveControls);
          mcGetById('phillipProfileSave')?.addEventListener('click',async()=>{const button=mcGetById('phillipProfileSave');button.disabled=true;try{await api('/api/staff/phillip-profile',{method:'PATCH',body:JSON.stringify({displayName:mcGetById('phillipDisplayName')?.value,bio:mcGetById('phillipBio')?.value,avatar:mcGetById('phillipAvatar')?.value})});toast('Phillip profile saved.');status.textContent='Profile saved.';phillipControlsBox.dataset.loaded='false';}catch(error){toast(error.message||'Could not save Phillip profile.');}finally{button.disabled=false;}});
          status.textContent='Current settings loaded · Private messages permanently disabled.';
        }catch(error){phillipControlsBox.dataset.loaded='false';phillipControlsBox.innerHTML='<p class="error">'+esc(error.message||'Could not load Phillip controls.')+'</p>';}
      });
      const auroraMemoryDetails=mcGetById('profileAuroraMemoryDetails'),auroraMemoryBox=mcGetById('profileAuroraMemoryBox');
      auroraMemoryDetails?.addEventListener('toggle',async()=>{
        if(!auroraMemoryDetails.open||auroraMemoryBox.dataset.loaded==='true')return;
        auroraMemoryBox.dataset.loaded='true';auroraMemoryBox.innerHTML='<p class="muted">Loading Aurora memories…</p>';
        const renderMemoryForm=(memory={})=>'<div class="profile-more-insight-group" data-memory-id="'+esc(memory.id||'new')+'" style="padding:10px;border:1px solid var(--panel-border,#444);border-radius:10px;margin:8px 0"><label>Title<input class="input" data-field="title" maxlength="120" value="'+esc(memory.title||'')+'" placeholder="Memory title"></label><label>Knowledge<textarea class="input" data-field="content" rows="3" maxlength="1200" placeholder="Write a clear, standalone site fact">'+esc(memory.content||'')+'</textarea></label><label>Visible to rank<select class="input" data-field="visibilityRank">'+['MEMBER','VIP','VERIFIED','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].map(rank=>'<option value="'+rank+'" '+(String(memory.visibility_rank||'MEMBER')===rank?'selected':'')+'>'+rank.replace('_',' ')+'</option>').join('')+'</select></label><div class="profile-actions"><button type="button" class="mini" data-action="save">'+(memory.id?'Save changes':'Add memory')+'</button>'+(memory.id?'<button type="button" class="mini danger" data-action="delete">Delete</button>':'')+'</div></div>';
        const loadMemories=async()=>{const data=await api('/api/staff/aurora-memories');auroraMemoryBox.innerHTML='<button type="button" class="mini" id="auroraMemoryAdd">＋ Teach Aurora</button><div id="auroraMemoryList">'+(data.memories||[]).map(renderMemoryForm).join('')+'</div>';mcGetById('auroraMemoryAdd')?.addEventListener('click',()=>{const list=mcGetById('auroraMemoryList');if(list)list.insertAdjacentHTML('afterbegin',renderMemoryForm());});auroraMemoryBox.querySelectorAll('[data-action="save"]').forEach(button=>button.addEventListener('click',async()=>{const card=button.closest('[data-memory-id]'),id=card.dataset.memoryId,payload={title:card.querySelector('[data-field="title"]').value,content:card.querySelector('[data-field="content"]').value,visibilityRank:card.querySelector('[data-field="visibilityRank"]').value};button.disabled=true;try{await api(id==='new'?'/api/staff/aurora-memories':'/api/staff/aurora-memories/'+encodeURIComponent(id),{method:id==='new'?'POST':'PATCH',body:JSON.stringify(payload)});toast('Aurora memory saved.');auroraMemoryBox.dataset.loaded='false';await loadMemories();}catch(error){toast(error.message||'Could not save memory.');button.disabled=false;}}));auroraMemoryBox.querySelectorAll('[data-action="delete"]').forEach(button=>button.addEventListener('click',async()=>{const card=button.closest('[data-memory-id]');if(!confirm('Delete this Aurora memory?'))return;button.disabled=true;try{await api('/api/staff/aurora-memories/'+encodeURIComponent(card.dataset.memoryId),{method:'DELETE'});toast('Aurora memory deleted.');auroraMemoryBox.dataset.loaded='false';await loadMemories();}catch(error){toast(error.message||'Could not delete memory.');button.disabled=false;}}));};
        try{await loadMemories();}catch(error){auroraMemoryBox.dataset.loaded='false';auroraMemoryBox.innerHTML='<p class="error">'+esc(error.message||'Could not load Aurora memories.')+'</p>';}
      });

      const walletDetails=mcGetById('profileMoreWallet'),walletPanel=mcGetById('profileWalletBox');
      walletDetails?.addEventListener('toggle',async()=>{if(!walletDetails.open||walletPanel.dataset.loaded==='true')return;walletPanel.dataset.loaded='true';walletPanel.innerHTML='<p class="muted">Loading wallet balances…</p>';try{const result=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/wallet');walletPanel.innerHTML='<div class="profile-more-balance"><div><small>💎 Diamonds</small><b>'+Number(result.wallet?.diamonds||0).toLocaleString()+'</b></div><div><small>🪙 Gold</small><b>'+Number(result.wallet?.gold||0).toLocaleString()+'</b></div></div>';}catch(error){walletPanel.dataset.loaded='false';walletPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load wallet.')+'</p>'; }});
      const insightsDetails=mcGetById('profileMoreInsights'),insightsPanel=mcGetById('profileIpInsightsBox');
      insightsDetails?.addEventListener('toggle',async()=>{if(!insightsDetails.open||insightsPanel.dataset.loaded==='true')return;insightsPanel.dataset.loaded='true';insightsPanel.innerHTML='<p class="muted">Loading account insights…</p>';try{const d=await api('/api/staff/user/'+encodeURIComponent(user.id)+'/ip-insights');const registered=d.user?.registeredAt?fmt(new Date(d.user.registeredAt).getTime()):'Unknown';const history=Array.isArray(d.user?.usernameHistory)?d.user.usernameHistory:[];const changes=history.map(h=>{const from=String(h.from||h.username||'').replace(/^@/,'');const to=String(h.to||'').replace(/^@/,'');if(!from||!to||from.toLowerCase()===to.toLowerCase())return '';return '<div class="profile-more-history-row"><span>@'+esc(from)+' → @'+esc(to)+'</span><small>'+esc(h.time||h.changedAt?fmt(h.time||h.changedAt):'Date unavailable')+'</small></div>';}).filter(Boolean).join('');const displayHistory=Array.isArray(d.user?.displayNameHistory)?d.user.displayNameHistory:[];const displayChanges=displayHistory.map(h=>{const from=String(h.from||'').trim();const to=String(h.to||h.value||'').trim();if(!from||!to||from===to)return '';return '<div class="profile-more-history-row"><span>'+esc(from)+' → '+esc(to)+'</span><small>'+esc(h.time?fmt(h.time):'Date unavailable')+'</small></div>';}).filter(Boolean).join('');const matches=d.matches||[];insightsPanel.innerHTML='<div class="profile-more-insight-row"><b>📅 Registration date</b><span>'+esc(registered)+'</span></div><div class="profile-more-insight-group"><b>📜 Previous usernames</b>'+(changes||'<p class="muted">No username changes recorded.</p>')+'</div><div class="profile-more-insight-group"><b>✏️ Previous display names</b>'+(displayChanges||'<p class="muted">No display name changes recorded.</p>')+'</div><div class="profile-more-insight-group"><b>🔗 Accounts with matching IP ('+matches.length+')</b>'+(matches.length?matches.map(m=>'<div class="profile-more-history-row"><span>@'+esc(m.username)+'</span><small>'+Number(m.sharedIpEvents||0)+' matching event(s)</small></div>').join(''):'<p class="muted">No other accounts with a matching recorded IP were found.</p>')+'<p class="profile-more-note">Shared IP addresses can be used by families, schools, workplaces, mobile carriers, VPNs and public networks. A match alone does not establish that accounts belong to the same person.</p></div>'; }catch(error){insightsPanel.dataset.loaded='false';insightsPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load insights.')+'</p>'; }});
      const auroraUpload=(kind,pickerId,buttonId)=>{mcGetById(buttonId)?.addEventListener('click',()=>mcGetById(pickerId)?.click());mcGetById(pickerId)?.addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;const button=mcGetById(buttonId);if(button)button.disabled=true;try{const fd=new FormData();fd.append('file',file);await api('/api/staff/aurora-media/'+kind,{method:'POST',body:fd,uploadProgress:true});toast('Aurora '+kind+' uploaded.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Upload failed.');}finally{event.target.value='';if(button)button.disabled=false;}});};auroraUpload('avatar','auroraAvatarFile','auroraAvatarUploadBtn');auroraUpload('music','auroraMusicFile','auroraMusicUploadBtn');auroraUpload('banner','auroraBannerFile','auroraBannerUploadBtn');for(const [kind,id] of [['avatar','auroraAvatarRemoveBtn'],['music','auroraMusicRemoveBtn'],['banner','auroraBannerRemoveBtn']])mcGetById(id)?.addEventListener('click',async()=>{if(!confirm('Remove Aurora '+kind+'?'))return;try{await api('/api/staff/aurora-media/'+kind,{method:'DELETE'});toast('Aurora '+kind+' removed.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Could not remove media.');}});mcGetById('auroraProfileSave')?.addEventListener('click',async()=>{const button=mcGetById('auroraProfileSave');button.disabled=true;try{await api('/api/staff/aurora-profile',{method:'PATCH',body:JSON.stringify({bio:mcGetById('auroraProfileBio')?.value})});toast('Aurora About Me saved.');closeModal();openUser('system-bot');}catch(error){toast(error.message||'Could not save Aurora About Me.');}finally{button.disabled=false;}});
      const historyDetails=mcGetById('profileMoreStaffHistory'),historyPanel=mcGetById('profileHistoryBox');
      historyDetails?.addEventListener('toggle',async()=>{if(!historyDetails.open||historyPanel.dataset.loaded==='true')return;historyPanel.dataset.loaded='true';historyPanel.innerHTML='<p class="muted">Loading staff history…</p>';try{const result=await api('/api/users/'+encodeURIComponent(user.id)+'/action-history');const entries=result.history||[];historyPanel.innerHTML='<div class="profile-more-history-list">'+(entries.length?entries.map(h=>'<article class="profile-more-history-item"><div><b>'+esc(h.action)+'</b><small>'+esc(h.actorUsername||h.actor||'SYSTEM')+' · '+esc(fmt(h.time))+(h.expiresAt?' · expires '+esc(fmt(h.expiresAt)):'')+'</small><p>'+esc(h.reason||'No reason recorded')+'</p></div>'+(canFeature('delete_user_history')?'<button type="button" class="mini danger" data-more-history-delete="'+esc(h.id)+'">Delete</button>':'')+'</article>').join(''):'<p class="muted">No staff action history recorded.</p>')+'</div>'+(entries.length&&canFeature('delete_user_history')?'<button type="button" class="mini danger" id="profileMoreClearHistory">Clear history</button>':'');historyPanel.querySelectorAll('[data-more-history-delete]').forEach(button=>button.addEventListener('click',async()=>{if(!confirm('Delete this specific history action?'))return;try{await api('/api/users/'+encodeURIComponent(user.id)+'/action-history/'+encodeURIComponent(button.dataset.moreHistoryDelete),{method:'DELETE'});historyPanel.dataset.loaded='false';historyDetails.open=false;toast('History action deleted.');}catch(error){toast(error.message||'Could not delete history action.');}}));mcGetById('profileMoreClearHistory')?.addEventListener('click',async()=>{if(!confirm('Clear all staff-action history for this user? This will not delete their account or chat messages.'))return;try{await api('/api/users/'+encodeURIComponent(user.id)+'/action-history/clear',{method:'POST'});historyPanel.dataset.loaded='false';historyDetails.open=false;toast('Staff action history cleared.');}catch(error){toast(error.message||'Could not clear history.');}});}catch(error){historyPanel.dataset.loaded='false';historyPanel.innerHTML='<p class="error">'+esc(error.message||'Could not load staff history.')+'</p>'; }});
    }
    if(tab==='info'&&!isSelf&&canFeature('profile_note'))api(`/api/staff/user/${encodeURIComponent(user.id)}/note`).then(n=>{if(mcGetById('profileNoteDot'))mcGetById('profileNoteDot').style.display=n.hasNote?'inline-block':'none';}).catch(()=>{});
    if(tab==='more'&&!box?.querySelector('.profile-more-dropdown')&&!box?.querySelector('.profile-actions button')){
      box.innerHTML='<div class="about-card profile-more-empty"><h3>More</h3><p class="muted">There are no additional profile options available here.</p></div>';
    }
    wireProfileTabActions();
  };
  async function renderProfilePhotos(){
    const box=mcGetById('profileTabContent');
    if(!box)return;
    const canStaffRemove=!isSelf&&canFeature('manage_profile_photos')&&canAccessStaffTarget(user);
    box.innerHTML='<div class="about-card profile-photos-card"><div class="profile-photos-heading"><div><h3>📷 Photos</h3><p class="muted">Up to 10 square photos on this profile.</p></div>'+(isSelf&&canFeature('profile_showcase')?'<button type="button" class="mini primary profile-photo-add" id="profilePhotoAddBtn">＋ Add photo</button>':'')+'</div>'+(isSelf&&canFeature('profile_showcase')?'<input id="profilePhotoUpload" class="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Choose a profile photo">':'')+'<div class="profile-photo-grid" id="profilePhotoGrid"><p class="muted">Loading photos…</p></div></div>';
    const grid=mcGetById('profilePhotoGrid');
    const load=async()=>{
      try{
        const result=await api('/api/users/'+encodeURIComponent(user.id)+'/profile-photos');
        if(!grid?.isConnected)return;
        if(result.hidden){box.innerHTML='<div class="about-card"><h3>📷 Photos</h3><p class="muted">This user has hidden their photo gallery.</p></div>';return;}
        const photos=result.photos||[];
        grid.innerHTML=photos.length?photos.map(photo=>'<figure class="profile-photo-tile"><img src="'+esc(photo.url)+'" alt="Profile photo" loading="lazy">'+(((isSelf&&canFeature('profile_showcase'))||canStaffRemove)?'<button type="button" class="profile-photo-remove" data-remove-photo="'+esc(photo.id)+'" title="Remove photo" aria-label="Remove photo">×</button>':'')+'</figure>').join(''):'<div class="profile-photos-empty">No photos added yet.</div>';
        grid.querySelectorAll('.profile-photo-tile img').forEach(image=>image.addEventListener('click',()=>{
          const viewer=document.createElement('div');viewer.className='profile-photo-lightbox';viewer.setAttribute('role','dialog');viewer.setAttribute('aria-modal','true');
          const full=document.createElement('img');full.src=image.currentSrc||image.src;full.alt='Profile photo';
          const close=document.createElement('button');close.type='button';close.className='profile-photo-lightbox-close';close.textContent='×';close.setAttribute('aria-label','Close photo');
          const dismiss=()=>{viewer.remove();document.removeEventListener('keydown',keyHandler);};const keyHandler=e=>{if(e.key==='Escape')dismiss();};
          close.addEventListener('click',dismiss);viewer.addEventListener('click',e=>{if(e.target===viewer)dismiss();});viewer.append(full,close);document.body.appendChild(viewer);document.addEventListener('keydown',keyHandler);
        }));
        grid.querySelectorAll('[data-remove-photo]').forEach(button=>button.addEventListener('click',async()=>{
          if(!confirm(isSelf?'Remove this photo from your profile?':'Remove this photo from the user profile?'))return;
          try{await api('/api/users/'+encodeURIComponent(user.id)+'/profile-photos/'+encodeURIComponent(button.dataset.removePhoto),{method:'DELETE'});await load();toast('Photo removed.');}
          catch(error){toast(error.message||'Could not remove photo.');}
        }));
      }catch(error){if(grid?.isConnected)grid.innerHTML='<p class="muted">'+esc(error.message||'Could not load photos.')+'</p>';}
    };
    await load();
    const picker=mcGetById('profilePhotoUpload');
    mcGetById('profilePhotoAddBtn')?.addEventListener('click',()=>picker?.click());
    picker?.addEventListener('change',async()=>{
      const file=picker.files?.[0];if(!file)return;
      const form=new FormData();form.append('file',file);
      try{
        const result=await api('/api/users/me/profile-photos',{method:'POST',body:form,uploadProgress:true});
        user.profilePhotos=result.photos||user.profilePhotos||[];
        if(state.user&&String(state.user.id)===String(user.id))state.user.profilePhotos=user.profilePhotos;
        picker.value='';await load();toast('Photo added to your profile.');
      }catch(error){picker.value='';toast(error.message||'Could not upload photo.');}
    });
  }
  function openGiftPicker(target,catalog){
    if(!Array.isArray(catalog)||!catalog.length){toast('No gifts are available right now.');return;}
    modal('<div class="gift-picker"><h2>🎁 Send a gift</h2><p class="muted">Choose a gift for @'+esc(target.username)+'. Your gold balance: 🪙 '+Number(state.user?.gold||0).toLocaleString()+'</p><div class="gift-picker-grid">'+catalog.map(g=>'<button type="button" class="gift-choice" data-gift-id="'+esc(g.id)+'"><span>'+esc(g.icon||'🎁')+'</span><b>'+esc(g.name)+'</b><small>🪙 '+Number(g.price||0).toLocaleString()+'</small></button>').join('')+'</div><label for="giftMessage">Add a note (optional)</label><textarea id="giftMessage" maxlength="180" rows="2" placeholder="A little something for you…"></textarea><div class="toolbar"><button class="primary" id="giftSendConfirm" disabled>Send gift</button><button class="mini" id="giftSendCancel">Cancel</button></div><p id="giftPickerStatus" class="muted"></p></div>');
    let selected=null;
    document.querySelectorAll('.gift-choice').forEach(btn=>btn.addEventListener('click',()=>{selected=btn.dataset.giftId;document.querySelectorAll('.gift-choice').forEach(x=>x.classList.toggle('selected',x===btn));mcGetById('giftSendConfirm').disabled=false;}));
    mcGetById('giftSendCancel').onclick=closeModal;
    mcGetById('giftSendConfirm').onclick=async()=>{
      if(!selected)return;
      const btn=mcGetById('giftSendConfirm');btn.disabled=true;btn.textContent='Sending…';
      try{const result=await api('/api/users/'+encodeURIComponent(target.id)+'/gifts',{method:'POST',body:JSON.stringify({giftId:selected,message:mcGetById('giftMessage')?.value||''})});state.user.gold=result.gold;updateNav();closeModal();toast('Gift sent! 🎁');}
      catch(e){mcGetById('giftPickerStatus').textContent=e.message||'Could not send gift.';btn.disabled=false;btn.textContent='Send gift';}
    };
  }
  function wireProfileTabActions(){
    mcGetById('profileViewAccountBtn')?.addEventListener('click',()=>window.viewAccountDetails?.(isSelf?null:user));
    mcGetById('profileDeleteAccountBtn')?.addEventListener('click',async()=>{
      const expected=String(user.username||'');
      const entered=prompt('Permanently delete @'+expected+'? This cannot be undone. Type the exact username to confirm:');
      if(entered===null)return;
      if(entered.trim()!==expected){toast('Username confirmation did not match.');return;}
      try{
        await api('/api/staff/users/'+encodeURIComponent(user.id),{method:'DELETE',body:JSON.stringify({confirmUsername:entered.trim()})});
        closeModal();
        toast('Account @'+expected+' deleted.');
      }catch(e){toast(e.message||'Could not delete this account.');}
    });
    mcGetById('profileNoteBtn')?.addEventListener('click',()=>staffProfileNoteModal(user));
    mcGetById('profileFeatureBlockBtn')?.addEventListener('click',()=>staffFeatureBlockModal(user));
    mcGetById('profileLikeBtn')?.addEventListener('click',async(event)=>{
      const button=event.currentTarget;
      if(button.disabled)return;
      button.disabled=true;
      try{
        const r=await api(`/api/users/${encodeURIComponent(user.id)}/like`,{method:'POST'});
        data.likedByMe=!!r.liked;
        data.profileLikes=Number(r.likes||0);
        user.profileLikes=Number(r.likes||0);
        button.setAttribute('aria-pressed',r.liked?'true':'false');
        button.innerHTML=`❤️ <span class="profile-like-count">${Number(r.likes||0).toLocaleString()}</span>`;
        button.setAttribute('aria-label',r.liked?'Unlike profile':'Like profile');
        toast(r.liked?'Profile liked.':'Like removed.');
      }catch(error){
        toast(error?.message||'Could not update profile like.');
      }finally{
        button.disabled=false;
      }
    });
    mcGetById('profileMessageBtn')?.addEventListener('click',()=>{closeModal();openDM(user.id);});
    mcGetById('profileFriendBtn')?.addEventListener('click',async()=>{if(data.friendship==='ACCEPTED'){toast('Already friends.');return;}try{await friend(user.id);data.friendship='PENDING';renderTab('info');}catch(e){}});
    mcGetById('profileBlockBtn')?.addEventListener('click',async()=>{await block(user.id);closeModal();});
    mcGetById('profileGoldBtn')?.addEventListener('click',()=>shareWalletModal(user));
    mcGetById('profileNicknameBtn')?.addEventListener('click',()=>nicknameModal(user));
    mcGetById('profileModerateBtn')?.addEventListener('click',()=>moderate(user.id));

    mcGetById('profileMenuBtn')?.addEventListener('click',()=>openProfileActionDrawer(user,data));
    const profileMediaControlsButton=mcGetById('profileMediaControlsBtn');
    if(profileMediaControlsButton){
      let mediaControlsVisible=false;
      const actionGroup=profileMediaControlsButton.closest('.profile-action-group');
      const avatarFrame=document.querySelector('#modal .profile-modal .equipped-profile-frame');
      const canEditAvatar=canFeature('account_modifications')&&canFeature('manage_avatar')&&canAccessStaffTarget(user);
      const canEditBanner=canFeature('account_modifications')&&canFeature('profile_backgrounds')&&canAccessStaffTarget(user);
      const makeControl=(className,label,text,handler)=>{
        const button=document.createElement('button');
        button.type='button';button.className=className;button.title=label;button.setAttribute('aria-label',label);button.textContent=text;
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();handler();});
        return button;
      };
      const toggleProfileMediaControls=()=>{
        mediaControlsVisible=!mediaControlsVisible;
        profileMediaControlsButton.setAttribute('aria-pressed',String(mediaControlsVisible));
        profileMediaControlsButton.title=mediaControlsVisible?'Hide picture controls':'Show picture controls';
        profileMediaControlsButton.setAttribute('aria-label',profileMediaControlsButton.title);
        actionGroup?.querySelectorAll('.mc-staff-profile-banner-control').forEach(button=>button.remove());
        avatarFrame?.querySelectorAll('.mc-staff-profile-avatar-control').forEach(button=>button.remove());
        if(!mediaControlsVisible)return;
        if(canEditBanner&&actionGroup){
          const camera=makeControl('mini profile-banner-camera-action mc-staff-profile-banner-control','Change background picture','📷',()=>{
            modal('<h2>Profile background</h2><p class="muted">Choose a new background picture.</p><input type="file" id="staffProfileBannerFile" accept="image/*"><div class="toolbar"><button type="button" class="primary" id="staffProfileBannerSave">Upload</button></div>');
            addProfileEditPanelClose();
            mcGetById('staffProfileBannerSave')?.addEventListener('click',async()=>{
              const file=mcGetById('staffProfileBannerFile')?.files?.[0];
              if(!file){toast('Choose a picture first.');return;}
              const form=new FormData();form.append('file',file);
              const saveButton=mcGetById('staffProfileBannerSave');if(saveButton){saveButton.disabled=true;saveButton.textContent='Uploading…';}
              try{await api('/api/staff/user/'+encodeURIComponent(user.id)+'/banner',{method:'POST',body:form,uploadProgress:true});closeModal();await openUser(user.id);toast('Member profile background saved.');}
              catch(error){if(saveButton){saveButton.disabled=false;saveButton.textContent='Upload';}toast(error.message||'Could not save profile background.');}
            });
          });
          const remove=makeControl('mini profile-banner-remove-action mc-staff-profile-banner-control','Remove background picture','×',()=>deleteStaffProfileMedia(user,'banner'));
          actionGroup.insertBefore(camera,profileMediaControlsButton.nextSibling);
          actionGroup.insertBefore(remove,camera.nextSibling);
        }
        if(canEditAvatar&&avatarFrame){
          const camera=makeControl('mc-profile-avatar-camera mc-staff-profile-avatar-control','Change profile picture','📷',()=>uploadAvatar(user));
          const remove=makeControl('mc-profile-avatar-remove mc-staff-profile-avatar-control','Remove profile picture','×',()=>deleteStaffProfileMedia(user,'avatar'));
          avatarFrame.append(camera,remove);
        }
      };
      profileMediaControlsButton.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();toggleProfileMediaControls();});
    }
    mcGetById('profileHeaderClose')?.addEventListener('click',closeModal);
    const selfEditButton=mcGetById('profileEditBtn');
     const selfProfileTabs=document.querySelector('#modal .profile-modal .profile-tabs');
     const selfProfileContent=mcGetById('profileTabContent');
     const publicTabsMarkup=selfProfileTabs?.innerHTML||'';
     let selfEditMode=false;

     const openProfilePreferencePanel=(kind)=>{
       if(typeof window.mcOpenCompactPanel!=="function"){
         window.mcOpenCompactPanel=(name,build)=>{
           document.querySelectorAll('.mc-space-float-panel').forEach(node=>node.remove());
           const panel=document.createElement('section');panel.className='mc-space-float-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',name);
           const head=document.createElement('div');head.className='mc-space-panel-title';const title=document.createElement('span');title.textContent=name;
           const close=document.createElement('button');close.type='button';close.className='mc-space-panel-close';close.setAttribute('aria-label','Close');close.textContent='×';close.onclick=()=>panel.remove();
           head.append(title,close);panel.appendChild(head);document.body.appendChild(panel);build?.(panel);return panel;
         };
       }
       window.mcCloseCompactPanel?.();
       document.querySelectorAll('.mc-space-float-panel').forEach(node=>node.remove());
       const settings=state.user?.settings||{},loc={language:state.user?.language||"en",countryCode:state.user?.countryCode||"",timeZone:state.user?.timeZone||settings.timeZone||""};
       const languages=[["en","English"],["hi","हिन्दी"],["bn","বাংলা"],["ta","தமிழ்"],["te","తెలుగు"],["mr","मराठी"],["gu","ગુજરાતી"],["pa","ਪੰਜਾਬੀ"],["ur","اردو"],["es","Español"],["fr","Français"],["de","Deutsch"],["pt","Português"],["it","Italiano"],["ja","日本語"],["ko","한국어"],["zh","中文"],["ar","العربية"],["ru","Русский"],["id","Bahasa Indonesia"],["th","ไทย"],["tr","Türkçe"]];
       const countryCodes=["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];const countryFlag=code=>String.fromCodePoint(...code.split("").map(ch=>127397+ch.charCodeAt(0)));const countries=countryCodes.map(code=>[code,countryFlag(code)+" "+new Intl.DisplayNames(["en"],{type:"region"}).of(code)]);
       let zones=[];try{zones=Intl.supportedValuesOf("timeZone");}catch{zones=["Asia/Kolkata","Asia/Dubai","Asia/Singapore","Asia/Tokyo","Europe/London","Europe/Paris","America/New_York","America/Los_Angeles","Australia/Sydney","UTC"];}
       if(!document.getElementById("mcProfileSettingsPolish")){
         const style=document.createElement("style");style.id="mcProfileSettingsPolish";
         style.textContent=`.mc-space-settings-panel{background:var(--panel,var(--card-bg,#17251f))!important;border:1px solid var(--border-strong,rgba(255,255,255,.2))!important;border-radius:18px!important;box-shadow:0 20px 60px rgba(0,0,0,.48)!important;backdrop-filter:blur(22px);color:var(--text,inherit)!important;padding:0!important;overflow:hidden!important}.mc-space-settings-panel .mc-space-panel-title{display:flex;align-items:center;justify-content:space-between;padding:15px 17px;border-bottom:1px solid var(--border,rgba(255,255,255,.12));font-size:16px;font-weight:750}.mc-space-settings-panel .mc-space-panel-close{width:30px;height:30px;border:1px solid var(--border,rgba(255,255,255,.16));border-radius:9px;background:var(--panel-2,rgba(255,255,255,.07));color:inherit;font-size:20px}.mc-space-settings-panel .mc-space-form{display:grid;gap:13px;padding:16px}.mc-space-settings-panel .mc-space-field{display:grid;gap:7px;font-size:12px;font-weight:700;letter-spacing:.01em}.mc-space-settings-panel .mc-space-field select{width:100%;min-height:45px;padding:0 38px 0 12px;border:1px solid var(--border-strong,rgba(255,255,255,.2));border-radius:11px;background:var(--panel-2,var(--card-bg,#1b2b23));color:var(--text,inherit);font:inherit;font-size:13px;outline:none}.mc-space-settings-panel .mc-space-field select:focus{border-color:var(--accent-2,var(--accent,#70c49a));box-shadow:0 0 0 3px var(--soft,rgba(88,173,125,.16))}.mc-space-settings-panel .mc-space-panel-note{font-size:11px;line-height:1.5;color:var(--muted,var(--text-secondary,#aaa))}.mc-space-settings-panel .mc-space-save{width:100%;min-height:43px;border:1px solid var(--accent-2,var(--accent,#70c49a));border-radius:11px;background:var(--accent,var(--primary,#438b67));color:#fff;font:inherit;font-weight:750}`;
         document.head.appendChild(style);
       }
       const settingsPanel=window.mcOpenCompactPanel(kind==="preferences"?"⚙️ Preferences":"🌍 Location & Language",panel=>{
         panel.classList.add("mc-space-settings-panel");
         const form=document.createElement("div");form.className="mc-space-form";panel.appendChild(form);
         const field=(label,options,value,hint)=>{
           const wrap=document.createElement("label");wrap.className="mc-space-field";
           const caption=document.createElement("span");caption.textContent=label;wrap.appendChild(caption);
           const select=document.createElement("select");select.setAttribute("aria-label",label);
           options.forEach(([v,name])=>{const option=document.createElement("option");option.value=v;option.textContent=name;select.appendChild(option);});
           select.value=value||options[0]?.[0]||"";
           if(hint){const small=document.createElement("small");small.className="mc-space-panel-note";small.textContent=hint;wrap.appendChild(select);wrap.appendChild(small);}else wrap.appendChild(select);
           form.appendChild(wrap);return select;
         };
         const toggle=(label,value)=>{
           const wrap=document.createElement("label");wrap.className="mc-space-sound-row";
           const span=document.createElement("span");span.textContent=label;
           const button=document.createElement("button");button.type="button";button.className="mc-space-switch";button.setAttribute("role","switch");button.setAttribute("aria-checked",String(!!value));
           button.setAttribute("aria-label",label);button.onclick=()=>button.setAttribute("aria-checked",String(button.getAttribute("aria-checked")!=="true"));
           wrap.append(span,button);form.appendChild(wrap);return button;
         };
         if(kind==="preferences"){
           const chat=field("Private chat", [["friends","Friends only"],["staff","Staff only"],["on","Everyone"],["off","Nobody"]],settings.privateChatAccess||"on","Choose who can send you private messages.");
           const visibility=field("Who can view my profile?", [["friends","Friends"],["everyone","Everyone"],["no_one","No one"]],state.user?.profileLockVisibility||settings.profileLockVisibility||"everyone","Everyone keeps your profile public. Friends limits private details to accepted friends; No one hides them from everyone else.");
           if(!window.canFeature?.("profile_lock"))visibility.closest("label")?.remove();
           const autoplay=toggle("Auto-play profile music",!!settings.autoPlayProfileMusic);
           const requests=toggle("Friend requests",settings.friendRequestsEnabled!==false);
           const save=document.createElement("button");save.className="mc-space-save";save.type="button";save.textContent="Save preferences";
           save.onclick=async()=>{save.disabled=true;try{const values={privateChatAccess:chat.value,autoPlayProfileMusic:autoplay.getAttribute("aria-checked")==="true",friendRequestsEnabled:requests.getAttribute("aria-checked")==="true"};if(window.canFeature?.("profile_lock"))values.profileLockVisibility=visibility.value;const r=await api("/api/profile",{method:"PUT",body:JSON.stringify({preferences:values})});state.user=r.user||state.user;state.user.settings={...(state.user.settings||{}),...values};state.user.profileLockVisibility=values.profileLockVisibility??state.user.profileLockVisibility;toast("Preferences saved.");}catch(e){toast(e.message||"Could not save preferences.");}finally{save.disabled=false;}};
           form.appendChild(save);
         }else{
           const language=field("Language",languages,loc.language,"Choose the language shown on your profile.");
           const country=field("Country",countries.map(([code,name])=>[code,name]),loc.countryCode,"Your country and flag appear on your profile.");
           const zone=field("Time zone",zones.map(z=>[z,z.replaceAll("_"," ")]),loc.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone,"Used for local timestamps and time-related features.");
           const save=document.createElement("button");save.className="mc-space-save";save.type="button";save.textContent="Save changes";
           save.onclick=async()=>{save.disabled=true;try{const selected=countries.find(c=>c[0]===country.value);const countryName=selected?selected[1].replace(/^\\S+\\s/,""):"";const values={language:language.value,countryCode:country.value,country:countryName,timeZone:zone.value};const r=await api("/api/profile",{method:"PUT",body:JSON.stringify(values)});state.user=r.user||state.user;Object.assign(state.user,values);state.user.settings={...(state.user.settings||{}),timeZone:zone.value};toast("Location and language saved.");}catch(e){toast(e.message||"Could not save location.");}finally{save.disabled=false;}};
           form.appendChild(save);
         }
       });
       if(settingsPanel){
         const profileModal=document.getElementById("modal");
         const previousVisibility=profileModal?.style.visibility||"",previousPointerEvents=profileModal?.style.pointerEvents||"";
         if(profileModal){profileModal.style.visibility="hidden";profileModal.style.pointerEvents="none";}
         const siteHeader=document.querySelector("#topProfile")?.closest("header");
         const headerBottom=siteHeader?siteHeader.getBoundingClientRect().bottom:0;
         settingsPanel.classList.add("mc-profile-settings-dialog");
         settingsPanel.style.cssText+=";position:fixed!important;left:50%!important;top:"+Math.max(0,Math.ceil(headerBottom+8))+"px!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;width:min(420px,calc(100vw - 28px))!important;max-height:calc(100dvh - "+Math.max(0,Math.ceil(headerBottom+24))+"px)!important;overflow-y:auto!important;z-index:2147483000!important;box-sizing:border-box!important;margin:0!important";
         const restoreProfile=()=>{if(profileModal){profileModal.style.visibility=previousVisibility;profileModal.style.pointerEvents=previousPointerEvents;}document.removeEventListener("keydown",closeOnEscape);};
         const closeButton=settingsPanel.querySelector(".mc-space-panel-close");
         const closeOnEscape=event=>{if(event.key==="Escape"){settingsPanel.remove();restoreProfile();}};
         if(closeButton)closeButton.onclick=()=>{settingsPanel.remove();restoreProfile();};
         document.addEventListener("keydown",closeOnEscape);
       }
     };

     const openUserCardGlowMenu=()=>{
       const palette=[["Red","#EF4444"],["Orange","#F97316"],["Gold","#EAB308"],["Green","#22C55E"],["Cyan","#06B6D4"],["Blue","#3B82F6"],["Purple","#A855F7"],["Pink","#EC4899"],["White","#F8FAFC"],["Silver","#94A3B8"]];
       const purchased=!!state.user?.userCardGlowPurchased;
       const price=Math.max(0,Math.floor(Number(state.user?.userCardGlowCost??50)));
       modal(`<div class="mc-card-glow-settings" style="display:grid;gap:10px;max-width:100%">
         <h2 style="margin:0">✨ People card glow</h2>
         <p class="muted" style="margin:0">Choose the glow around your full user card in the People panel. Everyone will see your selected colour.</p>
         ${purchased?'<p class="muted" style="margin:0">Unlocked permanently · Colour changes are free.</p>':'<div class="about-card" style="padding:11px;display:grid;gap:8px"><b>Permanent unlock · '+price.toLocaleString()+' Diamonds</b><small class="muted">Pay once to unlock all glow colours. You can change your colour later for free.</small><button type="button" class="primary" id="mcUnlockUserCardGlow">Unlock User Card Glow</button></div>'}
         ${purchased?'<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px">'+palette.map(([name,color])=>'<button type="button" data-glow-color="'+color+'" aria-pressed="'+(String(state.user?.userCardGlowColor||"").toUpperCase()===color)+'" title="'+name+'" style="min-width:0;min-height:48px;padding:5px 2px;border:1px solid var(--border-color,rgba(255,255,255,.2));border-radius:9px;background:var(--panel-2,rgba(255,255,255,.05));color:inherit"><span style="display:block;width:19px;height:19px;border-radius:50%;margin:0 auto 3px;background:'+color+';border:1px solid rgba(255,255,255,.35)"></span><small style="font-size:9px">'+name+'</small></button>').join("")+'</div><button type="button" class="mini" data-glow-color="">Turn glow off</button>':''}
         <div class="toolbar"><button type="button" class="mini" id="mcCloseUserCardGlow">Close</button></div>
       </div>`);
       document.getElementById("mcCloseUserCardGlow")?.addEventListener("click",closeModal);
       document.getElementById("mcUnlockUserCardGlow")?.addEventListener("click",async event=>{
         const button=event.currentTarget;button.disabled=true;
         try{const result=await api("/api/people-card-glow/purchase",{method:"POST",body:JSON.stringify({})});state.user=result.user||state.user;state.user.diamonds=result.diamonds??state.user.diamonds;toast("User Card Glow unlocked permanently.");openUserCardGlowMenu();}
         catch(error){toast(error.message||"Could not unlock User Card Glow.");button.disabled=false;}
       });
       document.querySelectorAll("#modal [data-glow-color]").forEach(button=>button.addEventListener("click",async()=>{
         const color=button.dataset.glowColor||"";
         try{const result=await api("/api/people-card-glow/equip",{method:"POST",body:JSON.stringify({color})});state.user=result.user||state.user;toast(color?"People card glow colour saved.":"People card glow turned off.");openUserCardGlowMenu();}
         catch(error){toast(error.message||"Could not save the glow colour.");}
       }));
     };
     const editAction=(action)=>{
       const actions={preferences:()=>openProfilePreferencePanel('preferences'),userCardGlow:()=>openUserCardGlowMenu(),profileLock:async()=>{const button=selfProfileContent?.querySelector('[data-edit-action="profileLock"]');if(button)button.disabled=true;try{const enable=!state.user?.profileLockEnabled;const result=await api('/api/profile',{method:'PUT',body:JSON.stringify({preferences:{profileLockEnabled:enable}})});state.user=result.user||state.user;state.user.profileLockEnabled=!!result.user?.profileLockEnabled;state.user.profileLockPurchased=!!result.user?.profileLockPurchased;state.user.profileLockCost=result.user?.profileLockCost??state.user.profileLockCost;state.user.gold=result.user?.gold??state.user.gold;toast(enable?'Profile Lock activated.':'Profile Lock turned off.');renderSelfEditTab('account');}catch(error){toast(error.message||'Could not update Profile Lock.');if(button)button.disabled=false;}},location:()=>openProfilePreferencePanel('location'),profileMusic:()=>openAccountProfileMusicMenu(),dualDP:()=>openDualDPSettings(),name:()=>{modal(`<h2>Edit name</h2><label>Username<input id="myProfileUsername" maxlength="24" autocomplete="username" value="${esc(state.user?.username||'')}"></label><small class="muted">3–24 letters, numbers and underscores.</small><label>Display name<input id="myProfileDisplayName" maxlength="40" autocomplete="nickname" value="${esc(state.user?.displayName||'')}"></label><button class="primary" id="saveMyProfileDisplayName">Save name</button>`);mcGetById('saveMyProfileDisplayName')?.addEventListener('click',async()=>{try{const username=mcGetById('myProfileUsername')?.value.trim()||'';const displayName=mcGetById('myProfileDisplayName')?.value.trim()||'';if(!/^[A-Za-z0-9_]{3,24}$/.test(username))throw new Error('Username must be 3–24 letters, numbers or underscores.');if(!displayName||displayName.length>40)throw new Error('Enter a display name (maximum 40 characters).');const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({username,displayName})});state.user=r.user;closeModal();toast('Username and display name saved.');}catch(error){toast(error.message);}});},border:()=>openProfileEffects(),username:()=>editUsername(),sticker:()=>openAnimatedNameStickers(),email:()=>editEmail(),password:()=>changePasswordModal(),details:()=>editProfileInfo(),relationship:()=>editRelationship(),blocked:()=>showBlockedUsers(),privacy:()=>privacyModal(),history:()=>usernameHistory()};
       actions[action]?.();
     };
     const renderSelfEditTab=(tab)=>{
       if(!selfProfileTabs||!selfProfileContent)return;
       selfProfileTabs.innerHTML='<button type="button" class="profile-tab" data-edit-tab="account">Account</button><button type="button" class="profile-tab" data-edit-tab="more">More</button>';
       selfProfileTabs.querySelectorAll('[data-edit-tab]').forEach(button=>button.classList.toggle('active',button.dataset.editTab===tab));
       const rows=tab==='account'?[...(window.canFeature?.('user_card_glow')?[['userCardGlow','✨','People card glow',state.user?.userCardGlowPurchased?'Unlocked · Choose your colour':'Unlock with Diamonds']]:[]),...(window.canFeature?.('profile_lock')?[['profileLock','🔒','Profile Lock',state.user?.profileLockEnabled?'ON · Tap to turn off':'OFF · Tap to turn on']]:[]),...(window.canFeature?.('dual_dp')?[['dualDP','🖼️','Dual DP','Manage Friends and Public profile photos']]:[]),['profileMusic','🎵','Profile music',state.user?.profileMusicTitle||'Add, replace or remove your profile music'],['name','✏️','Edit name','Change your display name'],['email','✉️','Edit email','Change your account email'],['password','🔒','Edit password','Change your login password'],['details','🪪','Edit details','Update your profile information'],['blocked','🚫','Blocked users','Manage blocked accounts']]: [['preferences','⚙️','Preferences','Private chat, profile visibility, profile music and friend requests'],['location','📍','Location','Language, country and time zone'],['public','👁️','View account','View your registration and account details'],['privacy','🔐','Privacy controls','Manage profile visibility and privacy'],['history','📜','Name history','View recorded name changes']];
       selfProfileContent.innerHTML='<div class="mc-self-profile-edit-list">'+rows.map(([action,icon,label,description])=>'<button type="button" class="settings-row" data-edit-action="'+action+'"><span>'+icon+'</span><b>'+label+'</b><small>'+description+'</small><strong>›</strong></button>').join('')+'</div>';selfProfileContent.querySelectorAll('[data-edit-action]').forEach(button=>{button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(button.dataset.editAction==='public'){window.viewAccountDetails?.();return;}if(button.dataset.editAction==='myRelationships'){window.openMyRelationships?.();return;}editAction(button.dataset.editAction);});});
     };
     const toggleSelfEditMode=()=>{
       if(!selfProfileTabs||!selfProfileContent)return;
       selfEditMode=!selfEditMode;
       const avatarFrame=document.querySelector('#modal .profile-modal .equipped-profile-frame');
       if(selfEditMode){
         selfEditButton.hidden=false;
         selfEditButton.style.setProperty('display','inline-flex','important');
         const bannerCamera=mcGetById('profileBannerCamera'),bannerRemove=mcGetById('profileBannerRemove'),backButton=mcGetById('profileBackBtn');
         const setToolbarControl=(button,visible)=>{if(!button)return;button.hidden=!visible;button.style.setProperty('display',visible?'inline-flex':'none','important');};
         setToolbarControl(bannerCamera,true);
         setToolbarControl(bannerRemove,true);
         setToolbarControl(backButton,false);
         if(bannerCamera)bannerCamera.onclick=event=>{event.preventDefault();event.stopPropagation();uploadBanner();};
         if(bannerRemove)bannerRemove.onclick=event=>{event.preventDefault();event.stopPropagation();deleteBanner();};
         if(avatarFrame&&!avatarFrame.querySelector('.mc-profile-avatar-camera')){
           const camera=document.createElement('button');camera.type='button';camera.className='mc-profile-avatar-camera';camera.textContent='📷';camera.title='Change profile picture';camera.setAttribute('aria-label','Change profile picture');camera.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();uploadAvatar();});avatarFrame.appendChild(camera);
           const remove=document.createElement('button');remove.type='button';remove.className='mc-profile-avatar-remove';remove.textContent='×';remove.title='Remove profile picture';remove.setAttribute('aria-label','Remove profile picture');remove.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();deleteAvatar();});avatarFrame.appendChild(remove);
         }
         renderSelfEditTab('account');
       }else{
         selfEditButton.hidden=false;
         avatarFrame?.querySelectorAll('.mc-profile-avatar-camera,.mc-profile-avatar-remove').forEach(button=>button.remove());
         ['profileBannerCamera','profileBannerRemove','profileBackBtn'].forEach(id=>{const button=mcGetById(id);if(button){button.hidden=true;button.style.setProperty('display','none','important');}});
         selfProfileTabs.innerHTML=publicTabsMarkup;renderTab(user.profilePrivacyControls?.accountTab===false?'more':'info');
       }
     };
     selfEditButton?.addEventListener('click',toggleSelfEditMode);
     selfProfileTabs?.addEventListener('click',event=>{const button=event.target.closest('[data-edit-tab]');if(button){event.preventDefault();renderSelfEditTab(button.dataset.editTab);}});
     selfProfileContent?.addEventListener('click',event=>{const button=event.target.closest('[data-edit-action]');if(!button)return;event.preventDefault();if(button.dataset.editAction==='public'){window.viewAccountDetails?.();return;}editAction(button.dataset.editAction);});


    mcGetById('editProfileFromModal')?.addEventListener('click',()=>{closeModal();state.view='profile';renderView();});
    mcGetById('editAboutBtn')?.addEventListener('click',()=>{modal(`<h2>Edit About Me</h2><textarea id="aboutEdit" rows="7">${esc(state.user.bio||'')}</textarea><div class="toolbar"><button class="primary" id="saveAbout">Save</button></div>`);mcGetById('saveAbout').onclick=async()=>{try{const r=await api('/api/profile',{method:'PUT',body:JSON.stringify({bio:mcGetById('aboutEdit').value})});state.user=r.user;closeModal();toast('About Me saved.');}catch(e){toast(e.message)}};});
    mcGetById('viewFriendsBtn')?.addEventListener('click',()=>{closeModal();state.view='friends';renderView();});
    mcGetById('profileReportBtn')?.addEventListener('click',()=>{modal('<div class="profile-report-form"><div class="section-title"><div><h2>🚩 Report @'+esc(user.username||'User')+'</h2><p class="muted">Tell us why you are reporting this user.</p></div></div><form id="profileReportForm"><textarea id="profileReportReason" rows="6" maxlength="1000" placeholder="Write your report here…" required></textarea><div class="profile-report-counter muted" id="profileReportCounter">0/1000</div><div class="toolbar"><button type="button" class="mini" id="profileReportCancel">Cancel</button><button type="submit" class="mini primary">Submit Report</button></div></form></div>');const input=mcGetById('profileReportReason'),counter=mcGetById('profileReportCounter');input?.addEventListener('input',()=>{if(counter)counter.textContent=(input.value.length)+'/1000';});mcGetById('profileReportCancel')?.addEventListener('click',closeModal);mcGetById('profileReportForm')?.addEventListener('submit',async e=>{e.preventDefault();const reason=input?.value.trim();if(!reason)return toast('Please write your report.');const submit=e.currentTarget.querySelector('[type="submit"]');if(submit)submit.disabled=true;try{await api('/api/reports',{method:'POST',body:JSON.stringify({target:user.id,reason})});closeModal();toast('Report submitted to staff.');}catch(err){toast(err.message);if(submit)submit.disabled=false;}});});
  }
  const profileTabBar=document.querySelector('#modal .profile-modal .profile-tabs');
  profileTabBar?.addEventListener('click',event=>{
    const target=event.target instanceof Element?event.target:event.target?.parentElement;
    const button=target?.closest('.profile-tab[data-tab]');
    if(!button||!profileTabBar.contains(button))return;
    event.preventDefault();
    renderTab(button.dataset.tab);
  },true);
  const privacyDetails=mcGetById('profileMorePrivacyControls');
  const privacyDefaults={accountTab:true,aboutTab:true,friendsTab:true,friendshipTab:true,guestbookTab:true,giftsTab:true,photosTab:true,rankBadge:true,levelXp:true,wallet:true,song:true,profileCustomization:true,onlineStatus:true,lastSeen:true,bio:true,country:true,pronouns:true,website:true};
  privacyDetails?.querySelectorAll('[data-profile-privacy-control]').forEach(input=>input.addEventListener('change',async()=>{
    const key=input.dataset.profilePrivacyControl,controls={...(user.profilePrivacyControls||privacyDefaults),[key]:input.checked};
    input.disabled=true;
    try{const result=await api('/api/staff/users/'+encodeURIComponent(user.id)+'/profile-privacy-controls',{method:'PATCH',body:JSON.stringify({controls})});user.profilePrivacyControls=result.controls;toast(input.checked?'Profile option shown to everyone.':'Profile option hidden from everyone.');}
    catch(error){input.checked=!input.checked;toast(error.message||'Could not update privacy control.');}
    finally{input.disabled=false;}
  }));
  mcGetById('profilePrivacyRestore')?.addEventListener('click',async()=>{
    const controls={...privacyDefaults};if(user.isAuroraBot)Object.assign(controls,{friendsTab:false,guestbookTab:false,giftsTab:false,photosTab:false});privacyDetails?.querySelectorAll('[data-profile-privacy-control]').forEach(input=>input.checked=controls[input.dataset.profilePrivacyControl]!==false);
    try{const result=await api('/api/staff/users/'+encodeURIComponent(user.id)+'/profile-privacy-controls',{method:'PATCH',body:JSON.stringify({controls})});user.profilePrivacyControls=result.controls;toast('Profile visibility restored.');}
    catch(error){toast(error.message||'Could not restore visibility.');}
  });
  if(!profileLocked)renderTab(user.profilePrivacyControls?.accountTab===false&&!isSelf?'more':'info');
}

window.renderUserProfileModalImpl=renderUserProfileModalImpl;
