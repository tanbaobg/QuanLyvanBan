import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { ensureAppRootFolders } from '../_shared/google-drive.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const adminClient = createClient(supabaseUrl, serviceKey);

    const { action, inviteToken, code, redirectUri } = await req.json() as {
      action: 'verify_invite' | 'exchange_code';
      inviteToken: string;
      code?: string;
      redirectUri?: string;
    };

    const { data: invite, error: invErr } = await adminClient
      .from('drive_invitations')
      .select('*')
      .eq('token', inviteToken)
      .single();

    if (invErr || !invite) {
      return jsonResponse({ error: 'Liên kết ủy quyền không tồn tại.' }, 404);
    }
    if (invite.status !== 'pending' || new Date(invite.expires_at) < new Date()) {
      return jsonResponse({ error: 'Liên kết ủy quyền đã hết hạn hoặc đã được sử dụng.' }, 400);
    }

    if (action === 'verify_invite') {
      return jsonResponse({
        valid: true,
        targetEmail: invite.target_email,
        googleClientId: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
      });
    }

    if (!code || !redirectUri) {
      return jsonResponse({ error: 'Thiếu mã xác thực Google OAuth.' }, 400);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: Deno.env.get('GOOGLE_CLIENT_ID') ?? '',
        client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      return jsonResponse({ error: `Đổi mã OAuth thất bại: ${await tokenRes.text()}` }, 400);
    }

    const tokens = await tokenRes.json();
    const accessToken = tokens.access_token as string;
    const refreshToken = tokens.refresh_token as string | undefined;

    if (!refreshToken) {
      return jsonResponse({
        error: 'Google không trả về Refresh Token. Vui lòng thử lại và chấp thuận đầy đủ quyền.',
      }, 400);
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const userInfo = await userInfoRes.json();
    const actualEmail = ((userInfo.email as string) || invite.target_email).toLowerCase();

    // Tạo thư mục myApp -> QuanLyVanBan ngay trên Drive của tài khoản mới
    const { myAppFolderId, rootFolderId } = await ensureAppRootFolders(accessToken);

    // Kiểm tra xem đã có tài khoản active nào chưa
    const { data: activeAccounts } = await adminClient
      .from('drive_accounts')
      .select('id')
      .eq('status', 'active');

    const newStatus = activeAccounts && activeAccounts.length > 0 ? 'pending_migration' : 'active';

    const { data: inserted, error: insertAccErr } = await adminClient
      .from('drive_accounts')
      .insert({
        email: actualEmail,
        my_app_folder_id: myAppFolderId,
        root_folder_id: rootFolderId,
        refresh_token: refreshToken,
        status: newStatus,
        connected_by: invite.invited_by,
      })
      .select('id, email, status, root_folder_id')
      .single();

    if (insertAccErr) throw insertAccErr;

    await adminClient
      .from('drive_invitations')
      .update({ status: 'accepted' })
      .eq('id', invite.id);

    return jsonResponse({
      success: true,
      account: inserted,
      message:
        newStatus === 'active'
          ? `Đã kết nối Drive ${actualEmail} và tạo thư mục myApp/QuanLyVanBan/ thành công.`
          : `Đã kết nối Drive ${actualEmail} (trạng thái chờ chuyển dữ liệu từ tài khoản cũ).`,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
