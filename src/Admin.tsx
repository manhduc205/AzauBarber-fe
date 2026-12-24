import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from './api'
import { adminRequest } from './adminSession'
import { displayDate, money, shopTime, ticketPrice, maxTotal, priceText, type Booking, type Service } from './booking'
import { CustomerContact, Modal } from './components/Common'
import { photo, shop, loadShop } from './content'
import ShopEditor from './components/ShopEditor'
import AuditPanel from './components/AuditPanel'
import CustomerRanking from './components/CustomerRanking'
import StatisticsChart, { type Point } from './components/StatisticsChart'
import { useSlotUpdates } from './useSlotUpdates'
import NotificationBell from './components/NotificationBell'
import { logoutPath } from './adminPush'
import './admin.css'

const tabs = ['Lịch hẹn', 'Thống kê', 'Dịch vụ', 'Quản lý lịch', 'Kiểu tóc', 'Dấu ấn Barber', 'Banner', 'Cửa hàng', 'Đổi mật khẩu', 'Nhật ký & chặn số']
const groups: Record<number, string> = { 0: 'Vận hành', 4: 'Trang chủ', 8: 'Tài khoản' }
const paths = [
  'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18M8 15h3m3 0h2',
  'M3 3v17h18M8 16v-4m5 4V5m5 11V9',
  'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l13 12M8 16 21 4',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  'M4 11V9a8 8 0 0 1 16 0v3a8 8 0 0 1-16 0ZM4 10q5 0 8-5 3 5 8 5M9 12h.1m5.9 0h.1M10 16q2 2 4 0',
  'M3 4h18v16H3zM5 20l10-10 6 6M10 9a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0',
  'M2 5h20v14H2zM6 10h12M6 14h7',
  'M4 12v9h16v-9M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0M9 21v-6h6v6',
  'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  'M9 3H4v18h5M9 12h12m-5-5 5 5-5 5',
  'M20 6v5h-5M4 18v-5h5M5 9a8 8 0 0 1 15 2M4 13a8 8 0 0 0 15 2',
  'M4 6h16M4 12h16M4 18h16',
  'M4 12h16M14 6l6 6-6 6',
]
function TabIcon({ index }: { index: number }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={index === 9 ? 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM12 7v5m0 4h.1' : paths[index]} /></svg>
}

type Package = Service & { durationMinutes: number; sortOrder: number; active: boolean }
type Appointment = Booking & { phone: string; endTime: string }
type Stats = Record<'bookings' | 'customers' | 'guests' | 'completed' | 'confirmed' | 'cancelled' | 'revenue' | 'projectedRevenue', number> & { series: Point[] }
const labels = { CONFIRMED: 'Đã đặt', COMPLETED: 'Hoàn thành', CANCELLED: 'Đã hủy' }
export type AdminApi = <T>(path: string, method?: string, body?: object) => Promise<T>
type Exit = (message: string) => void

export default function Admin({ exit }: { exit: Exit }) {
  const [tab, setTab] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [menu, setMenu] = useState(false)
  const [calendarKey, setCalendarKey] = useState(0)

  function resetCalendar() {
    if (!leaveEditor()) return
    setMenu(false)
    setError('')
    setTab(0)
    setCalendarKey(key => key + 1)
    history.replaceState(null, '', '/admin/')
    window.scrollTo(0, 0)
  }

  function leaveEditor() {
    if (dirty && !confirm('Bỏ các thay đổi chưa lưu?')) return false
    setDirty(false)
    return true
  }

  useEffect(() => {
    document.title = tabs[tab] + ' · Quản lý ' + shop.name
    window.scrollTo(0, 0)
  }, [tab])

  const call: AdminApi = async <T,>(path: string, method = 'GET', body?: object) => {
    try {
      return await adminRequest<T>('/admin' + path, method, body)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) exit('Phiên quản trị đã hết hạn. Vui lòng nhập lại mật khẩu.')
      throw e
    }
  }

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không thể kết nối. Hãy thử lại.')
    } finally {
      setBusy(false)
    }
  }

  function choose(i: number) {
    if (tab !== i && !leaveEditor()) return
    setMenu(false)
    setError('')
    setTab(i)
  }

  const notice = error && <p role="alert" className="rounded-md bg-red-50 p-3 text-body text-error">{error}</p>
  const props = { call, run, busy, refresh, notice }
  return (
    <div className="admin min-h-screen text-body lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="admin-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
        <div className="row">
          <button type="button" onClick={resetCalendar} disabled={busy} aria-label="Về lịch hẹn hôm nay"
            className="flex min-w-0 items-center gap-3 text-left">
            <img src={photo('logo')} className="size-11 shrink-0 rounded-full border border-white/40 object-cover" alt="" />
            <span className="min-w-0"><strong className="block text-balance text-label leading-5">{shop.name}</strong>
              <span className="text-caption text-blue-200">Quản lý cửa hàng</span>
            </span>
          </button>
          <button className="rounded-md bg-white/10 p-3 lg:hidden" aria-label="Danh mục quản lý"
            aria-expanded={menu} onClick={() => setMenu(!menu)}><TabIcon index={11} /></button>
        </div>
        <nav className={(menu ? 'grid' : 'hidden') + ' mt-4 grid-cols-2 gap-1 lg:flex lg:flex-1 lg:flex-col'}>
          {tabs.map((title, i) => (
            <div key={title}>
              {groups[i] && <p className="mb-2 mt-5 hidden px-3 text-tiny uppercase tracking-widest text-blue-200 lg:block">{groups[i]}</p>}
              <button aria-pressed={i === tab} disabled={busy} onClick={() => choose(i)} className="admin-link">
                <TabIcon index={i} />{title}
              </button>
            </div>
          ))}
          <button className="admin-link lg:mt-auto" disabled={busy} onClick={() => {
            if (!leaveEditor()) return
            void run(async () => {
              try {
                await adminRequest(await logoutPath(), 'POST')
              } catch (error) {
                if (!(error instanceof ApiError && error.status === 401)) throw error
              }
              exit('')
              void loadShop().catch(() => {})
            })
          }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d={paths[9]} /></svg>Đăng xuất</button>
        </nav>
      </aside>
      <main className="mx-auto flex w-full min-w-0 max-w-[1320px] flex-col gap-5 p-4 sm:p-7 lg:p-9 xl:p-11">
        <div className="row">
          <div>
            <div className="mb-1 text-caption text-muted">{tab < 4 ? 'Vận hành' : tab < 8 ? 'Trang chủ' : 'Tài khoản'} / Chủ quán</div>
            <h1 className="text-subheading tracking-tight text-deep sm:text-heading">{tabs[tab]}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell call={call} />
            {(tab < 3 || tab === 9) && <button aria-label="Làm mới" className="secondary flex items-center gap-2" disabled={busy} onClick={() => {
              setError(''); setRefresh(r => r + 1)
            }}><TabIcon index={10} /><span className="hidden sm:inline">Làm mới</span></button>}
          </div>
        </div>
        {notice}
        {tab < 2 ? <Calendar key={calendarKey} {...props} stats={tab === 1} /> :
          tab === 2 ? <Services {...props} /> :
          tab === 9 ? <AuditPanel {...props} /> :
          tab === 8 ? <Password {...props} exit={exit} /> :
          <ShopEditor key={tab} {...props} tab={tab} dirty={dirty} setDirty={setDirty} />}
      </main>
    </div>
  )
}

