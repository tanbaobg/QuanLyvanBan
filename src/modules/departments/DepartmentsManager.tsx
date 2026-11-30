import React, { useState } from 'react';
import { Building2, Edit2, Plus, Trash2, Check, X } from 'lucide-react';
import { Department, DepartmentInput } from './types';

interface DepartmentsManagerProps {
  departments: Department[];
  canEdit: boolean;
  onAdd: (input: DepartmentInput) => Promise<void>;
  onUpdate: (id: string, input: DepartmentInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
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

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-blue-800" />
          <div>
            <h2 className="font-bold text-slate-900">Danh mục Bộ phận & Vai trò chức năng</h2>
            <p className="text-xs text-slate-500">
              AI sẽ dựa vào mô tả vai trò ở đây để đề xuất đúng bộ phận thực hiện khi bạn tải văn bản lên.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>
        )}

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
      </div>
    </div>
  );
};
