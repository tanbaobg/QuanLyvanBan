# Spec 005: Tab Mầm non & Tính Tiền Tháng Xuất Excel

## 1. Tổng quan tính năng (Cần gì & Xuất gì)
- **Mục tiêu:** Bổ sung **Tab Mầm non** vào ứng dụng `vanban-bagia` (vị trí: sau tab **Nhiệm vụ**, sau tab **Văn bản**, trước nút **Cài đặt**). Trong tab Mầm non có nút **Tiền Tháng** giúp giáo viên mầm non lập bảng tính tiền ăn và các khoản thu hàng tháng cho từng học sinh, đồng thời xuất ra file Excel (`.xlsx`) để gửi/in báo phụ huynh nộp tiền.
- **Đối tượng sử dụng:** Giáo viên chủ nhiệm / kế toán / quản trị nhà trường trên `vanban.bagia.edu.vn`.
- **Đầu vào (Input):**
  1. **Phần chung cả lớp:**
     - Tháng (1–12), Năm, Tên lớp.
     - Số ngày học chuẩn của cả lớp trong tháng ($D_{\text{chuẩn}}$).
     - Danh sách các khoản thu (thêm/sửa/xóa linh hoạt): Tên khoản, Đơn giá / Số tiền khoản thu ($M_k$), Hệ số trừ khi học sinh không học ($r_k$, mặc định chung cả lớp và cho phép tinh chỉnh theo từng khoản, ví dụ $1$ cho tiền ăn, $0$ cho khoản cố định).
  2. **Phần chi tiết từng học sinh:**
     - Danh sách học sinh (thêm từng em hoặc dán nhanh nhiều dòng).
     - Số ngày học thực tế của từng học sinh ($d_i$, mặc định $= D_{\text{chuẩn}}$).
     - Tích chọn **Có tham gia / Không tham gia** cho từng khoản thu.
- **Đầu ra (Output):**
  - Bảng tính trực tiếp trên giao diện web (tự động cập nhật theo thời gian thực), với **2 cột cuối** thể hiện tiền nộp của từng phụ huynh:
    - Cột áp cuối: **Tổng tiền tính toán (VNĐ)**.
    - Cột cuối: **Tiền thực nộp (làm tròn nghìn đồng)** (có thể đổi nhãn/quy tắc làm tròn nếu người dùng muốn).
  - **File Excel (`.xlsx`)** tải về máy:
    - Tên sheet đúng định dạng `Thang<so>` (ví dụ Tháng 10 -> `Thang10`).
    - Có đầy đủ khối thông tin chung cả lớp, bảng chi tiết học sinh, 2 cột cuối tính tiền nộp, dòng Tổng cộng, định dạng số `#,##0` và công thức Excel động.
- **Luồng dữ liệu chính:**
  - Người dùng chọn tab **Mầm non** -> bấm nút **Tiền Tháng** -> nhập Phần chung cả lớp & Phần chi tiết học sinh -> hệ thống tính toán qua hàm thuần (*pure calculation engine*) và tự lưu nháp vào `localStorage` (theo khóa `lớp + tháng + năm`) -> bấm **Xuất Excel** để tải file `.xlsx` có sheet `Thang<X>`.

## 2. Đề xuất Công nghệ (Tích hợp trên React 19 + TypeScript + Vite hiện có)
Hệ thống hiện tại dùng **React 19 + TypeScript + Vite + Tailwind CSS v4 + Vitest**. Để xuất file `.xlsx` chuẩn đẹp trên trình duyệt (client-side, không tốn tài nguyên server), đề xuất 3 lựa chọn thư viện:

| Phương án | Thư viện | Ưu điểm | Nhược điểm | Khuyên chọn |
| :--- | :--- | :--- | :--- | :--- |
| **1 (Khuyên chọn)** | **ExcelJS (`exceljs`)** | Tạo file `.xlsx` chuẩn, hỗ trợ đầy đủ **tên sheet tùy biến (`Thang10`)**, **công thức Excel động**, định dạng số `#,##0`, kẻ viền bảng, in đậm tiêu đề, tự căn độ rộng cột, mã nguồn mở MIT, chạy hoàn toàn phía trình duyệt. | Kích thước bundle vừa phải (sẽ dùng dynamic `import('exceljs')` khi bấm Xuất Excel để không làm nặng lúc tải trang). | **Nên chọn** |
| **2** | **SheetJS (`xlsx`)** | Rất phổ biến, nhẹ, xuất `.xlsx` nhanh, hỗ trợ công thức cơ bản. | Bản Community miễn phí không hỗ trợ định dạng viền/màu/in đậm ô (cần bản Pro trả phí). | Phương án dự phòng nếu chỉ cần dữ liệu thô |
| **3** | **Tự đóng gói OOXML bằng `jszip` (đã có sẵn)** | Không cần cài thêm package npm nào. | Phải tự viết XML cho workbook, worksheet, sharedStrings, styles; dễ lỗi tương thích Excel/WPS và khó bảo trì về sau. | Không khuyến khích |

