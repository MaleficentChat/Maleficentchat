/* Lazy-loaded staff dashboard. Loaded only when a staff space is opened. */
window.loadStaffSpace = async function loadStaffSpace() {
  // Replace the previous rank's content before any network request starts.
  // This prevents an old staff-space preview flashing while the new one loads.
  const staffRoot=mcGetById('staff');
  const ownerRoot=mcGetById('owner');
  if(staffRoot){
    staffRoot.setAttribute('aria-busy','true');
    staffRoot.innerHTML='<section class="card" role="status" style="display:flex;align-items:center;justify-content:center;gap:10px;min-height:96px;text-align:center"><span aria-hidden="true">✦</span><p>Loading your staff space…</p></section>';
  }
  if(ownerRoot){ownerRoot.innerHTML='';ownerRoot.classList.add('hidden');}
  try {
    const data=await api('/api/staff/dashboard');
    const staffRank=rankSystem.normalize(state.user?.rank);

    // Moderators are intentionally limited to the Statistics card in their staff space.
    // Return before requesting Admin-only endpoints, which previously rejected MOD and
    // caused the entire dashboard to stay blank.
    if(staffRank==='MOD'){
      const stats=data.stats||{};
      mcGetById('staff').innerHTML=`
        <section class="card moderator-statistics-card">
          <h3>📊 Moderator Statistics</h3>
          <p class="muted">Read-only community overview for Moderators.</p>
          <div class="grid2">
            <div class="card"><h3>👥 Users</h3><p>${Number(stats.users||0)}</p></div>
            <div class="card"><h3>🟢 Online</h3><p>${Number(stats.online||0)}</p></div>
            <div class="card"><h3>💬 Messages</h3><p>${Number(stats.messages||0)}</p></div>
            <div class="card"><h3>🚩 Open Reports</h3><p>${Number(stats.reportsOpen||0)}</p></div>
          </div>
        </section>`;
      mcGetById('owner')?.classList.add('hidden');
      return;
    }

    const bootstrapData=await api('/api/bootstrap');
    const filterWords=await api('/api/staff/filter-word');
    const systemCenter=await api('/api/staff/system-center').catch(()=>null);
    const canUseAdminPanel=['ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(staffRank);
    const staffRankOrder=['MEMBER','VIP','VERIFIED','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'];
    const canHardRefreshSite=staffRankOrder.indexOf(rankSystem.normalize(state.user?.rank))>=staffRankOrder.indexOf('GUARDIAN');



    mcGetById('staff').innerHTML=`
      ${['GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank)) ? '<details class="staff-compact-dropdown"><summary>🗃️ Cleared Room Messages Inspection</summary><section class="card cleared-room-evidence-card"><div class="toolbar" style="justify-content:space-between;align-items:flex-start"><div><h3>Cleared Room Messages Inspection</h3></div><button class="mini" type="button" id="refreshClearedRoomEvidence">↻ Refresh</button></div><form id="clearedRoomEvidenceSearch" class="toolbar"><input id="clearedRoomEvidenceQuery" maxlength="100" placeholder="Filter by room name or staff username"><button class="mini primary" type="submit">Search</button></form><div id="clearedRoomEvidenceList"><p class="muted">Loading cleared-room evidence…</p></div></section></details>' : ''}
      ${canHardRefreshSite ? '<section class="site-hard-refresh-card"><button class="primary" type="button" id="hardRefreshSiteButton">⟳ Hard Refresh</button></section>' : ''}
      ${['OWNER','DEVELOPER'].includes(staffRank) ? '<section class="site-renew-card"><button class="danger" type="button" id="siteRenewButton">♻️ Renew Site</button><small class="muted">Clear site content while preserving accounts, settings, rules and audit logs.</small></section>' : ''}
      ${["GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)) ? '<details class="staff-compact-dropdown"><summary>🔎 Personalized IP Inspection</summary><section class="card ip-inspection-card"><div><h3 hidden>🔎 Personalized IP Inspection</h3><p class="muted">Your rank: <b>'+esc(rankSystem.normalize(state.user?.rank))+'</b> · </p><div class="ip-access-profile" role="status">'+(rankSystem.normalize(state.user?.rank)==="GUARDIAN"?"⚔️ Instructor access · Email + approximate location only":rankSystem.normalize(state.user?.rank)==="COOWNER"?"👻 Co-owner access · IP and network details, without browser/device details":"🛠️ Developer access · Full recorded IP and network details")+'</div></div><form id="ipInspectionForm" class="ip-inspection-form"><input id="ipInspectionSearch" placeholder="Search an account by @username" maxlength="100" autocomplete="off"><button class="primary" type="submit">🔎 Inspect</button></form><div id="ipInspectionSuggestions" class="ip-inspection-suggestions" hidden></div><div id="ipInspectionResults"></div><details class="staff-compact-dropdown developer-network-security-dropdown" id="developerNetworkConsole"><summary>🛡️ Developer Network Security</summary><section class="card developer-network-console" style="margin-top:10px"><details><summary>🚫 IP Ban / Range Ban</summary><form id="devIpRuleForm" class="stack" style="margin-top:10px"><label>IP, wildcard, or IPv4 CIDR<input id="devIpRulePattern" maxlength="64" required placeholder="45.67.1.* or 45.67.0.0/16"></label><label>Reason<input id="devIpRuleReason" maxlength="240" placeholder="Spam / ban evasion"></label><button class="primary" type="submit">Add IP / range ban</button></form><div id="devIpRulesList" class="stack"></div></details><details><summary>🌐 VPN, country and region restrictions</summary><form id="devNetworkPolicyForm" class="stack" style="margin-top:10px"><label class="check-row"><input type="checkbox" id="devBlockVpn"> Automatically block detected VPN / proxy / Tor / hosting IPs</label><label>Allowed countries (leave blank to allow all)<textarea id="devAllowedCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked countries<textarea id="devBlockedCountries" rows="2" placeholder="COUNTRY CODE or country name"></textarea></label><label>Block VPN / proxy only from these countries<textarea id="devBlockedVpnCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked states / regions<textarea id="devBlockedRegions" rows="2" placeholder="MAHARASHTRA"></textarea></label><button class="primary" type="submit">Save network restrictions</button></form></details><details><summary>🧭 IP history timeline and risk signals</summary><form id="devNetworkAccountForm" class="toolbar" style="margin-top:10px"><input id="devNetworkAccountSearch" maxlength="80" placeholder="Search username"><button class="primary" type="submit">Inspect timeline</button></form><div id="devNetworkAccountResults"></div></details><details><summary>🗺️ One-click IP lookup</summary><form id="devIpLookupForm" class="toolbar" style="margin-top:10px"><input id="devIpLookupAddress" maxlength="64" required placeholder="Public IPv4 address"><button class="primary" type="submit">Look up IP</button></form><div id="devIpLookupResults"></div></details></section></details></section></details>' : ''}
      ${["ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(staffRank) ? '<details class="filter-words-details staff-applications-dropdown" id="staffApplicationsDropdown"><summary>📝 Staff Applications <span class="staff-app-count" id="staffApplicationCount">Loading…</span></summary><div class="staff-applications-content" id="staffApplicationsList"><p class="muted">Loading applications…</p></div></details>' : ''}
      ${["COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)) ? `<details class="filter-words-details system-notifications-dropdown" id="systemNotificationsDropdown">
        <summary>🔔 System Notification</summary>
        <div class="system-notifications-content">
          
          <form id="systemNotificationForm" class="system-notification-form">
            <label>Notification title<input id="systemNotificationTitle" maxlength="100" required placeholder="e.g. Scheduled maintenance"></label>
            <label>Recipients<select id="systemNotificationRank" required>
              <option value="ALL">All users</option><option value="MEMBER">Member</option><option value="VIP">VIP</option><option value="PREMIUM">Premium</option><option value="MOD">Moderator</option><option value="ADMIN">Admin</option><option value="SUPER_ADMIN">Super Admin</option><option value="ELITE">Elite</option><option value="COOWNER">CoOwner</option><option value="OWNER">Owner</option><option value="DEVELOPER">Developer</option>
            </select></label>
            <label>Send to<select id="systemNotificationRange" required><option value="EXACT">Selected rank only</option><option value="AND_ABOVE">Selected rank and above</option><option value="AND_BELOW">Selected rank and below</option></select></label>
            
            <label>Message<textarea id="systemNotificationMessage" maxlength="2000" rows="3" required placeholder="Write notification..."></textarea></label>
            <div class="toolbar"><button class="primary" id="sendSystemNotification" type="submit">📣 Send Notification</button><span id="systemNotificationStatus" class="muted" aria-live="polite"></span></div>
          </form>
        </div>
      </details>` : ''}
      <div class="grid2">
        <div class="card developer-statistics-card"><h3 hidden>Statistics</h3><p>Users: ${data.stats.users}<br>Online: ${data.stats.online}<br>Messages: ${data.stats.messages}<br>Open reports: ${data.stats.reportsOpen}</p></div>
        <div class="card filtered-words-card"><div class="filtered-words-head"><h3>Filtered Words</h3><button class="mini" onclick="addFilterWord()">＋ Add Word</button></div><details class="filter-words-details"><summary>Filter Words (${(filterWords.words||[]).length})</summary><div class="filter-word-list">${(filterWords.words||[]).map(w=>`<div class="filter-word-row"><span class="muted">${/^p\s*:/i.test(w)?'Restricted Media':(/^r\s*:/i.test(w)?'Auto Report':(/^u\s*:/i.test(w)?'Restricted Username':'Filter'))}</span> <code>${esc(w)}</code><button class="mini danger" onclick="deleteFilterWord(decodeURIComponent('${encodeURIComponent(w)}'))">×</button></div>`).join('')||'<span class="muted">No filter words configured.</span>'}</div></details></div>
      ${canUseAdminPanel ? `<details class="staff-compact-dropdown admin-activity-logs" id="adminActivityLogsDropdown">
        <summary>📋 Admin Logs</summary>
        <section class="card admin-activity-logs-card">
          
          <form id="systemAuditSearchForm" class="toolbar">
            <input id="systemAuditSearch" type="search" maxlength="100" placeholder="Search staff, action, target or details">
            <button class="mini primary" type="submit">Search</button>
            <button class="mini" type="button" id="showAllAuditRows">↻ Refresh all</button>
          </form>
          <div id="systemAuditRows" class="stack"><p class="muted">Loading admin activity logs…</p></div>
        </section>
      </details>` : ''}
      ${canUseAdminPanel ? `<details class="staff-compact-dropdown active-moderation-actions-dropdown" id="activeModerationActionsDropdown">
        <summary>🛡️ Active Moderation <span class="muted" id="activeModerationCount">${(data.activeActions||[]).length} active</span></summary>
        <section class="card active-moderation-actions-card">
          <p class="muted">Review accounts with active mutes, kicks, or bans. Actions are reversible here when your rank has permission.</p>
          <label>Filter active actions<select id="staffActionFilter"><option value="">All active actions</option><option value="MUTED">Muted</option><option value="KICKED">Kicked</option><option value="BANNED">Banned</option></select></label>
          <div id="activeActionUsers" class="stack"><p class="muted">Loading active actions…</p></div>
        </section>
      </details>` : ''}

      </div>

      
`;

    // Keep every staff-space dropdown collapsed until the user opens it.
    mcGetById('staff')?.querySelectorAll('details').forEach(dropdown=>{dropdown.open=false;});

    // Developer-only storage monitor; the server enforces access independently.
    const databaseUsageCard=mcGetById("developerDatabaseUsageCard");
    if(databaseUsageCard&&rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"").toLowerCase()==="maleficent"){
      const fmtBytes=value=>{const n=Math.max(0,Number(value)||0);if(!n)return "0 B";const units=["B","KB","MB","GB","TB"];let v=n,i=0;while(v>=1024&&i<units.length-1){v/=1024;i++;}return v.toFixed(i===0?0:2)+" "+units[i];};
      const refreshDatabaseUsage=async()=>{
        try{
          const usage=await api("/api/developer/database-usage");
          mcGetById("databaseUsageUsed").textContent=fmtBytes(usage.databaseBytes);
          mcGetById("databaseUsageTables").textContent=fmtBytes(usage.tableBytes);
          mcGetById("databaseUsageMedia").textContent=fmtBytes(usage.mediaBytes)+" · "+Number(usage.mediaCount||0)+" files";
          const limit=Number(usage.limitBytes||0);
          mcGetById("databaseUsageLimit").textContent=limit?fmtBytes(limit):"Not configured";
          const bar=mcGetById("databaseUsageBar");
          if(limit){const pct=Math.min(100,Math.max(0,Number(usage.databaseBytes||0)/limit*100));bar.style.width=pct.toFixed(1)+"%";bar.setAttribute("aria-valuenow",pct.toFixed(1));}
          else{bar.style.width="0%";bar.removeAttribute("aria-valuenow");}
          mcGetById("databaseUsageFootnote").textContent=limit?((Number(usage.remainingBytes||0)>0?fmtBytes(usage.remainingBytes)+" remaining · ":"")+"Usage "+(Number(usage.databaseBytes||0)/limit*100).toFixed(1)+"% · Updated "+new Date(usage.updatedAt).toLocaleTimeString()):"Live size is shown. Set DATABASE_STORAGE_LIMIT_BYTES to display quota and remaining capacity.";
        }catch(e){mcGetById("databaseUsageFootnote").textContent="Could not retrieve live storage metrics. "+(e?.message||"");}
      };
      void refreshDatabaseUsage();
      // The database-usage panel is no longer part of the Developer UI; don't keep a background polling timer for it.
    }

    // Put staff dashboard sections in the numbered order requested in the mobile screenshot.
    const staffRoot=mcGetById("staff");
    if(!["COOWNER","OWNER","DEVELOPER"].includes(rankSystem.normalize(state.user?.rank)))staffRoot?.querySelector("#systemNotificationsDropdown")?.remove();
    const developerNetworkConsole=mcGetById("developerNetworkConsole");
    if(developerNetworkConsole&&!(rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"")==="Maleficent"))developerNetworkConsole.remove();
    staffRoot?.querySelector("#staffFilterManagementDropdown")?.remove();
    const canManageGuidesAndFilters=["ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(staffRank);
    if(canManageGuidesAndFilters&&staffRoot){
      const clearedSection=staffRoot.querySelector(".cleared-room-evidence-card")?.closest("details");
      const filterDropdown=document.createElement("details");
      filterDropdown.id="staffFilterManagementDropdown";filterDropdown.className="staff-compact-dropdown filter-words-details";
      filterDropdown.innerHTML='<summary>🧩 Filter Management <span class="muted">— click to open</span></summary><div class="owner-filter-management-content" id="staffFilterManagement"></div>';
      if(clearedSection)staffRoot.insertBefore(filterDropdown,clearedSection);else staffRoot.append(filterDropdown);
      loadStaffFilterManagement();
    }
    const statsGrid=staffRoot?.querySelector(".grid2");
    const statsCard=statsGrid?.children[0], filterCard=statsGrid?.children[1];
    const orderedStaffSections=[
      [statsCard,"staff-order-1"],
      [staffRoot?.querySelector("#systemNotificationsDropdown"),"staff-order-2"],
      [staffRoot?.querySelector(".ip-inspection-card")?.closest("details"),"staff-order-3"],
      [filterCard,"staff-order-4"],
      [staffRoot?.querySelector("#staffFilterManagementDropdown"),"staff-order-6"],
      [staffRoot?.querySelector(".cleared-room-evidence-card")?.closest("details"),"staff-order-7"],
      [staffRoot?.querySelector("#staffApplicationsDropdown"),"staff-order-9"],
      [staffRoot?.querySelector(".site-hard-refresh-card"),"staff-order-10"]
    ];
    orderedStaffSections.forEach(([node,cls])=>{if(node){node.classList.add(cls);staffRoot.appendChild(node);}});
    if(statsGrid&&!statsGrid.children.length)statsGrid.remove();
    mcGetById("hardRefreshSiteButton")?.addEventListener("click",hardRefreshSiteCache);
   mcGetById("siteRenewButton")?.addEventListener("click",renewSiteContent);
    if(['GUARDIAN','COOWNER','OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank))){
      mcGetById('refreshClearedRoomEvidence')?.addEventListener('click',()=>loadClearedRoomEvidence());
      mcGetById('clearedRoomEvidenceSearch')?.addEventListener('submit',e=>{e.preventDefault();loadClearedRoomEvidence(mcGetById('clearedRoomEvidenceQuery')?.value||'');});
      loadClearedRoomEvidence();
    }
    document.querySelectorAll("[data-assign-report]").forEach(button=>button.onclick=()=>assignReport(button.dataset.assignReport));
    await renderStaffApplications();
    mcGetById('systemNotificationForm')?.addEventListener('submit',async e=>{
      e.preventDefault();
      const button=mcGetById('sendSystemNotification'),status=mcGetById('systemNotificationStatus');
      const title=mcGetById('systemNotificationTitle')?.value.trim()||'';
      const message=mcGetById('systemNotificationMessage')?.value.trim()||'';
      const targetRank=mcGetById('systemNotificationRank')?.value||'ALL';
      const targetRange=mcGetById('systemNotificationRange')?.value||'EXACT';
      if(!title||!message){if(status)status.textContent='Enter a title and message.';return;}
      const rangeLabel=targetRank==='ALL'?'all users':(targetRank.replace(/_/g,' ')+(targetRange==='AND_ABOVE'?' and higher ranks':targetRange==='AND_BELOW'?' and lower ranks':''));
      if(!confirm('Send this notification to '+rangeLabel+'?'))return;
      button.disabled=true;if(status)status.textContent='Sending…';
      try{
        const result=await api('/api/staff/system-notifications',{method:'POST',body:JSON.stringify({title,message,targetRank,targetRange})});
        if(status)status.textContent='Sent to '+result.sent+' account'+(result.sent===1?'':'s')+'.';
        mcGetById('systemNotificationTitle').value='';mcGetById('systemNotificationMessage').value='';
        toast('System notification sent to '+result.sent+' account'+(result.sent===1?'':'s')+'.');
      }catch(err){if(status)status.textContent=err.message||'Could not send notification.';toast(err.message||'Could not send notification.');}
      finally{button.disabled=false;}
    });
    const ipSearch=mcGetById('ipInspectionSearch'), ipSuggestions=mcGetById('ipInspectionSuggestions');
    let ipSuggestTimer;
    ipSearch?.addEventListener('input',()=>{
      clearTimeout(ipSuggestTimer);
      const term=(ipSearch.value||'').trim().replace(/^@/,'');
      if(!ipSuggestions)return;
      if(!term){ipSuggestions.hidden=true;ipSuggestions.innerHTML='';return;}
      ipSuggestTimer=setTimeout(async()=>{
        try{
          const d=await api('/api/staff/ip-inspection/users?q='+encodeURIComponent(term));
          const users=d.users||[];
          ipSuggestions.innerHTML=users.length?users.map(u=>'<button type="button" class="ip-inspection-suggestion" data-ip-user="'+esc(u.username)+'"><b>@'+esc(u.username)+'</b><small>'+esc(u.email||'No email recorded')+'</small></button>').join(''):'<div class="muted ip-suggestion-empty">No matching accounts</div>';
          ipSuggestions.hidden=false;
        }catch(e){ipSuggestions.innerHTML='<div class="muted ip-suggestion-empty">'+esc(e.message||'Could not load accounts')+'</div>';ipSuggestions.hidden=false;}
      },180);
    });
    ipSuggestions?.addEventListener('click',e=>{const btn=e.target.closest('[data-ip-user]');if(!btn)return;ipSearch.value='@'+btn.dataset.ipUser;ipSuggestions.hidden=true;loadIpInspection(btn.dataset.ipUser);});
    ipSearch?.addEventListener('focus',()=>{if(ipSearch.value.trim())ipSearch.dispatchEvent(new Event('input'));});
    mcGetById('ipInspectionForm')?.addEventListener('submit',e=>{e.preventDefault();loadIpInspection((ipSearch?.value||'').trim().replace(/^@/,''));});

    const developerOnly=rankSystem.normalize(state.user?.rank)==="DEVELOPER";
    if(!developerOnly)mcGetById('developerNetworkConsole')?.remove();
    // Developer network-security UI handlers are registered once below, through loadDeveloperNetworkSecurity.

    if(rankSystem.normalize(state.user?.rank)==='DEVELOPER'&&String(state.user?.username||'')==='Maleficent'){
      loadDeveloperNetworkSecurity('',true);
      mcGetById('devIpRuleForm')?.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/developer/network-security/ip-rules',{method:'POST',body:JSON.stringify({pattern:mcGetById('devIpRulePattern').value.trim(),reason:mcGetById('devIpRuleReason').value.trim()})});mcGetById('devIpRulePattern').value='';mcGetById('devIpRuleReason').value='';toast('IP / range ban added.');await loadDeveloperNetworkSecurity();}catch(err){toast(err.message);}});
      mcGetById('devIpRulesList')?.addEventListener('click',async e=>{const btn=e.target.closest('[data-dev-delete-ip-rule]');if(!btn)return;try{await api('/api/developer/network-security/ip-rules/'+encodeURIComponent(btn.dataset.devDeleteIpRule),{method:'DELETE'});toast('IP / range ban removed.');await loadDeveloperNetworkSecurity();}catch(err){toast(err.message);}});
      mcGetById('devNetworkPolicyForm')?.addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/developer/network-security',{method:'PUT',body:JSON.stringify({blockVpn:mcGetById('devBlockVpn').checked,allowedCountries:mcGetById('devAllowedCountries').value,blockedCountries:mcGetById('devBlockedCountries').value,blockedVpnCountries:mcGetById('devBlockedVpnCountries').value,blockedRegions:mcGetById('devBlockedRegions').value})});toast('Network restrictions saved.');await loadDeveloperNetworkSecurity('',true);}catch(err){toast(err.message);}});
      mcGetById('devNetworkAccountForm')?.addEventListener('submit',e=>{e.preventDefault();loadDeveloperNetworkSecurity((mcGetById('devNetworkAccountSearch').value||'').trim().replace(/^@/,''));});
      mcGetById('devIpLookupForm')?.addEventListener('submit',e=>{e.preventDefault();lookupDeveloperIp((mcGetById('devIpLookupAddress').value||'').trim());});
    }

    let loadAdminActivityLogs=async()=>{};
    if(canUseAdminPanel){
      const auditTarget=mcGetById('systemAuditRows');
      let auditRowsCache=[],auditVisibleCount=30;
      const renderAdminAuditBatch=()=>{
        auditTarget.innerHTML=auditRowsCache.slice(0,auditVisibleCount).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';
        if(auditVisibleCount<auditRowsCache.length)auditTarget.insertAdjacentHTML('beforeend','<button class="mini" type="button" id="loadMoreAuditRows">Load 30 more</button>');
        mcGetById('loadMoreAuditRows')?.addEventListener('click',()=>{auditVisibleCount+=30;renderAdminAuditBatch();});
      };
      loadAdminActivityLogs=async(query='')=>{
        if(!auditTarget)return;
        auditTarget.innerHTML='<p class="muted">Loading admin activity logs…</p>';
        try{const d=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));auditRowsCache=d.audit||[];auditVisibleCount=30;renderAdminAuditBatch();}
        catch(error){auditTarget.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      const logsDropdown=mcGetById('adminActivityLogsDropdown');
      if(logsDropdown&&!logsDropdown.dataset.auditLoaded){
        logsDropdown.addEventListener('toggle',()=>{if(logsDropdown.open&&!logsDropdown.dataset.auditLoaded){logsDropdown.dataset.auditLoaded='1';loadAdminActivityLogs();}}, {once:false});
      }
    }
    mcGetById('refreshSystemCenter')?.addEventListener('click',()=>loadStaff());
    mcGetById('showAllAuditRows')?.addEventListener('click',()=>{if(mcGetById('systemAuditSearch'))mcGetById('systemAuditSearch').value='';loadAdminActivityLogs('');});
    mcGetById('staffAdminSearchForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const target=mcGetById('staffAdminUsers');target.innerHTML='<p class="muted">Searching…</p>';
      try{const d=await api('/api/staff/admin/users?q='+encodeURIComponent((mcGetById('staffAdminSearch').value||'').trim()));
      target.innerHTML=(d.users||[]).map(u=>`<div class="user-card system-admin-user" data-admin-user="${esc(u.id)}"><div style="flex:1;min-width:0"><b>${esc(u.displayName||u.username)}</b> @${esc(u.username)}<div class="muted">${esc(u.rank)} · ${u.online?'Online':'Offline'} ${u.banned?'· BANNED':''}</div></div><select class="system-admin-action"><option>WARN</option><option>MUTE</option><option>KICK</option><option>BAN</option></select><label class="system-admin-duration-label">Duration (min)<input class="system-admin-duration" type="number" min="1" max="10080" value="10" aria-label="Duration minutes"></label><input class="system-admin-reason" maxlength="240" placeholder="Reason"><button class="mini primary system-admin-apply">Apply</button></div>`).join('')||'<p class="muted">No matching accounts.</p>';
      target.querySelectorAll('[data-admin-user]').forEach(row=>{const select=row.querySelector('.system-admin-action'),input=row.querySelector('.system-admin-duration'),label=row.querySelector('.system-admin-duration-label');const sync=()=>{const needed=['MUTE','KICK'].includes(select.value);input.disabled=!needed;label.firstChild.nodeValue=needed?'Duration (min)':'No duration needed';};select.addEventListener('change',sync);sync();});
      target.querySelectorAll('.system-admin-apply').forEach(btn=>btn.onclick=async()=>{const row=btn.closest('[data-admin-user]'),action=row.querySelector('.system-admin-action').value,needsDuration=['MUTE','KICK'].includes(action),minutes=Number(row.querySelector('.system-admin-duration').value),reason=row.querySelector('.system-admin-reason').value.trim();if(!reason){toast('Enter a reason.');return;}if(needsDuration&&(!Number.isFinite(minutes)||minutes<1||minutes>10080)){toast('Duration must be 1–10080 minutes for mute/kick.');return;}btn.disabled=true;try{await api('/api/moderation/'+action,{method:'POST',body:JSON.stringify({userId:row.dataset.adminUser,minutes:needsDuration?minutes:0,reason})});toast(action+' applied.');await loadStaff();}catch(err){toast(err.message);btn.disabled=false;}});
      }catch(err){target.innerHTML='<p class="muted">'+esc(err.message)+'</p>';}
    });
    mcGetById('systemAuditSearchForm')?.addEventListener('submit',e=>{e.preventDefault();loadAdminActivityLogs((mcGetById('systemAuditSearch').value||'').trim());});
    const renderActiveActions=()=>{
      const filter=mcGetById("staffActionFilter")?.value||"";
      const rows=(data.activeActions||[]).filter(x=>!filter||(filter==="BANNED"&&x.banned)||(filter==="MUTED"&&x.mutedUntil)||(filter==="KICKED"&&x.kickedUntil));
      const activeActionTarget=mcGetById("activeActionUsers");
      if(!activeActionTarget)return;
      const count=mcGetById("activeModerationCount");if(count)count.textContent=rows.length+" shown · "+(data.activeActions||[]).length+" active";
      activeActionTarget.innerHTML=rows.map(x=>{
        const states=[];
        if(x.banned)states.push("Banned");
        if(x.kickedUntil)states.push("Kicked until "+fmt(x.kickedUntil));
        if(x.mutedUntil)states.push("Muted until "+fmt(x.mutedUntil));
        const actions=[];
        if(x.banned)actions.push('<button class="mini danger" type="button" data-reverse-moderation="REVOKE_BAN" data-user-id="'+esc(x.id)+'">Unban</button>');
        if(x.kickedUntil)actions.push('<button class="mini" type="button" data-reverse-moderation="REVOKE_KICK" data-user-id="'+esc(x.id)+'">Unkick</button>');
        if(x.mutedUntil)actions.push('<button class="mini" type="button" data-reverse-moderation="UNMUTE" data-user-id="'+esc(x.id)+'">Unmute</button>');
        return '<div class="user-card active-moderation-user"><div style="flex:1;min-width:0"><b>'+esc(x.displayName||x.username)+'</b> @'+esc(x.username)+'<div class="muted">'+rank(x.rank)+' · '+states.join(' · ')+'</div><div class="muted">'+esc(x.reason||"")+'</div></div><div class="toolbar active-moderation-actions">'+actions.join("")+'<button class="mini" type="button" data-open-moderation-user="'+esc(x.id)+'">Profile</button></div></div>';
      }).join("")||'<p class="muted">No users currently have this action.</p>';
    };
    mcGetById("staffActionFilter")?.addEventListener("change",renderActiveActions);
    mcGetById("activeActionUsers")?.addEventListener("click",async e=>{
      const reverse=e.target.closest("[data-reverse-moderation]");
      const open=e.target.closest("[data-open-moderation-user]");
      if(open){openUser(open.dataset.openModerationUser);return;}
      if(!reverse)return;
      const action=reverse.dataset.reverseModeration,userId=reverse.dataset.userId;
      const actionLabel={REVOKE_BAN:"unban",REVOKE_KICK:"unkick",UNMUTE:"unmute"}[action]||action;
      if(!confirm("Apply "+actionLabel+" to this account?"))return;
      reverse.disabled=true;
      try{await api("/api/moderation/"+action,{method:"POST",body:JSON.stringify({userId,reason:"Removed from Active Moderation list"})});toast({REVOKE_BAN:"Account unbanned.",REVOKE_KICK:"Kick removed; account can rejoin.",UNMUTE:"Account unmuted."}[action]||"Moderation action reversed.");await loadStaff();}
      catch(err){toast(err.message||"Could not reverse moderation action.");reverse.disabled=false;}
    });
    renderActiveActions();
  }catch(e){toast(e.message)}finally{mcGetById('staff')?.removeAttribute('aria-busy');}
};

