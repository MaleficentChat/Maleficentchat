"use strict";

module.exports = function installMalFeedSocial(app, d) {
  const {pool,auth,featureAllowed,current,findUser,areAcceptedFriends,privateMessagesBlocked,canViewMcReel,canViewMcMoment,notify,cleanText}=d;
  const idOf=v=>/^\d{1,18}$/.test(String(v||""))?Number(v):0;
  const safeLink=v=>{try{const u=new URL(String(v||""));return ["https:","http:"].includes(u.protocol)?u.toString().slice(0,500):"";}catch{return "";}};
  async function ensureSchema(){
    await pool.query("CREATE TABLE IF NOT EXISTS mc_feed_collections(id BIGSERIAL PRIMARY KEY,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,kind TEXT NOT NULL DEFAULT 'mixed' CHECK(kind IN ('mixed','posts','reels')),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(user_id,name))");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_feed_collection_items(id BIGSERIAL PRIMARY KEY,collection_id BIGINT NOT NULL REFERENCES mc_feed_collections(id) ON DELETE CASCADE,item_kind TEXT NOT NULL CHECK(item_kind IN ('post','reel')),item_id BIGINT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(collection_id,item_kind,item_id))");
    await pool.query("CREATE INDEX IF NOT EXISTS mc_feed_collection_items_owner_idx ON mc_feed_collection_items(collection_id,created_at DESC)");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_feed_not_interested(user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,item_kind TEXT NOT NULL CHECK(item_kind IN ('post','reel')),item_id BIGINT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(user_id,item_kind,item_id))");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_feed_close_friends(owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,friend_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(owner_id,friend_id),CHECK(owner_id<>friend_id))");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_moment_interactions(id BIGSERIAL PRIMARY KEY,moment_id BIGINT NOT NULL REFERENCES mc_moments(id) ON DELETE CASCADE,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN ('poll','question','slider','reaction')),payload JSONB NOT NULL DEFAULT '{}'::jsonb,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(moment_id,user_id,kind))");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_story_archive(moment_id BIGINT PRIMARY KEY,owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,moment_type TEXT NOT NULL,media_url TEXT NOT NULL DEFAULT '',caption TEXT NOT NULL DEFAULT '',text_content TEXT NOT NULL DEFAULT '',overlay_data JSONB NOT NULL DEFAULT '{}'::jsonb,audience TEXT NOT NULL DEFAULT 'friends',selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,created_at TIMESTAMPTZ NOT NULL,expires_at TIMESTAMPTZ NOT NULL,archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
    await pool.query("CREATE INDEX IF NOT EXISTS mc_story_archive_owner_idx ON mc_story_archive(owner_id,created_at DESC)");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_story_highlights(id BIGSERIAL PRIMARY KEY,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title TEXT NOT NULL,cover_url TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_story_highlight_items(id BIGSERIAL PRIMARY KEY,highlight_id BIGINT NOT NULL REFERENCES mc_story_highlights(id) ON DELETE CASCADE,moment_id BIGINT NOT NULL,media_url TEXT NOT NULL DEFAULT '',moment_type TEXT NOT NULL DEFAULT 'photo',caption TEXT NOT NULL DEFAULT '',text_content TEXT NOT NULL DEFAULT '',overlay_data JSONB NOT NULL DEFAULT '{}'::jsonb,audience TEXT NOT NULL DEFAULT 'friends',selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),position INTEGER NOT NULL DEFAULT 0,UNIQUE(highlight_id,moment_id))");
    await pool.query("ALTER TABLE mc_story_highlight_items ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'friends'");
    await pool.query("ALTER TABLE mc_story_highlight_items ADD COLUMN IF NOT EXISTS selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb");
    await pool.query("CREATE TABLE IF NOT EXISTS mc_post_views(post_id BIGINT NOT NULL REFERENCES mc_posts(id) ON DELETE CASCADE,user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,view_count INTEGER NOT NULL DEFAULT 1,viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(post_id,user_id))");
    await pool.query("CREATE INDEX IF NOT EXISTS mc_post_views_post_idx ON mc_post_views(post_id,viewed_at DESC)");
    await pool.query("ALTER TABLE mc_posts ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false");
    await pool.query("ALTER TABLE mc_posts ADD COLUMN IF NOT EXISTS tagged_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb");
    await pool.query("ALTER TABLE mc_posts ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ");
    await pool.query("ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false");
    await pool.query("ALTER TABLE mc_post_comments ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES mc_post_comments(id) ON DELETE CASCADE");
    await pool.query("ALTER TABLE mc_post_comments ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ");
    await pool.query("CREATE INDEX IF NOT EXISTS mc_post_comments_parent_idx ON mc_post_comments(post_id,parent_id,created_at)");
  }
  const gate=featureAllowed("mal_feed_access");
  app.post("/api/mal-feed/posts/:id/share",auth,gate,async(req,res)=>{
    const sender=current(req),peer=findUser(req.body?.peerId),postId=idOf(req.params.id);
    const found=await pool.query("SELECT * FROM mc_posts WHERE id=$1",[postId]);
    if(!found.rowCount)return res.status(404).json({error:"Post not found."});
    const post=found.rows[0],owner=findUser(post.user_id);
    if(!owner||!canViewMcReel(sender,owner,post))return res.status(404).json({error:"Post not found."});
    if(!peer||String(peer.id)===String(sender.id)||privateMessagesBlocked(sender,peer))return res.status(400).json({error:"Choose a valid chat recipient."});
    if(!d.featureGrantAllowed(sender,"private_messages"))return res.status(403).json({error:"Private messaging is not available for your rank."});
    const policy=String(peer.settings?.privateChatAccess||"on"),friends=areAcceptedFriends(sender,peer),staff=["MOD","ADMIN","SUPER ADMIN","ELITE","GUARDIAN","COOWNER","OWNER","DEVELOPER"].includes(String(sender.rank||"").toUpperCase());
    if(policy==="off"||(policy==="friends"&&!friends)||(policy==="staff"&&!staff))return res.status(403).json({error:"This person does not accept messages from your account."});
    const wait=d.privateMessageSendRateWait(sender.id);if(wait>0){res.set("Retry-After",String(wait));return res.status(429).json({error:"You are sending private messages too quickly. Please wait.",retryAfter:wait});}
    let urls=post.media_urls||[];if(typeof urls==="string"){try{urls=JSON.parse(urls);}catch{urls=[];}}if(!Array.isArray(urls))urls=[];
    const media=String(urls[0]||""),ext=media.split("?")[0].split(".").pop().toLowerCase(),type=["mp4","webm","mov","3gp"].includes(ext)?"video/mp4":"image/jpeg";
    const message={id:d.id(),from:String(sender.id),to:String(peer.id),text:"▧ Shared a post with you",attachment:media?{url:media,type,name:"Mal Feed Post"}:null,time:Date.now(),read:false,delivered:true,postId:String(postId),postCaption:String(post.caption||"").slice(0,500)};
    try{await pool.query("INSERT INTO private_messages(id,sender_id,receiver_id,message,data,created_at) VALUES($1,$2,$3,$4,$5::jsonb,NOW())",[message.id,Number(sender.id),Number(peer.id),message.text,JSON.stringify(message)]);d.getDb().privateMessages.push(message);d.io.to("user:"+sender.id).emit("dm",message);d.io.to("user:"+peer.id).emit("dm",message);if(String(owner.id)!==String(sender.id))await notify(owner.id,"share","Your post was shared","@"+String(sender.username||"Someone")+" shared your post in a private chat.","/mal-feed",sender.id);res.json({ok:true,message});}
    catch(error){console.error("Post share failed:",error);res.status(500).json({error:"Could not share post to chat."});}
  });
  app.get("/api/mal-feed/history",auth,gate,async(req,res)=>{
    const viewer=current(req),q=await pool.query("SELECT v.reel_id,v.updated_at,v.watched_seconds,r.*,u.username,u.avatar FROM mc_reel_views v JOIN mc_reels r ON r.id=v.reel_id JOIN users u ON u.id=r.user_id WHERE v.user_id=$1 ORDER BY v.updated_at DESC LIMIT 150",[Number(viewer.id)]);
    const items=[];for(const row of q.rows){const owner=findUser(row.user_id);if(!owner||!canViewMcReel(viewer,owner,row))continue;items.push({id:String(row.reel_id),caption:row.caption||"",mediaUrl:"/api/mal-feed/"+row.reel_id+"/media",watchedSeconds:Number(row.watched_seconds)||0,watchedAt:row.updated_at,user:{id:String(owner.id),username:owner.username,avatar:owner.avatar||""}});}
    res.json({history:items});
  });
  app.get("/api/mal-feed/friends/activity",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id);
    const sql="SELECT * FROM ("+
      "SELECT 'reel_like' AS kind,l.user_id AS actor_id,l.created_at,r.id AS item_id,'reel' AS item_kind,r.caption AS text FROM mc_reel_likes l JOIN mc_reels r ON r.id=l.reel_id WHERE l.user_id IN (SELECT creator_id FROM mc_reel_follows WHERE follower_id=$1) "+
      "UNION ALL SELECT 'post_like',l.user_id,l.created_at,p.id,'post',p.caption FROM mc_post_likes l JOIN mc_posts p ON p.id=l.post_id WHERE l.user_id IN (SELECT creator_id FROM mc_reel_follows WHERE follower_id=$1) "+
      "UNION ALL SELECT 'reel_comment',c.user_id,c.created_at,r.id,'reel',c.body FROM mc_reel_comments c JOIN mc_reels r ON r.id=c.reel_id WHERE c.user_id IN (SELECT creator_id FROM mc_reel_follows WHERE follower_id=$1) "+
      "UNION ALL SELECT 'post_comment',c.user_id,c.created_at,p.id,'post',c.body FROM mc_post_comments c JOIN mc_posts p ON p.id=c.post_id WHERE c.user_id IN (SELECT creator_id FROM mc_reel_follows WHERE follower_id=$1) "+
      "UNION ALL SELECT 'follow',f.follower_id,f.created_at,f.creator_id,'profile','started following a creator' FROM mc_reel_follows f WHERE f.follower_id IN (SELECT creator_id FROM mc_reel_follows WHERE follower_id=$1) "+
      ") a ORDER BY created_at DESC LIMIT 100";
    const q=await pool.query(sql,[uid]);
    const activity=q.rows.map(x=>{const u=findUser(x.actor_id);return u?{kind:x.kind,createdAt:x.created_at,itemKind:x.item_kind,itemId:String(x.item_id),text:String(x.text||"").slice(0,180),user:{id:String(u.id),username:u.username,avatar:u.avatar||""}}:null;}).filter(Boolean);
    res.json({activity});
  });
  app.get("/api/mal-feed/collections",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id);
    const q=await pool.query("SELECT c.id,c.name,c.kind,c.created_at,COUNT(i.id)::int AS item_count FROM mc_feed_collections c LEFT JOIN mc_feed_collection_items i ON i.collection_id=c.id WHERE c.user_id=$1 GROUP BY c.id ORDER BY c.created_at DESC",[uid]);
    res.json({collections:q.rows.map(x=>({...x,id:String(x.id),itemCount:Number(x.item_count)||0}))});
  });
  app.post("/api/mal-feed/collections",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),name=String(cleanText(req.body?.name||"").trim()).slice(0,48),kind=["mixed","posts","reels"].includes(req.body?.kind)?req.body.kind:"mixed";
    if(!name)return res.status(400).json({error:"Enter a collection name."});
    try{const q=await pool.query("INSERT INTO mc_feed_collections(user_id,name,kind) VALUES($1,$2,$3) RETURNING id,name,kind,created_at",[uid,name,kind]);res.status(201).json({collection:{...q.rows[0],id:String(q.rows[0].id)}});}
    catch(e){if(e.code==="23505")return res.status(409).json({error:"A collection with that name already exists."});throw e;}
  });
  app.get("/api/mal-feed/collections/:id/items",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),cid=idOf(req.params.id);const c=await pool.query("SELECT id FROM mc_feed_collections WHERE id=$1 AND user_id=$2",[cid,uid]);if(!c.rowCount)return res.sendStatus(404);
    const q=await pool.query("SELECT item_kind,item_id,created_at FROM mc_feed_collection_items WHERE collection_id=$1 ORDER BY created_at DESC",[cid]);res.json({items:q.rows.map(x=>({kind:x.item_kind,id:String(x.item_id),createdAt:x.created_at}))});
  });
  app.post("/api/mal-feed/collections/:id/items",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),cid=idOf(req.params.id),kind=String(req.body?.kind||""),item=idOf(req.body?.itemId);
    if(!cid||!item||!["post","reel"].includes(kind))return res.status(400).json({error:"Choose a valid post or Reel."});
    const c=await pool.query("SELECT id FROM mc_feed_collections WHERE id=$1 AND user_id=$2",[cid,uid]);if(!c.rowCount)return res.sendStatus(404);
    const table=kind==="post"?"mc_posts":"mc_reels",q=await pool.query("SELECT * FROM "+table+" WHERE id=$1",[item]);if(!q.rowCount)return res.sendStatus(404);
    const owner=findUser(q.rows[0].user_id);if(!owner||!canViewMcReel(current(req),owner,q.rows[0]))return res.sendStatus(404);
    await pool.query("INSERT INTO mc_feed_collection_items(collection_id,item_kind,item_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[cid,kind,item]);res.json({ok:true});
  });
  app.delete("/api/mal-feed/collections/:id/items/:kind/:itemId",auth,gate,async(req,res)=>{
    const cid=idOf(req.params.id),item=idOf(req.params.itemId),kind=String(req.params.kind),uid=Number(current(req).id);
    await pool.query("DELETE FROM mc_feed_collection_items i USING mc_feed_collections c WHERE i.collection_id=c.id AND c.user_id=$1 AND c.id=$2 AND i.item_kind=$3 AND i.item_id=$4",[uid,cid,kind,item]);res.json({ok:true});
  });
  app.post("/api/mal-feed/not-interested/:kind/:itemId",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),kind=String(req.params.kind),item=idOf(req.params.itemId);
    if(!item||!["post","reel"].includes(kind))return res.status(400).json({error:"Invalid feed item."});
    await pool.query("INSERT INTO mc_feed_not_interested(user_id,item_kind,item_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[uid,kind,item]);res.json({ok:true});
  });
  app.get("/api/mal-feed/close-friends",auth,gate,async(req,res)=>{
    const q=await pool.query("SELECT u.id,u.username,u.avatar FROM mc_feed_close_friends f JOIN users u ON u.id=f.friend_id WHERE f.owner_id=$1 ORDER BY f.created_at DESC",[Number(current(req).id)]);
    res.json({friends:q.rows.map(x=>({id:String(x.id),username:x.username,avatar:x.avatar||""}))});
  });
  app.put("/api/mal-feed/close-friends",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),ids=Array.isArray(req.body?.userIds)?[...new Set(req.body.userIds.map(idOf).filter(x=>x&&x!==uid))].slice(0,500):[];
    const valid=[];for(const id of ids){const u=findUser(String(id));if(u&&areAcceptedFriends(current(req),u)&&!privateMessagesBlocked(current(req),u))valid.push(id);}
    const client=await pool.connect();try{await client.query("BEGIN");await client.query("DELETE FROM mc_feed_close_friends WHERE owner_id=$1",[uid]);if(valid.length)await client.query("INSERT INTO mc_feed_close_friends(owner_id,friend_id) SELECT $1,x FROM unnest($2::bigint[]) x ON CONFLICT DO NOTHING",[uid,valid]);await client.query("COMMIT");res.json({ok:true,count:valid.length});}catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  });
  app.post("/api/moments/:id/interaction",auth,featureAllowed("story_view"),async(req,res)=>{
    const viewer=current(req),momentId=idOf(req.params.id),kind=String(req.body?.kind||""),payload=req.body?.payload&&typeof req.body.payload==="object"?req.body.payload:{};
    if(!momentId||!["poll","question","slider","reaction"].includes(kind))return res.status(400).json({error:"Invalid Story interaction."});
    const q=await pool.query("SELECT * FROM mc_moments WHERE id=$1 AND expires_at>NOW()",[momentId]);if(!q.rowCount)return res.sendStatus(404);
    const owner=findUser(q.rows[0].user_id);if(!owner||!canViewMcMoment(viewer,owner,q.rows[0]))return res.sendStatus(404);
    const data=q.rows[0].overlay_data||{};
    if(kind==="poll"){const options=Array.isArray(data.poll?.options)?data.poll.options:[];const choice=Number(payload.choice);if(!Number.isInteger(choice)||choice<0||choice>=options.length)return res.status(400).json({error:"Choose a valid poll option."});}
    if(kind==="slider"){const value=Number(payload.value);if(!Number.isFinite(value)||value<0||value>100)return res.status(400).json({error:"Choose a valid slider value."});}
    if(kind==="question"&&!String(payload.answer||"").trim())return res.status(400).json({error:"Write an answer first."});
    if(kind==="reaction"&&!/^(❤️|😂|😮|😢|😡|👍|🔥)$/.test(String(payload.reaction||"")))return res.status(400).json({error:"Choose a valid reaction."});
    const safe=kind==="poll"?{choice:Number(payload.choice)}:kind==="slider"?{value:Number(payload.value)}:kind==="question"?{answer:String(cleanText(payload.answer||"").slice(0,500))}:{reaction:String(payload.reaction)};
    await pool.query("INSERT INTO mc_moment_interactions(moment_id,user_id,kind,payload) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(moment_id,user_id,kind) DO UPDATE SET payload=EXCLUDED.payload,updated_at=NOW()",[momentId,Number(viewer.id),kind,JSON.stringify(safe)]);
    if(String(owner.id)!==String(viewer.id))await notify(owner.id,"story-interaction","Story interaction","@"+String(viewer.username||"Someone")+" interacted with your Story.","/mal-feed",viewer.id);
    if(kind==="poll"){const counts=await pool.query("SELECT payload->>'choice' AS choice,COUNT(*)::int AS votes FROM mc_moment_interactions WHERE moment_id=$1 AND kind='poll' GROUP BY payload->>'choice'",[momentId]);return res.json({ok:true,votes:counts.rows.map(x=>({choice:Number(x.choice),count:Number(x.votes)}))});}
    res.json({ok:true});
  });
  app.get("/api/moments/:id/interactions",auth,featureAllowed("story_view"),async(req,res)=>{
    const viewer=current(req),momentId=idOf(req.params.id),q=await pool.query("SELECT user_id FROM mc_moments WHERE id=$1",[momentId]);
    if(!q.rowCount||String(q.rows[0].user_id)!==String(viewer.id))return res.sendStatus(404);
    const rows=await pool.query("SELECT i.kind,i.payload,i.created_at,u.id,u.username,u.avatar FROM mc_moment_interactions i JOIN users u ON u.id=i.user_id WHERE i.moment_id=$1 ORDER BY i.created_at DESC LIMIT 500",[momentId]);
    res.json({interactions:rows.rows.map(x=>({kind:x.kind,payload:x.payload,createdAt:x.created_at,user:{id:String(x.id),username:x.username,avatar:x.avatar||""}}))});
  });
  app.get("/api/mal-feed/story-archive",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),q=await pool.query("SELECT moment_id AS id,moment_type AS type,media_url AS media_url,caption,text_content,overlay_data,audience,selected_user_ids,created_at,expires_at FROM mc_story_archive WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 300",[uid]);
    res.json({stories:q.rows.map(x=>({...x,id:String(x.id)}))});
  });
  app.post("/api/mal-feed/highlights",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),title=String(cleanText(req.body?.title||"").trim()).slice(0,40),ids=Array.isArray(req.body?.momentIds)?[...new Set(req.body.momentIds.map(idOf).filter(Boolean))].slice(0,50):[];
    if(!title||!ids.length)return res.status(400).json({error:"Add a title and at least one Story."});
    const moments=await pool.query("SELECT id,moment_type,media_url,caption,text_content,overlay_data,audience,selected_user_ids FROM mc_moments WHERE user_id=$1 AND id=ANY($2::bigint[]) UNION ALL SELECT moment_id AS id,moment_type,media_url,caption,text_content,overlay_data,audience,selected_user_ids FROM mc_story_archive WHERE owner_id=$1 AND moment_id=ANY($2::bigint[]) ORDER BY id",[uid,ids]);if(!moments.rowCount)return res.status(400).json({error:"No eligible Stories were found."});
    const client=await pool.connect();try{await client.query("BEGIN");const h=await client.query("INSERT INTO mc_story_highlights(user_id,title,cover_url) VALUES($1,$2,$3) RETURNING id,title,cover_url,created_at",[uid,title,moments.rows[0].media_url||""]);for(let i=0;i<moments.rows.length;i++){const m=moments.rows[i];await client.query("INSERT INTO mc_story_highlight_items(highlight_id,moment_id,media_url,moment_type,caption,text_content,overlay_data,audience,selected_user_ids,position) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10) ON CONFLICT DO NOTHING",[h.rows[0].id,m.id,m.media_url||"",m.moment_type,m.caption||"",m.text_content||"",JSON.stringify(m.overlay_data||{}),m.audience||"friends",JSON.stringify(m.selected_user_ids||[]),i]);}await client.query("COMMIT");res.status(201).json({highlight:{...h.rows[0],id:String(h.rows[0].id)}});}catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  });
  app.get("/api/mal-feed/highlights/:userId",auth,gate,async(req,res)=>{
    const target=findUser(req.params.userId);if(!target)return res.sendStatus(404);
    const viewer=current(req);if(String(target.id)!==String(viewer.id)&&(privateMessagesBlocked(viewer,target)||target.hideMode))return res.sendStatus(404);
    const q=await pool.query("SELECT h.id,h.title,h.cover_url,h.created_at,COUNT(i.id)::int AS story_count FROM mc_story_highlights h LEFT JOIN mc_story_highlight_items i ON i.highlight_id=h.id WHERE h.user_id=$1 GROUP BY h.id ORDER BY h.created_at DESC",[Number(target.id)]);
    res.json({highlights:q.rows.map(x=>({...x,id:String(x.id),storyCount:Number(x.story_count)||0}))});
  });
  app.get("/api/mal-feed/highlights/:id/items",auth,gate,async(req,res)=>{
    const viewer=current(req),q=await pool.query("SELECT h.*,u.id AS owner_id FROM mc_story_highlights h JOIN users u ON u.id=h.user_id WHERE h.id=$1",[idOf(req.params.id)]);if(!q.rowCount)return res.sendStatus(404);
    const owner=findUser(q.rows[0].owner_id);if(!owner||privateMessagesBlocked(viewer,owner))return res.sendStatus(404);
    const items=await pool.query("SELECT moment_id,moment_type,media_url,caption,text_content,overlay_data,position,audience,selected_user_ids FROM mc_story_highlight_items WHERE highlight_id=$1 ORDER BY position,id",[idOf(req.params.id)]);
    const visible=items.rows.filter(x=>canViewMcMoment(viewer,owner,{audience:x.audience,selected_user_ids:x.selected_user_ids||[]}));
    res.json({items:visible.map(x=>({...x,momentId:String(x.moment_id)}))});
  });
  app.patch("/api/mal-feed/posts/:id",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),postId=idOf(req.params.id),caption=String(cleanText(req.body?.caption||"").trim()).slice(0,2200);
    const hashtags=[...new Set((caption.match(/#[A-Za-z0-9_]+/g)||[]).map(x=>x.slice(1)))].slice(0,12);
    const q=await pool.query("UPDATE mc_posts SET caption=$1,hashtags=$2::jsonb,edited_at=NOW() WHERE id=$3 AND user_id=$4 RETURNING id,caption,edited_at",[caption,JSON.stringify(hashtags),postId,uid]);
    if(!q.rowCount)return res.status(404).json({error:"Post not found or not yours."});res.json({ok:true,post:{id:String(q.rows[0].id),caption:q.rows[0].caption,editedAt:q.rows[0].edited_at}});
  });
  app.post("/api/mal-feed/:kind/:id/pin",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),kind=String(req.params.kind),item=idOf(req.params.id);if(!["posts","reels"].includes(kind)||!item)return res.status(400).json({error:"Invalid content."});
    const table=kind==="posts"?"mc_posts":"mc_reels",q=await pool.query("UPDATE "+table+" SET is_pinned=NOT is_pinned WHERE id=$1 AND user_id=$2 RETURNING is_pinned",[item,uid]);
    if(!q.rowCount)return res.status(404).json({error:"Content not found or not yours."});res.json({ok:true,pinned:!!q.rows[0].is_pinned});
  });
  app.put("/api/mal-feed/posts/:id/tags",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),postId=idOf(req.params.id),ids=Array.isArray(req.body?.userIds)?[...new Set(req.body.userIds.map(idOf).filter(Boolean))].slice(0,30):[];
    const valid=[];for(const id of ids){const u=findUser(String(id));if(u&&areAcceptedFriends(current(req),u)&&!privateMessagesBlocked(current(req),u))valid.push(id);}
    const q=await pool.query("UPDATE mc_posts SET tagged_user_ids=$1::jsonb WHERE id=$2 AND user_id=$3 RETURNING id,tagged_user_ids",[JSON.stringify(valid),postId,uid]);if(!q.rowCount)return res.status(404).json({error:"Post not found or not yours."});for(const id of valid){if(id!==uid)await notify(id,"mention","You were tagged in a post","@"+String(current(req).username||"Someone")+" tagged you in a post.","/mal-feed",uid);}res.json({ok:true,userIds:(q.rows[0].tagged_user_ids||[]).map(String)});
  });
  app.post("/api/mal-feed/posts/:id/view",auth,gate,async(req,res)=>{
    const viewer=current(req),postId=idOf(req.params.id),q=await pool.query("SELECT * FROM mc_posts WHERE id=$1",[postId]);
    if(!q.rowCount)return res.sendStatus(404);const owner=findUser(q.rows[0].user_id);if(!owner||!canViewMcReel(viewer,owner,q.rows[0]))return res.sendStatus(404);
    await pool.query("INSERT INTO mc_post_views(post_id,user_id,view_count,viewed_at) VALUES($1,$2,1,NOW()) ON CONFLICT(post_id,user_id) DO UPDATE SET view_count=mc_post_views.view_count+1,viewed_at=NOW()",[postId,Number(viewer.id)]);res.json({ok:true});
  });
  app.get("/api/mal-feed/posts/:id/insights",auth,gate,async(req,res)=>{
    const uid=Number(current(req).id),postId=idOf(req.params.id),q=await pool.query("SELECT p.id,(SELECT COUNT(*)::int FROM mc_post_likes l WHERE l.post_id=p.id) AS likes,(SELECT COUNT(*)::int FROM mc_post_comments c WHERE c.post_id=p.id) AS comments,(SELECT COUNT(*)::int FROM mc_feed_collection_items i WHERE i.item_kind='post' AND i.item_id=p.id) AS saves,(SELECT COALESCE(SUM(v.view_count),0)::int FROM mc_post_views v WHERE v.post_id=p.id) AS views,(SELECT COUNT(*)::int FROM mc_post_views v WHERE v.post_id=p.id) AS unique_viewers FROM mc_posts p WHERE p.id=$1 AND p.user_id=$2",[postId,uid]);
    if(!q.rowCount)return res.status(404).json({error:"Post not found or not yours."});res.json({insights:{likes:Number(q.rows[0].likes)||0,comments:Number(q.rows[0].comments)||0,saves:Number(q.rows[0].saves)||0,views:Number(q.rows[0].views)||0,uniqueViewers:Number(q.rows[0].unique_viewers)||0}});
  });
  app.put("/api/mal-feed/social/profile/:userId/verified",auth,gate,async(req,res)=>{
    const actor=current(req),target=findUser(req.params.userId);
    if(String(actor.rank||"").toUpperCase()!=="DEVELOPER")return res.status(403).json({error:"Only the Developer can manage verified badges."});
    if(!target)return res.sendStatus(404);
    const verified=req.body?.verified===true;
    await pool.query("UPDATE users SET profile_data=jsonb_set(COALESCE(profile_data,'{}'::jsonb),'{malFeedVerified}',to_jsonb($1::boolean),true) WHERE id=$2",[verified,Number(target.id)]);
    await notify(target.id,"profile","Verified badge updated",verified?"Your Mal Feed profile is now verified.":"Your Mal Feed verified badge was removed.","/mal-feed",actor.id);
    res.json({ok:true,verified});
  });
  app.get("/api/mal-feed/social/profile/:userId",auth,gate,async(req,res)=>{
    const viewer=current(req),target=findUser(req.params.userId);if(!target)return res.sendStatus(404);
    if(privateMessagesBlocked(viewer,target)||(target.hideMode&&String(viewer.id)!==String(target.id)))return res.sendStatus(404);
    const q=await pool.query("SELECT profile_data FROM users WHERE id=$1",[Number(target.id)]),data=q.rows[0]?.profile_data||{};
    const [counts,mutual]=await Promise.all([
      pool.query("SELECT (SELECT COUNT(*)::int FROM mc_reel_follows WHERE creator_id=$1) AS followers,(SELECT COUNT(*)::int FROM mc_reel_follows WHERE follower_id=$1) AS following,(SELECT COUNT(*)::int FROM mc_posts WHERE user_id=$1) AS posts,(SELECT COUNT(*)::int FROM mc_reels WHERE user_id=$1) AS reels",( [Number(target.id)] )),
      pool.query("SELECT COUNT(*)::int AS n FROM mc_reel_follows a JOIN mc_reel_follows b ON b.creator_id=a.creator_id WHERE a.follower_id=$1 AND b.follower_id=$2",[Number(viewer.id),Number(target.id)])
    ]);
    const following=String(viewer.id)!==String(target.id)?(await pool.query("SELECT 1 FROM mc_reel_follows WHERE follower_id=$1 AND creator_id=$2",[Number(viewer.id),Number(target.id)])).rowCount>0:false;
    const isPrivate=target.hideMode===true;
    res.set("Cache-Control","no-store");
    res.json({identity:{id:String(target.id),username:target.username,displayName:target.displayName||target.username,avatar:target.avatar||"",rank:target.rank,level:Number(target.level)||1,xp:Number(target.xp)||0,bio:target.bio||"",verified:!!data.malFeedVerified,malFeedBio:String(data.malFeedBio||""),links:Array.isArray(data.malFeedLinks)?data.malFeedLinks:[]},counts:{followers:Number(counts.rows[0].followers)||0,following:Number(counts.rows[0].following)||0,posts:Number(counts.rows[0].posts)||0,reels:Number(counts.rows[0].reels)||0,mutual:Number(mutual.rows[0].n)||0},isFollowing:following,isSelf:String(viewer.id)===String(target.id),isPrivate,canManageVerified:String(viewer.rank||"").toUpperCase()==="DEVELOPER"});
  });
  app.put("/api/mal-feed/social/profile",auth,gate,async(req,res)=>{
    const u=current(req),bio=String(cleanText(req.body?.bio||"").trim()).slice(0,300),links=Array.isArray(req.body?.links)?req.body.links.slice(0,5).map(x=>({label:String(cleanText(x?.label||"").trim()).slice(0,40),url:safeLink(x?.url)})).filter(x=>x.label&&x.url):[];
    const q=await pool.query("UPDATE users SET profile_data=jsonb_set(jsonb_set(COALESCE(profile_data,'{}'::jsonb),'{malFeedBio}',to_jsonb($1::text),true),'{malFeedLinks}',$2::jsonb,true) WHERE id=$3 RETURNING profile_data",[bio,JSON.stringify(links),Number(u.id)]);
    if(!q.rowCount)return res.status(404).json({error:"Account not found."});res.json({ok:true,bio,links});
  });
  return {ensureSchema};
};
