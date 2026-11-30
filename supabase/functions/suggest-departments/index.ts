import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return jsonResponse({ error: 'Thiếu cấu hình GEMINI_API_KEY trên Supabase Secrets.' }, 500);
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

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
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

    if (!geminiRes.ok) {
      return jsonResponse({ error: `Gemini API lỗi: ${await geminiRes.text()}` }, 502);
    }

    const result = await geminiRes.json();
    const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
    const suggestions = JSON.parse(rawText);

    return jsonResponse({ suggestions: Array.isArray(suggestions) ? suggestions : [] });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
