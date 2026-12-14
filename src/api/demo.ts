import { shopTime, startTimes, sum, serviceOptions, type Booking, type Service } from '../booking'
import { ApiError, type BarberApi } from './contract'

const services: Service[] = [
  {
    id: 'cut-basic', name: 'Cắt Tóc', price: 50000, childPrice: 40000,
    description: 'Tư vấn, cắt và tạo kiểu tóc phù hợp với khuôn mặt và phong cách cá nhân.',
  },
  {
    id: 'perm-style', name: 'Uốn Tóc', price: 300000, maxPrice: 450000,
    description: 'Tư vấn kiểu uốn theo yêu cầu, uốn phồng hoặc uốn xoăn, tạo độ bồng bềnh tự nhiên và giúp tóc dễ dàng tạo kiểu.',
  },
  {
    id: 'color-style', name: 'Nhuộm Tóc', price: 300000,
    description: 'Tư vấn màu nhuộm phù hợp với tông da và phong cách cá nhân, nhuộm màu theo yêu cầu (không bao gồm tẩy tóc).',
  },
  {
    id: 'gray-cover', name: 'Nhuộm Phủ Bạc', price: 120000, maxPrice: 170000,
    description: 'Nhuộm che phủ tóc bạc, giúp mái tóc đều màu, tự nhiên và mang lại diện mạo trẻ trung hơn.',
  },
  {
    id: 'bleach', name: 'Tẩy Tóc', price: 200000,
    description: 'Nâng sáng nền tóc, hỗ trợ lên màu chuẩn đối với các tông màu sáng và màu nhuộm thời trang.',
  },
  {
    id: 'straighten', name: 'Duỗi Tóc', price: 150000, maxPrice: 300000,
    description: 'Duỗi thẳng tóc, cải thiện tình trạng tóc xoăn và xù rối, giúp mái tóc suôn mượt, gọn gàng và dễ vào nếp.',
  },
  {
    id: 'side-press', name: 'Ép Side Tóc', price: 200000,
    description: 'Ép sát phần tóc hai bên, khắc phục tình trạng tóc chỉa, giúp mái tóc ôm sát, gọn gàng và cân đối với khuôn mặt.',
  },
]

const storageKey = 'azau.demo.v1'
type Record = Booking & { owner: string }
function read(): Record[] {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '[]')
  } catch {
    throw new ApiError('Không thể đọc lịch thử trên thiết bị này.', 500)
  }
}
function save(records: Record[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(records))
  } catch {
    throw new ApiError('Không thể lưu lịch thử. Hãy cho phép lưu dữ liệu trên trình duyệt.', 500)
  }
}

async function ownerId(phone: string) {
  const bytes = new TextEncoder().encode(phone)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
}

function slots(date: string, records: Record[]) {
  const now = shopTime()
  return startTimes.map((time) => {
    const reserved = records.some((b) => b.date === date && b.time === time && b.status === 'CONFIRMED')
    return { time, available: !reserved && date + 'T' + time > now }
  })
}

export const demo: BarberApi = {
  services: async () => services,
  slots: async (date) => slots(date, read()),
  book: async ({ phone, date, time, serviceIds, partySize }, id) => {
    const owner = await ownerId(phone)
    const records = read()
    const previous = records.find((b) => b.id === id)
    if (previous) return previous
    if (!slots(date, records).some((s) => s.available && s.time === time)) {
      throw new ApiError('Giờ này đã có người đặt hoặc đã qua. Hãy chọn giờ khác.', 409)
    }
    const selected = serviceOptions(services).filter((s) => serviceIds.includes(s.id))
    const booking: Record = { id, owner, date, time, partySize, services: selected, total: sum(selected), status: 'CONFIRMED' }
    save([booking, ...records])
    return booking
  },
  lookup: async phone => {
    const owner = await ownerId(phone)
    return read().filter(b => b.owner === owner)
  },
  cancel: async (key, id) => {
    const records = read()
    const booking = records.find(b => b.id === id && b.id === key)
    if (!booking || booking.date + 'T' + booking.time <= shopTime()) throw new ApiError('Không thể huỷ lịch này.', 409)
    booking.status = 'CANCELLED'
    save(records)
  },
}
