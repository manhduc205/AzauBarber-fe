import { openDB } from 'idb'
import { ApiError, base, isDemo, request } from './api'

type Session = { accessToken: string; rememberedId?: string }
type Device = { id: string; key: CryptoKey }

function openDevices() {
  return openDB('azau-admin', 1, { upgrade(db) { db.createObjectStore('devices') } })
}
let connection: ReturnType<typeof openDevices> | undefined
const database = () => connection ??= openDevices()

async function readDevice(): Promise<Device | undefined> {
  if (isDemo) return
  try {
    const db = await database()
    return await db.get('devices', base)
  } catch {
    return undefined
  }
}

export async function hasDevice() {
  return !!(await readDevice())
}

const encode = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
let current = ''
let resuming: Promise<string> | undefined

export async function login(phone: string, password: string) {
  const pair = await crypto.subtle?.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']
  ).catch(() => null)
  const publicKey = pair ? encode(await crypto.subtle.exportKey('spki', pair.publicKey)) : undefined
  const session = await request<Session>('/admin/login', { method: 'POST', body: { phone, password, publicKey } })
  if (pair && session.rememberedId) {
    // Chỉ ghi khóa không thể xuất ra. Mật khẩu và access token không lưu xuống ổ đĩa.
    const device: Device = { id: session.rememberedId, key: pair.privateKey }
    await database().then(db => db.put('devices', device, base)).catch(() => {
      alert('Trình duyệt không cho lưu thiết bị. Phiên này chỉ dùng được trong tab hiện tại.')
    })
  }
  current = session.accessToken
}

export async function forgetDevice() {
  current = ''
  await database().then(db => db.delete('devices', base)).catch(() => {})
}

async function resume() {
  const device = await readDevice()
  if (!device) return ''
  try {
    const { challenge } = await request<{ challenge: string }>('/admin/session/challenge', { method: 'POST' })
    const proof = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' },
      device.key, new TextEncoder().encode(challenge))
    const session = await request<Session>('/admin/session/restore', {
      method: 'POST', body: { id: device.id, challenge, signature: encode(proof) },
    })
    current = session.accessToken
    return current
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error
    await forgetDevice()
    return ''
  }
}

export function restoreSession() {
  resuming ??= resume().finally(() => { resuming = undefined })
  return resuming
}

// Các yêu cầu cùng lúc chỉ cần khôi phục phiên một lần khi API khởi động lại.
export async function adminRequest<T>(path: string, method: string, body?: object): Promise<T> {
  const token = current
  try {
    return await request<T>(path, { method, body, token })
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error
    if (token === current) await restoreSession()
    if (!current || current === token) throw error
    return request<T>(path, { method, body, token: current })
  }
}
