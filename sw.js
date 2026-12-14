var C="danonny-v2",PRE=["./","./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-180.png"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(PRE)}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(n){return n!==C}).map(function(n){return caches.delete(n)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var r=e.request;if(r.method!=="GET")return;
  var u=new URL(r.url),same=u.origin===location.origin,
  cdn=["www.gstatic.com","fonts.gstatic.com","fonts.googleapis.com"].indexOf(u.hostname)>-1;
  function keep(res){if(res&&res.ok){var cp=res.clone();caches.open(C).then(function(c){c.put(r,cp)})}return res}
  if(same){e.respondWith(fetch(r).then(keep).catch(function(){return caches.match(r).then(function(m){return m||caches.match("./index.html")})}));return}
  if(cdn){e.respondWith(caches.match(r).then(function(m){return m||fetch(r).then(keep)}))}
});
self.addEventListener("push",function(e){
  var d={};try{d=e.data?e.data.json():{}}catch(x){}
  var m=d.data||d.notification||d,t=m.title||"danonny $",b=m.body||"";
  e.waitUntil(self.registration.showNotification(t,{body:b,icon:"icon-192.png",badge:"icon-192.png",tag:"danonny-venc"}))});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(function(l){
    for(var i=0;i<l.length;i++){if("focus" in l[i])return l[i].focus()}
    return clients.openWindow("./")}))});
