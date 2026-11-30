# Luật riêng Dự án `vanban-bagia` (`vanban.bagia.edu.vn`)

## 1. Tech Stack & Môi trường
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (PWA cho Windows, Android, iOS).
- **Backend/DB/Auth:** Supabase (PostgreSQL + Auth + Edge Functions Deno/TypeScript).
- **Storage:** Google Drive API (lưu trong `myApp/QuanLyVanBan/`) thông qua Supabase Edge Functions.
- **AI Engine:** Gemini 2.5 Flash API qua Supabase Edge Function `analyze-document`.
- **Deploy:** GitHub Actions $\to$ GitHub Pages / Cloudflare Pages, gắn custom domain `vanban.bagia.edu.vn` (Nhân Hòa DNS).

## 2. Lệnh Terminal chuẩn
- `npm run dev`: Chạy local dev server.
- `npm run typecheck`: Kiểm tra kiểu TypeScript (`tsc -b --noEmit`).
- `npm run lint`: Chạy ESLint.
- `npm run test`: Chạy Vitest unit tests.
- `npm run build`: Build production & tạo PWA Service Worker.

## 3. Ranh giới Module & Quy tắc bắt buộc
- Mọi module nằm trong `src/modules/<tên-module>/`.
- Trước khi viết code cho bất kỳ module nào, **BẮT BUỘC** tạo `src/modules/<tên-module>/AGENTS.md`.
- Chỉ import từ module khác qua `src/modules/<tên-module>/index.ts`. Cấm import file nội bộ.
- Cập nhật `src/module_registry/registry.json` và `src/module_registry/README.md` mỗi khi thêm/sửa/xóa module.
- Công thức toán học (nếu có) chỉ dùng `$...$` và render qua MathJax; **cấm** dùng dấu đô-la kép.
- Cấm lưu `GEMINI_API_KEY`, `GOOGLE_CLIENT_SECRET`, `refresh_token` ở mã nguồn frontend.

## 4. Tài liệu thiết kế & Tra cứu
- Specs: `specs/`
- Module Registry: `src/module_registry/`
