import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
})

const shop = {
  open: '08:00', close: '20:00', interval: 20, capacity: 3,
  slides: [], styles: [], work: [], reminder: 'Hãy đến trước 5 phút.',
}

test('Cuộn 30 dịch vụ và lọc lịch API theo giờ mở cửa', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-13T08:22:00+07:00'))
  const services = Array.from({ length: 30 }, (_, i) => ({
    id: String(i + 1), name: 'Dịch vụ ' + (i + 1), description: 'Cắt và tạo kiểu', price: 50000,
  }))
  await page.route('**/api/v1/shop', route => route.fulfill({ json: shop }))
  await page.route('**/api/v1/services', route => route.fulfill({ json: services }))
  await page.route('**/api/v1/slots?*', route => route.fulfill({
    json: ['07:40', '08:00', '08:20', '08:40', '09:00', '19:40', '20:00', '20:20']
      .map(time => ({ time, available: time !== '09:00' })),
  }))
  await page.goto('http://127.0.0.1:5492')
  const times = page.locator('#schedule .rail button')
  await expect(times).toHaveCount(36)
  await expect(times.first()).toHaveText('08h00')
  await expect(times.last()).toHaveText('19h40')
  await expect(times.first()).toBeDisabled()
  await expect(times.first()).toHaveCSS('text-decoration-line', 'line-through')
  await expect(times.nth(3)).toBeDisabled()
  await expect(times.nth(4)).toBeDisabled()
  await expect(page.locator('#schedule .rail button:enabled')).toHaveText(['08h40', '19h40'])
  await page.getByRole('button', {name:/Ngày mai T2/}).click()
  await expect(page.locator('#schedule .rail button:enabled')).toHaveText(['08h00', '08h20', '08h40', '19h40'])
  for (const width of [1440, 390]) {
    await page.setViewportSize({width, height: 844})
    if (width < 1024) await page.getByRole('button', {name:/Đã chọn/}).click()
    const list = page.getByRole('group', {name:'Danh sách dịch vụ'})
    await expect(list).toBeVisible()
    expect(await list.evaluate(el => el.clientHeight)).toBeLessThanOrEqual(width === 390 ? 164 : 352)
    const last = list.getByRole('button').last()
    await last.click()
    await expect(last).toHaveAttribute('aria-pressed', width === 390 ? 'false' : 'true')
    expect(await list.evaluate(el => el.scrollTop)).toBeGreaterThan(0)
  }
})

test('API Spring Boot giả lập, lỗi 409, tra cứu không cần OTP', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-13T09:00:00+07:00'))
  const service = { id: '27', name: 'Gội đầu', description: 'Thư giãn', price: 75000 }
  let taken = false
  let deleted = false
  let key = ''
  const booking = {
    id: 'b1',
    partySize: 2,
    date: '2026-12-13',
    time: '14:20',
    status: 'CONFIRMED',
    services: [service],
    total: 75000,
  }
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.slice('/api/v1'.length)
    if (path === '/shop') return route.fulfill({ json: shop })
    if (path === '/services') return route.fulfill({ json: [service] })
    if (path === '/slots') {
      expect(url.searchParams.get('serviceIds')).toBe('27')
      return route.fulfill({
        json: [
          { time: '14:00', available: !taken },
          { time: '14:20', available: true },
        ],
      })
    }
    if (path === '/bookings') {
      key = req.headers()['idempotency-key']
      expect(key).toBeTruthy()
      expect(req.postDataJSON()).toEqual({
        phone: '0912345678',
        customerName: 'Minh Anh',
        partySize: 2,
        serviceIds: ['27'],
        date: booking.date,
        time: taken ? '14:20' : '14:00',
      })
      if (!taken) {
        taken = true
        return route.fulfill({ status: 409 })
      }
      return route.fulfill({ status: 201, json: booking })
    }
    if (path === '/bookings/lookup') {
      expect(req.postDataJSON()).toEqual({ phone: '0912345678' })
      return route.fulfill({ json: [booking] })
    }
    if (path === '/bookings/b1' && req.method() === 'DELETE') {
      expect(req.headers()['idempotency-key']).toBe(key)
      deleted = true
      return route.fulfill({ status: 204 })
    }
    return route.abort()
  })
  await page.goto('http://127.0.0.1:5492')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('14h00')).toHaveAttribute('aria-pressed', 'true')
  const refreshed = page.waitForRequest(req => new URL(req.url()).searchParams.get('partySize') === '2')
  await button('Tăng số người').click()
  await refreshed
  await page.getByLabel('Tên khách hàng').fill(' Minh Anh ')
  await expect(button('14h00')).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Số điện thoại giữ chỗ').fill('0912345678')
  await button('CHỐT GIỜ CẮT').click()
  await expect(button('14h00')).toBeDisabled()
  await button('14h20').click()
  await button('CHỐT GIỜ CẮT').click()
  await expect(page.getByRole('dialog')).toContainText('Đã giữ chỗ thành công')
  await expect(page.getByRole('dialog')).toContainText('2 người')
  await expect(page.getByRole('dialog')).toContainText('Minh Anh')
  await button('Đóng').click()
  await button('Tra cứu').click()
  await button('Xem lịch hẹn').click()
  await button('Huỷ lịch').click()
  await button('Xác nhận huỷ').click()
  await expect(page.getByRole('dialog')).toContainText('Đã huỷ')
  expect(deleted).toBe(true)
})

