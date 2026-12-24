import { base, request, isDemo } from './api'
import { configureTimes, openingHours } from './booking'

export const shop = {
  open: '08:00',
  close: '20:00',
  interval: 20,
  capacity: 50,
  closedDates: [] as string[],
  breaks: [] as { date: string; start: string; end: string }[],
  name: 'Anh Zậu Barber Shop',
  address: 'Xóm 1, thôn/1 Thạch Thán, Quốc Oai, Hà Nội',
  phone: '0378808430',
  hours: openingHours,
  maps: 'https://maps.app.goo.gl/kZmnboE24zkABfim9',
  mapEmbed: 'https://www.google.com/maps?cid=14725286289002940995&hl=vi&z=17&output=embed',
  facebook: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com/bao.cong.16100',
  tiktok: import.meta.env.VITE_TIKTOK_URL || 'https://www.tiktok.com/@trongbach5',
  zalo: import.meta.env.VITE_ZALO_URL || 'https://zalo.me/0378808430',
}

export const slides = [
  {
    image: 'studio',
    alt: 'Không gian Barber Studio hiện đại',
    tag: '20 PHÚT CHUẨN FORM',
    title: 'Đặt lịch cắt tóc nhanh, đến là cắt ngay',
    mobile: 'Đặt lịch nhanh, đến là cắt ngay',
    text: 'Không cần chờ đợi. Mỗi khung giờ cách nhau 20 phút chuẩn xác cho một trải nghiệm gọn gàng và chỉn chu.',
  },
  {
    image: 'wash',
    alt: 'Gội xả thư giãn tại Barber Studio',
    tag: 'GỘI XẢ THƯ GIÃN',
    title: 'Thư giãn trọn vẹn sau giờ làm việc',
    mobile: 'Thư giãn trọn vẹn sau giờ làm',
    text: 'Combo cắt gội ráy tai êm ái, khăn nóng và tinh dầu bạc hà giúp bạn sảng khoái tức thì.',
  },
  {
    image: 'styling',
    alt: 'Tạo kiểu chuẩn salon tại Barber Studio',
    tag: 'TẠO KIỂU CHUYÊN NGHIỆP',
    title: 'Tư vấn kiểu tóc hợp khuôn mặt',
    mobile: 'Tư vấn kiểu tóc hợp khuôn mặt',
    text: 'Đội ngũ thợ lành nghề giúp bạn chọn form tóc gọn gàng, dễ vuốt nếp mỗi sáng.',
  },
]

export const styles: Style[] = [
  ['quiff', 'Quiff', 'Mái vuốt dựng cao ra trước, hai bên gọn.', 'Mái vuốt dựng nổi bật'],
  ['side-swept', 'Side swept', 'Mái dài vuốt lệch mềm mại, trẻ trung.', 'Mái dài vuốt lệch'],
  ['sport', 'Sport', 'Ngắn gọn, mát mẻ, hợp người năng động.', 'Ngắn gọn, mát mẻ'],
  ['layer', 'Layer', 'Tỉa nhiều tầng tạo độ phồng tự nhiên.', 'Tỉa nhiều tầng phồng'],
  ['mohican', 'Mohican', 'Hai bên cắt sát, phần giữa dựng cá tính.', 'Cắt sát hai bên'],
  ['side-part', 'Side Part', 'Rẽ ngôi gọn gàng, lịch lãm đi làm.', 'Rẽ ngôi lịch lãm'],
  ['crop', 'Textured Crop', 'Cắt tỉa gọn gàng, giữ nếp cả ngày.'],
].map(([image, name, description, shortText]) => ({ image, name, description, shortText: shortText || description }))
export const work = ['side-swept', 'side-part', 'quiff', 'mohican', 'layer']
export const workExtras = new Map<string, string[]>()
const pictures: Record<string, string> = {}
export function photo(name: string) {
  const src = pictures[name] || name
  if (src.startsWith('/api/v1/')) return base + src.slice(7)
  return src.startsWith('/') ? src : '/images/' + src + '.webp'
}
export let reminder = 'Bạn nên đến barber trước 5 phút theo lịch hẹn.'

export type Style = { image: string; extraImages?: string[]; name: string; description: string; shortText: string }
export function stylePhotos(style: Style) {
  return [style.image, ...(style.extraImages ?? [])]
}

export type Settings = Omit<typeof shop, 'hours'> & {
  closureOrder?: string[]
  reminder: string
  logo: string; shopImage: string; customerImage: string
  slides: typeof slides; styles: Style[]; work: string[]; workExtras?: Record<string, string[]>
}

// Nạp trước lần render đầu, giữ dữ liệu mẫu khi chạy demo.
export async function loadShop() {
  if (isDemo) return
  const data = await request<Settings>('/shop')
  configureTimes(data.open, data.close, data.interval)
  Object.assign(shop, data, { closedDates: data.closedDates ?? [], breaks: data.breaks ?? [], hours: data.open + ' – ' + data.close })
  Object.assign(pictures, { logo: data.logo, shop: data.shopImage, customer: data.customerImage })
  reminder = data.reminder
  const format = (s: string) => s.replaceAll('{interval}', String(data.interval))
  slides.splice(0, slides.length, ...data.slides.map(s => ({ ...s, tag: format(s.tag), text: format(s.text) })))
  styles.splice(0, styles.length, ...data.styles)
  work.splice(0, work.length, ...data.work)
  workExtras.clear()
  for (const [cover, extras] of Object.entries(data.workExtras ?? {})) workExtras.set(cover, extras)
  document.title = data.name + ' · Đặt lịch cắt tóc'
}
