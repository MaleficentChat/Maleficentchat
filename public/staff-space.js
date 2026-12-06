/* Lazy-loaded staff dashboard. Loaded only when a staff space is opened. */
window.loadStaffSpace = async function loadStaffSpace() {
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
      ${(rankSystem.normalize(state.user?.rank)==='DEVELOPER'||rankSystem.normalize(state.user?.rank)==='OWNER') ? '<details class="staff-compact-dropdown"><summary>🚧 Under Construction</summary><section class="card under-construction-admin-card"><div class="under-construction-admin-heading"><div><h3>🚧 Under Construction</h3></div><span class="construction-status-pill" id="staffConstructionStatus" aria-live="polite">Checking status…</span></div><div class="construction-switch-row"><span><b>Maintenance mode</b></span><span class="construction-switch"><input type="checkbox" id="staffUnderConstructionToggle" role="switch" aria-label="Under Construction mode" aria-checked="false" onchange="toggleUnderConstruction(this.checked)"><span class="construction-switch-track" aria-hidden="true"></span></span></div><div class="construction-message-box"><label for="staffConstructionMessage">Maintenance Message</label><textarea id="staffConstructionMessage" maxlength="1000" rows="3" placeholder="Write the message users should see above the shutdown code box"></textarea></div><div class="construction-code-box"><label for="staffConstructionCode" id="staffConstructionCodeLabel">Create Shutdown Code<input type="password" id="staffConstructionCode" minlength="4" maxlength="128" autocomplete="new-password" placeholder="Create shutdown code" aria-describedby="staffConstructionCodeHelp"></label></div><p class="muted construction-last-result" id="staffConstructionResult" aria-live="polite"></p></section></details>' : ''}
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
      [staffRoot?.querySelector(".under-construction-admin-card")?.closest("details"),"staff-order-8"],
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

    if(canUseAdminPanel){
      const auditTarget=mcGetById('systemAuditRows');
      const loadAdminActivityLogs=async(query='')=>{
        if(!auditTarget)return;
        auditTarget.innerHTML='<p class="muted">Loading admin activity logs…</p>';
        try{
          const d=await api('/api/staff/system-center/audit'+(query?'?q='+encodeURIComponent(query):''));
          auditTarget.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events are visible for your rank or search.</p>';
        }catch(error){auditTarget.innerHTML='<p class="error">'+esc(error.message||'Could not load admin activity logs.')+'</p>';}
      };
      const logsDropdown=mcGetById('adminActivityLogsDropdown');
      if(logsDropdown&&!logsDropdown.dataset.auditLoaded){
        logsDropdown.addEventListener('toggle',()=>{if(logsDropdown.open&&!logsDropdown.dataset.auditLoaded){logsDropdown.dataset.auditLoaded='1';loadAdminActivityLogs();}}, {once:false});
      }
    }
    mcGetById('refreshSystemCenter')?.addEventListener('click',()=>loadStaff());
    mcGetById('showAllAuditRows')?.addEventListener('click',async()=>{try{const d=await api('/api/staff/system-center/audit');const target=mcGetById('systemAuditRows');target.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No audit events recorded.</p>';if(mcGetById('systemAuditSearch'))mcGetById('systemAuditSearch').value='';}catch(err){toast(err.message);}});
    mcGetById('staffAdminSearchForm')?.addEventListener('submit',async e=>{
      e.preventDefault();const target=mcGetById('staffAdminUsers');target.innerHTML='<p class="muted">Searching…</p>';
      try{const d=await api('/api/staff/admin/users?q='+encodeURIComponent((mcGetById('staffAdminSearch').value||'').trim()));
      target.innerHTML=(d.users||[]).map(u=>`<div class="user-card system-admin-user" data-admin-user="${esc(u.id)}"><div style="flex:1;min-width:0"><b>${esc(u.displayName||u.username)}</b> @${esc(u.username)}<div class="muted">${esc(u.rank)} · ${u.online?'Online':'Offline'} ${u.banned?'· BANNED':''}</div></div><select class="system-admin-action"><option>WARN</option><option>MUTE</option><option>KICK</option><option>BAN</option></select><label class="system-admin-duration-label">Duration (min)<input class="system-admin-duration" type="number" min="1" max="10080" value="10" aria-label="Duration minutes"></label><input class="system-admin-reason" maxlength="240" placeholder="Reason"><button class="mini primary system-admin-apply">Apply</button></div>`).join('')||'<p class="muted">No matching accounts.</p>';
      target.querySelectorAll('[data-admin-user]').forEach(row=>{const select=row.querySelector('.system-admin-action'),input=row.querySelector('.system-admin-duration'),label=row.querySelector('.system-admin-duration-label');const sync=()=>{const needed=['MUTE','KICK'].includes(select.value);input.disabled=!needed;label.firstChild.nodeValue=needed?'Duration (min)':'No duration needed';};select.addEventListener('change',sync);sync();});
      target.querySelectorAll('.system-admin-apply').forEach(btn=>btn.onclick=async()=>{const row=btn.closest('[data-admin-user]'),action=row.querySelector('.system-admin-action').value,needsDuration=['MUTE','KICK'].includes(action),minutes=Number(row.querySelector('.system-admin-duration').value),reason=row.querySelector('.system-admin-reason').value.trim();if(!reason){toast('Enter a reason.');return;}if(needsDuration&&(!Number.isFinite(minutes)||minutes<1||minutes>10080)){toast('Duration must be 1–10080 minutes for mute/kick.');return;}btn.disabled=true;try{await api('/api/moderation/'+action,{method:'POST',body:JSON.stringify({userId:row.dataset.adminUser,minutes:needsDuration?minutes:0,reason})});toast(action+' applied.');await loadStaff();}catch(err){toast(err.message);btn.disabled=false;}});
      }catch(err){target.innerHTML='<p class="muted">'+esc(err.message)+'</p>';}
    });
    mcGetById('systemAuditSearchForm')?.addEventListener('submit',async e=>{e.preventDefault();const target=mcGetById('systemAuditRows');target.innerHTML='<p class="muted">Loading…</p>';try{const d=await api('/api/staff/system-center/audit?q='+encodeURIComponent((mcGetById('systemAuditSearch').value||'').trim()));target.innerHTML=(d.audit||[]).map(renderAuditRow).join('')||'<p class="muted">No matches.</p>';}catch(err){target.innerHTML='<p class="muted">'+esc(err.message)+'</p>';}});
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
  }catch(e){toast(e.message)}
};