test('Thông báo WebSocket khóa và mở lại khung giờ trong trang đang xem', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-13T09:00:00+07:00'))
  let notify: (() => void) | undefined
  let available = true
  await page.routeWebSocket('**/api/v1/slots/live', socket => {
    notify = () => socket.send('2026-12-13')
  })
  await page.route('**/api/v1/shop', r => r.fulfill({ json: shop }))
  await page.route('**/api/v1/services', r => r.fulfill({ json: [{ id: 'cut', name: 'Cắt Tóc', price: 50000 }] }))
  await page.route('**/api/v1/slots?*', r => r.fulfill({ json: [
    { time: '10:00', available }, { time: '10:20', available: true },
  ] }))
  await page.goto('http://127.0.0.1:5492')
  const slot = page.getByRole('button', { name: '10h00', exact: true })
  await slot.click()
  await expect.poll(() => !!notify).toBeTruthy()
  available = false
  notify!()
  await expect(slot).toBeDisabled()
  await expect(slot).toHaveCSS('background-color', 'rgb(226, 232, 240)')
  await expect(page.getByText(/Giờ bạn chọn không còn trống/)).toBeVisible()
  available = true
  notify!()
  await expect(slot).toBeEnabled()
})

for (const width of [390, 1366]) {
  test('Ngày nghỉ cập nhật khi khách đang chọn giờ ở ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.clock.setFixedTime(new Date('2026-12-24T09:00:00+07:00'))
    const breaks = [
      { date: '2026-12-25', start: '12:00', end: '18:00' },
      { date: '2026-12-27', start: '08:00', end: '12:00' },
    ]
    let closedDates = ['2026-12-24', '2026-12-26', '2026-12-28']
    let notify: () => void
    await page.routeWebSocket('**/api/v1/slots/live', socket => {
      notify = () => socket.send('settings')
    })
    await page.route('**/api/v1/shop', r => r.fulfill({ json: { ...shop, closedDates, breaks } }))
    await page.route('**/api/v1/services', r => r.fulfill({ json: [{ id: 'cut', name: 'Cắt Tóc', price: 50000 }] }))
    await page.route('**/api/v1/slots?*', r => r.fulfill({ json: [{ time: '10:00', available: true }] }))
    await page.goto('http://127.0.0.1:5492')
    const schedule = page.locator('#schedule')
    const tomorrow = schedule.getByRole('button', { name: /Ngày mai/ })
    await expect(schedule.getByText(/Cho Bách xin nghỉ/)).toHaveCount(1)
    await expect(schedule.locator('.quick-date').first()).toBeDisabled()
    await expect(tomorrow).toHaveAttribute('aria-pressed', 'true')
    await expect(schedule).toContainText('Cho Bách xin nghỉ buổi chiều ngày 25/12 nhé. (12:00 – 18:00)')
    await expect(schedule.getByRole('button', { name: '14h00' })).toBeDisabled()
    await schedule.getByLabel('Mở lịch chọn ngày khác').click()
    await expect(schedule.getByRole('button', { name: /Nghỉ.*28\/12/ })).toBeDisabled()
    await schedule.getByRole('button', { name: /27\/12/ }).first().click()
    await expect(schedule).toContainText('Cho Bách xin nghỉ buổi sáng ngày 27/12 nhé.')
    await expect(schedule).not.toContainText('buổi chiều ngày 25/12')
    await schedule.getByRole('button', { name: /29\/12/ }).first().click()
    await expect(schedule.getByText(/Cho Bách xin nghỉ/)).toHaveCount(0)
    await schedule.getByLabel('Đóng lịch').click()
    await tomorrow.click()
    await expect(schedule).toContainText('buổi chiều ngày 25/12')
    await schedule.getByRole('button', { name: '10h00' }).click()
    await expect.poll(() => typeof notify).toBe('function')
    closedDates.push('2026-12-25')
    notify!()
    await expect(page.getByRole('button', { name: 'TIỆM NGHỈ' })).toBeDisabled()
    await expect(schedule.locator('.rail')).toHaveCount(0)
    await expect(schedule).toContainText('Cho Bách xin nghỉ cả ngày 25/12 nhé.')
    await expect(schedule.getByRole('button', { name: /Xem khung giờ ngày 27\/12/ })).toBeVisible()
    closedDates = Array.from({ length: 7 }, (_, i) => '2026-12-' + (24 + i))
    notify!()
    await expect(schedule).toContainText('Vui lòng quay lại sau')
    await expect(schedule.getByText(/Xem khung giờ/)).toHaveCount(0)
    closedDates = []
    breaks.length = 0
    notify!()
    await expect(schedule.getByRole('button', { name: '10h00' })).toBeEnabled()
    await expect(schedule.getByText(/Cho Bách xin nghỉ/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'CHỐT GIỜ CẮT' })).toBeEnabled()
  })
}
