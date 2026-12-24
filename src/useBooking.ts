import { useEffect, useRef, useState } from 'react'
import { shop, loadShop } from './content'
import { useSlotUpdates } from './useSlotUpdates'
import { api, ApiError, errorText } from './api'
import { phoneNumber, shopTime, startTimes, sum, serviceOptions, maxTotal, priceText, week, type Booking, type Service, type Slot } from './booking'

function bookingDays(today: string) {
  return week(today).map(day => {
    const breaks = shop.breaks.filter(b => b.date === day.iso).sort((a, b) => a.start.localeCompare(b.start))
    let firstOpen = shop.open
    for (const b of breaks) {
      if (b.start <= firstOpen && b.end > firstOpen) firstOpen = b.end
    }
    return { ...day, breaks, closed: shop.closedDates.includes(day.iso) || firstOpen >= shop.close }
  })
}

export function useBooking() {
  const [now, setNow] = useState(shopTime)
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [partySize, setPartySize] = useState(1)
  const days = bookingDays(now.slice(0, 10))
  const [date, setDate] = useState(() => days.find(d => !d.closed)?.iso ?? '')
  const [requested, setRequested] = useState('')
  const [catalog, setCatalog] = useState<Service[]>([])
  const [ids, setIds] = useState<string[]>([])
  const [schedule, setSchedule] = useState<{ key: string; slots: Slot[]; error?: string }>()
  const [catalogError, setCatalogError] = useState('')
  const [retry, setRetry] = useState(0)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState<Booking>()
  const [showReceipt, setShowReceipt] = useState(false)
  const attempt = useRef({ payload: '', key: '' })

  const day = days.find((d) => d.iso === date) ?? days[0]
  const chosen = catalog.filter((s) => ids.includes(s.id))
  const key = JSON.stringify([day.iso, ids, partySize, day.breaks])
  const [live, setLive] = useState(0)

  useSlotUpdates(changed => {
    if (changed === 'settings' || changed === '*') {
      void loadShop().then(() => {
        setPartySize(size => Math.min(size, shop.capacity))
        setLive(n => n + 1)
      }).catch(() => setLive(n => n + 1))
    } else if (changed === day.iso) {
      setLive(n => n + 1)
    }
  })

  useEffect(() => {
    let timer: number
    const tick = () => {
      window.clearTimeout(timer)
      setNow(shopTime())
      timer = window.setTimeout(tick, 60000 - (Date.now() % 60000))
    }
    tick()
    const refresh = () => {
      tick()
      setRevision((n) => n + 1)
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .services()
      .then((list) => {
        if (!active) return
        if (!Array.isArray(list) || !list.length || list.some((s) => !s.id || !s.name || !Number.isFinite(s.price)))
          throw new Error()
        setCatalog(serviceOptions(list))
        setIds([list[0].id])
      })
      .catch(() => {
        if (active) setCatalogError('Chưa tải được dịch vụ.')
      })
    return () => {
      active = false
    }
  }, [retry])

  useEffect(() => {
    if (day.closed) {
      setSchedule(undefined)
      setRequested('')
      return
    }
    if (!ids.length) return
    let active = true
    api
      .slots(day.iso, ids, partySize)
      .then((list) => {
        if (
          !Array.isArray(list) ||
          list.some((s) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time) || typeof s.available !== 'boolean')
        )
          throw new Error()
        if (active) setSchedule({ key, slots: list })
      })
      .catch(() => {
        if (active) setSchedule({ key, slots: [], error: 'Chưa tải được giờ trống.' })
      })
    return () => {
      active = false
    }
  }, [key, day.iso, day.closed, ids, partySize, revision, live])

  const loaded = !day.closed && schedule?.key === key
  const openTimes = new Set(loaded ? schedule.slots.filter((s) => s.available).map((s) => s.time) : [])
  const slots = loaded
    ? startTimes.map((time) => ({
        time,
        available: day.iso + 'T' + time > now && openTimes.has(time),
      }))
    : []
  const available = slots.filter((s) => s.available)
  const time = requested ? (available.some(s => s.time === requested) ? requested : '') : available[0]?.time ?? ''
  const total = sum(chosen)
  function edit() {
    setConfirmed(undefined)
    setMessage('')
    setShowReceipt(false)
  }
  const reloadSlots = () => setRevision((n) => n + 1)

  async function submit() {
    if (busy || day.closed) return
    const number = phoneNumber(phone)
    if (!number) {
      const input = document.querySelector<HTMLInputElement>('#booking-section input[type="tel"]')
      input?.focus()
      input?.scrollIntoView({ block: 'center' })
      return setMessage('Nhập số di động Việt Nam hợp lệ để giữ chỗ.')
    }
    if (!chosen.length || !time || day.iso + 'T' + time <= shopTime()) {
      const id = !chosen.length ? 'services-section' : 'schedule'
      document.getElementById(id)?.scrollIntoView({ block: 'center' })
      return setMessage(!chosen.length ? 'Hãy chọn ít nhất một dịch vụ.' : 'Hãy chọn một giờ còn trống.')
    }

    setBusy(true)
    setMessage('')
    try {
      const body = { phone: number, customerName: customerName.trim() || undefined, partySize, date: day.iso, time, serviceIds: ids }
      const payload = JSON.stringify(body)
      if (attempt.current.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() }
      const result = await api.book(body, attempt.current.key)
      if (
        !result?.id ||
        result.status !== 'CONFIRMED' ||
        !Array.isArray(result.services) ||
        !Number.isFinite(result.total) ||
        !result.date ||
        !result.time
      )
        throw new Error()
      try {
        localStorage.setItem('azau.cancel.' + result.id, attempt.current.key)
      } catch {
        // Phiếu vẫn đã được tạo nếu trình duyệt chặn lưu khóa hủy.
      }
      setConfirmed({ ...result, customerName: body.customerName, partySize: result.partySize ?? partySize })
      setShowReceipt(true)
      attempt.current.payload = ''
      setRequested('')
      setPartySize(1)
      setSchedule(undefined)
      setCatalog([])
      setIds([])
      setRetry(n => n + 1)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        await loadShop().catch(() => {})
        reloadSlots()
        setRequested(time)
        attempt.current.payload = ''
      }
      setMessage(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  return {
    phone,
    customerName,
    setCustomerName,
    partySize,
    days,
    day,
    time,
    slots,
    chosen,
    totalText: priceText(total, maxTotal(chosen)),
    catalog,
    busy,
    message,
    receipt: confirmed,
    showReceipt,
    reopenReceipt: () => setShowReceipt(true),
    submit,
    refresh() {
      edit()
      reloadSlots()
    },
    loading: Boolean(ids.length && !loaded),
    slotError: loaded && schedule.error,
    catalogError,
    retryCatalog() {
      setCatalogError('')
      setRetry((n) => n + 1)
    },
    changePhone(value: string) {
      if (value !== phone) edit()
      setPhone(value)
    },
    changePartySize(value: number) {
      if (!Number.isSafeInteger(value) || value < 1 || value === partySize) return
      edit()
      setPartySize(Math.min(shop.capacity, value))
    },
    chooseDate(value: string) {
      edit()
      setDate(value)
      setRequested('')
    },
    chooseTime(value: string) {
      edit()
      setRequested(value)
    },
    toggle(id: string) {
      const other = id.endsWith(':child') ? id.slice(0, -6) : id + ':child'
      setIds(old => old.includes(id) ? old.filter(item => item !== id) : [...old.filter(item => item !== other), id])
      edit()
    },
    closeReceipt() {
      setShowReceipt(false)
    },
    startOver() {
      edit()
      setCustomerName('')
      setPhone('')
    },
  }
}

export type Selection = ReturnType<typeof useBooking>
