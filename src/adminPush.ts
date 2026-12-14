import type { AdminApi } from './Admin'

export type PushConfig = {
  apiKey: string
  projectId: string
  appId: string
  messagingSenderId: string
  vapidKey: string
}

const key = 'azau.admin.device'
export function deviceId() {
  try { return localStorage.getItem(key) } catch { return null }
}

export function adminWorker() {
  return navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin/' })
}

export function supportsPush() {
  return window.isSecureContext && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator
}

async function messaging(config: PushConfig) {
  const [{ getApps, initializeApp }, sdk] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
  if (!await sdk.isSupported()) throw new Error('unsupported')
  const app = getApps().find(app => app.name === 'azau') ?? initializeApp(config, 'azau')
  return { sdk, client: sdk.getMessaging(app) }
}

let syncing: Promise<void> | undefined
export function syncDevice(call: AdminApi, config: PushConfig) {
  if (syncing) return syncing
  syncing = (async () => {
    const device = deviceId() ?? crypto.randomUUID()
    const { sdk, client } = await messaging(config)
    const registration = await adminWorker()
    const token = await sdk.getToken(client, {
      vapidKey: config.vapidKey, serviceWorkerRegistration: registration
    })
    if (!token) throw new Error('no-token')
    const deviceType = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'IOS' :
      /Android/.test(navigator.userAgent) ? 'ANDROID' : 'WEB'
    localStorage.setItem(key, device)
    await call('/devices', 'PUT', { deviceId: device, token, deviceType })
  })().finally(() => { syncing = undefined })
  return syncing
}

export async function disableDevice(call: AdminApi, config?: PushConfig) {
  await syncing?.catch(() => {})
  const id = deviceId()
  if (id) await call('/devices/' + id, 'DELETE')
  localStorage.removeItem(key)
  if (config && supportsPush()) {
    const { sdk, client } = await messaging(config)
    await sdk.deleteToken(client)
  }
}

export async function logoutPath() {
  await syncing?.catch(() => {})
  const id = deviceId()
  return '/auth/logout' + (id ? '?deviceId=' + id : '')
}
