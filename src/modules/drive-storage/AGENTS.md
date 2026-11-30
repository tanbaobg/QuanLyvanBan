# Module `drive-storage`

- **Vai trò:** Quản lý tài khoản Google Drive chứa dữ liệu (`myApp/QuanLyVanBan/`), gửi yêu cầu ủy quyền qua email, xử lý chấp thuận OAuth, upload file lên Drive đang hoạt động, chuyển dữ liệu sang tài khoản mới, hỏi xác nhận xóa dữ liệu cũ và thu hồi quyền ghi Drive cũ.
- **Quyền hạn:** Chỉ `superadmin` (`tanbaobg@gmail.com`, `tanbaodl@gmail.com`) được cấu hình và di chuyển dữ liệu.
- **Contract công khai (`index.ts`):** `DriveAccountInfo`, `uploadFileToActiveDrive`, `DriveAdminPanel`, `DriveConsentPage`.
- **Phạm vi cấm:** Không bao giờ lưu hoặc đọc `refresh_token` ở frontend; mọi thao tác token phải đi qua Supabase Edge Functions.
