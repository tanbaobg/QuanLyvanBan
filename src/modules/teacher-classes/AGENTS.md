# Module `teacher-classes`

- **Vai trò:** Quản lý lớp dạy của giáo viên trên Google Drive cá nhân: `myApp/QuanLyVanBan/LopDay/{TenLop}/DS-{TenLop}` (Google Sheets).
- **Quy tắc tên lớp:** `normalizeClassName` — viết liền, không dấu, không cách, in hoa chữ cái đầu mỗi từ (từ có chữ số thì in hoa toàn bộ chữ cái). VD `Lớp chồi 1` → `LopChoi1`.
- **Contract (`index.ts`):** `TeacherClass`, `normalizeClassName`, `useTeacherClasses`, `TeacherClassesState`, `TeacherClassesPanel`.
- **Backend:** chỉ gọi Edge Function `teacher-classes`; không bao giờ giữ refresh token Google ở client.
- **Cấm:** import file nội bộ module khác; gọi Google Drive/Sheets API trực tiếp từ client.
