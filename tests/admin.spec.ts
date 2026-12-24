import { expect, test } from '@playwright/test'

test('Quản trị cập nhật giờ, trang khách dùng cấu hình đã lưu', async ({ page }) => {
  let settings = {
    open: '08:00', close: '20:00', interval: 20, capacity: 3,
    work: [], slides: [], styles: [], name: 'Anh Zậu Barber', reminder: 'Đến trước 5 phút',
  }
  let expired = false
  let restores = 0
  const service = { id: 'cut', description: 'Cắt tóc', name: 'Cắt', price: 100000 }
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname.replace('/api/v1', '')
    if (path === '/admin/login') {
      expect(req.postDataJSON()).toEqual({ phone: '0378808430', password: 'test-pass', publicKey: expect.any(String) })
      return route.fulfill({ json: { accessToken: 'test-admin', rememberedId: 'device' } })
    }
    if (path === '/admin/session/challenge') return route.fulfill({ json: { challenge: 'challenge' } })
    if (path === '/admin/session/restore') {
      restores++
      expired = false
      expect(req.postDataJSON()).toEqual({ id: 'device', challenge: 'challenge', signature: expect.any(String) })
      return route.fulfill({ json: { accessToken: 'test-admin-' + restores } })
    }
    if (expired) return route.fulfill({ status: 401 })
    if (path.startsWith('/admin/')) expect(req.headers().authorization).toBe(restores ? 'Bearer test-admin-' + restores : 'Bearer test-admin')
    if (path === '/auth/logout') return route.fulfill({ status: 204 })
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
    if (path === '/admin/bookings') {
      const row = { time: '09:00', endTime: '09:20', partySize: 1, services: [service], total: 100000, status: 'CONFIRMED', date: '2025-01-01' }
      return route.fulfill({ json: [
        { ...row, id: 'a', phone: '0900000001', customerName: 'Minh Anh' },
        { ...row, id: 'b', phone: '0900000002' },
      ] })
    }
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
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Lịch hẹn', exact: true })).toBeVisible()
  for (const [name, phone] of [['Minh Anh', '0900000001'], ['Khách', '0900000002']]) {
    const row = page.getByRole('article').filter({ hasText: name + ' - ' + phone })
    const link = row.getByRole('link', { name: phone })
    await expect(link).toHaveAttribute('href', 'tel:' + phone)
    await link.click({ trial: true })
  }
  await page.getByLabel('Tìm khách').fill('0900')
  await button('Về lịch hẹn hôm nay').click()
  await expect(page.getByLabel('Tìm khách')).toHaveValue('')
  expired = true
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
  await button('Quản lý lịch').click()
  await page.getByLabel(/Khoảng cách/).fill('30')
  const date = page.getByLabel('Chọn ngày nghỉ')
  await date.fill('2030-01-02')
  await button('Thêm ngày nghỉ').click()
  await date.fill('2030-01-02')
  await expect(button('Đã thêm ngày này')).toBeDisabled()
  await date.fill('2030-01-03')
  await button('Thêm ngày nghỉ').click()
  const history = page.getByRole('table', { name: 'Danh sách lịch nghỉ' })
  await history.getByRole('row').filter({ hasText: '03/01/2030' }).getByText('Xóa').click()
  await date.fill('2030-01-03')
  await page.getByLabel('Buổi nghỉ').selectOption('afternoon')
  await button('Thêm buổi nghỉ').click()
  const newest = history.locator('tbody tr').first()
  await expect(newest).toContainText('12:00 – 18:00')
  await newest.getByText('Sửa').click()
  await date.fill('2030-01-01')
  await button('Áp dụng').click()
  await expect(newest).toContainText('01/01/2030')
  await button('Lưu thay đổi').click()
  await expect(page.getByText('Đã lưu thay đổi')).toBeVisible()
  expect(restores).toBe(2)
  expect(settings.interval).toBe(30)
  expect(settings).toMatchObject({ closedDates: ['2030-01-02'], breaks: [
    { date: '2030-01-01', start: '12:00', end: '18:00' },
  ] })
  await button('Về lịch hẹn hôm nay').click()
  await expect(page.getByLabel('Tìm khách')).toBeVisible()
  await page.goto(url)
  const times = page.locator('#schedule .rail button')
  await expect(times).toHaveCount(24)
  await expect(times.nth(1)).toHaveText('08h30')
  await expect(times.last()).toHaveText('19h30')
  await button('Tra cứu').click()
  await page.getByRole('link', { name: 'Vào trang quản lý' }).click()
  await button('Đăng xuất').click()
  await expect(page).toHaveURL(url + '/')
  await page.goto(url + '/admin/')
  await expect(page.getByLabel('Số điện thoại tra cứu')).toBeVisible()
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
  await expect(dialog).toContainText('Khách - 0900000001')
  await expect(dialog.getByRole('link', { name: '0900000001' })).toHaveAttribute('href', 'tel:0900000001')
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

test('Kiểu tóc cũ thêm nhiều ảnh, đổi ảnh đại diện và xem album', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const root = 'http://127.0.0.1:5492'
  let settings = {
    open: '08:00', close: '20:00', interval: 20, capacity: 3, slides: [], work: ['/images/sport.webp', '/images/quiff.webp'],
    styles: [{ name: 'Side Part', image: '/images/side-part.webp', description: 'Tóc rẽ ngôi', shortText: 'Rẽ ngôi' }],
  }
  const uploads = ['/images/layer.webp', '/images/sport.webp', '/images/mohican.webp']
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname.slice('/api/v1'.length)
    if (path === '/shop') return route.fulfill({ json: settings })
    if (path === '/admin/login') return route.fulfill({ json: { accessToken: 'test' } })
    if (path === '/admin/shop') {
      if (req.method() === 'PUT') settings = req.postDataJSON().settings
      return route.fulfill({ json: { settings, revision: 1 } })
    }
    if (path === '/admin/images') return route.fulfill({ json: { url: uploads.shift() } })
    if (path === '/admin/push-config') return route.fulfill({ status: 204 })
    if (path === '/admin/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
    return route.fulfill({ json: [] })
  })
  await page.goto(root + '/admin/')
  await page.getByLabel('Số điện thoại tra cứu').fill('0378808430')
  await page.getByLabel('Mật khẩu quản trị').fill('test')
  await page.getByText('Vào trang quản lý').click()
  await page.getByLabel('Danh mục quản lý').click()
  await page.getByRole('button', { name: 'Kiểu tóc', exact: true }).click()
  await page.getByLabel('Thêm ảnh kiểu tóc').setInputFiles(['a.png', 'b.png'].map(name =>
    ({ name, mimeType: 'image/png', buffer: Buffer.from('mock') })))
  await page.getByLabel('Chọn ảnh 3 làm đại diện').click()
  await page.getByText('Lưu thay đổi').click()
  await expect(page.getByText('Đã lưu thay đổi')).toBeVisible()
  expect(settings.styles[0]).toMatchObject({ image: '/images/sport.webp', extraImages: ['/images/side-part.webp', '/images/layer.webp'] })
  await page.getByLabel('Danh mục quản lý').click()
  await page.getByRole('button', { name: 'Dấu ấn Barber', exact: true }).click()
  await page.getByLabel('Thêm ảnh vào bộ 2').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from('mock') })
  await page.getByLabel('Chọn ảnh 2 làm đại diện').click()
  await page.getByText('Lưu thay đổi').click()
  await expect(page.getByText('Đã lưu thay đổi')).toBeVisible()
  expect(settings).toMatchObject({
    work: ['/images/sport.webp', '/images/mohican.webp'], workExtras: { '/images/mohican.webp': ['/images/quiff.webp'] },
  })
  await page.goto(root)
  await expect(page.getByAltText('Kiểu tóc Side Part')).toHaveAttribute('src', '/images/sport.webp')
  await page.getByLabel('Xem ảnh Side Part').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('p, h2')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText('2 / 3')
  await page.keyboard.press('ArrowLeft')
  await expect(dialog).toContainText('1 / 3')
  await page.keyboard.press('Escape')
  await page.getByLabel('Xem ảnh Dấu ấn Barber 2').click()
  await expect(dialog).toContainText('2 / 3')
  await page.keyboard.press('ArrowRight')
  await expect(dialog).toContainText('3 / 3')
  await dialog.getByLabel('Đóng ảnh').click()
  await expect(dialog).not.toBeVisible()
})

