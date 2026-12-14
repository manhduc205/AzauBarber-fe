# Anh Zậu Barber Shop

Trang đặt lịch một tiệm, viết bằng React, TypeScript, Vite và Tailwind CSS. Từ 1024 px trở lên, phiếu hẹn nằm bên phải. Trên màn hình nhỏ, nút chốt giờ và tổng tiền nằm ở đáy màn hình.

## Chạy và kiểm tra

Mặc định `npm run dev` chuyển tiếp `/api` đến Docker qua `127.0.0.1:8088`. Khởi động Docker Compose từ AzauBarber bằng `docker compose up -d --build --wait`. Có thể mở trực tiếp http://localhost:8088 và http://localhost:8088/admin. Chọn **Tra cứu**, nhập số chủ quán `0378 808 430` để hiện ô mật khẩu quản trị. Đổi mật khẩu trong mục **Đổi mật khẩu**. Khách xem lịch theo số điện thoại và có thể tự hủy từ trình duyệt đã đặt.

Khi debug Spring Boot từ IDE, chạy `docker compose up -d --wait mysql` trong AzauBarber. Chạy Spring Boot từ thư mục đó, sau đó dùng `npm run dev:local` trong AzauBarber-fe để gọi Spring tại `127.0.0.1:8082`. Giữ `VITE_API_BASE_URL=/api/v1` để dùng proxy. Chỉ đặt `VITE_API_BASE_URL=` trong `.env.local` khi muốn dùng dữ liệu demo.

Dùng Node.js 22.19 trở lên và npm. Trong thư mục dự án, chạy lần lượt các lệnh sau.

```sh
npm ci
npm run dev
```

- `npm test` chạy Playwright với Chrome cài trên máy. Hai máy chủ tạm ở cổng 5491 và 5492 phục vụ dữ liệu dùng thử và API giả lập. Bộ kiểm thử không gửi SMS hay tạo lịch thật.
- `npm run build` kiểm tra kiểu dữ liệu rồi tạo `dist/`.
- `npm run preview` xem lại bản build trên máy.

## Dữ liệu và cấu hình

Sao chép `.env.example` thành `.env.local` nếu cần đổi cấu hình. Khởi động lại Vite hoặc build lại sau khi thay đổi. Các biến `VITE_*` được đóng gói công khai.

| Biến | Cách dùng |
| --- | --- |
| `VITE_API_BASE_URL` | Để trống cho bản dùng thử. Đặt `/api/v1` khi chạy cùng tên miền hoặc nhập URL HTTPS đầy đủ của Spring Boot. |
| `VITE_FACEBOOK_URL` | Mặc định mở [Facebook của tiệm](https://www.facebook.com/bao.cong.16100). |
| `VITE_TIKTOK_URL` | Mặc định mở [TikTok của tiệm](https://www.tiktok.com/@trongbach5). |
| `VITE_ZALO_URL` | URL Zalo chính thức. Mặc định dùng số điện thoại tiệm trong mẫu. |

- `GET /api/v1/shop` cung cấp nội dung và thiết lập từ trang quản trị. Bản demo trong `src/content.ts` chứa địa chỉ, giờ mở cửa, điện thoại, liên kết, nội dung banner và bộ sưu tập. Xem [nguồn ảnh và cách thay](docs/images.md).
- Bản demo dùng giờ mở cửa 08h00–20h00 theo giờ Việt Nam. Lượt kéo dài 20 phút, lượt cuối bắt đầu lúc 19h40. Lịch giữ đủ 36 ô mỗi ngày. Giờ đã bắt đầu hoặc hết chỗ có chữ xám, gạch ngang và không thể chọn.
- `src/api/demo.ts` mô phỏng bảy dịch vụ. Lịch chỉ lưu trong localStorage của trình duyệt hiện tại, tra cứu theo số điện thoại và không xác thực SMS. Dùng số thử nghiệm.
- `src/api/index.ts` gọi API thật khi đã cấu hình. Lỗi API được hiển thị cho người dùng, không tự chuyển sang dữ liệu mẫu.
- `src/useBooking.ts` quản lý lựa chọn, đồng bộ giờ trống và gửi phiếu. `src/components/` chứa các phần giao diện. Hai tệp HTML tham chiếu không được đưa vào bản build.

## Đưa lên hosting

1. Chọn chế độ bằng biến môi trường của hosting. Để nhận lịch thật, triển khai [API Spring Boot](docs/api.md) trước và cấu hình URL. Xác nhận lại liên kết mạng xã hội, số điện thoại, địa chỉ, giờ phục vụ, ảnh thực tế và giá dịch vụ.
2. Chọn lệnh cài `npm ci`, lệnh build `npm run build`, thư mục xuất `dist`. Có thể dùng Vercel, Netlify, Cloudflare Pages hoặc máy chủ tĩnh tại gốc tên miền. Bật HTTPS để dùng Web Crypto khi tạo mã yêu cầu và tra cứu lịch thử.
3. Khi dùng `/api/v1`, chuyển tiếp `/api/*` đến Spring Boot và giữ nguyên đường dẫn. Bản Docker dùng Nginx làm proxy. Proxy khai báo trong `vite.config.ts` dùng khi phát triển.
4. Kiểm tra đặt, tra cứu và huỷ lịch trên môi trường thử nghiệm có backend trước khi mở nhận lịch. Không đưa cả thư mục mã nguồn lên web server.
