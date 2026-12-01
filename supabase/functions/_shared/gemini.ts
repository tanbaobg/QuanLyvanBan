import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

async function loadAvailableKeys(): Promise<Array<{ id?: string; key: string }>> {
  const keys: Array<{ id?: string; key: string }> = [];
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (supabaseUrl && serviceKey) {
    try {
      const adminClient = createClient(supabaseUrl, serviceKey);
      const { data } = await adminClient
        .from('ai_api_keys')
        .select('id, api_key')
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      for (const row of data ?? []) {
        if (row.api_key && typeof row.api_key === 'string') {
          keys.push({ id: row.id as string, key: row.api_key.trim() });
        }
      }
    } catch {
      // Bỏ qua nếu bảng ai_api_keys chưa được tạo trên DB
    }
  }

  const envKey = (Deno.env.get('GEMINI_API_KEY') ?? '').trim();
  if (envKey && !keys.some((k) => k.key === envKey)) {
    keys.push({ key: envKey });
  }

  return keys;
}

export async function callGeminiWithPool(
  parts: Array<Record<string, unknown>>,
  temperature = 0.25,
): Promise<string> {
  const keyPool = await loadAvailableKeys();
  if (keyPool.length === 0) {
    throw new Error(
      'Chưa có GEMINI_API_KEY nào. Vui lòng nạp API Gemini trong mục Quản trị hoặc Supabase Secrets.',
    );
  }

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastError = '';

  for (const item of keyPool) {
    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${item.key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature,
            },
          }),
        },
      );

      if (res.ok) {
        const result = await res.json();
        return (result?.candidates?.[0]?.content?.parts?.[0]?.text as string) ?? '{}';
      }

      lastError = `${model}: ${await res.text()}`;
      // Nếu lỗi do API key hết quota (429) hoặc sai key (400/403), chuyển sang key tiếp theo ngay
      if (res.status === 429 || res.status === 400 || res.status === 403) {
        break;
      }
    }
  }

  throw new Error(`Tất cả ${keyPool.length} Gemini API Key đều thất bại. Chi tiết: ${lastError}`);
}
