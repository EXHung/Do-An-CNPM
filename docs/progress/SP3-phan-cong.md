# Phân công SP3

Phân công trách nhiệm và khối lượng ước tính cho SP3. Tỷ lệ tính cả độ khó, tích hợp và kiểm thử, không tính theo số dòng mã. Đây không phải thống kê đóng góp đã xác minh từ lịch sử Git. Commit giữ nguyên danh tính Git của người thực hiện, không gán tác giả thay cho thành viên khác.

| Thành viên | Tỷ lệ ước tính | Công việc phụ trách | Mã nguồn và kiểm thử |
| --- | --- | --- | --- |
| Phạm Minh Hùng | 34% | Giao diện chi tiết nhiệm vụ, trạng thái, ưu tiên, nhãn, thời gian và nhiệm vụ con; Danh sách/Kanban/Lịch; kéo thả, phản hồi lỗi và hoàn nguyên; kiểm thử trình duyệt và demo | `apps/web/components/TaskDrawer.tsx`, `ProjectPage.tsx`, `TaskViews.tsx`; `apps/web/app/orbit.css`; `tests/e2e/sp3.spec.ts` |
| Nguyễn Hoàng Phú | 33% | Cấu trúc dữ liệu và migration bổ sung nhãn; hợp đồng và kiểu API; cấu hình chạy và database kiểm thử riêng; cấu hình lint; phối hợp kiểm tra tương thích dữ liệu và build | `packages/db/prisma/schema.prisma`, `migrations/20261118000100_sp3_task_details/migration.sql`; `packages/contracts/openapi.yaml`, `api.generated.ts`; `scripts/local-db.mjs`, `dev-sp1.mjs`, `dev-e2e.mjs`; `playwright.config.ts`, `eslint.config.mjs`, `package.json` |
| Phạm Minh Hoàng | 33% | API chi tiết nhiệm vụ và danh sách trạng thái; kiểm tra dữ liệu và quyền; giới hạn nhiệm vụ con một cấp, xóa mềm cha/con; sắp xếp Kanban, version, transaction và audit/outbox; kiểm thử tích hợp PostgreSQL | `apps/api/src/projects/projects.controller.ts`, `projects.service.ts`; `apps/api/src/main.ts`; `tests/sp3.integration.cjs` |

## Phối hợp và nghiệm thu

- Hùng và Hoàng thống nhất dữ liệu giao diện, thao tác kéo thả và xử lý xung đột 409.
- Phú và Hoàng phối hợp schema, migration, hợp đồng API và kiểm tra transaction trên PostgreSQL.
- Mỗi thành viên kiểm tra phần mình phụ trách; Hùng tổng hợp kịch bản demo, Phú kiểm tra môi trường/build, Hoàng kiểm tra quyền và tính toàn vẹn dữ liệu.
- Cả ba cùng rà soát `README.md` và `docs/progress/SP3.md`. Bảng này phân công trong SP3; trách nhiệm SP1 đã thống nhất trong `AGENTS.md` vẫn được giữ nguyên.
- Không tạo commit giả danh hoặc coi bảng này là bằng chứng từng thành viên đã trực tiếp viết các tệp tương ứng. Khi báo cáo đóng góp thực tế, đối chiếu thêm commit, review và sản phẩm bàn giao.
