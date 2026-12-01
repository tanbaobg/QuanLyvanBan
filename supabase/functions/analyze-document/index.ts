import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface DepartmentInput {
  id: string;
  name: string;
  description: string;
}

async function callGeminiAnalyze(
  geminiKey: string,
  parts: Array<Record<string, unknown>>,
): Promise<string> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastErr = '';

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      },
    );

    if (res.ok) {
      const result = await res.json();
      return (result?.candidates?.[0]?.content?.parts?.[0]?.text as string) ?? '{}';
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

    const { text, fileBase64, mimeType, filename, departments } = await req.json() as {
      text?: string;
      fileBase64?: string;
      mimeType?: string;
      filename?: string;
      departments: DepartmentInput[];
    };

    const deptContext = (departments ?? [])
      .map((d) => `- ID: "${d.id}" | Tên bộ phận: "${d.name}" | Vai trò: ${d.description}`)
      .join('\n');

    const prompt = `Bạn là trợ lý phân tích văn bản hành chính/giáo dục tiếng Việt.
Dưới đây là danh sách các bộ phận hiện có trong đơn vị:
${deptContext}

Hãy phân tích tài liệu "${filename ?? 'Văn bản'}" và trả về ĐÚNG 1 đối tượng JSON (không bọc markdown) với cấu trúc:
{
  "title": "Tiêu đề ngắn gọn, rõ ràng của văn bản",
  "summary": "Tóm tắt nội dung chính, mục tiêu, thời gian và yêu cầu trọng tâm (3-6 câu)",
  "keywords": ["từ khóa 1", "từ khóa 2", "từ khóa 3"],
  "tasks": [
    {
      "department_id": "ID chính xác từ danh sách trên (hoặc rỗng nếu chưa có)",
      "department_name": "Tên bộ phận tương ứng",
      "task_description": "Nhiệm vụ cụ thể bộ phận này cần làm",
      "due_date": "YYYY-MM-DD (ước lượng hoặc trích từ văn bản, nếu không rõ ghi ngày +7 ngày từ hôm nay)",
      "deliverable": "Sản phẩm cụ thể cần hoàn thành (ví dụ: Kế hoạch PDF, Danh sách học sinh, Báo cáo tổng hợp...)"
    }
  ]
}
Chỉ đề xuất những bộ phận thực sự liên quan theo vai trò đã mô tả.`;

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];
    if (text && text.trim().length > 0) {
      parts.push({ text: `\n--- NỘI DUNG VĂN BẢN ---\n${text.slice(0, 45000)}` });
    }
    if (fileBase64 && mimeType) {
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: fileBase64,
        },
      });
    }

    const rawText = await callGeminiAnalyze(geminiKey, parts);
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    return jsonResponse(parsed);
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
