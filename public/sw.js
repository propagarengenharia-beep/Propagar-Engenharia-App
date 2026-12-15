// Service worker do PROPAGAR APP: notificações e guarda das fotos no celular.
const FOTOS = "propagar-fotos-v1";
const MAX_FOTOS = 400;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Fotos e vídeos do Supabase vêm com um "token" que muda a cada abertura da tela, e por isso
// o navegador baixava tudo de novo. Aqui a foto fica guardada pelo caminho (sem o token):
// na segunda vez ela abre na hora, sem gastar internet.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (!/\.supabase\.co$/.test(u.hostname) || !u.pathname.includes("/storage/v1/object/sign/")) return;
  if (req.headers.has("range")) return; // vídeo tocando por partes: deixa com o navegador
  const chave = u.origin + u.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(FOTOS);
    const guardada = await cache.match(chave);
    if (guardada) return guardada;
    // Busca em modo CORS (o Supabase permite) para poder guardar; se falhar, segue o caminho normal
    let resp;
    try { resp = await fetch(req.url, { mode: "cors", credentials: "omit" }); } catch { return fetch(req); }
    const tipo = resp.headers.get("content-type") || "";
    if (resp.ok && tipo.startsWith("image/")) {
      cache.put(chave, resp.clone()).then(async () => {
        const ks = await cache.keys();
        for (let i = 0; i < ks.length - MAX_FOTOS; i++) await cache.delete(ks[i]);
      }).catch(() => {});
    }
    return resp;
  })());
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titulo: "PROPAGAR APP", corpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "PROPAGAR APP", {
    body: d.corpo || "", icon: "/icone-192.png", badge: "/icone-192.png", data: { url: d.url || "/" }, tag: d.url || undefined, renotify: true,
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if ("focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
