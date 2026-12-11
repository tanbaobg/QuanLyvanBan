import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { findOrCreateFolder, getAccessTokenFromRefresh } from '../_shared/google-drive.ts';
import { normalizeClassName } from '../_shared/class-name.ts';

const SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

interface DriveFile {
  id: string;
  name: string;
  webViewLink?: string;
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveList(token: string, q: string): Promise<DriveFile[]> {
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=${encodeURIComponent(
    'files(id,name,webViewLink)',
  )}&pageSize=200`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Đọc Google Drive lỗi: ${await res.text()}`);
  const data = await res.json();
  return (data.files ?? []) as DriveFile[];
}

async function ensureLopDay(token: string): Promise<string> {
  const myApp = await findOrCreateFolder(token, 'myApp');
  const qlvb = await findOrCreateFolder(token, 'QuanLyVanBan', myApp);
  return findOrCreateFolder(token, 'LopDay', qlvb);
}

function sheetUrl(f: DriveFile): string {
  return f.webViewLink ?? `https://docs.google.com/spreadsheets/d/${f.id}/edit`;
}

async function findSheet(token: string, folderId: string, title: string): Promise<DriveFile | null> {
  const files = await driveList(
    token,
    `name = '${esc(title)}' and mimeType = '${SHEET_MIME}' and '${folderId}' in parents and trashed = false`,
  );
  return files[0] ?? null;
}

async function writeStudents(token: string, sheetId: string, students: string[]): Promise<void> {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1:Z2000:clear`,
    { method: 'POST', headers },
  );
  if (!clearRes.ok) throw new Error(`Xoá dữ liệu Google Sheets lỗi: ${await clearRes.text()}`);

  const values = [['STT', 'Họ và tên học sinh'], ...students.map((n, i) => [i + 1, n])];
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1?valueInputOption=RAW`,
    { method: 'PUT', headers, body: JSON.stringify({ values }) },
  );
  if (!res.ok) throw new Error(`Ghi Google Sheets lỗi: ${await res.text()}`);
}

async function readStudents(token: string, sheetId: string): Promise<string[]> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/B2:B2000`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`Đọc Google Sheets lỗi: ${await res.text()}`);
  const data = await res.json();
  const rows = (data.values ?? []) as string[][];
  return rows.map((r) => String(r[0] ?? '').trim()).filter(Boolean);
}

async function findOrCreateSheet(token: string, folderId: string, title: string): Promise<DriveFile> {
  const existing = await findSheet(token, folderId, title);
  if (existing) return existing;

  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: title, mimeType: SHEET_MIME, parents: [folderId] }),
  });
  if (!res.ok) throw new Error(`Tạo Google Sheets lỗi: ${await res.text()}`);
  const created = (await res.json()) as DriveFile;
  await writeStudents(token, created.id, []);
  return created;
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
    const { data: tokenRow } = await adminClient
      .from('teacher_google_tokens')
      .select('refresh_token')
      .eq('user_id', user.id)
      .maybeSingle();

    const needConsent = () =>
      jsonResponse(
        {
          error: 'Chưa cấp quyền Google Drive. Bấm "Cấp quyền Google Drive" để đăng nhập lại bằng Google.',
          code: 'NEED_DRIVE_CONSENT',
        },
        409,
      );

    if (!tokenRow?.refresh_token) return needConsent();

    let token: string;
    try {
      token = await getAccessTokenFromRefresh(tokenRow.refresh_token as string);
    } catch {
      return needConsent();
    }

    const body = await req.json() as {
      action: 'list' | 'create' | 'get_students' | 'save_students';
      className?: string;
      folderName?: string;
      students?: string[];
    };

    const lopDayId = await ensureLopDay(token);

    const upsertClass = async (folderName: string, folderId: string, sheet: DriveFile | null) => {
      await adminClient.from('teacher_classes').upsert(
        {
          owner_id: user.id,
          folder_name: folderName,
          drive_folder_id: folderId,
          ds_sheet_id: sheet?.id ?? null,
          ds_sheet_url: sheet ? sheetUrl(sheet) : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'owner_id,folder_name' },
      );
    };

    const toClass = (folderName: string, folderId: string, sheet: DriveFile | null) => ({
      folderName,
      folderId,
      sheetId: sheet?.id ?? null,
      sheetUrl: sheet ? sheetUrl(sheet) : null,
    });

    if (body.action === 'list') {
      const folders = await driveList(
        token,
        `'${lopDayId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      );
      const classes = [];
      for (const f of folders.sort((a, b) => a.name.localeCompare(b.name))) {
        const sheet = await findSheet(token, f.id, `DS-${f.name}`);
        await upsertClass(f.name, f.id, sheet);
        classes.push(toClass(f.name, f.id, sheet));
      }
      return jsonResponse({ classes });
    }

    // Các thao tác còn lại đều cần tên lớp
    const folderName = normalizeClassName(body.folderName ?? body.className ?? '');
    if (!folderName) {
      return jsonResponse({ error: 'Tên lớp không hợp lệ.' }, 400);
    }
    const folderId = await findOrCreateFolder(token, folderName, lopDayId);
    const sheet = await findOrCreateSheet(token, folderId, `DS-${folderName}`);

    if (body.action === 'create') {
      await upsertClass(folderName, folderId, sheet);
      return jsonResponse({ class: toClass(folderName, folderId, sheet) });
    }

    if (body.action === 'get_students') {
      const students = await readStudents(token, sheet.id);
      return jsonResponse({ students, class: toClass(folderName, folderId, sheet) });
    }

    if (body.action === 'save_students') {
      const students = (body.students ?? []).map((s) => String(s).trim()).filter(Boolean);
      await writeStudents(token, sheet.id, students);
      return jsonResponse({ savedCount: students.length });
    }

    return jsonResponse({ error: 'Hành động không hợp lệ.' }, 400);
  } catch (err) {
    return jsonResponse({ error: (err as Error).message }, 500);
  }
});
