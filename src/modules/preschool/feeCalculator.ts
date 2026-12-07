import { ClassFeeConfig, FeeItem, StudentFeeResult, StudentFeeRow } from './types';

export function calculateItemFee(
  item: FeeItem,
  totalClassDays: number,
  attendedDays: number,
  participated: boolean,
): number {
  if (!participated || totalClassDays <= 0) return 0;

  const safeAttended = Math.max(0, Math.min(attendedDays, totalClassDays));
  const absentDays = Math.max(0, totalClassDays - safeAttended);
  const deductionRate = Math.max(0, Math.min(1, item.absenceDeductionRate));

  if (item.billingMode === 'per_day') {
    const fullMonthAmount = item.amount * totalClassDays;
    const deduction = absentDays * item.amount * deductionRate;
    return Math.max(0, Math.round(fullMonthAmount - deduction));
  }

  // billingMode === 'monthly'
  const deduction = item.amount * (absentDays / totalClassDays) * deductionRate;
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
