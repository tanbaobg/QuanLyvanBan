import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FilePenLine,
  GitMerge,
  Loader2,
  Printer,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Department } from '../departments';
import type { MergeSplitResultTask, TaskItem } from '../tasks';
import { DraftDocType, GeneratedDraft, MergeSplitSuggestion } from './types';
import { downloadDraftAsWord, printDraftAsPdf } from './wordExport';

interface DocumentDrafterViewProps {
  tasks: TaskItem[];
  departments: Department[];
  canApplyMergeSplit: boolean;
  onApplyMergeSplit: (
    sourceTaskIds: string[],
    resultingTasks: MergeSplitResultTask[],
  ) => Promise<void>;
}

async function extractFnError(fnErr: unknown, fallback: string): Promise<string> {
  if (fnErr && typeof fnErr === 'object' && 'context' in fnErr) {
    const ctx = (fnErr as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const json = await ctx.json();
        if (json?.error) return json.error as string;
      } catch {
        // ignore
      }
    }
  }
  return fnErr instanceof Error ? fnErr.message : fallback;
}

export const DocumentDrafterView: React.FC<DocumentDrafterViewProps> = ({
  tasks,
  departments,
  canApplyMergeSplit,
  onApplyMergeSplit,
}) => {
  const [unitName, setUnitName] = useState('TRƯỜNG THPT BA GIA');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [docType, setDocType] = useState<DraftDocType>('ke_hoach');
  const [notes, setNotes] = useState('');

  // Merge / Split state
  const [analyzingOptimize, setAnalyzingOptimize] = useState(false);
  const [suggestions, setSuggestions] = useState<MergeSplitSuggestion[] | null>(null);
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);

  // Draft state
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'done'),
    [tasks],
  );

  const toggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleAnalyzeOptimize = async () => {
    if (activeTasks.length === 0) return;
    setError('');
    setNotice('');
    setAnalyzingOptimize(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('draft-and-optimize', {
        body: {
          action: 'suggest_merge_split',
          tasks: activeTasks.map((t) => ({
            id: t.id,
            document_id: t.document_id,
            department_id: t.department_id,
            department_name: t.department_name,
            task_description: t.task_description,
            deliverable: t.deliverable,
            due_date: t.due_date,
            status: t.status,
            kpi_progress: t.kpi_progress,
            kpi_quantity: t.kpi_quantity,
            kpi_quality: t.kpi_quality,
            document_title: t.documents?.title ?? '',
          })),
        },
      });
      if (fnErr || data?.error) {
        throw new Error(data?.error || (await extractFnError(fnErr, 'Phân tích gộp/tách thất bại.')));
      }
      setSuggestions((data?.suggestions as MergeSplitSuggestion[]) ?? []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAnalyzingOptimize(false);
    }
  };

  const handleApplySuggestion = async (idx: number, sug: MergeSplitSuggestion) => {
    setError('');
    setNotice('');
    setApplyingIdx(idx);
    try {
      const mappedTasks: MergeSplitResultTask[] = sug.resulting_tasks.map((rt) => {
        const matchedDept = departments.find(
          (d) => d.name.toLowerCase() === rt.department_name.toLowerCase(),
        );
        return {
          department_id: matchedDept?.id ?? null,
          department_name: rt.department_name,
          task_description: rt.task_description,
          deliverable: rt.deliverable,
          due_date: rt.due_date || null,
        };
      });
      await onApplyMergeSplit(sug.source_task_ids, mappedTasks);
      setSuggestions((prev) => (prev ? prev.filter((_, i) => i !== idx) : null));
      setNotice(`Đã áp dụng đề xuất "${sug.title}" vào danh sách nhiệm vụ.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setApplyingIdx(null);
    }
  };

  const handleGenerateDraft = async () => {
    const chosen = tasks.filter((t) => selectedTaskIds.includes(t.id));
    if (chosen.length === 0) {
      setError('Vui lòng chọn ít nhất 1 nhiệm vụ để soạn thảo văn bản / báo cáo.');
      return;
    }
    setError('');
    setNotice('');
    setDrafting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('draft-and-optimize', {
        body: {
          action: 'draft_document',
          docType,
          unitName: unitName.trim(),
          notes: notes.trim(),
          tasks: chosen.map((t) => ({
            id: t.id,
            document_id: t.document_id,
            department_id: t.department_id,
            department_name: t.department_name,
            task_description: t.task_description,
            deliverable: t.deliverable,
            due_date: t.due_date,
            status: t.status,
            kpi_progress: t.kpi_progress,
            kpi_quantity: t.kpi_quantity,
            kpi_quality: t.kpi_quality,
            document_title: t.documents?.title ?? '',
          })),
        },
      });
      if (fnErr || data?.error) {
        throw new Error(data?.error || (await extractFnError(fnErr, 'Soạn thảo văn bản thất bại.')));
      }
      setDraft(data.draft as GeneratedDraft);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDrafting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Phần 1: Gợi ý Gộp / Tách để giảm trùng lặp */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitMerge className="w-5 h-5 text-indigo-700 shrink-0" />
            <div>
              <h2 className="font-bold text-slate-900">Tối ưu Thực thi: Gợi ý Gộp / Tách Nhiệm vụ</h2>
              <p className="text-xs text-slate-500">
                AI rà soát {activeTasks.length} nhiệm vụ đang mở để phát hiện trùng lặp, đề xuất gộp chung hoặc tách nhỏ cho khoa học.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={analyzingOptimize || activeTasks.length === 0}
            onClick={handleAnalyzeOptimize}
            className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
          >
            {analyzingOptimize ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {analyzingOptimize ? 'Đang rà soát...' : 'Phân tích Gộp / Tách (AI)'}
          </button>
        </div>

        {suggestions !== null && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {suggestions.length === 0 ? (
              <p className="text-sm text-emerald-700 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                Các nhiệm vụ hiện tại đã gọn gàng, chưa phát hiện nhiệm vụ trùng lặp cần gộp hoặc tách.
              </p>
            ) : (
              suggestions.map((sug, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-3">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                          sug.type === 'merge'
                            ? 'bg-indigo-100 text-indigo-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {sug.type === 'merge' ? (
                          <><GitMerge className="w-3.5 h-3.5" /> Đề xuất GỘP ({sug.source_task_ids.length} việc)</>
                        ) : (
                          <><Scissors className="w-3.5 h-3.5" /> Đề xuất TÁCH ({sug.resulting_tasks.length} bước)</>
                        )}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm">{sug.title}</h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTaskIds(sug.source_task_ids);
                          setNotes(`Thực hiện theo phương án ${sug.type === 'merge' ? 'gộp' : 'tách'}: ${sug.title}. ${sug.reason}`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-indigo-300 text-indigo-800 text-xs font-semibold hover:bg-indigo-50"
                      >
                        Chọn để soạn văn bản
                      </button>
                      {canApplyMergeSplit && (
                        <button
                          type="button"
                          disabled={applyingIdx === idx}
                          onClick={() => handleApplySuggestion(idx, sug)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                        >
                          {applyingIdx === idx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          Áp dụng vào danh sách
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">{sug.reason}</p>

                  <div className="space-y-1.5">
                    {sug.resulting_tasks.map((rt, rIdx) => (
                      <div key={rIdx} className="bg-white p-2.5 rounded-lg border border-indigo-100 text-xs space-y-0.5">
                        <div className="font-semibold text-blue-900">
                          {rt.department_name} {rt.due_date ? `• Hạn: ${rt.due_date}` : ''}
                        </div>
                        <div className="text-slate-800">{rt.task_description}</div>
                        {rt.deliverable && <div className="text-slate-500">Sản phẩm: {rt.deliverable}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Phần 2: Soạn thảo văn bản thực hiện & Báo cáo */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FilePenLine className="w-5 h-5 text-blue-800" />
          <div>
            <h2 className="font-bold text-slate-900">Soạn thảo Văn bản Thực hiện & Báo cáo Kết quả</h2>
            <p className="text-xs text-slate-500">
              Chọn 1 hoặc nhiều nhiệm vụ bên dưới để AI soạn sẵn Kế hoạch, Công văn triển khai hoặc Báo cáo chuẩn thể thức.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tên đơn vị ban hành</label>
            <input
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Loại văn bản cần soạn</label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as DraftDocType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
            >
              <option value="ke_hoach">Kế hoạch thực hiện</option>
              <option value="cong_van">Công văn triển khai / Chỉ đạo</option>
              <option value="bao_cao">Báo cáo kết quả thực hiện</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-600">
            Chọn nhiệm vụ đưa vào văn bản ({selectedTaskIds.length} đã chọn)
          </label>
          <div className="max-h-56 overflow-y-auto space-y-1.5 border border-slate-200 rounded-xl p-2.5 bg-slate-50">
            {tasks.length === 0 ? (
              <p className="text-xs text-slate-500 p-2 text-center">Chưa có nhiệm vụ nào.</p>
            ) : (
              tasks.map((t) => {
                const checked = selectedTaskIds.includes(t.id);
                return (
                  <label
                    key={t.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition text-xs ${
                      checked ? 'bg-blue-50 border-blue-300' : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectTask(t.id)}
                      className="mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        [{t.department_name}] {t.task_description}
                      </div>
                      <div className="text-slate-500">
                        Văn bản gốc: {t.documents?.title || '—'} • Trạng thái:{' '}
                        {t.status === 'done' ? 'Đã xong' : t.status === 'in_progress' ? 'Đang tiến hành' : 'Sắp tiến hành'}
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Số liệu thực tế / Ghi chú bổ sung cho AI (nếu có)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Đã hoàn thành 100% chỉ tiêu, tổ chức vào sáng thứ 7, đề xuất khen thưởng 3 cá nhân..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={drafting || selectedTaskIds.length === 0}
            onClick={handleGenerateDraft}
            className="px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            {drafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {drafting ? 'AI đang soạn thảo...' : 'AI Soạn thảo Văn bản'}
          </button>
        </div>
      </div>

      {/* Phần 3: Bản thảo & Xuất Word / In PDF */}
      {draft && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900">Bản thảo Văn bản (Chỉnh sửa trực tiếp trước khi xuất)</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadDraftAsWord(unitName, draft)}
                className="px-3.5 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Tải file Word (.doc)
              </button>
              <button
                type="button"
                onClick={() => printDraftAsPdf(unitName, draft)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> In / Lưu PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Số / Ký hiệu</label>
              <input
                value={draft.symbol}
                onChange={(e) => setDraft({ ...draft, symbol: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tên loại văn bản</label>
              <input
                value={draft.doc_type_label}
                onChange={(e) => setDraft({ ...draft, doc_type_label: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Trích yếu nội dung</label>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div className="space-y-3">
            {draft.body_sections.map((sec, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <input
                  value={sec.heading}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      body_sections: draft.body_sections.map((s, i) =>
                        i === idx ? { ...s, heading: e.target.value } : s,
                      ),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold"
                />
                <textarea
                  rows={4}
                  value={sec.content}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      body_sections: draft.body_sections.map((s, i) =>
                        i === idx ? { ...s, content: e.target.value } : s,
                      ),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm leading-relaxed"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
