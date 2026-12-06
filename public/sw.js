self.addEventListener("push", (event) => {
  let payload = {};
  try {
    const parsed = event.data?.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      payload = parsed;
    } else if (typeof parsed === "string") {
      payload = { body: parsed };
    }
  } catch {
    payload = { body: event.data?.text() };
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.slice(0, 100)
      : "Church Program Team";
  const body =
    typeof payload.body === "string" && payload.body.trim()
      ? payload.body.slice(0, 300)
      : "A new team announcement is available.";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const targetUrl = new URL("/", self.location.origin).href;
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const windowClient of windows) {
        const client = await windowClient.navigate(targetUrl);
        if (client) {
          return client.focus();
        }
      }

      return self.clients.openWindow(targetUrl);
    })(),
  );
});

// No fetch handler: responses remain network-only and are never cached here.
