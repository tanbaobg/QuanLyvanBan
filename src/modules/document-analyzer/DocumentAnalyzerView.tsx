import React, { useState } from 'react';
import {
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Department } from '../departments';
import { extractContentFromFile } from './extractFileContent';
import { DraftAnalysis, DraftTask } from './types';

interface DocumentAnalyzerViewProps {
  departments: Department[];
  onApproveAndSave: (file: File, draft: DraftAnalysis) => Promise<void>;
}

export const DocumentAnalyzerView: React.FC<DocumentAnalyzerViewProps> = ({
  departments,
  onApproveAndSave,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<DraftAnalysis | null>(null);
  const [keywordInput, setKeywordInput] = useState('');

  const handleAnalyze = async () => {
    if (!file) return;
    setError('');
    setAnalyzing(true);
    try {
      const payload = await extractContentFromFile(file);
      const { data, error: fnErr } = await supabase.functions.invoke('analyze-document', {
        body: {
          ...payload,
          filename: file.name,
          departments: departments.map((d) => ({
            id: d.id,
            name: d.name,
            description: d.description,
          })),
        },
      });

      if (fnErr || data?.error) {
        let detail = data?.error || fnErr?.message || 'Phân tích AI thất bại.';
        if (fnErr && 'context' in fnErr && fnErr.context instanceof Response) {
          try {
            const errJson = await fnErr.context.json();
            if (errJson?.error) detail = errJson.error;
          } catch {
            // ignore parse error
          }
        }
        throw new Error(detail);
      }

      const rawTasks = (data.tasks as Array<Omit<DraftTask, 'tempId'>>) ?? [];
      setDraft({
        title: data.title || file.name,
        summary: data.summary || '',
        keywords: Array.isArray(data.keywords) ? data.keywords : [],
        tasks: rawTasks.map((t, idx) => ({
          tempId: `${Date.now()}_${idx}`,
          department_id: t.department_id || '',
          department_name: t.department_name || 'Chưa phân công',
          task_description: t.task_description || '',
          due_date: t.due_date || '',
          deliverable: t.deliverable || '',
        })),
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddKeyword = () => {
    if (!draft || !keywordInput.trim()) return;
    const kw = keywordInput.trim();
    if (!draft.keywords.includes(kw)) {
      setDraft({ ...draft, keywords: [...draft.keywords, kw] });
    }
    setKeywordInput('');
  };

  const handleRemoveKeyword = (kw: string) => {
    if (!draft) return;
    setDraft({ ...draft, keywords: draft.keywords.filter((k) => k !== kw) });
  };

  const handleAddTask = () => {
    if (!draft) return;
    const firstDept = departments[0];
    setDraft({
      ...draft,
      tasks: [
        ...draft.tasks,
        {
          tempId: `${Date.now()}_new`,
          department_id: firstDept?.id || '',
          department_name: firstDept?.name || '',
          task_description: '',
          due_date: '',
          deliverable: '',
        },
      ],
    });
  };

  const handleUpdateTask = (tempId: string, patch: Partial<DraftTask>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      tasks: draft.tasks.map((t) => (t.tempId === tempId ? { ...t, ...patch } : t)),
    });
  };

  const handleRemoveTask = (tempId: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      tasks: draft.tasks.filter((t) => t.tempId !== tempId),
    });
  };

  const handleApprove = async () => {
    if (!file || !draft) return;
    setError('');
    setSaving(true);
    try {
      await onApproveAndSave(file, draft);
      setFile(null);
      setDraft(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Bước 1: Tải văn bản lên */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileUp className="w-5 h-5 text-blue-800" />
          <div>
            <h2 className="font-bold text-slate-900">Tiếp nhận & Phân tích Văn bản bằng AI</h2>
            <p className="text-xs text-slate-500">
              Hỗ trợ PDF, Word (.docx), PowerPoint (.pptx), Ảnh (PNG/JPG). AI tự tóm tắt, gắn từ khóa và đề xuất bộ phận thực hiện.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="file"
            accept=".pdf,.docx,.pptx,.txt,image/*"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              setFile(selected);
              setDraft(null);
              setError('');
            }}
            className="flex-1 text-sm text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-800 hover:file:bg-blue-100 border border-slate-200 rounded-xl p-1.5"
          />
          <button
            type="button"
            disabled={!file || analyzing}
            onClick={handleAnalyze}
            className="px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {analyzing ? 'Đang phân tích...' : 'Phân tích AI'}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
        )}
      </div>

      {/* Bước 2: Người duyệt xem xét, chỉnh sửa và duyệt */}
      {draft && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900">Xem xét & Chỉnh sửa trước khi Duyệt</h3>
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
              Bản nháp chờ duyệt
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tiêu đề văn bản</label>
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nội dung chính</label>
              <textarea
                rows={4}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Từ khóa tra cứu (Keywords)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {draft.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-medium border border-blue-200"
                  >
                    {kw}
                    <button
                      type="button"
                      onClick={() => handleRemoveKeyword(kw)}
                      className="hover:text-red-600 font-bold"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddKeyword();
                    }
                  }}
                  placeholder="Thêm từ khóa mới..."
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddKeyword}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  + Thêm
                </button>
              </div>
            </div>
          </div>

          {/* Danh sách phân công bộ phận */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-800">
                Đề xuất Phân công Nhiệm vụ theo Bộ phận ({draft.tasks.length})
              </label>
              <button
                type="button"
                onClick={handleAddTask}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm nhiệm vụ
              </button>
            </div>

            <div className="space-y-3">
              {draft.tasks.map((task) => (
                <div key={task.tempId} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={task.department_id}
                      onChange={(e) => {
                        const dept = departments.find((d) => d.id === e.target.value);
                        handleUpdateTask(task.tempId, {
                          department_id: e.target.value,
                          department_name: dept?.name || task.department_name,
                        });
                      }}
                      className="sm:w-56 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium"
                    >
                      <option value="">-- Chọn bộ phận --</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={task.due_date}
                      onChange={(e) => handleUpdateTask(task.tempId, { due_date: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveTask(task.tempId)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 self-end sm:self-center ml-auto"
                      title="Xóa nhiệm vụ này"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    value={task.task_description}
                    onChange={(e) => handleUpdateTask(task.tempId, { task_description: e.target.value })}
                    placeholder="Nội dung công việc bộ phận cần làm..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                  <input
                    value={task.deliverable}
                    onChange={(e) => handleUpdateTask(task.tempId, { deliverable: e.target.value })}
                    placeholder="Sản phẩm cụ thể cần nộp / hoàn thành..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleApprove}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              {saving ? 'Đang lưu lên Google Drive & Supabase...' : 'Duyệt & Lưu Văn Bản'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
