import { ApiError, type BarberApi } from './contract'
import { demo } from './demo'
export { ApiError }

export const base = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').trim().replace(/\/$/, '')
export const isDemo = !base

export async function request<T>(
  path: string,
  options: { method?: string; body?: object; token?: string; key?: string } = {},
): Promise<T> {
  const { method = 'GET', body, token, key } = options
  const response = await fetch(base + path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(body instanceof FormData ? 180000 : 15000),
    headers: {
      Accept: 'application/json',
      ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(key && { 'Idempotency-Key': key }),
    },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  })
  if (!response.ok) {
    const errors: Record<number, string> = {
      400: 'Thông tin không hợp lệ. Vui lòng kiểm tra lại.',
      401: token ? 'Phiên đã hết hạn. Vui lòng đăng nhập lại.' : 'Số điện thoại hoặc mật khẩu không đúng.',
      403: 'Số điện thoại đã bị chặn đặt lịch. Vui lòng liên hệ cửa hàng.',
      409: 'Lịch vừa thay đổi. Vui lòng chọn lại khung giờ.',
      413: 'Mỗi ảnh được phép tối đa 20 MB.',
      429: 'Đã đạt giới hạn yêu cầu. Vui lòng thử lại sau hoặc gọi cửa hàng.',
    }
    const detail = await response.json().catch(() => null)
    throw new ApiError((path.startsWith('/admin/') || response.status === 503 ? detail?.message : '') || errors[response.status] || 'Không thể xử lý yêu cầu. Vui lòng thử lại.', response.status)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api: BarberApi = isDemo
  ? demo
  : {
      services: () => request('/services'),
      slots: (date, serviceIds, partySize) => {
        const params = new URLSearchParams({ date, partySize: String(partySize) })
        serviceIds.forEach((id) => params.append('serviceIds', id))
        return request('/slots?' + params)
      },
      book: (body, key) => request('/bookings', { method: 'POST', body, key }),
      lookup: phone => request('/bookings/lookup', { method: 'POST', body: { phone } }),
      cancel: (key, id) => request('/bookings/' + encodeURIComponent(id), { method: 'DELETE', key }),
    }

export function errorText(error: unknown) {
  if (!window.isSecureContext) return 'Hãy mở trang qua HTTPS hoặc localhost để tiếp tục.'
  return error instanceof ApiError ? error.message : 'Không thể kết nối. Vui lòng thử lại.'
}
