# SP4 — Trao đổi, tìm kiếm và báo cáo

- Trong chi tiết nhiệm vụ, thành viên có quyền ghi có thể gửi bình luận và đính kèm tối đa 10 tệp, mỗi tệp tối đa 2 MB. Người xem có thể đọc và tải. Tệp được lưu trong PostgreSQL. API kiểm tra thành viên và nhiệm vụ ở mỗi lần tải, kể cả khi người dùng mở liên kết trực tiếp.
- Danh sách, Kanban và Lịch dùng chung tìm kiếm theo tên, mã, mô tả và nhãn. Bộ lọc hỗ trợ trạng thái, độ ưu tiên, người thực hiện và quá hạn. Sắp xếp Kanban cần bỏ bộ lọc để thấy đầy đủ các thẻ.
- Tổng quan và chi tiết dự án lấy báo cáo từ API. Tiến độ chỉ tính nhiệm vụ lá chưa hủy. Hệ thống tính theo tổng thời lượng nếu mọi nhiệm vụ lá đều có ước lượng dương, và theo số nhiệm vụ trong trường hợp còn thiếu ước lượng. Báo cáo trạng thái đếm tất cả nhiệm vụ đang tồn tại. Việc đã xong, bị hủy hoặc thuộc dự án đã đóng không được tính là quá hạn.
- Ghi bình luận, tệp và nhật ký diễn ra trong cùng giao dịch. Tệp trên nhiệm vụ đã xóa mềm không còn truy cập qua API.

Kịch bản trình bày: đăng nhập chủ sở hữu, mở dự án demo, lọc việc quá hạn, mở nhiệm vụ để bình luận và đính kèm, đối chiếu số liệu báo cáo. Sau đó đăng nhập Viewer để minh họa quyền đọc và tải.
