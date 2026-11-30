# Spec 001: Hệ thống Quản lý Văn bản & Phân công Nhiệm vụ (`vanban.bagia.edu.vn`)

## 1. Tổng quan ứng dụng (Cần gì & Xuất gì)
- **Mục tiêu cốt lõi:** Số hóa quy trình tiếp nhận văn bản đến/đi, dùng AI tự động tóm tắt nội dung chính, gợi ý từ khóa tra cứu và đề xuất phân công nhiệm vụ cho từng bộ phận theo vai trò định sẵn; sau khi người phụ trách xem xét/sửa/duyệt thì lưu trữ tập trung và hiển thị bảng theo dõi tiến độ nhiệm vụ theo thời gian thực.
- **Đối tượng sử dụng:**
  - Ban giám hiệu / Người gửi & duyệt văn bản (tải file, chỉnh sửa đề xuất AI, bấm duyệt).
  - Các bộ phận chuyên môn / Giáo viên / Nhân viên (xem nhiệm vụ được giao, cập nhật trạng thái hoàn thành, tra cứu văn bản gốc).
- **Nền tảng & Triển khai:**
  - Web App chuẩn **PWA (Progressive Web App)** cài đặt trực tiếp lên màn hình chính của **Windows (Edge/Chrome), Android (Chrome), iOS (Safari)**.
  - Mã nguồn trên **GitHub**, deploy tự động (CI/CD), gắn tên miền **`vanban.bagia.edu.vn`** (DNS Nhân Hòa).
  - Backend/Database/Auth: **Supabase**.
- **Đầu vào (Input):**
  - File văn bản gốc: PDF, Word (`.docx`), PowerPoint (`.pptx`), Ảnh (`.png`, `.jpg`), hoặc văn bản dán trực tiếp.
  - Cấu hình danh mục bộ phận & mô tả vai trò (lưu sẵn trong DB để AI dựa vào đó phân công).
  - Chỉnh sửa của người duyệt (sửa tóm tắt, thêm/bớt keyword, điều chỉnh nhiệm vụ, hạn hoàn thành, sản phẩm đầu ra).
- **Đầu ra (Output):**
  - Trang chủ: Danh sách nhiệm vụ tổng hợp, lọc nhanh theo trạng thái (**Sắp tiến hành**, **Đang tiến hành**, **Đã xong**), theo bộ phận, theo từ khóa.
  - Hồ sơ văn bản đã duyệt: File gốc (xem/tải), nội dung chính, từ khóa tra cứu, người duyệt, thời gian duyệt, danh sách bộ phận & nhiệm vụ tương ứng.

## 2. Đề xuất ngôn ngữ & công nghệ (Tốt nhất & Mới nhất)

### Lựa chọn 1: React 19 + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (Khuyên chọn)
- **Ưu điểm:** Build ra static SPA siêu nhẹ, triển khai **100% miễn phí** lên **GitHub Pages** hoặc **Cloudflare Pages** (kết nối thẳng GitHub, trỏ CNAME `vanban.bagia.edu.vn` từ Nhân Hòa rất dễ). Tốc độ mở trang chủ cực nhanh, hỗ trợ PWA hoàn hảo trên Windows/Android/iOS. Kết hợp **Supabase Edge Functions (Deno/TypeScript)** để gọi Gemini API phân tích văn bản mà không lộ API Key.
- **Nhược điểm:** Cần viết tách phần trích xuất text từ Word/PPT/PDF (xử lý ở client bằng `pdfjs-dist`/`mammoth` hoặc ở Edge Function/Gemini Multimodal).

### Lựa chọn 2: Next.js 15 (App Router) + TypeScript + Tailwind CSS + `@serwist/next`
- **Ưu điểm:** Full-stack React, có Server Actions / API Routes tích hợp sẵn để gọi AI và xử lý file. Deploy miễn phí lên **Vercel** (kết nối GitHub).
- **Nhược điểm:** Vercel Free có giới hạn băng thông & thời gian chạy Serverless Function (10s cho Hobby tier, dễ timeout nếu AI phân tích file nặng); không chạy được trên GitHub Pages thuần.

