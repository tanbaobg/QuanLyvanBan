# Module `document-drafter`

- **Vai trò:** Phân tích nhiệm vụ đang mở để gợi ý Gộp/Tách nhằm giảm trùng lặp và tối ưu thực thi; soạn thảo văn bản thực hiện (Kế hoạch, Công văn) và Báo cáo kết quả chuẩn thể thức, hỗ trợ xuất file Word (`.doc`) hoặc In PDF.
- **Đầu vào:** `TaskItem[]` (từ `tasks`), `Department[]` (từ `departments`), tùy chọn loại văn bản & ghi chú.
- **Đầu ra (`index.ts`):** `DraftDocType`, `MergeSplitSuggestion`, `GeneratedDraft`, `DocumentDrafterView`.
- **Phạm vi cấm:** Không gọi trực tiếp Gemini API ở client (phải qua Edge Function `draft-and-optimize`); không import file nội bộ của module khác.
