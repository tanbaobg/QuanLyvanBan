# Module `document-analyzer`

- **Vai trò:** Tiếp nhận file văn bản (`.pdf`, `.docx`, `.pptx`, ảnh, `.txt`), trích xuất nội dung và gọi Supabase Edge Function `analyze-document` (Gemini AI) để đề xuất: Nội dung chính, Keyword tra cứu, Danh sách bộ phận + nhiệm vụ + thời hạn + sản phẩm cụ thể.
- **Đầu vào:** `File`, `Department[]` (từ `../departments`).
- **Đầu ra (`index.ts`):** `DraftAnalysis`, `DraftTask`, `DocumentAnalyzerView`, `extractContentFromFile`.
- **Phạm vi cấm:** Không gọi trực tiếp Gemini API từ client (phải qua Edge Function); không tự ý lưu vào DB mà trả `DraftAnalysis` + `File` qua callback duyệt.
