// 함께 읽는 열두 달: 알림과 앱 설치를 위한 서비스 워커
// 알림은 소리 없이, 앱 아이콘에는 확인하지 않은 글 개수를 표시해요.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// 앱 설치 조건용 (저장 없이 그대로 인터넷에서 받아요)
self.addEventListener("fetch", () => {});

// 확인하지 않은 글 개수 (앱을 열면 0으로)
const KEY = "./__unread";
async function getUnread() {
  try { const r = await (await caches.open("bc-badge")).match(KEY); return r ? Number(await r.text()) || 0 : 0; } catch (_) { return 0; }
}
async function setUnread(n) {
  try { await (await caches.open("bc-badge")).put(KEY, new Response(String(n))); } catch (_) {}
  try { if (n > 0) await self.navigator.setAppBadge?.(n); else await self.navigator.clearAppBadge?.(); } catch (_) {}
}

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "함께 읽는 열두 달", body: e.data ? e.data.text() : "" }; }
  e.waitUntil((async () => {
    const n = (await getUnread()) + 1;
    await setUnread(n);
    // 아이폰은 알림을 꼭 하나 보여 줘야 해요 (안 보이면 알림 권한이 끊김). 소리·진동은 끔.
    await self.registration.showNotification(n > 1 ? `📚 확인 안 한 글 ${n}개` : (d.title || "함께 읽는 열두 달"), {
      body: d.body || "",
      icon: "icons/icon-192.png",
      badge: "icons/badge-96.png",
      tag: "bookclub",            // 알림창에는 하나로 묶어서 표시
      renotify: false,
      silent: true,
      data: { url: d.url || "./", n },
    });
  })());
});

// 앱 화면에서 "다 봤어요" 신호가 오면 0으로
self.addEventListener("message", (e) => { if (e.data === "clear-badge") e.waitUntil(setUnread(0)); });

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of list) {
      if (c.url.startsWith(self.registration.scope)) { await c.focus(); c.navigate(url); return; }
    }
    await self.clients.openWindow(url);
  })());
});
