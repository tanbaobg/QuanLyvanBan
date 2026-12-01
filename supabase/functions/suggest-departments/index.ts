import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { callGeminiWithPool } from '../_shared/gemini.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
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

    const rawText = await callGeminiWithPool([{ text: prompt }], 0.3);
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const suggestions = JSON.parse(cleaned);

    return jsonResponse({ suggestions: Array.isArray(suggestions) ? suggestions : [] });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