### Lựa chọn 3: SvelteKit + TypeScript + Tailwind CSS + Supabase
- **Ưu điểm:** Bundle nhỏ nhất, hiệu năng runtime cực cao trên điện thoại cấu hình thấp.
- **Nhược điểm:** Hệ sinh thái thư viện UI & tài liệu cộng đồng tại Việt Nam ít hơn React/Next.js.

> **Phương án khuyên chọn:** **Lựa chọn 1 (React + TypeScript + Vite + Tailwind + PWA + Supabase + Edge Functions)** vì:
> 1. Triển khai miễn phí trọn đời qua **GitHub Pages / Cloudflare Pages**, không lo giới hạn serverless của Vercel.
> 2. Tương thích mượt mà với Supabase JS SDK & Supabase Edge Functions (chạy AI Gemini 2.5 Flash miễn phí tier).
> 3. Cài PWA ổn định trên cả Windows, Android, iOS.

## 3. Đề xuất Lưu trữ & Tổ chức dữ liệu (Miễn phí + Truy cập nhanh)
- **Không lưu vào Google Drive cá nhân** (rủi ro mất dữ liệu khi đổi nhân sự, hết dung lượng, lỗi phân quyền/CORS khi xem trên mobile).
- **Kiến trúc lưu trữ 2 tầng (Miễn phí & Tối ưu tốc độ):**
  1. **Tầng Metadata & Tìm kiếm (Supabase PostgreSQL - Free 500MB):**
     - Lưu toàn bộ nội dung chính, từ khóa (`keywords` dạng `text[]` có GIN Index để tìm kiếm tức thì), thông tin người duyệt, danh sách bộ phận và nhiệm vụ.
     - Trang chủ chỉ truy vấn bảng này -> tải trong `< 0.5` giây.
  2. **Tầng File gốc (PDF, Word, PPT, Ảnh):**
     - *Giai đoạn 1 (Khuyên dùng ngay):* **Supabase Storage** (miễn phí **1GB**, đủ cho ~1.000–2.000 văn bản PDF/Word/Ảnh thông thường). File được phân phát qua CDN của Supabase nên xem/tải rất nhanh trên điện thoại, bảo mật theo phân quyền đăng nhập (RLS).
     - *Mở rộng về sau (nếu vượt 1GB):* Chuyển sang **Cloudflare R2** (miễn phí **10GB/tháng**, không tính phí băng thông tải ra) hoặc kết nối **Google Drive tài khoản công vụ của trường** (ví dụ `vanthu@bagia.edu.vn`) chỉ để lưu trữ lưu kho dài hạn qua link tham chiếu.
- **Quy ước tổ chức thư mục file gốc:** `documents/{YYYY}/{MM}/{doc_id}_{sanitized_filename}`

## 4. Kiến trúc chia Module độc lập (`src/modules/`)

Các module giao tiếp qua `index.ts` / `contract.ts` công khai, tuyệt đối không import file nội bộ của module khác:

1. **`auth`** (`src/modules/auth/`): Đăng nhập/đăng xuất (Supabase Auth), quản lý phiên, phân quyền vai trò (Admin/Người duyệt, Bộ phận/Nhân viên).
2. **`departments`** (`src/modules/departments/`): Quản lý danh mục bộ phận và mô tả vai trò chức năng (dữ liệu nền để AI gợi ý phân công).
3. **`document-analyzer`** (`src/modules/document-analyzer/`): Tiếp nhận file/text, trích xuất nội dung (hoặc gửi file tới Supabase Edge Function gọi Gemini AI), trả về bản nháp: *Nội dung chính, Keywords, Đề xuất bộ phận + nhiệm vụ + hạn + sản phẩm*.
4. **`documents`** (`src/modules/documents/`): Lưu trữ file gốc (Storage), lưu văn bản đã duyệt vào DB, tra cứu & tìm kiếm văn bản theo keyword/nội dung.
5. **`tasks`** (`src/modules/tasks/`): Trang chủ danh sách nhiệm vụ, bộ lọc trạng thái (`Sắp tiến hành`, `Đang tiến hành`, `Đã xong`), cập nhật tiến độ thực hiện của bộ phận.
6. **`pwa-shell`** (`src/modules/pwa-shell/`): Cấu hình PWA (`manifest`, service worker, hướng dẫn cài đặt trên iOS/Android/Windows), layout điều hướng chung & cấu hình MathJax (`$...$`).
7. **`module_registry`** (`src/module_registry/`): Hồ sơ tra cứu toàn bộ module (`registry.json` và `README.md`).

