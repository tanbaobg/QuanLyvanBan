# Module `tasks`

- **Vai trò:** Trang chủ của ứng dụng, hiển thị danh sách nhiệm vụ, lọc theo trạng thái (`upcoming`, `in_progress`, `done`), lọc theo bộ phận, tìm kiếm và cập nhật trạng thái thực hiện.
- **Contract công khai (`index.ts`):** `TaskStatus`, `TaskItem`, `useTasks`, `TasksHomeView`.
- **Phạm vi cấm:** Không upload file hay gọi AI trực tiếp; chỉ dùng dữ liệu từ Supabase bảng `tasks` join `documents`.
