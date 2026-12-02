async function initMediaVaultTable(pool){
  await pool.query("CREATE TABLE IF NOT EXISTS personal_media_vault(id BIGSERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,media_url TEXT NOT NULL,title VARCHAR(140) NOT NULL DEFAULT '',media_type VARCHAR(16) NOT NULL CHECK(media_type IN ('image','video','gif','link')),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(user_id,media_url))");
  await pool.query("CREATE INDEX IF NOT EXISTS personal_media_vault_owner_time_idx ON personal_media_vault(user_id,created_at DESC)");
}
function registerMediaVaultRoutes({app,auth,current,pool}){
  const who=req=>current(req),clean=(v,n)=>String(v??"").trim().slice(0,n),int=v=>Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
  const safeVaultUrl=(raw,req)=>{
    const value=clean(raw,2048);if(!value)throw new Error("Add a media link first.");
    let url;
    if(value.startsWith("/uploads/")){
      if(!/^\/uploads\/[A-Za-z0-9._/-]+$/.test(value)||value.split("/").some(part=>part===".."||part==="."))throw new Error("Invalid media link.");
      url=value;
    }else{
      let parsed;try{parsed=new URL(value);}catch(_){throw new Error("Use a valid media link.");}
      if(parsed.protocol!=="https:")throw new Error("Only secure HTTPS links can be saved.");
      if(parsed.host===req.get("host")&&parsed.pathname.startsWith("/uploads/")){url=parsed.pathname;if(!/^\/uploads\/[A-Za-z0-9._/-]+$/.test(url)||url.split("/").some(part=>part===".."||part==="."))throw new Error("Invalid media link.");}
      else if(["youtube.com","www.youtube.com","youtu.be","www.youtu.be","youtube-nocookie.com","www.youtube-nocookie.com"].includes(parsed.hostname))url=parsed.toString();
      else throw new Error("For privacy, save only this site's uploaded media or YouTube links.");
    }
    const lower=url.toLowerCase();
    const type=/\.(mp4|webm|mov|ogg)(\?|$)/.test(lower)?"video":/\.(gif)(\?|$)/.test(lower)?"gif":/\.(png|jpe?g|webp|avif)(\?|$)/.test(lower)?"image":/youtu/.test(lower)?"video":"link";
    return {url,type};
  };
  app.get("/api/media-vault",auth,async(req,res)=>{
    const r=await pool.query("SELECT id,media_url,title,media_type,created_at FROM personal_media_vault WHERE user_id=$1 ORDER BY created_at DESC LIMIT 300",[Number(who(req).id)]);
    res.json({items:r.rows});
  });
  app.post("/api/media-vault",auth,async(req,res)=>{
    const u=who(req),b=req.body||{};let media;
    try{media=safeVaultUrl(b.url,req);}catch(error){return res.status(400).json({error:error.message});}
    const title=clean(b.title,140);
    const r=await pool.query("INSERT INTO personal_media_vault(user_id,media_url,title,media_type) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,media_url) DO UPDATE SET title=CASE WHEN EXCLUDED.title<>'' THEN EXCLUDED.title ELSE personal_media_vault.title END RETURNING id,media_url,title,media_type,created_at",[Number(u.id),media.url,title,media.type]);
    res.status(201).json({item:r.rows[0]});
  });
  app.delete("/api/media-vault/:id",auth,async(req,res)=>{
    const id=int(req.params.id);if(!id)return res.status(400).json({error:"Invalid vault item."});
    const r=await pool.query("DELETE FROM personal_media_vault WHERE id=$1 AND user_id=$2 RETURNING id",[id,Number(who(req).id)]);
    if(!r.rowCount)return res.status(404).json({error:"Vault item not found."});
    res.json({ok:true});
  });
}
module.exports={initMediaVaultTable,registerMediaVaultRoutes};
