import { GeneratedDraft } from './types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildOfficialHtml(unitName: string, draft: GeneratedDraft): string {
  const today = new Date();
  const dateStr = `ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;

  const sectionsHtml = draft.body_sections
    .map(
      (sec) => `
      <h3 style="font-size:14pt;font-weight:bold;margin:12pt 0 4pt 0;">${escapeHtml(sec.heading)}</h3>
      <p style="font-size:14pt;line-height:1.5;margin:0 0 8pt 0;text-align:justify;">${escapeHtml(sec.content).replace(/\n/g, '<br/>')}</p>
    `,
    )
    .join('');

  const recipientsHtml = draft.recipient_list
    .map((r) => `<div style="font-size:11pt;">- ${escapeHtml(r)}</div>`)
    .join('');

  return `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(draft.title)}</title>
    <style>
      body { font-family: "Times New Roman", Times, serif; font-size: 14pt; color: #000; margin: 2cm 2cm 2cm 3cm; }
    </style>
  </head>
  <body>
    <table style="width:100%;border-collapse:collapse;margin-bottom:16pt;">
      <tr>
        <td style="width:45%;text-align:center;vertical-align:top;">
          <div style="font-size:13pt;font-weight:bold;text-transform:uppercase;">${escapeHtml(unitName || 'ĐƠN VỊ BAN HÀNH')}</div>
          <div style="width:80pt;border-bottom:1pt solid #000;margin:4pt auto 8pt auto;"></div>
          <div style="font-size:13pt;">${escapeHtml(draft.symbol)}</div>
        </td>
        <td style="width:55%;text-align:center;vertical-align:top;">
          <div style="font-size:13pt;font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div style="font-size:13pt;font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>
          <div style="width:120pt;border-bottom:1pt solid #000;margin:4pt auto 8pt auto;"></div>
          <div style="font-size:13pt;font-style:italic;">${dateStr}</div>
        </td>
      </tr>
    </table>

    <div style="text-align:center;margin:16pt 0;">
      <div style="font-size:15pt;font-weight:bold;text-transform:uppercase;">${escapeHtml(draft.doc_type_label)}</div>
      <div style="font-size:14pt;font-weight:bold;margin-top:4pt;">${escapeHtml(draft.title)}</div>
    </div>

    ${sectionsHtml}

    <table style="width:100%;border-collapse:collapse;margin-top:24pt;">
      <tr>
        <td style="width:55%;vertical-align:top;">
          <div style="font-size:12pt;font-weight:bold;font-style:italic;">Nơi nhận:</div>
          ${recipientsHtml}
        </td>
        <td style="width:45%;text-align:center;vertical-align:top;">
          <div style="font-size:13pt;font-weight:bold;text-transform:uppercase;">THỦ TRƯỞNG ĐƠN VỊ / NGƯỜI LẬP</div>
          <div style="font-size:12pt;font-style:italic;">(Ký, ghi rõ họ tên)</div>
        </td>
      </tr>
    </table>
  </body>
  </html>`;
}

export function downloadDraftAsWord(unitName: string, draft: GeneratedDraft): void {
  const html = buildOfficialHtml(unitName, draft);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${draft.title.slice(0, 40).replace(/[^\p{L}\p{N}\s_-]/gu, '').trim() || 'van_ban'}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printDraftAsPdf(unitName: string, draft: GeneratedDraft): void {
  const html = buildOfficialHtml(unitName, draft);
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 300);
}
