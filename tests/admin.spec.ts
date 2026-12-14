import { expect, test } from '@playwright/test'

test('Quản trị cập nhật giờ, trang khách dùng cấu hình đã lưu', async ({ page }) => {
  let settings = {
    open: '08:00', close: '20:00', interval: 20, capacity: 3,
    work: [], slides: [], styles: [], name: 'Anh Zậu Barber', reminder: 'Đến trước 5 phút',
  }
  const service = { id: 'cut', description: 'Cắt tóc', name: 'Cắt', price: 100000 }
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')
    if (path === '/admin/login') {
      expect(req.postDataJSON()).toEqual({ phone: '0378808430', password: 'test-pass' })
      return route.fulfill({ json: { accessToken: 'test-admin' } })
    }
    if (path.startsWith('/admin/')) expect(req.headers().authorization).toBe('Bearer test-admin')
    if (path === '/admin/push-config') return route.fulfill({ status: 204 })
    if (path === '/admin/notifications') return route.fulfill({ json: { unreadCount: 0, items: [], hasMore: false } })
    if (path === '/admin/statistics') {
      const period = new URL(req.url()).searchParams.get('period')
      const labels = period === 'WEEK' ? ['28/12', '29/12', '30/12', '31/12', '01/01', '02/01', '03/01'] : period === 'MONTH' ?
        ['01/01 – 03/01', '04/01 – 10/01', '11/01 – 17/01', '18/01 – 24/01', '25/01 – 31/01'] :
        Array.from({ length: 12 }, (_, i) => 'T' + (i + 1))
      const counts = { bookings: 4, guests: 5, customers: 3, cancelled: 1, completed: 2 }
      return route.fulfill({ json: { ...counts, confirmed: 1, revenue: 100000, projectedRevenue: 175000,
        series: labels.map((label, i) => i === 0 ? { label, ...counts, completedGuests: 3, cancelledGuests: 3 } :
          { label, guests: 0, bookings: 0, completedGuests: 0, cancelledGuests: 0 }) } })
    }
    if (path === '/admin/bookings') return route.fulfill({ json: [] })
    if (path === '/admin/shop') {
      if (req.method() === 'PUT') settings = req.postDataJSON().settings
      return route.fulfill({ json: { revision: 1, settings } })
    }
    if (path === '/shop') return route.fulfill({ json: settings })
    if (path === '/services') return route.fulfill({ json: [service] })
    if (path === '/slots') return route.fulfill({ json: [] })
    return route.abort()
  })

  const url = 'http://127.0.0.1:5492'
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
  await page.goto(url)
  await button('Tra cứu').click()
  const phone = page.getByLabel('Số điện thoại tra cứu')
  await phone.fill('0900000001')
  await expect(page.getByLabel('Mật khẩu quản trị')).toHaveCount(0)
  await phone.fill('0378 808 430')
  await page.getByLabel('Mật khẩu quản trị').fill('test-pass')
  await button('Vào trang quản lý').click()
  await expect(page).toHaveURL(url + '/admin/')
  await button('Thống kê').click()
  const period = page.getByLabel('Kỳ thống kê')
  await expect(period).toHaveValue('WEEK')
  await expect(period.locator('option')).toHaveCount(3)
  await page.getByLabel('Chọn ngày trong kỳ').fill('2027-01-03')
  await expect(period.locator('option:checked')).toHaveText('Tuần 28/12/2026 – 03/01/2027')
  const chart = page.getByRole('group', { name: 'Biểu đồ cột theo số người' })
  const columns = chart.getByRole('button')
  await expect(columns).toHaveCount(7)
  await expect(columns.first()).toHaveAccessibleName('T2 · 28/12, 8 người')
  await expect(columns.last()).toHaveAccessibleName('CN · 03/01, 0 người')
  await expect(page.getByText('37,5%', { exact: true })).toHaveCount(2)
  await expect(page.getByText('25%', { exact: true })).toBeVisible()
  await expect(page.getByText('175.000đ')).toBeVisible()
  await period.selectOption('MONTH')
  await expect(columns).toHaveCount(5)
  await expect(page.getByText('Tuần 1 · 01/01 – 03/01')).toBeVisible()
  await chart.getByRole('button').nth(1).focus()
  await expect(page.getByText('Tuần 2 · 04/01 – 10/01')).toBeVisible()
  await period.selectOption('YEAR')
  await expect(columns).toHaveCount(12)
  await page.getByLabel('Chọn ngày trong kỳ').fill('2027-12-14')
  await expect(chart.locator('xpath=ancestor::section').locator('strong')).toHaveText('T12')
  await button('Giờ đặt lịch').click()
  await page.getByLabel(/Khoảng cách/).fill('30')
  await button('Lưu thay đổi').click()
  await expect(page.getByText('Đã lưu thay đổi')).toBeVisible()
  expect(settings.interval).toBe(30)
  await page.goto(url)
  const times = page.locator('#schedule .rail button')
  await expect(times).toHaveCount(24)
  await expect(times.nth(1)).toHaveText('08h30')
  await expect(times.last()).toHaveText('19h30')
})

