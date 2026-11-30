import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  findOrCreateFolder,
  getAccessTokenFromRefresh,
  uploadMultipartToDrive,
} from '../_shared/google-drive.ts';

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
    const { data: activeDrive, error: driveErr } = await adminClient
      .from('drive_accounts')
      .select('*')
      .eq('status', 'active')
      .single();

    if (driveErr || !activeDrive) {
      return jsonResponse(
        { error: 'Chưa có tài khoản Google Drive nào được kết nối. Vui lòng liên hệ Superadmin.' },
        400,
      );
    }

    const { filename, mimeType, fileBase64 } = await req.json() as {
      filename: string;
      mimeType: string;
      fileBase64: string;
    };

    const accessToken = await getAccessTokenFromRefresh(activeDrive.refresh_token);

    // Tạo thư mục con theo Năm/Tháng bên trong myApp/QuanLyVanBan/
    const now = new Date();
    const yearStr = String(now.getFullYear());
    const monthStr = String(now.getMonth() + 1).padStart(2, '0');
    const yearFolderId = await findOrCreateFolder(accessToken, yearStr, activeDrive.root_folder_id);
    const monthFolderId = await findOrCreateFolder(accessToken, monthStr, yearFolderId);

    const binaryString = atob(fileBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const uploaded = await uploadMultipartToDrive(
      accessToken,
      monthFolderId,
      filename,
      mimeType || 'application/octet-stream',
      bytes,
    );

    return jsonResponse({
      driveFileId: uploaded.id,
      webViewLink: uploaded.webViewLink,
      driveAccountId: activeDrive.id,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
