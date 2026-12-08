/* Shadow Feed loader. Downloaded only when the Wall is opened. */
let wallPostOffset=0,wallLoadedPosts=[],wallPostLoadingMore=false;
window.resetShadowFeedBatch=()=>{wallPostOffset=0;wallLoadedPosts=[];};
async function loadWallImpl(append=false){
  try {
    if(!append)window.resetShadowFeedBatch();
    const endpoint=(wallShowingSaved?'/api/wall/saved':'/api/wall')+'?limit=10&offset='+(append?wallPostOffset:0);
    const d=await api(endpoint),feed=mcGetById('wallFeed'); if(!feed)return;
    wallLoadedPosts=append?wallLoadedPosts.concat(d.posts||[]):(d.posts||[]);
    wallPostOffset=wallLoadedPosts.length;
    d.posts=wallLoadedPosts;
    const emojis=['👍','❤️','😂','😮','🔥','👏'];
    const allWallPosts=d.posts||[];
    const isVideoPost=p=>/\.(mp4|webm|ogg)(\?|$)/i.test(String(p.media_url||""));
    const wallPosts=wallShowingReels?allWallPosts.filter(isVideoPost):allWallPosts;
    const storyUsers=[];
    const storySeen=new Set();
    wallPosts.forEach(p=>{const key=String(p.user_id||p.username||'');if(key&&!storySeen.has(key)){storySeen.add(key);storyUsers.push(p);}});
    const myAvatar=state.user?.avatar||state.user?.avatar_url||'';
    const storiesHtml=`<section class="shadow-stories" aria-label="Shadow Feed stories">
      <button class="shadow-story shadow-your-story" type="button" id="shadowYourStory">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${myAvatar?`<img src="${esc(myAvatar)}" alt="">`:'✦'}</span><i>＋</i></span><span>Your story</span>
      </button>
      ${storyUsers.slice(0,12).map(p=>`<button class="shadow-story" type="button" data-shadow-story="${esc(p.id)}">
        <span class="shadow-story-ring"><span class="shadow-story-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'✦'}</span></span>
        <span>${esc(p.username||'Member')}</span>
      </button>`).join('')}
    </section>`;
    feed.innerHTML=storiesHtml+wallPosts.map(p=>{
      const rx=p.reactions&&typeof p.reactions==='object'?p.reactions:{};
      return `<article class="card wall-post social-feed-card" data-wall-id="${esc(p.id)}" data-wall-author="${esc(p.user_id)}">
        <div class="news-card-top"><div class="social-author"><div class="social-author-avatar">${p.avatar?`<img src="${esc(p.avatar)}" alt="">`:'👤'}</div><div><h3>@${esc(p.username||'Unknown')}</h3><div class="muted">${esc(p.rank||'Member')} · ${fmt(p.created_at)}</div></div></div><button class="social-more" data-wall-more="${esc(p.id)}" aria-label="Post options">•••</button></div>
        <div class="news-body wall-content">${esc(p.content||'')}${p.media_url?(String(p.media_url).match(/\.(mp4|webm|ogg)(\?|$)/i)?`<video class="wall-media ${wallShowingReels?'shadow-reel-video':''}" controls playsinline preload="metadata" src="${esc(p.media_url)}"></video>`:`<img class="wall-media" src="${esc(p.media_url)}" alt="Wall upload">`):''}</div>
        <div class="news-actions social-reaction-actions">
          <button class="mini wall-like-action ${(Array.isArray(rx['❤️'])?rx['❤️'].map(String):[]).includes(String(state.user?.id))?'reacted':''}" type="button" data-wall-reaction="❤️" data-wall-id="${esc(p.id)}">♡ Like <b class="wall-action-count">${(Array.isArray(rx['❤️'])?rx['❤️'].length:0).toLocaleString()}</b></button>
          <button class="mini wall-comment-action" type="button" data-wall-comments="${esc(p.id)}">◯ Comment <b class="wall-action-count">${Math.max(0,Number(p.comment_count)||0).toLocaleString()}</b></button>
          <button class="mini wall-share-action" type="button" data-wall-share="${esc(p.id)}">${wallShowingReels?'▶ Main Chat':'↗ Share'}</button>
          <button class="mini" type="button" data-wall-save="${esc(p.id)}">${p.saved?'▣ Saved':'▢ Save'}</button>
          <button class="mini wall-options-action" type="button" data-wall-options="${esc(p.id)}" aria-expanded="false">••• More</button>
        </div>
        <div class="social-post-options hidden" id="wallOptions-${esc(p.id)}">
          <div class="wall-extra-reactions">${emojis.filter(e=>e!=='❤️').map(e=>{const us=Array.isArray(rx[e])?rx[e].map(String):[];return `<button type="button" class="${us.includes(String(state.user?.id))?'reacted':''}" data-wall-reaction="${esc(e)}" data-wall-id="${esc(p.id)}">${e} <b>${us.length}</b></button>`}).join('')}</div>
          ${(canFeature('pin_news')||['OWNER','DEVELOPER'].includes(rankSystem.normalize(state.user?.rank)))?`<button type="button" data-wall-feature="${esc(p.id)}" data-featured="${p.featured?'true':'false'}">${p.featured?'Unfeature':'📌 Feature post'}</button>`:''}
          ${(String(p.user_id)===String(state.user?.id)||canFeature('delete_news'))?`<button class="danger" type="button" data-wall-delete="${esc(p.id)}">🗑 Delete post</button>`:''}
          <button type="button" data-wall-report="${esc(p.id)}">⚑ Report post</button>
          ${state.user?.username==='Maleficent'? `<button type="button" data-wall-pin="${esc(p.id)}">📌 Pin post</button>`:''}
        </div>
        <div class="wall-comments hidden" id="wallComments-${esc(p.id)}"></div>
      </article>`;
    }).join('')||'<p class="muted">No wall posts yet.</p>';
    if(d.hasMore)feed.insertAdjacentHTML('beforeend','<button type="button" class="mini" id="shadowFeedLoadMore">Load 10 more posts</button>');
    mcGetById('shadowFeedLoadMore')?.addEventListener('click',async()=>{if(wallPostLoadingMore)return;wallPostLoadingMore=true;try{await loadWallImpl(true);}finally{wallPostLoadingMore=false;}});
    mcGetById('shadowYourStory')?.addEventListener('click',()=> mcGetById('newWallPost')?.click());
    feed.querySelectorAll('[data-shadow-story]').forEach(b=>b.addEventListener('click',()=>{const card=feed.querySelector('[data-wall-id="'+CSS.escape(b.dataset.shadowStory)+'"]');card?.scrollIntoView({behavior:'smooth',block:'start'});card?.classList.add('shadow-story-highlight');setTimeout(()=>card?.classList.remove('shadow-story-highlight'),1200);}));
    document.querySelectorAll('[data-wall-more]').forEach(b=>b.onclick=()=> mcGetById('wallOptions-'+b.dataset.wallMore)?.classList.toggle('hidden'));
    feed.querySelectorAll('[data-wall-options]').forEach(b=>b.onclick=()=>{const box=mcGetById('wallOptions-'+b.dataset.wallOptions);if(!box)return;const opening=box.classList.contains('hidden');box.classList.toggle('hidden');b.setAttribute('aria-expanded',String(opening));});
    document.querySelectorAll('[data-wall-save]').forEach(b=>b.onclick=async()=>{try{const r=await api('/api/wall/'+encodeURIComponent(b.dataset.wallSave)+'/save',{method:'POST',body:JSON.stringify({})});toast(r.saved?'Post saved.':'Post removed from saved posts.');await loadWall()}catch(e){toast(e.message||'Could not save post.')}});
    document.querySelectorAll('[data-wall-reaction]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallId)+'/reaction',{method:'POST',body:JSON.stringify({emoji:b.dataset.wallReaction})});await loadWall()}catch(e){toast(e.message||'Could not send reaction.')}});
    document.querySelectorAll('[data-wall-share]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallShare;if(wallShowingReels){await sendReelToCurrentRoom(id);return;}const url=location.origin+'/#shadow-post='+encodeURIComponent(id);const title='Shadow Feed · Maleficent Chat';try{if(navigator.share){await navigator.share({title,text:'Check out this post on Maleficent Chat',url});}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);toast('Post link copied.');}else{const field=document.createElement('textarea');field.value=url;document.body.appendChild(field);field.select();document.execCommand('copy');field.remove();toast('Post link copied.');}}catch(e){if(e?.name!=='AbortError')toast('Could not share this post.');}});
    const wallDoubleTapTimers=new WeakMap();
    feed.querySelectorAll('.wall-media:not(video)').forEach(media=>{media.addEventListener('click',()=>{const previous=wallDoubleTapTimers.get(media);if(previous){clearTimeout(previous);wallDoubleTapTimers.delete(media);const post=media.closest('[data-wall-id]');if(post){const like=post.querySelector('[data-wall-reaction="❤️"]');if(like&&!like.classList.contains('reacted'))like.click();}}else{wallDoubleTapTimers.set(media,setTimeout(()=>wallDoubleTapTimers.delete(media),320));}});});
    document.querySelectorAll('[data-wall-feature]').forEach(b=>b.onclick=async()=>{try{const featured=b.dataset.featured!=='true';await api('/api/wall/'+encodeURIComponent(b.dataset.wallFeature)+'/feature',{method:'POST',body:JSON.stringify({featured})});toast(featured?'Post featured.':'Post unfeatured.');await loadWall()}catch(e){toast(e.message||'Could not feature post.')}});
    document.querySelectorAll('[data-wall-report]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallReport)+'/report',{method:'POST',body:JSON.stringify({reason:'Reported by community member'})});toast('Wall post reported.')}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-delete]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallDelete;if(!confirm('Delete this Shadow Feed post?'))return;b.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id),{method:'DELETE'});toast('Shadow Feed post deleted.');await loadWall()}catch(e){toast(e.message||'Could not delete Shadow Feed post.');b.disabled=false}});
    document.querySelectorAll('[data-wall-pin]').forEach(b=>b.onclick=async()=>{try{await api('/api/wall/'+encodeURIComponent(b.dataset.wallPin)+'/pin',{method:'POST'});toast('Post pinned.');await loadWall()}catch(e){toast(e.message)}});
    document.querySelectorAll('[data-wall-comments]').forEach(b=>b.onclick=async()=>{const id=b.dataset.wallComments,box=mcGetById('wallComments-'+id);if(!box)return;box.classList.toggle('hidden');if(!box.classList.contains('hidden'))try{const d=await api('/api/wall/'+encodeURIComponent(id)+'/comments');box.innerHTML=`<div class="wall-comments-header"><strong>Comments</strong><button type="button" class="wall-comments-close" aria-label="Close comments">×</button></div>`+(d.comments||[]).map(v=>{const canDelete=String(v.user_id)===String(state.user?.id)||String(feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]')?.dataset.wallAuthor||'')===String(state.user?.id);return `<div class="news-comment wall-comment-item" data-wall-comment-id="${esc(v.id)}"><div class="wall-comment-avatar">${v.avatar?`<img src="${esc(v.avatar)}" alt="">`:'👤'}</div><div class="news-comment-main"><div class="news-comment-head"><b>@${esc(v.username||'Member')}</b><small>${esc(v.rank||'Member')}</small></div><div class="news-comment-text">${esc(v.content)}</div><div class="wall-comment-meta">${fmt(v.created_at)}</div></div>${canDelete?`<button type="button" class="wall-comment-delete" data-wall-comment-delete="${esc(v.id)}" aria-label="Delete comment" title="Delete comment">⌫</button>`:''}</div>`}).join('')+`<form class="wall-comment-form news-comment-form"><input placeholder="Add a comment…" maxlength="1000" required><button class="mini">Post</button></form>`;box.querySelector('.wall-comments-close')?.addEventListener('click',()=>box.classList.add('hidden'));box.querySelectorAll('[data-wall-comment-delete]').forEach(del=>del.addEventListener('click',async()=>{if(!confirm('Delete this comment?'))return;del.disabled=true;try{await api('/api/wall/'+encodeURIComponent(id)+'/comments/'+encodeURIComponent(del.dataset.wallCommentDelete),{method:'DELETE'});await loadWall();const post=feed.querySelector('[data-wall-id="'+CSS.escape(id)+'"]');post?.querySelector('[data-wall-comments]')?.click();}catch(err){toast(err.message||'Could not delete comment.');del.disabled=false}}));box.querySelector('form').onsubmit=async e=>{e.preventDefault();const input=e.currentTarget.querySelector('input');try{await api('/api/wall/'+encodeURIComponent(id)+'/comments',{method:'POST',body:JSON.stringify({content:input.value})});await loadWall();mcGetById('wallComments-'+id)?.classList.remove('hidden')}catch(err){toast(err.message)}}}catch(e){toast(e.message)}});
  } catch(e){toast(e.message||'Could not load Shadow Feed.')}
}
window.loadWallImpl=loadWallImpl;
