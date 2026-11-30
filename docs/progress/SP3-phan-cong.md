# Phân công SP3

Mỗi thành viên phụ trách 1/3 khối lượng (33⅓%), gồm triển khai, kiểm thử, tài liệu và giải thích khi bảo vệ. Chia theo nhóm chức năng xuyên suốt giao diện, API và dữ liệu để mỗi người đều phải nắm nghiệp vụ và cách xử lý kỹ thuật. Độ khó của cả ba phần được ước tính tương đương, khoảng 4/5; đây là đánh giá để phân công, không phải số đo thực tế.

Đây là phân công trách nhiệm cho SP3, không phải xác nhận lịch sử ai đã viết mã. Commit giữ nguyên tác giả Git thực tế. Trách nhiệm SP1 trong `AGENTS.md` được giữ nguyên.

## Phạm Minh Hùng — Chi tiết nhiệm vụ và lịch

**Tỷ lệ: 1/3. Độ khó dự kiến: 4/5.**

- Phụ trách trạng thái, mức ưu tiên, nhãn, ngày bắt đầu, hạn hoàn thành và thời lượng ước lượng: giao diện nhập liệu, hợp đồng API, kiểm tra dữ liệu và lưu thay đổi.
- Phụ trách chế độ Lịch, vị trí nhiệm vụ theo hạn, nhóm chưa đặt hạn và bố cục trên điện thoại.
- Giải thích quy tắc ngày bắt đầu không vượt hạn, thời điểm hoàn thành/mở lại và việc đã hoàn thành không còn trong danh sách việc đang mở.
- Kiểm thử lưu chi tiết, dữ liệu không hợp lệ, chuyển hoàn thành/mở lại, hiển thị lịch và lưu qua tải lại.

**Vị trí mã nguồn:** phần trường chi tiết trong `apps/web/components/TaskDrawer.tsx`; phần Calendar trong `apps/web/components/TaskViews.tsx`; phần hiển thị thông tin trong `ProjectPage.tsx`; các trường Task và migration nhãn trong `packages/db/prisma`; phần tương ứng của TaskCreate/TaskUpdate trong `packages/contracts/openapi.yaml`, controller và service của projects. Kiểm thử tương ứng trong `tests/e2e/sp3.spec.ts` và `tests/sp3.integration.cjs`.

**Nội dung cần trả lời khi bảo vệ:** Vì sao kiểm tra dữ liệu ở cả giao diện và máy chủ? Trạng thái hoàn thành được lưu và mở lại thế nào? Lịch lấy ngày nào để hiển thị nhiệm vụ? Nhãn và thời lượng được lưu theo kiểu dữ liệu nào?

## Nguyễn Hoàng Phú — Nhiệm vụ con và tính toàn vẹn dữ liệu

**Tỷ lệ: 1/3. Độ khó dự kiến: 4/5.**

- Phụ trách tạo, hiển thị và mở nhiệm vụ con; quan hệ cha–con một cấp; nhóm cha/con trong chế độ Danh sách.
- Phụ trách kiểm tra cha còn hoạt động, cha/con cùng dự án và workspace, ngăn tạo cháu và ngăn đổi cha qua API cập nhật.
- Phụ trách xóa mềm nhiệm vụ cha và con trong cùng giao dịch; kiểm tra quyền và phiên bản liên quan đến thao tác này.
- Kiểm thử quyền Viewer, cha khác dự án/workspace, tạo nhiều cấp, cha đã xóa, xóa cha/con và thao tác trên con sau khi cha bị xóa.
- Phụ trách môi trường database kiểm thử riêng và cấu hình khởi động E2E để các phép thử không dùng dữ liệu development.

**Vị trí mã nguồn:** phần nhiệm vụ con trong `TaskDrawer.tsx`, nhóm Danh sách trong `ProjectPage.tsx`; phần `parentTaskId`, tạo con và xóa cha/con trong `apps/api/src/projects/projects.controller.ts`, `projects.service.ts` và schema Prisma; `scripts/local-db.mjs`, `dev-sp1.mjs`, `dev-e2e.mjs`, `playwright.config.ts`. Kiểm thử tương ứng trong `tests/sp3.integration.cjs` và `tests/e2e/sp3.spec.ts`.

**Nội dung cần trả lời khi bảo vệ:** Vì sao chỉ cho phép một cấp nhiệm vụ con? Ngăn liên kết sang dự án/workspace khác ở đâu? Xóa mềm cha ảnh hưởng con thế nào? Vì sao cần transaction và database kiểm thử riêng?

## Phạm Minh Hoàng — Kanban và xử lý cập nhật đồng thời

**Tỷ lệ: 1/3. Độ khó dự kiến: 4/5.**

- Phụ trách chế độ Kanban: cột trạng thái, kéo thả giữa cột, sắp xếp trước thẻ khác và đổi trạng thái bằng bộ chọn.
- Phụ trách API task-options/move, kiểm tra quyền, trạng thái và thẻ hàng xóm thuộc đúng phạm vi.
- Phụ trách thứ tự position, kiểm tra version, khóa workspace và tăng phiên bản các bản ghi bị sắp xếp lại; ghi audit/outbox trong cùng transaction.
- Phụ trách cập nhật lạc quan trên giao diện, hoàn nguyên và tải lại khi máy chủ từ chối thao tác.
- Kiểm thử thứ tự thẻ, quyền ghi, hàng xóm sai phạm vi, hai thao tác đồng thời, rollback khi outbox lỗi và hoàn nguyên giao diện.

**Vị trí mã nguồn:** phần Kanban trong `TaskViews.tsx`, xử lý move trong `ProjectPage.tsx`; phần task-options/move và helper trạng thái trong controller/service của projects; hợp đồng move trong `packages/contracts/openapi.yaml`. Kiểm thử tương ứng trong `tests/sp3.integration.cjs` và `tests/e2e/sp3.spec.ts`.

**Nội dung cần trả lời khi bảo vệ:** Kéo thả gửi dữ liệu gì? Vì sao cần position và version? Hai người cùng di chuyển một thẻ được xử lý thế nào? Khi ghi outbox thất bại, dữ liệu và giao diện trở về trạng thái nào?

## Phối hợp và nghiệm thu

- Tệp dùng chung được chia theo chức năng ở trên, không giao toàn bộ service hay toàn bộ bộ kiểm thử cho một người. Mỗi người giải thích và kiểm tra phần API, dữ liệu, giao diện thuộc chức năng mình phụ trách.
- Hùng và Hoàng thống nhất quy tắc chuyển trạng thái giữa chi tiết và Kanban; Phú và Hoàng thống nhất version, quyền và transaction; Hùng và Phú thống nhất hiển thị nhiệm vụ con ở Danh sách/Lịch.
- Mỗi người chuẩn bị một luồng thành công, một trường hợp lỗi và bằng chứng kiểm thử cho phần của mình. Cả ba cùng rà soát hợp đồng API, tài liệu SP3 và kết quả typecheck, unit test, integration, E2E, build.
- Nhóm câu hỏi là nội dung cần chuẩn bị, không giới hạn câu hỏi của giảng viên. Cả ba cần nắm luồng chung: giao diện → API → kiểm tra quyền/dữ liệu → database → phản hồi giao diện.
- Tỷ lệ bằng nhau là mục tiêu phân công; đóng góp thực tế cần đối chiếu sản phẩm bàn giao, review và lịch sử Git.
