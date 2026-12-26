const CACHE="maleficent-chat-v64-filter-list-rows-20261226";

// Do not pre-download the multi-megabyte application bundles during service-worker
// installation. Versioned JS/CSS are cached on first use and reused thereafter.
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    await caches.open(CACHE);
    await self.skipWaiting();
  })());
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  const sameOrigin=url.origin===self.location.origin;

  // Never cache API responses: stale history can make room and private messages
  // appear to disappear after a reload. Socket traffic is also left untouched.
  if(sameOrigin&&(url.pathname.startsWith("/api/")||url.pathname.startsWith("/socket.io/")))return;

  const isScriptOrStyle=sameOrigin&&["script","style"].includes(event.request.destination);
  const hasImmutableVersion=url.searchParams.has("v")||url.searchParams.has("version");

  // HTML changes the version query whenever an asset changes. Such URLs are
  // immutable: serve the exact cached build immediately, fetching only on a miss.
  if(isScriptOrStyle&&hasImmutableVersion){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(event.request);
      if(cached)return cached;
      try{
        const response=await fetch(event.request);
        if(response.ok)await cache.put(event.request,response.clone());
        return response;
      }catch{
        return cached||Response.error();
      }
    })());
    return;
  }

  // Keep the document shell and unversioned executable assets network-first so
  // deployments and emergency fixes are picked up without stale-code mixing.
  const refreshable=sameOrigin&&(
    event.request.mode==="navigate"||
    ["script","style"].includes(event.request.destination)||
    /\\.(?:js|css|html)$/i.test(url.pathname)||
    ["/","/index.html","/manifest.json","/mc-brand-icon.webp","/robots.txt","/sitemap.xml"].includes(url.pathname)
  );
  if(refreshable){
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

  // Images and other non-API static resources retain cache-first behavior.
  event.respondWith(
    caches.match(event.request)
      .then(cached=>cached||fetch(event.request).then(response=>{
        if(response.ok&&sameOrigin){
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
