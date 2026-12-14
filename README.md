# Orbit Workspace

SP1 triển khai US01 và US02: đăng ký, đăng nhập, đăng xuất, phân quyền, tạo/cập nhật không gian làm việc, mời và quản lý thành viên. SP2 triển khai US04 và US06: tạo, xem, sửa dự án; tạo, sửa, xóa nhiệm vụ; giao người thực hiện và đặt hạn hoàn thành. SP3 bổ sung trạng thái, độ ưu tiên, nhãn, ngày bắt đầu, ước lượng thời gian, nhiệm vụ con một cấp và các chế độ Danh sách/Kanban/Lịch. SP4 bổ sung bình luận, tệp đính kèm riêng tư, tìm kiếm/lọc và báo cáo tiến độ. SP5 bổ sung kiểm thử hồi quy, kịch bản nghiệm thu và cấu hình triển khai HTTPS. Giao diện và API dùng dữ liệu PostgreSQL được lưu trên đĩa.

## Tiến độ và GitHub

Repository: [EXHung/Do-An-CNPM](https://github.com/EXHung/Do-An-CNPM). Các hạng mục triển khai và kiểm thử theo sprint được ghi trong thư mục [báo cáo tiến độ](docs/progress/README.md).

- Lịch 5 sprint và checkpoint 10 tuần: [kế hoạch Agile](docs/agile-plan.md).
- Nhánh, commit, push và review theo sprint: [quy trình GitHub](docs/github-workflow.md).
- Tổng hợp nghiệm thu SP1: [báo cáo SP1](docs/progress/SP1.md).
- [SP4](docs/progress/SP4.md), [SP5](docs/progress/SP5.md) và [hướng dẫn triển khai](docs/deployment.md).
- Mẫu cập nhật các tuần tiếp theo: [tiến độ tuần](docs/progress/README.md).

`main` là bản tích hợp, `sprint/sp1` lưu mốc SP1; sprint tiếp theo dùng nhánh riêng. Commit ghi ngày và tác giả thực tế. Các khoảng thời gian trong kế hoạch không phải bằng chứng đã push ở những tuần đã qua.

## Chạy bản học tập

Yêu cầu Node.js 24 và pnpm 11.25.0. Từ thư mục dự án:

```powershell
pnpm install --frozen-lockfile
pnpm dev:sp1
```

Mở `http://localhost:3000`. Lệnh trên tự khởi tạo PostgreSQL cục bộ tại `127.0.0.1:55432`, generate Prisma Client, áp dụng migration, khởi động NestJS tại cổng 4000 và Next.js tại cổng 3000. Ctrl+C dừng các tiến trình của phiên chạy. Nếu đóng cửa sổ mà không bấm Ctrl+C, PostgreSQL có thể vẫn chạy ngầm; khi đó chạy `pnpm db:stop` rồi chạy lại.

Database UTF-8 được lưu dưới `.local/development`. Thông tin kết nối local được tạo ngẫu nhiên trong `runtime.json` và bị loại khỏi Git. Không xóa `.local` nếu muốn giữ dữ liệu. Không cần Docker hay tài khoản Supabase cho chế độ học tập.

Lần đầu mở trang, đăng ký tài khoản mới rồi tạo workspace. Để demo thành viên, tạo tài khoản thứ hai ở cửa sổ ẩn danh. Người quản lý tạo lời mời theo email; tài khoản nhận lời mời đăng nhập rồi dán mã hoặc mở liên kết trong email để tham gia. Mặc định lời mời được gửi thủ công; xem mục "Gửi lời mời qua email" để bật email tự động.

## Dữ liệu demo SP3

Xem [hướng dẫn tạo dữ liệu demo](docs/demo-data.md). Khi dự án đang chạy, mở Terminal thứ hai tại thư mục gốc:

```powershell
$env:DEMO_PASSWORD = Read-Host 'Nhap mat khau chung cho tai khoan demo (it nhat 10 ky tu)'
node scripts/seed-demo-local.cjs
Remove-Item Env:DEMO_PASSWORD
```

Script tạo 5 tài khoản đủ vai trò, workspace `Orbit CNPM — Dữ liệu mẫu` và 2 dự án với 20 nhiệm vụ mẫu. Với các workspace đã có trên máy, script bổ sung một dự án thực hành gồm 10 nhiệm vụ cho mỗi workspace. Chạy lại sẽ bổ sung phần còn thiếu, giữ nguyên mật khẩu và nội dung đã chỉnh sửa. Database và danh sách mật khẩu trên máy không được đưa vào Git.

## Phân chia cho ba thành viên

| Người phụ trách | Phạm vi | Module chính | Tỷ trọng dự kiến |
|---|---|---|---|
| Phạm Minh Hùng | Giao diện SP1, tích hợp API, email mời SMTP, E2E và demo | `apps/web`, `apps/api/src/mail`, `tests/e2e` | 35% |
| Nguyễn Hoàng Phú | Xác thực, phiên, AuthGuard, giới hạn đăng nhập, dữ liệu tài khoản, chạy local và CI | `apps/api/src/auth`, `common`, `database`, `scripts`, `.github` | 30% |
| Phạm Minh Hoàng | Workspace, thành viên, mã mời, phân quyền, version, transaction, audit và outbox | `apps/api/src/workspaces`, schema liên quan | 35% |

Bảng phân công, các đầu việc và kịch bản nghiệm thu có trong `outputs/SP1_PhanCong_Va_NghiemThu.md`. Phạm Minh Hùng là người dùng đã xác nhận phân công này. Tỷ trọng là ước lượng khối lượng được giao, không xác nhận lịch sử đóng góp/commit. Mỗi thành viên kiểm thử module của mình; Phú và Hoàng phối hợp schema/integration backend, Hùng phụ trách chính E2E và demo.

## Kiểm tra

```powershell
pnpm api:types
pnpm typecheck
pnpm lint
pnpm api:build
pnpm test
pnpm test:integration
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

- Unit tests: domain, password hashing và RBAC policies.
- Integration tests: dùng PostgreSQL thật trong cluster riêng cổng 55433, áp dụng migration từ database rỗng, gọi API thật. Bao gồm cross-workspace denial, session expiry/logout, role escalation, lời mời, concurrency và rollback khi outbox thất bại.
- Playwright: tự khởi động ứng dụng tại cổng 3100/4100 và PostgreSQL trong thư mục test riêng với cổng được cấp động. Kiểm thử thao tác trình duyệt thật, không dùng database development.
- CI: `.github/workflows/ci.yml`. Workflow chưa được chạy trên GitHub trong phiên triển khai local.

Test database được giữ dưới `.local/test-*` để điều tra khi thất bại. Test không xóa dữ liệu development. E2E tạo tài khoản có hậu tố ngẫu nhiên trong database kiểm thử riêng; dữ liệu development không bị thêm tài khoản kiểm thử.

## API SP1

Prefix `http://localhost:4000/api/v1`. Cookie `orbit_session` là HttpOnly, SameSite=Lax và được gửi với `credentials: include`. Web/API phải dùng cùng hostname `localhost` trong bản local.

| Nhóm | Endpoint |
|---|---|
| Identity | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /me` |
| Workspace | `GET /workspaces`, `POST /workspaces`, `GET /workspaces/:id`, `PATCH /workspaces/:id` |
| Members | `GET /workspaces/:id/members`, `PATCH /workspaces/:id/members/:memberId`, `DELETE /workspaces/:id/members/:memberId` |
| Invitations | `GET /workspaces/:id/invitations`, `POST /workspaces/:id/invitations`, `DELETE /workspaces/:id/invitations/:invitationId`, `POST /invitations/accept` |
| Audit | `GET /workspaces/:id/audit` |
| Projects | `GET/POST /workspaces/:id/projects`, `GET/PATCH /workspaces/:id/projects/:projectId` |
| Tasks | `GET/POST /workspaces/:id/projects/:projectId/tasks`, `GET /workspaces/:id/my-tasks`, `GET/PATCH /workspaces/:id/tasks/:taskId`, `DELETE /workspaces/:id/tasks/:taskId?version=` |

OpenAPI nằm trong `packages/contracts/openapi.yaml`; các kiểu frontend được sinh vào `api.generated.ts` bằng `pnpm api:types`. Các bảng dự án và nhiệm vụ dùng chung quy tắc: mọi truy vấn gắn với workspace, cập nhật kiểm tra `version`, audit và outbox ghi trong cùng transaction.

## Dự án và nhiệm vụ

- Mã dự án do server tạo theo tên, ví dụ `Website bán hàng` thành `WBH`; mã nhiệm vụ nối tiếp theo dự án, ví dụ `WBH-1`.
- Người phụ trách dự án và người thực hiện nhiệm vụ phải là thành viên của workspace. Xóa thành viên sẽ bỏ giao các việc của người đó trong cùng transaction.
- Ngày được lưu theo ngày lịch nên không lệch theo múi giờ. Dự án đã xong hoặc đã hủy không nhận nhiệm vụ mới.
- Xóa nhiệm vụ là xóa mềm: dữ liệu giữ lại trong database nhưng không còn hiển thị.
- SP3 cho phép đổi trạng thái, ưu tiên và nhãn trong chi tiết nhiệm vụ; nhiệm vụ con chỉ có một cấp và phải cùng dự án. Xóa cha sẽ xóa mềm cả các nhiệm vụ con. Kanban hỗ trợ kéo thả và chọn trạng thái bằng bàn phím; lịch hiển thị theo hạn hoàn thành, có nhóm riêng cho việc chưa đặt hạn. Khi cập nhật gặp xung đột, giao diện tải lại dữ liệu; thao tác Kanban được hoàn nguyên khi máy chủ từ chối.

## Quyền và tính nhất quán

- Mọi API workspace xác thực phiên và đọc membership hiện tại từ database. Header `x-user-role`/`x-user-id` không tạo được quyền.
- Owner/Admin quản trị workspace. Manager/Member/Viewer xem workspace và thành viên trong SP1. Owner/Admin/Manager tạo và sửa dự án; Owner/Admin/Manager/Member tạo, sửa, xóa và giao nhiệm vụ; Viewer chỉ xem.
- Owner không bị xóa/hạ quyền trong SP1. Admin không quản lý Owner/Admin. Không được tự sửa quyền hoặc tự xóa membership.
- Lời mời có hạn 7 ngày, email phải khớp, mã chỉ dùng một lần và database chỉ lưu hash của mã.
- Workspace update kiểm tra `version` trong điều kiện cập nhật; xung đột trả 409. Mutation khóa workspace, kiểm tra quyền và ghi audit/outbox trong cùng transaction.
- Đăng nhập giới hạn 30 lần/phút theo IP và 10 lần/phút theo email, đếm trong bảng `AuthAttempt` nên vẫn giữ sau khi khởi động lại API. Khóa được băm, không lưu IP hay email gốc. Phiên hết hạn được dọn mỗi lần đăng nhập.
- Các bảng bật RLS không có policy cho client; trình duyệt làm việc qua NestJS. Prisma cần kết nối trusted table-owner/BYPASSRLS. Không cấp quyền database này cho client.

## Gửi lời mời qua email

API gửi email qua SMTP bằng Nodemailer. Bản demo có thể dùng tài khoản Gmail: bật xác minh 2 bước, tạo mật khẩu ứng dụng tại `https://myaccount.google.com/apppasswords`, rồi đặt biến môi trường trước khi chạy (không đưa mật khẩu vào Git):

```powershell
cd D:\Study\CNPM
$env:SMTP_HOST="smtp.gmail.com"
$env:SMTP_PORT="587"
$env:SMTP_USER="<địa chỉ Gmail>"
$env:SMTP_PASS="<mật khẩu ứng dụng 16 ký tự>"
pnpm dev:sp1
```

Phải đặt đủ `SMTP_HOST`, `SMTP_USER` và `SMTP_PASS`, thiếu một biến API sẽ không khởi động. Không đặt biến nào thì lời mời được gửi thủ công. `MAIL_FROM_EMAIL` và `MAIL_FROM_NAME` là tùy chọn; với Gmail nên để địa chỉ gửi trùng `SMTP_USER`.

Khi tạo lời mời, API gửi email sau khi lưu dữ liệu và trả `emailDelivery` là `SENT`, `FAILED` hoặc `DISABLED`. Gửi thất bại không xóa lời mời: giao diện báo lỗi, vẫn hiện mã để gửi thủ công và nhật ký hoạt động ghi lại kết quả. `SENT` nghĩa là máy chủ SMTP đã nhận thư, chưa bảo đảm thư vào hộp thư đến.

Liên kết trong email dùng `WEB_ORIGIN`, nên bản public phải đặt đúng địa chỉ web. Mã mời chỉ nằm trong email và phản hồi tạo lời mời, không lưu ở audit hay outbox, do đó không có chức năng gửi lại: hãy thu hồi và tạo lời mời mới. Bảng outbox vẫn chưa có tiến trình xử lý. Gmail chỉ phù hợp để demo; bản chạy thật nên dùng dịch vụ email chuyên dụng.

## Chế độ Supabase

Adapter Supabase đã có trong code. Để sử dụng với PostgreSQL/Supabase đã được chuẩn bị, thiết lập biến môi trường cho API (không đưa khóa thật vào Git):

```powershell
$env:DATABASE_URL="<trusted PostgreSQL connection string>"
$env:AUTH_MODE="supabase"
$env:SUPABASE_URL="<project URL>"
$env:SUPABASE_ANON_KEY="<publishable/anon key>"
$env:SESSION_ENCRYPTION_KEY="<32 byte ngẫu nhiên dạng base64>"
$env:WEB_ORIGIN="http://localhost:3000"
pnpm db:generate
pnpm db:migrate
pnpm api:dev
```

Chạy `pnpm dev` ở terminal khác cho web. File `.env.example` là mẫu tham khảo; các lệnh API hiện đọc biến môi trường của tiến trình. Lệnh `dev:sp1` luôn chọn local auth và database local.

Provider token được mã hóa AES-256-GCM trước khi lưu vào bảng `Session`. Đổi `SESSION_ENCRYPTION_KEY` hoặc nâng cấp từ bản cũ sẽ làm các phiên Supabase đang mở hết hiệu lực và người dùng cần đăng nhập lại.

Supabase session hiện hết hạn theo access token và cần đăng nhập lại; chưa có refresh-token flow. Supabase Auth chưa được kiểm thử end-to-end do chưa có project/credentials. Local auth dùng scrypt và session thật để học tập, bị chặn khi `NODE_ENV=production`. Bản public cần triển khai web/API cùng site hoặc reverse proxy `/api/v1` để cookie hoạt động đúng.

## Giao diện

Quyết định về màu, font và khả năng tiếp cận nằm trong `docs/design-system.md`. Font Be Vietnam Pro tải từ Google Fonts; khi không có mạng, giao diện dùng font hệ thống.

## Giao diện mẫu cũ

`/prototype` giữ giao diện nhiệm vụ và dashboard cũ để tham khảo SP2 trở đi. Dữ liệu, hoạt động và các con số trên trang này là minh họa, được ghi nhãn trên giao diện.

## SP3 chi tiết nhiệm vụ và theo dõi công việc

- Mở một nhiệm vụ để đổi trạng thái, ưu tiên, nhãn (ngăn cách bằng dấu phẩy), ngày bắt đầu và ước lượng phút. Tối đa 10 nhãn, mỗi nhãn 40 ký tự; nhãn lưu theo từng nhiệm vụ.
- Nhiệm vụ cha có khu vực tạo/mở nhiệm vụ con. Không tạo cấp cháu, không gắn cha thuộc dự án hoặc workspace khác.
- Trong dự án, chọn Danh sách, Kanban hoặc Lịch. Kéo thẻ lên thẻ khác để xếp trước nó, hoặc thả vào cột để chuyển xuống cuối cột. Ô trạng thái trên thẻ dùng được bằng bàn phím.
- Lịch dùng hạn hoàn thành; mở nhiệm vụ để sửa ngày. Các chế độ xem cùng sử dụng dữ liệu API và không có bộ dữ liệu riêng.
- API mới: `GET /workspaces/:id/projects/:projectId/task-options`, `POST /workspaces/:id/tasks/:taskId/move`. Move yêu cầu `version`, `statusId`, `beforeTaskId` (null là cuối cột); máy chủ kiểm tra quan hệ và cập nhật rank/version/audit/outbox trong một transaction.
- Migration SP3 chỉ bổ sung cột `Task.labelNames`, không xóa dữ liệu hiện có. Chạy lệnh local như trước để áp dụng migration.
- Chi tiết nghiệm thu local: `docs/progress/SP3.md`. Bình luận, đính kèm, tìm kiếm và thống kê báo cáo thuộc các sprint sau.
