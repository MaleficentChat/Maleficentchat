const CACHE="maleficent-chat-v43-theme-css-network-first-20261213";
const ASSETS=["/","/style.css","/app.js","/manifest.json","/mc-brand-icon.webp","/mc-app-icon.svg","/robots.txt","/sitemap.xml","/mc-theme.css?v=theme-lock-clean-20261213-6","/mc-theme-system.css?v=full-palette-bridge-20261213-6"];

self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(ASSETS.map(async asset=>{
      try{
        const response=await fetch(asset,{cache:"no-cache"});
        if(response.ok)await cache.put(asset,response);
      }catch(error){console.warn("Optional offline asset skipped:",asset,error);}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  // Never cache API responses: cached empty/stale history made room and private
  // messages appear to disappear after a reload even when PostgreSQL had them.
  if(url.origin===self.location.origin && url.pathname.startsWith("/api/")) return;
  const refreshable=event.request.mode==="navigate" ||
    ["/","/index.html","/app.js","/style.css","/mc-theme.css","/mc-theme-system.css","/manifest.json","/mc-brand-icon.webp","/robots.txt","/sitemap.xml"].includes(url.pathname);

  if(refreshable){
    // Network-first for application code and the page shell prevents a
    // service worker from pinning users to an older deployment indefinitely.
    event.respondWith(
      fetch(new Request(event.request,{cache:"no-cache"}))
        .then(response=>{
          if(response.ok){
            const copy=response.clone();
            caches.open(CACHE).then(cache=>cache.put(event.request,copy)).catch(()=>{});
          }
          return response;
        })
        .catch(()=>caches.match(event.request).then(cached=>cached||Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(cached=>cached||fetch(event.request).then(response=>{
        if(response.ok&&url.origin===self.location.origin){
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(event.request,copy)).catch(()=>{});
        }
        return response;
      }))
  );
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith("maleficent-chat-")&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("push",event=>{
  event.waitUntil((async()=>{
    let payload={title:"Maleficent Chat",body:"You have a new notification",url:"/"};
    try{if(event.data)payload={...payload,...event.data.json()};}catch{try{payload.body=event.data?.text()||payload.body;}catch{}}
    // Always display server push notifications, including when the site is open.
    // The in-page socket and push channels are independent; suppressing push here
    // made the explicit test appear successful while showing nothing in the tray.
    const isPrivateMessage=payload.kind==="private-message";
    await self.registration.showNotification(String(payload.title||"Maleficent Chat").slice(0,100),{
      body:String(payload.body||"You have a new notification").slice(0,200),
      icon:"/mc-brand-icon.webp?v=20261206-2",
      badge:"/mc-brand-icon.webp?v=20261206-2",
      tag:String(payload.tag||"maleficent-chat-notification").slice(0,100),
      renotify:false,
      data:{url:payload.url||"/",kind:payload.kind||"notification",roomId:payload.roomId||null},
      actions:isPrivateMessage?[{action:"reply",title:"Reply"},{action:"open",title:"Open chat"}]:[],
      timestamp:Date.now()
    });
  })());
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const target=event.notification.data?.url||"/";
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if("focus" in client){
        await client.focus();
        if("navigate" in client) await client.navigate(target);
        return;
      }
    }
    if(self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
