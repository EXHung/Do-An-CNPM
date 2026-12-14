# Dữ liệu demo SP3

Bộ dữ liệu tổng hợp dùng để học tập và trình bày chức năng, không phản ánh tiến độ hay lịch sử đóng góp thực tế.

## Tạo dữ liệu trên máy thành viên

1. Pull nhánh `sprint/sp3`, cài dependencies theo README.
2. Chạy `node scripts/dev-sp1.mjs` và giữ Terminal này mở. Chờ web cổng 3000 và API cổng 4000 sẵn sàng.
3. Mở Terminal thứ hai tại thư mục gốc và chạy:

```powershell
$env:DEMO_PASSWORD = Read-Host 'Nhap mat khau chung cho tai khoan demo (it nhat 10 ky tu)'
node scripts/seed-demo-local.cjs
Remove-Item Env:DEMO_PASSWORD
```

Nhập mật khẩu demo nhóm đã thống nhất. Script nhận mật khẩu qua biến môi trường, dùng hàm băm scrypt của dự án và không in mật khẩu trong kết quả. Chỉ dùng cho database phát triển trên máy; script từ chối `NODE_ENV=production`.

## Tài khoản được tạo

- `hung@orbit.test`: Phạm Minh Hùng — OWNER (chủ sở hữu).
- `phu@orbit.test`: Nguyễn Hoàng Phú — ADMIN (quản trị viên).
- `hoang@orbit.test`: Phạm Minh Hoàng — MANAGER (quản lý).
- `member@orbit.test`: MEMBER (thành viên).
- `viewer@orbit.test`: VIEWER (người xem).

Tài khoản mới dùng mật khẩu nhập ở bước tạo dữ liệu. Nếu email đã tồn tại, script giữ nguyên tài khoản, mật khẩu và vai trò đã có. Trường `passwordMatches` trong kết quả chỉ cho biết mật khẩu nhập có khớp hay không.

## Nội dung mẫu

Workspace `Orbit CNPM — Dữ liệu mẫu` có hai dự án:

- `Orbit Workspace — Demo SP3`.
- `Website quản lý thư viện — Demo`.

Mỗi dự án có 8 nhiệm vụ chính và 2 nhiệm vụ con, tổng cộng 20 nhiệm vụ. Có trạng thái Cần làm/Đang làm/Hoàn thành, nhãn, đủ bốn mức ưu tiên, người phụ trách, ngày bắt đầu, thời lượng ước lượng, hạn đã qua/sắp tới và nhiệm vụ chưa đặt hạn. Ngày mẫu được tính theo ngày chạy lần đầu tại múi giờ Việt Nam.

Trong workspace demo, Hùng được giao phần chi tiết nhiệm vụ, nhãn và lịch; Phú được giao database và kiểm thử quyền; Hoàng được giao Kanban. Đây là phân công trong dữ liệu minh họa.

Với workspace khác đã có trên máy, script thêm dự án `Thực hành quản lý dự án — Dữ liệu mẫu` với 10 nhiệm vụ, giao cho các thành viên hiện có. Máy trống nhận 20 nhiệm vụ; số lượng tổng cộng tăng theo workspace sẵn có. Các tài khoản thử nghiệm cũ của máy người tạo không được sao chép sang máy khác.

Dự án `Orbit Workspace — Demo SP3` có bình luận và tệp `Checklist-demo.txt` trong nhiệm vụ `Xây dựng giao diện chi tiết nhiệm vụ` để trình bày SP4.

## Cách xem trên web

Đăng nhập tại `http://localhost:3000`, chọn `Orbit CNPM — Dữ liệu mẫu`, vào Dự án và mở `Orbit Workspace — Demo SP3`.

- Danh sách: mở nhiệm vụ để xem/chỉnh trạng thái, ưu tiên, nhãn, ngày và ước lượng.
- Kanban: xem ba cột trạng thái, thử kéo thả bằng tài khoản có quyền ghi.
- Lịch: xem nhiệm vụ theo hạn hoàn thành và nhóm Chưa đặt hạn.
- Tổng quan: xem Việc của tôi theo tài khoản đăng nhập.
- Viewer: xem dữ liệu; không có quyền sửa dự án/nhiệm vụ.

## Chạy lại và dữ liệu trên Git

Script tìm dự án/nhiệm vụ theo tên trong đúng phạm vi, chỉ tạo phần còn thiếu và không xóa dữ liệu. Không đổi tên dữ liệu mẫu nếu muốn chạy lại mà không tạo bản bổ sung. Các sửa đổi thông tin, hạn, trạng thái và mật khẩu hiện có được giữ nguyên; lần chạy sau không dời lại lịch mẫu.

Git lưu script và hướng dẫn để tái tạo dữ liệu. Không commit thư mục `.local`, database, session đăng nhập, runtime.json, tệp `.env` hoặc danh sách mật khẩu trong `work`.