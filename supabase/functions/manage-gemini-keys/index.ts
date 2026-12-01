import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

function maskKey(key: string): string {
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
}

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

    if (profile?.role !== 'superadmin' && profile?.role !== 'admin' && !isPrivilegedEmail) {
      return jsonResponse({ error: 'Chỉ Admin hoặc Superadmin mới có quyền quản lý API Gemini.' }, 403);
    }

    const body = await req.json() as {
      action: 'list' | 'add_bulk' | 'toggle' | 'delete';
      keysText?: string;
      id?: string;
      isActive?: boolean;
    };

    if (body.action === 'list') {
      const { data, error } = await adminClient
        .from('ai_api_keys')
        .select('id, label, api_key, is_active, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;

      return jsonResponse({
        keys: (data ?? []).map((row) => ({
          id: row.id,
          label: row.label,
          maskedKey: maskKey(row.api_key as string),
          is_active: row.is_active,
          created_at: row.created_at,
        })),
      });
    }

    if (body.action === 'add_bulk') {
      const rawTokens = (body.keysText ?? '')
        .split(/[\r\n,;\s]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 20);

      const uniqueKeys = [...new Set(rawTokens)];
      if (uniqueKeys.length === 0) {
        return jsonResponse({ error: 'Không tìm thấy API Key hợp lệ nào trong danh sách.' }, 400);
      }

      const rows = uniqueKeys.map((k, idx) => ({
        label: `Gemini Key #${idx + 1} (${k.slice(-4)})`,
        api_key: k,
        is_active: true,
        added_by: user.id,
      }));

      const { error } = await adminClient
        .from('ai_api_keys')
        .upsert(rows, { onConflict: 'api_key', ignoreDuplicates: true });

      if (error) throw error;
      return jsonResponse({ addedCount: uniqueKeys.length });
    }

    if (body.action === 'toggle' && body.id) {
      const { error } = await adminClient
        .from('ai_api_keys')
        .update({ is_active: Boolean(body.isActive) })
        .eq('id', body.id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    if (body.action === 'delete' && body.id) {
      const { error } = await adminClient
        .from('ai_api_keys')
        .delete()
        .eq('id', body.id);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Hành động không hợp lệ.' }, 400);
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
