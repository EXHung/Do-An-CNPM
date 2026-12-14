# Triển khai Orbit Workspace

## Chạy nghiệm thu trên máy

Chạy theo README và [hướng dẫn dữ liệu demo](demo-data.md). Web mặc định tại http://localhost:3000, API tại http://localhost:4000/api/v1/health.

## Chạy trên máy chủ HTTPS

Chuẩn bị máy chủ có Docker và Compose, tên miền trỏ về máy chủ, cổng 80/443, PostgreSQL qua kết nối có TLS và dự án Supabase Auth. Dùng kết nối trực tiếp hoặc session pooler có quyền áp dụng migration. Thiết lập Site URL trong Supabase theo tên miền của Orbit.

Sao chép `.env.deploy.example` thành `.env.deploy` và điền tên miền, URL database, cấu hình Supabase Auth và khóa phiên (32 byte ngẫu nhiên, mã hóa base64). Nếu dùng email mời tự động, thêm biến SMTP theo README. Giữ tệp cấu hình thực tế ngoài Git.

```sh
docker compose --env-file .env.deploy up --build -d
docker compose --env-file .env.deploy ps
```

Caddy cấp TLS và phục vụ web/API trên cùng tên miền. API áp dụng migration khi khởi động. Sau khi dịch vụ sẵn sàng, mở `https://<tên-miền>/api/v1/health`, rồi xác minh đăng nhập Supabase, phân quyền, bình luận và tải tệp bằng tài khoản kiểm thử. Sao lưu PostgreSQL trước mỗi đợt nâng cấp vì database chứa cả nội dung tệp đính kèm.
