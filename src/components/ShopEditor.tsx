import { useEffect, useRef, useState } from 'react'
import type { Panel } from '../Admin'
import { ApiError } from '../api'
import { photo, stylePhotos, type Settings } from '../content'

type Config = { revision: number; settings: Settings }
const details = {
  name: 'Tên cửa hàng', phone: 'Số điện thoại', address: 'Địa chỉ', reminder: 'Lời nhắc trên phiếu',
  maps: 'Liên kết chỉ đường', mapEmbed: 'Google Maps nhúng (URL)', facebook: 'Facebook', tiktok: 'TikTok', zalo: 'Zalo',
}
const slideFields = { title: 'Tiêu đề', mobile: 'Tiêu đề trên điện thoại', tag: 'Nhãn', text: 'Nội dung', alt: 'Mô tả ảnh' }

function replaceAt<T>(list: T[], index: number, item: T) {
  return list.map((value, i) => i === index ? item : value)
}

function Star() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
    <path d="m12 2 3.2 6.5 7.2 1.1-5.2 5.1 1.2 7.2L12 18.5l-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1.1z" />
  </svg>
}

function AlbumStrip({ label, photos, change }: { label: string; photos: string[]; change: (photos: string[]) => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const previousSize = useRef(photos.length)
  useEffect(() => {
    const el = strip.current
    if (el && photos.length > previousSize.current) el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' })
    previousSize.current = photos.length
  }, [photos.length])

  return <div className="album-strip" ref={strip}>
    {photos.map((src, i) => {
      const others = () => photos.filter((_, index) => index !== i)
      return <div key={src} className="album-thumb">
        <img src={photo(src)} alt={label + ' ' + (i + 1)} loading="lazy" className="size-full object-cover" />
        {photos.length > 1 && <button type="button" aria-label={'Gỡ ảnh ' + (i + 1)}
          className="thumb-remove" onClick={() => change(others())}>×</button>}
        {i === 0
          ? <span className="thumb-main"><Star />Ảnh chính</span>
          : <button type="button" className="thumb-star" aria-label={'Chọn ảnh ' + (i + 1) + ' làm đại diện'}
              title="Chọn làm ảnh chính" onClick={() => change([src, ...others()])}><Star /></button>}
      </div>
    })}
  </div>
}

type EditorProps = Panel & { tab: number; dirty: boolean; setDirty: (value: boolean) => void }

export default function ShopEditor({ call, run, busy, tab, dirty, setDirty, notice }: EditorProps) {
  const [config, setConfig] = useState<Config>()
  const [progress, setProgress] = useState('')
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

  function upload(label: string, change: (urls: string[]) => void, limit = 1, multiple = false, count?: number) {
    return <label className="relative min-w-0 max-w-full cursor-pointer rounded-sm focus-within:ring-2">{label}
      <span aria-hidden="true" className="mt-1.5 flex items-center gap-2 text-caption">
        <span className="rounded-sm border border-line bg-panel px-3 py-2">Chọn tệp</span>
        <span className="text-muted">{count == null ? 'JPG, PNG' : count + ' / 20 ảnh'}</span>
      </span>
      <input type="file" aria-label={label} multiple={multiple} accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        disabled={busy} onChange={event => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (!files.length) return
          if (files.length > limit) return alert('Chỉ có thể thêm tối đa ' + limit + ' ảnh.')
          if (files.some(file => file.size > 20 * 1024 * 1024)) return alert('Mỗi ảnh tối đa 20 MB.')
          setSaved(false)
          void run(async () => {
            const urls: string[] = []
            try {
              for (const [index, file] of files.entries()) {
                setProgress('Đang tải ảnh ' + (index + 1) + '/' + files.length)
                const form = new FormData()
                form.append('file', file)
                try {
                  urls.push((await call<{ url: string }>('/images', 'POST', form)).url)
                } catch (error) {
                  const reason = error instanceof ApiError ? error.message : 'Kiểm tra kết nối rồi thử lại.'
                  throw new ApiError('Không tải được ' + file.name + '. ' + reason, 400)
                }
              }
            } finally {
              setProgress('')
              if (urls.length) change(urls)
            }
          })
        }} />
    </label>
  }

  function image(label: string, src: string, change: (url: string) => void) {
    return <div className="flex flex-wrap items-center gap-3">
      {src && <img className="size-24 rounded-md border border-line object-cover" src={photo(src)} alt={label} />}
      {upload(label, ([url]) => change(url))}
    </div>
  }

  function album(label: string, photos: string[], change: (photos: string[]) => void) {
    return <div className="album-editor">
      <AlbumStrip key={photos[0]} photos={photos} label={label} change={change} />
      {photos.length < 20
        ? upload(label, urls => change([...photos, ...urls]), 20 - photos.length, true, photos.length)
        : <span className="shrink-0 text-caption text-muted">Đủ 20 ảnh</span>}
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
      {tab >= 4 && <p className="text-muted">Ảnh JPG hoặc PNG, tối đa 20 MB mỗi ảnh và 100 megapixel. Bấm lưu để hiển thị trên trang chủ.</p>}
      {tab === 4 && <>
        {s.styles.map((item, i) => {
          const edit = (value: Partial<typeof item>) => update({ styles: replaceAt(s.styles, i, { ...item, ...value }) })
          return <div className="box grid gap-4 md:grid-cols-2" key={i}>
            <div className="grid min-w-0 items-start gap-4 md:col-span-2 md:grid-cols-[minmax(0,1fr)_27%]">
              {album('Thêm ảnh kiểu tóc', stylePhotos(item), ([image, ...extraImages]) => edit({ image, extraImages }))}
              {text('Tên kiểu tóc', item.name, name => edit({ name }))}
            </div>
            {text('Mô tả', item.description, description => edit({ description }))}
            {text('Mô tả trên điện thoại', item.shortText, shortText => edit({ shortText }))}
            {order(s.styles, i, styles => update({ styles }))}
          </div>
        })}
        <div className="box">{upload('Thêm kiểu tóc', ([image, ...extraImages]) => update({
          styles: [...s.styles, { image, extraImages, name: '', description: '', shortText: '' }],
        }), 20, true)}</div>
      </>}
      {tab === 5 && <>
        {s.work.length < 100 && <div className="box">{upload('Thêm ảnh Dấu ấn Barber', urls => update({ work: [...urls, ...s.work] }),
          100 - s.work.length, true)}</div>}
        {s.work.map((cover, i) => {
          const photos = [cover, ...(s.workExtras?.[cover] ?? [])]
          function saveWork(work: string[], extra?: string[]) {
            const workExtras = { ...s.workExtras }
            if (!work.includes(cover)) delete workExtras[cover]
            if (extra) {
              if (extra.length) workExtras[work[i]] = extra
              else delete workExtras[work[i]]
            }
            update({ work, workExtras })
          }
          return <div className="box grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto]" key={cover}>
            {album('Thêm ảnh vào bộ ' + (i + 1), photos, ([image, ...extra]) => saveWork(replaceAt(s.work, i, image), extra))}
            {order(s.work, i, saveWork)}
          </div>
        })}
      </>}
      {tab === 6 && <>
        <p>Dùng <code>{'{interval}'}</code> trong nhãn hoặc nội dung để tự cập nhật số phút giữa các khung giờ.</p>
        {s.slides.map((item, i) => {
          const edit = (value: Partial<typeof item>) => update({ slides: replaceAt(s.slides, i, { ...item, ...value }) })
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
      {tab >= 4 && notice}
      {progress && <span role="status" className="text-primary">{progress}</span>}
      {saved && <span role="status" className="text-success">Đã lưu thay đổi</span>}
      {dirty && <span className="text-muted">Có thay đổi chưa lưu</span>}
      <button className="action" disabled={busy || !dirty}>{busy ? 'Đang xử lý…' : 'Lưu thay đổi'}</button>
    </div>
  </form>
}
