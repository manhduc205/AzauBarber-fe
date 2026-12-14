import { useEffect, useRef, useState } from 'react'
import type { AdminApi } from '../Admin'
import { displayDate, ticketPrice, type Booking } from '../booking'
import { adminWorker, deviceId, disableDevice, supportsPush, syncDevice, type PushConfig } from '../adminPush'
import { Modal } from './Common'

type Item = { id: number; title: string; content: string; createdAt: string; read: boolean }
type Inbox = { items: Item[]; unreadCount: number; hasMore: boolean }
type Detail = Booking & { phone: string; endTime: string }
const time = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit',
})
const status = { CONFIRMED: 'Đã đặt', CANCELLED: 'Đã hủy', COMPLETED: 'Đã hoàn thành' }

export default function NotificationBell({ call }: { call: AdminApi }) {
  const [open, setOpen] = useState(false)
  const [inbox, setInbox] = useState<Inbox>()
  const [detail, setDetail] = useState<Detail>()
  const [error, setError] = useState('')
  const [config, setConfig] = useState<PushConfig | null>()
  const [enabled, setEnabled] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hint, setHint] = useState('')
  const [loading, setLoading] = useState(false)
  const version = useRef(0)
  const openedId = useRef(0)

  async function load(more = false) {
    const before = more && inbox?.items.at(-1)?.id
    const current = ++version.current
    try {
      const result = await call<Inbox>('/notifications' + (before ? '?before=' + before : ''))
      if (version.current !== current) return
      if (before && inbox) result.items = [...inbox.items, ...result.items]
      setInbox(result)
      setError('')
    } catch {
      setError('Chưa tải được thông báo. Vui lòng thử lại.')
    }
  }

  async function show(id: number) {
    openedId.current = id
    setOpen(true)
    setLoading(true)
    setDetail(undefined)
    setError('')
    history.replaceState(null, '', '/admin/?notice=' + id)
    try {
      const booking = await call<Detail>('/notifications/' + id + '/booking')
      if (openedId.current !== id) return
      setDetail(booking)
      await mark(id)
      if (openedId.current === id) await load()
    } catch {
      setError('Không thể mở lịch hẹn này.')
    } finally {
      if (openedId.current === id) setLoading(false)
    }
  }

  function back() {
    openedId.current = 0
    setDetail(undefined)
    setLoading(false)
    history.replaceState(null, '', '/admin/')
  }

  async function mark(id?: number) {
    try {
      await call(id ? '/notifications/' + id + '/read' : '/notifications/read-all', 'PATCH')
      version.current++
      setInbox(old => old && ({
        ...old,
        unreadCount: id ? Math.max(0, old.unreadCount - Number(old.items.some(n => n.id === id && !n.read))) : 0,
        items: old.items.map(item => !id || item.id === id ? { ...item, read: true } : item),
      }))
    } catch {
      setError('Không thể đánh dấu đã đọc.')
    }
  }

  useEffect(() => {
    let active = true
    const refresh = () => { if (!openedId.current && document.visibilityState === 'visible') void load() }
    const receive = ({ data }: MessageEvent) => {
      if (data?.type === 'open-notice' && /^\d+$/.test(data.id)) void show(Number(data.id))
      if (data?.type === 'refresh-inbox') refresh()
    }
    const id = Number(new URLSearchParams(location.search).get('notice'))
    if (Number.isSafeInteger(id) && id > 0) void show(id)
    void load()
    const timer = window.setInterval(() => { if (!document.querySelector('dialog[open]')) refresh() }, 30000)
    window.addEventListener('focus', refresh)
    window.addEventListener('booking-change', refresh)
    navigator.serviceWorker?.addEventListener('message', receive)
    if ('serviceWorker' in navigator) void adminWorker().catch(() => setHint('Chưa cài được ứng dụng quản trị.'))
    void call<PushConfig | undefined>('/push-config').then(async web => {
      if (!active) return
      setConfig(web ?? null)
      if (!web || !deviceId() || !supportsPush()) return
      if (Notification.permission !== 'granted') {
        await disableDevice(call)
        return
      }
      setSaving(true)
      await syncDevice(call, web)
      setEnabled(true)
    }).catch(() => setHint('Chưa đồng bộ được thiết bị. Hãy thử bật lại thông báo.'))
      .finally(() => { if (active) setSaving(false) })
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('booking-change', refresh)
      navigator.serviceWorker?.removeEventListener('message', receive)
    }
  }, [])

  async function toggle() {
    setHint('')
    setSaving(true)
    try {
      if (enabled) {
        await disableDevice(call, config ?? undefined)
        setEnabled(false)
      } else if (config) {
        if (await Notification.requestPermission() !== 'granted') {
          setHint('Hãy cho phép thông báo trong cài đặt trình duyệt hoặc thiết bị.')
          return
        }
        await syncDevice(call, config)
        setEnabled(true)
      }
    } catch {
      setHint('Không thể cập nhật thiết bị. Kiểm tra kết nối và quyền thông báo.')
    } finally {
      setSaving(false)
    }
  }

  const count = inbox?.unreadCount ?? 0
  return <>
    <button className="relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white text-primary"
      aria-label={'Thông báo, ' + count + ' chưa đọc'} onClick={() => { setOpen(true); void load() }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4zM10 21q2 2 4 0" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {count > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs leading-5 text-white">
        {count > 99 ? '99+' : count}
      </span>}
    </button>
    {open && <Modal title={detail ? 'Chi tiết lịch hẹn' : 'Thông báo'} close={() => { back(); setOpen(false) }}>
      {error && <p role="alert" className="text-caption text-error">{error}</p>}
      {loading ? <p>Đang mở lịch hẹn…</p> : detail ? <>
        <div className="space-y-2 rounded-xl bg-panel p-4">
          <p className="text-caption text-primary">{status[detail.status]}</p>
          <p className="text-title">{detail.time} – {detail.endTime} · {displayDate(detail.date)}</p>
          <a href={'tel:' + detail.phone} className="block text-primary underline">{detail.phone}</a>
          <p>{detail.services.map(s => s.name).join(', ')}</p>
          <p className="text-label">{detail.partySize} người · {ticketPrice(detail)}</p>
        </div>
        <button className="secondary" onClick={() => { back(); void load() }}>Về danh sách thông báo</button>
      </> : <>
        <div className="space-y-2 rounded-xl bg-panel p-3 text-caption">
          <p className="text-label">Nhận tin trên thiết bị này</p>
          {!supportsPush() ? <p>Cần HTTPS và trình duyệt hỗ trợ thông báo. Trên iPhone, hãy mở từ màn hình chính.</p>
            : config === null ? <p>Chưa cấu hình Firebase. Lịch sử thông báo vẫn được lưu tại đây.</p>
            : config && <button className={enabled ? 'secondary' : 'action'} disabled={saving} onClick={toggle}>
              {saving ? 'Đang đồng bộ…' : enabled ? 'Tắt thông báo' : 'Bật thông báo'}
            </button>}
          {hint && <p role="status">{hint}</p>}
          <details><summary className="cursor-pointer text-primary">Cài ứng dụng quản trị</summary>
            <p className="mt-2">Android hoặc máy tính mở menu Chrome, chọn Cài đặt ứng dụng. Trên iPhone từ iOS 16.4, dùng Safari, chọn Chia sẻ → Thêm vào Màn hình chính. Mở ứng dụng vừa cài rồi bật thông báo.</p>
          </details>
        </div>
        <div className="row text-caption">
          <span>{count} chưa đọc</span>
          <button className="text-label text-primary" disabled={!count} onClick={() => void mark()}>Đọc tất cả</button>
        </div>
        <div className="max-h-[45dvh] space-y-2 overflow-y-auto">
          {!inbox && !error && <p role="status">Đang tải…</p>}
          {inbox?.items.length === 0 && <p className="py-6 text-center text-muted">Chưa có thông báo.</p>}
          {inbox?.items.map(n => <div key={n.id} className={'rounded-xl border p-3 ' +
            (n.read ? 'border-line' : 'border-blue-100 bg-blue-50')}>
            <button className="w-full text-left" onClick={() => void show(n.id)}>
              <span className="row gap-2 text-caption">
                <strong className="text-primary">{n.title}</strong>
                <span className="text-muted">{time.format(new Date(n.createdAt))}</span>
              </span>
              <span className="mt-1 block text-caption">{n.content}</span>
            </button>
            {!n.read && <button className="mt-2 text-caption text-primary underline"
              onClick={() => void mark(n.id)}>Đánh dấu đã đọc</button>}
          </div>)}
          {inbox?.hasMore && <button className="secondary w-full" onClick={() => void load(true)}>Xem thêm</button>}
          {error && <button className="secondary" onClick={() => void load()}>Thử lại</button>}
        </div>
      </>}
    </Modal>}
  </>
}
