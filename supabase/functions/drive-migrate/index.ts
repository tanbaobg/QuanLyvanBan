import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  findOrCreateFolder,
  getAccessTokenFromRefresh,
  revokeGoogleToken,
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
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'superadmin') {
      return jsonResponse({ error: 'Chỉ Superadmin mới có quyền chuyển dữ liệu Drive.' }, 403);
    }

    const { step, sourceAccountId, targetAccountId, deleteOldData } = await req.json() as {
      step: 'copy' | 'finalize';
      sourceAccountId: string;
      targetAccountId: string;
      deleteOldData?: boolean;
    };

    const { data: sourceAcc } = await adminClient
      .from('drive_accounts')
      .select('*')
      .eq('id', sourceAccountId)
      .single();

    const { data: targetAcc } = await adminClient
      .from('drive_accounts')
      .select('*')
      .eq('id', targetAccountId)
      .single();

    if (!sourceAcc || !targetAcc) {
      return jsonResponse({ error: 'Không tìm thấy tài khoản Drive nguồn hoặc đích.' }, 404);
    }

    const sourceToken = await getAccessTokenFromRefresh(sourceAcc.refresh_token);

    if (step === 'copy') {
      const targetToken = await getAccessTokenFromRefresh(targetAcc.refresh_token);
      const { data: docs } = await adminClient
        .from('documents')
        .select('id, original_filename, mime_type, drive_file_id, approved_at')
        .eq('drive_account_id', sourceAccountId);

      let copiedCount = 0;
      const errors: string[] = [];

      for (const doc of docs ?? []) {
        if (!doc.drive_file_id) continue;
        try {
          const dlRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${doc.drive_file_id}?alt=media`,
            { headers: { Authorization: `Bearer ${sourceToken}` } },
          );
          if (!dlRes.ok) {
            errors.push(`${doc.original_filename}: Không tải được từ Drive cũ`);
            continue;
          }
          const bytes = new Uint8Array(await dlRes.arrayBuffer());
          const d = new Date(doc.approved_at);
          const yearFolderId = await findOrCreateFolder(
            targetToken,
            String(d.getFullYear()),
            targetAcc.root_folder_id,
          );
          const monthFolderId = await findOrCreateFolder(
            targetToken,
            String(d.getMonth() + 1).padStart(2, '0'),
            yearFolderId,
          );

          const uploaded = await uploadMultipartToDrive(
            targetToken,
            monthFolderId,
            doc.original_filename,
            doc.mime_type || 'application/octet-stream',
            bytes,
          );

          await adminClient
            .from('documents')
            .update({
              drive_file_id: uploaded.id,
              drive_web_view_link: uploaded.webViewLink,
              drive_account_id: targetAccountId,
            })
            .eq('id', doc.id);

          copiedCount++;
        } catch (e) {
          errors.push(`${doc.original_filename}: ${(e as Error).message}`);
        }
      }

      return jsonResponse({
        copiedCount,
        totalDocs: docs?.length ?? 0,
        errors,
      });
    }

    // step === 'finalize'
    let deletedOld = false;
    if (deleteOldData && sourceAcc.root_folder_id) {
      const delRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${sourceAcc.root_folder_id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${sourceToken}` },
        },
      );
      deletedOld = delRes.ok;
    }

    // Thu hồi quyền ghi trên Drive tài khoản cũ
    await revokeGoogleToken(sourceAcc.refresh_token);

    await adminClient
      .from('drive_accounts')
      .update({ status: 'revoked', revoked_at: new Date().toISOString() })
      .eq('id', sourceAccountId);

    await adminClient
      .from('drive_accounts')
      .update({ status: 'active' })
      .eq('id', targetAccountId);

    return jsonResponse({
      finalized: true,
      deletedOld,
      revokedSourceEmail: sourceAcc.email,
      activeTargetEmail: targetAcc.email,
    });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
