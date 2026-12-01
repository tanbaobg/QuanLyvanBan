import React, { useState } from 'react';
import { Building2, Edit2, Plus, Trash2, Check, X, Sparkles, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Department, DepartmentInput } from './types';

interface DepartmentsManagerProps {
  departments: Department[];
  canEdit: boolean;
  onAdd: (input: DepartmentInput) => Promise<void>;
  onUpdate: (id: string, input: DepartmentInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

interface SuggestedDept {
  name: string;
  description: string;
}

export const DepartmentsManager: React.FC<DepartmentsManagerProps> = ({
  departments,
  canEdit,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [headEmail, setHeadEmail] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<DepartmentInput>({ name: '', description: '', head_email: '' });
  const [error, setError] = useState('');

  // AI Suggestion state
  const [showSuggestBox, setShowSuggestBox] = useState(false);
  const [level, setLevel] = useState('');
  const [unitDescription, setUnitDescription] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedDept[]>([]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await onAdd({ name, description, head_email: headEmail });
      setName('');
      setDescription('');
      setHeadEmail('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setError('');
    try {
      await onUpdate(id, editData);
      setEditingId(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleGetSuggestions = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuggesting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('suggest-departments', {
        body: { level: level.trim(), unitDescription: unitDescription.trim() },
      });
      if (fnErr || data?.error) {
        let detail = data?.error || fnErr?.message || 'Không thể lấy gợi ý từ AI.';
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
      setSuggestions((data?.suggestions as SuggestedDept[]) ?? []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSuggesting(false);
    }
  };

  const handleAcceptSuggestion = async (idx: number) => {
    const item = suggestions[idx];
    if (!item) return;
    setError('');
    try {
      await onAdd({ name: item.name, description: item.description });
      setSuggestions((prev) => prev.filter((_, i) => i !== idx));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAcceptAllSuggestions = async () => {
    setError('');
    const remaining: SuggestedDept[] = [];
    for (const item of suggestions) {
      try {
        await onAdd({ name: item.name, description: item.description });
      } catch {
        remaining.push(item);
      }
    }
    setSuggestions(remaining);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-800 shrink-0" />
            <div>
              <h2 className="font-bold text-slate-900">Danh mục Bộ phận & Vai trò chức năng</h2>
              <p className="text-xs text-slate-500">
                AI sẽ dựa vào mô tả vai trò ở đây để đề xuất đúng bộ phận thực hiện khi bạn tải văn bản lên.
              </p>
            </div>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowSuggestBox((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Sparkles className="w-4 h-4" />
              {showSuggestBox ? 'Đóng gợi ý AI' : 'Gợi ý bộ phận (Tham khảo AI)'}
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>
        )}

        {/* Khung gợi ý AI cho quản trị tham khảo */}
        {canEdit && showSuggestBox && (
          <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-4">
            <form onSubmit={handleGetSuggestions} className="space-y-3">
              <div className="text-sm font-semibold text-indigo-950">
                Nhập thông tin đơn vị để AI gợi ý cơ cấu bộ phận tham khảo
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  placeholder="Cấp độ quản lý (VD: Trường THPT, Phòng GD, Công ty...)"
                  className="px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm"
                />
                <input
                  type="text"
                  required
                  value={unitDescription}
                  onChange={(e) => setUnitDescription(e.target.value)}
                  placeholder="Mô tả sơ bộ đơn vị (quy mô, đặc thù hoạt động...)"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={suggesting}
                  className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {suggesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {suggesting ? 'Đang tạo gợi ý...' : 'Lấy gợi ý tham khảo'}
                </button>
              </div>
            </form>

            {suggestions.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-indigo-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-900">
                    Đề xuất tham khảo ({suggestions.length} bộ phận) — bạn có thể sửa trước khi thêm:
                  </span>
                  <button
                    type="button"
                    onClick={handleAcceptAllSuggestions}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    + Thêm tất cả
                  </button>
                </div>
                {suggestions.map((s, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-white border border-indigo-100 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={s.name}
                        onChange={(e) =>
                          setSuggestions((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                          )
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() => handleAcceptSuggestion(idx)}
                        className="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold shrink-0"
                      >
                        + Thêm
                      </button>
                    </div>
                    <input
                      value={s.description}
                      onChange={(e) =>
                        setSuggestions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item)),
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Form thêm thủ công */}
        {canEdit && (
          <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên bộ phận (VD: Tổ Tin học)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <input
              type="email"
              value={headEmail}
              onChange={(e) => setHeadEmail(e.target.value)}
              placeholder="Email phụ trách (tuỳ chọn)"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
            <div className="md:col-span-3 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả vai trò, nhiệm vụ chính của bộ phận để AI phân công chính xác..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" /> Thêm bộ phận
              </button>
            </div>
          </form>
        )}

        {/* Danh sách bộ phận hiện có */}
        {departments.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
            Chưa có bộ phận nào được thiết lập. {canEdit ? 'Hãy thêm mới ở trên hoặc bấm "Gợi ý bộ phận (Tham khảo AI)".' : ''}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {departments.map((dept) => (
              <div key={dept.id} className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition bg-white">
                {editingId === dept.id ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        value={editData.name}
                        onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
                      />
                      <input
                        value={editData.head_email ?? ''}
                        onChange={(e) => setEditData({ ...editData, head_email: e.target.value })}
                        placeholder="Email phụ trách"
                        className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={editData.description}
                      onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(dept.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Lưu
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">{dept.name}</span>
                        {dept.head_email && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {dept.head_email}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">{dept.description}</p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(dept.id);
                            setEditData({
                              name: dept.name,
                              description: dept.description,
                              head_email: dept.head_email ?? '',
                            });
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50"
                          title="Sửa"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xóa bộ phận "${dept.name}"?`)) {
                              onDelete(dept.id);
                            }
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
