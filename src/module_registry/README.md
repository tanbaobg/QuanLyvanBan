# Module Registry — `vanban-bagia` (`vanban.bagia.edu.vn`)

Tài liệu tra cứu kiến trúc module độc lập. Trước khi chỉnh sửa hoặc nâng cấp bất kỳ phần nào của hệ thống, cần đọc `registry.json` và `AGENTS.md` của module tương ứng.

| Module | Vị trí | Vai trò | Phụ thuộc | Contract công khai |
| :--- | :--- | :--- | :--- | :--- |
| `auth` | `src/modules/auth` | Xác thực & phân quyền (`superadmin`, `admin`, `member`) | Supabase client | `src/modules/auth/index.ts` |
| `departments` | `src/modules/departments` | Quản lý danh mục bộ phận & vai trò | `auth` | `src/modules/departments/index.ts` |
| `document-analyzer` | `src/modules/document-analyzer` | Trích xuất file & AI đề xuất tóm tắt, keyword, nhiệm vụ | `departments` | `src/modules/document-analyzer/index.ts` |
| `drive-storage` | `src/modules/drive-storage` | Kết nối Google Drive (`myApp/QuanLyVanBan/`), mời & chuyển dữ liệu | `auth` | `src/modules/drive-storage/index.ts` |
| `documents` | `src/modules/documents` | Lưu văn bản đã duyệt, file gốc Drive & tra cứu | `auth`, `drive-storage` | `src/modules/documents/index.ts` |
| `tasks` | `src/modules/tasks` | Trang chủ danh sách nhiệm vụ & lọc trạng thái | `auth`, `departments`, `documents` | `src/modules/tasks/index.ts` |
| `document-drafter` | `src/modules/document-drafter` | Gợi ý gộp/tách nhiệm vụ & soạn thảo văn bản/báo cáo | `tasks`, `departments` | `src/modules/document-drafter/index.ts` |
| `ai-keys` | `src/modules/ai-keys` | Nạp & xoay vòng nhiều Gemini API Key | `auth` | `src/modules/ai-keys/index.ts` |
| `preschool` | `src/modules/preschool` | Phân hệ Mầm non: tính Tiền Tháng & xuất Excel `Thang<N>` | `auth` | `src/modules/preschool/index.ts` |
| `teacher-classes` | `src/modules/teacher-classes` | Lớp dạy giáo viên trên Drive cá nhân (`LopDay/{TenLop}/DS-{TenLop}`) | `auth` | `src/modules/teacher-classes/index.ts` |
| `pwa-shell` | `src/modules/pwa-shell` | Layout, điều hướng, PWA install banner, MathJax | Tất cả qua `index.ts` | `src/modules/pwa-shell/index.ts` |
