# Spec 002: Tích hợp Google Drive Storage & Đặc quyền Superadmin

## 1. Tài khoản Superadmin
- Email cố định được gán quyền `superadmin`:
  - `tanbaobg@gmail.com`
  - `tanbaodl@gmail.com`
- Kế thừa toàn bộ quyền `admin` (duyệt văn bản, quản lý bộ phận, quản lý người dùng) và có thêm 2 tính năng đặc quyền trong mục **Quản trị Lưu trữ Drive**.

## 2. Luồng Cài đặt tài khoản chứa dữ liệu (`myApp/QuanLyVanBan/`)
1. Superadmin nhập Gmail của tài khoản chứa dữ liệu (ví dụ `vanthu@bagia.edu.vn`) và bấm **Gửi yêu cầu kết nối Drive**.
2. Hệ thống tạo bản ghi `drive_invitations` (với `token` bảo mật, hạn 48h) và gửi email mời (qua Edge Function SMTP/Resend hoặc cung cấp link mời trực tiếp để gửi).
3. Chủ tài khoản Gmail mở link `/drive-consent?token=...` và bấm **Chấp thuận**.
4. Hệ thống chuyển hướng Google OAuth 2.0 (scope `https://www.googleapis.com/auth/drive.file`, `access_type=offline`, `prompt=consent`).
5. Edge Function `drive-oauth-callback` đổi authorization code lấy `refresh_token`, lưu an toàn trong bảng `drive_accounts` (không trả token về client), và tự động tạo cây thư mục `myApp` -> `QuanLyVanBan` trên Google Drive đó.

## 3. Luồng Chuyển dữ liệu khi thay đổi tài khoản Drive
1. Khi đã có tài khoản mới được kết nối ở trạng thái `pending_migration` hoặc `standby`, Superadmin bấm **Chuyển dữ liệu**.
2. Edge Function `drive-migrate` sao chép toàn bộ file văn bản từ Drive cũ sang thư mục `myApp/QuanLyVanBan/` của Drive mới, cập nhật `drive_file_id`, `drive_account_id`, `file_url` trong bảng `documents`.
3. Sau khi copy xong toàn bộ, UI hiện hộp thoại xác nhận: **"Bạn có muốn xóa dữ liệu ở Drive tài khoản cũ không?"**
   - **Có:** Edge Function `drive-finalize` xóa dữ liệu cũ trên Drive cũ.
   - **Không:** Giữ nguyên dữ liệu trên Drive cũ.
4. Hệ thống gọi Google OAuth Revoke để **bỏ quyền ghi lên Drive của tài khoản cũ** và chuyển tài khoản cũ sang trạng thái `revoked`.

## 4. Module mới: `drive-storage` (`src/modules/drive-storage/`)
- Tách riêng hoàn toàn khỏi `documents` và `auth`, giao tiếp qua `src/modules/drive-storage/index.ts`.
- `documents` chỉ gọi `uploadFileToActiveDrive()` / `getFileViewUrl()` qua contract của `drive-storage`.
