import { useLayoutEffect, useRef, useState } from 'react'
import { displayTime, shopTime } from '../booking'
import { isDemo } from '../api'
import { photo, shop } from '../content'
import type { Selection } from '../useBooking'
import { Icon } from './Common'

export function Step({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-1 lg:gap-2">
      <span
        className={
          'round size-6 text-tiny lg:size-7 lg:text-caption ' +
          (n === 1 ? 'bg-success text-white' : 'bg-soft text-deep')
        }
      >
        {n === 1 ? <Icon name="check" className="text-sm lg:text-base" /> : n}
      </span>
      <h3 className="text-subtitle lg:text-title">{title}</h3>
    </div>
  )
}

export function Address() {
  return (
    <div className="card relative isolate">
      <Step n={1} title={'Địa chỉ ' + shop.name} />
      <a
        href={shop.maps}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={'Xem ' + shop.name + ' trên Google Maps'}
        title="Xem trên Google Maps"
        className="absolute inset-0 rounded-lg hover:ring-1 hover:ring-primary/40"
      />
      <div className="flex items-center gap-2 rounded-md border border-line bg-white p-2 lg:gap-4 lg:p-4">
        <img
          src={photo('shop')}
          className="size-12 shrink-0 rounded-md border border-line object-cover lg:size-14"
          alt={shop.name}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-subtitle">{shop.name}</span>
          <span className="text-caption text-muted lg:text-body">{shop.address}, Việt Nam</span>
          <span className="text-tiny text-primary lg:text-caption">
            Mở cửa: {shop.hours} · SĐT:{' '}
            <a className="relative z-10 hover:underline" href={'tel:' + shop.phone}>{shop.phone}</a>
          </span>
        </div>
      </div>
    </div>
  )
}

function Times({ b }: { b: Selection }) {
  const rail = useRef<HTMLDivElement>(null)
  const { slots, time } = b
  const firstAvailable = slots.find(s => s.available)?.time
  const tail = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = rail.current
    const spacer = tail.current
    if (!el || !spacer) return
    const active = el.querySelector<HTMLElement>('[aria-pressed=true]') ?? el.querySelector<HTMLElement>('button:not([disabled])')
    const center = () => {
      spacer.style.left = '0px'
      if (!active) {
        el.scrollLeft = el.scrollWidth
        return
      }
      const middle = active.offsetLeft + active.offsetWidth / 2
      // Chừa đủ chỗ để cả cột cuối ngày cũng có thể nằm giữa khung.
      spacer.style.left = middle + el.clientWidth / 2 + 'px'
      el.scrollLeft = middle - el.clientWidth / 2
    }
    center()
    const observer = new ResizeObserver(center)
    observer.observe(el)
    return () => observer.disconnect()
  }, [time, firstAvailable, b.day.iso, slots.length, b.loading, b.slotError])
  function arrow(step: number) {
    if (slots.length <= 21) return null
    return (
      <button
        aria-label={step < 0 ? 'Khung giờ trước' : 'Khung giờ sau'}
        className="round hidden size-8 border border-line bg-white shadow-sm hover:bg-surface lg:flex"
        onClick={() => rail.current?.scrollBy({ left: step * 240, behavior: 'smooth' })}
      >
        <Icon name={step < 0 ? 'chevron_left' : 'chevron_right'} />
      </button>
    )
  }
  if (!b.chosen.length) return <p className="text-body text-muted">Chọn dịch vụ để xem giờ trống.</p>
  if (b.loading)
    return (
      <p role="status" className="text-body">
        Đang tải giờ trống…
      </p>
    )
  if (b.slotError)
    return (
      <button className="text-label text-error" onClick={b.refresh}>
        {b.slotError} Thử lại
      </button>
    )
  return (
    <>
      <div className="flex items-center gap-1">
        {arrow(-1)}
        <div
          ref={rail}
          className="rail relative grid min-w-0 flex-1 grid-flow-col grid-rows-3 auto-cols-[calc((100%-12px)/4)] gap-1 lg:auto-cols-[calc((100%-48px)/7)] lg:gap-2"
        >
          {slots.map((s) => (
            <button
              key={s.time}
              disabled={!s.available}
              aria-pressed={s.available && time === s.time}
              onClick={() => b.chooseTime(s.time)}
              className={
                'rounded-md py-2 text-caption tabular-nums lg:px-1 lg:py-2.5 lg:text-number ' +
                (!s.available
                  ? 'cursor-not-allowed border border-slate-200 bg-slate-200 text-slate-500 line-through'
                  : time === s.time
                    ? 'selected border'
                    : 'border border-line bg-white hover:bg-panel')
              }
            >
              {displayTime(s.time)}
            </button>
          ))}
          <span ref={tail} aria-hidden="true" className="pointer-events-none absolute top-0 size-px" />
        </div>
        {arrow(1)}
      </div>
      {slots.length > 12 && (
        <p className="text-tiny text-muted lg:hidden">Vuốt ngang để xem thêm giờ.</p>
      )}
      {!firstAvailable ? (
        <p role="status" className="text-body text-muted">Ngày này đã hết giờ trống. Vui lòng chọn ngày khác.</p>
      ) : !time && (
        <p role="status" className="text-caption text-error">
          Giờ bạn chọn không còn trống. Hãy chọn lại giờ.
        </p>
      )}
    </>
  )
}

