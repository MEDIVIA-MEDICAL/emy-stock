// Emy Stock - تنبيهات القطع الجديدة (بتشتغل في الخلفية لما المتجر يكون متثبّت على الشاشة الرئيسية)
const SHEET = new URL(self.location).searchParams.get("sheet");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

function parseCSV(text) {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
        else if (c === '"') q = true;
        else if (c === ",") { row.push(cur); cur = ""; }
        else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; rows.push(row); row = []; }
        else cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
}

async function check() {
    if (!SHEET) return;
    const res = await fetch("https://docs.google.com/spreadsheets/d/" + SHEET + "/gviz/tq?tqx=out:csv&t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const rows = parseCSV(await res.text());
    const ti = rows.shift().map(h => h.trim().toLowerCase()).indexOf("title");
    if (ti < 0) return;
    const now = rows.map(r => (r[ti] || "").trim()).filter(t => t && !/^(بانر|banner)$/i.test(t));
    const cache = await caches.open("emy-meta"), m = await cache.match("seen");
    if (!m) { await cache.put("seen", new Response(JSON.stringify(now))); return; }
    const seen = new Set(await m.json());
    const fresh = now.filter(t => !seen.has(t));
    if (!fresh.length) return;
    await cache.put("seen", new Response(JSON.stringify([...new Set(now.concat([...seen]))])));
    if (self.Notification && Notification.permission === "granted")
        await self.registration.showNotification("Emy Stock 🤍", {
            body: fresh.length === 1 ? "وصل جديد: " + fresh[0] : "وصل " + fresh.length + " قطع جديدة، تعالي شوفيها",
            icon: "icon-192.png", badge: "icon-192.png", tag: "emy-new", renotify: true
        });
    if (self.navigator && navigator.setAppBadge) navigator.setAppBadge(fresh.length).catch(() => {});
}

self.addEventListener("periodicsync", e => { if (e.tag === "check-new") e.waitUntil(check().catch(() => {})); });
self.addEventListener("notificationclick", e => {
    e.notification.close();
    e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => { for (const c of l) if ("focus" in c) return c.focus(); return self.clients.openWindow("./"); }));
});
