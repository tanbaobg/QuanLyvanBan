# Module `documents`

- **Vai trò:** Lưu hồ sơ văn bản đã duyệt (upload file gốc lên Drive qua `../drive-storage`, lưu metadata & danh sách nhiệm vụ vào Supabase) và cung cấp giao diện tra cứu văn bản theo keyword / tiêu đề / người duyệt.
- **Contract công khai (`index.ts`):** `DocumentRecord`, `useDocuments`, `DocumentsArchiveView`.
- **Phạm vi cấm:** Chỉ gọi `uploadFileToActiveDrive` qua `../drive-storage`, không gọi trực tiếp Google Drive API.