window.loadOwnerSpace = async function loadOwnerSpace() {
  try {
    const data =
      await api("/api/owner/overview");
    const premiumRequests = await api("/api/owner/premium-requests").catch(()=>({requests:[]}));

    mcGetById("owner").innerHTML = `
        <section class="card owner-inspect-dms-card" style="margin-top:14px">
          
          <button class="primary" type="button" onclick="inspectDMs()">💬 Inspect private messages</button>
        </section>
        <section class="card owner-message-refresh-card" style="margin-top:14px;border-color:var(--danger,#646464)">
          
          <button class="danger" type="button" id="ownerClearAllMessages">🧹 Clear Messages</button>
          <p class="muted" id="ownerClearAllMessagesStatus" aria-live="polite"></p>
        </section>


      <details class="staff-compact-dropdown premium-requests-dropdown"><summary>💎 Premium Requests</summary><div class="premium-requests-content">${(premiumRequests.requests||[]).map(r=>`<div class="hub-row"><span>@${esc(r.username||'Unknown')} · ${esc(r.created_at||'')}</span><button class="mini" data-grant-premium="${r.id}">Grant Premium</button><button class="mini danger" data-cancel-premium="${r.user_id||r.id}">Cancel Premium</button></div>`).join('')||'<p class="muted">No requests.</p>'}</div></details><div class="card owner-settings-card">
        <h3>⚙️ Site Settings</h3>
        <details class="filter-words-details owner-settings-dropdown">
          <summary hidden>Site settings</summary>
          <div class="owner-settings-content">
            <div class="owner-settings-grid">
<label>Gold cost per GIF<input id="ownerGifCost" type="number" min="0" value="${Number(data.settings?.gif_cost??10)}"></label><label>Gold per message<input id="ownerGoldPerMessage" type="number" min="0" value="${Number(data.settings?.gold_per_message??data.settings?.goldPerMessage??0)}"></label>
<label>XP per message<input id="ownerXpPerMessage" type="number" min="0" value="${Number(data.settings?.xp_per_message??data.settings?.xpPerMessage??5)}"></label>
<label>Daily XP limit<input id="ownerDailyXp" type="number" min="1" value="${Number(data.settings?.daily_xp_limit??data.settings?.dailyXpLimit??500)}"></label><label>Daily reward gold<input id="ownerDailyRewardGold" type="number" min="0" value="${Number(data.settings?.daily_reward_gold??25)}"></label><label>Daily reward XP<input id="ownerDailyRewardXp" type="number" min="0" value="${Number(data.settings?.daily_reward_xp??15)}"></label>
<label>Filter mute duration (minutes)<input id="ownerFilterDuration" type="number" min="1" value="${Number(data.settings?.filter_mute_duration??data.settings?.filterMuteDurationMinutes??5)}"></label>
</div><div class="owner-filter-ranks"><label class="owner-filter-ranks-label">Filter word affected ranks</label><details id="ownerFilterRanksDropdown" class="owner-filter-ranks-dropdown"><summary><span id="ownerFilterRanksSummary">${(data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).map(r=>({MEMBER:'Member',VIP:'VIP',PREMIUM:'Premium',VERIFIED:'Verified',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'}[r]||r)).join(', ')||'Select affected ranks'}</span><span aria-hidden="true">▾</span></summary><div class="owner-filter-ranks-list">${['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'].map(r=>`<button type="button" class="owner-filter-rank-option ${((data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).includes(r)?'selected':'')}" data-filter-rank="${r}" aria-pressed="${(data.settings?.filter_affected_ranks||['MEMBER','VIP','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER']).includes(r)}">${({MEMBER:'Member',VIP:'VIP',PREMIUM:'Premium',VERIFIED:'Verified',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'}[r]||r)}</button>`).join('')}</div></details></div><button class="primary" onclick="saveOwnerSiteState()">Save Site Settings</button>
          </div>
        </details>
      </div>

      <div class="card owner-user-controls-card">
        <h3>👥 User controls</h3>
        <details class="filter-words-details owner-user-controls-dropdown">
          <summary>Manage accounts</summary>
          <div class="owner-user-controls-content">
            <div class="owner-user-search">
              <input id="ownerUserSearch" type="search" placeholder="🔎 Search users by username, display name, or rank…" autocomplete="off" aria-label="Search user controls">
              <span id="ownerUserSearchCount" class="muted">Loading accounts…</span>
            </div>
            <div id="ownerUserRows"><p class="muted">Loading accounts…</p></div>
            <button class="mini" type="button" id="ownerLoadMoreUsers" hidden>Load 30 more</button>
          </div>
        </details>
      </div>


    `;

    
    
    // Owner is also a staff space: start all its dropdowns collapsed.
    mcGetById('owner')?.querySelectorAll('details').forEach(dropdown=>{dropdown.open=false;});

    // Keep these management tools exclusively in Staff Dashboard, never Owner Space.
    const ownerRoot=mcGetById("owner");
    ownerRoot?.querySelectorAll("details").forEach(section=>{
      const heading=String(section.querySelector("summary")?.textContent||"").toLowerCase();
      if(heading.includes("guide management")||heading.includes("filter management"))section.remove();
    });
    ownerRoot?.querySelector(".owner-filter-management")?.remove();
    mcGetById("ownerClearAllMessages")?.addEventListener("click",async()=>{
      const confirmation="PERMANENTLY DELETE EVERY ROOM CHAT MESSAGE AND EVERY PRIVATE MESSAGE FOR ALL USERS?\n\nThis cannot be undone. Accounts, passwords, ranks, gold, settings, rooms, reports, and moderation/audit history will remain. Type CLEAR in the next prompt to continue.";
      if(!window.confirm(confirmation))return;
      if(window.prompt("Type CLEAR to permanently remove all room and private messages:")!=="CLEAR")return;
      const button=mcGetById("ownerClearAllMessages"),status=mcGetById("ownerClearAllMessagesStatus");
      if(button){button.disabled=true;button.textContent="⏳ Clearing messages…";}
      if(status)status.textContent="Deleting stored chat messages…";
      try{
        const result=await api("/api/owner/refresh-site-messages",{method:"POST"});
        state.messages=[];state.privateMessages=[];
        if(mcGetById("messages"))mcGetById("messages").innerHTML="";
        if(mcGetById("dmMessages"))mcGetById("dmMessages").innerHTML="";
        toast("Cleared "+Number(result.roomMessagesRemoved||0)+" room messages and "+Number(result.privateMessagesRemoved||0)+" private messages.");
        if(status)status.textContent="All room and private messages were permanently cleared.";
      }catch(error){
        if(status)status.textContent=error.message||"Could not clear messages.";
        toast(error.message||"Could not clear messages.");
      }finally{if(button){button.disabled=false;button.textContent="🧹 Clear Messages";}}
    });

    for(const key of ['multi_account','ban_evasion','spam_flood','vpn_proxy']){const actionSelect=mcGetById('sm_'+key+'_action'),durationInput=mcGetById('sm_'+key+'_duration'),label=durationInput?.closest('label');const sync=()=>{const needed=['MUTE','KICK'].includes(actionSelect?.value);if(durationInput)durationInput.disabled=!needed;if(label)label.firstChild.nodeValue=needed?'Duration (minutes)':'No duration required';};actionSelect?.addEventListener('change',sync);sync();}
    if(mcGetById('saveSystemModeration')) mcGetById('saveSystemModeration').onclick=async()=>{
      const rules={};
      for(const key of ['multi_account','ban_evasion','spam_flood','vpn_proxy']){
        const action=mcGetById('sm_'+key+'_action').value;
        const needsDuration=['MUTE','KICK'].includes(action);
        const duration=needsDuration?Number(mcGetById('sm_'+key+'_duration').value):0;
        const reason=mcGetById('sm_'+key+'_reason').value.trim();
        if(!['WARN','MUTE','KICK','BAN'].includes(action)){toast('Choose a valid action.');return;}
        if(needsDuration&&(!Number.isFinite(duration)||duration<1||duration>10080)){toast('Duration must be between 1 and 10080 minutes for mute/kick.');return;}
        if(!reason){toast('Enter a reason for each System Moderation rule.');return;}
        rules[key]={enabled:mcGetById('sm_'+key+'_enabled').checked,action,durationMinutes:needsDuration?duration:0,reason};
      }
      try{await api('/api/owner/settings',{method:'PATCH',body:JSON.stringify({systemModeration:rules})});toast('System Moderation settings saved.');}
      catch(e){toast(e.message);}
    };
    const auditTypes = [
      ["deleted_messages","Deleted messages","MESSAGE_DELETE, DELETE_MESSAGE, MESSAGE_DELETED"],
      ["rank_changes","Rank changes","RANK_CHANGE, USER_RANK, RANK_UPDATE"],
      ["account_changes","Account changes & registrations","ACCOUNT_MODIFY, USER_UPDATE, ACCOUNT_UPDATE, USER_REGISTER"],
      ["feature_permissions","Feature permission changes","FEATURE_ACCESS_BULK_SAVE, FEATURE_ACCESS"],
      ["moderation_actions","Bans, mutes and kicks","BAN, UNBAN, MUTE, KICK, MODERATION"],
      ["reports","Reports and report resolution","REPORT"],
      ["room_changes","Room creation / edits / deletion","ROOM_CREATE, ROOM_EDIT, ROOM_DELETE, ROOM_CLEAR"],
      ["gold_transactions","Gold and currency changes","GOLD, GOLD_SHARE, GOLD_TRANSFER"],
      ["site_settings","Site settings changes","SETTINGS_UPDATE, SITE_SETTINGS"],
      ["private_messages","Private message moderation","PRIVATE_MESSAGE, DM_"],
      ["file_uploads","Uploads and attachments","UPLOAD, ATTACHMENT"],
      ["profile_changes","Profile and avatar changes","PROFILE, AVATAR, BIO"],
      ["staff_actions","Staff dashboard actions","STAFF_"]
    ];
    const auditRanks = ["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"];
    const defaultAuditVisibility = Object.fromEntries(auditTypes.map(([key])=>[key,{enabled:true,minimumRank:"ADMIN"}]));
    const auditVisibility = {...defaultAuditVisibility,...(data.settings?.audit_log_visibility||{})};
    const renderOwnerAuditVisibility = (query="") => {
      const host=mcGetById("ownerAuditVisibilityRows"); if(!host)return;
      const q=query.trim().toLowerCase();
      host.innerHTML=auditTypes.filter(([key,label,actions])=>!q||(key+" "+label+" "+actions).toLowerCase().includes(q)).map(([key,label,actions])=>{
        const rule={...defaultAuditVisibility[key],...(auditVisibility[key]||{})};
        return '<div class="owner-audit-rule" data-audit-rule="'+esc(key)+'"><div class="owner-audit-rule-main"><b>'+esc(label)+'</b><small>Events: '+esc(actions.split(", ").join(" · "))+'</small></div><label class="owner-audit-toggle"><input type="checkbox" data-audit-enabled="'+esc(key)+'" '+(rule.enabled!==false?'checked':'')+'><span>Visible</span></label><label class="owner-audit-rank-label">Minimum rank<select data-audit-rank="'+esc(key)+'">'+auditRanks.map(rankName=>'<option value="'+rankName+'" '+(String(rule.minimumRank||"ADMIN").toUpperCase()===rankName?'selected':'')+'>'+rankName.replace(/_/g," ")+'</option>').join("")+'</select></label></div>';
      }).join("")||'<p class="muted">No event types match your search.</p>';
      host.querySelectorAll("[data-audit-enabled]").forEach(el=>el.addEventListener("change",()=>{auditVisibility[el.dataset.auditEnabled]={...(auditVisibility[el.dataset.auditEnabled]||{}),enabled:el.checked};mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";}));
      host.querySelectorAll("[data-audit-rank]").forEach(el=>el.addEventListener("change",()=>{auditVisibility[el.dataset.auditRank]={...(auditVisibility[el.dataset.auditRank]||{}),minimumRank:el.value};mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";}));
    };
    renderOwnerAuditVisibility();
    mcGetById("ownerAuditTypeSearch")?.addEventListener("input",e=>renderOwnerAuditVisibility(e.target.value));
    mcGetById("ownerAuditAllOn")?.addEventListener("click",()=>{auditTypes.forEach(([key])=>auditVisibility[key]={...(auditVisibility[key]||{}),enabled:true});renderOwnerAuditVisibility(mcGetById("ownerAuditTypeSearch")?.value||"");mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";});
    mcGetById("ownerAuditAllOff")?.addEventListener("click",()=>{auditTypes.forEach(([key])=>auditVisibility[key]={...(auditVisibility[key]||{}),enabled:false});renderOwnerAuditVisibility(mcGetById("ownerAuditTypeSearch")?.value||"");mcGetById("ownerAuditSaveStatus").textContent="Unsaved changes";});
    mcGetById("saveOwnerAuditVisibility")?.addEventListener("click",async()=>{
      const btn=mcGetById("saveOwnerAuditVisibility");btn.disabled=true;
      try{const result=await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({auditLogVisibility:auditVisibility})});Object.assign(auditVisibility,result.settings?.audit_log_visibility||{});mcGetById("ownerAuditSaveStatus").textContent="Saved successfully.";toast("Audit log visibility settings saved.");}
      catch(error){mcGetById("ownerAuditSaveStatus").textContent="Save failed: "+(error.message||"Unknown error");toast(error.message||"Could not save audit settings.");}
      finally{btn.disabled=false;}
    });
    const ownerUserSearch=mcGetById('ownerUserSearch'),ownerUserRows=mcGetById('ownerUserRows'),ownerLoadMore=mcGetById('ownerLoadMoreUsers');
    let ownerUserOffset=0,ownerUserQuery='',ownerUserLoading=false,ownerUserRequestId=0;
    const renderOwnerUserRow=user=>`<div class="user-card owner-user-control-row" data-owner-user-id="${esc(user.id)}">${avatar(user)}<div style="flex:1"><b>${esc(user.displayName||user.username)}</b><br>@${esc(user.username)}<br>${rank(user.rank)} · 🪙 ${user.gold||0} · 💎 ${user.diamonds||0} · Lv ${user.level||1}</div>${user.username==="Maleficent"||rankSystem.normalize(user.rank)==="DEVELOPER"?'<button class="mini" type="button" disabled title="Permanent Developer account is protected">Protected</button>':'<button class="mini" type="button" data-owner-edit-user="${esc(user.id)}">Manage</button>'}</div>`;
    const loadOwnerUsers=async(reset=false)=>{
      if(ownerUserLoading&&!reset)return;ownerUserLoading=true;const requestId=++ownerUserRequestId,query=ownerUserQuery,offset=reset?0:ownerUserOffset;
      if(reset){ownerUserOffset=0;ownerUserRows.innerHTML='<p class="muted">Loading accounts…</p>';}
      try{const d=await api('/api/owner/users?limit=30&offset='+offset+'&q='+encodeURIComponent(query));
        if(requestId!==ownerUserRequestId)return;
        if(reset)ownerUserRows.innerHTML='';
        ownerUserRows.insertAdjacentHTML('beforeend',(d.users||[]).map(renderOwnerUserRow).join(''));
        ownerUserOffset+=(d.users||[]).length;ownerLoadMore.hidden=!d.hasMore;
        mcGetById('ownerUserSearchCount').textContent=(Number(d.total||0)).toLocaleString()+(ownerUserQuery?' matching users':' users');
      }catch(error){if(reset)ownerUserRows.innerHTML='<p class="error">'+esc(error.message||'Could not load accounts.')+'</p>';toast(error.message||'Could not load accounts.');}
      finally{if(requestId===ownerUserRequestId)ownerUserLoading=false;}
    };
    ownerUserRows?.addEventListener('click',event=>{const button=event.target.closest('[data-owner-edit-user]');if(button)ownerEdit(button.dataset.ownerEditUser);});
    ownerUserSearch?.addEventListener('input',()=>{ownerUserQuery=ownerUserSearch.value.trim();loadOwnerUsers(true);});
    ownerLoadMore?.addEventListener('click',()=>loadOwnerUsers(false));
    loadOwnerUsers(true);
    if(mcGetById('addBulkFilter')) mcGetById('addBulkFilter').onclick=async()=>{try{await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:mcGetById('bulkFilterWords').value})});mcGetById('bulkFilterWords').value='';toast('Filter entries saved.');await loadOwner();}catch(e){toast(e.message)}};
    const addQuickFilterEntry=async(inputId,prefix,label)=>{const input=mcGetById(inputId),value=String(input?.value||'').trim();if(!value){toast('Enter a word or phrase first.');input?.focus();return;}const entry=prefix+value;const button=input?.parentElement?.nextElementSibling;try{if(button){button.disabled=true;button.textContent='Saving…';}await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:entry})});toast(label+' saved.');await loadOwner();}catch(e){toast(e.message||'Could not save filter entry.');}finally{if(button){button.disabled=false;button.textContent=label;}}};
    if(mcGetById('filterSearch')) mcGetById('filterSearch').oninput=()=>{const q=mcGetById('filterSearch').value.toLowerCase();const rows=[...document.querySelectorAll('.filter-table-row')];let showing=0;rows.forEach(r=>{const show=r.dataset.word.toLowerCase().includes(q);r.style.display=show?'':'none';if(show)showing++});mcGetById('filterCounts').textContent=`Total: ${rows.length} | Showing: ${showing}`};

    const commandKeys=["rose","bread","brain","welcome","ship","bank","steal","roast","aura","anonymous","abrakadabra","clear"],rankChoices=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"],commandLabels={rose:"Rose",bread:"Bread",brain:"Brain",welcome:"Welcome",ship:"Ship",bank:"Bank",steal:"Steal",roast:"Roast",aura:"Aura",anonymous:"Anonymous message",abrakadabra:"Abrakadabra",clear:"Clear room"};
    const commandData=(await api("/api/owner/command-management").catch(()=>({commands:{}}))).commands||{},commandHost=mcGetById("ownerCommandManagementRows");
    if(commandHost)commandHost.innerHTML=commandKeys.map(key=>{const item=commandData[key]||{name:key,ranks:rankChoices},chosen=Array.isArray(item.ranks)?item.ranks:rankChoices;return '<div class="card" style="margin:8px 0"><b>'+esc(commandLabels[key]||key)+'</b><label>Command name<input data-command-name="'+key+'" maxlength="24" value="'+esc(item.name||key)+'"></label><div class="rank-check-grid">'+rankChoices.map(rank=>'<label><input type="checkbox" data-command-rank="'+key+'" value="'+rank+'" '+(chosen.includes(rank)?'checked':'')+'> '+rank+'</label>').join('')+'</div></div>';}).join('');
    mcGetById("saveOwnerCommandManagement")?.addEventListener("click",async()=>{const commands={};commandKeys.forEach(key=>commands[key]={name:mcGetById('[data-command-name="'+key+'"]')?.value||key,ranks:[...document.querySelectorAll('[data-command-rank="'+key+'"]:checked')].map(x=>x.value)});const status=mcGetById("ownerCommandManagementStatus");try{await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({commandManagement:commands})});if(status)status.textContent="Saved.";toast("Command settings saved.");}catch(e){if(status)status.textContent=e.message;toast(e.message);}});
    const modeData=(await api("/api/owner/mode-management").catch(()=>({modes:{}}))).modes||{},modeLabels={ghost:"👻 Ghost Mode",dead:"💀 Dead Mode",invisible:"😈 Invisible Mode"},modeHost=mcGetById("ownerModeManagementRows");
    if(modeHost)modeHost.innerHTML=Object.keys(modeLabels).map(key=>{const chosen=Array.isArray(modeData[key])?modeData[key]:(key==="invisible"?["OWNER"]:["OWNER"]);return '<div class="card" style="margin:8px 0"><b>'+modeLabels[key]+'</b><div class="rank-check-grid">'+rankChoices.map(rank=>'<label><input type="checkbox" data-mode-rank="'+key+'" value="'+rank+'" '+(chosen.includes(rank)?'checked':'')+'> '+rank+'</label>').join('')+'</div></div>';}).join('');
    mcGetById("saveOwnerModeManagement")?.addEventListener("click",async()=>{const modes={};Object.keys(modeLabels).forEach(key=>{modes[key]=[...document.querySelectorAll('[data-mode-rank="'+key+'"]:checked')].map(x=>x.value);});const status=mcGetById("ownerModeManagementStatus");try{await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({modeManagement:modes})});if(status)status.textContent="Saved.";toast("Mode settings saved.");}catch(e){if(status)status.textContent=e.message;toast(e.message);}});
    document.querySelectorAll('[data-filter-delete]').forEach(b=>b.onclick=async()=>{try{await api('/api/filter-words/'+b.dataset.filterDelete,{method:'DELETE'});loadOwner()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-grant-premium]').forEach(b=>b.onclick=async()=>{try{await api('/api/owner/premium-requests/'+b.dataset.grantPremium+'/grant',{method:'POST'});toast('Premium granted.');loadOwner()}catch(e){toast(e.message)}});
document.querySelectorAll('[data-cancel-premium]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/premium/cancel',{method:'POST',body:JSON.stringify({userId:b.dataset.cancelPremium})});b.closest('.hub-row')?.remove();toast('Premium cancelled.');}catch(e){toast(e.message)}});
    organizeOwnerSpace();
  } catch (error) {
    toast(error.message);
  }
};

window.ownerFeatureGrantsSpace = async function ownerFeatureGrantsSpace(){
  try{
    const d=await api('/api/owner/feature-grants');
    const labels={
      send_messages:'Send messages',private_messages:'Private messages',create_rooms:'Create rooms',edit_rooms:'Edit rooms',delete_rooms:'Delete rooms',join_rooms:'Join rooms',delete_own_room:'Delete own room',
      friend_wall_posting:'Post on Friends Wall',wall_commenting:'Comment on Friends Wall',wall_liking:'Like Friends Wall posts',wall_upload:'Upload to Friends Wall',news_posting:'Publish news',
      change_avatar:'Change own avatar',change_bio:'Edit own bio',account_modifications:'Edit other accounts',profile_note:'Staff profile notes',emojis_stickers:'Use emojis and stickers',
      chat_file_upload:'Upload chat files',gif_sending:'Send GIFs',clear_history_button:'Clear personal history',view_online_users:'View online users',
      manage_filter_words:'Manage filtered words',premium_granting:'Grant Premium',reports_management:'Manage reports',moderate_users:'Moderate users',
      bypass_filter_words:'Bypass filtered words',bypass_mute:'Bypass mute',change_password:'Change another user password',edit_email:'Edit another user email',
      manage_xp_level:'Manage XP and levels',invisible_mode:'Invisible mode',share_gold:'Share gold',delete_message:'Delete chat messages',view_ips:'View IP inspection',
      view_emails:'View account emails',manage_ranks:'Manage ranks',manage_settings:'Manage site settings',manage_clubs:'Manage clubs',manage_bots:'Manage bots',
      manage_mal_ai:'Manage Mal AI',manage_aurora:'Manage Aurora bot',manage_feature_lab:'Manage Feature Lab',report_message:'Report messages',
      moderate_user:'Moderate users',clear_room:'Clear room messages',edit_message:'Edit own messages',pin_message:'Pin messages',save_message:'Save messages',
      react_message:'React to messages',use_youtube:'Share YouTube videos and YouTube Music',
      room_announcement:'Post room announcements',view_pinned:'View pinned messages',manage_filters:'Manage filtered words',delete_news:'Delete news',
      manage_staff_accounts:'Manage staff account details',staff_rank_assignment:'Assign staff ranks',manage_gold:'Manage user gold',manage_diamonds:'Manage user Diamonds',profile_like:'Like profiles',
      enter_private_club:'Enter private clubs',wall_post:'Friends Wall posting',manage_news:'Manage news'
    };
    const descriptions={
      send_messages:'Send text in public rooms.',private_messages:'Start and reply to private conversations.',create_rooms:'Create new chat rooms.',edit_rooms:'Change room details.',delete_rooms:'Delete rooms.',join_rooms:'Enter rooms.',delete_own_room:'Delete rooms created by this account.',
      friend_wall_posting:'Create posts on the Friends Wall.',wall_commenting:'Comment on wall posts.',wall_liking:'React to wall posts.',wall_upload:'Attach uploads to wall posts.',news_posting:'Publish site news.',
      change_avatar:'Change this account’s avatar.',change_bio:'Edit this account’s bio.',account_modifications:'Edit another user’s account details.',profile_note:'View or add staff notes.',emojis_stickers:'Send emojis and stickers.',
      chat_file_upload:'Attach files in chat.',gif_sending:'Send GIFs.',clear_history_button:'Clear personal chat history.',view_online_users:'View the online user list.',
      manage_filter_words:'Edit blocked-word settings.',premium_granting:'Grant Premium status.',reports_management:'Review and resolve reports.',moderate_users:'Warn, mute, kick or ban users.',
      bypass_filter_words:'Bypass filtered-word restrictions.',bypass_mute:'Bypass mute restrictions.',change_password:'Change another user’s password.',edit_email:'Edit another user’s email address.',
      manage_xp_level:'Change another user’s XP or level.',invisible_mode:'Use invisible presence mode.',share_gold:'Send gold to another user.',delete_message:'Delete chat messages.',
      view_ips:'Access IP inspection details.',view_emails:'View registered email addresses.',manage_ranks:'Change account ranks.',manage_settings:'Change site-wide settings.',
      manage_clubs:'Manage clubs.',manage_bots:'Manage community bots.',manage_mal_ai:'Edit Mal AI commands.',manage_aurora:'Manage Aurora bot.',manage_feature_lab:'Manage Feature Lab.',
      report_message:'Submit reports about messages.',moderate_user:'Access moderation actions.',clear_room:'Clear room messages.',edit_message:'Edit messages you sent.',pin_message:'Pin chat messages.',
      save_message:'Save messages.',react_message:'React to messages.',use_youtube:'Share YouTube videos and YouTube Music.',
      room_announcement:'Post room announcements.',view_pinned:'View pinned messages.',manage_filters:'Manage filtered-word settings.',delete_news:'Delete published news.',
      manage_staff_accounts:'Edit staff account details.',staff_rank_assignment:'Assign eligible staff ranks.',manage_gold:'Adjust user gold.',manage_diamonds:'Adjust user Diamond balances.',profile_like:'Like user profiles.',enter_private_club:'Enter private clubs.',
      account_register:'Register accounts',account_login:'Log in',account_settings:'Access account settings',change_own_password:'Change own password',change_own_email:'Change own email',account_export:'Export account data',manage_sessions:'Manage all sessions',view_login_history:'View login history',manage_device_sessions:'Manage device sessions',manage_push_notifications:'Manage push notifications',
      search_users:'Search users',view_profiles:'View profiles',friend_requests:'Send and manage friend requests',manage_friends:'Manage friends',block_users:'Block users',nickname_users:'Set user nicknames',profile_status:'Set profile status',profile_frames:'Use profile frames',profile_backgrounds:'Use profile backgrounds',profile_colors:'Customize profile colors',profile_pronouns:'Set profile pronouns',profile_showcase:'Customize profile showcase',presence_modes:'Change presence mode',ghost_mode:'Use Ghost Mode',dead_mode:'Use Dead Mode',
      search_rooms:'Search rooms',leave_rooms:'Leave rooms',room_passwords:'Use room passwords',room_member_limits:'Configure room member limits',room_rank_restrictions:'Restrict rooms by rank',room_friends_only:'Use friends-only rooms',room_topics:'Edit room topics',room_rules:'View room rules',room_staff_list:'View room staff list',room_mute_users:'Mute users in rooms',room_kick_users:'Kick users from rooms',room_block_users:'Block users from rooms',room_edit_rules:'Edit room rules',room_persistence:'Use persistent rooms',room_themes:'Apply room themes',room_message_search:'Search room messages',
      reply_messages:'Reply to messages',quote_messages:'Quote messages',delete_own_messages:'Delete own messages',copy_messages:'Copy messages',hide_messages:'Hide messages',mention_users:'Mention users',chat_unread_counts:'View chat unread counts',chat_attachments:'Send chat attachments',chat_image_upload:'Upload chat images',chat_video_upload:'Upload chat videos',chat_audio_upload:'Upload chat audio',chat_youtube_music:'Share YouTube Music',chat_message_search:'Search chat messages',chat_message_expiry:'Use expiring messages',chat_scheduled_messages:'Schedule messages',chat_doodle_share:'Share doodles',chat_doodle_save:'Save doodles',chat_aurora_announcements:'Post Aurora announcements',
      dm_search:'Search private conversations',dm_unread_counts:'View private-message unread counts',dm_previews:'View private-message previews',dm_reply:'Reply to private messages',dm_pin:'Pin private conversations',dm_mute:'Mute private conversations',dm_archive:'Archive private conversations',dm_filters:'Filter private conversations',dm_nicknames:'Set private nicknames',dm_preferences:'Manage private-message preferences',dm_report:'Report private messages',inspect_private_messages:'Inspect private messages',manage_dm_reports:'Manage private-message reports',
      news_read:'Read news',news_comment:'Comment on news',news_react:'React to news',news_report:'Report news',news_pin:'Pin news',wall_read:'Read Friends Wall',wall_comment:'Comment on wall posts',wall_react:'React to wall posts',wall_report:'Report wall posts',wall_pin:'Pin wall posts',suggestions_submit:'Submit suggestions',suggestions_review:'Review suggestions',suggestions_set_status:'Set suggestion status',suggestions_notify_submitter:'Notify suggestion submitter',
      games_access:'Access games',doodle_studio_save:'Save Doodle Studio drawings',doodle_studio_share:'Share Doodle Studio drawings',gif_search:'Search GIF library',media_embeds:'Use media embeds',
      premium_access:'Access Premium features',vip_access:'Access VIP features',gold_wallet:'View gold wallet',gold_catalogue:'Browse gold catalogue',gold_purchase:'Purchase catalogue items',gold_equip:'Equip owned items',gold_transaction_history:'View gold transaction history',daily_rewards:'Claim daily rewards',premium_requests:'Submit Premium requests',grant_premium:'Grant Premium status',
      view_rules:'View site rules',submit_reports:'Submit reports',manage_reports:'Manage reports',report_assign:'Assign reports',report_resolve:'Resolve reports',edit_site_rules:'Edit site rules',edit_room_rules:'Edit room rules',leaderboard_access:'View leaderboards',saved_messages:'Access saved messages',advanced_search:'Use advanced search',staff_application_submit:'Submit staff applications',staff_application_review:'Review staff applications',staff_dashboard_access:'Access staff dashboard',staff_notifications:'Manage staff notifications',system_notifications:'Send system notifications',audit_log_access:'View audit logs',audit_log_settings:'Configure audit logs',site_hard_refresh:'Use staff site refresh',
      inspect_ip_details:'Inspect IP details',inspect_similar_ips:'Inspect similar-IP insights',view_user_history:'View user history',view_username_history:'View username history',manage_profile_notes:'Manage profile notes',manage_account_locks:'Manage account locks',manage_avatar:'Manage user avatars',delete_accounts:'Delete user accounts',manage_bans:'Ban and unban users',manage_mutes:'Mute and unmute users',manage_kicks:'Kick users',manage_warnings:'Warn users',manage_automated_filters:'Manage automated filters',manage_vpn_proxy_rules:'Manage VPN/proxy rules',manage_multi_account_rules:'Manage multi-account rules',manage_spam_flood_rules:'Manage spam/flood rules',manage_user_feature_exceptions:'Manage individual-user permissions',manage_rank_feature_grants:'Manage rank-based feature grants',manage_individual_feature_grants:'Manage individual feature grants',manage_owner_space:'Access Owner Space',manage_site_refresh:'Manage site refresh',view_system_diagnostics:'View system diagnostics',manage_site_themes:'Manage site themes',manage_economy_settings:'Manage economy settings',manage_premium_settings:'Manage Premium settings',manage_notifications_settings:'Manage notification settings',manage_room_permissions:'Manage room permissions',manage_room_themes:'Manage room themes',manage_room_staff:'Manage room staff',manage_suggestions_settings:'Manage suggestion settings',manage_feature_granting:'Manage Feature Granting'
    };
    const categoryFor={
      send_messages:'Chat & media',emojis_stickers:'Chat & media',chat_file_upload:'Chat & media',gif_sending:'Chat & media',private_messages:'Chat & media',edit_message:'Chat & media',pin_message:'Chat & media',save_message:'Chat & media',react_message:'Chat & media',use_youtube:'Chat & media',
      create_rooms:'Rooms',edit_rooms:'Rooms',delete_rooms:'Rooms',join_rooms:'Rooms',delete_own_room:'Rooms',clear_room:'Rooms',room_announcement:'Rooms',view_pinned:'Rooms',
      friend_wall_posting:'Social & community',wall_post:'Social & community',wall_commenting:'Social & community',wall_liking:'Social & community',wall_upload:'Social & community',profile_like:'Social & community',manage_clubs:'Social & community',enter_private_club:'Social & community',share_gold:'Gold & rewards',
      news_posting:'News & content',manage_news:'News & content',delete_news:'News & content',
      change_avatar:'Accounts & profiles',change_bio:'Accounts & profiles',account_modifications:'Accounts & profiles',change_password:'Accounts & profiles',edit_email:'Accounts & profiles',profile_note:'Accounts & profiles',view_emails:'Accounts & profiles',
      view_online_users:'Staff & moderation',manage_filter_words:'Staff & moderation',manage_filters:'Staff & moderation',premium_granting:'Staff & moderation',reports_management:'Staff & moderation',moderate_users:'Staff & moderation',moderate_user:'Staff & moderation',bypass_filter_words:'Staff & moderation',bypass_mute:'Staff & moderation',delete_message:'Staff & moderation',view_ips:'Staff & moderation',manage_staff_accounts:'Staff & moderation',staff_rank_assignment:'Staff & moderation',invisible_mode:'Staff & moderation',
      manage_xp_level:'Owner tools',manage_ranks:'Owner tools',manage_settings:'Owner tools',manage_gold:'Owner tools',manage_diamonds:'Owner tools',manage_bots:'Owner tools',manage_mal_ai:'Owner tools',manage_aurora:'Owner tools',manage_feature_lab:'Owner tools',clear_history_button:'Owner tools',
       account_register:'Accounts & profiles',account_login:'Accounts & profiles',account_settings:'Accounts & profiles',change_own_password:'Accounts & profiles',change_own_email:'Accounts & profiles',account_export:'Accounts & profiles',manage_sessions:'Security & privacy',view_login_history:'Security & privacy',manage_device_sessions:'Security & privacy',manage_push_notifications:'Notifications',search_users:'Social & community',view_profiles:'Social & community',friend_requests:'Social & community',manage_friends:'Social & community',block_users:'Social & community',nickname_users:'Social & community',profile_status:'Accounts & profiles',profile_frames:'Accounts & profiles',profile_backgrounds:'Accounts & profiles',profile_colors:'Accounts & profiles',profile_pronouns:'Accounts & profiles',profile_showcase:'Accounts & profiles',presence_modes:'Accounts & profiles',ghost_mode:'Accounts & profiles',dead_mode:'Accounts & profiles',
       search_rooms:'Rooms',leave_rooms:'Rooms',room_passwords:'Rooms',room_member_limits:'Rooms',room_rank_restrictions:'Rooms',room_friends_only:'Rooms',room_topics:'Rooms',room_rules:'Rooms',room_staff_list:'Rooms',room_mute_users:'Room staff & moderation',room_kick_users:'Room staff & moderation',room_block_users:'Room staff & moderation',room_edit_rules:'Room staff & moderation',room_persistence:'Rooms',room_themes:'Rooms',room_message_search:'Chat & media',reply_messages:'Chat & media',quote_messages:'Chat & media',delete_own_messages:'Chat & media',copy_messages:'Chat & media',hide_messages:'Chat & media',mention_users:'Chat & media',chat_unread_counts:'Chat & media',chat_attachments:'Chat & media',chat_image_upload:'Chat & media',chat_video_upload:'Chat & media',chat_audio_upload:'Chat & media',chat_youtube_music:'Chat & media',chat_message_search:'Chat & media',chat_message_expiry:'Chat & media',chat_scheduled_messages:'Chat & media',chat_doodle_share:'Games & media',chat_doodle_save:'Games & media',chat_aurora_announcements:'Rooms',
       dm_search:'Private messages',dm_unread_counts:'Private messages',dm_previews:'Private messages',dm_reply:'Private messages',dm_pin:'Private messages',dm_mute:'Private messages',dm_archive:'Private messages',dm_filters:'Private messages',dm_nicknames:'Private messages',dm_preferences:'Private messages',dm_report:'Private messages',inspect_private_messages:'Private messages',manage_dm_reports:'Private messages',
       news_read:'News & content',news_comment:'News & content',news_react:'News & content',news_report:'News & content',news_pin:'News & content',wall_read:'Social & community',wall_comment:'Social & community',wall_react:'Social & community',wall_report:'Social & community',wall_pin:'Social & community',suggestions_submit:'Suggestions & community',suggestions_review:'Suggestions & community',suggestions_set_status:'Suggestions & community',suggestions_notify_submitter:'Suggestions & community',
       games_access:'Games & media',doodle_studio_save:'Games & media',doodle_studio_share:'Games & media',gif_search:'Games & media',media_embeds:'Games & media',premium_access:'Gold & rewards',vip_access:'Gold & rewards',gold_wallet:'Gold & rewards',gold_catalogue:'Gold & rewards',gold_purchase:'Gold & rewards',gold_equip:'Gold & rewards',gold_transaction_history:'Gold & rewards',daily_rewards:'Gold & rewards',premium_requests:'Gold & rewards',grant_premium:'Staff & moderation',view_rules:'Safety & reports',submit_reports:'Safety & reports',manage_reports:'Safety & reports',report_assign:'Safety & reports',report_resolve:'Safety & reports',edit_site_rules:'Safety & reports',edit_room_rules:'Safety & reports',leaderboard_access:'Social & community',saved_messages:'Chat & media',advanced_search:'Social & community',staff_application_submit:'Staff & moderation',staff_application_review:'Staff & moderation',staff_dashboard_access:'Staff & moderation',staff_notifications:'Notifications',system_notifications:'Notifications',audit_log_access:'Staff & moderation',audit_log_settings:'Owner tools',site_hard_refresh:'Staff & moderation',
       inspect_ip_details:'Security & privacy',inspect_similar_ips:'Security & privacy',view_user_history:'Security & privacy',view_username_history:'Security & privacy',manage_profile_notes:'Staff & moderation',manage_account_locks:'Security & privacy',manage_avatar:'Accounts & profiles',delete_accounts:'Owner tools',manage_bans:'Staff & moderation',manage_mutes:'Staff & moderation',manage_kicks:'Staff & moderation',manage_warnings:'Staff & moderation',manage_automated_filters:'Staff & moderation',manage_vpn_proxy_rules:'Security & privacy',manage_multi_account_rules:'Security & privacy',manage_spam_flood_rules:'Staff & moderation',manage_user_feature_exceptions:'Owner tools',manage_rank_feature_grants:'Owner tools',manage_individual_feature_grants:'Owner tools',manage_owner_space:'Owner tools',manage_site_refresh:'Owner tools',view_system_diagnostics:'Owner tools',manage_site_themes:'Owner tools',manage_economy_settings:'Owner tools',manage_premium_settings:'Owner tools',manage_notifications_settings:'Owner tools',manage_room_permissions:'Owner tools',manage_room_themes:'Owner tools',manage_room_staff:'Owner tools',manage_suggestions_settings:'Owner tools',manage_feature_granting:'Owner tools'
    };
    const ranks=d.ranks||['MEMBER','VIP','PREMIUM','MOD','ADMIN','SUPER_ADMIN','ELITE','COOWNER','OWNER'];
    const rankLabels={MEMBER:'User',VIP:'VIP',VERIFIED:'Verified',PREMIUM:'Premium',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'};
    const keys=Object.keys(d.features||{}).filter(key=>!['schedule_message','expire_message'].includes(key)), categories={};
    keys.forEach(key=>{const category=categoryFor[key]||'Other site features';if(!categories[category])categories[category]=[];categories[category].push(key);});
    function renderRow(key){
      const allowed=d.grants?.[key]||[];
      const name=labels[key]||key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
      const description=descriptions[key]||'Select exactly which ranks can use this feature.';
      return '<div class="feature-grant-row" data-feature-row="'+esc(key)+'" data-feature-search="'+esc((name+' '+key+' '+description).toLowerCase())+'"><div><b>'+esc(name)+'</b><small>'+esc(description)+'</small></div><div class="feature-grant-rank-checks">'+ranks.map(rank=>'<label><input type="checkbox" data-grant-rank="'+esc(key)+'" value="'+rank+'" '+(allowed.includes(rank)?'checked':'')+'> '+esc(rankLabels[rank]||rank)+'</label>').join('')+'</div></div>';
    }
    const grouped=Object.entries(categories).map(([name,items])=>'<details class="grant-category" '+(name==='Chat & media'?'open':'')+'><summary>'+esc(name)+' <span class="muted">('+items.length+')</span></summary>'+items.map(renderRow).join('')+'</details>').join('');
    modal('<div class="feature-grant-modal feature-grant-simple"><h2>🧩 Feature Access</h2><p class="muted">Choose the exact ranks allowed to use each feature. Select multiple ranks when needed. Developer and the protected owner account keep built-in access.</p><label class="feature-grant-search-label">🔎 Find a feature<input id="featureGrantSearch" type="search" placeholder="Search messages, rooms, gold, reports…"></label><div class="feature-grant-summary">'+keys.length+' feature controls · Changes are saved together</div><div id="featureGrantCategories">'+(grouped||'<p class="muted">No feature controls are available.</p>')+'</div><div class="toolbar feature-grant-footer"><button class="primary" id="saveAllFeatureGrants">Save all changes</button><button class="mini" id="closeFeatureGrants">Close</button></div><p class="muted feature-grant-note">These are exact rank permissions. Individual account exceptions are managed separately in User Permissions.</p></div>');
    const search=mcGetById('featureGrantSearch');
    search?.addEventListener('input',()=>{
      const query=search.value.trim().toLowerCase();
      document.querySelectorAll('[data-feature-row]').forEach(el=>{el.hidden=!!query&&!el.dataset.featureSearch.includes(query);});
      document.querySelectorAll('#featureGrantCategories .grant-category').forEach(el=>{const visible=el.querySelectorAll('[data-feature-row]:not([hidden])').length;el.hidden=visible===0;if(query&&visible)el.open=true;});
    });
    mcGetById('closeFeatureGrants')?.addEventListener('click',()=>mcGetById('modal')?.classList.add('hidden'));
    mcGetById('saveAllFeatureGrants')?.addEventListener('click',async event=>{
      const button=event.currentTarget;button.disabled=true;button.textContent='Saving…';
      try{
        const grants={};keys.forEach(key=>{grants[key]=[...document.querySelectorAll('[data-grant-rank="'+key+'"]:checked')].map(input=>input.value);});
        await api('/api/owner/feature-grants',{method:'PUT',body:JSON.stringify({grants})});
        toast('All feature access settings saved.');await ownerFeatureGrants();
      }catch(error){toast(error.message||'Could not save feature access.');button.disabled=false;button.textContent='Save all changes';}
    });
  }catch(error){toast(error.message||'Could not load feature access.');}
}
async

/* Staff dashboard navigation: full-width grouped panel with persistent bottom-left toggle. */
(function installStaffDashboardNavigation(){
 if(window.__mcStaffDashboardNavigationInstalled)return;window.__mcStaffDashboardNavigationInstalled=true;
 const style=document.createElement('style');style.textContent=[
 '.mc-staff-nav-overlay{position:fixed;inset:0;z-index:1400;background:rgba(4,9,20,.58);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}',
 '.mc-staff-nav-panel.sidebar{position:fixed!important;inset:0!important;left:0!important;top:0!important;bottom:0!important;width:100vw!important;max-width:100vw!important;height:100dvh!important;max-height:100dvh!important;z-index:1401!important;padding:18px 16px calc(76px + env(safe-area-inset-bottom))!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:10px!important;overflow:hidden!important;background:linear-gradient(160deg,rgba(9,24,45,.99),rgba(8,15,30,.99))!important;border:0!important;box-shadow:0 18px 55px rgba(0,0,0,.48)!important}',
 '.mc-staff-nav-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;padding:8px 4px 14px!important;margin:0!important;border:0!important;border-bottom:1px solid rgba(151,190,230,.18)!important;background:transparent!important;flex:0 0 auto!important}',
 '.mc-staff-nav-title{min-width:0!important;color:#f4f8ff!important;font-size:17px!important;font-weight:750!important;line-height:1.25!important}',
 '.mc-staff-nav-close{width:38px!important;height:38px!important;flex:0 0 38px!important;border:1px solid rgba(177,207,244,.2)!important;border-radius:11px!important;background:rgba(255,255,255,.07)!important;color:#fff!important;font-size:24px!important;cursor:pointer!important}',
 '.mc-staff-nav-body{width:100%!important;min-height:0!important;flex:1 1 auto!important;overflow-y:auto!important;overflow-x:hidden!important;padding:2px 2px 18px!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:9px!important;overscroll-behavior:contain!important}',
 '.mc-staff-nav-group{width:100%!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;margin:0!important;padding:5px!important;border:1px solid rgba(151,190,230,.15)!important;border-radius:13px!important;background:rgba(255,255,255,.045)!important}',
 '.mc-staff-nav-group.quick-access{margin-top:auto!important}',
 '.mc-staff-nav-group-toggle{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;width:100%!important;min-height:46px!important;padding:10px 12px!important;border:0!important;border-radius:9px!important;background:transparent!important;color:#edf5ff!important;text-align:left!important;font-size:14px!important;font-weight:700!important;line-height:1.3!important;cursor:pointer!important}',
 '.mc-staff-nav-group-toggle:hover,.mc-staff-nav-link:hover{background:rgba(140,190,245,.1)!important;color:#fff!important}',
 '.mc-staff-nav-chevron{flex:0 0 auto!important;color:#b9d4f3!important;font-size:15px!important;transition:transform .15s ease!important}',
 '.mc-staff-nav-group.is-open>.mc-staff-nav-group-toggle .mc-staff-nav-chevron{transform:rotate(180deg)!important}',
 '.mc-staff-nav-children{display:none!important;flex-direction:column!important;align-items:stretch!important;gap:4px!important;padding:4px 0 6px 10px!important;margin:0 0 0 8px!important;border-left:1px solid rgba(145,190,238,.25)!important}',
 '.mc-staff-nav-group.is-open>.mc-staff-nav-children{display:flex!important}',
 '.mc-staff-nav-link{display:flex!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;min-width:0!important;min-height:42px!important;padding:9px 12px!important;margin:0!important;border:1px solid rgba(151,190,230,.08)!important;border-radius:9px!important;background:rgba(255,255,255,.035)!important;color:#d9e7f7!important;text-align:left!important;font-size:13px!important;font-weight:550!important;line-height:1.35!important;white-space:normal!important;overflow-wrap:anywhere!important;cursor:pointer!important}',
 '.mc-staff-nav-link-label{display:block!important;min-width:0!important;flex:1 1 auto!important}',
 '.mc-staff-nav-empty{padding:10px!important;color:#b8c9dc!important;font-size:12px!important}',
 '#staffDashboardNavToggle{position:fixed!important;left:14px!important;bottom:calc(14px + env(safe-area-inset-bottom))!important;z-index:1450!important;width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;border-radius:15px!important;background:linear-gradient(145deg,#173d67,#0d2747)!important;border:1px solid rgba(155,202,255,.35)!important;box-shadow:0 8px 24px rgba(0,0,0,.35)!important;color:#fff!important;font-size:22px!important}',
 '@media(prefers-reduced-motion:reduce){.mc-staff-nav-chevron{transition:none!important}}'
 ].join('');
 document.head.appendChild(style);
 function close(){const overlay=document.querySelector('.mc-staff-nav-overlay');if(!overlay)return;overlay.remove();const t=document.getElementById('staffDashboardNavToggle');if(t)t.setAttribute('aria-expanded','false');}
 function sectionLabel(el){const s=el.querySelector(':scope > summary');if(s)return s.innerText.replace(/\s+/g,' ').trim();const h=el.querySelector(':scope > h2,:scope > h3,:scope > h4,.toolbar h2,.toolbar h3');if(h)return h.innerText.replace(/\s+/g,' ').trim();const b=el.querySelector(':scope > button');if(b)return b.innerText.replace(/\s+/g,' ').trim();return '';}
 function detailTree(el){const label=sectionLabel(el);if(!label)return null;return {label,target:el,children:[]};}
 function buildTree(){
  const roots=[document.getElementById('staff'),document.getElementById('owner')].filter(Boolean),tree=[];
  roots.forEach(root=>[...root.children].forEach(el=>{
   if(el.hidden||el.classList.contains('hidden'))return;
   if(el.tagName==='DETAILS'){const item=detailTree(el);if(item)tree.push(item);return;}
   if(el.matches('section,article,.card,[class*="card"]')){let label=sectionLabel(el);if(!label&&el.classList.contains('developer-statistics-card'))label='Statistics';if(label)tree.push({label,target:el,children:[]});}
  }));
  const seen=new Set();return tree.filter(item=>{if(seen.has(item.target))return false;seen.add(item.target);return true;});
 }
 const groups=[
  {label:'⚙️ Site Configuration',key:'site',match:/site settings|filter management/i},
  {label:'👥 User Management',key:'users',match:/user controls|manage accounts/i},
  {label:'👮 Staff Management',key:'staff',match:/staff applications|system notifications?/i},
  {label:'🛡️ Moderation & Security',key:'moderation',match:/active moderation|filtered words|cleared room messages inspection|personalized ip inspection|developer network security/i},
  {label:'Quick Accesss',key:'quick',match:/statistics|hard refresh|inspect private messages|renew site/i}
 ];
 function classify(item){const label=item.label||'';return groups.find(g=>g.match.test(label))||groups[4];}
 function navigate(item){let p=item.target;while(p&&p!==document.body){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}item.target.scrollIntoView({behavior:'smooth',block:'start'});close();}
 function renderGroup(group,items,container){
  const section=document.createElement('section');section.className='mc-staff-nav-group'+(group.key==='quick'?' quick-access':'');
  const toggle=document.createElement('button');toggle.type='button';toggle.className='mc-staff-nav-group-toggle';toggle.setAttribute('aria-expanded','false');
  const label=document.createElement('span');label.textContent=group.label;const chevron=document.createElement('span');chevron.className='mc-staff-nav-chevron';chevron.textContent='⌄';toggle.append(label,chevron);
  const children=document.createElement('div');children.className='mc-staff-nav-children';
  items.forEach(item=>{const b=document.createElement('button');b.type='button';b.className='mc-staff-nav-link';const text=document.createElement('span');text.className='mc-staff-nav-link-label';text.textContent=item.label;b.append(text);b.addEventListener('click',()=>navigate(item));children.append(b);});
  toggle.addEventListener('click',()=>{const isOpen=section.classList.toggle('is-open');toggle.setAttribute('aria-expanded',String(isOpen));});
  section.append(toggle,children);container.append(section);
 }
 function open(){
  if(document.querySelector('.mc-staff-nav-overlay')){close();return;}
  const overlay=document.createElement('div');overlay.className='mc-staff-nav-overlay';
  const panel=document.createElement('aside');panel.className='sidebar open mc-staff-nav-panel';panel.id='staffDashboardSidebar';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  const head=document.createElement('header');head.className='logo mc-staff-nav-head';const title=document.createElement('div');title.className='mc-staff-nav-title';title.textContent='🛡️ Staff Navigation';
  const x=document.createElement('button');x.type='button';x.className='mc-staff-nav-close';x.textContent='×';x.setAttribute('aria-label','Close navigation');head.append(title,x);
  const body=document.createElement('nav');body.className='mc-staff-nav-body';const items=buildTree();const grouped=new Map(groups.map(g=>[g.key,[]]));items.forEach(item=>grouped.get(classify(item).key).push(item));
  groups.forEach(group=>renderGroup(group,grouped.get(group.key),body));
  panel.append(head,body);overlay.append(panel);document.body.append(overlay);
  x.addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  const key=e=>{if(e.key==='Escape'){document.removeEventListener('keydown',key);close();}};document.addEventListener('keydown',key);
  document.getElementById('staffDashboardNavToggle')?.setAttribute('aria-expanded','true');
 }
 document.addEventListener('click',e=>{if(e.target.closest('#staffDashboardNavToggle')){e.preventDefault();open();}});
})();
