import { describe, expect, it } from 'vitest';
import { calculateStudentFee } from './feeCalculator';
import { ClassFeeConfig, StudentFeeRow } from './types';

describe('preschool feeCalculator', () => {
  const config: ClassFeeConfig = {
    className: 'Lớp Chồi 1',
    month: 10,
    year: 2026,
    totalClassDays: 22,
    roundStep: 1000,
    feeItems: [
      {
        id: 'meal',
        name: 'Tiền ăn',
        amount: 25000,
        billingMode: 'per_day',
        absenceDeductionRate: 1,
      },
      {
        id: 'care',
        name: 'Bán trú',
        amount: 220000,
        billingMode: 'monthly',
        absenceDeductionRate: 0,
      },
    ],
  };

  it('tính đúng khi học sinh đi học đủ và tham gia tất cả khoản', () => {
    const row: StudentFeeRow = {
      id: 's1',
      studentName: 'Nguyễn An',
      attendedDays: 22,
      participations: { meal: true, care: true },
    };
    const res = calculateStudentFee(config, row);
    expect(res.absentDays).toBe(0);
    expect(res.itemAmounts.meal).toBe(550000);
    expect(res.itemAmounts.care).toBe(220000);
    expect(res.exactTotal).toBe(770000);
    expect(res.payableTotal).toBe(770000);
  });

  it('trừ đúng tiền ăn theo hệ số trừ khi nghỉ học và bỏ qua khoản không tham gia', () => {
    const row: StudentFeeRow = {
      id: 's2',
      studentName: 'Trần Bình',
      attendedDays: 20, // nghỉ 2 ngày
      participations: { meal: true, care: false },
    };
    const res = calculateStudentFee(config, row);
    expect(res.absentDays).toBe(2);
    expect(res.itemAmounts.meal).toBe(500000); // 20 * 25000
    expect(res.itemAmounts.care).toBe(0);
    expect(res.exactTotal).toBe(500000);
  });
});