test('Chuông, đọc thông báo và mở đúng lịch sau khi đăng nhập', async ({ page }) => {
  await page.setViewportSize({width:390, height:844})
  const items = [21, 20, 19].map(id => ({ id, title: 'Có lịch hẹn mới', content: 'Lịch số ' + id, read: false,
    createdAt: new Date().toISOString() }))
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname.slice('/api/v1'.length)
    if (path === '/shop') return route.fulfill({json:{ open:'08:00',close:'20:00',interval:20,capacity:3,work:[],styles:[],slides:[] }})
    if (path === '/admin/login') return route.fulfill({ json: {accessToken:'mock'} })
    if (!path.startsWith('/admin/')) return route.fulfill({json:[]})
    expect(req.headers().authorization).toBe('Bearer mock')
    if (path === '/admin/bookings') return route.fulfill({json:[]})
    if (path === '/admin/push-config') return route.fulfill({status:204})
    if (path === '/admin/notifications') return route.fulfill({ json: {
      items, unreadCount:items.filter(n => !n.read).length, hasMore:false } })
    if (path.endsWith('/booking')) return route.fulfill({ json: { phone:'0900000001', partySize:2, time:'09:00',
      endTime:'09:20',date:'2026-12-15',services:[{name:'Cắt tóc',price:50000}],total:50000,status:'CONFIRMED' } })
    if (req.method() === 'PATCH') {
      for (const n of items) if (path.endsWith('/read-all') || path.endsWith('/' + n.id + '/read')) n.read = true
      return route.fulfill({ status:204 })
    }
    return route.abort()
  })
  await page.goto('http://127.0.0.1:5492/admin/?notice=21')
  await page.getByLabel('Số điện thoại tra cứu').fill('0378808430')
  await page.getByLabel('Mật khẩu quản trị').fill('test')
  await page.getByRole('button',{name:'Vào trang quản lý'}).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('0900000001')
  await expect.poll(() => items[0].read).toBeTruthy()
  await page.getByText('Về danh sách thông báo').click()
  await expect(dialog).toContainText('2 chưa đọc')
  await page.getByText('Đánh dấu đã đọc').first().click()
  await expect(dialog).toContainText('1 chưa đọc')
  await page.getByText('Đọc tất cả').click()
  await expect(dialog).toContainText('0 chưa đọc')
  await page.getByText('Lịch số 19').click()
  await expect(dialog).toContainText('Cắt tóc')
  await page.getByLabel('Đóng cửa sổ').click()
  await expect(page.getByRole('button',{name:'Thông báo, 0 chưa đọc'})).toBeVisible()
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href','/admin.webmanifest')
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/admin/'))?.scope)).toContain('/admin/')
  expect(await page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration('/')))).toBeFalsy()
  await page.evaluate(() => navigator.serviceWorker.ready.then(r => r.scope))
  const worker = page.context().serviceWorkers().find(w => w.url().endsWith('/admin-sw.js'))!
  await worker.evaluate(async () => {
    const event = new Event('notificationclick')
    let done: Promise<void> | undefined
    Object.assign(event, {
      notification: { data: { id: '20' }, close() {} },
      waitUntil(p: Promise<void>) { done = p },
    })
    self.dispatchEvent(event)
    await done
  })
  await expect(dialog).toContainText('0900000001')
  await expect(page).toHaveURL(/notice=20$/)
})
