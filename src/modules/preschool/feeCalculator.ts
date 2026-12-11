import { ClassFeeConfig, FeeItem, StudentFeeResult, StudentFeeRow } from './types';

export interface ParsedDeductionRule {
  mode: 'percent' | 'fixed_amount';
  /** Nếu mode === 'percent': tỷ lệ 0..1. Nếu mode === 'fixed_amount': số tiền VNĐ trừ cho mỗi ngày nghỉ */
  value: number;
}

export function parseAbsenceDeduction(
  rule?: string,
  legacyRate?: number,
): ParsedDeductionRule {
  if (rule !== undefined && rule !== null && rule.trim() !== '') {
    const trimmed = rule.trim();
    if (trimmed.includes('%')) {
      const num = parseFloat(trimmed.replace(/%/g, '').replace(/,/g, '.'));
      const pct = Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 0;
      return { mode: 'percent', value: pct / 100 };
    }
    // Không có ký tự "%" -> nhập trực tiếp số tiền được trừ mỗi ngày nghỉ
    const cleanedNumber = trimmed.replace(/[.,\s]/g, '');
    const amount = parseFloat(cleanedNumber);
    return {
      mode: 'fixed_amount',
      value: Number.isFinite(amount) ? Math.max(0, amount) : 0,
    };
  }

  const rate = Number.isFinite(legacyRate) ? Math.max(0, Math.min(1, legacyRate ?? 0)) : 0;
  return { mode: 'percent', value: rate };
}

export function calculateItemFee(
  item: FeeItem,
  totalClassDays: number,
  attendedDays: number,
  participated: boolean,
): number {
  if (!participated || totalClassDays <= 0) return 0;

  const safeAttended = Math.max(0, Math.min(attendedDays, totalClassDays));
  const absentDays = Math.max(0, totalClassDays - safeAttended);
  const parsed = parseAbsenceDeduction(item.absenceDeductionRule, item.absenceDeductionRate);

  if (parsed.mode === 'fixed_amount') {
    const fullAmount =
      item.billingMode === 'per_day' ? item.amount * totalClassDays : item.amount;
    const deduction = absentDays * parsed.value;
    return Math.max(0, Math.round(fullAmount - deduction));
  }

  // parsed.mode === 'percent'
  if (item.billingMode === 'per_day') {
    const fullMonthAmount = item.amount * totalClassDays;
    const deduction = absentDays * item.amount * parsed.value;
    return Math.max(0, Math.round(fullMonthAmount - deduction));
  }

  // billingMode === 'monthly'
  const deduction = item.amount * (absentDays / totalClassDays) * parsed.value;
  return Math.max(0, Math.round(item.amount - deduction));
}

export function roundMoney(amount: number, step: 0 | 1000): number {
  if (step === 0) return Math.round(amount);
  return Math.round(amount / step) * step;
}

export function calculateStudentFee(
  config: ClassFeeConfig,
  row: StudentFeeRow,
): StudentFeeResult {
  const safeClassDays = Math.max(0, config.totalClassDays);
  const safeAttended = Math.max(0, Math.min(row.attendedDays, safeClassDays));
  const absentDays = Math.max(0, safeClassDays - safeAttended);

  const itemAmounts: Record<string, number> = {};
  let exactTotal = 0;

  for (const item of config.feeItems) {
    const participated = row.participations[item.id] ?? true;
    const fee = calculateItemFee(item, safeClassDays, safeAttended, participated);
    itemAmounts[item.id] = fee;
    exactTotal += fee;
  }

  return {
    studentId: row.id,
    absentDays,
    itemAmounts,
    exactTotal,
    payableTotal: roundMoney(exactTotal, config.roundStep),
  };
}
