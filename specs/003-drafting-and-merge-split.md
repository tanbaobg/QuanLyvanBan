# Spec 003: Soạn thảo Văn bản Thực hiện, Báo cáo & Gợi ý Gộp/Tách Nhiệm vụ

## 1. Tổng quan tính năng (Cần gì & Xuất gì)
- **Mục tiêu cốt lõi:**
  1. **Giảm trùng lặp & tối ưu thực thi (Gợi ý Gộp / Tách):** AI quét các nhiệm vụ hiện có (`upcoming`, `in_progress`) thuộc các văn bản khác nhau để phát hiện nội dung giao thoa/trùng lặp theo bộ phận, thời gian hoặc chủ đề; từ đó đề xuất **Gộp** nhiều nhiệm vụ thành 1 kế hoạch thực hiện thống nhất, hoặc **Tách** một nhiệm vụ lớn thành các bước nhỏ rõ ràng.
  2. **Soạn thảo văn bản thực hiện & Báo cáo:** Từ một nhiệm vụ (hoặc cụm nhiệm vụ đã gộp), AI hỗ trợ soạn thảo nhanh **Kế hoạch thực hiện**, **Công văn triển khai**, hoặc **Báo cáo kết quả thực hiện** chuẩn thể thức văn bản hành chính Việt Nam.
- **Đầu vào (Input):**
  - Danh sách nhiệm vụ (`TaskItem[]`) và thông tin văn bản liên quan (`DocumentRecord[]`).
  - Loại văn bản cần soạn (`Kế hoạch thực hiện` | `Công văn triển khai` | `Báo cáo kết quả`) + ghi chú thực tế của người soạn.
- **Đầu ra (Output):**
  - Bảng đề xuất **Gộp/Tách nhiệm vụ** (kèm lý do khoa học, bộ phận chủ trì, hạn mới) — người dùng có thể bấm **Áp dụng** để cập nhật danh sách nhiệm vụ.
  - Bản thảo văn bản hoàn chỉnh (chỉnh sửa trực tiếp trên web, sao chép, tải về file Word `.doc` chuẩn thể thức hoặc in PDF).

## 2. Đề xuất Công nghệ
- **Lựa chọn 1 (Khuyên chọn): Supabase Edge Function (`draft-and-optimize`) + Gemini 2.5 Flash + Xuất Word/PDF thuần Client**
  - *Ưu điểm:* Tận dụng 100% hạ tầng miễn phí sẵn có, bundle siêu nhẹ cho mobile PWA, xuất được file Word mở trực tiếp trên MS Word/Google Docs theo mẫu Quốc hiệu - Tiêu ngữ chuẩn.
  - *Nhược điểm:* Chỉnh sửa văn bản dạng form/textarea có cấu trúc (không có thanh công cụ định dạng phức tạp như Word).
- **Lựa chọn 2: TipTap Rich Text Editor + thư viện `docx` client-side**
  - *Ưu điểm:* Định dạng in đậm/nghiêng/bảng biểu trực quan như Word.
  - *Nhược điểm:* Tăng dung lượng tải trang (~400KB), thao tác trên màn hình điện thoại nhỏ bị chật chội.

## 3. Kiến trúc Module độc lập (Dựa trên `src/module_registry/registry.json`)
- **Module giữ nguyên:** `auth`, `departments`, `drive-storage`, `documents`.
- **Module cập nhật nhẹ:**
  - `tasks`: Thêm helper cập nhật gộp/tách nhiệm vụ (tạo nhiệm vụ mới hoặc đánh dấu gộp).
  - `pwa-shell`: Thêm tab **Soạn thảo & Báo cáo** trên thanh điều hướng.
- **Module thêm mới:** `document-drafter` (`src/modules/document-drafter/`)
  - `AGENTS.md`: Ghi rõ vai trò, contract, phạm vi cấm.
  - `index.ts`: Export `DocumentDrafterView`, `DraftDocType`, `MergeSplitSuggestion`.
  - Giao tiếp với `tasks` và `departments` chỉ thông qua dữ liệu truyền vào từ `pwa-shell` (không import chéo file nội bộ).

## 4. Cập nhật `module_registry` dự kiến
- **Name:** `document-drafter`
- **Path:** `src/modules/document-drafter`
- **Role:** Gợi ý gộp/tách nhiệm vụ trùng lặp bằng AI và soạn thảo văn bản thực hiện / báo cáo kết quả, xuất file Word/PDF.
- **Inputs:** `TaskItem[]`, `Department[]`, `DraftRequest`
- **Outputs:** `MergeSplitSuggestion[]`, `GeneratedDocumentDraft`
- **Dependencies:** `tasks`, `departments`
- **Contracts:** `src/modules/document-drafter/index.ts`

## 5. Kế hoạch triển khai, Negative Constraints & Kiểm thử
### Thứ tự triển khai (Sau khi duyệt)
1. Tạo `src/modules/document-drafter/AGENTS.md` và cập nhật `src/module_registry/`.
2. Viết Edge Function `supabase/functions/draft-and-optimize/index.ts` (2 chế độ: `suggest_merge_split` và `draft_document`).
3. Triển khai `document-drafter` (UI phân tích gộp/tách + trình soạn thảo + xuất file Word `.doc` / In PDF).
4. Tích hợp tab **Soạn thảo** vào `pwa-shell` (`AppShell.tsx`) và hỗ trợ áp dụng gộp/tách vào `tasks`.
5. Chạy `typecheck`, `lint`, `test`, `build` và tự động đẩy lên GitHub.

### Negative Constraints
- Chỉ dùng `$...$` cho công thức toán học (MathJax), cấm dấu đô-la kép.
- Cấm import file nội bộ giữa các module; cấm để lộ `GEMINI_API_KEY` ở frontend.
- Cấm code module `document-drafter` trước khi tạo `src/modules/document-drafter/AGENTS.md`.
