import { useEffect, useState, type FormEvent } from 'react'
import { api, errorText, isDemo } from '../api'
import { cancellationKey, displayDate, phoneNumber, shopTime, ticketPrice, type Booking } from '../booking'
import { hasDevice, login } from '../adminSession'
import { shop } from '../content'
import { Modal } from './Common'

interface AccountProps {
  phone: string
  notice: string
  close(): void
  manage(): void
  refresh(): void
}

export function Account({ phone, notice, close, manage, refresh }: AccountProps) {
  const [input, setInput] = useState(phone)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [bookings, setBookings] = useState<Booking[]>()
  const [cancelId, setCancelId] = useState('')
  const [remembered, setRemembered] = useState(false)
  useEffect(() => { void hasDevice().then(setRemembered) }, [])
  const number = phoneNumber(input)
  const owner = number === '0378808430'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!number) return setError('Vui lòng nhập số di động Việt Nam hợp lệ.')
    setBusy(true)
    setError('')
    setCancelId('')
    try {
      if (owner) {
        if (remembered) return location.assign('/admin/')
        if (isDemo) return setError('Hãy mở website kết nối với máy chủ để quản lý cửa hàng.')
        await login(number, password)
        manage()
      } else {
        setBookings(await api.lookup(number))
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    const key = cancellationKey(cancelId)
    if (!key) return setError('Hãy gọi cửa hàng để hủy lịch này.')
    setBusy(true)
    setError('')
    try {
      await api.cancel(key, cancelId)
      setBookings(list => list?.map(b => b.id === cancelId ? { ...b, status: 'CANCELLED' } : b))
      setCancelId('')
      refresh()
      localStorage.removeItem('azau.cancel.' + cancelId)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return <Modal title="Tra cứu lịch hẹn" closeOnBackdrop={false} close={close} busy={busy}>
    {notice && <p role="status" className="text-label text-primary">{notice}</p>}
    <form className="grid gap-4" onSubmit={submit}>
      <label className="text-label">Số điện thoại tra cứu
        <input autoFocus type="tel" className="field mt-2" placeholder="Nhập số đã dùng để đặt lịch"
          autoComplete="tel" maxLength={18} value={input} disabled={busy}
          onChange={e => {
            setInput(e.target.value)
            setPassword('')
            setError('')
            setCancelId('')
            setBookings(undefined)
          }} />
      </label>
      {owner && !remembered && <label className="text-label">Mật khẩu quản trị
        <input required className="field mt-2" type="password" autoComplete="current-password"
          placeholder="Nhập mật khẩu chủ quán" value={password} disabled={busy}
          onChange={e => setPassword(e.target.value)} />
      </label>}
      {error && <p role="alert" className="text-error">{error}</p>}
      {owner && !remembered && <p className="text-caption text-muted">Thiết bị này sẽ được ghi nhớ đến khi bạn đăng xuất. Chỉ dùng trên thiết bị cá nhân.</p>}
      {(!owner || !remembered) && <button className="action" disabled={busy}>{busy ? 'Đang xử lý…' : owner ? 'Vào trang quản lý' : 'Xem lịch hẹn'}</button>}
      {remembered && <a href="/admin/" className="text-center text-label text-primary underline">Vào trang quản lý</a>}
    </form>
    {bookings?.length === 0 && <p role="status">Không tìm thấy lịch hẹn cho số này.</p>}
    {bookings?.map(b => {
      const future = b.date + 'T' + b.time > shopTime()
      const status = b.status === 'CANCELLED' ? 'Đã huỷ' : b.status === 'COMPLETED' ? 'Hoàn thành' :
        future ? 'Đã giữ chỗ' : 'Đã qua'
      return <article key={b.id} className="card">
        <div className="row text-subtitle text-primary">{b.time} · {displayDate(b.date)}
          <span className="rounded-full bg-white px-2 py-1 text-caption">{status}</span>
        </div>
        <p>{b.partySize} người · {b.services.map(s => s.name).join(', ')}</p>
        <div className="row flex-wrap text-label">
          {ticketPrice(b)}
          {future && b.status === 'CONFIRMED' && (cancellationKey(b.id) ?
            <button className="text-error" disabled={busy} onClick={() => setCancelId(b.id)}>Huỷ lịch</button> :
            <a className="text-primary underline" href={'tel:' + shop.phone}>Gọi quán để hủy</a>)}
        </div>
        {cancelId === b.id && <div className="row">
          <button className="text-label text-primary" onClick={() => setCancelId('')} disabled={busy}>Giữ lại</button>
          <button className="action bg-error" onClick={cancel} disabled={busy}>Xác nhận huỷ</button>
        </div>}
      </article>
    })}
  </Modal>
}
