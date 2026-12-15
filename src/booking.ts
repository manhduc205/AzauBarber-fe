export interface Service {
  id: string
  name: string
  description: string
  price: number
  maxPrice?: number | null
  childPrice?: number | null
}

export interface Slot {
  time: string
  available: boolean
}

export interface BookingRequest {
  customerName?: string
  phone: string
  partySize: number
  date: string
  time: string
  serviceIds: string[]
}

export interface Booking {
  customerName?: string
  id: string
  partySize: number
  date: string
  time: string
  services: Service[]
  total: number
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'
}

const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const quick = ['Hôm nay', 'Ngày mai', 'Ngày kia']

const open = 8 * 60
const close = 20 * 60
const interval = 20
function hhmm(minutes: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}

export const openingHours = hhmm(open) + ' – ' + hhmm(close)
export const startTimes = Array.from({ length: (close - open) / interval }, (_, i) => hhmm(open + i * interval))

export function configureTimes(opening: string, closing: string, step: number) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  const first = minutes(opening)
  const count = Math.ceil((minutes(closing) - first) / step)
  startTimes.splice(0, startTimes.length, ...Array.from({ length: count }, (_, i) => hhmm(first + i * step)))
}

// Vietnam stays at UTC+7 year-round, regardless of the browser time zone.
export function shopTime(now = Date.now()) {
  return new Date(now + 7 * 3600000).toISOString().slice(0, 16)
}

export function week(today: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today + 'T00:00:00Z')
    date.setUTCDate(date.getUTCDate() + i)
    const iso = date.toISOString().slice(0, 10)
    const day = date.getUTCDay()
    return {
      iso,
      short: displayDate(iso).slice(0, 5),
      weekday: weekdays[day],
      code: day ? 'T' + (day + 1) : 'CN',
      weekend: day === 0 || day === 6,
      label: quick[i] ?? weekdays[day],
    }
  })
}

export type Day = ReturnType<typeof week>[number]
export const displayDate = (iso: string) => iso.split('-').reverse().join('/')
export const displayTime = (time: string) => time.replace(':', 'h')
export const money = (value: number) => value.toLocaleString('vi-VN') + 'đ'
export const sum = (services: Service[]) => services.reduce((n, s) => n + s.price, 0)

export function phoneNumber(value: string) {
  const phone = value.replace(/[\s.-]/g, '').replace(/^\+84/, '0')
  return /^0[35789]\d{8}$/.test(phone) ? phone : ''
}

export function serviceOptions(items: Service[]) {
  return items.flatMap(s => s.childPrice == null ? [s] : [s, {
    ...s, id: s.id + ':child', name: s.name + ' trẻ em', price: s.childPrice, maxPrice: null, childPrice: null,
  }])
}

export const maxTotal = (items: Service[]) => items.reduce((total, s) => total + (s.maxPrice ?? s.price), 0)
export const priceText = (price: number, max?: number | null) =>
  max && max > price ? price.toLocaleString('vi-VN') + ' – ' + money(max) : money(price)
export const ticketPrice = (b: Booking) => b.status === 'COMPLETED' ? money(b.total) : priceText(b.total, maxTotal(b.services))

export function cancellationKey(id: string) {
  try {
    return localStorage.getItem('azau.cancel.' + id)
  } catch {
    return null
  }
}
