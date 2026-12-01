import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListChecks,
  PackageCheck,
  PlayCircle,
  Search,
} from 'lucide-react';
import type { Department } from '../departments';
import { TaskItem, TaskKpiUpdate, TaskStatus } from './types';

interface TasksHomeViewProps {
  tasks: TaskItem[];
  departments: Department[];
  loading: boolean;
  userId?: string;
  onUpdateStatus: (taskId: string, status: TaskStatus, userId?: string) => Promise<void>;
  onUpdateKpi: (taskId: string, kpi: TaskKpiUpdate, userId?: string) => Promise<void>;
}

const STATUS_TABS: Array<{ key: 'all' | TaskStatus; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'upcoming', label: 'Sắp tiến hành' },
  { key: 'in_progress', label: 'Đang tiến hành' },
  { key: 'done', label: 'Đã xong' },
];

export const TasksHomeView: React.FC<TasksHomeViewProps> = ({
  tasks,
  departments,
  loading,
  userId,
  onUpdateStatus,
  onUpdateKpi,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [editingKpiId, setEditingKpiId] = useState<string | null>(null);
  const [kpiForm, setKpiForm] = useState<TaskKpiUpdate>({
    kpi_progress: 0,
    kpi_quantity: '',
    kpi_quality: '',
  });

  const counts = useMemo(() => {
    return {
      all: tasks.length,
      upcoming: tasks.filter((t) => t.status === 'upcoming').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (deptFilter !== 'all' && t.department_name !== deptFilter) return false;
      if (!q) return true;
      return (
        t.task_description.toLowerCase().includes(q) ||
        t.deliverable.toLowerCase().includes(q) ||
        t.department_name.toLowerCase().includes(q) ||
        (t.documents?.title?.toLowerCase().includes(q) ?? false) ||
        (t.documents?.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [tasks, statusFilter, deptFilter, query]);

  const startEditKpi = (task: TaskItem) => {
    setEditingKpiId(task.id);
    setKpiForm({
      kpi_progress: task.kpi_progress ?? 0,
      kpi_quantity: task.kpi_quantity ?? '',
      kpi_quality: task.kpi_quality ?? '',
    });
  };

  const handleSaveKpi = async (taskId: string) => {
    await onUpdateKpi(taskId, kpiForm, userId);
    setEditingKpiId(null);
  };

  return (
    <div className="space-y-4">
      {/* Thống kê nhanh */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`p-3.5 rounded-2xl border text-left transition ${
            statusFilter === 'all' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs opacity-80">Tổng nhiệm vụ</div>
          <div className="text-2xl font-bold mt-0.5">{counts.all}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('upcoming')}
          className={`p-3.5 rounded-2xl border text-left transition ${
            statusFilter === 'upcoming'
              ? 'bg-amber-500 text-white border-amber-500'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs opacity-80 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Sắp tiến hành
          </div>
          <div className="text-2xl font-bold mt-0.5">{counts.upcoming}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('in_progress')}
          className={`p-3.5 rounded-2xl border text-left transition ${
            statusFilter === 'in_progress'
              ? 'bg-sky-600 text-white border-sky-600'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs opacity-80 flex items-center gap-1">
            <PlayCircle className="w-3.5 h-3.5" /> Đang tiến hành
          </div>
          <div className="text-2xl font-bold mt-0.5">{counts.in_progress}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('done')}
          className={`p-3.5 rounded-2xl border text-left transition ${
            statusFilter === 'done'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-xs opacity-80 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Đã xong
          </div>
          <div className="text-2xl font-bold mt-0.5">{counts.done}</div>
        </button>
      </div>

      {/* Bộ lọc trạng thái, bộ phận, tìm kiếm */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label} ({counts[tab.key]})
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nhiệm vụ, sản phẩm, tên văn bản, từ khóa..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="sm:w-56 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="all">Tất cả bộ phận</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Danh sách nhiệm vụ */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Đang tải danh sách nhiệm vụ...
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <ListChecks className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm text-slate-500">Không có nhiệm vụ nào trong mục này.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const progress = task.kpi_progress ?? 0;
            return (
              <div
                key={task.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs hover:border-blue-300 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-xs font-bold">
                        {task.department_name}
                      </span>
                      {task.due_date && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          Hạn: {new Date(task.due_date).toLocaleDateString('vi-VN')}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-slate-900 text-base leading-snug">
                      {task.task_description}
                    </h3>
                  </div>

                  <select
                    value={task.status}
                    onChange={(e) => onUpdateStatus(task.id, e.target.value as TaskStatus, userId)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border outline-none shrink-0 ${
                      task.status === 'done'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : task.status === 'in_progress'
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    <option value="upcoming">Sắp tiến hành</option>
                    <option value="in_progress">Đang tiến hành</option>
                    <option value="done">Đã xong</option>
                  </select>
                </div>

                {task.deliverable && (
                  <div className="flex items-start gap-1.5 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                    <PackageCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Sản phẩm:</strong> {task.deliverable}
                    </span>
                  </div>
                )}

                {/* 3 chỉ số KPI: Tiến độ, Số lượng, Chất lượng */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-blue-700" />
                      KPI Triển khai & Báo cáo
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        editingKpiId === task.id ? setEditingKpiId(null) : startEditKpi(task)
                      }
                      className="text-blue-700 font-semibold hover:underline"
                    >
                      {editingKpiId === task.id ? 'Đóng' : 'Cập nhật KPI'}
                    </button>
                  </div>

                  {editingKpiId === task.id ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Tiến độ (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={kpiForm.kpi_progress}
                          onChange={(e) =>
                            setKpiForm({ ...kpiForm, kpi_progress: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Số lượng</label>
                        <input
                          value={kpiForm.kpi_quantity}
                          onChange={(e) => setKpiForm({ ...kpiForm, kpi_quantity: e.target.value })}
                          placeholder="VD: 12/12 lớp"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">Chất lượng</label>
                        <input
                          value={kpiForm.kpi_quality}
                          onChange={(e) => setKpiForm({ ...kpiForm, kpi_quality: e.target.value })}
                          placeholder="VD: Đạt chuẩn / Tốt"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={() => handleSaveKpi(task.id)}
                          className="w-full py-1.5 px-3 rounded-lg bg-blue-900 text-white text-xs font-semibold hover:bg-blue-800"
                        >
                          Lưu KPI
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="space-y-1">
                        <div className="flex justify-between text-slate-600">
                          <span>Tiến độ</span>
                          <span className="font-bold text-slate-900">{progress}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              progress >= 100
                                ? 'bg-emerald-600'
                                : progress >= 50
                                ? 'bg-sky-600'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-slate-600">
                        <span className="text-slate-500">Số lượng: </span>
                        <strong className="text-slate-900">{task.kpi_quantity || 'Chưa cập nhật'}</strong>
                      </div>
                      <div className="text-slate-600">
                        <span className="text-slate-500">Chất lượng: </span>
                        <strong className="text-slate-900">{task.kpi_quality || 'Chưa đánh giá'}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {task.documents && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs text-slate-500 flex-wrap">
                    <span>
                      Văn bản: <strong className="text-slate-700">{task.documents.title}</strong>
                    </span>
                    {task.documents.drive_web_view_link && (
                      <a
                        href={task.documents.drive_web_view_link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 hover:underline font-medium inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Mở file gốc
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