## 3. Kiến trúc chia Module độc lập (Dựa trên `src/module_registry/registry.json`)
- **Các module giữ nguyên (không đụng tới):** `auth`, `departments`, `document-analyzer`, `drive-storage`, `documents`, `tasks`, `document-drafter`, `ai-keys`.
- **Module thêm mới:**
  - `preschool` (`src/modules/preschool/`): Độc lập hoàn toàn, chứa toàn bộ nghiệp vụ của tab **Mầm non** (trước mắt là chức năng **Tiền Tháng**, thiết kế mở sẵn thanh chức năng con để sau này dễ thêm các nút khác trong Mầm non như Điểm danh, Thực đơn...).
  - Cấu trúc nội bộ dự kiến của `src/modules/preschool/`:
    - `AGENTS.md` (tạo trước khi code)
    - `types.ts` (định nghĩa contract dữ liệu lớp, khoản thu, học sinh, kết quả tính)
    - `calculator.ts` (hàm tính toán thuần túy, dễ viết unit test Vitest)
    - `excelExporter.ts` (xuất `.xlsx` với tên sheet `Thang<month>` bằng `exceljs` dynamic import)
    - `storage.ts` (lưu/khôi phục dữ liệu theo tháng/năm trên `localStorage`, sẵn sàng nâng cấp lên Supabase sau)
    - `MonthlyFeeView.tsx` (giao diện Phần chung cả lớp + Phần chi tiết học sinh + 2 cột cuối + nút Xuất Excel)
    - `PreschoolHomeView.tsx` (màn hình Tab Mầm non chứa nút **Tiền Tháng** và vùng mở rộng sau này)
    - `calculator.test.ts` (unit test kiểm chứng công thức tính tiền & đặt tên sheet)
    - `index.ts` (public contract duy nhất export `PreschoolHomeView` và các types/helpers cần thiết)
- **Module sửa nhẹ:**
  - `pwa-shell` (`src/modules/pwa-shell/AppShell.tsx`): Thêm `'preschool'` vào `TabKey` và thêm mục **Mầm non** vào `navItems` đúng vị trí sau **Nhiệm vụ**, sau **Văn bản**, trước **Cài đặt**; render `<PreschoolHomeView />` qua import công khai từ `../preschool`.

## 4. Cập nhật `src/module_registry/`
Sẽ cập nhật `src/module_registry/registry.json` và `src/module_registry/README.md`:
- **Thêm hồ sơ module `preschool`:**
  - `name`: `"preschool"`
  - `path`: `"src/modules/preschool"`
  - `role`: `"Quản lý nghiệp vụ Mầm non, bao gồm tính tiền ăn/khoản thu hàng tháng và xuất bảng báo nộp tiền Excel"`
  - `characteristics`: `"Tính toán real-time, hỗ trợ hệ số trừ ngày nghỉ, tích chọn từng khoản thu, lưu nháp theo tháng và xuất file .xlsx có tên sheet Thang<so>"`
  - `inputs`: `["ClassFeeConfig (tháng, năm, số ngày học chuẩn, các khoản thu, hệ số trừ)", "StudentFeeRow[] (số ngày học, tham gia từng khoản)"]`
  - `outputs`: `["StudentFeeCalculation[] (2 cột cuối tiền nộp)", "File Excel (.xlsx) sheet Thang<X>"]`
  - `dependencies`: `["exceljs"]`
  - `contracts`: `"src/modules/preschool/index.ts"`
- **Cập nhật `dependencies` của `pwa-shell`:** Bổ sung `"preschool"`.

## 5. Kế hoạch triển khai, Negative Constraints & Kiểm thử Terminal
### Thứ tự triển khai (sau khi được duyệt)
1. Cài đặt thư viện `exceljs` vào `vanban-bagia`.
2. Tạo `src/modules/preschool/AGENTS.md` trước khi viết code.
3. Triển khai `types.ts`, `calculator.ts`, `storage.ts`, `excelExporter.ts`, `MonthlyFeeView.tsx`, `PreschoolHomeView.tsx`, `index.ts`.
4. Tích hợp tab **Mầm non** vào `src/modules/pwa-shell/AppShell.tsx` (sau Nhiệm vụ, sau Văn bản, trước Cài đặt).
5. Cập nhật `src/module_registry/registry.json` và `src/module_registry/README.md`.
6. Viết unit test `src/modules/preschool/calculator.test.ts` (kiểm tra tính tiền, hệ số trừ, bỏ chọn khoản thu, làm tròn, tạo tên sheet `Thang10`).
7. Chạy kiểm thử trên terminal cho đến khi pass 100%.

### Negative Constraints (Điều cấm)
- Không import file nội bộ của `preschool` từ `pwa-shell` (chỉ import qua `src/modules/preschool/index.ts`).
- Không chỉnh sửa logic của các module khác (`auth`, `tasks`, `documents`, `departments`, `drive-storage`, `document-analyzer`, `document-drafter`, `ai-keys`).
- Mọi công thức toán học (nếu hiển thị) chỉ dùng `$...$` + MathJax, **tuyệt đối không dùng dấu đô-la kép**.
- Không nhồi toàn bộ `exceljs` vào initial bundle (dùng dynamic import khi xuất file).

### Lệnh kiểm thử Terminal nghiệm thu
- `npm run test` (Vitest pass toàn bộ unit tests)
- `npm run typecheck` (`tsc -b --noEmit` không lỗi)
- `npm run lint` (ESLint không lỗi)
- `npm run build` (Vite build & PWA Service Worker thành công)
