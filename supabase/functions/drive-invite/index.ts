import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import nodemailer from 'npm:nodemailer@6.9.16';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return jsonResponse({ error: 'Chưa đăng nhập.' }, 401);

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const isPrivilegedEmail = ['tanbaobg@gmail.com', 'tanbaodl@gmail.com'].includes(
      (user.email ?? '').toLowerCase(),
    );

    if (profile?.role !== 'superadmin' && !isPrivilegedEmail) {
      return jsonResponse({ error: 'Chỉ Superadmin mới có quyền cài đặt tài khoản Drive.' }, 403);
    }

    const { targetEmail, appOrigin } = await req.json() as { targetEmail: string; appOrigin: string };
    const trimmed = (targetEmail ?? '').trim().toLowerCase();
    if (!trimmed) {
      return jsonResponse({ error: 'Vui lòng nhập tên tài khoản hoặc Gmail.' }, 400);
    }
    const normalizedEmail = trimmed.includes('@') ? trimmed : `${trimmed}@gmail.com`;

    const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    const { error: insertErr } = await adminClient.from('drive_invitations').insert({
      target_email: normalizedEmail,
      token,
      invited_by: user.id,
      status: 'pending',
    });

    if (insertErr) throw insertErr;

    const consentUrl = `${appOrigin}/?drive_consent_token=${token}`;
    const subject = '[vanban.bagia.edu.vn] Yêu cầu chấp thuận lưu trữ dữ liệu trên Google Drive';
    const htmlBody = `
      <div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1e3a8a;">Yêu cầu cấp quyền lưu trữ Google Drive</h2>
        <p>Quản trị viên hệ thống <strong>vanban.bagia.edu.vn</strong> (${user.email}) mời tài khoản <strong>${normalizedEmail}</strong> làm nơi lưu trữ văn bản cho hệ thống tại thư mục <code>myApp/QuanLyVanBan/</code>.</p>
        <p>Ứng dụng chỉ xin quyền quản lý các tệp do chính ứng dụng tạo ra (<code>drive.file</code>), không truy cập dữ liệu cá nhân khác của bạn.</p>
        <p style="margin:24px 0;">
          <a href="${consentUrl}" style="background:#1e3a8a;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">Chấp thuận & Kết nối Google Drive</a>
        </p>
        <p style="font-size:12px;color:#64748b;">Liên kết có hiệu lực trong 48 giờ.</p>
      </div>
    `;

    let emailSent = false;

    // Ưu tiên 1: Gửi qua Gmail SMTP (GMAIL_USER + GMAIL_APP_PASSWORD)
    const gmailUser = (Deno.env.get('GMAIL_USER') ?? '').trim();
    const gmailPass = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').trim();
    if (gmailUser && gmailPass) {
      try {
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: gmailUser, pass: gmailPass },
        });
        await transporter.sendMail({
          from: `"Quản Lý Văn Bản Ba Gia" <${gmailUser}>`,
          to: normalizedEmail,
          subject,
          html: htmlBody,
        });
        emailSent = true;
      } catch {
        emailSent = false;
      }
    }

    // Ưu tiên 2: Gửi qua Resend API (nếu có RESEND_API_KEY)
    const resendKey = (Deno.env.get('RESEND_API_KEY') ?? '').trim();
    if (!emailSent && resendKey) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: Deno.env.get('RESEND_FROM_EMAIL') ?? 'Van Ban Ba Gia <onboarding@resend.dev>',
          to: [normalizedEmail],
          subject,
          html: htmlBody,
        }),
      });
      emailSent = emailRes.ok;
    }

    return jsonResponse({
      consentUrl,
      emailSent,
      targetEmail: normalizedEmail,
      googleClientId: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