function Password({ call, run, busy, exit }: Panel & { exit: Exit }) {
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const currentPassword = data.get('current')
    const newPassword = data.get('next')
    void run(async () => {
      if (newPassword !== data.get('repeat')) throw new ApiError('Hai lần nhập mật khẩu mới chưa khớp.', 400)
      await call('/password', 'PUT', { currentPassword, newPassword })
      exit('Đã đổi mật khẩu. Nhập lại số chủ quán và mật khẩu mới để tiếp tục.')
    })
  }

  return <form className="box grid max-w-xl gap-5" onSubmit={save}>
    <p className="text-muted">Mật khẩu mới cần ít nhất 8 ký tự. Sau khi lưu, các phiên quản trị trên mọi thiết bị sẽ kết thúc.</p>
    <label>Mật khẩu hiện tại<input className="field" name="current" type="password" required autoComplete="current-password" /></label>
    <label>Mật khẩu mới<input className="field" name="next" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
    <label>Nhập lại mật khẩu mới<input className="field" name="repeat" type="password" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
    <button className="action justify-self-start" disabled={busy}>Lưu mật khẩu</button>
  </form>
}

export interface Panel {
  call: AdminApi
  run: (task: () => Promise<void>) => Promise<void>
  busy: boolean
  refresh: number
  notice: React.ReactNode
}

