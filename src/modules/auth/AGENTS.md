# Module `auth`

- **Vai trò:** Xác thực người dùng qua Supabase Auth (Email/Password hoặc Google OAuth), đọc profile và xác định quyền (`superadmin` | `admin` | `member`).
- **Đặc quyền Superadmin:** `tanbaobg@gmail.com` và `tanbaodl@gmail.com` luôn được nhận diện là `superadmin`.
- **Contract công khai (`index.ts`):** `AuthUser`, `UserRole`, `isSuperadminEmail`, `useAuth`, `LoginView`, `UserManagementPanel`.
- **Phạm vi cấm:** Không lưu mật khẩu hoặc token vào localStorage thủ công; không import nội bộ module khác.
