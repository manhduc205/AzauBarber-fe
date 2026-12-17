import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import './styles.css'
import App from './App'
import { injectSpeedInsights } from '@vercel/speed-insights'

import { restoreSession } from './adminSession'
import { loadShop } from './content'

injectSpeedInsights()

const root = createRoot(document.getElementById('root')!)
async function start() {
  const admin = /^\/admin\/?$/.test(location.pathname)
  const shop = loadShop().catch(() => console.warn('Chưa tải được thông tin cửa hàng.'))
  try {
    const token = admin ? await restoreSession() : ''
    await shop
    root.render(<StrictMode><App signedIn={!!token} /></StrictMode>)
  } catch {
    root.render(<main className="page py-8 text-center">
      <p className="mb-4">Chưa kết nối được với trang quản lý.</p>
      <button className="action" onClick={() => void start()}>Thử lại</button>
    </main>)
  }
}
void start()
