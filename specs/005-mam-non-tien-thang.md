# Spec 005: Phân hệ Mầm non — Tính Tiền Tháng & Xuất Excel

## 1. Tổng quan tính năng (Cần gì & Xuất gì)
- **Mục tiêu cốt lõi:** Bổ sung Tab **Mầm non** (vị trí: sau *Nhiệm vụ* và *Văn bản*, trước *Cài đặt*) với chức năng **Tiền Tháng** giúp giáo viên/kế toán mầm non tính nhanh tiền ăn và các khoản thu hàng tháng cho từng học sinh, xuất file Excel gửi phụ huynh/lưu trữ.
- **Đầu vào (Input):**
  1. **Phần chung cả lớp:**
     - Tháng/Năm tính tiền (ví dụ: Tháng `10`, Năm `2026` $\to$ tên sheet Excel: `Thang10`).
     - Tổng số ngày học theo lịch của cả lớp trong tháng (ví dụ: `22` ngày).
     - Danh sách các khoản thu linh hoạt (mặc định gợi ý hoặc tự thêm/sửa/xóa: Tiền ăn chính, Tiền ăn phụ/sữa, Bán trú, Học phí/Khác...), với mỗi khoản gồm: **Tên khoản**, **Đơn giá (VNĐ)**, **Đơn vị tính** (Theo ngày / Trọn tháng), và **Hệ số trừ khi nghỉ** (ví dụ: trừ $100\%$ đơn giá ngày nghỉ, hoặc tỷ lệ $0\% \dots 100\%$).
  2. **Phần chi tiết học sinh:**
     - Danh sách học sinh (thêm tay, hoặc nhập nhanh nhiều dòng/dán từ Excel).
     - Số ngày học thực tế của từng học sinh (tự tính số ngày nghỉ = Ngày cả lớp - Ngày học thực tế).
     - Checkbox **Tham gia / Không tham gia** cho từng khoản thu.
- **Đầu ra (Output):**
  - Bảng tính tự động hiển thị trực tiếp trên web với **2 cột cuối** tính tiền nộp của từng phụ huynh:
    1. **Tổng tiền phải nộp (Chi tiết chính xác)**
    2. **Tiền nộp làm tròn / Còn phải nộp** (hoặc **Bằng chữ / Thực nộp** — cho phép cấu hình).
  - Nút **Xuất file Excel (`.xlsx`)**: File `.xlsx` thật với **tên sheet là `Thang<so>`** (ví dụ `Thang10`), đầy đủ phần thông tin chung, bảng chi tiết học sinh và dòng tổng cộng có công thức Excel (`SUM`).
  - Lưu trữ dữ liệu bảng tính (theo Lớp / Tháng) lên Supabase (hoặc `localStorage` dự phòng nếu chưa tạo bảng) để tháng sau mở lại không phải nhập lại danh sách học sinh.

## 2. Đề xuất Công nghệ bổ sung
- **Lựa chọn 1 (Khuyên chọn): Thư viện `xlsx` (SheetJS) hoặc `exceljs` ở Client + Lưu cấu hình vào Supabase (`mamnon_monthly_fees`)**
  - *Ưu điểm:* Xuất file `.xlsx` chuẩn Microsoft Excel 100%, đặt tên sheet chính xác `Thang10`, hỗ trợ công thức Excel (`SUM`), định dạng số tiền `#,##0`, chạy hoàn toàn offline/PWA trên trình duyệt không tốn tài nguyên server.
- **Lựa chọn 2: Xuất file CSV / HTML-to-Excel (`.xls`)**
  - *Ưu điểm:* Không cần cài thêm thư viện.
  - *Nhược điểm:* Không đặt tên sheet chuẩn `.xlsx` mượt mà (Excel hay cảnh báo định dạng khi mở file `.xls` giả HTML).

> **Phương án khuyên chọn:** Dùng **Lựa chọn 1 (`xlsx` / `exceljs`)** để xuất file `.xlsx` chuẩn, tên sheet chính xác `Thang10`, không bị Excel cảnh báo.

## 3. Kiến trúc Module độc lập (`src/modules/preschool/`)
- **Module giữ nguyên:** `auth`, `departments`, `document-analyzer`, `drive-storage`, `documents`, `tasks`, `document-drafter`, `ai-keys`.
- **Module cập nhật:** `pwa-shell` (`AppShell.tsx`) — thêm Tab **Mầm non** đứng sau **Văn bản**, trước **Cài đặt**.
- **Module thêm mới:** `preschool` (`src/modules/preschool/`)
  - `AGENTS.md`: Ghi rõ vai trò, công thức tính tiền, contract, phạm vi cấm.
  - `types.ts`: `ClassFeeConfig`, `FeeItem`, `StudentFeeRow`, `MonthlyFeeSheet`.
  - `feeCalculator.ts`: Hàm thuần tính tiền từng khoản, tiền trừ ngày nghỉ theo hệ số, tổng tiền nộp của từng phụ huynh (kèm unit test Vitest).
  - `excelExport.ts`: Hàm xuất `.xlsx` với tên sheet `Thang<thang>`.
  - `PreschoolView.tsx`: Giao diện Tab Mầm non với nút **Tiền Tháng** và bảng nhập liệu Phần chung + Phần chi tiết.
  - `index.ts`: Export `PreschoolView`.

## 4. Cập nhật `module_registry` dự kiến
- **Name:** `preschool`
- **Path:** `src/modules/preschool`
- **Role:** Quản lý phân hệ Mầm non: tính tiền tháng cho phụ huynh nộp (phần chung cả lớp + chi tiết học sinh) và xuất file Excel theo tên sheet `Thang<N>`.
- **Inputs:** `ClassFeeConfig`, `StudentFeeRow[]`
- **Outputs:** Bảng tính tiền nộp từng phụ huynh, file `.xlsx` (sheet `Thang<N>`).
- **Dependencies:** `auth` (lấy thông tin người dùng/lưu DB nếu có).
- **Contracts:** `src/modules/preschool/index.ts`

## 5. Kế hoạch triển khai, Negative Constraints & Kiểm thử
### Thứ tự triển khai (Sau khi duyệt)
1. Cài thư viện `xlsx` (hoặc `exceljs`) vào `package.json`.
2. Tạo `src/modules/preschool/AGENTS.md` và cập nhật `src/module_registry/`.
3. Viết `feeCalculator.ts` (kèm unit test Vitest kiểm chứng công thức tính tiền & hệ số trừ ngày nghỉ) và `excelExport.ts`.
4. Viết `PreschoolView.tsx` (Tab Mầm non + nút **Tiền Tháng** + nhập phần chung/chi tiết + xuất Excel).
5. Gắn Tab **Mầm non** vào `src/modules/pwa-shell/AppShell.tsx` (sau *Văn bản*, trước *Cài đặt*).
6. Chạy `typecheck`, `lint`, `test`, `build` trên terminal và đẩy lên GitHub.

### Negative Constraints
- Công thức toán học (nếu hiển thị) chỉ dùng `$...$` + MathJax; cấm dấu đô-la kép.
- Cấm import nội bộ giữa các module; cấm code `preschool` trước khi tạo `src/modules/preschool/AGENTS.md`.