export function Schedule({ b }: { b: Selection }) {
  const [open, setOpen] = useState(false)
  const { days, day, chooseDate } = b
  const quick = days.slice(0, 3)
  const more = !quick.some((d) => d.iso === day.iso)
  const closed = days.filter(d => d.closed)
  const now = shopTime()
  const partial = days.flatMap(d => d.closed ? [] : d.breaks
    .filter(b => d.iso + 'T' + b.end > now)
    .map(b => {
      const period = b.start === shop.open && b.end === '12:00' ? 'buổi sáng'
        : b.start === '12:00' && b.end === '18:00' ? 'buổi chiều'
        : b.start === '18:00' && b.end === shop.close ? 'buổi tối' : ''
      const when = d === days[0] ? (period ? 'nay' : 'hôm nay') : 'ngày ' + d.short
      const hours = b.start + ' – ' + b.end
      return <p key={d.iso + b.start}>Cho Bách xin nghỉ {period || 'từ ' + hours} {when} nhé.
        {period && <strong> ({hours})</strong>}</p>
    }))
  const next = days.find(d => d.iso > day.iso && !d.closed) ?? days.find(d => d !== day && !d.closed)
  return (
    <div id="schedule" className="card">
      <Step n={2} title="Chọn ngày & giờ" />
      {(closed.length > 0 || partial.length > 0) && <div role="status" className="flex items-start gap-2 rounded-md bg-warning px-3 py-2.5 text-body text-amberink">
        <Icon name="calendar_month" className="mt-0.5 text-base" />
        <div>
          {closed.length > 0 && <p><strong>Cho Bách xin nghỉ cả ngày {closed.map(d => d.short).join(', ')} nhé.</strong>
            {closed.length === days.length ? ' Vui lòng quay lại sau để đặt lịch.' : day.closed && ' Vui lòng chọn ngày khác.'}
          </p>}
          {partial}
        </div>
      </div>}
      <div className="grid grid-cols-[repeat(3,1fr)_auto] gap-1 lg:gap-2">
        {quick.map((d) => (
          <button
            key={d.iso}
            disabled={d.closed}
            aria-pressed={day.iso === d.iso}
            onClick={() => chooseDate(d.iso)}
            className={
              'quick-date px-1 py-2 text-caption lg:px-2 lg:py-2.5 lg:text-label ' +
              (d.closed ? 'rounded-md bg-slate-200 text-slate-500' : day.iso === d.iso ? 'selected rounded-full' : 'rounded-md bg-surface hover:bg-hover')
            }
          >
            {d.closed ? 'Nghỉ' : d.label}
            <small
              className={
                'block text-tiny tabular-nums lg:text-caption ' + (day.iso === d.iso ? 'opacity-90' : 'text-muted')
              }
            >
              {d.code} ({d.short})
            </small>
          </button>
        ))}
        <button
          className={'center w-10 rounded-md lg:w-12 ' + (more ? 'selected' : 'bg-surface hover:bg-hover')}
          aria-label={open ? 'Đóng lịch' : 'Mở lịch chọn ngày khác'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name="calendar_month" />
        </button>
      </div>
      {open && (
        <div className="rounded-md border border-line bg-white p-2 lg:p-4">
          <div className="row mb-2 hidden lg:flex">
            <span className="text-subtitle">Chọn ngày trong tuần & ngày khác</span>
            <span className="text-caption text-muted">
              Tháng {day.short.slice(-2)}/{day.iso.slice(0, 4)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-7 lg:gap-2">
            {days.map((d) => (
              <button
                key={d.iso}
                disabled={d.closed}
                aria-pressed={day.iso === d.iso}
                onClick={() => chooseDate(d.iso)}
                className={
                  'rounded-md border p-1 text-tiny lg:p-2 lg:text-caption ' +
                  (d.closed ? 'border-transparent bg-slate-200 text-slate-500' : day.iso === d.iso ? 'selected' : 'border-line bg-panel hover:bg-surface')
                }
              >
                {d.closed ? 'Nghỉ' : d.code}
                <span className="block tabular-nums">{d.short}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {more && !open && (
          <span className="text-caption">
            {day.weekday}, {day.short}
          </span>
        )}
        {day.weekend && (
          <span className="rounded-md bg-warning px-2.5 py-0.5 text-tiny text-amberink lg:px-3 lg:py-1 lg:text-caption">
            Cuối tuần
          </span>
        )}
      </div>
      {!day.closed && <Times b={b} />}
      {next && <button
        className="flex items-center gap-1 rounded-md bg-white p-1 text-left text-caption text-primary hover:bg-surface lg:gap-2 lg:border lg:border-line lg:p-2 lg:text-body"
        onClick={() => chooseDate(next.iso)}
      >
        <span className="round size-6 bg-warning text-amberink lg:size-7">
          <Icon name="lightbulb" className="text-sm lg:text-base" />
        </span>
        {day === days[0] && isDemo
          ? 'Ngày mai còn nhiều khung giờ trống. Click để xem ngay nhé!'
          : 'Xem khung giờ ngày ' + next.short + ' (' + next.weekday + ')'}
      </button>}
    </div>
  )
}
