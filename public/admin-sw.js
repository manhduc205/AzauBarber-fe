// FCM gửi gói data-only. Một nơi duy nhất hiển thị thông báo dù trang đang mở hay chạy nền.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

async function adminWindows() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return windows.filter(client => new URL(client.url).pathname.startsWith('/admin/'))
}

self.addEventListener('push', event => {
  const data = event.data?.json()?.data
  if (!data || !/^\d+$/.test(data.notificationId)) return
  const id = data.notificationId
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title, {
      body: data.body, icon: '/admin-192.png', tag: 'booking-' + id, data: { id }
    }),
    adminWindows().then(windows => windows.forEach(client => client.postMessage({ type: 'refresh-inbox' })))
  ]))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const id = event.notification.data?.id
  if (!/^\d+$/.test(id)) return
  event.waitUntil((async () => {
    const [client] = await adminWindows()
    if (client) {
      client.postMessage({ type: 'open-notice', id })
      if (!client.focused) await client.focus()
    } else {
      await self.clients.openWindow('/admin/?notice=' + id)
    }
  })())
})
