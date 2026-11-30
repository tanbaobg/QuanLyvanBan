# Hướng dẫn Triển khai Hệ thống `vanban.bagia.edu.vn`

## 1. Cấu hình Supabase (Miễn phí)
1. Tạo project mới trên [supabase.com](https://supabase.com).
2. Vào **SQL Editor** $\to$ dán toàn bộ nội dung file `supabase/schema.sql` và bấm **Run**.
3. Vào **Authentication $\to$ Providers $\to$ Google** để bật đăng nhập Google (nếu muốn đăng nhập nhanh bằng Gmail), đồng thời thêm `https://vanban.bagia.edu.vn` vào **Site URL** và **Redirect URLs**.
4. Cài đặt **Supabase CLI** và deploy 5 Edge Functions:
   ```bash
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase secrets set GEMINI_API_KEY=<KEY_GEMINI_CUA_BAN>
   supabase secrets set GOOGLE_CLIENT_ID=<GOOGLE_OAUTH_CLIENT_ID>
   supabase secrets set GOOGLE_CLIENT_SECRET=<GOOGLE_OAUTH_CLIENT_SECRET>
   # Tuỳ chọn để gửi email tự động khi mời tài khoản Drive mới:
   supabase secrets set RESEND_API_KEY=<RESEND_API_KEY>

   supabase functions deploy analyze-document --no-verify-jwt
   supabase functions deploy suggest-departments --no-verify-jwt
   supabase functions deploy google-auth --no-verify-jwt
   supabase functions deploy drive-invite
   supabase functions deploy drive-oauth-callback
   supabase functions deploy drive-upload
   supabase functions deploy drive-migrate
   ```

## 2. Cấu hình Google Cloud OAuth (Để lưu vào Drive `myApp\QuanLyVanBan\`)
1. Vào [Google Cloud Console](https://console.cloud.google.com/) $\to$ tạo Project $\to$ bật **Google Drive API**.
2. Vào **OAuth consent screen** (External) $\to$ thêm scope `.../auth/drive.file` và `.../auth/userinfo.email`.
3. Tạo **OAuth 2.0 Client ID** (Web application):
   - **Authorized JavaScript origins:** `https://vanban.bagia.edu.vn`, `http://localhost:5173`
   - **Authorized redirect URIs:** `https://vanban.bagia.edu.vn/`, `http://localhost:5173/`
4. Lấy `Client ID` và `Client Secret` điền vào `supabase secrets set` ở bước 1.

## 3. Deploy lên GitHub Pages & Trỏ tên miền Nhân Hòa
1. Tạo repository trên GitHub (ví dụ `vanban-bagia`) và push thư mục `vanban-bagia/` lên nhánh `main`.
2. Trên GitHub repo, vào **Settings $\to$ Secrets and variables $\to$ Actions** $\to$ thêm 2 secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Vào **Settings $\to$ Pages** $\to$ chọn **Source: GitHub Actions**.
4. Tại trang quản trị tên miền **Nhân Hòa** cho `bagia.edu.vn`, thêm bản ghi DNS:
   - **Loại:** `CNAME`
   - **Tên (Host):** `vanban`
   - **Giá trị (Value):** `<ten-tai-khoan-github>.github.io`
5. Quay lại **GitHub Settings $\to$ Pages $\to$ Custom domain**, nhập `vanban.bagia.edu.vn` và bật **Enforce HTTPS**.

## 4. Cài đặt App lên Windows, Android, iOS
- **Windows (Chrome/Edge):** Mở `https://vanban.bagia.edu.vn` $\to$ bấm biểu tượng cài đặt ở thanh địa chỉ (hoặc nút **"Cài ngay"** trên banner).
- **Android (Chrome):** Mở `https://vanban.bagia.edu.vn` $\to$ bấm **"Cài ngay"** hoặc menu `⋮` $\to$ **Cài đặt ứng dụng**.
- **iPhone / iPad (Safari):** Mở `https://vanban.bagia.edu.vn` bằng **Safari** $\to$ bấm nút **Chia sẻ (Share)** $\to$ **Thêm vào MH chính (Add to Home Screen)**.