function weekRange(date: string) {
  const day = new Date(date + 'T00:00:00Z')
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7)
  const start = displayDate(day.toISOString().slice(0, 10))
  day.setUTCDate(day.getUTCDate() + 6)
  return start + ' – ' + displayDate(day.toISOString().slice(0, 10))
}

function appointmentGroup(booking: Appointment, now: string) {
  if (booking.status === 'CANCELLED') return 3
  if (booking.status === 'COMPLETED') return 2
  return booking.date + 'T' + booking.time >= now ? 0 : 1
}

function Calendar({ stats, call, run, busy, refresh, notice }: Panel & { stats: boolean }) {
  const [date, setDate] = useState(shopTime().slice(0, 10))
  const [period, setPeriod] = useState('WEEK')
  const [summary, setSummary] = useState<Stats>()
  const [showCustomers, setShowCustomers] = useState(false)
  const ranking = stats && showCustomers
  const [rows, setRows] = useState<Appointment[]>([])
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const [revision, setRevision] = useState(0)
  const [selected, select] = useState<Appointment>()
  const [now, setNow] = useState(shopTime)
  useSlotUpdates(changed => {
    if (changed !== '*' && changed !== 'settings') window.dispatchEvent(new Event('booking-change'))
    if (busy || selected) return
    if (changed === '*' || changed === 'settings' || stats || date === changed) setRevision(value => value + 1)
  })
  useEffect(() => {
    let timer: number
    function syncClock() {
      window.clearTimeout(timer)
      setNow(shopTime())
      timer = window.setTimeout(syncClock, 60_000 - Date.now() % 60_000)
    }
    syncClock()
    document.addEventListener('visibilitychange', syncClock)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', syncClock)
    }
  }, [])

  useEffect(() => {
    if (ranking) return
    setRows([])
    setSummary(undefined)
    void run(async () => {
      if (stats) setSummary(await call('/statistics?date=' + date + '&period=' + period))
      else setRows(await call('/bookings?date=' + date))
    })
  }, [date, period, stats, ranking, refresh, revision])

  function update(b: Appointment, state: 'COMPLETED' | 'CANCELLED', amount?: number) {
    if (state === 'CANCELLED' && !confirm('Hủy lịch ' + b.time + ' của ' + b.phone + '?')) return
    void run(async () => {
      const params = new URLSearchParams({ status: state })
      if (amount !== undefined) params.set('amount', String(amount))
      await call('/bookings/' + b.id + '?' + params, 'PATCH')
      select(undefined)
      setRevision(n => n + 1)
    })
  }

  const query = filter.trim().toLocaleLowerCase('vi')
  const ordered = [...rows].sort((a, b) => {
    const group = appointmentGroup(a, now)
    const difference = group - appointmentGroup(b, now)
    if (difference) return difference
    // Lịch sắp tới xếp từ gần đến xa, lịch đã qua ưu tiên lượt gần nhất.
    return group === 0 ? a.time.localeCompare(b.time) : b.time.localeCompare(a.time)
  })
  const next = ordered.find(b => appointmentGroup(b, now) === 0)
  const visible = ordered.filter(r => (!status || r.status === status) &&
    (r.phone.includes(query.replace(/\s/g, '')) || r.customerName?.toLocaleLowerCase('vi').includes(query)))
  const metrics = summary && [
    ['Tổng đơn', summary.bookings], ['Khách đặt lịch', summary.customers], ['Người chưa hủy', summary.guests],
    ['Đơn đang đặt', summary.confirmed], ['Đơn hoàn thành', summary.completed], ['Đơn đã hủy', summary.cancelled],
  ]
  const today = now.slice(0, 10)
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today + 'T00:00:00Z')
    day.setUTCDate(day.getUTCDate() + i)
    return { iso: day.toISOString().slice(0, 10), label: !i ? 'Hôm nay' : day.getUTCDay() ? 'Thứ ' + (day.getUTCDay() + 1) : 'CN' }
  })
  const views = stats && <div role="group" aria-label="Chế độ thống kê" className="flex gap-1 self-start rounded-full border border-line bg-white p-1">
    {['Tổng quan', 'Khách quen'].map((label, i) => <button key={label} disabled={busy}
      aria-pressed={showCustomers === (i === 1)} onClick={() => setShowCustomers(i === 1)}
      className={'rounded-full px-4 py-2 text-label ' + (showCustomers === (i === 1) ? 'bg-primary text-white' : 'text-muted hover:bg-panel')}>
      {label}
    </button>)}
  </div>
  if (ranking) return <>
    {views}
    <CustomerRanking call={call} run={run} busy={busy} refresh={refresh + revision} notice={notice} />
  </>
  return <>
    {views}
    <section className="box space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label>{stats ? 'Chọn ngày trong kỳ' : 'Ngày hẹn'}<input className="field" type="date" disabled={busy} value={date}
          onChange={e => e.target.value && setDate(e.target.value)} /></label>
        {stats ? <label className="min-w-0 max-w-full">Kỳ thống kê<select className="field" value={period} disabled={busy} onChange={e => setPeriod(e.target.value)}>
          <option value="WEEK">Tuần {weekRange(date)}</option>
          <option value="MONTH">Tháng {date.slice(5, 7)}/{date.slice(0, 4)}</option>
          <option value="YEAR">Năm {date.slice(0, 4)}</option>
        </select></label> : <label className="w-full sm:w-64">Tìm khách<input type="search" className="field" placeholder="Tên hoặc số điện thoại" value={filter}
          onChange={e => setFilter(e.target.value)} /></label>}
      </div>
      {!stats && <div className="rail grid grid-cols-[repeat(7,minmax(80px,1fr))] gap-2">
        {days.map(day => <button key={day.iso} className={'grid gap-1 rounded-md border py-3 ' +
          (date === day.iso ? 'selected' : 'border-transparent bg-panel hover:border-line')}
          disabled={busy} aria-pressed={date === day.iso} onClick={() => setDate(day.iso)}>
          <span className="text-caption opacity-80">{day.label}</span>
          <strong className="text-subtitle">{displayDate(day.iso).slice(0, 5)}</strong>
        </button>)}
      </div>}
    </section>
    {busy && <p role="status">Đang tải…</p>}
    {stats && summary && metrics && <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-primary p-5 text-white">
          <p className="text-label text-blue-100">Doanh thu thực tế</p>
          <strong className="my-1 block text-heading">{money(summary.revenue)}</strong>
          <p className="text-caption text-blue-100">Từ {summary.completed} đơn hoàn thành</p>
        </div>
        <div className="box">
          <p className="text-label text-muted">Doanh thu dự kiến</p>
          <strong className="my-1 block text-heading text-primary">{money(summary.projectedRevenue)}</strong>
          <p className="text-caption text-muted">Thực thu cộng giá tối thiểu của {summary.confirmed} đơn đang đặt</p>
        </div>
      </div>
      <StatisticsChart key={period + date} points={summary.series ?? []} period={period} date={date} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {metrics.map(([name, value]) => <div key={name} className="box">
          <p className="text-muted">{name}</p><strong className="mt-2 block text-heading text-primary">{value}</strong>
        </div>)}
      </div>
      <p className="text-muted">Mỗi số điện thoại tính một khách trong kỳ. Số khách và số người loại trừ các lịch đã hủy.</p>
    </>}
    {!stats && <section className="box">
      <div className="rail flex gap-2 border-b border-line pb-4">
        {Object.entries({ '': 'Tất cả', ...labels }).map(([key, label]) =>
          <button key={key} className={'shrink-0 rounded-full px-3 py-2 text-label ' +
            (status === key ? 'bg-soft text-primary' : 'text-muted hover:bg-panel')}
            aria-pressed={status === key} onClick={() => setStatus(key)}>
            {label} <span className="ml-1 text-caption opacity-75">{rows.filter(b => !key || b.status === key).length}</span>
          </button>)}
      </div>
      {!busy && !notice && !visible.length && <div className="grid justify-items-center gap-2 py-12 text-center">
        <span className="center mb-2 size-12 rounded-full bg-panel text-primary"><TabIcon index={0} /></span>
        <h2 className="text-subtitle">{filter || status ? 'Không có lịch phù hợp' : 'Chưa có lịch hẹn'}</h2>
        <p className="text-muted">{filter || status ? 'Thử đổi bộ lọc, tên hoặc số điện thoại.' : 'Lịch hẹn ngày ' + displayDate(date) + ' sẽ hiển thị tại đây.'}</p>
      </div>}
      {visible.map(b => (
        <article key={b.id} className="flex flex-wrap items-center justify-between gap-4 border-b border-line py-5 last:border-0 last:pb-0">
          <div className="flex min-w-0 gap-4">
            <div className={'grid h-fit min-w-16 shrink-0 justify-items-center whitespace-nowrap rounded-md px-2 py-3 ' +
              (b === next ? 'bg-primary text-white' : 'bg-panel text-primary')}>
              {b === next && <span className="text-caption">{b.date + 'T' + b.time === now ? 'Đến giờ' : 'Tiếp theo'}</span>}
              <strong className="text-subtitle">{b.time}</strong>
              <span className={b === next ? 'text-caption opacity-80' : 'text-caption text-muted'}>{b.endTime}</span>
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <CustomerContact booking={b} />
                <span className={'rounded-full px-2.5 py-1 text-caption ' + (b.status === 'COMPLETED' ? 'bg-green-50 text-success' :
                  b.status === 'CANCELLED' ? 'bg-red-50 text-error' : 'bg-blue-50 text-primary')}>{labels[b.status]}</span>
              </div>
              <p className="text-muted">{b.services.map(s => s.name).join(', ')}</p>
              <p className="text-label">{b.partySize} người · {ticketPrice(b)}</p>
            </div>
          </div>
          {b.status === 'CONFIRMED' && <div className="flex gap-2">
            <button className="secondary text-error" disabled={busy} onClick={() => update(b, 'CANCELLED')}>Hủy lịch</button>
            <button className="action" disabled={busy || b.date + 'T' + b.time > now}
              onClick={() => select(b)}>Hoàn thành</button>
          </div>}
        </article>
      ))}
    </section>}
    {selected && <Modal title="Hoàn thành lịch hẹn" close={() => select(undefined)} busy={busy}>
      <CustomerContact booking={selected} />
      <p>{selected.time} · {ticketPrice(selected)}</p>
      <form className="grid gap-4" onSubmit={e => {
        e.preventDefault()
        update(selected, 'COMPLETED', Number(new FormData(e.currentTarget).get('amount')))
      }}>
        <label>Thực thu (đồng)<input className="field" type="number" name="amount" required
          min={selected.total} max={maxTotal(selected.services)}
          defaultValue={maxTotal(selected.services) === selected.total ? selected.total : ''} /></label>
        {notice}
        <button disabled={busy} className="action">Xác nhận thu tiền</button>
      </form>
    </Modal>}
  </>
}

