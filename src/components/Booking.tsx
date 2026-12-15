import { useState, useSyncExternalStore } from 'react'
import { displayDate, displayTime, money, priceText, ticketPrice } from '../booking'
import { photo, reminder, shop } from '../content'
import { isDemo } from '../api'
import type { Selection } from '../useBooking'
import { Icon, Modal } from './Common'
import { Address, Schedule, Step } from './Schedule'

const desktop = window.matchMedia('(min-width: 1024px)')
function subscribe(callback: () => void) {
  desktop.addEventListener('change', callback)
  return () => desktop.removeEventListener('change', callback)
}

function Customer({ b, mobile = false }: { b: Selection; mobile?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <input aria-label="Tên khách hàng" type="text" autoComplete="name" maxLength={60}
        placeholder="Tên của bạn (không bắt buộc)"
        className="w-full rounded-sm border-b border-line bg-transparent px-2 py-1 text-body text-ink placeholder:text-caption placeholder:text-muted focus:border-primary"
        value={b.customerName} onChange={event => b.setCustomerName(event.target.value)} />
      <input
        aria-label="Số điện thoại giữ chỗ"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={18}
        className={'field ' + (mobile ? 'bg-white' : 'px-2 py-1.5')}
        placeholder="Nhập số điện thoại"
        value={b.phone}
        onChange={(e) => b.changePhone(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') b.submit()
        }}
      />
    </div>
  )
}

function PartySize({ b }: { b: Selection }) {
  const [empty, setEmpty] = useState(false)
  const { partySize, changePartySize } = b
  const stepButton =
    'center size-9 rounded-[9px] text-lg text-primary hover:bg-soft disabled:text-line disabled:hover:bg-transparent lg:size-8'

  return (
    <div className="row flex-wrap">
      <label htmlFor="party-size" className="text-caption text-muted">Bạn đi mấy người?</label>
      <div className="flex items-center rounded-[10px] border border-line bg-white lg:bg-panel">
        <button type="button" className={stepButton} aria-label="Giảm số người"
          disabled={partySize === 1} onClick={() => changePartySize(partySize - 1)}>
          −
        </button>
        <input
          id="party-size"
          role="spinbutton"
          aria-valuemin={1}
          aria-valuemax={shop.capacity}
          aria-valuenow={partySize}
          inputMode="numeric"
          className="h-8 w-9 rounded-sm bg-transparent text-center text-subtitle tabular-nums lg:w-8 lg:text-number"
          value={empty ? '' : partySize}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const value = e.target.value
            if (!/^\d*$/.test(value)) return
            setEmpty(!value)
            if (value) changePartySize(Math.max(1, Number(value)))
          }}
          onBlur={() => setEmpty(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              setEmpty(false)
              changePartySize(partySize + (e.key === 'ArrowUp' ? 1 : -1))
            }
          }}
        />
        <button type="button" className={stepButton} aria-label="Tăng số người" disabled={partySize >= shop.capacity}
          onClick={() => changePartySize(partySize + 1)}>
          +
        </button>
      </div>
    </div>
  )
}

function Summary({ b, mobile = false }: { b: Selection; mobile?: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-body">
      {b.chosen.length === 0 && <span className="text-muted">Chưa chọn dịch vụ nào</span>}
      {b.chosen.map((s) => (
        <div key={s.id} className={'row ' + (mobile ? 'rounded-md border border-line bg-white p-2' : '')}>
          <span>{s.name}</span>
          <span className="max-w-[58%] text-right text-caption tabular-nums lg:text-number">{priceText(s.price, s.maxPrice)}</span>
        </div>
      ))}
    </div>
  )
}

