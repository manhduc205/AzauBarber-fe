# Hợp đồng API Spring Boot

Frontend gọi Spring Boot tại /api/v1. Frontend dùng JSON trực tiếp, các mảng không bọc thêm trong trường `data`. Đường dẫn dưới đây tính từ `VITE_API_BASE_URL`, ví dụ `/api/v1`. Mã định danh là chuỗi. Giá tính theo đồng. Ngày và giờ theo `Asia/Ho_Chi_Minh`. Dùng `LocalDate` và `LocalTime` định dạng `yyyy-MM-dd` và `HH:mm` (không kèm giây).

| Phương thức và đường dẫn | Dữ liệu gửi | Trả về khi thành công |
| --- | --- | --- |
| GET `/shop` | — | `200 Settings`, thông tin, giờ, sức chứa, banner, ảnh và liên kết |
| GET `/services` | — | `200 Service[]` theo thứ tự hiển thị, mặc định chọn phần tử đầu |
| GET `/slots` | `?date=2026-12-17&partySize=2&serviceIds=cut-basic&serviceIds=gray-cover` | `200 Slot[]` tăng dần theo giờ, có thể gồm cả giờ bận |
| POST `/bookings` | `BookingRequest` và header `Idempotency-Key` | `201 Booking` với trạng thái `CONFIRMED` |
| POST `/bookings/lookup` | `{"phone":"0912345678"}` | `200 Booking[]` |
| DELETE `/bookings/{id}` | Idempotency-Key từ lần đặt | `204`, hủy phiếu còn trong tương lai |
| POST `/admin/login` | phone, password | accessToken của chủ quán |
| PUT `/admin/password` | currentPassword, newPassword và Bearer token | `204`, mọi phiên cũ hết hiệu lực |

## Ví dụ DTO

`Service` và `Slot` đều trả về dưới dạng mảng ở API danh sách.

```json
[
  {"id":"cut-basic","name":"Cắt Tóc","description":"Tư vấn, cắt và tạo kiểu tóc.","price":50000}
]
```

```json
[
  {"time":"17:00","available":false},
  {"time":"17:20","available":true}
]
```

`BookingRequest` cho phép khách đặt trước khi đăng nhập.

```json
{"phone":"0912345678","partySize":2,"date":"2026-12-17","time":"17:20","serviceIds":["cut-basic"]}
```

`Booking` chứa giá tại thời điểm đặt. Các trạng thái hỗ trợ là `CONFIRMED`, `CANCELLED`, `COMPLETED`.

```json
{
  "id":"bk-101",
  "partySize":2,
  "date":"2026-12-17",
  "time":"17:20",
  "services":[{"id":"cut-basic","name":"Cắt Tóc","description":"Tư vấn, cắt và tạo kiểu tóc.","price":50000}],
  "total":50000,
  "status":"CONFIRMED"
}
```

## Đồng bộ lịch

- `partySize` là số người trong một nhóm, tối đa bằng capacity. Một phiếu chiếm toàn bộ khoảng thời gian dịch vụ, kể cả khi chỉ có một người. Khi hai người đặt cùng lúc, máy chủ trả 409 cho người đến sau.
- WebSocket `/api/v1/slots/live` thông báo ngày vừa thay đổi hoặc settings. Gọi lại /slots để tính theo dịch vụ, tải lại /shop khi nhận settings. Thống kê trả thêm series theo từng giờ, ngày hoặc tháng.
- Nhật ký dùng GET /admin/audit?phone=&warnings=false&page=0. Dùng /admin/bans để xem, chặn và mở chặn số.

- Màn hình hiện 7 ngày từ hôm nay. Giờ mở cửa, đóng cửa, bước giờ và sức chứa lấy từ `/shop`. Các con số sau là mặc định. Đọc `serviceIds` bằng `@RequestParam List<String> serviceIds`. Giờ mở cửa từ 08h00 đến 20h00. Trả danh sách cách nhau 20 phút từ 08h00 đến 19h40, gồm cả giờ bận. Backend xác định thời lượng, giá, sức chứa và loại các lựa chọn kết thúc sau 20h00. Giao diện giữ đủ 36 ô. Giờ đã bắt đầu, giờ bận và giờ thiếu trong phản hồi đều bị khóa và gạch ngang.
- Khi ghi phiếu, kiểm tra lại giờ và đặt chỗ trong một giao dịch. Khi trùng lịch trả `409` để frontend nạp lại giờ. Khi nhận lại cùng khóa và nội dung yêu cầu đã thành công, trả lại phiếu cũ.
- Khách xem lịch bằng số điện thoại. Chỉ gửi khóa hủy khi có khóa lưu trên trình duyệt tạo lịch. Mã 401 dành cho sai mật khẩu hoặc phiên quản trị hết hạn. Mã 429 báo đã đạt giới hạn.
- Service có thêm maxPrice, childPrice tùy chọn. Đặt mã dịch vụ có hậu tố :child khi chọn mức trẻ em. Khi hoàn thành phiếu có khoảng giá, truyền amount trong khoảng tổng giá của các dịch vụ.
- Khi tách tên miền, cấu hình CORS cho origin frontend với `GET, POST, PUT, PATCH, DELETE, OPTIONS` và các header `Content-Type, Authorization, Idempotency-Key`. Nếu dùng cùng tên miền, có thể phục vụ trang tĩnh và API chung qua reverse proxy.
