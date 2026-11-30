import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { AuthUser } from '../auth';
import type { DraftAnalysis } from '../document-analyzer';
import { uploadFileToActiveDrive } from '../drive-storage';
import { DocumentRecord } from './types';

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDocuments = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('documents')
      .select(
        'id, title, summary, keywords, original_filename, mime_type, file_size, drive_file_id, drive_web_view_link, approved_by_email, approved_at',
      )
      .order('approved_at', { ascending: false });
    setDocuments((data as DocumentRecord[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const approveAndSaveDocument = async (
    file: File,
    draft: DraftAnalysis,
    approver: AuthUser,
  ) => {
    // 1. Tải file gốc lên tài khoản Google Drive đang hoạt động (myApp/QuanLyVanBan/YYYY/MM/)
    const driveRes = await uploadFileToActiveDrive(file);

    // 2. Lưu bản ghi văn bản vào Supabase Postgres
    const { data: docRow, error: docErr } = await supabase
      .from('documents')
      .insert({
        title: draft.title.trim(),
        summary: draft.summary.trim(),
        keywords: draft.keywords,
        original_filename: file.name,
        mime_type: file.type || 'application/octet-stream',
        file_size: file.size,
        drive_file_id: driveRes.driveFileId,
        drive_web_view_link: driveRes.webViewLink,
        drive_account_id: driveRes.driveAccountId,
        approved_by: approver.id,
        approved_by_email: approver.email,
      })
      .select('id')
      .single();

    if (docErr || !docRow) {
      throw new Error(docErr?.message || 'Không thể lưu thông tin văn bản.');
    }

    // 3. Lưu danh sách nhiệm vụ tương ứng từng bộ phận
    if (draft.tasks.length > 0) {
      const taskPayloads = draft.tasks.map((t) => ({
        document_id: docRow.id,
        department_id: t.department_id || null,
        department_name: t.department_name,
        task_description: t.task_description,
        deliverable: t.deliverable,
        due_date: t.due_date || null,
        status: 'upcoming',
      }));

      const { error: taskErr } = await supabase.from('tasks').insert(taskPayloads);
      if (taskErr) {
        throw new Error(`Lưu văn bản xong nhưng lỗi khi lưu nhiệm vụ: ${taskErr.message}`);
      }
    }

    await fetchDocuments();
  };

  return {
    documents,
    loading,
    fetchDocuments,
    approveAndSaveDocument,
  };
}
