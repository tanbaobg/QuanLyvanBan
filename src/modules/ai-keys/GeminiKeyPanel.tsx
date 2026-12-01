import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, Plus, Power, Trash2, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface MaskedKeyRow {
  id: string;
  label: string;
  maskedKey: string;
  is_active: boolean;
  created_at: string;
}

export const GeminiKeyPanel: React.FC = () => {
  const [keys, setKeys] = useState<MaskedKeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [openModal, setOpenModal] = useState(false);
  const [keysText, setKeysText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadKeys = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('manage-gemini-keys', {
        body: { action: 'list' },
      });
      if (fnErr || data?.error) {
        let detail = data?.error || fnErr?.message || 'Không tải được danh sách API Key.';
        if (fnErr && 'context' in fnErr && fnErr.context instanceof Response) {
          try {
            const errJson = await fnErr.context.json();
            if (errJson?.error) detail = errJson.error;
          } catch {
            // ignore
          }
        }
        throw new Error(detail);
      }
      setKeys((data?.keys as MaskedKeyRow[]) ?? []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('manage-gemini-keys', {
        body: { action: 'add_bulk', keysText },
      });
      if (fnErr || data?.error) {
        let detail = data?.error || fnErr?.message || 'Nạp API Key thất bại.';
        if (fnErr && 'context' in fnErr && fnErr.context instanceof Response) {
          try {
            const errJson = await fnErr.context.json();
            if (errJson?.error) detail = errJson.error;
          } catch {
            // ignore
          }
        }
        throw new Error(detail);
      }
      setNotice(`Đã nạp thành công ${data.addedCount} Gemini API Key!`);
      setKeysText('');
      await loadKeys();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id: string, current: boolean) => {
    setError('');
    const { data, error: fnErr } = await supabase.functions.invoke('manage-gemini-keys', {
      body: { action: 'toggle', id, isActive: !current },
    });
    if (fnErr || data?.error) {
      setError(data?.error || fnErr?.message || 'Cập nhật trạng thái thất bại.');
      return;
    }
    await loadKeys();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Xóa API Key này khỏi hệ thống?')) return;
    setError('');
    const { data, error: fnErr } = await supabase.functions.invoke('manage-gemini-keys', {
      body: { action: 'delete', id },
    });
    if (fnErr || data?.error) {
      setError(data?.error || fnErr?.message || 'Xóa thất bại.');
      return;
    }
    await loadKeys();
  };

  const activeCount = keys.filter((k) => k.is_active).length;

  return (
    <>
      {/* Thẻ gọn 1 dòng trong trang Cài đặt */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Kho Gemini API Key ({loading ? '...' : `${activeCount}/${keys.length} đang bật`})
            </h3>
            <p className="text-xs text-slate-500">
              Nạp nhiều API Key để tự động xoay vòng khi hết quota miễn phí.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpenModal(true)}
          className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
        >
          <KeyRound className="w-4 h-4" /> Nạp & Quản lý API
        </button>
      </div>

      {/* Cửa sổ Modal duy nhất chứa ô nạp và danh sách API */}
      {openModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-indigo-700" />
                <h3 className="font-bold text-slate-900">Quản lý Danh sách Gemini API Key</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}
              {notice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              <form onSubmit={handleAddBulk} className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <label className="block text-xs font-semibold text-indigo-950">
                  Dán danh sách Gemini API Key (mỗi dòng 1 key, hoặc cách nhau dấu phẩy):
                </label>
                <textarea
                  rows={3}
                  required
                  value={keysText}
                  onChange={(e) => setKeysText(e.target.value)}
                  placeholder={'AIzaSyA...\nAIzaSyB...'}
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-mono"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {submitting ? 'Đang nạp...' : 'Lưu danh sách API'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  Danh sách Key hiện có ({keys.length})
                </div>
                {loading ? (
                  <p className="text-xs text-slate-500 py-2">Đang tải...</p>
                ) : keys.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Chưa có API Key nào được nạp trong DB.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-60 overflow-y-auto">
                    {keys.map((k) => (
                      <div key={k.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-mono font-semibold text-slate-900">{k.maskedKey}</div>
                          <div className="text-[11px] text-slate-500">
                            {k.label} • {k.is_active ? 'Đang bật' : 'Đang tắt'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggle(k.id, k.is_active)}
                            className={`p-1.5 rounded-lg ${
                              k.is_active
                                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                : 'text-slate-400 bg-slate-100 hover:bg-slate-200'
                            }`}
                            title={k.is_active ? 'Tạm tắt' : 'Bật lại'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(k.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa key"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
