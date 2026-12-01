# Module `ai-keys`

- **Vai trò:** Cho phép Superadmin nạp hàng loạt nhiều Gemini API Key (mỗi dòng 1 key), xem danh sách key đã che ký tự, bật/tắt hoặc xóa key qua Edge Function `manage-gemini-keys`.
- **Contract công khai (`index.ts`):** `GeminiKeyPanel`.
- **Phạm vi cấm:** Không bao giờ query trực tiếp `api_key` từ client; chỉ gọi qua Edge Function `manage-gemini-keys`.