test('Lịch hẹn ưu tiên lượt sắp tới, tự đổi khi qua giờ và để lịch hủy cuối danh sách', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-15T08:20:05+07:00') })
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
  await page.route('**/api/v1/**', route => {
    const url = new URL(route.request().url())
    const path = url.pathname.slice('/api/v1'.length)
    if (path === '/shop') return route.fulfill({ json: {
      open: '08:00', close: '20:00', interval: 20, capacity: 3, styles: [], work: [], slides: [],
    } })
    if (path === '/admin/login') return route.fulfill({ json: { accessToken: 'test-admin' } })
    if (path === '/admin/notifications') return route.fulfill({ json: { items: [], unreadCount: 0 } })
    if (path === '/admin/push-config') return route.fulfill({ status: 204 })
    if (path === '/admin/bookings') {
      const date = url.searchParams.get('date')
      const slots = [
        ['08:40', '09:00', 'CANCELLED'], ['09:20', '09:40', 'CONFIRMED'], ['08:00', '08:20', 'CONFIRMED'],
        ['08:20', '08:40', 'CONFIRMED'], ['07:40', '08:00', 'COMPLETED'], ['09:00', '09:20', 'CONFIRMED'],
      ]
      return route.fulfill({ json: slots.map(([time, endTime, status], i) => ({
        id: String(i), date, time, endTime, status, closureConflict: i === 3, phone: '090000000' + i, partySize: 1, services: [], total: 0,
      })) })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('http://127.0.0.1:5492/admin/')
  await page.getByLabel('Số điện thoại tra cứu').fill('0378808430')
  await page.getByLabel('Mật khẩu quản trị').fill('test')
  await page.getByText('Vào trang quản lý').click()
  const times = page.locator('article strong.text-subtitle')
  await expect(times).toHaveText(['08:20', '09:00', '09:20', '08:00', '07:40', '08:40'])
  await expect(page.locator('article').first()).toContainText('Đến giờ')
  await expect(page.getByText('Trùng giờ nghỉ')).toHaveCount(1)
  await expect(page.locator('article').first().getByText('Trùng giờ nghỉ')).toBeVisible()
  await page.clock.fastForward(60_000)
  await expect(times).toHaveText(['09:00', '09:20', '08:20', '08:00', '07:40', '08:40'])
  await expect(page.locator('article').first()).toContainText('Tiếp theo')
  await page.getByRole('button', { name: /^Đã đặt/ }).click()
  await expect(times).toHaveText(['09:00', '09:20', '08:20', '08:00'])
  await page.getByLabel('Tìm khách').fill('0900000001')
  await expect(times).toHaveText(['09:20'])
  await expect(page.locator('article')).not.toContainText('Tiếp theo')
  await page.getByLabel('Tìm khách').clear()
  await page.getByLabel('Ngày hẹn').fill('2026-12-16')
  await expect(times).toHaveText(['08:00', '08:20', '09:00', '09:20'])
})

for (const width of [390, 1366]) {
  test('Thống kê khách quen, đánh dấu và bỏ sao trên lịch hẹn ở ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    let failNextSave = true
    const customer = { phone: '0900000001', customerName: 'Tuấn Anh', regular: false, completed: 7, lastVisit: '2026-11-14' }
    const other = { phone: '0900000002', regular: false, completed: 1, lastVisit: '2026-12-10' }
    await page.routeWebSocket('**/api/v1/slots/live', () => {})
    await page.route('**/api/v1/**', route => {
      const req = route.request()
      const url = new URL(req.url())
      const path = url.pathname.slice('/api/v1'.length)
      if (path === '/shop') return route.fulfill({ json: {
        open: '08:00', close: '20:00', interval: 20, capacity: 3, slides: [], work: [], styles: [],
      } })
      if (path === '/admin/login') return route.fulfill({ json: { accessToken: 'test' } })
      if (path === '/admin/push-config') return route.fulfill({ status: 204 })
      if (path === '/admin/notifications') return route.fulfill({ json: { unreadCount: 0, items: [] } })
      if (path === '/admin/statistics') return route.fulfill({ json: {
        revenue: 0, projectedRevenue: 0, confirmed: 0, completed: 0, cancelled: 0, customers: 0, bookings: 0, guests: 0,
        series: Array.from({ length: 7 }, (_, i) => ({ label: String(i), guests: 0, completedGuests: 0, cancelledGuests: 0, bookings: 0 })),
      } })
      if (path === '/admin/customers') {
        const entries = [customer, other].filter(row => row.phone.includes(url.searchParams.get('phone') || '') &&
          (url.searchParams.get('regularOnly') !== 'true' || row.regular))
        return route.fulfill({ json: { entries, total: entries.length, pages: 1, offset: 0 } })
      }
      if (path === '/admin/customers/regular') {
        expect(req.method()).toBe('PUT')
        expect(req.postDataJSON()).toEqual({ phone: customer.phone })
        if (failNextSave) {
          failNextSave = false
          return route.fulfill({ status: 500, json: { message: 'Không thể lưu khách quen.' } })
        }
        customer.regular = url.searchParams.get('value') === 'true'
        return route.fulfill({ status: 204 })
      }
      if (path === '/admin/bookings') return route.fulfill({ json: [customer, other].map((row, i) => ({
        ...row, id: String(i), date: url.searchParams.get('date'), time: '0' + (8 + i) + ':00',
        endTime: '0' + (8 + i) + ':20', partySize: 1, services: [], total: 50000, status: 'CONFIRMED',
      })) })
      return route.fulfill({ json: [] })
    })
    await page.goto('http://127.0.0.1:5492/admin/')
    await page.getByLabel('Số điện thoại tra cứu').fill('0378808430')
    await page.getByLabel('Mật khẩu quản trị').fill('test')
    await page.getByText('Vào trang quản lý').click()
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const openRanking = async () => {
      if (width < 1024) await button('Danh mục quản lý').click()
      await button('Thống kê').click()
      await button('Khách quen').click()
    }
    const mark = page.getByRole('checkbox', { name: 'Khách quen ' + customer.phone })
    const star = page.getByRole('img', { name: 'Khách quen' })
    await openRanking()
    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(2)
    await expect(rows.first().getByRole('cell', { name: '7', exact: true })).toBeVisible()
    await expect(mark).not.toBeChecked()
    await mark.click()
    await expect(page.getByRole('alert')).toHaveText('Không thể lưu khách quen.')
    await expect(mark).not.toBeChecked()
    await expect(star).toHaveCount(0)
    await mark.check()
    const alignment = await mark.evaluate(input => {
      const box = input.getBoundingClientRect()
      const row = input.closest('tr')!.getBoundingClientRect()
      const header = input.closest('table')!.querySelector('th:last-child')!.getBoundingClientRect()
      return [box.x + box.width / 2 - header.x - header.width / 2, box.y + box.height / 2 - row.y - row.height / 2]
    })
    for (const delta of alignment) expect(Math.abs(delta)).toBeLessThan(1)
    await page.getByRole('region', { name: 'Xếp hạng khách hàng' }).screenshot({ path: test.info().outputPath('ranking-' + width + '.png') })
    await expect(star).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await button('Về lịch hẹn hôm nay').click()
    await expect(page.getByRole('article').filter({ hasText: 'Tuấn Anh' }).getByRole('img', { name: 'Khách quen' })).toBeVisible()
    await expect(star).toHaveCount(1)
    await expect(page.getByRole('link', { name: customer.phone })).toHaveAttribute('href', 'tel:' + customer.phone)
    await openRanking()
    await expect(mark).toBeChecked()
    await page.getByLabel('Tìm theo số điện thoại').fill('0002')
    await button('Tìm').click()
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText(other.phone)
    await page.getByLabel('Tìm theo số điện thoại').clear()
    await button('Đã đánh dấu').click()
    await expect(rows).toHaveCount(1)
    await mark.click()
    await expect(page.getByText('Chưa đánh dấu khách quen nào.')).toBeVisible()
    await button('Về lịch hẹn hôm nay').click()
    await expect(page.getByRole('article')).toHaveCount(2)
    await expect(star).toHaveCount(0)
  })
}

test('Lịch nghỉ trên điện thoại khóa đúng giờ kết thúc và phân trang lịch sử', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.install({ time: new Date('2026-12-24T11:59:30+07:00') })
  const settings = {
    open: '08:00', close: '20:00', interval: 20, capacity: 3, styles: [], work: [], slides: [],
    closedDates: Array.from({ length: 10 }, (_, i) => '2026-12-' + (10 + i)),
    breaks: [
      { date: '2026-12-24', start: '08:00', end: '12:00' },
      { date: '2026-12-24', start: '12:00', end: '18:00' },
    ],
  }
  await page.routeWebSocket('**/api/v1/slots/live', () => {})
  await page.route('**/api/v1/**', r => {
    const path = new URL(r.request().url()).pathname.slice('/api/v1'.length)
    if (path === '/shop') return r.fulfill({ json: settings })
    if (path === '/admin/login') return r.fulfill({ json: { accessToken: 'test' } })
    if (path === '/admin/shop') return r.fulfill({ json: { revision: 1, settings } })
    if (path === '/admin/notifications') return r.fulfill({ json: { items: [], unreadCount: 0 } })
    if (path === '/admin/push-config') return r.fulfill({ status: 204 })
    return r.fulfill({ json: [] })
  })
  await page.goto('http://127.0.0.1:5492/admin/')
  await page.getByLabel('Số điện thoại tra cứu').fill('0378808430')
  await page.getByLabel('Mật khẩu quản trị').fill('test')
  await page.getByText('Vào trang quản lý').click()
  await page.getByLabel('Danh mục quản lý').click()
  await page.getByRole('button', { name: 'Quản lý lịch' }).click()
  const table = page.getByRole('table')
  const morning = table.getByRole('row').filter({ hasText: 'Buổi sáng' })
  const afternoon = table.getByRole('row').filter({ hasText: 'Buổi chiều' })
  await expect(morning.getByText('Xóa')).toBeVisible()
  await page.clock.fastForward(30_000)
  await expect(morning.getByRole('button')).toHaveCount(0)
  await page.clock.fastForward(4 * 3600000)
  await expect(afternoon.getByText('Sửa')).toBeEnabled()
  await page.clock.fastForward(2 * 3600000)
  await expect(afternoon.getByRole('button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sau', exact: true }).click()
  await expect(table.locator('tbody tr')).toHaveCount(2)
  await expect(table.getByRole('button')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
