import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

async function callGeminiWithFallback(geminiKey: string, prompt: string): Promise<string> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastErr = '';

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      },
    );

    if (res.ok) {
      const result = await res.json();
      return (result?.candidates?.[0]?.content?.parts?.[0]?.text as string) ?? '[]';
    }
    lastErr = `${model}: ${await res.text()}`;
  }

  throw new Error(`Gemini API lỗi: ${lastErr}`);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const geminiKey = (Deno.env.get('GEMINI_API_KEY') ?? '').trim();
    if (!geminiKey) {
      return jsonResponse(
        { error: 'Chưa cấu hình GEMINI_API_KEY trong GitHub Secrets / Supabase Secrets.' },
        400,
      );
    }

    const { level, unitDescription } = await req.json() as {
      level: string;
      unitDescription: string;
    };

    const prompt = `Bạn là chuyên gia tổ chức bộ máy hành chính / giáo dục tại Việt Nam.
Dựa vào thông tin đơn vị dưới đây:
- Cấp độ quản lý: "${level || 'Chưa rõ'}"
- Mô tả sơ bộ đơn vị: "${unitDescription || 'Đơn vị hành chính/giáo dục'}"

Hãy gợi ý danh sách các bộ phận / tổ chuyên môn phù hợp (khoảng 5-8 bộ phận) để quản trị viên tham khảo thiết lập.
Trả về ĐÚNG 1 mảng JSON (không bọc markdown) với cấu trúc:
[
  {
    "name": "Tên bộ phận ngắn gọn",
    "description": "Mô tả rõ vai trò, chức năng, nhiệm vụ chính để AI dựa vào đây phân công văn bản sau này"
  }
]`;

    const rawText = await callGeminiWithFallback(geminiKey, prompt);
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const suggestions = JSON.parse(cleaned);

    return jsonResponse({ suggestions: Array.isArray(suggestions) ? suggestions : [] });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
