import React, { useEffect, useMemo, useState } from 'react';
import {
  Baby,
  Calculator,
  FolderOpen,
  FileSpreadsheet,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { exportMonthlyFeeExcel } from './excelExport';
import { calculateStudentFee, parseAbsenceDeduction } from './feeCalculator';
import { ClassFeeConfig, FeeBillingMode, FeeItem, StudentFeeRow } from './types';

const STORAGE_KEY = 'vanban_bagia_preschool_tien_thang_v1';

const DEFAULT_CONFIG: ClassFeeConfig = {
  className: 'Lớp Mầm 1',
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  totalClassDays: 22,
  roundStep: 1000,
  feeItems: [
    {
      id: 'tien_an',
      name: 'Tiền ăn',
      amount: 25000,
      billingMode: 'per_day',
      absenceDeductionRule: '100%',
    },
    {
      id: 'ban_tru',
      name: 'Phục vụ bán trú',
      amount: 200000,
      billingMode: 'monthly',
      absenceDeductionRule: '0%',
    },
  ],
};

function formatVnd(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function parseMoneyInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatDeductionInput(raw: string): string {
  if (raw.includes('%')) return raw;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw.trim() === '' ? '' : '0';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function normalizeLoadedConfig(raw: ClassFeeConfig): ClassFeeConfig {
  return {
    ...raw,
    feeItems: (raw.feeItems ?? []).map((item) => ({
      ...item,
      absenceDeductionRule:
        item.absenceDeductionRule ??
        `${Math.round((item.absenceDeductionRate ?? 0) * 100)}%`,
    })),
  };
}

interface PreschoolViewProps {
  /** Danh sách lớp dạy (tên thư mục đã chuẩn hoá) để nạp danh sách học sinh */
  classOptions?: Array<{ folderName: string }>;
  /** Đọc danh sách học sinh từ file DS-{TenLop} */
  onLoadClassStudents?: (folderName: string) => Promise<string[]>;
  /** Nội dung menu con "Lớp dạy" do pwa-shell cung cấp */
  renderClassesManager?: () => React.ReactNode;
}

export const PreschoolView: React.FC<PreschoolViewProps> = ({
  classOptions,
  onLoadClassStudents,
  renderClassesManager,
}) => {
  const [subMenu, setSubMenu] = useState<'tien_thang' | 'lop_day'>('tien_thang');
  const [selectedClass, setSelectedClass] = useState('');
  const [loadingClass, setLoadingClass] = useState(false);
  const [classMsg, setClassMsg] = useState('');
  const [config, setConfig] = useState<ClassFeeConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.config) return normalizeLoadedConfig(parsed.config as ClassFeeConfig);
      }
    } catch {
      // ignore
    }
    return DEFAULT_CONFIG;
  });

  const [students, setStudents] = useState<StudentFeeRow[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.students)) return parsed.students as StudentFeeRow[];
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'hs_1',
        studentName: 'Nguyễn Minh An',
        attendedDays: 22,
        participations: { tien_an: true, ban_tru: true },
      },
    ];
  });

  const [bulkNames, setBulkNames] = useState('');
  const [showBulkBox, setShowBulkBox] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ config, students }));
    } catch {
      // ignore storage quota errors
    }
  }, [config, students]);

  const computedRows = useMemo(
    () =>
      students.map((st) => ({
        student: st,
        result: calculateStudentFee(config, st),
      })),
    [config, students],
  );

  const summary = useMemo(() => {
    let totalExact = 0;
    let totalPayable = 0;
    for (const r of computedRows) {
      totalExact += r.result.exactTotal;
      totalPayable += r.result.payableTotal;
    }
    return { totalExact, totalPayable };
  }, [computedRows]);

  const handleAddFeeItem = () => {
    const newId = `khoan_${Date.now()}`;
    const newItem: FeeItem = {
      id: newId,
      name: 'Khoản thu mới',
      amount: 0,
      billingMode: 'per_day',
      absenceDeductionRule: '100%',
    };
    setConfig((prev) => ({ ...prev, feeItems: [...prev.feeItems, newItem] }));
    setStudents((prev) =>
      prev.map((s) => ({
        ...s,
        participations: { ...s.participations, [newId]: true },
      })),
    );
  };

  const handleUpdateFeeItem = (id: string, patch: Partial<FeeItem>) => {
    setConfig((prev) => ({
      ...prev,
      feeItems: prev.feeItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleRemoveFeeItem = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      feeItems: prev.feeItems.filter((item) => item.id !== id),
    }));
  };

  const handleAddStudent = () => {
    const participations: Record<string, boolean> = {};
    for (const item of config.feeItems) participations[item.id] = true;
    setStudents((prev) => [
      ...prev,
      {
        id: `hs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentName: `Học sinh ${prev.length + 1}`,
        attendedDays: config.totalClassDays,
        participations,
      },
    ]);
  };

  const handleImportBulkStudents = () => {
    const names = bulkNames
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const participations: Record<string, boolean> = {};
    for (const item of config.feeItems) participations[item.id] = true;

    const newRows: StudentFeeRow[] = names.map((name, i) => ({
      id: `hs_${Date.now()}_${i}`,
      studentName: name,
      attendedDays: config.totalClassDays,
      participations: { ...participations },
    }));
    setStudents((prev) => [...prev, ...newRows]);
    setBulkNames('');
    setShowBulkBox(false);
  };

  const handleUpdateStudent = (id: string, patch: Partial<StudentFeeRow>) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleToggleParticipation = (studentId: string, feeId: string) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        const curr = s.participations[feeId] ?? true;
        return {
          ...s,
          participations: { ...s.participations, [feeId]: !curr },
        };
      }),
    );
  };

  const handleRemoveStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  };

  const handleLoadClassStudents = async () => {
    if (!onLoadClassStudents || !selectedClass) return;
    setLoadingClass(true);
    setClassMsg('');
    try {
      const names = await onLoadClassStudents(selectedClass);
      const participations: Record<string, boolean> = {};
      for (const item of config.feeItems) participations[item.id] = true;
      setStudents(
        names.map((name, i) => ({
          id: `hs_${Date.now()}_${i}`,
          studentName: name,
          attendedDays: config.totalClassDays,
          participations: { ...participations },
        })),
      );
      setConfig((prev) => ({ ...prev, className: selectedClass }));
      setClassMsg(`Đã nạp ${names.length} học sinh từ DS-${selectedClass}.`);
    } catch (err) {
      setClassMsg((err as Error).message);
    } finally {
      setLoadingClass(false);
    }
  };

  const sheetNamePreview = `Thang${config.month}`;

  return (
    <div className="space-y-4">
      {/* Thanh menu phụ của phân hệ Mầm non */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 pr-3 sm:border-r border-slate-200">
            <div className="w-8 h-8 rounded-lg bg-pink-100 text-pink-700 flex items-center justify-center">
              <Baby className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900 text-sm">Mầm non</span>
          </div>

          <nav className="flex items-center gap-1.5" aria-label="Menu phụ Mầm non">
            <button
              type="button"
              onClick={() => setSubMenu('tien_thang')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                subMenu === 'tien_thang'
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" /> Tiền tháng
            </button>
            {renderClassesManager && (
              <button
                type="button"
                onClick={() => setSubMenu('lop_day')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  subMenu === 'lop_day'
                    ? 'bg-pink-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" /> Lớp dạy
              </button>
            )}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => exportMonthlyFeeExcel(config, students)}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
        >
          <FileSpreadsheet className="w-4 h-4" /> Xuất Excel (Sheet: {sheetNamePreview})
        </button>
      </div>

      {/* Nội dung menu con: Lớp dạy */}
      {subMenu === 'lop_day' && renderClassesManager?.()}

      {/* Nội dung menu con: Tiền tháng */}
      {subMenu === 'tien_thang' && (
        <>
          {/* 1. PHẦN CHUNG CẢ LỚP */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                1. Phần chung cả lớp (Tháng, Ngày học, Đơn giá & Mức trừ khi nghỉ)
              </h3>
              <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                Tên sheet Excel: <code>{sheetNamePreview}</code>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên lớp</label>
                <input
                  value={config.className}
                  onChange={(e) => setConfig({ ...config, className: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tháng</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={config.month}
                  onChange={(e) =>
                    setConfig({ ...config, month: Math.max(1, Math.min(12, Number(e.target.value) || 1)) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Năm</label>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  value={config.year}
                  onChange={(e) => setConfig({ ...config, year: Number(e.target.value) || 2026 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Số ngày học cả lớp</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={config.totalClassDays}
                  onChange={(e) =>
                    setConfig({ ...config, totalClassDays: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-blue-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Làm tròn tiền nộp</label>
                <select
                  value={config.roundStep}
                  onChange={(e) =>
                    setConfig({ ...config, roundStep: Number(e.target.value) === 1000 ? 1000 : 0 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value={1000}>Làm tròn nghìn (1.000đ)</option>
                  <option value={0}>Giữ nguyên (1đ)</option>
                </select>
              </div>
            </div>

            {/* Bảng các khoản thu */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-700">
                  Khoản thu & Mức trừ khi nghỉ (có <code>%</code> = trừ theo tỷ lệ %, không có <code>%</code> = trừ trực tiếp số tiền/ngày nghỉ):
                </span>
                <button
                  type="button"
                  onClick={handleAddFeeItem}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm khoản thu
                </button>
              </div>

              <div className="space-y-2">
                {config.feeItems.map((item) => {
                  const parsedRule = parseAbsenceDeduction(
                    item.absenceDeductionRule,
                    item.absenceDeductionRate,
                  );
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 items-center"
                    >
                      <div className="sm:col-span-3">
                        <input
                          value={item.name}
                          onChange={(e) => handleUpdateFeeItem(item.id, { name: e.target.value })}
                          placeholder="Tên khoản thu"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.amount > 0 ? formatVnd(item.amount) : ''}
                          onChange={(e) =>
                            handleUpdateFeeItem(item.id, { amount: parseMoneyInput(e.target.value) })
                          }
                          placeholder="Số tiền (VD: 25 000)"
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-right tracking-wide"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <select
                          value={item.billingMode}
                          onChange={(e) =>
                            handleUpdateFeeItem(item.id, { billingMode: e.target.value as FeeBillingMode })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                        >
                          <option value="per_day">Theo ngày</option>
                          <option value="monthly">Cả tháng</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3 flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-600 font-medium shrink-0">Mức trừ:</span>
                          <input
                            type="text"
                            value={formatDeductionInput(item.absenceDeductionRule)}
                            onChange={(e) =>
                              handleUpdateFeeItem(item.id, {
                                absenceDeductionRule: formatDeductionInput(e.target.value),
                              })
                            }
                            placeholder="VD: 100% hoặc 20 000"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-right"
                          />
                        </div>
                        <span className="text-[10px] text-slate-500 pl-12">
                          {parsedRule.mode === 'percent'
                            ? `Trừ ${Math.round(parsedRule.value * 100)}% tiền ngày nghỉ`
                            : `Trừ ${formatVnd(parsedRule.value)}đ / ngày nghỉ`}
                        </span>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveFeeItem(item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Xóa khoản thu"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. PHẦN CHI TIẾT HỌC SINH */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  2. Phần chi tiết học sinh ({students.length} em)
                </h3>
                <p className="text-xs text-slate-500">
                  Nhập số ngày học thực tế và tích chọn tham gia từng khoản; 2 cột cuối tự động tính tiền phụ huynh nộp.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {classOptions && classOptions.length > 0 && onLoadClassStudents && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      <option value="">-- Chọn lớp dạy --</option>
                      {classOptions.map((c) => (
                        <option key={c.folderName} value={c.folderName}>
                          {c.folderName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedClass || loadingClass}
                      onClick={handleLoadClassStudents}
                      className="px-3 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {loadingClass ? 'Đang nạp...' : 'Nạp DS từ lớp'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowBulkBox((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" /> Nhập nhiều học sinh
                </button>
                <button
                  type="button"
                  onClick={handleAddStudent}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Thêm 1 học sinh
                </button>
              </div>
            </div>

            {classMsg && (
              <div className="p-2.5 rounded-xl bg-pink-50 border border-pink-200 text-xs text-pink-900">
                {classMsg}
              </div>
            )}

            {showBulkBox && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Dán danh sách họ tên học sinh (mỗi dòng 1 em):
                </label>
                <textarea
                  rows={4}
                  value={bulkNames}
                  onChange={(e) => setBulkNames(e.target.value)}
                  placeholder={'Nguyễn Minh An\nTrần Bảo Ngọc\nLê Gia Huy'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBulkBox(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleImportBulkStudents}
                    className="px-4 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-semibold"
                  >
                    Thêm vào bảng
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="py-2.5 px-2.5 border-b border-slate-200">STT</th>
                    <th className="py-2.5 px-3 border-b border-slate-200 min-w-[160px]">Họ tên học sinh</th>
                    <th className="py-2.5 px-2 border-b border-slate-200 w-20 text-center">Ngày học</th>
                    <th className="py-2.5 px-2 border-b border-slate-200 w-16 text-center">Nghỉ</th>
                    {config.feeItems.map((item) => (
                      <th key={item.id} className="py-2.5 px-2.5 border-b border-slate-200 text-center min-w-[115px]">
                        {item.name}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 border-b border-slate-200 text-right bg-blue-50/70 text-blue-900 min-w-[110px]">
                      Tổng tiền
                    </th>
                    <th className="py-2.5 px-3 border-b border-slate-200 text-right bg-emerald-50 text-emerald-900 min-w-[125px]">
                      Tiền nộp (Làm tròn)
                    </th>
                    <th className="py-2.5 px-2 border-b border-slate-200"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {computedRows.map(({ student, result }, idx) => (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-2.5 text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-2">
                        <input
                          value={student.studentName}
                          onChange={(e) => handleUpdateStudent(student.id, { studentName: e.target.value })}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={config.totalClassDays}
                          value={student.attendedDays}
                          onChange={(e) =>
                            handleUpdateStudent(student.id, {
                              attendedDays: Math.max(0, Math.min(config.totalClassDays, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-semibold"
                        />
                      </td>
                      <td className="py-2 px-2 text-center text-slate-500 font-medium">
                        {result.absentDays}
                      </td>
                      {config.feeItems.map((item) => {
                        const joined = student.participations[item.id] ?? true;
                        const amt = result.itemAmounts[item.id] ?? 0;
                        return (
                          <td key={item.id} className="py-2 px-2 text-center">
                            <label className="inline-flex flex-col items-center gap-0.5 cursor-pointer">
                              <span className="inline-flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={joined}
                                  onChange={() => handleToggleParticipation(student.id, item.id)}
                                />
                                <span className={joined ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                                  {joined ? formatVnd(amt) : 'Không'}
                                </span>
                              </span>
                            </label>
                          </td>
                        );
                      })}
                      <td className="py-2 px-3 text-right font-semibold text-blue-900 bg-blue-50/40">
                        {formatVnd(result.exactTotal)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-emerald-700 bg-emerald-50/50 text-sm">
                        {formatVnd(result.payableTotal)}
                      </td>
                      <td className="py-2 px-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveStudent(student.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Xóa học sinh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold text-slate-900">
                  <tr>
                    <td colSpan={4 + config.feeItems.length} className="py-2.5 px-3 text-right">
                      TỔNG CỘNG CẢ LỚP ({students.length} học sinh):
                    </td>
                    <td className="py-2.5 px-3 text-right text-blue-900 bg-blue-50">
                      {formatVnd(summary.totalExact)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-800 bg-emerald-100/70 text-sm">
                      {formatVnd(summary.totalPayable)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
