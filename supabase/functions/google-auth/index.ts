import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const clientId = Deno.env.get('GOOGLE_CLIENT_ID') ?? '';
    const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const { action, code, redirectUri } = await req.json() as {
      action: 'get_client_id' | 'exchange_code';
      code?: string;
      redirectUri?: string;
    };

    if (action === 'get_client_id') {
      if (!clientId) {
        return jsonResponse(
          { error: 'Chưa cấu hình GOOGLE_CLIENT_ID trên Supabase Secrets.' },
          400,
        );
      }
      return jsonResponse({ clientId });
    }

    if (!code || !redirectUri) {
      return jsonResponse({ error: 'Thiếu mã xác thực Google.' }, 400);
    }

    // 1. Đổi Google OAuth code lấy access_token
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return jsonResponse({ error: `Google OAuth lỗi: ${await tokenRes.text()}` }, 400);
    }

    const tokenData = await tokenRes.json();
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = await userInfoRes.json();
    const email = (userInfo.email as string | undefined)?.toLowerCase();
    const fullName = (userInfo.name as string | undefined) || email?.split('@')[0] || 'User';

    if (!email) {
      return jsonResponse({ error: 'Không lấy được email từ tài khoản Google.' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceKey);

    // 2. Tạo user nếu chưa tồn tại (email_confirm: true để vào thẳng)
    await adminClient.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    // 3. Sinh magiclink token_hash để client verifyOtp tạo Supabase Session thật
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    if (linkErr || !linkData?.properties?.hashed_token) {
      return jsonResponse({ error: linkErr?.message || 'Không tạo được phiên đăng nhập.' }, 500);
    }

    // 4. Lưu refresh token Google (quyền drive.file) phía server để thao tác Drive của giáo viên
    const userId = linkData.user?.id;
    const refreshToken = tokenData.refresh_token as string | undefined;
    if (userId && refreshToken) {
      await adminClient.from('teacher_google_tokens').upsert(
        {
          user_id: userId,
          email,
          refresh_token: refreshToken,
          scopes: (tokenData.scope as string | undefined) ?? '',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
    }

    return jsonResponse({
      tokenHash: linkData.properties.hashed_token,
      email,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
