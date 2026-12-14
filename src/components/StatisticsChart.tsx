import { useState } from 'react'

export type Point = {
  label: string
  bookings: number
  guests: number
  completedGuests: number
  cancelledGuests: number
}

const statuses = [
  { label: 'Hoàn thành', color: '#098563' },
  { label: 'Đang đặt', color: '#3561ce' },
  { label: 'Đã hủy', color: '#e56640' },
]

function selectedIndex(date: string, period: string) {
  const day = new Date(date + 'T00:00:00Z')
  if (period === 'YEAR') return day.getUTCMonth()
  if (period === 'WEEK') return (day.getUTCDay() + 6) % 7
  const offset = day.getUTCDate() - 1
  day.setUTCDate(1)
  return Math.floor((offset + (day.getUTCDay() + 6) % 7) / 7)
}

function breakdown(p: Point) {
  return [p.completedGuests, p.guests - p.completedGuests, p.cancelledGuests]
}

function StatusChart({ points }: { points: Point[] }) {
  const counts = statuses.map((_, i) => points.reduce((sum, p) => sum + breakdown(p)[i], 0))
  const total = counts.reduce((sum, n) => sum + n, 0)
  const ratios = counts.map(n => total ? n / total * 100 : 0)
  const split = ratios[0] + ratios[1]
  const background = total ? 'conic-gradient(' + statuses[0].color + ' ' + ratios[0] + '%, ' +
    statuses[1].color + ' 0 ' + split + '%, ' + statuses[2].color + ' 0)' : '#e9edf5'
  return <section className="box flex flex-col gap-5">
    <h2 className="text-title">Tỷ lệ theo số người</h2>
    <div className="center mx-auto my-auto size-40 rounded-full" style={{ background }} aria-hidden="true">
      <div className="center size-28 flex-col rounded-full bg-white">
        <b className="text-heading text-deep">{total}</b><span className="text-caption text-muted">lượt người</span>
      </div>
    </div>
    <ul className="space-y-3 text-caption">
      {statuses.map((s, i) => <li key={s.label} className="flex items-center gap-2">
        <span className="size-3 rounded-sm" style={{ background: s.color }} />
        <span className="flex-1">{s.label}</span>
        <span>{counts[i]} người</span>
        <b className="w-14 text-right">{total ? ratios[i].toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—'}</b>
      </li>)}
    </ul>
  </section>
}

export default function StatisticsChart({ points, period, date }: { points: Point[]; period: string; date: string }) {
  const [index, select] = useState(() => selectedIndex(date, period))
  const selected = points[index]
  if (!selected) return null
  const total = (p: Point) => p.guests + p.cancelledGuests
  const step = Math.max(1, Math.ceil(Math.max(...points.map(total)) / 4))
  const title = period === 'WEEK' ? 'ngày trong tuần' : period === 'MONTH' ? 'tuần' : 'tháng'
  function tick(i: number) {
    if (period === 'WEEK') return i === 6 ? 'CN' : 'T' + (i + 2)
    return (period === 'MONTH' ? 'Tuần ' : 'T') + (i + 1)
  }
  const detail = (i: number) => period === 'YEAR' ? tick(i) : tick(i) + ' · ' + points[i].label
  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
    <section className="box">
      <h2 className="text-title">Lượt người theo {title}</h2>
      <div className="relative ml-7 mb-10 mt-9 h-52" role="group" aria-label="Biểu đồ cột theo số người">
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="absolute w-full border-t border-dashed border-line"
          style={{ bottom: i * 25 + '%' }}>
          <span className="absolute right-full mr-1 -translate-y-1/2 text-[10px] text-muted">{i * step}</span>
        </div>)}
        <div className="absolute inset-0 flex">
          {points.map((p, i) => <button type="button" key={p.label}
            className="relative flex min-w-0 flex-1 flex-col-reverse items-center hover:bg-slate-100/60 aria-pressed:bg-blue-50/70"
            aria-pressed={i === index} aria-label={detail(i) + ', ' + total(p) + ' người'}
            onClick={() => select(i)} onFocus={() => select(i)}>
            {breakdown(p).map((n, k) => <span key={k} className="w-[56%] max-w-12 shrink-0"
              style={{ height: n / (step * 4) * 100 + '%', background: statuses[k].color }} />)}
            <span className="absolute pb-1 text-[10px] font-bold text-deep sm:text-caption"
              style={{ bottom: total(p) / (step * 4) * 100 + '%' }}>{total(p)}</span>
            <span className={'absolute top-full mt-2 whitespace-nowrap text-[10px] sm:text-caption ' +
              (i === index ? 'font-bold text-primary' : 'text-muted')}>{tick(i)}</span>
          </button>)}
        </div>
      </div>
      <div className="rounded-md bg-panel p-3 text-caption" aria-live="polite">
        <div className="row"><strong className="text-primary">{detail(index)}</strong>
          <span>{selected.bookings} đơn · {total(selected)} người</span></div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {breakdown(selected).map((n, i) => <span key={i} className="flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ background: statuses[i].color }} />
            {statuses[i].label} <b>{n}</b>
          </span>)}
        </div>
      </div>
    </section>
    <StatusChart points={points} />
  </div>
}