function Services({ b, wide }: { b: Selection; wide: boolean }) {
  const [expanded, setExpanded] = useState<boolean>()
  const open = expanded ?? wide
  return (
    <div id="services-section" className="card">
      <Step n={3} title="Chọn dịch vụ" />
      {b.catalogError ? (
        <button className="text-label text-error" onClick={b.retryCatalog}>
          {b.catalogError} Thử lại
        </button>
      ) : !b.catalog.length ? (
        <span role="status">Đang tải dịch vụ…</span>
      ) : (
        <>
          <button
            className="row rounded-md border border-line bg-white p-2 text-left hover:bg-surface lg:p-4"
            aria-expanded={open}
            onClick={() => setExpanded(!open)}
          >
            <span className="flex items-center gap-2 text-body lg:gap-4 lg:text-subtitle">
              <span className="round size-8 bg-warning text-amberink lg:size-10">
                <Icon name="content_cut" />
              </span>
              {wide ? 'Bảng giá dịch vụ' : 'Đã chọn ' + b.chosen.length + ' dịch vụ'}
            </span>
            <Icon name={open ? 'expand_less' : 'expand_more'} className="text-2xl text-muted" />
          </button>
          {open && (
            <div
              role="group"
              aria-label="Danh sách dịch vụ"
              className="service-list grid max-h-[164px] auto-rows-max gap-1 overflow-y-auto lg:max-h-[352px] lg:gap-2"
            >
              {b.catalog.map((s) => {
                const child = b.chosen.some(service => service.id === s.id + ':child')
                const active = b.chosen.some((service) => service.id === s.id)
                return (
                  <div key={s.id}>
                  <button
                    aria-pressed={active}
                    onClick={() => b.toggle(s.id)}
                    className={
                      'row w-full rounded-md border p-2 text-left focus-visible:-outline-offset-2 lg:gap-4 lg:p-4 ' +
                      (active ? 'border-primary bg-soft/40' : 'border-line bg-white hover:bg-surface')
                    }
                  >
                    <span className="flex items-start gap-2">
                      {wide && (
                        <Icon
                          name={active ? 'check_box' : 'check_box_outline_blank'}
                          className={'mt-0.5 text-base ' + (active ? 'text-primary' : 'text-muted')}
                        />
                      )}
                      <span className="flex flex-col gap-1">
                        <span className="text-body lg:text-subtitle">{s.name}</span>
                        {wide && <span className="text-body text-muted">{s.description}</span>}
                      </span>
                    </span>
                    <span className="max-w-[46%] shrink-0 text-right text-caption tabular-nums text-primary lg:text-number">
                      {priceText(s.price, s.maxPrice)}
                    </span>
                  </button>
                  {s.childPrice != null && (
                    <button className={'row mt-1 w-full rounded-md border px-4 py-2 text-label ' +
                        (child ? 'border-primary bg-soft text-primary' : 'border-line bg-white text-muted')}
                      aria-pressed={child} onClick={() => b.toggle(s.id + ':child')}>
                      <span>{child && '✓ '}{s.name} trẻ em</span><span>{money(s.childPrice)}</span>
                    </button>
                  )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
      {!wide && (
        <>
          <Summary b={b} mobile />
          <p className="text-caption text-success">Tổng tiền: {b.totalText}</p>
          <p className="text-tiny text-muted">{reminder}</p>
        </>
      )}
    </div>
  )
}

function Confirm({ b }: { b: Selection }) {
  return (
    <>
      {b.message && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-2 text-center text-caption text-error max-lg:absolute max-lg:inset-x-0 max-lg:bottom-full"
        >
          {b.message}
        </p>
      )}
      <button
        onClick={b.submit}
        disabled={b.busy}
        className="shrink-0 rounded-full bg-soft px-6 py-2.5 text-label text-deep hover:opacity-90 disabled:opacity-60 lg:w-full lg:bg-primary lg:py-3.5 lg:text-white"
      >
        {b.busy ? 'ĐANG LƯU…' : 'CHỐT GIỜ CẮT'}
      </button>
    </>
  )
}

function Ticket({ b }: { b: Selection }) {
  const { day, time, totalText } = b
  return (
    <aside className="sticky top-24 col-span-4 min-w-0">
      <article className="ticket flex flex-col rounded-lg border border-line bg-white text-body shadow-md">
        <div className="row text-caption text-muted">
          <span className="uppercase tracking-wider">Phiếu hẹn {shop.name}</span>
          <span role="status" className="shrink-0 rounded-full bg-surface px-3 py-1">Chưa chốt</span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-1 border-b border-dashed border-line pb-3">
          <div className="flex flex-col gap-1">
            <span className="text-display tabular-nums text-primary">{time || '--:--'}</span>
            <div className="flex items-center gap-2">
              <span className="rounded-sm bg-soft px-2.5 py-0.5 text-caption uppercase text-deep">{day.weekday}</span>
              <span className="text-number tabular-nums text-muted">{displayDate(day.iso)}</span>
            </div>
          </div>
          <div className="ml-auto flex flex-col gap-1 text-right text-muted">
            Tổng tiền<span className="text-subtitle tabular-nums text-primary">{totalText}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-md bg-warning p-2 text-caption text-amberink">
          <Icon name="schedule" />
          {reminder}
        </div>
        <div className="flex items-center gap-4">
          <img src={photo('customer')} className="size-12 rounded-full border border-line object-cover" alt="" />
          <Customer b={b} />
        </div>
        <PartySize b={b} />
        <div className="flex items-start gap-4">
          <img src={photo('shop')} className="size-12 rounded-md border border-line object-cover" alt="" />
          <div className="flex flex-col gap-1 text-muted">
            <span className="text-caption">Barber</span>
            <span className="text-subtitle text-ink">{shop.name}</span>
            <span>{shop.address}, Việt Nam</span>
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-dashed border-line pt-3">
          <span className="text-caption text-muted">Dịch vụ đã chọn</span>
          <Summary b={b} />
        </div>
        <div className="row border-t border-line pt-2 text-subtitle">
          Tổng tiền<span className="text-subtitle tabular-nums text-primary">{totalText}</span>
        </div>
        <p className="text-center text-caption text-muted">Cắt xong trả tiền · huỷ lịch không sao</p>
        <Confirm b={b} />
      </article>
    </aside>
  )
}

export function BookingSection({ b }: { b: Selection }) {
  const wide = useSyncExternalStore(subscribe, () => desktop.matches)
  const { day, time, receipt } = b
  return (
    <section className="page" id="booking-section">
      <div className="mb-4 flex flex-col gap-1 lg:mb-6">
        <div className="row flex-wrap gap-1">
          <h2 className="text-subheading text-primary lg:text-heading lg:text-ink">Đặt lịch giữ chỗ</h2>
          {receipt && (
            <button type="button" className="text-label text-primary underline" onClick={b.reopenReceipt}>
              Xem phiếu vừa đặt
            </button>
          )}
          {!wide && (
            <span className="rounded-full bg-soft px-2.5 py-0.5 text-tiny text-deep">Cách nhau {shop.interval} phút</span>
          )}
        </div>
        <p className="text-pretty text-body text-muted">
          Giữ chỗ chỉ 30 giây · Đến là cắt, không phải chờ · Cắt xong trả tiền, huỷ lịch không sao
        </p>
      </div>
      <fieldset disabled={b.busy} className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8 lg:gap-6">
          {!wide && (
            <div className="card gap-3">
              <Customer b={b} mobile />
              <PartySize b={b} />
            </div>
          )}
          <Address />
          <Schedule b={b} />
          <Services b={b} wide={wide} />
        </div>
        {wide ? (
          <Ticket b={b} />
        ) : (
          <div className="sticky-bar row fixed inset-x-0 bottom-0 z-40 bg-primary px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 text-white shadow-lg">
            <div className="flex min-w-0 flex-col">
              <span className="text-caption text-white/90">
                {day.label}, {day.code} ({day.short}) - {time ? displayTime(time) : '--:--'}
              </span>
              <span className="text-label tabular-nums">{b.totalText}</span>
            </div>
            <Confirm b={b} />
          </div>
        )}
      </fieldset>
      {receipt && b.showReceipt && (
        <Modal title={isDemo ? 'Đã lưu lịch dùng thử' : 'Đã giữ chỗ'} close={b.closeReceipt}>
          <p className="text-title text-primary">
            {receipt.time} · {displayDate(receipt.date)}
          </p>
          {receipt.customerName && <p className="break-words text-label">{receipt.customerName}</p>}
          <p>
            {receipt.partySize} người · {receipt.services.map((s) => s.name).join(', ')} · {ticketPrice(receipt)}
          </p>
          {isDemo ? (
            <p>
              Lịch chỉ lưu trên trình duyệt này. Tiệm chưa nhận được lịch. Gọi{' '}
              <a className="underline" href={'tel:' + shop.phone}>
                {shop.phone}
              </a>{' '}
              để giữ chỗ thật.
            </p>
          ) : (
            <p>Đã giữ chỗ thành công! {reminder}</p>
          )}
          <button className="action" onClick={b.closeReceipt}>
            Đóng
          </button>
          <button className="text-label text-primary" onClick={b.startOver}>
            Đặt lịch khác
          </button>
        </Modal>
      )}
    </section>
  )
}
