import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource/be-vietnam-pro/800.css'
import './styles.css'
import App from './App'

import { loadShop } from './content'

const root = createRoot(document.getElementById('root')!)
async function start() {
  await loadShop().catch(() => console.warn('Chưa tải được thông tin cửa hàng.'))
  root.render(<StrictMode><App /></StrictMode>)
}
void start()