function Services({ call, busy, run, refresh, notice }: Panel) {
  const [items, setItems] = useState<Package[]>([])
  const [editing, edit] = useState<Package>()
  const load = async () => setItems(await call('/services'))
  useEffect(() => { void run(load) }, [refresh])

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    void run(async () => {
      const id = editing?.id
      await call(id ? '/services/' + id : '/services', id ? 'PUT' : 'POST', {
        name: form.get('name'), description: form.get('description'), active: form.has('active'),
        price: Number(form.get('price')),
        maxPrice: form.get('maxPrice') ? Number(form.get('maxPrice')) : null,
        childPrice: form.get('childPrice') ? Number(form.get('childPrice')) : null, durationMinutes: Number(form.get('duration')), sortOrder: Number(form.get('order')),
      })
      edit(undefined)
      await load()
    })
  }

  return <>
    <button className="action self-start" onClick={() => edit({
      id: '', name: '', description: '', price: 0, durationMinutes: 20, sortOrder: items.length + 1, active: true,
    })}>+ Thêm dịch vụ</button>
    {items.map(s => <div className="box flex flex-wrap items-center justify-between gap-4" key={s.id}>
      <div className="max-w-xl space-y-1">
        <h2 className="text-subtitle">{s.sortOrder}. {s.name} {!s.active && ' · Đã ẩn'}</h2>
        <p className="text-muted">{s.description}</p>
        <p className="text-label text-primary">{priceText(s.price, s.maxPrice)} · {s.durationMinutes} phút
          {s.childPrice != null && ' · Trẻ em ' + money(s.childPrice)}</p>
      </div>
      <div className="flex gap-2">
        <button className="secondary" onClick={() => edit(s)}>Sửa</button>
        <button className="secondary text-error" disabled={busy} onClick={() => {
          if (confirm('Xóa ' + s.name + '?')) void run(async () => { await call('/services/' + s.id, 'DELETE'); await load() })
        }}>Xóa</button>
      </div>
    </div>)}
    {editing && <Modal title={editing.id ? 'Sửa dịch vụ' : 'Thêm dịch vụ'} close={() => edit(undefined)} busy={busy}>
      <form className="grid gap-3" onSubmit={save}>
        <label>Tên dịch vụ<input name="name" className="field" required maxLength={120} defaultValue={editing.name} /></label>
        <label>Mô tả<textarea name="description" className="field" maxLength={500} defaultValue={editing.description} /></label>
        <label>Giá (đồng)<input name="price" className="field" type="number" required min={0} max={100000000} defaultValue={editing.price} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label>Giá tối đa (đồng)<input name="maxPrice" className="field" type="number" min={0} max={100000000}
            placeholder="Không bắt buộc" defaultValue={editing.maxPrice ?? ''} /></label>
          <label>Giá trẻ em (đồng)<input name="childPrice" className="field" type="number" min={0} max={100000000}
            placeholder="Không bắt buộc" defaultValue={editing.childPrice ?? ''} /></label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label>Thời lượng (phút)<input name="duration" className="field" type="number" min={5} max={720} required defaultValue={editing.durationMinutes} /></label>
          <label>Thứ tự<input name="order" className="field" type="number" min={0} max={9999} required defaultValue={editing.sortOrder} /></label>
        </div>
        <label><input name="active" type="checkbox" defaultChecked={editing.active} /> Hiển thị trên trang đặt lịch</label>
        {notice}
        <button className="action" disabled={busy}>Lưu dịch vụ</button>
      </form>
    </Modal>}
  </>
}
