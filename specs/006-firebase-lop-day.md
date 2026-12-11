# Spec 006: Lớp dạy của Giáo viên trên Google Drive cá nhân (Supabase, không dùng Firebase)

## Quyết định đã chốt với người dùng
- Thư mục lớp nằm trên **Google Drive của chính từng giáo viên**.
- File danh sách `DS-{TenLop}` là **Google Sheets**.
- **Giữ Supabase**, không dùng Firebase.

## 1. Tổng quan
- Giáo viên đăng nhập bằng Google (Edge Function `google-auth`, tích hợp sẵn, không cần bật Google Provider). Lúc đăng nhập xin thêm quyền `drive.file`; refresh token lưu phía server (bảng `teacher_google_tokens`, client không đọc được).
- Cây thư mục trên Drive giáo viên: `myApp/QuanLyVanBan/LopDay/{TenLop}/DS-{TenLop}` (Google Sheets). Chưa có thì tạo, có rồi thì dùng lại.
- Danh sách lớp của giáo viên = các thư mục con của `LopDay`.
- Quy tắc tên thư mục lớp: viết liền, không dấu, không cách, in hoa chữ cái đầu mỗi từ; từ có chữ số thì in hoa toàn bộ chữ cái.
  - `Lớp chồi 1` → `LopChoi1`; `mầm non A2` → `MamNonA2`; `lớp 12a1` → `Lop12A1`.
- Sheet `DS-{TenLop}`: dòng 1 tiêu đề `STT | Họ và tên học sinh`, từ dòng 2 là học sinh.

## 2. Module
- **Mới `teacher-classes`**: chuẩn hoá tên lớp, hook gọi Edge Function `teacher-classes`, giao diện quản lý lớp dạy và danh sách học sinh.
- **Sửa `auth`**: đăng nhập Google xin thêm `drive.file`, `access_type=offline`; hỗ trợ ép hiện màn hình cấp quyền.
- **Sửa `preschool`**: menu phụ thêm **Lớp dạy**; Tiền tháng có nút nạp danh sách học sinh từ `DS-{TenLop}` (nhận dữ liệu qua props, không import module khác).
- **Sửa `pwa-shell`**: ghép `teacher-classes` vào `preschool`.
- **Backend**: Edge Function `teacher-classes` (list / create / get_students / save_students); `google-auth` lưu refresh token.

## 3. Giới hạn đã biết
- Quyền `drive.file` chỉ thấy thư mục/file do app tạo. Thư mục giáo viên tự tạo tay trên Drive sẽ không được app nhận; hãy tạo lớp bằng app.

## 4. Người dùng cần làm
1. Chạy SQL tạo `teacher_google_tokens`, `teacher_classes`.
2. Bật **Google Sheets API** trong Google Cloud (project chứa OAuth Client).
3. Đăng nhập lại bằng Google để cấp quyền Drive.
