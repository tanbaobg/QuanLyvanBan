import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  RefreshCw,
  Save,
  Users,
} from 'lucide-react';
import { normalizeClassName } from './normalizeClassName';
import { TeacherClassesState } from './useTeacherClasses';

interface TeacherClassesPanelProps {
  state: TeacherClassesState;
  onRequestDriveConsent: () => Promise<void>;
}

export const TeacherClassesPanel: React.FC<TeacherClassesPanelProps> = ({
  state,
  onRequestDriveConsent,
}) => {
  const [newClassName, setNewClassName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingFolder, setEditingFolder] = useState<string | null>(null);
  const [studentsText, setStudentsText] = useState('');
  const [busyFolder, setBusyFolder] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const preview = normalizeClassName(newClassName);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;
    setNotice('');
    setCreating(true);
    try {
      const cls = await state.createClass(newClassName);
      setNewClassName('');
      setNotice(`Đã sẵn sàng thư mục LopDay/${cls.folderName} và file DS-${cls.folderName}.`);
    } catch {
      // lỗi đã hiển thị qua state.error
    } finally {
      setCreating(false);
    }
  };

  const handleOpenStudents = async (folderName: string) => {
    if (editingFolder === folderName) {
      setEditingFolder(null);
      return;
    }
    setNotice('');
    setBusyFolder(folderName);
    try {
      const names = await state.getStudents(folderName);
      setStudentsText(names.join('\n'));
      setEditingFolder(folderName);
    } catch {
      // lỗi đã hiển thị
    } finally {
      setBusyFolder(null);
    }
  };

  const handleSaveStudents = async (folderName: string) => {
    setBusyFolder(folderName);
    try {
      const names = studentsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const count = await state.saveStudents(folderName, names);
      setNotice(`Đã lưu ${count} học sinh vào DS-${folderName} (Google Sheets).`);
      setEditingFolder(null);
    } catch {
      // lỗi đã hiển thị
    } finally {
      setBusyFolder(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <HardDrive className="w-5 h-5 text-pink-700" />
          <div>
            <h3 className="font-bold text-slate-900">Lớp dạy của tôi</h3>
            <p className="text-xs text-slate-500">
              Lưu trên Google Drive của bạn: <code>myApp\QuanLyVanBan\LopDay\{'{TenLop}'}</code>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={state.refresh}
          disabled={state.loading}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-1 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${state.loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      {state.needDriveConsent && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>App cần quyền truy cập Google Drive của bạn để tạo thư mục lớp.</span>
          <button
            type="button"
            onClick={onRequestDriveConsent}
            className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
          >
            Cấp quyền Google Drive
          </button>
        </div>
      )}

      {state.error && !state.needDriveConsent && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{state.error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleCreate} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <label className="block text-xs font-semibold text-slate-700">Thêm lớp dạy</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            placeholder="VD: Lớp chồi 1"
            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          />
          <button
            type="submit"
            disabled={!preview || creating || state.needDriveConsent}
            className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderPlus className="w-4 h-4" />}
            Tạo / Dùng thư mục lớp
          </button>
        </div>
        {preview && (
          <p className="text-[11px] text-slate-500">
            Tên thư mục sẽ là: <code className="font-semibold text-slate-800">{preview}</code> — file danh sách:{' '}
            <code className="font-semibold text-slate-800">DS-{preview}</code>
          </p>
        )}
      </form>

      {state.loading && state.classes.length === 0 ? (
        <p className="text-sm text-slate-500">Đang đọc thư mục LopDay trên Google Drive...</p>
      ) : state.classes.length === 0 ? (
        <p className="text-sm text-slate-500">Chưa có lớp nào. Hãy thêm lớp dạy ở trên.</p>
      ) : (
        <div className="space-y-2">
          {state.classes.map((cls) => (
            <div key={cls.folderName} className="p-3 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-pink-600" />
                  <span className="font-semibold text-slate-900 text-sm">{cls.folderName}</span>
                </div>
                <div className="flex items-center gap-2">
                  {cls.sheetUrl && (
                    <a
                      href={cls.sheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-1 hover:bg-emerald-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Mở DS-{cls.folderName}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenStudents(cls.folderName)}
                    disabled={busyFolder === cls.folderName}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1 hover:bg-slate-200 disabled:opacity-50"
                  >
                    {busyFolder === cls.folderName ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Users className="w-3.5 h-3.5" />
                    )}
                    {editingFolder === cls.folderName ? 'Đóng' : 'Sửa danh sách'}
                  </button>
                </div>
              </div>

              {editingFolder === cls.folderName && (
                <div className="space-y-2">
                  <textarea
                    rows={8}
                    value={studentsText}
                    onChange={(e) => setStudentsText(e.target.value)}
                    placeholder={'Mỗi dòng 1 học sinh\nNguyễn Minh An\nTrần Bảo Ngọc'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveStudents(cls.folderName)}
                      disabled={busyFolder === cls.folderName}
                      className="px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" /> Lưu vào DS-{cls.folderName}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
