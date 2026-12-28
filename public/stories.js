/* Mal Chat Stories: compact, in-flow panels backed by the existing MC Moments API. */
(function(){
"use strict";
var stories=[],activeGroup=null,activeIndex=0,storyTimer=null,storyType="text",busy=false,previewObjectUrl=null,storyPaused=false;
var $=function(id){return document.getElementById(id);};
var mutedKey=function(){return "mc_story_muted_"+String(state.user&&state.user.id||"guest");};
var mutedIds=function(){try{return new Set(JSON.parse(localStorage.getItem(mutedKey())||"[]").map(String));}catch(e){return new Set();}};
var styleText=".mc-stories-shelf{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--border,rgba(128,128,128,.18));overflow-x:auto}.mc-stories-shelf.mc-stories-collapsed{display:none!important}#topStories{font-size:19px;line-height:1}#topStories[aria-expanded=false]{opacity:.7}.mc-stories-heading{font-size:12px;font-weight:700;white-space:nowrap}.mc-stories-list{display:flex;gap:10px;flex:1;overflow-x:auto;scrollbar-width:none}.mc-story-item{flex:0 0 54px;width:54px;border:0;background:transparent;color:inherit;padding:0;display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer}.mc-story-ring{width:45px;height:45px;padding:2px;border:2px solid var(--accent,#a855f7);border-radius:50%;display:grid;place-items:center}.mc-story-ring.seen{border-color:var(--muted,#888);opacity:.75}.mc-story-avatar{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--panel-soft,rgba(128,128,128,.12))}.mc-story-avatar img{width:100%;height:100%;object-fit:cover}.mc-story-label{font-size:10px;max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mc-stories-panel{display:none;flex-direction:column;gap:3px;padding:5px;margin:0 10px 5px;border:1px solid var(--border,rgba(128,128,128,.2));border-radius:12px;background:var(--panel,var(--card,transparent));color:var(--text,inherit);max-height:none;overflow:visible;position:relative;z-index:2}.mc-stories-shelf.mc-story-viewing{display:none!important}.mc-story-viewer{display:flex;flex-direction:column;gap:3px;width:100%;min-width:0}.mc-story-viewer .mc-stories-head{min-height:30px}.mc-story-viewer .mc-stories-head>span:first-child{display:flex;align-items:center;gap:6px;min-width:0}.mc-story-viewer .mc-stories-head img{display:block;width:30px;height:30px;max-width:30px;max-height:30px;object-fit:cover;border-radius:50%;flex:0 0 30px}.mc-story-viewer .mc-story-media{height:150px;min-height:0}.mc-story-viewer .mc-story-text{font-size:14px;padding:5px}.mc-story-viewer .mc-story-foot,.mc-story-viewer .mc-stories-actions{gap:3px}.mc-story-viewer .mc-story-btn{padding:4px 6px}.mc-stories-panel.is-open{display:flex}.mc-stories-panel.mc-story-maximized{max-height:min(84dvh,820px);min-height:0;overflow:auto;position:relative;z-index:2}.mc-stories-panel.mc-story-maximized .mc-story-viewer{min-height:0}.mc-stories-panel.mc-story-maximized .mc-story-media{height:clamp(360px,68dvh,740px);min-height:0;flex:1 1 auto;background:#000}.mc-stories-panel.mc-story-maximized .mc-story-media video,.mc-stories-panel.mc-story-maximized .mc-story-media img{width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;object-position:center}.mc-stories-panel.mc-story-maximized .mc-story-media img,.mc-stories-panel.mc-story-maximized .mc-story-media video{object-fit:contain}.mc-stories-panel.mc-stories-create img,.mc-stories-panel.mc-stories-create video{display:none!important}.mc-stories-panel.mc-stories-create #mcStoryMediaPreview img,.mc-stories-panel.mc-stories-create #mcStoryMediaPreview video{display:block!important}.mc-stories-head,.mc-stories-actions,.mc-story-foot{display:flex;align-items:center;justify-content:space-between;gap:8px}.mc-stories-head{font-size:13px;font-weight:700}.mc-stories-panel button{cursor:pointer}.mc-stories-close,.mc-stories-more{border:0;background:transparent;color:inherit;font-size:19px;padding:2px 6px}.mc-story-types{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}.mc-story-type,.mc-story-btn{border:1px solid var(--border,rgba(128,128,128,.2));border-radius:9px;padding:8px;background:var(--panel-soft,rgba(128,128,128,.1));color:inherit;font-size:12px}.mc-story-type.active{border-color:var(--accent,#a855f7)}.mc-story-btn.primary{background:var(--accent,#8754ce);color:white}.mc-stories-panel textarea,.mc-stories-panel input[type=text]{width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--border,rgba(128,128,128,.2));border-radius:9px;background:var(--panel-soft,transparent);color:inherit;font:inherit;font-size:13px}.mc-stories-panel textarea{min-height:58px;resize:vertical}.mc-story-media{width:100%;height:clamp(150px,32vh,280px);min-height:0;flex:0 0 auto;box-sizing:border-box;border-radius:9px;display:grid;place-items:center;overflow:hidden;background:#000}.mc-story-media img,.mc-story-media video{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;object-position:center}.mc-story-text{width:100%;height:100%;min-height:0;display:grid;place-items:center;padding:12px;box-sizing:border-box;border-radius:9px;color:white;text-align:center;font-size:18px;font-weight:700;overflow-wrap:anywhere;white-space:pre-wrap}.mc-story-progress-track{display:flex;align-items:center;gap:4px;width:100%;height:3px;flex:0 0 3px}.mc-story-progress{display:block;flex:1 1 0;min-width:0;height:3px;background:var(--panel-soft,rgba(128,128,128,.25));border-radius:5px;overflow:hidden}.mc-story-progress i{display:block;height:100%;width:0;background:var(--accent,#a855f7);animation:mcStoryProgress 5s linear forwards}.mc-story-progress-track.is-paused i{animation-play-state:paused}.mc-story-mute{border:0;background:transparent;color:inherit;font-size:17px;line-height:1;padding:5px 7px;border-radius:7px;cursor:pointer}@keyframes mcStoryProgress{to{width:100%}}.mc-story-menu{display:flex;flex-wrap:wrap;gap:6px;padding:7px;background:var(--panel-soft,rgba(128,128,128,.1));border-radius:9px}.mc-story-muted{font-size:11px;color:var(--muted,#888)}@media(max-width:600px){.mc-stories-shelf{padding:7px 8px}.mc-stories-panel{margin:0 6px 5px;padding:4px}.mc-story-viewer .mc-story-media{height:150px}.mc-story-viewer .mc-story-text{font-size:13px}}";
function escHtml(v){return esc(String(v==null?"":v));}
function ensure(){
 var card=document.querySelector("#viewRooms #chatWrap .chat-card"),messages=$("messages");
 if(!card||!messages)return false;
 if(!$("mcStoriesShelf")){var shelf=document.createElement("section");shelf.id="mcStoriesShelf";shelf.className="mc-stories-shelf";shelf.innerHTML='<b class="mc-stories-heading">Stories</b><div class="mc-stories-list" id="mcStoriesList"></div>';card.insertBefore(shelf,messages);}
 if(!$("mcStoriesPanel")){var panel=document.createElement("section");panel.id="mcStoriesPanel";panel.className="mc-stories-panel";$("mcStoriesShelf").insertAdjacentElement("afterend",panel);}
 var toggle=$("topStories");
 if(toggle&&!toggle.dataset.mcStoriesBound){toggle.dataset.mcStoriesBound="1";toggle.addEventListener("click",function(){
  var shelf=$("mcStoriesShelf"),collapsed=shelf.classList.toggle("mc-stories-collapsed");
  toggle.setAttribute("aria-expanded",collapsed?"false":"true");
  toggle.title=collapsed?"Show Stories":"Hide Stories";
  if(collapsed)closePanel();
 });}
 return true;
}
function closePanel(){if(storyTimer)clearInterval(storyTimer);storyTimer=null;storyPaused=false;activeGroup=null;var shelf=$("mcStoriesShelf");if(shelf)shelf.classList.remove("mc-story-viewing");var p=$("mcStoriesPanel");if(p){p.classList.remove("is-open","mc-story-maximized");p.innerHTML="";}}
function panel(html){if(!ensure())return;var p=$("mcStoriesPanel");p.classList.remove("mc-stories-create");p.innerHTML=html;p.classList.add("is-open");}
function hasGrant(key){return typeof window.hasFeatureGrant==="function"&&window.hasFeatureGrant(key);}
function storyAccess(){var manage=hasGrant("manage_stories");return {view:hasGrant("story_view")||manage,post:hasGrant("story_post"),manage:manage};}
function syncStoryAccess(){
 var access=storyAccess(),toggle=$("topStories"),shelf=$("mcStoriesShelf"),panel=$("mcStoriesPanel");
 if(toggle)toggle.classList.toggle("hidden",!access.view&&!access.post);
 if(shelf){
  var chatVisible=!!$("chatWrap")&&!$("chatWrap").classList.contains("hidden");
  shelf.classList.toggle("hidden",(!access.view&&!access.post)||!chatVisible);
 }
 if(!access.view&&!access.post&&panel)closePanel();
}
function avatar(u){var src=String(u.avatar||"");return src?'<img src="'+escHtml(src)+'" alt="">':escHtml(String(u.displayName||u.username||"?").slice(0,1).toUpperCase());}
function renderShelf(){
 if(!ensure())return;var list=$("mcStoriesList"),muted=mutedIds(),visible=stories.filter(function(g){return !muted.has(String(g.user.id));});
 var access=storyAccess(),mine=visible.find(function(g){return String(g.user.id)===String(state.user.id);}),others=visible.filter(function(g){return String(g.user.id)!==String(state.user.id);});
 list.innerHTML=(access.post?'<button class="mc-story-item" data-story-add><span class="mc-story-ring"><span class="mc-story-avatar">＋</span></span><span class="mc-story-label">My story</span></button>':'')+
 (access.view&&mine?'<button class="mc-story-item" data-story-user="'+escHtml(mine.user.id)+'"><span class="mc-story-ring"><span class="mc-story-avatar">'+avatar(mine.user)+'</span></span><span class="mc-story-label">My story</span></button>':'')+
 (access.view?(others.map(function(g){var seen=g.moments.every(function(m){return m.seenByMe;});return '<button class="mc-story-item" data-story-user="'+escHtml(g.user.id)+'"><span class="mc-story-ring '+(seen?'seen':'')+'"><span class="mc-story-avatar">'+avatar(g.user)+'</span></span><span class="mc-story-label">'+escHtml(g.user.displayName||g.user.username)+'</span></button>';}).join("")+
 (stories.some(function(g){return muted.has(String(g.user.id));})?'<button class="mc-story-item" data-story-muted><span class="mc-story-ring seen"><span class="mc-story-avatar">⋯</span></span><span class="mc-story-label">Muted</span></button>':'')):"");
 list.querySelector("[data-story-add]")?.addEventListener("click",showCreate);
 list.querySelector("[data-story-muted]")?.addEventListener("click",showMuted);
 list.querySelectorAll("[data-story-user]").forEach(function(b){b.onclick=function(){var g=visible.find(function(x){return String(x.user.id)===String(b.dataset.storyUser);});if(g)showViewer(g,0);};});
}
function showMuted(){
 var muted=mutedIds(),items=stories.filter(function(g){return muted.has(String(g.user.id));});
 panel('<div class="mc-stories-head"><span>Muted stories</span><button class="mc-stories-close" id="mcMutedClose">×</button></div>'+
 (items.map(function(g){return '<div class="mc-stories-actions"><span>'+escHtml(g.user.displayName||g.user.username)+'</span><button class="mc-story-btn" data-story-unmute="'+escHtml(g.user.id)+'">Unmute</button></div>';}).join("")||'<span class="mc-story-muted">No muted stories.</span>'));
 $("mcMutedClose").onclick=closePanel;
 $("mcStoriesPanel").querySelectorAll("[data-story-unmute]").forEach(function(b){b.onclick=function(){var ids=mutedIds();ids.delete(String(b.dataset.storyUnmute));localStorage.setItem(mutedKey(),JSON.stringify(Array.from(ids)));renderShelf();showMuted();};});
}
async function refresh(){
 if(!state.user||busy||!ensure())return;busy=true;syncStoryAccess();
 try{
  var access=storyAccess();stories=access.view?(function(){return stories;})():[];
  if(access.view){var data=await api("/api/moments");stories=Array.isArray(data.stories)?data.stories:[];stories.forEach(function(g){g.moments.forEach(function(m){m.seenByMe=String(g.user.id)!==String(state.user.id)&&!!m.seenByMe;});});}
  renderShelf();syncStoryAccess();
 }catch(e){if(e.status===403){stories=[];renderShelf();}else console.warn("Stories refresh failed",e);}
 finally{busy=false;}
}
function showCreate(){if(!storyAccess().post)return toast("Posting Stories has not been granted to your rank.");storyType="text";renderCreate();}
function renderCreate(){
 if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null;}
 var buttons=["text","photo","video"].map(function(t){return '<button class="mc-story-type '+(storyType===t?'active':'')+'" data-story-type="'+t+'">'+({text:"Aa · Text",photo:"▧ · Photo",video:"▶ · Video"}[t])+'</button>';}).join("");
 var editor=storyType==="text"?'<textarea id="mcStoryText" maxlength="1000" placeholder="What’s on your mind?"></textarea><div class="mc-story-text" id="mcStoryTextPreview" style="background:#49315f">Your text preview</div>':
 '<label class="mc-story-btn" style="display:block;text-align:center">Choose '+storyType+'<input id="mcStoryFile" type="file" accept="'+(storyType==="photo"?"image/*":"video/*")+'" hidden></label><div class="mc-story-media" id="mcStoryMediaPreview"><span class="mc-story-muted">Your '+storyType+' preview</span></div><input id="mcStoryCaption" type="text" maxlength="400" placeholder="Add a caption...">';
 panel('<div class="mc-stories-head"><span>Create Story · 24 hours</span><button class="mc-stories-close" id="mcStoryClose">×</button></div><div class="mc-story-types">'+buttons+'</div>'+editor+'<div class="mc-stories-actions"><span class="mc-story-muted">Visibility: Friends</span><button class="mc-story-btn primary" id="mcStoryPublish">Share Story</button></div>');
 $("mcStoriesPanel").classList.add("mc-stories-create");$("mcStoryClose").onclick=closePanel;$("mcStoriesPanel").querySelectorAll("[data-story-type]").forEach(function(b){b.onclick=function(){storyType=b.dataset.storyType;renderCreate();};});
 $("mcStoryText")?.addEventListener("input",function(e){$("mcStoryTextPreview").textContent=e.target.value||"Your text preview";});
 $("mcStoryFile")?.addEventListener("change",function(e){var f=e.target.files&&e.target.files[0],host=$("mcStoryMediaPreview");if(!f)return;if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=URL.createObjectURL(f);host.replaceChildren();var media=document.createElement(storyType==="photo"?"img":"video");media.src=previewObjectUrl;if(storyType==="photo"){media.alt="Selected photo preview";}else{media.controls=true;media.playsInline=true;}host.appendChild(media);});
 $("mcStoryPublish").onclick=publish;
}
async function publish(){
 var btn=$("mcStoryPublish"),form=new FormData();form.set("type",storyType);
 if(storyType==="text")form.set("textContent",$("mcStoryText").value);
 else{var file=$("mcStoryFile").files[0];if(!file)return toast("Choose a "+storyType+" first.");form.set("file",file);form.set("caption",$("mcStoryCaption").value||"");}
 btn.disabled=true;btn.textContent="Sharing…";
 try{await api("/api/moments",{method:"POST",body:form,uploadProgress:true});closePanel();await refresh();toast("Your story has been shared.");}
 catch(e){toast(e.message||"Could not share story.");btn.disabled=false;btn.textContent="Share Story";}
}
function showViewer(group,index){if(storyTimer)clearInterval(storyTimer);var shelf=$("mcStoriesShelf");if(shelf)shelf.classList.add("mc-story-viewing");activeGroup=group;activeIndex=index;renderViewer();}
function moment(){return activeGroup&&activeGroup.moments[activeIndex];}
function renderViewer(){
 var m=moment(),owner=activeGroup&&activeGroup.user;if(!m||!owner)return closePanel();
 var mine=String(owner.id)===String(state.user.id);storyPaused=false;var progress='<div class="mc-story-progress-track">'+activeGroup.moments.map(function(x,i){return '<span class="mc-story-progress" data-story-progress="'+i+'"><i style="'+(i<activeIndex?'width:100%;animation:none':(i===activeIndex&&m.type==="video"?'width:0%;animation:none':''))+'"></i></span>';}).join("")+'</div>';
 var media=m.type==="text"?'<div class="mc-story-text" style="background:#49315f">'+escHtml(m.textContent||m.caption)+'</div>':(m.type==="video"?'<video src="'+escHtml(m.mediaUrl)+'" autoplay muted playsinline webkit-playsinline preload="auto" aria-label="Story video"></video>':'<img src="'+escHtml(m.mediaUrl)+'" alt="Story">');
 panel('<div class="mc-story-viewer">'+progress+'<div class="mc-stories-head"><span>'+avatar(owner)+' '+escHtml(owner.displayName||owner.username)+'</span><span style="display:flex;align-items:center;gap:3px">'+(m.type==="video"?'<button type="button" class="mc-story-mute" id="mcStoryMuteToggle" aria-label="Unmute video" title="Unmute video">🔇</button>':'')+'<button type="button" class="mc-stories-more" id="mcStoryMore" aria-label="Story options" aria-expanded="false">⋯</button><button class="mc-stories-close" id="mcStoryClose">×</button></span></div><div class="mc-story-media">'+media+'</div>'+(m.caption?'<div>'+escHtml(m.caption)+'</div>':'')+'<div class="mc-story-foot"><button class="mc-story-btn" id="mcStoryPrev">‹</button><span class="mc-story-muted">Story '+(activeIndex+1)+' of '+activeGroup.moments.length+'</span><button class="mc-story-btn" id="mcStoryNext">›</button></div>'+(mine?'<div class="mc-stories-actions"><button class="mc-story-btn" id="mcStoryViews">Viewers · '+Number(m.viewsCount||0)+'</button><span style="display:flex;gap:6px;align-items:center"><button class="mc-story-btn" id="mcStoryMaximize" aria-pressed="false">Maximize</button><button class="mc-story-btn" id="mcStoryDelete">Delete</button></span></div>':'<div class="mc-stories-actions"><input type="text" id="mcStoryReply" maxlength="1000" placeholder="Reply to story..."><button class="mc-story-btn primary" id="mcStorySend">Send</button></div>')+'<div id="mcStorySubpanel"></div></div>');
 $("mcStoryClose").onclick=closePanel;$("mcStoryPrev").onclick=function(){move(-1);};$("mcStoryNext").onclick=function(){move(1);};$("mcStoryMore").onclick=function(e){e.preventDefault();e.stopPropagation();options();};var storyMedia=$("mcStoriesPanel").querySelector(".mc-story-media"),storyVideo=storyMedia&&storyMedia.querySelector("video"),progressTrack=$("mcStoriesPanel").querySelector(".mc-story-progress-track");function toggleStoryPlayback(){storyPaused=!storyPaused;if(progressTrack)progressTrack.classList.toggle("is-paused",storyPaused);if(storyVideo){if(storyPaused)storyVideo.pause();else{var play=storyVideo.play();if(play&&play.catch)play.catch(function(){});}}}if(storyMedia){storyMedia.addEventListener("click",function(e){if(e.target&&e.target.closest&&e.target.closest("#mcStoryMuteToggle"))return;toggleStoryPlayback();});}if(storyVideo){storyVideo.addEventListener("timeupdate",function(){var seg=$("mcStoriesPanel").querySelector('[data-story-progress="'+activeIndex+'"] i');if(seg&&Number.isFinite(storyVideo.duration)&&storyVideo.duration>0)seg.style.width=Math.max(0,Math.min(100,storyVideo.currentTime/storyVideo.duration*100))+"%";});storyVideo.addEventListener("ended",function(){if(activeGroup&&activeIndex<activeGroup.moments.length-1)move(1);});var muteButton=$("mcStoryMuteToggle");if(muteButton){muteButton.onclick=function(e){e.preventDefault();e.stopPropagation();storyVideo.muted=!storyVideo.muted;muteButton.textContent=storyVideo.muted?"🔇":"🔊";muteButton.setAttribute("aria-label",storyVideo.muted?"Unmute video":"Mute video");muteButton.title=storyVideo.muted?"Unmute video":"Mute video";};}var startVideo=storyVideo.play();if(startVideo&&startVideo.catch)startVideo.catch(function(){});}
 $("mcStoryViews")?.addEventListener("click",viewers);$("mcStoryDelete")?.addEventListener("click",removeStory);$("mcStoryMaximize")?.addEventListener("click",function(){var p=$("mcStoriesPanel"),b=$("mcStoryMaximize");if(!p||!b)return;var expanded=p.classList.toggle("mc-story-maximized");b.textContent=expanded?"Minimize":"Maximize";b.setAttribute("aria-pressed",expanded?"true":"false");});$("mcStorySend")?.addEventListener("click",reply);
 api("/api/moments/"+encodeURIComponent(m.id)+"/view",{method:"POST",body:"{}"}).catch(function(){});
 if(storyTimer)clearInterval(storyTimer);if(m.type!=="video"&&activeIndex<activeGroup.moments.length-1){var sec=5;storyTimer=setInterval(function(){if(storyPaused)return;sec--;if(sec<=0)move(1);},1000);}
}
function move(n){if(storyTimer)clearInterval(storyTimer);var next=activeIndex+n;if(next<0)return;if(next>=activeGroup.moments.length)return closePanel();activeIndex=next;renderViewer();}
function options(){
 var mine=String(activeGroup.user.id)===String(state.user.id),host=$("mcStorySubpanel"),trigger=$("mcStoryMore");
 if(!host||!trigger)return;
 if(host.dataset.menuOpen==="1"){host.replaceChildren();host.dataset.menuOpen="0";trigger.setAttribute("aria-expanded","false");return;}
 var canManage=storyAccess().manage;
 host.innerHTML=mine?'<div class="mc-story-menu"><button type="button" class="mc-story-btn" id="mcStoryMenuViews">Viewers list</button><button type="button" class="mc-story-btn" id="mcStoryMenuDelete">Delete story</button></div>':'<div class="mc-story-menu"><button type="button" class="mc-story-btn" id="mcStoryMute">Mute stories</button>'+(canManage?'<button type="button" class="mc-story-btn" id="mcStoryMenuDelete">Delete story</button>':'<button type="button" class="mc-story-btn" id="mcStoryReport">Report story</button>')+'</div>';
 host.dataset.menuOpen="1";trigger.setAttribute("aria-expanded","true");
 $("mcStoryMenuViews")?.addEventListener("click",viewers);$("mcStoryMenuDelete")?.addEventListener("click",removeStory);
 $("mcStoryMute")?.addEventListener("click",function(){var ids=mutedIds();ids.add(String(activeGroup.user.id));localStorage.setItem(mutedKey(),JSON.stringify(Array.from(ids)));closePanel();renderShelf();toast("Stories muted on this device.");});
 $("mcStoryReport")?.addEventListener("click",report);
}
async function viewers(){var host=$("mcStorySubpanel"),m=moment();if(!host||!m)return;try{var d=await api("/api/moments/"+encodeURIComponent(m.id)+"/views");host.innerHTML='<div class="mc-story-menu"><b>Viewed by</b>'+(d.views||[]).map(function(v){return '<div style="width:100%;font-size:12px">'+escHtml(v.displayName||v.username)+' · '+escHtml(new Date(v.viewedAt).toLocaleString())+'</div>';}).join("")+'</div>';}catch(e){host.innerHTML='<div class="mc-story-menu"><b>Viewers could not be loaded</b><span class="mc-story-muted">'+escHtml(e.message||"Please try again.")+'</span><button type="button" class="mc-story-btn" id="mcStoryRetryViews">Retry</button></div>';$("mcStoryRetryViews")?.addEventListener("click",viewers);}}
async function removeStory(){var m=moment(),isMine=String(activeGroup.user.id)===String(state.user.id);if(!isMine&&!storyAccess().manage)return toast("Manage Stories has not been granted to your rank.");if(!confirm((isMine?"Delete your story?":"Delete this member's story?")+" This cannot be undone."))return;try{await api("/api/moments/"+encodeURIComponent(m.id),{method:"DELETE"});closePanel();await refresh();toast("Story deleted.");}catch(e){toast(e.message||"Could not delete story.");}}
function report(){
 var m=moment(),owner=activeGroup.user;
 panel('<div class="mc-stories-head"><span>Report Story</span><button class="mc-stories-close" id="mcReportClose">×</button></div>'+
 '<div class="mc-story-muted">Reporting story by '+escHtml(owner.displayName||owner.username)+'</div>'+
 '<select id="mcStoryReportReason"><option>Inappropriate content</option><option>Harassment or bullying</option><option>Hate speech</option><option>Violence or dangerous content</option><option>Spam or scam</option><option>Nudity or sexual content</option><option>Other</option></select>'+
 '<textarea id="mcStoryReportDetails" maxlength="800" placeholder="Additional details (optional)"></textarea>'+
 '<div class="mc-stories-actions"><span class="mc-story-muted">Confidential report</span><button class="mc-story-btn primary" id="mcStoryReportSubmit">Submit report</button></div>');
 $("mcReportClose").onclick=renderViewer;
 $("mcStoryReportSubmit").onclick=async function(){
  var reason=$("mcStoryReportReason").value,details=String($("mcStoryReportDetails").value||"").trim();
  try{await api("/api/reports",{method:"POST",body:JSON.stringify({targetId:owner.id,reportKind:"story",storyId:m.id,reason:reason+(details?" · "+details:"")})});closePanel();toast("Story report submitted to Staff Reports.");}
  catch(e){toast(e.message||"Could not report story.");}
 };
}
async function reply(){var m=moment(),owner=activeGroup.user,input=$("mcStoryReply"),message=String(input.value||"").trim();if(!message)return;try{await api("/api/dm/"+encodeURIComponent(owner.id),{method:"POST",body:JSON.stringify({text:"↪ Story reply: "+String(m.textContent||m.caption||(m.type==="photo"?"Photo story":"Video story")).slice(0,180)+"\n"+message})});input.value="";toast("Story reply sent in your private messages.");}catch(e){toast(e.message||"Could not send reply.");}}
var lastUserId=null;
function init(){if(!ensure())return;var id=state.user?String(state.user.id):"";syncStoryAccess();if(id&&id!==lastUserId){lastUserId=id;refresh();}else if(!id)lastUserId=null;}
if(!document.getElementById("mc-stories-style")){var style=document.createElement("style");style.id="mc-stories-style";style.textContent=styleText;document.head.appendChild(style);}
function start(){init();setInterval(init,1500);setInterval(function(){if(state.user)refresh();},30000);}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
document.addEventListener("visibilitychange",function(){if(!document.hidden&&state.user)refresh();});
})();