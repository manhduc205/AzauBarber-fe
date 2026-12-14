import { useEffect, useState } from 'react'
import type { Panel } from '../Admin'
import { displayDate, phoneNumber } from '../booking'
import { Modal } from './Common'

type Entry = {
  id: number; phone: string; source?: string; action: string; detail: string; warning: boolean
  createdAt: string; appointmentDate?: string; startTime?: string
  phoneAttempts: number; ipAttempts: number; banned: boolean
}
type Result = { entries: Entry[]; pages: number; total: number }
type Ban = { phone: string; reason: string; createdAt: string }
const names: Record<string, string> = {
  BOOKED: 'Đặt thành công', CONFLICT: 'Xung đột lịch', LIMITED: 'Quá giới hạn', BLOCKED: 'Số bị chặn',
  INVALID: 'Dữ liệu sai', BAN: 'Chặn số', UNBAN: 'Mở chặn', COMPLETED: 'Hoàn thành', CANCELLED: 'Hủy lịch',
}
const display = (stamp: string) => new Date(stamp).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

export default function AuditPanel({ call, run, busy, refresh, notice }: Panel) {
  const [view, setView] = useState('all')
  const [result, setResult] = useState<Result>()
  const [bans, setBans] = useState<Ban[]>([])
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [phone, setPhone] = useState<string>()
  const [reason, setReason] = useState('')

  useEffect(() => {
    setResult(undefined)
    setBans([])
    void run(async () => {
      if (view === 'bans') setBans(await call('/bans'))
      else {
        const params = new URLSearchParams({ phone: filter, warnings: String(view === 'warnings'), page: String(page) })
        setResult(await call('/audit?' + params))
      }
    })
  }, [view, filter, page, revision, refresh])

  function unblock(value: string) {
    if (!confirm('Cho phép ' + value + ' đặt lịch trở lại?')) return
    void run(async () => {
      await call('/bans/' + value, 'DELETE')
      setRevision(n => n + 1)
    })
  }
  function block(value: string) {
    setReason('')
    setPhone(value)
  }
  return <>
    <div className="box space-y-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries({ all: 'Tất cả hoạt động', warnings: 'Cảnh báo', bans: 'Số đã chặn' }).map(([key, label]) =>
          <button key={key} className={'rounded-full px-4 py-2 text-label ' + (key === view ? 'selected' : 'bg-panel')}
            disabled={busy} aria-pressed={key === view} onClick={() => { setView(key); setPage(0) }}>{label}</button>)}
      </div>
      <p className="text-muted">Cảnh báo khi có ít nhất 3 lần đặt từ một số hoặc 5 lần từ cùng IP trong 10 phút, hoặc khi vi phạm giới hạn. Khách dùng chung Wi-Fi có thể cùng mã IP. Hãy xác minh trước khi chặn.</p>
      <div className="flex flex-wrap justify-between gap-3">
        <form className="flex max-w-full gap-2" onSubmit={e => {
          e.preventDefault()
          setPage(0)
          setFilter(phoneNumber(search) || search.replace(/\D/g, '').slice(0, 10))
        }}>
          <input type="search" inputMode="tel" className="min-w-0 rounded-md border border-line p-2" placeholder="Lọc số điện thoại"
            aria-label="Lọc số điện thoại" value={search} onChange={e => setSearch(e.target.value)} />
          <button className="secondary" disabled={busy}>Lọc</button>
        </form>
        <button className="action" disabled={busy} onClick={() => block('')}>Chặn số điện thoại</button>
      </div>
    </div>
    {busy && <p role="status">Đang tải…</p>}
    {view === 'bans' ? <div className="box divide-y divide-line">
      {!bans.some(b => b.phone.startsWith(filter)) && !busy && <p>Không có số bị chặn phù hợp.</p>}
      {bans.filter(b => b.phone.startsWith(filter)).map(b => <div key={b.phone} className="row flex-wrap py-3">
        <div className="space-y-1"><strong>{b.phone}</strong><p>{b.reason}</p><p className="text-caption text-muted">{display(b.createdAt)}</p></div>
        <button className="secondary" disabled={busy} onClick={() => unblock(b.phone)}>Mở chặn</button>
      </div>)}
    </div> : result && <div className="box">
      <div className="row flex-wrap pb-3">
        <strong>{result.total} hoạt động</strong>
        <div className="flex items-center gap-2">
          <button className="secondary" disabled={!page || busy} onClick={() => setPage(page - 1)}>Trước</button>
          <span>{page + 1} / {result.pages || 1}</span>
          <button className="secondary" disabled={page + 1 >= result.pages || busy} onClick={() => setPage(page + 1)}>Sau</button>
        </div>
      </div>
      {!result.entries.length && <p className="py-6 text-center text-muted">Chưa có hoạt động phù hợp.</p>}
      {result.entries.map(item => <article key={item.id} className="row flex-wrap gap-4 border-t border-line py-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-subtitle">{item.phone}</strong>
            <span className="text-label text-primary">{names[item.action]}</span>
            {item.warning && <span className="rounded-full bg-warning px-2.5 py-1 text-caption text-amberink">Cảnh báo</span>}
          </div>
          <p>{item.detail}</p>
          <p className="text-caption text-muted">{display(item.createdAt)}
            {item.appointmentDate && ' · Hẹn ' + item.startTime?.slice(0, 5) + ' ngày ' + displayDate(item.appointmentDate)}</p>
          {item.source && <p className="text-caption text-muted">Trong 10 phút · SĐT {item.phoneAttempts} lần · IP #{item.source} {item.ipAttempts} lần</p>}
        </div>
        {item.banned ? <button disabled={busy} className="secondary" onClick={() => unblock(item.phone)}>Mở chặn</button> :
          <button disabled={busy} className="secondary text-error" onClick={() => block(item.phone)}>Chặn số</button>}
      </article>)}
    </div>}
    {phone !== undefined && <Modal title="Chặn số điện thoại" busy={busy} close={() => setPhone(undefined)}>
      <form className="grid gap-4" onSubmit={e => {
        e.preventDefault()
        void run(async () => {
          await call('/bans', 'POST', { phone: phoneNumber(phone), reason })
          setPhone(undefined)
          setRevision(n => n + 1)
        })
      }}>
        <p>Số này sẽ không đặt được lịch mới. Lịch đã xác nhận vẫn được giữ.</p>
        <label>Số điện thoại<input type="tel" required className="field" value={phone} onChange={e => setPhone(e.target.value)} /></label>
        <label>Lý do chặn<textarea required maxLength={250} className="field" value={reason} onChange={e => setReason(e.target.value)} /></label>
        {notice}
        <button className="action" disabled={busy || !phoneNumber(phone) || !reason.trim()}>Xác nhận chặn</button>
      </form>
    </Modal>}
  </>
}
