import { useEffect, useState } from 'react'
import type { Panel } from '../Admin'
import { photo, type Settings } from '../content'

type Config = { revision: number; settings: Settings }
const details = {
  name: 'Tên cửa hàng', phone: 'Số điện thoại', address: 'Địa chỉ', reminder: 'Lời nhắc trên phiếu',
  maps: 'Liên kết chỉ đường', mapEmbed: 'Google Maps nhúng (URL)', facebook: 'Facebook', tiktok: 'TikTok', zalo: 'Zalo',
}
const slideFields = { title: 'Tiêu đề', mobile: 'Tiêu đề trên điện thoại', tag: 'Nhãn', text: 'Nội dung', alt: 'Mô tả ảnh' }

type EditorProps = Panel & { tab: number; dirty: boolean; setDirty: (value: boolean) => void }

export default function ShopEditor({ call, run, busy, tab, dirty, setDirty }: EditorProps) {
  const [config, setConfig] = useState<Config>()
  const [saved, setSaved] = useState(false)
  useEffect(() => { void run(async () => setConfig(await call('/shop'))) }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (!config) return <p>{busy && 'Đang tải…'}</p>
  const s = config.settings
  function update(patch: Partial<Settings>) {
    setConfig(current => current && ({ ...current, settings: { ...current.settings, ...patch } }))
    setSaved(false)
    setDirty(true)
  }

  function image(label: string, src: string, change: (url: string) => void) {
    return <div className="flex flex-wrap items-center gap-3">
      {src && <img className="size-24 rounded-md border border-line object-cover" src={photo(src)} alt={label} />}
      <label>{label}
        <input type="file" accept="image/jpeg,image/png" className="mt-2 block w-full text-caption" disabled={busy}
          onChange={e => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            if (file.size > 5242880) return alert('Ảnh quá lớn. Dung lượng tối đa là 5 MB.')
            const form = new FormData()
            form.append('file', file)
            void run(async () => change((await call<{ url: string }>('/images', 'POST', form)).url))
          }} />
      </label>
    </div>
  }

  function text(label: string, value: string, change: (v: string) => void) {
    return <label key={label}>{label}<input className="field" required value={value} onChange={e => change(e.target.value)} /></label>
  }

  function order<T>(items: T[], i: number, change: (items: T[]) => void, min = 0) {
    function move(to: number) {
      const next = [...items]
      next.splice(to, 0, ...next.splice(i, 1))
      change(next)
    }
    return <div className="flex gap-2">
      <button type="button" className="secondary" disabled={!i} onClick={() => move(i - 1)}>Lên</button>
      <button type="button" className="secondary" disabled={i === items.length - 1} onClick={() => move(i + 1)}>Xuống</button>
      <button type="button" className="secondary text-error" disabled={items.length <= min}
        onClick={() => change(items.filter((_, index) => index !== i))}>Gỡ</button>
    </div>
  }

  return <form className="space-y-4" onSubmit={e => {
    e.preventDefault()
    void run(async () => {
      setConfig(await call('/shop', 'PUT', config))
      setSaved(true)
      setDirty(false)
    })
  }}>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      {tab === 3 && <div className="box grid gap-5 sm:grid-cols-2">
        <label>Mở cửa<input required className="field" type="time" value={s.open} onChange={e => update({ open: e.target.value })} /></label>
        <label>Đóng cửa<input required className="field" type="time" value={s.close} onChange={e => update({ close: e.target.value })} /></label>
        <label>Khoảng cách giữa các giờ (phút)<input required className="field" type="number" min={5} max={240}
          value={s.interval || ''} onChange={e => update({ interval: Number(e.target.value) })} /></label>
        <label>Số người tối đa mỗi nhóm<input required className="field" type="number" min={1} max={50}
          value={s.capacity || ''} onChange={e => update({ capacity: Number(e.target.value) })} /></label>
        <p className="text-muted sm:col-span-2">Mỗi khung giờ chỉ nhận một nhóm. Áp dụng cho cả tuần. Phiếu đã đặt giữ nguyên giờ hẹn. Thời lượng từng gói được chỉnh ở mục Dịch vụ.</p>
      </div>}
      {tab >= 4 && <p className="text-muted">Ảnh JPG hoặc PNG, tối đa 5 MB và 24 megapixel. Bấm lưu để hiển thị trên trang chủ.</p>}
      {tab === 4 && <>
        {s.styles.map((item, i) => {
          const edit = (value: Partial<typeof item>) => update({ styles: s.styles.with(i, { ...item, ...value }) })
          return <div className="box grid gap-4 md:grid-cols-2" key={i}>
            {image('Ảnh kiểu tóc', item.image, image => edit({ image }))}
            {text('Tên kiểu tóc', item.name, name => edit({ name }))}
            {text('Mô tả', item.description, description => edit({ description }))}
            {text('Mô tả trên điện thoại', item.shortText, shortText => edit({ shortText }))}
            {order(s.styles, i, styles => update({ styles }))}
          </div>
        })}
        <div className="box">{image('Thêm kiểu tóc', '', image => update({
          styles: [...s.styles, { image, name: '', description: '', shortText: '' }],
        }))}</div>
      </>}
      {tab === 5 && <>
        <div className="box">{image('Thêm ảnh Dấu ấn Barber', '', src => update({ work: [src, ...s.work] }))}</div>
        {s.work.map((src, i) => <div className="box flex flex-wrap items-center justify-between gap-4" key={i}>
          {image('Đổi ảnh ' + (i + 1), src, value => update({ work: s.work.with(i, value) }))}
          {order(s.work, i, work => update({ work }))}
        </div>)}
      </>}
      {tab === 6 && <>
        <p>Dùng <code>{'{interval}'}</code> trong nhãn hoặc nội dung để tự cập nhật số phút giữa các khung giờ.</p>
        {s.slides.map((item, i) => {
          const edit = (value: Partial<typeof item>) => update({ slides: s.slides.with(i, { ...item, ...value }) })
          return <div key={i} className="box grid gap-4 md:grid-cols-2">
            {image('Ảnh banner', item.image, image => edit({ image }))}
            {(Object.keys(slideFields) as (keyof typeof slideFields)[]).map(k => text(slideFields[k], item[k], v => edit({ [k]: v })))}
            {order(s.slides, i, slides => update({ slides }), 1)}
          </div>
        })}
        <div className="box">{image('Thêm banner', '', image => update({
          slides: [...s.slides, { image, title: '', mobile: '', tag: '', text: '', alt: '' }],
        }))}</div>
      </>}
      {tab === 7 && <div className="box grid gap-4 md:grid-cols-2">
        {(Object.keys(details) as (keyof typeof details)[]).map(k => text(details[k], s[k], v => update({ [k]: v })))}
        {image('Logo', s.logo, logo => update({ logo }))}
        {image('Ảnh cửa hàng', s.shopImage, shopImage => update({ shopImage }))}
        {image('Ảnh đại diện khách', s.customerImage, customerImage => update({ customerImage }))}
      </div>}
    </fieldset>
    <div className="sticky bottom-2 flex flex-wrap items-center justify-end gap-3 rounded-lg border border-line bg-white p-3 shadow-sm">
      {saved && <span role="status" className="text-success">Đã lưu thay đổi</span>}
      {dirty && <span className="text-muted">Có thay đổi chưa lưu</span>}
      <button className="action" disabled={busy || !dirty}>{busy ? 'Đang xử lý…' : 'Lưu thay đổi'}</button>
    </div>
  </form>
}
