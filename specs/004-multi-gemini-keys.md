# Spec 004: Nạp & Xoay vòng Danh sách Nhiều Gemini API Key

- **Mục tiêu:** Cho phép Superadmin nạp cùng lúc nhiều `GEMINI_API_KEY` (mỗi dòng 1 key hoặc phân tách dấu phẩy), lưu an toàn trên Supabase (`ai_api_keys`), và các Edge Function AI tự động xoay vòng key khi hết quota.
- **Module mới:** `ai-keys` (`src/modules/ai-keys/`), hiển thị trong tab Quản trị của Superadmin.
- **Bảo mật:** RLS khóa chặt bảng `ai_api_keys`; frontend chỉ thấy key đã che (`AIza••••1234`) qua Edge Function `manage-gemini-keys`.
