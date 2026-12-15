import { useEffect, useState } from 'react'
import type { Panel } from '../Admin'
import { displayDate } from '../booking'
import { RegularStar } from './Common'

type Customer = {
  phone: string
  customerName?: string
  completed: number
  lastVisit: string
  regular: boolean
}
type Ranking = { entries: Customer[]; offset: number; pages: number; total: number }

export default function CustomerRanking({ call, run, busy, refresh, notice }: Panel) {
  const [result, setResult] = useState<Ranking>()
  const [search, setSearch] = useState('')
  const [phone, setPhone] = useState('')
  const [regularOnly, setRegularOnly] = useState(false)
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const params = new URLSearchParams({ phone, regularOnly: String(regularOnly), page: String(page) })
    void run(async () => {
      const data = await call<Ranking>('/customers?' + params)
      if (page > 0 && !data.entries.length) setPage(Math.max(0, data.pages - 1))
      else setResult(data)
    })
  }, [phone, regularOnly, page, refresh, revision])

  function mark(customer: Customer, value: boolean) {
    if (!result || busy) return
    const entries = result.entries.map(row => row.phone === customer.phone ? { ...row, regular: value } : row)
    setResult({ ...result, entries })
    void run(async () => {
      try {
        await call('/customers/regular?value=' + value, 'PUT', { phone: customer.phone })
        if (regularOnly) setRevision(n => n + 1)
      } catch (error) {
        setResult(result)
        throw error
      }
    })
  }

  return <section aria-label="Xếp hạng khách hàng" className="box space-y-4">
    <div>
      <h2 className="text-title text-deep">Lượt đặt đã hoàn thành</h2>
      <p className="mt-1 text-muted">Tính từ khi tiệm bắt đầu nhận lịch. Mỗi đơn hoàn thành tính một lượt theo số điện thoại.</p>
      <p className="text-muted">Tích chọn khách quen để hiện sao vàng cạnh tên trên lịch hẹn.</p>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex gap-1">
        {[false, true].map(marked => <button key={String(marked)} disabled={busy}
          className={'rounded-full px-3 py-2 text-label ' + (regularOnly === marked ? 'bg-soft text-primary' : 'text-muted hover:bg-panel')}
          aria-pressed={regularOnly === marked} onClick={() => { setRegularOnly(marked); setPage(0) }}>
          {marked ? 'Đã đánh dấu' : 'Tất cả'}{regularOnly === marked && result && <span className="ml-1 text-caption">{result.total}</span>}
        </button>)}
      </div>
      <form className="flex w-full items-end gap-2 sm:w-auto" onSubmit={event => {
        event.preventDefault()
        setPhone(search)
        setPage(0)
      }}>
        <input type="search" inputMode="tel" aria-label="Tìm theo số điện thoại" placeholder="Số điện thoại"
          className="field min-w-0 flex-1 sm:w-52" value={search} disabled={busy} onChange={event => {
            const digits = event.target.value.replace(/^\+84/, '0').replace(/\D/g, '').slice(0, 10)
            setSearch(digits)
            if (!digits) { setPhone(''); setPage(0) }
          }} />
        <button className="action" disabled={busy}>Tìm</button>
      </form>
    </div>
    {busy && !result && <p role="status" className="text-muted">Đang cập nhật…</p>}
    {result && result.entries.length > 0 && <table className="w-full table-fixed text-left">
      <thead className="border-b border-line text-caption text-muted">
        <tr>
          <th scope="col" className="w-7 py-3 sm:w-14">#</th>
          <th scope="col">Khách hàng</th>
          <th scope="col" className="hidden w-36 sm:table-cell">Lần gần nhất</th>
          <th scope="col" className="w-12 text-center sm:w-24">Số lượt</th>
          <th scope="col" className="w-14 text-center sm:w-28">Khách quen</th>
        </tr>
      </thead>
      <tbody>
        {result.entries.map((customer, index) => <tr key={customer.phone} className="border-b border-line last:border-none hover:bg-panel">
          <td className="text-caption text-muted">{result.offset + index + 1}</td>
          <td className="py-3 pr-1">
            <div className="text-label">{customer.customerName || 'Khách'}{customer.regular && <RegularStar />}</div>
            <a className="text-caption text-primary underline underline-offset-2 sm:text-label" href={'tel:' + customer.phone}>{customer.phone}</a>
            <div className="mt-1 text-tiny text-muted sm:hidden">Gần nhất {displayDate(customer.lastVisit)}</div>
          </td>
          <td className="hidden text-muted sm:table-cell">{displayDate(customer.lastVisit)}</td>
          <td className="text-center text-subtitle text-primary">{customer.completed}</td>
          <td>
            <label className="center mx-auto size-11 cursor-pointer">
              <input type="checkbox" className="size-5 cursor-pointer accent-primary" checked={customer.regular}
                aria-label={'Khách quen ' + customer.phone} disabled={busy} onChange={e => mark(customer, e.target.checked)} />
            </label>
          </td>
        </tr>)}
      </tbody>
    </table>}
    {result && !result.entries.length && !busy && !notice && <p className="py-8 text-center text-muted">
      {phone ? 'Không tìm thấy khách phù hợp.' : regularOnly ? 'Chưa đánh dấu khách quen nào.' : 'Chưa có lịch hẹn hoàn thành.'}
    </p>}
    {result && result.pages > 1 && <div className="row">
      <button className="secondary" disabled={busy || !page} onClick={() => setPage(page - 1)}>Trước</button>
      <span className="text-caption">Trang {page + 1} / {result.pages}</span>
      <button className="secondary" disabled={busy || page + 1 >= result.pages} onClick={() => setPage(page + 1)}>Sau</button>
    </div>}
  </section>
}
