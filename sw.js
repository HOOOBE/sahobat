// يحفظ ملفات التطبيق على الجهاز حتى يشتغل بدون نت.
// عند وجود نت يجلب أحدث نسخة، وعند انقطاعه يفتح النسخة المحفوظة.
const CACHE = "withdrawals-v9.6";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./lib/html2canvas.min.js", "./lib/jspdf.umd.min.js", "./lib/pdfjs.min.js", "./lib/pdfjs.worker.min.js", "./fonts/cairo-arabic-400-normal.woff2", "./fonts/cairo-latin-400-normal.woff2", "./fonts/cairo-arabic-500-normal.woff2", "./fonts/cairo-latin-500-normal.woff2", "./fonts/cairo-arabic-600-normal.woff2", "./fonts/cairo-latin-600-normal.woff2", "./fonts/cairo-arabic-700-normal.woff2", "./fonts/cairo-latin-700-normal.woff2", "./fonts/cairo-arabic-800-normal.woff2", "./fonts/cairo-latin-800-normal.woff2", "./fonts/almarai-arabic-400-normal.woff2", "./fonts/almarai-arabic-700-normal.woff2", "./fonts/almarai-arabic-800-normal.woff2", "./fonts/almarai-latin-400-normal.woff2", "./fonts/almarai-latin-700-normal.woff2", "./fonts/almarai-latin-800-normal.woff2", "./fonts/plex-arabic-400-normal.woff2", "./fonts/plex-arabic-500-normal.woff2", "./fonts/plex-arabic-600-normal.woff2", "./fonts/plex-arabic-700-normal.woff2", "./fonts/plex-latin-400-normal.woff2", "./fonts/plex-latin-500-normal.woff2", "./fonts/plex-latin-600-normal.woff2", "./fonts/plex-latin-700-normal.woff2", "./fonts/tajawal-arabic-400-normal.woff2", "./fonts/tajawal-arabic-500-normal.woff2", "./fonts/tajawal-arabic-700-normal.woff2", "./fonts/tajawal-arabic-800-normal.woff2", "./fonts/tajawal-latin-400-normal.woff2", "./fonts/tajawal-latin-500-normal.woff2", "./fonts/tajawal-latin-700-normal.woff2", "./fonts/tajawal-latin-800-normal.woff2", "./logo.webp", "./bg/c-s-l.webp","./bg/c-s-d.webp","./bg/c-t-l.webp","./bg/c-t-d.webp","./bg/c-b-l.webp","./bg/c-b-d.webp","./bg/a-s-l.webp","./bg/a-s-d.webp","./bg/a-t-l.webp","./bg/a-t-d.webp","./bg/a-b-l.webp","./bg/a-b-d.webp", "./apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE && n !== "wd-data").map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.pathname.endsWith("/__xp")) return;
  // اتصالات المزامنة (Firestore) تمر مباشرة بدون كاش
  if (u.origin !== location.origin && u.hostname !== "www.gstatic.com") return;
  e.respondWith(
    // نطلب دائمًا أحدث نسخة من السيرفر (بدون كاش المتصفح) حتى توصل التحديثات فورًا
    (new URL(e.request.url).origin === location.origin ? fetch(e.request.url, { cache: "no-cache" }) : fetch(e.request)).then(r => {
      if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match("./index.html")))
  );
});

// فحص الصلاحية بالخلفية (كروم أندرويد، للتطبيق المثبت فقط، مرة كل ~12 ساعة حسب النظام)
function dNum(k) { const p = k.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; }
function todayKey() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
async function checkXp() {
  if (self.Notification && self.Notification.permission !== "granted") return;
  const c = await caches.open("wd-data");
  const r = await c.match("./__xp"); if (!r) return;
  const { xp, xpd, xpw, cats } = await r.json();
  const wOf = n => (xpw && typeof xpw[n] === "number") ? xpw[n] : xpd;
  const items = new Set([].concat(...cats));
  const t = dNum(todayKey());
  const l = Object.keys(xp).filter(n => items.has(n)).map(n => ({ n, d: dNum(xp[n]) - t })).filter(x => x.d <= wOf(x.n)).sort((a, b) => a.d - b.d);
  if (!l.length) return;
  const last = await c.match("./__nt");
  if (last && (await last.text()) === todayKey()) return;
  await c.put("./__nt", new Response(todayKey()));
  const out = l.filter(x => x.d <= 0).length, soon = l.length - out;
  await self.registration.showNotification("⏳ تنبيه صلاحية المواد", {
    body: (out ? out + " مادة منتهية أو تنتهي اليوم. " : "") + (soon ? soon + " مادة قريبة الانتهاء. " : "") + "\n" +
      l.slice(0, 4).map(x => "• " + x.n + " (" + (x.d < 0 ? "منتهية" : x.d === 0 ? "اليوم" : x.d + " يوم") + ")").join("\n"),
    icon: "icon-192.png", badge: "icon-192.png", tag: "wd-xp", lang: "ar", dir: "rtl"
  });
}
self.addEventListener("periodicsync", e => { if (e.tag === "wd-xp") e.waitUntil(checkXp().catch(() => {})); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(w => w.length ? w[0].focus() : self.clients.openWindow("./")));
});
