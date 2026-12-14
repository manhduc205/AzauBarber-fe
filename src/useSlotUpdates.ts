import { useEffect, useRef } from 'react'
import { base, isDemo } from './api'

// Thông báo chỉ chứa ngày. Từng màn hình lấy lại dữ liệu phù hợp với dịch vụ đang chọn.
export function useSlotUpdates(onChange: (date: string) => void) {
  const callback = useRef(onChange)
  callback.current = onChange
  useEffect(() => {
    if (isDemo) return
    const url = new URL(base + '/slots/live', location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    let socket: WebSocket | undefined
    let disposed = false
    let retry = 0
    let delay = 1000
    let lastActivity = 0

    function connect() {
      if (disposed) return
      socket = new WebSocket(url)
      socket.onopen = () => {
        delay = 1000
        lastActivity = Date.now()
        callback.current('*')
      }
      socket.onmessage = event => {
        lastActivity = Date.now()
        if (event.data !== 'pong') callback.current(event.data)
      }
      socket.onclose = () => {
        if (disposed) return
        retry = window.setTimeout(connect, delay)
        delay = Math.min(15000, delay * 2)
      }
    }

    // Đợi React hoàn tất chu kỳ mount của StrictMode trước khi mở socket.
    retry = window.setTimeout(connect, 0)
    const timer = window.setInterval(() => {
      if (socket?.readyState !== WebSocket.OPEN) callback.current('*')
      else if (Date.now() - lastActivity > 50000) socket.close()
      else socket.send('ping')
    }, 20000)
    return () => {
      disposed = true
      window.clearTimeout(retry)
      window.clearInterval(timer)
      socket?.close()
    }
  }, [])
}
