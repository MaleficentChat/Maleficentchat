/* Lazy-loaded staff dashboard. Loaded only when a staff space is opened. */
window.loadStaffSpace = async function loadStaffSpace() {
    const staffActionStyleId="mc-staff-action-pages-style";
    if(!document.getElementById(staffActionStyleId)){
      const style=document.createElement("style");style.id=staffActionStyleId;
      style.textContent=`.staff-action-page{width:100%;box-sizing:border-box;margin:0 0 16px;padding:22px 24px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:18px;background:var(--card-bg,var(--panel-bg,rgba(255,255,255,.045)));box-shadow:0 8px 28px rgba(0,0,0,.10);display:flex;flex-direction:column;gap:22px;min-height:190px}.staff-action-heading{display:flex;align-items:flex-start;gap:16px}.staff-action-icon{width:48px;height:48px;flex:0 0 48px;display:grid;place-items:center;border-radius:14px;background:var(--surface-2,rgba(255,255,255,.08));font-size:23px}.staff-action-heading h2{margin:1px 0 7px;font-size:18px;line-height:1.25;color:var(--text,inherit)}.staff-action-heading p{margin:0;max-width:680px;color:var(--muted,#aaa);font-size:14px;line-height:1.55}.staff-action-footer{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-top:16px;border-top:1px solid var(--border,rgba(255,255,255,.1))}.staff-action-footer>.muted{font-size:12px;line-height:1.5}.staff-action-button{min-height:44px;min-width:190px;padding:10px 18px;border-radius:11px;font-size:14px;font-weight:700}.staff-action-danger{border-color:color-mix(in srgb,var(--danger,#d65b67) 42%,var(--border,transparent));background:linear-gradient(135deg,color-mix(in srgb,var(--danger,#d65b67) 7%,var(--card-bg,#171522)),var(--card-bg,#171522))}.staff-action-danger .staff-action-icon{background:color-mix(in srgb,var(--danger,#d65b67) 15%,transparent)}.staff-action-danger .staff-action-button{box-shadow:0 4px 14px color-mix(in srgb,var(--danger,#d65b67) 20%,transparent)}.staff-action-status{margin:0;font-size:13px}@media(max-width:600px){.staff-action-page{padding:18px;min-height:0}.staff-action-heading{gap:12px}.staff-action-icon{width:42px;height:42px;flex-basis:42px}.staff-action-footer{align-items:stretch;flex-direction:column}.staff-action-button{width:100%;min-width:0}}.mc-user-control-card{gap:14px}.mc-user-control-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.mc-user-control-heading h3{margin:0 0 5px}.mc-user-control-heading p{margin:0;font-size:13px}.mc-user-control-search{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.mc-user-control-search input{flex:1;min-width:180px}.mc-user-control-rows{display:grid;gap:10px}.mc-user-control-row{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:14px;background:var(--surface-1,rgba(255,255,255,.035));min-width:0}.mc-user-control-identity{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}.mc-user-control-identity>span,.mc-user-control-identity>small{overflow-wrap:anywhere}.mc-user-control-identity>small{color:var(--muted,#aaa);font-size:12px}.mc-user-protected{font-size:12px;white-space:nowrap}.mc-user-editor-summary{display:flex;flex-direction:column;gap:5px;padding:12px;margin:10px 0 16px;border:1px solid var(--border,rgba(255,255,255,.12));border-radius:12px;background:var(--surface-1,rgba(255,255,255,.04))}.mc-user-editor-summary small{color:var(--muted,#aaa);overflow-wrap:anywhere}@media(max-width:600px){.mc-user-control-row{gap:9px;padding:10px}.mc-user-control-row>.mini{flex:0 0 auto}.mc-user-control-search{align-items:stretch;flex-direction:column}.mc-user-control-heading{align-items:flex-start}}.mcuc-editor{display:grid;gap:14px;width:min(100%,820px);max-height:min(86vh,900px);overflow:auto;padding:2px 4px 8px}.mcuc-editor-header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:4px 0 12px;border-bottom:1px solid var(--border,rgba(255,255,255,.12))}.mcuc-editor-header h2{margin:3px 0;font-size:24px}.mcuc-editor-header p{margin:0;color:var(--muted,#aaa)}.mcuc-eyebrow{font-size:10px;letter-spacing:.13em;color:var(--muted,#9bb8c9);font-weight:700}.mcuc-close{width:40px;height:40px;flex:0 0 40px;border:1px solid var(--border,rgba(255,255,255,.18));border-radius:12px;background:var(--surface-2,rgba(255,255,255,.08));color:inherit;font-size:27px;line-height:1;cursor:pointer}.mcuc-profile-head{display:flex;align-items:center;gap:12px;padding:14px;border:1px solid var(--border,rgba(255,255,255,.13));border-radius:16px;background:var(--surface-1,rgba(255,255,255,.04));min-width:0}.mcuc-avatar{width:54px;height:54px;flex:0 0 54px;border-radius:50%;overflow:hidden}.mcuc-avatar img{width:100%;height:100%;object-fit:cover}.mcuc-profile-info{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}.mcuc-profile-info>span,.mcuc-profile-info>small{overflow-wrap:anywhere}.mcuc-profile-info>small{color:var(--muted,#aaa);font-size:12px}.mcuc-protection{font-size:11px;color:var(--muted,#aaa);white-space:nowrap}.mcuc-tabs{display:flex;gap:7px;overflow-x:auto;padding:2px 0 6px;border-bottom:1px solid var(--border,rgba(255,255,255,.12))}.mcuc-tabs button{flex:0 0 auto;border:1px solid var(--border,rgba(255,255,255,.14));border-radius:11px;padding:9px 13px;background:var(--surface-1,rgba(255,255,255,.04));color:inherit}.mcuc-tabs button.active{background:var(--accent-soft,rgba(95,175,225,.2));border-color:var(--accent,var(--border,rgba(255,255,255,.25)));color:var(--text,#fff)}.mcuc-tab-panel[hidden]{display:none!important}.mcuc-tab-panel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:4px 0}.mcuc-section-title{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:10px}.mcuc-section-title h3{margin:0;font-size:17px}.mcuc-field{display:flex;flex-direction:column;gap:6px;min-width:0}.mcuc-field>span{font-size:12px;font-weight:650;color:var(--muted,#b6c5d0)}.mcuc-field input,.mcuc-field select,.mcuc-field textarea{width:100%;min-width:0;box-sizing:border-box}.mcuc-wide{grid-column:1/-1}.mcuc-note-meta{grid-column:1/-1;color:var(--muted,#aaa);font-size:12px}.mcuc-danger-zone{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;border:1px solid rgba(220,80,80,.35);border-radius:14px;background:rgba(180,45,45,.07)}.mcuc-danger-zone p{margin:4px 0 0;font-size:12px;color:var(--muted,#aaa)}.mcuc-status{min-height:18px;margin:0;color:var(--muted,#b6c5d0);font-size:13px}@media(max-width:600px){.mcuc-editor{max-height:82vh;padding:0 1px 8px}.mcuc-editor-header h2{font-size:21px}.mcuc-profile-head{align-items:flex-start;flex-wrap:wrap}.mcuc-protection{width:100%;padding-left:66px}.mcuc-tab-panel{grid-template-columns:minmax(0,1fr)}.mcuc-section-title,.mcuc-wide,.mcuc-note-meta,.mcuc-danger-zone{grid-column:1}.mcuc-danger-zone{align-items:flex-start;flex-direction:column}.mcuc-section-title{align-items:flex-start}}`;
      document.head.appendChild(style);
    }

  // Replace the previous rank's content before any network request starts.
  // This prevents an old staff-space preview flashing while the new one loads.
  const staffRoot=mcGetById('staff');
  const ownerRoot=mcGetById('owner');
  window.resetStaffDashboardNavigation?.();
  if(staffRoot){
    staffRoot.setAttribute('aria-busy','true');
    staffRoot.innerHTML='<section class="card" role="status" style="display:flex;align-items:center;justify-content:center;gap:10px;min-height:96px;text-align:center"><span aria-hidden="true">✦</span><p>Loading your staff space…</p></section>';
  }
  if(ownerRoot)ownerRoot.innerHTML='';
  try {
    const hasFeatureGrant=key=>typeof canFeature==="function"&&canFeature(key);
    const staffFeatureKeys=['view_staff_dashboard','manage_reports','view_user_history','manage_filter_words','manage_filter_reports','manage_filter_usernames','manage_filter_media','manage_filter_links','manage_filter_emails','view_system_center','audit_log_access','manage_site_refresh','view_cleared_room_messages','manage_owner_space','manage_feature_granting','inspect_ip_details','staff_application_review','system_notifications','manage_bans','manage_kicks','manage_mutes','manage_warnings','moderation_actions','grant_premium'];
    const hasAnyStaffTool=staffFeatureKeys.some(hasFeatureGrant);
    if(!hasAnyStaffTool){
      if(staffRoot)staffRoot.innerHTML='<section class="card staff-space-empty" role="status"><h3>🛡️ Staff Space</h3><p class="muted">No staff tools are currently assigned to your rank. You can still open Staff Space; tools appear here when access is granted.</p></section>';
      return;
    }
    const needsDashboardData=['view_staff_dashboard','manage_reports','view_user_history','manage_mutes','manage_kicks','manage_bans','moderation_actions'].some(hasFeatureGrant);
    const data=needsDashboardData?await api('/api/staff/dashboard'):{stats:null,activeActions:[]};

    // Fetch only datasets required by the features granted to this rank.
    const canManageGuidesAndFilters=['manage_filter_words','manage_filter_reports','manage_filter_usernames','manage_filter_media','manage_filter_links','manage_filter_emails'].some(hasFeatureGrant);
    const [filterWords,systemCenter]=await Promise.all([
      canManageGuidesAndFilters?api('/api/staff/filter-word').catch(()=>({words:[]})):Promise.resolve({words:[]}),
      hasFeatureGrant('view_system_center')?api('/api/staff/system-center').catch(()=>null):Promise.resolve(null)
    ]);
    const canUseAdminPanel=hasFeatureGrant('audit_log_access');
    // Resolve this before the staff dashboard template references it below.
    const canViewActiveModeration=['manage_mutes','manage_kicks','manage_bans','moderation_actions'].some(hasFeatureGrant);
    const staffRankOrder=['MEMBER','VIP','VERIFIED','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'];
    const canViewDashboardOverview=hasFeatureGrant('view_staff_dashboard');
    const canHardRefreshSite=hasFeatureGrant('manage_site_refresh');



    mcGetById('staff').innerHTML=`
      ${hasFeatureGrant('view_cleared_room_messages') ? '<details class="staff-compact-dropdown"><summary>🗃️ Cleared Room Messages Inspection</summary><section class="card cleared-room-evidence-card"><div class="toolbar" style="justify-content:space-between;align-items:flex-start"><div><h3>Cleared Room Messages Inspection</h3></div><button class="mini" type="button" id="refreshClearedRoomEvidence">↻ Refresh</button></div><form id="clearedRoomEvidenceSearch" class="toolbar"><input id="clearedRoomEvidenceQuery" maxlength="100" placeholder="Filter by room name or staff username"><button class="mini primary" type="submit">Search</button></form><div id="clearedRoomEvidenceList"><p class="muted">Loading cleared-room evidence…</p></div></section></details>' : ''}
      ${canHardRefreshSite ? '<section class="card staff-action-page staff-action-refresh"><div class="staff-action-heading"><span class="staff-action-icon" aria-hidden="true">⟳</span><div><h2>Hard Refresh</h2><p>Refresh the site cache and reload updated site resources for everyone.</p></div></div><div class="staff-action-footer"><span class="muted">This does not delete accounts or messages.</span><button class="primary staff-action-button" type="button" id="hardRefreshSiteButton">Refresh site cache</button></div></section>' : ''}
      ${hasFeatureGrant('manage_owner_space') ? '<section class="card staff-action-page staff-action-danger site-renew-card"><div class="staff-action-heading"><span class="staff-action-icon" aria-hidden="true">♻️</span><div><h2>Renew Site</h2><p>Clear site content while preserving accounts, settings, rules and audit logs.</p></div></div><div class="staff-action-footer"><span class="muted">Destructive action · review the confirmation carefully.</span><button class="danger staff-action-button" type="button" id="siteRenewButton">Renew site content</button></div></section>' : ''}
      ${hasFeatureGrant('inspect_ip_details') ? '<details class="staff-compact-dropdown"><summary>🔎 Personalized IP Inspection</summary><section class="card ip-inspection-card"><div><h3 hidden>🔎 Personalized IP Inspection</h3><p class="muted">Your rank: <b>'+esc(rankSystem.normalize(state.user?.rank))+'</b> · </p><div class="ip-access-profile" role="status">'+(rankSystem.normalize(state.user?.rank)==="GUARDIAN"?"⚔️ Instructor access · Email + approximate location only":rankSystem.normalize(state.user?.rank)==="COOWNER"?"👻 Co-owner access · IP and network details, without browser/device details":"🛠️ Developer access · Full recorded IP and network details")+'</div></div><form id="ipInspectionForm" class="ip-inspection-form"><input id="ipInspectionSearch" placeholder="Search an account by @username" maxlength="100" autocomplete="off"><button class="primary" type="submit">🔎 Inspect</button></form><div id="ipInspectionSuggestions" class="ip-inspection-suggestions" hidden></div><div id="ipInspectionResults"></div><details class="staff-compact-dropdown developer-network-security-dropdown" id="developerNetworkConsole"><summary>🛡️ Developer Network Security</summary><section class="card developer-network-console" style="margin-top:10px"><details><summary>🚫 IP Ban / Range Ban</summary><form id="devIpRuleForm" class="stack" style="margin-top:10px"><label>IP, wildcard, or IPv4 CIDR<input id="devIpRulePattern" maxlength="64" required placeholder="45.67.1.* or 45.67.0.0/16"></label><label>Reason<input id="devIpRuleReason" maxlength="240" placeholder="Spam / ban evasion"></label><button class="primary" type="submit">Add IP / range ban</button></form><div id="devIpRulesList" class="stack"></div></details><details><summary>🌐 VPN, country and region restrictions</summary><form id="devNetworkPolicyForm" class="stack" style="margin-top:10px"><label class="check-row"><input type="checkbox" id="devBlockVpn"> Automatically block detected VPN / proxy / Tor / hosting IPs</label><label>Allowed countries (leave blank to allow all)<textarea id="devAllowedCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked countries<textarea id="devBlockedCountries" rows="2" placeholder="COUNTRY CODE or country name"></textarea></label><label>Block VPN / proxy only from these countries<textarea id="devBlockedVpnCountries" rows="2" placeholder="IN or INDIA"></textarea></label><label>Blocked states / regions<textarea id="devBlockedRegions" rows="2" placeholder="MAHARASHTRA"></textarea></label><button class="primary" type="submit">Save network restrictions</button></form></details><details><summary>🧭 IP history timeline and risk signals</summary><form id="devNetworkAccountForm" class="toolbar" style="margin-top:10px"><input id="devNetworkAccountSearch" maxlength="80" placeholder="Search username"><button class="primary" type="submit">Inspect timeline</button></form><div id="devNetworkAccountResults"></div></details><details><summary>🗺️ One-click IP lookup</summary><form id="devIpLookupForm" class="toolbar" style="margin-top:10px"><input id="devIpLookupAddress" maxlength="64" required placeholder="Public IPv4 address"><button class="primary" type="submit">Look up IP</button></form><div id="devIpLookupResults"></div></details></section></details></section></details>' : ''}
      ${hasFeatureGrant('staff_application_review') ? '<details class="filter-words-details staff-applications-dropdown" id="staffApplicationsDropdown"><summary>📝 Staff Applications <span class="staff-app-count" id="staffApplicationCount">Loading…</span></summary><div class="staff-applications-content" id="staffApplicationsList"><p class="muted">Loading applications…</p></div></details>' : ''}
      ${hasFeatureGrant('system_notifications') ? `<details class="filter-words-details system-notifications-dropdown" id="systemNotificationsDropdown">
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
        ${canViewDashboardOverview?`<div class="card developer-statistics-card"><h3 hidden>Statistics</h3><p>Users: ${data.stats?.users??0}<br>Online: ${data.stats?.online??0}<br>Messages: ${data.stats?.messages??0}<br>Open reports: ${data.stats?.reportsOpen??0}</p></div>`:""}
        ${canManageGuidesAndFilters ? `<div class="card filtered-words-card"><div class="filtered-words-head"><h3>Filtered Words</h3><button class="mini" onclick="addFilterWord()">＋ Add Word</button></div><details class="filter-words-details"><summary>Filter Words (${(filterWords.words||[]).length})</summary><div class="filter-word-list">${(filterWords.words||[]).map(w=>`<div class="filter-word-row"><span class="muted">${/^p\s*:/i.test(w)?'Restricted Media':(/^r\s*:/i.test(w)?'Auto Report':(/^u\s*:/i.test(w)?'Restricted Username':'Filter'))}</span> <code>${esc(w)}</code><button class="mini danger" onclick="deleteFilterWord(decodeURIComponent('${encodeURIComponent(w)}'))">×</button></div>`).join('')||'<span class="muted">No filter words configured.</span>'}</div></details></div>` : ''}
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
      ${hasFeatureGrant('manage_feature_granting') ? `<details class="staff-compact-dropdown feature-granting-dashboard-entry" id="staffFeatureGrantingDropdown"><summary>⚙️ Feature Granting</summary><section class="card"><p class="muted">Set one minimum rank for each feature. That rank and every higher rank receive access.</p><button class="primary" type="button" id="openStaffFeatureGranting">Open Feature Granting</button></section></details>` : ''}
      ${canViewActiveModeration ? `<details class="staff-compact-dropdown active-moderation-actions-dropdown" id="activeModerationActionsDropdown">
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
    mcGetById('openStaffFeatureGranting')?.addEventListener('click',()=>window.ownerFeatureGrantsSpace?.());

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
    if(!hasFeatureGrant('system_notifications'))staffRoot?.querySelector("#systemNotificationsDropdown")?.remove();
    const developerNetworkConsole=mcGetById("developerNetworkConsole");
    if(developerNetworkConsole&&!(rankSystem.normalize(state.user?.rank)==="DEVELOPER"&&String(state.user?.username||"")==="Maleficent"))developerNetworkConsole.remove();
    staffRoot?.querySelector("#staffFilterManagementDropdown")?.remove();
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
    // The legacy one-list Filtered Words card is replaced by the tabbed manager below.
    filterCard?.remove();
    const orderedStaffSections=[
      [statsCard,"staff-order-1"],
      [staffRoot?.querySelector("#systemNotificationsDropdown"),"staff-order-2"],
      [staffRoot?.querySelector(".ip-inspection-card")?.closest("details"),"staff-order-3"],
      [staffRoot?.querySelector("#staffFilterManagementDropdown"),"staff-order-6"],
      [staffRoot?.querySelector(".cleared-room-evidence-card")?.closest("details"),"staff-order-7"],
      [staffRoot?.querySelector("#staffApplicationsDropdown"),"staff-order-9"],
      [staffRoot?.querySelector(".site-hard-refresh-card"),"staff-order-10"]
    ];
    orderedStaffSections.forEach(([node,cls])=>{if(node){node.classList.add(cls);staffRoot.appendChild(node);}});
    if(statsGrid&&!statsGrid.children.length)statsGrid.remove();
    mcGetById("hardRefreshSiteButton")?.addEventListener("click",hardRefreshSiteCache);
   mcGetById("siteRenewButton")?.addEventListener("click",renewSiteContent);
    if(hasFeatureGrant('view_cleared_room_messages')){
      mcGetById('refreshClearedRoomEvidence')?.addEventListener('click',()=>loadClearedRoomEvidence());
      mcGetById('clearedRoomEvidenceSearch')?.addEventListener('submit',e=>{e.preventDefault();loadClearedRoomEvidence(mcGetById('clearedRoomEvidenceQuery')?.value||'');});
      loadClearedRoomEvidence();
    }
    document.querySelectorAll("[data-assign-report]").forEach(button=>button.onclick=()=>assignReport(button.dataset.assignReport));
    if(hasFeatureGrant('staff_application_review'))await renderStaffApplications();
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
    if(canViewActiveModeration||canUseAdminPanel){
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
      auditTarget?.addEventListener('click',async event=>{
        const evidenceButton=event.target instanceof Element?event.target.closest('[data-toggle-audit-evidence]'):null;
        if(evidenceButton){
          const content=evidenceButton.nextElementSibling;
          if(content?.classList.contains('audit-evidence-content')){
            const expanded=evidenceButton.getAttribute('aria-expanded')==='true';
            evidenceButton.setAttribute('aria-expanded',String(!expanded));
            evidenceButton.textContent=expanded?'Evidence ▾':'Evidence ▴';
            content.hidden=expanded;
          }
          return;
        }
        const button=event.target instanceof Element?event.target.closest('[data-delete-audit]'):null;
        if(!button)return;
        if(!hasFeatureGrant('audit_log_delete')){toast('You do not have permission to delete audit entries.');return;}
        const id=button.dataset.deleteAudit;
        if(!id||!confirm('Permanently delete this one audit entry?'))return;
        button.disabled=true;
        try{
          await api('/api/staff/system-center/audit/'+encodeURIComponent(id),{method:'DELETE'});
          auditRowsCache=auditRowsCache.filter(row=>String(row.id)!==String(id));
          renderAdminAuditBatch();
          toast('Audit entry deleted.');
        }catch(error){button.disabled=false;toast(error.message||'Could not delete this audit entry.');}
      });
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
        if(x.banned&&hasFeatureGrant("manage_bans"))actions.push('<button class="mini danger" type="button" data-reverse-moderation="REVOKE_BAN" data-user-id="'+esc(x.id)+'">Unban</button>');
        if(x.kickedUntil&&hasFeatureGrant("manage_kicks"))actions.push('<button class="mini" type="button" data-reverse-moderation="REVOKE_KICK" data-user-id="'+esc(x.id)+'">Unkick</button>');
        if(x.mutedUntil&&hasFeatureGrant("manage_mutes"))actions.push('<button class="mini" type="button" data-reverse-moderation="UNMUTE" data-user-id="'+esc(x.id)+'">Unmute</button>');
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
  }catch(e){
    const root=mcGetById('staff');
    if(root)root.innerHTML='<section class="card" role="alert"><h3>Staff Space could not load</h3><p class="error">'+esc(e.message||'Please try again.')+'</p><button type="button" class="mini primary" id="retryStaffSpaceLoad">↻ Retry</button></section>';
    mcGetById('retryStaffSpaceLoad')?.addEventListener('click',()=>window.loadStaffSpace());
    toast(e.message||'Could not load Staff Space.');
  }finally{
    mcGetById('staff')?.removeAttribute('aria-busy');
    window.refreshStaffDashboardNavigation?.();
  }
};

window.loadAdditionalStaffTools = async function loadAdditionalStaffTools() {
  window.resetStaffDashboardNavigation?.();
  try {
    // Owner overview and premium requests are independent; don't serialize their latency.
    const canManageOwnerSpace=canFeature("manage_owner_space");
    const canManageSettings=canFeature("manage_settings");
    const canInspectPrivateMessages=canFeature("inspect_private_messages");
    const canViewPremiumRequests=canFeature("premium_granting");
    const [data,premiumRequests] = await Promise.all([
      canManageOwnerSpace||canManageSettings||canInspectPrivateMessages?api("/api/owner/overview"):Promise.resolve({settings:{}}),
      canViewPremiumRequests?api("/api/owner/premium-requests").catch(()=>({requests:[]})):Promise.resolve({requests:[]})
    ]);

    mcGetById("owner").innerHTML = `
        <section class="card staff-action-page staff-action-inspect owner-inspect-dms-card" ${canInspectPrivateMessages?"":"hidden"}>
          <div class="staff-action-heading"><span class="staff-action-icon" aria-hidden="true">💬</span><div><h2>Inspect Private Messages</h2><p>Review private-message conversations using the existing inspection tools.</p></div></div>
          <div class="staff-action-footer"><span class="muted">Access is recorded and remains permission-controlled.</span><button class="primary staff-action-button" type="button" onclick="inspectDMs()">Open message inspection</button></div>
        </section>
        <section class="card staff-action-page staff-action-danger owner-message-refresh-card" ${canManageOwnerSpace?"":"hidden"}>
          <div class="staff-action-heading"><span class="staff-action-icon" aria-hidden="true">🧹</span><div><h2>Clear Messages</h2><p>Permanently clear room and private messages from the site.</p></div></div>
          <div class="staff-action-footer"><span class="muted">Destructive action · this cannot be undone.</span><button class="danger staff-action-button" type="button" id="ownerClearAllMessages">Clear all messages</button></div>
          <p class="muted staff-action-status" id="ownerClearAllMessagesStatus" aria-live="polite"></p>
        </section>


      <details class="staff-compact-dropdown premium-requests-dropdown" ${canViewPremiumRequests?"":"hidden"}><summary>💎 Premium Requests</summary><div class="premium-requests-content">${(premiumRequests.requests||[]).map(r=>`<div class="hub-row"><span>@${esc(r.username||'Unknown')} · ${esc(r.created_at||'')}</span>${hasFeatureGrant("grant_premium")?'<button class="mini" data-grant-premium="'+r.id+'">Grant Premium</button><button class="mini danger" data-cancel-premium="'+(r.user_id||r.id)+'">Cancel Premium</button>':''}</div>`).join('')||'<p class="muted">No requests.</p>'}</div></details><div class="card owner-settings-card" ${canManageSettings?"":"hidden"}>
        <h3>⚙️ Site Settings</h3>
        <details class="filter-words-details owner-settings-dropdown">
          <summary hidden>Site settings</summary>
          <div class="owner-settings-content">
            <div class="owner-settings-grid">
<label>Gold cost per GIF<input id="ownerGifCost" type="number" min="0" value="${Number(data.settings?.gif_cost??10)}"></label>
<label>XP per message<input id="ownerXpPerMessage" type="number" min="0" value="${Number(data.settings?.xp_per_message??data.settings?.xpPerMessage??5)}"></label>
<label>Daily XP limit<input id="ownerDailyXp" type="number" min="1" value="${Number(data.settings?.daily_xp_limit??data.settings?.dailyXpLimit??500)}"></label><label>Daily reward gold<input id="ownerDailyRewardGold" type="number" min="0" value="${Number(data.settings?.daily_reward_gold??25)}"></label><label>Daily reward XP<input id="ownerDailyRewardXp" type="number" min="0" value="${Number(data.settings?.daily_reward_xp??15)}"></label>
<label>Filter mute duration (minutes)<input id="ownerFilterDuration" type="number" min="1" value="${Number(data.settings?.filter_mute_duration??data.settings?.filterMuteDurationMinutes??5)}"></label>
<label>Gold per minute<input id="ownerGoldPerMinute" type="number" min="0" value="${Number(data.settings?.gold_per_minute??data.settings?.goldPerMinute??1)}"></label>
<label>Gold reward per level<input id="ownerGoldPerLevel" type="number" min="0" value="${Number(data.settings?.gold_per_level??data.settings?.goldPerLevel??0)}"></label>
<label>Daily reward cooldown (hours)<input id="ownerDailyCooldown" type="number" min="1" max="168" value="${Number(data.settings?.daily_reward_cooldown_hours??24)}"></label>
<label>Minimum wallet Gold required to use /steal<input id="ownerStealRequiredGold" type="number" min="0" value="${Number(data.settings?.steal_required_gold??2000)}"></label>
<label>Minimum Gold amount /steal can take<input id="ownerStealMinGold" type="number" min="1" value="${Number(data.settings?.steal_min_gold??1)}"></label>
<label>Maximum Gold for /steal<input id="ownerStealMaxGold" type="number" min="1" value="${Number(data.settings?.steal_max_gold??50000)}"></label>
<label>Minimum Diamonds for /steal<input id="ownerStealMinDiamonds" type="number" min="1" value="${Number(data.settings?.steal_min_diamonds??1)}"></label>
<label>Maximum Diamonds for /steal<input id="ownerStealMaxDiamonds" type="number" min="1" value="${Number(data.settings?.steal_max_diamonds??500)}"></label>
<label>Minimum Gold gained or lost by /abrakadabra<input id="ownerAbrakadabraMinGold" type="number" min="1" value="${Number(data.settings?.abrakadabra_min_gold??1)}"></label>
<label>Maximum Gold gained or lost by /abrakadabra<input id="ownerAbrakadabraMaxGold" type="number" min="1" value="${Number(data.settings?.abrakadabra_max_gold??50000)}"></label>
<label>/punch Gold charge<input id="ownerPunchGold" type="number" min="0" value="${Number(data.settings?.punch_gold_cost??100)}"></label>
<label>/punch Diamond charge<input id="ownerPunchDiamonds" type="number" min="0" value="${Number(data.settings?.punch_diamond_cost??1)}"></label>
<label>/punch XP deduction<input id="ownerPunchXp" type="number" min="0" value="${Number(data.settings?.punch_xp_cost??0)}"></label>
<label>/punch mute duration (minutes)<input id="ownerPunchMinutes" type="number" min="1" max="1440" value="${Number(data.settings?.punch_mute_minutes??2)}"></label>
<label>/turn Gold charge<input id="ownerTurnGold" type="number" min="0" value="${Number(data.settings?.turn_gold_cost??2000)}"></label>
<label>/turn Diamond charge<input id="ownerTurnDiamonds" type="number" min="0" value="${Number(data.settings?.turn_diamond_cost??20)}"></label>
<label>/turn level deduction<input id="ownerTurnLevels" type="number" min="0" value="${Number(data.settings?.turn_level_cost??2)}"></label>
<label>/turn duration (minutes)<input id="ownerTurnMinutes" type="number" min="1" max="1440" value="${Number(data.settings?.turn_duration_minutes??2)}"></label>
<label>Maximum message length<input id="ownerMaxMessageLength" type="number" min="1" max="10000" value="${Number(data.settings?.max_message_length??1000)}"></label>
<label>Message edit limit (minutes)<input id="ownerEditLimit" type="number" min="0" max="10080" value="${Number(data.settings?.message_edit_limit_minutes??5)}"></label>
<label>Duplicate message threshold<input id="ownerDuplicateThreshold" type="number" min="2" max="20" value="${Number(data.settings?.duplicate_message_threshold??4)}"></label>
<label>Duplicate detection window (seconds)<input id="ownerDuplicateWindow" type="number" min="5" max="600" value="${Number(data.settings?.duplicate_message_window_seconds??60)}"></label>
<label>Flood threshold (messages)<input id="ownerFloodThreshold" type="number" min="2" max="100" value="${Number(data.settings?.flood_message_threshold??6)}"></label>
<label>Flood detection window (seconds)<input id="ownerFloodWindow" type="number" min="3" max="120" value="${Number(data.settings?.flood_message_window_seconds??10)}"></label>
<label>Quiz question interval (seconds)<input id="ownerQuizInterval" type="number" min="10" max="3600" value="${Number(data.settings?.quiz_question_interval_seconds??60)}"></label>
<label>Quiz points per correct answer<input id="ownerQuizPoints" type="number" min="1" max="1000" value="${Number(data.settings?.quiz_points_per_correct_answer??15)}"></label>
<label>Quiz Easy distribution (%)<input id="ownerQuizEasy" type="number" min="0" value="${Number(data.settings?.quiz_difficulty_distribution?.easy??34)}"></label>
<label>Quiz Medium distribution (%)<input id="ownerQuizMedium" type="number" min="0" value="${Number(data.settings?.quiz_difficulty_distribution?.medium??33)}"></label>
<label>Quiz Hard distribution (%)<input id="ownerQuizHard" type="number" min="0" value="${Number(data.settings?.quiz_difficulty_distribution?.hard??33)}"></label>
<label class="check-row"><input id="ownerAuroraGifs" type="checkbox" ${data.settings?.aurora_gifs_enabled===false?"":"checked"}> Aurora may use GIFs</label>
<label>Default room for teen registrations<input id="ownerTeenRoom" type="text" maxlength="80" value="${esc(data.settings?.default_teen_room??"Teen Chat")}"></label>
<label>Default room for adult registrations<input id="ownerAdultRoom" type="text" maxlength="80" value="${esc(data.settings?.default_adult_room??"Adult Chat")}"></label>
</div><button class="primary" onclick="saveOwnerSiteState()">Save Site Settings</button>
          </div>
        </details>
      </div>

      <section class="card mc-user-control-card" ${canManageOwnerSpace?"":"hidden"} id="mcUserControl">
        <div class="mc-user-control-heading"><div><h3>👥 MC User Control</h3><p class="muted">Search accounts and manage rank, wallet and progress from one place.</p></div><button class="mini" type="button" id="mcUserControlRefresh">↻ Refresh</button></div>
        <div class="mc-user-control-search"><input id="mcUserControlSearch" type="search" placeholder="Search username, display name, rank or account ID…" autocomplete="off" aria-label="Search MC User Control"><span id="mcUserControlCount" class="muted" aria-live="polite">Loading accounts…</span></div>
        <div id="mcUserControlRows" class="mc-user-control-rows" aria-live="polite"><p class="muted">Loading accounts…</p></div>
        <button class="mini" type="button" id="mcUserControlMore" hidden>Load more accounts</button>
        <p id="mcUserControlStatus" class="muted" role="status"></p>
      </section>


    `;

    
    
    // Owner/developer tools are rendered as an additional section of this same Staff Space.
    mcGetById('owner')?.querySelectorAll('details').forEach(dropdown=>{dropdown.open=false;});

    // Avoid duplicate guide/filter sections; these tools are already rendered in the main Staff Space section.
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
    // MC User Control is intentionally independent from the legacy ownerEdit dialog.
    // Each Manage action uses the exact PostgreSQL row already returned by the list.
    const mcUserSearch=mcGetById("mcUserControlSearch");
    const mcUserRows=mcGetById("mcUserControlRows");
    const mcUserCount=mcGetById("mcUserControlCount");
    const mcUserMore=mcGetById("mcUserControlMore");
    const mcUserStatus=mcGetById("mcUserControlStatus");
    const mcUserRefresh=mcGetById("mcUserControlRefresh");
    let mcUserOffset=0,mcUserQuery="",mcUserLoading=false,mcUserRequest=0,mcUserTimer=null;
    const mcUserRecords=new Map();
    const mcProtectedUser=user=>String(user.username||"").toLowerCase()==="maleficent"||rankSystem.normalize(user.rank)==="DEVELOPER";
    const renderMcUser=user=>{
      const protectedUser=mcProtectedUser(user);
      return '<article class="user-card mc-user-control-row" data-mc-user-id="'+esc(user.id)+'">'+avatar(user)+'<div class="mc-user-control-identity"><b>'+esc(user.displayName||user.username)+'</b><span>@'+esc(user.username)+'</span><span>'+rank(user.rank)+'</span><small>🪙 '+Number(user.gold||0).toLocaleString()+' · 💎 '+Number(user.diamonds||0).toLocaleString()+' · Lv '+Math.max(1,Number(user.level)||1)+'</small></div>'+(protectedUser?'<span class="muted mc-user-protected">Protected</span>':'<button class="mini primary" type="button" data-mc-user-manage="'+esc(user.id)+'">Manage</button>')+'</article>';
    };
    const loadMcUsers=async(reset=false)=>{
      if(!mcUserRows)return;
      if(mcUserLoading&&!reset)return;
      mcUserLoading=true;
      const request=++mcUserRequest,query=mcUserQuery,offset=reset?0:mcUserOffset;
      if(reset){mcUserOffset=0;mcUserRecords.clear();mcUserRows.innerHTML='<p class="muted">Loading accounts…</p>';mcUserMore.hidden=true;}
      if(mcUserStatus)mcUserStatus.textContent="";
      try{
        const data=await api("/api/owner/users?limit=30&offset="+offset+"&q="+encodeURIComponent(query));
        if(request!==mcUserRequest)return;
        const users=Array.isArray(data.users)?data.users:[];
        if(reset)mcUserRows.innerHTML="";
        users.forEach(user=>mcUserRecords.set(String(user.id),user));
        mcUserRows.insertAdjacentHTML("beforeend",users.map(renderMcUser).join(""));
        if(!users.length&&reset)mcUserRows.innerHTML='<p class="muted">No matching accounts found.</p>';
        mcUserOffset+=users.length;
        mcUserMore.hidden=!data.hasMore;
        if(mcUserCount)mcUserCount.textContent=Number(data.total||0).toLocaleString()+(query?" matching accounts":" accounts");
      }catch(error){
        if(request===mcUserRequest){mcUserRows.innerHTML='<p class="error">'+esc(error.message||"Could not load accounts. Please retry.")+'</p>';if(mcUserCount)mcUserCount.textContent="Account list unavailable";if(mcUserStatus)mcUserStatus.textContent="No account data was changed.";}
      }finally{if(request===mcUserRequest)mcUserLoading=false;}
    };
    const openMcUserEditor=user=>{
      if(!user||!String(user.id||"").trim()){toast("This account has no database ID. Refresh the list.");return;}
      const protectedUser=mcProtectedUser(user),id=encodeURIComponent(String(user.id));
      const ranks=["MEMBER","VIP","VERIFIED","PREMIUM","EMERALD","MOD","ADMIN","SUPER_ADMIN","ELITE","GUARDIAN","COOWNER","OWNER"];
      const selectedRank=rankSystem.normalize(user.rank);
      if(!ranks.includes(selectedRank)&&selectedRank!=="DEVELOPER")ranks.push(selectedRank);
      const editable=!protectedUser&&canAccessStaffTarget(user);
      const canRank=editable&&canFeature("staff_rank_assignment");
      const canGold=editable&&canFeature("manage_gold");
      const canDiamonds=editable&&canFeature("manage_diamonds");
      const canProgress=editable&&canFeature("manage_xp_level");
      const canProfile=editable&&canFeature("account_modifications");
      const canAccount=editable&&canFeature("manage_staff_accounts");
      const canUsername=canAccount&&canProfile;
      const canEmail=editable&&canFeature("edit_email");
      const canPassword=editable&&canFeature("change_password");
      const canNote=editable&&canFeature("profile_note");
      const canDelete=editable&&canFeature("delete_accounts");
      const n=(value)=>String(value??"");
      const field=(label,key,value,type="text",attrs="")=>'<label class="mcuc-field"><span>'+label+'</span><input id="mcuc-'+key+'" type="'+type+'" value="'+esc(n(value))+'" '+attrs+'></label>';
      const section=(name,title,body,saveId)=>'<section class="mcuc-tab-panel" data-mcuc-panel="'+name+'" '+(name==="overview"?"":"hidden")+'><div class="mcuc-section-title"><h3>'+title+'</h3>'+(saveId?'<button class="primary mini" type="button" id="'+saveId+'">Save changes</button>':'')+'</div>'+body+'</section>';
      const summary='<div class="mcuc-profile-head">'+avatar(user,"mcuc-avatar")+'<div class="mcuc-profile-info"><b>'+esc(user.displayName||user.username)+'</b><span>@'+esc(user.username)+'</span><span>'+rank(user.rank)+'</span><small>Account ID: '+esc(user.id)+'</small></div><span class="mcuc-protection">'+(protectedUser?"Protected account":"Manageable account")+'</span></div>';
      const overviewBody=
        (canRank?'<label class="mcuc-field"><span>Rank</span><select id="mcuc-rank" data-original="'+esc(selectedRank)+'">'+ranks.map(value=>'<option value="'+value+'" '+(value===selectedRank?'selected':'')+'>'+value.replaceAll("_"," ")+'</option>').join("")+'</select></label>':'')+
        (canGold?field("Gold","gold",Math.max(0,Number(user.gold)||0),"number",'min="0" step="1" data-original="'+Math.max(0,Number(user.gold)||0)+'"'):'')+
        (canDiamonds?field("Diamonds","diamonds",Math.max(0,Number(user.diamonds)||0),"number",'min="0" step="1" data-original="'+Math.max(0,Number(user.diamonds)||0)+'"'):'')+
        (canProgress?field("XP","xp",Math.max(0,Number(user.xp)||0),"number",'min="0" step="1" data-original="'+Math.max(0,Number(user.xp)||0)+'"')+field("Level","level",Math.max(1,Number(user.level)||1),"number",'min="1" step="1" data-original="'+Math.max(1,Number(user.level)||1)+'"'):'')+
        (!canRank&&!canGold&&!canDiamonds&&!canProgress?'<p class="muted">Your rank does not currently have permission to edit rank, wallet or progress.</p>':'');
      const profileBody=canProfile?
        field("Display name","displayName",user.displayName||user.username,"text",'maxlength="32"')+
        field("Gender","gender",user.gender,"text",'maxlength="50"')+
        field("Mood","mood",user.mood,"text",'maxlength="80"')+
        '<label class="mcuc-field mcuc-wide"><span>Bio</span><textarea id="mcuc-bio" maxlength="500" rows="3">'+esc(n(user.bio))+'</textarea></label>'+
        (canFeature("profile_pronouns")?field("Pronouns","pronouns",user.pronouns,"text",'maxlength="60"'):"")+
        field("Birthday","birthDate",user.birthDate||user.birthday,"date")+
        field("Location","location",user.location,"text",'maxlength="120"')+
        field("Country","country",user.country,"text",'maxlength="80"')+
        field("Website","website",user.website,"url",'maxlength="240"')+
        field("Relationship","relationship",user.relationship,"text",'maxlength="80"')+
        '<label class="mcuc-field mcuc-wide"><span>Interests (comma separated)</span><input id="mcuc-interests" type="text" value="'+esc(Array.isArray(user.interests)?user.interests.join(", "):n(user.interests))+'"></label>'
        :'<p class="muted">Profile editing is not currently granted to your rank.</p>';
      const accountBody=(canUsername?field("Username","username",user.username,"text",'minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}"'):'')+
        (canEmail?field("Email address","email",user.email||"","email"):'')+
        (canPassword?field("Set new password","password","","password",'minlength="8" autocomplete="new-password" placeholder="Leave blank to keep current password"'):'')+
        (!canUsername&&!canEmail&&!canPassword?'<p class="muted">Account identity and security editing is not granted to your rank.</p>':'');
      const staffBody=(canNote?'<label class="mcuc-field mcuc-wide"><span>Staff note</span><textarea id="mcuc-note" rows="5" maxlength="4000" placeholder="Internal staff note…"></textarea></label><div class="mcuc-note-meta" id="mcuc-note-meta">Loading note…</div><button class="primary mini" type="button" id="mcuc-save-note">Save staff note</button>':'<p class="muted">Staff notes are not granted to your rank.</p>')+
        (canDelete?'<div class="mcuc-danger-zone"><div><b>Delete account</b><p>This permanently removes this user and their account data.</p></div><button class="danger mini" type="button" id="mcuc-delete">Delete account</button></div>':'');
      modal('<div class="mcuc-editor">'+
        '<header class="mcuc-editor-header"><div><span class="mcuc-eyebrow">STAFF SPACE / USER MANAGEMENT</span><h2>MC User Control</h2><p>Managing @'+esc(user.username)+'</p></div><button class="mcuc-close profile-edit-dialog-close" type="button" id="mcuc-close" aria-label="Close MC User Control" title="Close">×</button></header>'+
        summary+
        '<nav class="mcuc-tabs" aria-label="User management sections"><button type="button" class="active" data-mcuc-tab="overview">Overview</button><button type="button" data-mcuc-tab="profile">Profile</button><button type="button" data-mcuc-tab="account">Account</button><button type="button" data-mcuc-tab="staff">Staff tools</button></nav>'+
        section("overview","Rank, wallet & progress",overviewBody,"mcuc-save-overview")+
        section("profile","Profile details",profileBody,"mcuc-save-profile")+
        section("account","Account & security",accountBody,"mcuc-save-account")+
        section("staff","Staff tools",staffBody,"")+
        '<p class="mcuc-status" id="mcuc-status" role="status" aria-live="polite"></p></div>');
      const status=mcGetById("mcuc-status");
      const setStatus=message=>{if(status)status.textContent=message||"";};
      mcGetById("mcuc-close")?.addEventListener("click",closeModal);
      mcGetById("modal")?.querySelectorAll("[data-mcuc-tab]").forEach(button=>button.addEventListener("click",()=>{
        const tab=button.dataset.mcucTab;
        mcGetById("modalBody")?.querySelectorAll("[data-mcuc-tab]").forEach(item=>item.classList.toggle("active",item===button));
        mcGetById("modalBody")?.querySelectorAll("[data-mcuc-panel]").forEach(panel=>panel.hidden=panel.dataset.mcucPanel!==tab);
      }));
      const runSave=async(button,work,success)=>{
        if(!button)return;
        button.disabled=true;const label=button.textContent;button.textContent="Saving…";setStatus("");
        try{await work();setStatus(success);toast(success);await loadMcUsers(true);}
        catch(error){setStatus(error.message||"Could not save changes.");toast(error.message||"Could not save changes.");}
        finally{button.disabled=false;button.textContent=label;}
      };
      mcGetById("mcuc-save-overview")?.addEventListener("click",()=>runSave(mcGetById("mcuc-save-overview"),async()=>{
        const rankInput=mcGetById("mcuc-rank"),goldInput=mcGetById("mcuc-gold"),diamondInput=mcGetById("mcuc-diamonds"),xpInput=mcGetById("mcuc-xp"),levelInput=mcGetById("mcuc-level");
        if(rankInput&&rankInput.value!==rankInput.dataset.original)await api("/api/owner/user/"+id+"/rank",{method:"PATCH",body:JSON.stringify({rank:rankInput.value})});
        if(goldInput&&goldInput.value!==goldInput.dataset.original)await api("/api/owner/user/"+id+"/gold",{method:"PATCH",body:JSON.stringify({amount:goldInput.value})});
        if(diamondInput&&diamondInput.value!==diamondInput.dataset.original)await api("/api/owner/user/"+id+"/diamonds",{method:"PATCH",body:JSON.stringify({amount:diamondInput.value})});
        if(xpInput&&levelInput&&(xpInput.value!==xpInput.dataset.original||levelInput.value!==levelInput.dataset.original))await api("/api/owner/user/"+id+"/progress",{method:"PATCH",body:JSON.stringify({xp:xpInput.value,level:levelInput.value})});
      },"Account changes saved."));
      mcGetById("mcuc-save-profile")?.addEventListener("click",()=>runSave(mcGetById("mcuc-save-profile"),async()=>{
        const value=key=>mcGetById("mcuc-"+key)?.value??"";
        const profileUpdate={displayName:value("displayName"),gender:value("gender"),mood:value("mood"),bio:value("bio"),birthDate:value("birthDate"),location:value("location"),country:value("country"),website:value("website"),relationship:value("relationship"),interests:value("interests")};if(canFeature("profile_pronouns"))profileUpdate.pronouns=value("pronouns");await api("/api/staff/user/"+id+"/profile",{method:"PATCH",body:JSON.stringify(profileUpdate)});
      },"Profile updated."));
      mcGetById("mcuc-save-account")?.addEventListener("click",()=>runSave(mcGetById("mcuc-save-account"),async()=>{
        const username=mcGetById("mcuc-username")?.value.trim(),email=mcGetById("mcuc-email")?.value.trim(),password=mcGetById("mcuc-password")?.value||"";
        if(username&&username!==user.username)await api("/api/staff/user/"+id+"/account",{method:"PATCH",body:JSON.stringify({username})});
        if(email!==undefined&&mcGetById("mcuc-email")&&email!==(user.email||""))await api("/api/staff/user/"+id+"/email",{method:"PATCH",body:JSON.stringify({email})});
        if(password)await api("/api/staff/user/"+id+"/password",{method:"PATCH",body:JSON.stringify({password})});
      },"Account settings updated."));
      if(canNote){
        api("/api/staff/user/"+id+"/note").then(data=>{
          const note=mcGetById("mcuc-note");if(note)note.value=data.note||"";
          const meta=mcGetById("mcuc-note-meta");if(meta)meta.textContent=data.updatedBy?"Last updated by "+data.updatedBy:"No staff note saved.";
        }).catch(error=>{const meta=mcGetById("mcuc-note-meta");if(meta)meta.textContent=error.message||"Could not load staff note.";});
        mcGetById("mcuc-save-note")?.addEventListener("click",()=>runSave(mcGetById("mcuc-save-note"),async()=>{
          const note=mcGetById("mcuc-note")?.value||"";
          await api("/api/staff/user/"+id+"/note",{method:"PATCH",body:JSON.stringify({note})});
        },"Staff note saved."));
      }
      mcGetById("mcuc-delete")?.addEventListener("click",async()=>{
        const confirmName=prompt('Type "'+user.username+'" to permanently delete this account.');
        if(confirmName!==user.username)return;
        const button=mcGetById("mcuc-delete");button.disabled=true;button.textContent="Deleting…";setStatus("");
        try{await api("/api/owner/user/"+id,{method:"DELETE"});closeModal();await loadMcUsers(true);toast("Account deleted.");}
        catch(error){setStatus(error.message||"Could not delete this account.");toast(error.message||"Could not delete this account.");button.disabled=false;button.textContent="Delete account";}
      });
    };
    mcUserRows?.addEventListener("click",event=>{
      const button=event.target.closest("[data-mc-user-manage]");
      if(!button)return;
      const user=mcUserRecords.get(String(button.dataset.mcUserManage));
      openMcUserEditor(user);
    });
    mcUserSearch?.addEventListener("input",()=>{
      mcUserQuery=mcUserSearch.value.trim();
      clearTimeout(mcUserTimer);
      mcUserTimer=setTimeout(()=>loadMcUsers(true),220);
    });
    mcUserMore?.addEventListener("click",()=>loadMcUsers(false));
    mcUserRefresh?.addEventListener("click",()=>loadMcUsers(true));
    loadMcUsers(true);
    if(mcGetById('addBulkFilter')) mcGetById('addBulkFilter').onclick=async()=>{try{await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:mcGetById('bulkFilterWords').value})});mcGetById('bulkFilterWords').value='';toast('Filter entries saved.');await window.loadAdditionalStaffTools();}catch(e){toast(e.message)}};
    const addQuickFilterEntry=async(inputId,prefix,label)=>{const input=mcGetById(inputId),value=String(input?.value||'').trim();if(!value){toast('Enter a word or phrase first.');input?.focus();return;}const entry=prefix+value;const button=input?.parentElement?.nextElementSibling;try{if(button){button.disabled=true;button.textContent='Saving…';}await api('/api/filter-words/bulk',{method:'POST',body:JSON.stringify({text:entry})});toast(label+' saved.');await window.loadAdditionalStaffTools();}catch(e){toast(e.message||'Could not save filter entry.');}finally{if(button){button.disabled=false;button.textContent=label;}}};
    if(mcGetById('filterSearch')) mcGetById('filterSearch').oninput=()=>{const q=mcGetById('filterSearch').value.toLowerCase();const rows=[...document.querySelectorAll('.filter-table-row')];let showing=0;rows.forEach(r=>{const show=r.dataset.word.toLowerCase().includes(q);r.style.display=show?'':'none';if(show)showing++});mcGetById('filterCounts').textContent=`Total: ${rows.length} | Showing: ${showing}`};

    const commandKeys=["rose","bread","brain","welcome","punch","punchoff","turn","turnoff","ship","bank","convert","steal","roast","aura","anonymous","abrakadabra","clear"],commandLabels={rose:"Rose",bread:"Bread",brain:"Brain",welcome:"Welcome",punch:"Punch",punchoff:"Punch Off",turn:"Turn",turnoff:"Turn Off",ship:"Ship",bank:"Bank",convert:"Convert",steal:"Steal",roast:"Roast",aura:"Aura",anonymous:"Anonymous message",abrakadabra:"Abrakadabra",clear:"Clear room"};
    const commandData=data.settings?.command_management||{},commandHost=mcGetById("ownerCommandManagementRows");
    if(commandHost)commandHost.innerHTML=commandKeys.map(key=>{const item=commandData[key]||{name:key};return '<div class="card" style="margin:8px 0"><b>'+esc(commandLabels[key]||key)+'</b><label>Command name<input data-command-name="'+key+'" maxlength="24" value="'+esc(item.name||key)+'"></label></div>';}).join('');
    mcGetById("saveOwnerCommandManagement")?.addEventListener("click",async()=>{const commands={};commandKeys.forEach(key=>commands[key]={name:mcGetById('[data-command-name="'+key+'"]')?.value||key});const status=mcGetById("ownerCommandManagementStatus");try{await api("/api/owner/settings",{method:"PATCH",body:JSON.stringify({commandManagement:commands})});if(status)status.textContent="Saved.";toast("Command names saved. Configure access in Feature Granting.");}catch(e){if(status)status.textContent=e.message;toast(e.message);}});
    document.querySelectorAll('[data-filter-delete]').forEach(b=>b.onclick=async()=>{try{await api('/api/filter-words/'+b.dataset.filterDelete,{method:'DELETE'});window.loadAdditionalStaffTools()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-grant-premium]').forEach(b=>b.onclick=async()=>{try{await api('/api/owner/premium-requests/'+b.dataset.grantPremium+'/grant',{method:'POST'});toast('Premium granted.');window.loadAdditionalStaffTools()}catch(e){toast(e.message)}});
document.querySelectorAll('[data-cancel-premium]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/premium/cancel',{method:'POST',body:JSON.stringify({userId:b.dataset.cancelPremium})});b.closest('.hub-row')?.remove();toast('Premium cancelled.');}catch(e){toast(e.message)}});
    window.refreshStaffDashboardNavigation?.();
    
  } catch (error) {
    const root=mcGetById("owner");
    if(root)root.innerHTML='<section class="card" role="alert"><h3>Owner tools could not load</h3><p class="error">'+esc(error.message||"Please try again.")+'</p><button type="button" class="mini primary" id="retryOwnerSpaceLoad">↻ Retry</button></section>';
    mcGetById("retryOwnerSpaceLoad")?.addEventListener("click",()=>window.loadAdditionalStaffTools());
    toast(error.message||"Could not load Owner tools.");
  }
};

window.ownerFeatureGrantsSpace = async function ownerFeatureGrantsSpace(){
  try{
    const d=await api('/api/owner/feature-grants');
    const labels={
      send_messages:'Send messages',private_messages:'Private messages',create_rooms:'Create rooms',edit_rooms:'Edit rooms',delete_rooms:'Delete rooms',join_rooms:'Join rooms',age_restriction_bypass:'Bypass age restrictions',delete_own_room:'Delete own room',news_posting:'Publish news',
      change_avatar:'Change own avatar',change_bio:'Edit own bio',profile_music:'Manage profile music',account_modifications:'Edit other accounts',profile_note:'Staff profile notes',emojis_stickers:'Use emojis and stickers',
      chat_file_upload:'Upload chat files',gif_sending:'Send GIFs',clear_history_button:'Clear personal history',view_online_users:'View online users',view_invisible_users:'View invisible users in People',
      manage_filter_words:'Manage all filter restrictions',manage_filter_reports:'Manage report restrictions (r:)',manage_filter_usernames:'Manage username restrictions (u:)',manage_filter_media:'Manage media restrictions (p:)',manage_filter_links:'Manage link restrictions (l:)',manage_filter_emails:'Manage registration email restrictions (e:)',premium_granting:'Grant Premium',manage_reports:'Manage reports',moderate_users:'Moderate users',
      bypass_filter_words:'Bypass filtered words',bypass_filter_media:'Bypass media restrictions',bypass_filter_reports:'Bypass report restrictions',bypass_filter_usernames:'Bypass username restrictions',bypass_filter_links:'Bypass link restrictions',bypass_filter_emails:'Bypass registration email restrictions',bypass_mute:'Bypass mute',change_password:'Change another user password',edit_email:'Edit another user email',
      manage_xp_level:'Manage XP and levels',invisible_mode:'Invisible mode',share_gold:'Share gold',share_diamonds:'Share Diamonds',delete_message:'Delete chat messages',view_ips:'View IP inspection',
      view_emails:'View account emails',manage_ranks:'Manage ranks',manage_settings:'Manage site settings',report_message:'Report messages',
      moderate_users:'Moderate users',clear_room:'Clear room messages',edit_message:'Edit own messages',pin_message:'Pin messages',save_message:'Save messages',
      react_message:'React to messages',use_youtube:'Share YouTube videos and YouTube Music',
      room_announcement:'Post room announcements',view_pinned:'View pinned messages',manage_filters:'Manage filtered words',delete_news:'Delete news',
      manage_staff_accounts:'Manage staff account details',staff_rank_assignment:'Assign staff ranks',party_mode:'Use Party Mode',wallet_reward:'Grant wallet rewards',manage_gold:'Manage user gold',manage_diamonds:'Manage user Diamonds',profile_like:'Like profiles',manage_news:'Manage news',
      command_punch:'Use the punch command',
      command_punchoff:'Use the punchoff command',
      command_turnoff:'Use the turnoff command',
      multiple_accounts:'Create multiple accounts'
    };
    const descriptions={
      send_messages:'Send text in public rooms.',private_messages:'Start and reply to private conversations.',create_rooms:'Create new chat rooms.',edit_rooms:'Change room details.',delete_rooms:'Delete rooms.',join_rooms:'Enter rooms.',age_restriction_bypass:'Access every age-restricted room regardless of account age. This does not bypass room moderation or private-room rules.',delete_own_room:'Delete rooms created by this account.',news_posting:'Publish site news.',
      change_avatar:'Change this account’s avatar.',change_bio:'Edit this account’s bio.',account_modifications:'Edit another user’s account details.',profile_note:'View or add staff notes.',emojis_stickers:'Send emojis and stickers.',
      chat_file_upload:'Attach files in chat.',gif_sending:'Send GIFs.',clear_history_button:'Clear personal chat history.',view_online_users:'View the online user list.',view_invisible_users:'See accounts using Invisible Mode in the People list.',party_mode:'Enable full-screen glow, sparkles and party sound in this browser.',wallet_reward:'Grant Gold or Diamond rewards to eligible accounts.',
      manage_filter_words:'Manage all filter restriction types.',manage_filter_reports:'Add or remove r: report restrictions.',manage_filter_usernames:'Add or remove u: username and display-name restrictions.',manage_filter_media:'Add or remove p: media word restrictions.',manage_filter_links:'Add or remove l: link restrictions.',manage_filter_emails:'Add or remove e: registration email restrictions.',premium_granting:'Grant Premium status.',manage_reports:'Review and resolve reports.',moderate_users:'Warn, mute, kick or ban users.',
      bypass_filter_words:'Bypass filtered-word restrictions.',bypass_filter_media:'Bypass p: media restrictions.',bypass_filter_reports:'Bypass r: report restrictions.',bypass_filter_usernames:'Bypass u: username and display-name restrictions.',bypass_filter_links:'Bypass l: link restrictions.',bypass_filter_emails:'Bypass e: registration email restrictions.',bypass_mute:'Bypass mute restrictions.',change_password:'Change another user’s password.',edit_email:'Edit another user’s email address.',
      manage_xp_level:'Change another user’s XP or level.',invisible_mode:'Use invisible presence mode.',share_gold:'Send gold to another user.',delete_message:'Delete chat messages.',
      view_ips:'Access IP inspection details.',view_emails:'View registered email addresses.',manage_ranks:'Change account ranks.',manage_settings:'Change site-wide settings.',
      report_message:'Submit reports about messages.',moderate_users:'Access moderation actions.',clear_room:'Clear room messages.',edit_message:'Edit messages you sent.',pin_message:'Pin chat messages.',
      save_message:'Save messages.',react_message:'React to messages.',use_youtube:'Share YouTube videos and YouTube Music.',
      room_announcement:'Post room announcements.',view_pinned:'View pinned messages.',manage_filters:'Manage filtered-word settings.',delete_news:'Delete published news.',
      manage_staff_accounts:'Edit staff account details.',staff_rank_assignment:'Assign eligible staff ranks.',manage_gold:'Adjust user gold.',manage_diamonds:'Adjust user Diamond balances.',profile_like:'Like user profiles.',
      account_register:'Register accounts',multiple_accounts:'Create additional accounts on a device linked to an account whose rank has this grant.',account_login:'Log in',account_settings:'Access account settings',change_own_password:'Change own password',change_own_email:'Change own email',manage_push_notifications:'Manage push notifications',
      search_users:'Search users',view_profiles:'View profiles',friend_requests:'Send and manage friend requests',manage_friends:'Manage friends',block_users:'Block users',nickname_users:'Set user nicknames',profile_frames:'Use profile frames',profile_backgrounds:'Use profile backgrounds',profile_colors:'Customize profile colors',profile_pronouns:'Set profile pronouns',profile_showcase:'Customize profile showcase',presence_modes:'Change presence mode',ghost_mode:'Use Ghost Mode',dead_mode:'Use Dead Mode',
      search_rooms:'Search rooms',leave_rooms:'Leave rooms',room_passwords:'Use room passwords',room_staff_list:'View room staff list',room_mute_users:'Mute users in rooms',room_kick_users:'Kick users from rooms',room_block_users:'Block users from rooms',
      reply_messages:'Reply to messages',quote_messages:'Quote messages',delete_own_messages:'Delete own messages',hide_messages:'Hide messages',mention_users:'Mention users',chat_unread_counts:'View chat unread counts',chat_attachments:'Send chat attachments',chat_image_upload:'Upload chat images',chat_video_upload:'Upload chat videos',chat_audio_upload:'Upload chat audio',chat_doodle_share:'Share doodles',chat_doodle_save:'Save doodles',chat_aurora_announcements:'Post Aurora announcements',dm_unread_counts:'View private-message unread counts',dm_previews:'View private-message previews',dm_reply:'Reply to private messages',dm_pin:'Pin private conversations',dm_mute:'Mute private conversations',dm_archive:'Archive private conversations',dm_nicknames:'Set private nicknames',dm_report:'Report private messages',inspect_private_messages:'Inspect private messages',manage_dm_reports:'Manage private-message reports',
      news_read:'Read news',news_comment:'Comment on news',news_react:'React to news',news_report:'Report news',news_pin:'Pin news',suggestions_submit:'Submit suggestions',suggestions_review:'Review suggestions',suggestions_set_status:'Set suggestion status',suggestions_notify_submitter:'Notify suggestion submitter',
      games_access:'Access games',doodle_studio_save:'Save Doodle Studio drawings',doodle_studio_share:'Share Doodle Studio drawings',gif_search:'Search GIF library',media_embeds:'Use media embeds',
      premium_access:'Access Premium features',vip_access:'Access VIP features',gold_wallet:'View gold wallet',gold_catalogue:'Browse gold catalogue',gold_purchase:'Purchase catalogue items',gold_equip:'Equip owned items',gold_transaction_history:'View gold transaction history',daily_rewards:'Claim daily rewards',premium_requests:'Submit Premium requests',grant_premium:'Grant Premium status',
      view_rules:'View site rules',submit_reports:'Submit reports',manage_reports:'Manage reports',report_assign:'Assign reports',report_resolve:'Resolve reports',edit_site_rules:'Edit site rules',leaderboard_access:'View leaderboards',saved_messages:'Access saved messages',advanced_search:'Use advanced search',staff_application_submit:'Submit staff applications',staff_application_review:'Review staff applications',delete_staff_applications:'Delete staff applications',view_staff_dashboard:'Access staff dashboard',staff_notifications:'Manage staff notifications',system_notifications:'Send system notifications',audit_log_access:'View audit logs',audit_log_delete:'Delete individual audit entries',audit_log_settings:'Manage audit log settings and clear logs',site_hard_refresh:'Use staff site refresh',
      inspect_ip_details:'Inspect IP details',inspect_similar_ips:'Inspect similar-IP insights',view_user_history:'View user history',manage_avatar:'Manage user avatars',delete_accounts:'Delete user accounts',manage_bans:'Ban and unban users',manage_mutes:'Mute and unmute users',manage_kicks:'Kick users',manage_warnings:'Warn users' ,manage_rank_feature_grants:'Manage rank-based feature grants',manage_owner_space:'Access Owner Space',manage_site_refresh:'Manage site refresh',manage_economy_settings:'Manage economy settings',manage_premium_settings:'Manage Premium settings',manage_notifications_settings:'Manage notification settings',manage_room_staff:'Manage room staff',manage_feature_granting:'Manage Feature Granting',
      audit_log_delete:'Delete individual audit log entries',
      command_rose:'Use the rose command',
      command_bread:'Use the bread command',
      command_brain:'Use the brain command',
      command_welcome:'Use the welcome command',
      command_ship:'Use the ship command',
      command_bank:'Use the bank command',
      command_convert:'Use the convert command',
      command_steal:'Use the steal command',
      command_punch:'Use the punch command',
      command_punchoff:'Use /punchoff to remove a user punch mute early.',
      command_turnoff:'Use /turnoff to restore a user chat orientation early.',
      command_roast:'Use the roast command',
      command_aura:'Use the aura command',
      command_anonymous:'Use the anonymous command',
      command_abrakadabra:'Use the Abrakadabra command',
      command_clear:'Use the clear command',
      doodle_studio:'Access Doodle Studio',
      pin_rooms:'Pin rooms',
      view_cleared_room_messages:'Inspect cleared room messages',
      message_effects:'Use message effects',
      report_message:'Report chat messages',
      translate_messages:'Translate messages',
      room_rank_assign:'Assign room ranks',
      room_moderate:'Moderate room members',
      room_delete_messages:'Delete room messages',
      room_edit_own:'Edit rooms you own',
      room_clear_own:'Clear messages in rooms you own',
      username_studio:'Use Username Studio',
      animated_name_stickers:'Use animated name stickers',
      fireworks_wish:'Send Fireworks Wishes',
      snow_effect:'Use snow effects',
      voice_note:'Send voice notes',
      media_access:'Access media features',
      bypass_room_lock:'Bypass room locks',
      view_system_center:'Access System Center',
      manage_community_features:'Manage community features',
      moderate_news_comments:'Moderate news comments',
      view_user_wallet:'View user wallets',
      manage_profile_photos:'Manage profile photos',
      bypass_media_filter:'Bypass media filters',
      bypass_slow_mode:'Bypass chat slow mode',
      manage_profile_borders:'Manage profile borders',
      manage_name_stickers:'Manage name stickers',
      manage_username_studio:'Manage Username Studio'
    };
    const categoryFor={
      send_messages:'Chat & media',emojis_stickers:'Chat & media',chat_file_upload:'Chat & media',gif_sending:'Chat & media',private_messages:'Chat & media',edit_message:'Chat & media',pin_message:'Chat & media',save_message:'Chat & media',react_message:'Chat & media',use_youtube:'Chat & media',
      create_rooms:'Rooms',edit_rooms:'Rooms',delete_rooms:'Rooms',join_rooms:'Rooms',age_restriction_bypass:'Rooms',delete_own_room:'Rooms',clear_room:'Rooms',room_announcement:'Rooms',view_pinned:'Rooms',profile_like:'Social & community',share_gold:'Gold & rewards',share_diamonds:'Gold & rewards',
      news_posting:'News & content',manage_news:'News & content',delete_news:'News & content',
      change_avatar:'Accounts & profiles',change_bio:'Accounts & profiles',profile_music:'Accounts & profiles',account_modifications:'Accounts & profiles',change_password:'Accounts & profiles',edit_email:'Accounts & profiles',profile_note:'Accounts & profiles',view_emails:'Accounts & profiles',
      view_online_users:'Staff & moderation',view_invisible_users:'Staff & moderation',party_mode:'Chat & media',wallet_reward:'Gold & rewards',manage_filter_words:'Staff & moderation',manage_filter_reports:'Staff & moderation',manage_filter_usernames:'Staff & moderation',manage_filter_media:'Staff & moderation',manage_filter_links:'Staff & moderation',manage_filter_emails:'Staff & moderation',manage_filters:'Staff & moderation',premium_granting:'Staff & moderation',manage_reports:'Staff & moderation',moderate_users:'Staff & moderation',moderate_users:'Staff & moderation',bypass_filter_words:'Staff & moderation',bypass_mute:'Staff & moderation',delete_message:'Staff & moderation',view_ips:'Staff & moderation',manage_staff_accounts:'Staff & moderation',staff_rank_assignment:'Staff & moderation',invisible_mode:'Staff & moderation',
      manage_xp_level:'Owner tools',manage_ranks:'Owner tools',manage_settings:'Owner tools',audit_log_delete:'Staff & moderation',manage_gold:'Owner tools',manage_diamonds:'Owner tools',clear_history_button:'Owner tools',
       account_register:'Accounts & profiles',multiple_accounts:'Accounts & profiles',account_login:'Accounts & profiles',account_settings:'Accounts & profiles',change_own_password:'Accounts & profiles',change_own_email:'Accounts & profiles',manage_push_notifications:'Notifications',search_users:'Social & community',view_profiles:'Social & community',friend_requests:'Social & community',manage_friends:'Social & community',block_users:'Social & community',nickname_users:'Social & community',profile_frames:'Accounts & profiles',profile_backgrounds:'Accounts & profiles',profile_colors:'Accounts & profiles',profile_pronouns:'Accounts & profiles',profile_showcase:'Accounts & profiles',presence_modes:'Accounts & profiles',ghost_mode:'Accounts & profiles',dead_mode:'Accounts & profiles',
       search_rooms:'Rooms',leave_rooms:'Rooms',room_passwords:'Rooms',room_staff_list:'Rooms',room_mute_users:'Room staff & moderation',room_kick_users:'Room staff & moderation',room_block_users:'Room staff & moderation',reply_messages:'Chat & media',quote_messages:'Chat & media',delete_own_messages:'Chat & media',hide_messages:'Chat & media',mention_users:'Chat & media',chat_unread_counts:'Chat & media',chat_attachments:'Chat & media',chat_image_upload:'Chat & media',chat_video_upload:'Chat & media',chat_audio_upload:'Chat & media',chat_doodle_share:'Games & media',chat_doodle_save:'Games & media',chat_aurora_announcements:'Rooms',dm_unread_counts:'Private messages',dm_previews:'Private messages',dm_reply:'Private messages',dm_pin:'Private messages',dm_mute:'Private messages',dm_archive:'Private messages',dm_nicknames:'Private messages',dm_report:'Private messages',inspect_private_messages:'Private messages',manage_dm_reports:'Private messages',
       news_read:'News & content',news_comment:'News & content',news_react:'News & content',news_report:'News & content',news_pin:'News & content',suggestions_submit:'Suggestions & community',suggestions_review:'Suggestions & community',suggestions_set_status:'Suggestions & community',suggestions_notify_submitter:'Suggestions & community',
       games_access:'Games & media',doodle_studio_save:'Games & media',doodle_studio_share:'Games & media',gif_search:'Games & media',media_embeds:'Games & media',premium_access:'Gold & rewards',vip_access:'Gold & rewards',gold_wallet:'Gold & rewards',gold_catalogue:'Gold & rewards',gold_purchase:'Gold & rewards',gold_equip:'Gold & rewards',gold_transaction_history:'Gold & rewards',daily_rewards:'Gold & rewards',premium_requests:'Gold & rewards',grant_premium:'Staff & moderation',view_rules:'Safety & reports',submit_reports:'Safety & reports',manage_reports:'Safety & reports',report_assign:'Safety & reports',report_resolve:'Safety & reports',edit_site_rules:'Safety & reports',leaderboard_access:'Social & community',saved_messages:'Chat & media',advanced_search:'Social & community',staff_application_submit:'Staff & moderation',staff_application_review:'Staff & moderation',delete_staff_applications:'Staff & moderation',view_staff_dashboard:'Staff & moderation',staff_notifications:'Notifications',system_notifications:'Notifications',audit_log_access:'Staff & moderation',audit_log_delete:'Owner tools',audit_log_settings:'Owner tools',site_hard_refresh:'Staff & moderation',
       inspect_ip_details:'Security & privacy',inspect_similar_ips:'Security & privacy',view_user_history:'Security & privacy',manage_avatar:'Accounts & profiles',delete_accounts:'Owner tools',manage_bans:'Staff & moderation',manage_mutes:'Staff & moderation',manage_kicks:'Staff & moderation',manage_warnings:'Staff & moderation',manage_rank_feature_grants:'Owner tools',manage_owner_space:'Owner tools',manage_site_refresh:'Owner tools',manage_economy_settings:'Owner tools',manage_premium_settings:'Owner tools',manage_notifications_settings:'Owner tools',manage_room_staff:'Owner tools',manage_feature_granting:'Owner tools',
      command_rose:'Chat & media',
      command_bread:'Chat & media',
      command_brain:'Chat & media',
      command_welcome:'Chat & media',
      command_punch:'Chat & media',
      command_punchoff:'Staff & moderation',
      command_turnoff:'Staff & moderation',
      command_ship:'Chat & media',
      command_bank:'Chat & media',
      command_convert:'Chat & media',
      command_steal:'Chat & media',
      command_roast:'Chat & media',
      command_aura:'Chat & media',
      command_anonymous:'Chat & media',
      command_abrakadabra:'Chat & media',
      command_clear:'Chat & media',
      doodle_studio:'Chat & media',
      pin_rooms:'Rooms',
      view_cleared_room_messages:'Staff & moderation',
      message_effects:'Chat & media',
      report_message:'Staff & moderation',
      translate_messages:'Chat & media',
      room_rank_assign:'Rooms',
      room_moderate:'Rooms',
      room_delete_messages:'Rooms',
      room_edit_own:'Rooms',
      room_clear_own:'Rooms',
      username_studio:'Chat & media',
      animated_name_stickers:'Chat & media',
      fireworks_wish:'Chat & media',
      snow_effect:'Chat & media',
      voice_note:'Chat & media',
      media_access:'Chat & media',
      bypass_room_lock:'Rooms',
      view_system_center:'Staff & moderation',
      manage_community_features:'Owner tools',
      moderate_news_comments:'Staff & moderation',
      view_user_wallet:'Gold & rewards',
      manage_profile_photos:'Accounts & profiles',
      bypass_media_filter:'Staff & moderation',
      bypass_slow_mode:'Staff & moderation',
      manage_profile_borders:'Accounts & profiles',
      manage_name_stickers:'Accounts & profiles',
      manage_username_studio:'Accounts & profiles'
    };
    const ranks=d.ranks||['MEMBER','VIP','VERIFIED','PREMIUM','EMERALD','MOD','ADMIN','SUPER_ADMIN','ELITE','GUARDIAN','COOWNER','OWNER','DEVELOPER'];
    const rankLabels={MEMBER:'User',VIP:'VIP',VERIFIED:'Verified',PREMIUM:'Premium',EMERALD:'Emerald',MOD:'Mod',ADMIN:'Admin',SUPER_ADMIN:'Super Admin',ELITE:'Elite',GUARDIAN:'Guardian',COOWNER:'CoOwner',OWNER:'Owner',DEVELOPER:'Developer'};
    const keys=Object.keys(d.features||{}), categories={};
    keys.forEach(key=>{const category=categoryFor[key]||'Other site features';if(!categories[category])categories[category]=[];categories[category].push(key);});
    function renderRow(key){
      const allowed=d.grants?.[key]||[];
      const selectedRank=ranks.find(rank=>allowed.includes(rank))||'OFF';
      const name=labels[key]||key.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
      const description=descriptions[key]||'';
      return '<div class="feature-grant-row" data-feature-row="'+esc(key)+'" data-feature-search="'+esc((name+' '+key+' '+description).toLowerCase())+'"><b class="feature-grant-name">'+esc(name)+'</b><select class="feature-grant-rank-select" data-grant-rank="'+esc(key)+'" aria-label="Minimum rank for '+esc(name)+'"><option value="OFF" '+(selectedRank==='OFF'?'selected':'')+'>Disabled</option>'+ranks.map(rank=>'<option value="'+esc(rank)+'" '+(selectedRank===rank?'selected':'')+'>'+esc(rankLabels[rank]||rank)+'</option>').join('')+'</select></div>';
    }
    const grouped=Object.entries(categories).map(([name,items])=>'<details class="grant-category" '+(name==='Chat & media'?'open':'')+'><summary>'+esc(name)+' <span class="muted">('+items.length+')</span></summary>'+items.map(renderRow).join('')+'</details>').join('');
    modal('<div class="feature-grant-modal feature-grant-simple"><h2>🧩 Feature Access</h2><p class="muted">Choose the minimum rank required for each feature. All higher ranks automatically receive access.</p><label class="feature-grant-search-label">🔎 Find a feature<input id="featureGrantSearch" type="search" placeholder="Search messages, rooms, gold, reports…"></label><div class="feature-grant-summary">'+keys.length+' feature controls · Changes are saved together</div><div id="featureGrantCategories">'+(grouped||'<p class="muted">No feature controls are available.</p>')+'</div><div class="toolbar feature-grant-footer"><button class="primary" id="saveAllFeatureGrants">Save all changes</button><button class="mini" id="closeFeatureGrants">Close</button></div><p class="muted feature-grant-note">The selected minimum rank controls access across all accounts.</p></div>');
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
        const grants={};keys.forEach(key=>{grants[key]=document.querySelector('[data-grant-rank="'+key+'"]')?.value||'OFF';});
        const saved=await api('/api/owner/feature-grants',{method:'PUT',body:JSON.stringify({grants})});
        state.featureGrants=saved?.grants||grants;
        applyFeatureVisibility();
        const staffView=mcGetById('staff')?.closest('.view');
        if(staffView&&!staffView.classList.contains('hidden')&&typeof window.loadStaffSpace==='function')await window.loadStaffSpace();
        toast('All feature access settings saved.');await ownerFeatureGrants();
      }catch(error){toast(error.message||'Could not save feature access.');button.disabled=false;button.textContent='Save all changes';}
    });
  }catch(error){toast(error.message||'Could not load feature access.');}
}

