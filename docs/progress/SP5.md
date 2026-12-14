# SP5 — Nghiệm thu và bàn giao

- Kiểm tra hồi quy đăng nhập, phân quyền, dự án, nhiệm vụ và các chế độ xem từ SP1–SP3. Kiểm tra SP4 trên PostgreSQL và qua trình duyệt với workspace riêng.
- Bộ kiểm thử kiểm tra màn hình nhỏ, nhãn biểu mẫu, thao tác Danh sách/Kanban/Lịch, tìm kiếm, bình luận, tải tệp và báo cáo. Có ca Viewer bị từ chối sửa và người ngoài workspace bị từ chối đọc.
- Xem [hướng dẫn tạo dữ liệu demo](../demo-data.md) và [hướng dẫn triển khai](../deployment.md). Cấu hình triển khai gồm Docker Compose, Caddy HTTPS, Supabase Auth và PostgreSQL.

Kết quả nghiệm thu local ngày 14/12/2026: 16 kiểm thử đơn vị, 50 kiểm thử tích hợp PostgreSQL và 6 kịch bản Chromium đã qua. Kịch bản sửa trạng thái dự án SP2 được chạy lại sau khi giới hạn thao tác vào hộp thoại chỉnh sửa.

Nghiệm thu trên môi trường thật cần máy chủ Docker, tên miền, database và cấu hình Supabase. Các bước kiểm tra sau triển khai được ghi trong hướng dẫn bàn giao.
