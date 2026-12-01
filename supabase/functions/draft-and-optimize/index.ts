import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

interface TaskPayload {
  id: string;
  document_id: string;
  department_id?: string | null;
  department_name: string;
  task_description: string;
  deliverable: string;
  due_date?: string | null;
  status: string;
  document_title?: string;
}

async function callGemini(geminiKey: string, prompt: string, temperature = 0.25): Promise<string> {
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
            temperature,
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

    const body = await req.json() as {
      action: 'suggest_merge_split' | 'draft_document';
      tasks: TaskPayload[];
      docType?: 'ke_hoach' | 'cong_van' | 'bao_cao';
      unitName?: string;
      notes?: string;
    };

    if (body.action === 'suggest_merge_split') {
      const taskLines = (body.tasks ?? [])
        .map(
          (t) =>
            `- ID: "${t.id}" | DocID: "${t.document_id}" | Bộ phận: "${t.department_name}" | Hạn: "${
              t.due_date || 'Chưa rõ'
            }" | Văn bản gốc: "${t.document_title || ''}" | Nhiệm vụ: ${t.task_description} | Sản phẩm: ${
              t.deliverable
            }`,
        )
        .join('\n');

      const prompt = `Bạn là chuyên gia điều phối công việc hành chính / giáo dục.
Dưới đây là danh sách các nhiệm vụ đang mở từ nhiều văn bản:
${taskLines}

Hãy phân tích sâu để tìm:
1. Các nhiệm vụ bị TRÙNG LẶP, giao thoa nội dung hoặc cùng bộ phận/thời điểm có thể GỘP ("merge") thành 1 nhiệm vụ/kế hoạch chung cho gọn nhẹ, khoa học.
2. Các nhiệm vụ quá lớn, ôm đồm nhiều đầu việc nên TÁCH ("split") thành 2-3 đầu việc nhỏ theo giai đoạn cho dễ thực thi.

Trả về ĐÚNG 1 đối tượng JSON:
{
  "suggestions": [
    {
      "type": "merge" hoặc "split",
      "title": "Tên ngắn gọn của đề xuất gộp/tách",
      "reason": "Giải thích vì sao nên gộp/tách (giảm trùng lặp gì, lợi ích khoa học gì)",
      "source_task_ids": ["id1", "id2"],
      "resulting_tasks": [
        {
          "department_name": "Tên bộ phận chủ trì",
          "task_description": "Mô tả nhiệm vụ mới sau khi gộp/tách",
          "deliverable": "Sản phẩm đầu ra cụ thể",
          "due_date": "YYYY-MM-DD (hoặc rỗng)"
        }
      ]
    }
  ]
}
Nếu các nhiệm vụ đã tối ưu và không có trùng lặp đáng kể, trả về {"suggestions": []}.`;

      const raw = await callGemini(geminiKey, prompt, 0.2);
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return jsonResponse({ suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [] });
    }

    // action === 'draft_document'
    const docTypeLabels: Record<string, string> = {
      ke_hoach: 'KẾ HOẠCH THỰC HIỆN',
      cong_van: 'CÔNG VĂN TRIỂN KHAI THỰC HIỆN',
      bao_cao: 'BÁO CÁO KẾT QUẢ THỰC HIỆN',
    };
    const chosenType = docTypeLabels[body.docType ?? 'ke_hoach'] ?? 'KẾ HOẠCH THỰC HIỆN';

    const selectedTasksText = (body.tasks ?? [])
      .map(
        (t, idx) =>
          `${idx + 1}. Bộ phận: ${t.department_name} | Hạn: ${t.due_date || 'Theo kế hoạch'} | Nhiệm vụ: ${
            t.task_description
          } | Sản phẩm: ${t.deliverable} (Căn cứ văn bản: ${t.document_title || 'Văn bản chỉ đạo'})`,
      )
      .join('\n');

    const prompt = `Bạn là chuyên viên soạn thảo văn bản hành chính Việt Nam theo chuẩn Nghị định 30/2020/NĐ-CP.
Hãy soạn thảo một văn bản loại: ${chosenType}
Đơn vị ban hành: ${body.unitName || 'Đơn vị'}
Các nhiệm vụ/căn cứ cần đưa vào văn bản:
${selectedTasksText}

Ghi chú/Số liệu thực tế từ người soạn: "${body.notes || 'Không có ghi chú thêm'}"

Trả về ĐÚNG 1 đối tượng JSON:
{
  "doc_type_label": "${chosenType}",
  "title": "TRÍCH YẾU NỘI DUNG VĂN BẢN (ngắn gọn, súc tích)",
  "symbol": "Số: .../KH-... (hoặc .../BC-..., .../CV-...)",
  "body_sections": [
    {
      "heading": "I. MỤC ĐÍCH, YÊU CẦU (hoặc I. CĂN CỨ / I. KẾT QUẢ THỰC HIỆN...)",
      "content": "Nội dung chi tiết, trình bày mạch lạc bằng tiếng Việt hành chính chuẩn mực, xuống dòng rõ ràng"
    }
  ],
  "recipient_list": ["Ban Giám Hiệu (để b/c)", "Các bộ phận liên quan (để t/h)", "Lưu: VT"]
}`;

    const raw = await callGemini(geminiKey, prompt, 0.3);
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return jsonResponse({ draft: parsed });
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
