# SP3 chi tiết nhiệm vụ và theo dõi công việc

Kiểm chứng local ngày 18/11/2026. Phạm vi theo `docs/agile-plan.md`; không xác nhận lịch sử commit, push hay triển khai từ xa.

## Chức năng

- Trạng thái Cần làm, Đang làm, Hoàn thành; ghi completedAt khi hoàn thành, xóa dấu thời gian này khi mở lại. Việc đã hoàn thành không còn trong danh sách việc đang mở của tôi.
- Bốn mức ưu tiên, tối đa 10 nhãn theo nhiệm vụ, ngày bắt đầu, hạn và thời lượng ước lượng.
- Nhiệm vụ con một cấp, cùng workspace và dự án; xóa mềm cha và con cùng giao dịch.
- Danh sách, Kanban và lịch dùng chung Task API. Kanban kéo thả giữa cột hoặc xếp trước thẻ khác; lịch theo hạn hoàn thành và có nhóm chưa đặt hạn.
- Quyền ghi nhiệm vụ: Owner/Admin/Manager/Member; Viewer chỉ xem. Mọi mutation kiểm tra membership hiện tại ở máy chủ.
- Move kiểm tra phiên bản và hàng xóm; khóa workspace khi sắp xếp, cân lại vị trí và tăng version những bản ghi liên quan. Audit/outbox nằm trong cùng transaction. Giao diện hoàn nguyên và tải lại khi máy chủ từ chối thao tác.

## Kiểm chứng

- Typecheck web và API; ESLint; build Next.js.
- 16 unit/domain tests.
- 49 test/subtest tích hợp SP1–SP3 trên PostgreSQL thật: có kiểm tra xung đột đồng thời, cách ly workspace, giới hạn nhiệm vụ con và rollback khi outbox lỗi.
- 5 E2E SP1–SP3 trên Chromium: lưu chi tiết, con một cấp, kéo thả, ba chế độ xem, lưu qua reload, responsive. Trường hợp lỗi 409 trong E2E được giả lập ở HTTP để kiểm tra UI hoàn nguyên; backend 409 đồng thời được kiểm tra riêng trên PostgreSQL thật.
- E2E dùng database mới, cổng riêng; giữ dữ liệu development. Ảnh kiểm thử nằm trong `work/sp3-*.png`, là dữ liệu kiểm thử.

## Kịch bản demo

1. Đăng nhập vào workspace có quyền Member trở lên; mở một dự án.
2. Tạo nhiệm vụ, mở chi tiết, chọn ưu tiên Cao, thêm nhãn Giao diện và một hạn hoàn thành.
3. Thêm nhiệm vụ con, lưu rồi xem trong Danh sách.
4. Chuyển Kanban, kéo thẻ từ Cần làm sang Đang làm; mở lại để kiểm tra trạng thái.
5. Chọn Lịch và tháng tương ứng; nhiệm vụ nằm ở ngày hạn. Nhiệm vụ chưa đặt hạn ở nhóm bên dưới.
6. Đổi sang Hoàn thành; việc không còn ở phần việc đang mở của người được giao. Viewer không được ghi dữ liệu.

## Phạm vi tiếp theo

Bình luận, đính kèm, tìm kiếm/lọc và báo cáo tiến độ không được tính là hoàn thành trong SP3. Không có chuyển nhiệm vụ sang dự án khác hoặc nhiệm vụ con nhiều cấp. Nhãn là chuỗi theo nhiệm vụ, chưa có danh mục nhãn riêng cho workspace.

## Phân công nhóm

Xem [bảng phân công SP3](SP3-phan-cong.md) để biết trách nhiệm, tỷ lệ khối lượng ước tính và các tệp tương ứng của từng thành viên.
