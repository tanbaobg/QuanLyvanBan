# Module `departments`

- **Vai trò:** Quản lý danh mục bộ phận và mô tả vai trò chức năng của từng bộ phận (mặc định rỗng, quản trị tự thêm/sửa/xóa hoặc dùng nút Gợi ý bộ phận bằng AI theo cấp độ quản lý và mô tả sơ bộ đơn vị).
- **Đầu vào:** Form thêm/sửa/xóa bộ phận; thông tin cấp độ quản lý & mô tả đơn vị cho AI gợi ý qua Edge Function `suggest-departments`.
- **Đầu ra (`index.ts`):** `Department`, `useDepartments`, `DepartmentsManager`.
- **Phạm vi cấm:** Chỉ import `auth` qua `../auth`; không gọi trực tiếp Gemini API từ client.