## 5. Thiết kế `module_registry` dự kiến
Mỗi module có đủ trường: `name`, `path`, `role`, `characteristics`, `inputs`, `outputs`, `dependencies`, `contracts`.

| Module | Vai trò chính | Đầu vào | Đầu ra | Phụ thuộc |
| :--- | :--- | :--- | :--- | :--- |
| `auth` | Xác thực & phân quyền | Email/Password, Session | UserProfile, Role | Supabase Client |
| `departments` | Danh mục bộ phận & vai trò | Form thêm/sửa bộ phận | Danh sách `Department[]` | `auth` |
| `document-analyzer` | Đọc file & AI đề xuất phân công | File (PDF/Word/PPT/Ảnh) + `Department[]` | `DraftAnalysis` (tóm tắt, keyword, tasks) | `departments` |
| `documents` | Lưu & tra cứu văn bản đã duyệt | `DraftAnalysis` đã sửa + File gốc | `ApprovedDocument`, URL file | `auth` |
| `tasks` | Trang chủ quản lý & lọc nhiệm vụ | Bộ lọc trạng thái/bộ phận/keyword | `TaskItem[]`, cập nhật trạng thái | `auth`, `documents`, `departments` |
| `pwa-shell` | Khung giao diện, PWA, MathJax | Route, AppConfig | Layout, Install Prompt | Tất cả module (chỉ qua `index.ts`) |

## 6. Kế hoạch triển khai, Negative Constraints & Kiểm thử Terminal

### Thứ tự triển khai (Sau khi duyệt)
1. **Bước 1:** Thiết lập `vanban-bagia/AGENTS.md` và `src/module_registry/`.
2. **Bước 2:** Khởi tạo project Vite + React + TypeScript + Tailwind + `vite-plugin-pwa`, cấu hình Supabase Client & Schema SQL (`departments`, `documents`, `tasks`, `profiles`, Storage Bucket, RLS).
3. **Bước 3:** Tạo `<module>/AGENTS.md` và triển khai lần lượt từng module: `auth` -> `departments` -> `document-analyzer` (+ Edge Function gọi AI) -> `documents` -> `tasks` -> `pwa-shell`.
4. **Bước 4:** Cấu hình GitHub Actions deploy lên GitHub Pages / Cloudflare Pages và hướng dẫn trỏ CNAME `vanban.bagia.edu.vn` trên Nhân Hòa + cấu hình Supabase Edge Function secrets.
5. **Bước 5:** Kiểm thử toàn bộ bằng Terminal & trình duyệt.

### Negative Constraints (Điều cấm)
- **Cấm** dùng dấu đô-la kép cho công thức toán học; chỉ dùng cặp dấu đơn `$...$` và render qua **MathJax**.
- **Cấm** module này import trực tiếp file nội bộ của module khác (chỉ import qua `index.ts`).
- **Cấm** lưu API Key AI (Gemini/OpenAI) ở code Frontend (phải đặt trong Supabase Edge Function Secrets).
- **Cấm** viết code module trước khi tạo `<thư-mục-module>/AGENTS.md`.

### Lệnh kiểm thử Terminal dự kiến
- `npm run typecheck` (kiểm tra kiểu TypeScript)
- `npm run lint` (kiểm tra chuẩn code ESLint)
- `npm run test` (chạy unit test với Vitest cho các module logic & contract)
- `npm run build` (build production kiểm tra PWA manifest & bundle)
